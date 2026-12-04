import { Request, Response, NextFunction, Router } from "express";
import Stripe from "stripe";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { calcSplit } from "./commission";

/**
 * โครงสร้างข้อมูลที่คาดหวังใน Firestore: bookings/{bookingId}
 *  - userId: string            เจ้าของการจอง (Firebase uid)
 *  - partnerId: string
 *  - title: string
 *  - amountSatang: number      ราคาเต็ม (สตางค์) ที่ "ฝั่งเซิร์ฟเวอร์" เป็นคนกำหนด
 *  - status: "pending" | "paid" | "payment_failed" | "cancelled" | "refunded" | "needs_review"
 */

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);
const db = () => getFirestore();

type BookingStatus =
  | "pending" | "paid" | "payment_failed" | "cancelled" | "refunded" | "needs_review";

// ---------- Auth: ตรวจ Firebase ID Token ----------
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "unauthenticated" });
    const decoded = await getAuth().verifyIdToken(token);
    res.locals.uid = decoded.uid;
    next();
  } catch {
    res.status(401).json({ error: "unauthenticated" });
  }
}

// ---------- เปลี่ยนสถานะอย่างปลอดภัย (กันสถานะย้อนกลับ/ซ้ำ) ----------
async function setStatus(
  bookingId: string,
  next: BookingStatus,
  extra: Record<string, unknown> = {}
) {
  const ref = db().collection("bookings").doc(bookingId);
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error(`booking ${bookingId} not found`);
    const current = snap.get("status") as BookingStatus;

    if (current === next) return;                         // ทำซ้ำแล้ว ไม่ต้องทำอะไร
    if (current === "refunded") return;                   // คืนเงินแล้ว ห้ามเปลี่ยนอีก
    if (next === "paid" && current === "cancelled") {
      // จ่ายหลังยกเลิก (กรณีหายาก) ให้คนตรวจสอบเอง
      tx.update(ref, { status: "needs_review", updatedAt: FieldValue.serverTimestamp(), ...extra });
      return;
    }
    if (next === "cancelled" && current === "paid") return; // จ่ายแล้วห้ามยกเลิกผ่าน expire event

    tx.update(ref, { status: next, updatedAt: FieldValue.serverTimestamp(), ...extra });
  });
}

// ---------- Router สำหรับ API ที่ใช้ JSON ปกติ ----------
export const paymentRouter = Router();

// สร้างรายการชำระเงิน: client ส่งมาแค่ bookingId ราคาอ่านจากฐานข้อมูลเอง
paymentRouter.post("/api/payment/create", requireAuth, async (req, res) => {
  try {
    const bookingId = String(req.body?.bookingId ?? "");
    if (!bookingId) return res.status(400).json({ error: "bookingId required" });

    const ref = db().collection("bookings").doc(bookingId);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: "booking not found" });

    const b = snap.data()!;
    if (b.userId !== res.locals.uid) return res.status(403).json({ error: "forbidden" });
    if (b.status !== "pending" && b.status !== "payment_failed") {
      return res.status(409).json({ error: `booking is ${b.status}` });
    }

    const split = calcSplit(b.amountSatang);
    const appUrl = process.env.APP_URL as string;

    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        // ช่องทางชำระเงินจะใช้ตามที่เปิดไว้ใน Stripe Dashboard (เปิด Card และ PromptPay ได้ที่นั่น)
        client_reference_id: bookingId,
        metadata: { bookingId },
        payment_intent_data: { metadata: { bookingId } },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "thb",
              unit_amount: b.amountSatang,
              product_data: { name: b.title ?? "Terra Service booking" },
            },
          },
        ],
        success_url: `${appUrl}/booking/${bookingId}?paid=1`,
        cancel_url: `${appUrl}/booking/${bookingId}?cancelled=1`,
      },
      { idempotencyKey: `checkout-${bookingId}-${b.amountSatang}-${b.status}` }
    );

    await ref.update({
      stripeSessionId: session.id,
      commissionSatang: split.commissionSatang,
      partnerPayoutSatang: split.partnerPayoutSatang,
      payoutStatus: "unpaid", // ใช้ติดตามว่าเตยโอนให้พาร์ตเนอร์แล้วหรือยัง
      updatedAt: FieldValue.serverTimestamp(),
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("payment/create error", err);
    res.status(500).json({ error: "internal" });
  }
});

