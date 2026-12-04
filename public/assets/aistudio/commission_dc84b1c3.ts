// คิดเงินเป็น "สตางค์" (จำนวนเต็ม) เพื่อเลี่ยงปัญหาทศนิยม
// 1 บาท = 100 สตางค์  (ตัวอย่าง 6,000 บาท = 600000)

// ⚠️ ค่า 0.10 เป็นตัวอย่างสมมติ เตยต้องกำหนดอัตราจริงเองใน .env (COMMISSION_RATE)
export const COMMISSION_RATE = Number(process.env.COMMISSION_RATE ?? "0.10");

export interface Split {
  totalSatang: number;
  commissionSatang: number;     // รายได้ของเตย (ก่อนหักค่าธรรมเนียม Stripe)
  partnerPayoutSatang: number;  // เงินที่ต้องโอนให้พาร์ตเนอร์
}

export function calcSplit(totalSatang: number, rate: number = COMMISSION_RATE): Split {
  if (!Number.isInteger(totalSatang) || totalSatang <= 0) {
    throw new Error("totalSatang must be a positive integer");
  }
  if (!(rate >= 0 && rate < 1)) {
    throw new Error("commission rate must be between 0 and 1");
  }
  const commissionSatang = Math.round(totalSatang * rate);
  return {
    totalSatang,
    commissionSatang,
    partnerPayoutSatang: totalSatang - commissionSatang,
  };
}