// ตรวจสอบสถานะ (หน้าเว็บใช้แสดงผลเท่านั้น ห้ามใช้ยืนยันการจ่ายเงิน)
paymentRouter.get("/api/payment/status/:bookingId", requireAuth, async (req, res) => {
  const snap = await db().collection("bookings").doc(String(req.params.bookingId)).get();
  if (!snap.exists) return res.status(404).json({ error: "not found" });
  if (snap.get("userId") !== res.locals.uid) return res.status(403).json({ error: "forbidden" });
  res.json({ status: snap.get("status") });
});

// ---------- Webhook: ต้องใช้ express.raw() ไม่ใช่ express.json() ----------
export async function stripeWebhookHandler(req: Request, res: Response) {
  const sig = req.headers["stripe-signature"];
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body, // ต้องเป็น Buffer ดิบ
      sig as string,
      process.env.STRIPE_WEBHOOK_SECRET as string
    );
  } catch (err) {
    console.error("invalid stripe signature");
    return res.status(400).send("invalid signature");
  }

  // กันประมวลผลซ้ำ: Stripe อาจส่ง event เดิมมาหลายครั้ง
  const eventRef = db().collection("stripe_events").doc(event.id);
  if ((await eventRef.get()).get("processed") === true) {
    return res.json({ received: true, duplicate: true });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const s = event.data.object as Stripe.Checkout.Session;
        // PromptPay อาจ completed แต่ยังไม่ paid ให้รอ async_payment_succeeded
        if (s.payment_status !== "paid") break;

        const bookingId = s.metadata?.bookingId ?? s.client_reference_id;
        if (!bookingId) break;

        const booking = await db().collection("bookings").doc(bookingId).get();
        const amountOk =
          s.amount_total === booking.get("amountSatang") && s.currency === "thb";

        if (!amountOk) {
          await setStatus(bookingId, "needs_review", { reviewReason: "amount_mismatch" });
        } else {
          await setStatus(bookingId, "paid", {
            paidAt: FieldValue.serverTimestamp(),
            paymentIntentId: typeof s.payment_intent === "string" ? s.payment_intent : null,
          });
        }
        break;
      }

      case "checkout.session.async_payment_failed": {
        const s = event.data.object as Stripe.Checkout.Session;
        const bookingId = s.metadata?.bookingId;
        if (bookingId) await setStatus(bookingId, "payment_failed");
        break;
      }

      case "checkout.session.expired": {
        const s = event.data.object as Stripe.Checkout.Session;
        const bookingId = s.metadata?.bookingId;
        if (bookingId) await setStatus(bookingId, "cancelled");
        break;
      }

      case "charge.refunded": {
        const c = event.data.object as Stripe.Charge;
        const pi = typeof c.payment_intent === "string" ? c.payment_intent : null;
        if (!pi || !c.refunded) break; // refunded=true เมื่อคืนครบทั้งจำนวนเท่านั้น
        const q = await db().collection("bookings").where("paymentIntentId", "==", pi).limit(1).get();
        if (!q.empty) {
          await setStatus(q.docs[0].id, "refunded", { payoutStatus: "cancelled" });
        }
        break;
      }

      default:
        break; // event อื่นๆ ไม่สนใจ
    }

    await eventRef.set({ type: event.type, processed: true, at: FieldValue.serverTimestamp() });
    res.json({ received: true });
  } catch (err) {
    console.error("webhook processing error", err);
    res.status(500).send("error"); // ตอบ 500 เพื่อให้ Stripe ลองส่งใหม่
  }
}
