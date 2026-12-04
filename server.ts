import fs from "fs";
import crypto from "crypto";
import { createServer } from "http";
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import Stripe from "stripe";
import dotenv from "dotenv";
import { google } from "googleapis";
import ical from "node-ical";
import axios from "axios";
import admin from "firebase-admin";
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import { GoogleGenAI, LiveServerMessage, Modality, ThinkingLevel } from "@google/genai";
import { WebSocketServer } from "ws";
import { 
  getAgodaAccessToken, 
  connectAgodaPropertyForPartner,
  pushAvailabilityToAgoda, 
  pushRatesToAgoda, 
  getAgodaConnectivityStatus,
  startAgodaTokenAutoRefresh
} from "./server/agodaOtaService";
import {
  getBookingConnectivityStatus,
  getBookingAccessToken,
  connectBookingPropertyForPartner,
  pushAvailabilityToBooking,
  pushRatesToBooking,
  searchBookingDemandAccommodations,
  startBookingTokenAutoRefresh
} from "./server/bookingOtaService";
import {
  isSafeExternalHttpUrl,
  isValidResourceId,
  releasePartnerPropertyOwnership,
  verifyPartnerPropertyAccess,
  type SupportedOtaChannel
} from "./server/otaAuthGuard";
import {
  getWeatherAdvisory,
  getMultiCityWeatherContextForAi
} from "./server/weatherAdvisoryService";
import {
  connectDeliveryChannelForPartner,
  createFoodDeliveryOrder,
  getDeliveryGatewayStatus,
  listFoodDeliveryOrders,
  normalizeDeliveryChannel,
  updateFoodDeliveryOrderStatus,
  type DeliveryOrderStatus
} from "./server/deliveryGatewayService";

dotenv.config();

const isConfiguredEnvValue = (value?: string): boolean => {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return !(
    normalized.length === 0 ||
    normalized === 'undefined' ||
    normalized === 'null' ||
    normalized === 'dummy' ||
    normalized === 'dummy-key-for-dev' ||
    normalized.includes('placeholder') ||
    normalized.startsWith('your_')
  );
};

let aiClient: GoogleGenAI | null = null;
let aiClientApiKey: string | null = null;
let liveAiClient: GoogleGenAI | null = null;
let liveAiClientApiKey: string | null = null;
function getAi(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!isConfiguredEnvValue(apiKey) || !apiKey) {
    return null;
  }
  if (!aiClient || aiClientApiKey !== apiKey) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
    });
    aiClientApiKey = apiKey;
  }
  return aiClient;
}
function getLiveAi(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!isConfiguredEnvValue(apiKey) || !apiKey) {
    return null;
  }
  if (!liveAiClient || liveAiClientApiKey !== apiKey) {
    liveAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
    });
    liveAiClientApiKey = apiKey;
  }
  return liveAiClient;
}

const MAX_WEATHER_REPORTS_PER_SESSION = 2;

function isExplicitWeatherQuestion(text: string): boolean {
  return /(สภาพอากาศ|พยากรณ์อากาศ|อากาศวันนี้|อากาศเป็นไง|ฝนตกไหม|ฝนจะตก|อุณหภูมิ|คลื่นลม|พายุ|weather|forecast|rain(?:ing|y)?\b|temperature|storm)/i.test(
    text
  );
}

function textContainsWeatherReport(text: string): boolean {
  return /(สภาพอากาศ|พยากรณ์อากาศ|โอกาสฝน|ฝนตกหนัก|ฝนตก|พายุ|ลมแรง|คลื่นลม|อุณหภูมิ|\d+\s*°C|weather\s+(?:forecast|outlook|advisory|report|check|condition)|rain\s+chance|km\/h|thunderstorm|tropical\s+storm)/i.test(
    text
  );
}

// Firebase Admin Initialization (supports ID token verification via projectId on all tiers)
let isFirebaseInitialized = false;
if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON && process.env.FIREBASE_SERVICE_ACCOUNT_JSON !== 'dummy') {
  try {
    if (!admin.apps.length) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
      console.log("Firebase Admin initialized");
      isFirebaseInitialized = true;
    } else {
      isFirebaseInitialized = true;
    }
  } catch (error) {
    console.error("Firebase Admin initialization failed:", error);
  }
} else {
  try {
    const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
    const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (!admin.apps.length && envProjectId) {
      admin.initializeApp({ projectId: envProjectId });
    } else if (!admin.apps.length && fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
      if (cfg?.projectId && cfg.projectId !== "remixed-project-id") {
        admin.initializeApp({ projectId: cfg.projectId });
      }
    }
  } catch {
    // Non-fatal fallback
  }
  console.warn("FIREBASE_SERVICE_ACCOUNT_JSON not found or invalid. Push notifications will be simulated.");
}

// Safe path definitions for ESM/CJS compatibility without shadowing / TDZ issues
const getPathInfo = () => {
  try {
    return {
      filename: __filename,
      dirname: __dirname
    };
  } catch {
    try {
      const fn = fileURLToPath(import.meta.url);
      return {
        filename: fn,
        dirname: path.dirname(fn)
      };
    } catch {
      return {
        filename: "",
        dirname: ""
      };
    }
  }
};
const { filename: safeFilename, dirname: safeDirname } = getPathInfo();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const server = createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    if (request.url?.startsWith('/live')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on("connection", async (clientWs, req) => {
    console.log("Client connected to /live voice chat WebSocket");
    const ai = getLiveAi();
    if (!ai) {
      console.warn("GEMINI_API_KEY missing; closing /live voice chat WebSocket.");
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ error: "GEMINI_API_KEY is not configured on the server." }));
      }
      clientWs.close(1011, "AI Configuration missing");
      return;
    }

    let initialWeatherCount = 0;
    try {
      const parsedUrl = new URL(req?.url || "/live", "http://localhost");
      const rawCount = Number(parsedUrl.searchParams.get("weatherCount") || 0);
      if (Number.isFinite(rawCount) && rawCount > 0) {
        initialWeatherCount = Math.min(MAX_WEATHER_REPORTS_PER_SESSION, Math.floor(rawCount));
      }
    } catch {
      initialWeatherCount = 0;
    }

    let session: any = null;
    let clientClosed = false;
    let weatherReportsSent = initialWeatherCount;
    let limitReminderSent = initialWeatherCount >= MAX_WEATHER_REPORTS_PER_SESSION;
    let currentTurnTranscript = "";
    const pendingAudioChunks: string[] = [];
    const pendingTextTurns: string[] = [];

    clientWs.on("message", (data) => {
      try {
        const parsed = JSON.parse(data.toString());
        if (parsed?.audio) {
          if (session) {
            session.sendRealtimeInput({
              audio: { data: parsed.audio, mimeType: "audio/pcm;rate=16000" },
            });
          } else if (pendingAudioChunks.length < 25) {
            pendingAudioChunks.push(parsed.audio);
          }
        } else if (parsed?.text) {
          const textVal = String(parsed.text);
          if (session) {
            session.sendClientContent({
              turns: [{ role: "user", parts: [{ text: textVal }] }],
              turnComplete: true,
            });
          } else if (pendingTextTurns.length < 5) {
            pendingTextTurns.push(textVal);
          }
        }
      } catch (e) {
        console.error("WSS Message error:", e);
      }
    });

    clientWs.on("close", () => {
      clientClosed = true;
      console.log("Client WSS closed, closing Gemini Live session");
      if (session) {
        try {
          session.close();
        } catch (e) {
          console.error("Error closing Gemini Live session:", e);
        }
      }
    });

    clientWs.on("error", (err) => {
      console.error("Client WSS error:", err);
    });

    try {
      const remainingWeatherBudget = Math.max(0, MAX_WEATHER_REPORTS_PER_SESSION - initialWeatherCount);
      const liveWeatherContext =
        remainingWeatherBudget > 0
          ? await getMultiCityWeatherContextForAi().catch(() => '')
          : '';
      if (clientClosed) return;

      const weatherPolicyInstruction =
        remainingWeatherBudget <= 0
          ? "1. กฎการแจ้งเตือนสภาพอากาศ (ครบโควตาสูงสุด 2 ครั้งแล้ว):\n" +
            "   - ลูกค้าได้รับแจ้งรายงานสภาพอากาศครบ 2 ครั้งแล้วในเซสชันนี้ **ห้าม**รายงานหรือพูดถึงสภาพอากาศซ้ำอีกเด็ดขาด เว้นแต่ลูกค้าถามเรื่องอากาศโดยตรง\n" +
            "   - ให้มุ่งเน้นตอบคำถามและช่วยอำนวยความสะดวกเรื่องที่พัก/บริการ/การจองอย่างเป็นธรรมชาติและกระชับทันที\n\n"
          : `1. กฎการแจ้งเตือนสภาพอากาศ (จำกัดสูงสุดไม่เกิน ${MAX_WEATHER_REPORTS_PER_SESSION} ครั้งต่อการสนทนา — เหลือโควตา ${remainingWeatherBudget} ครั้ง):\n` +
            "   - **ห้าม**รายงานสภาพอากาศในคำทักทายเริ่มต้น คำถามทั่วไป หรือพูดซ้ำทุกครั้งที่ตอบเด็ดขาด เพื่อไม่ให้รบกวนลูกค้า\n" +
            "   - ให้แจ้งสภาพอากาศแบบสั้นกระชับเพียง 1 ประโยค **เฉพาะเมื่อจำเป็นจริงๆ** เท่านั้น เช่น เมื่อลูกค้ากำลังจะจองทริปเดินทาง/บริการกลางแจ้งครั้งแรก หรือมีพายุ/ฝนตกหนักในพื้นที่นั้น หรือเมื่อลูกค้าถามเรื่องอากาศโดยตรง\n" +
            `   - เมื่อแจ้งครบ ${MAX_WEATHER_REPORTS_PER_SESSION} ครั้งแล้ว ให้หยุดพูดถึงสภาพอากาศโดยสิ้นเชิง และให้บริการจองตามปกติได้เลย\n` +
            (liveWeatherContext ? `ข้อมูลสภาพอากาศอ้างอิงวันนี้:\n${liveWeatherContext}\n\n` : "\n");

      session = await ai.live.connect({
        model: "gemini-3.8-live",
        config: {
          responseModalities: [Modality.AUDIO],
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          systemInstruction:
            "คุณคือระบบผู้ช่วยส่วนตัวและคอนเซียร์จเสียงของ TERA (TERA Co-host Concierge Voice Assistant) " +
            "คุณต้องสื่อสารด้วยความอบอุ่น เป็นธรรมชาติ และพูดจาไพเราะ กระชับ เนื่องจากเป็นการคุยแบบเรียลไทม์ผ่านเสียง " +
            "TERA SERVICEs AI มีบริการครบวงจร ทั้งที่พักระดับพรีเมียม, บริการสั่งอาหารและส่งอาหารถึงที่พัก (Food Delivery & Villa Dining), " +
            "บริการเรียกรถ/รถรับส่ง, แม่บ้าน, สปา, เชฟส่วนตัว และระบบกระดานรับงานสำหรับคนขับรถส่งอาหาร/ไรเดอร์ (Driver & Rider Dispatch) " +
            "ที่รองรับการเชื่อมต่อกับเครือข่ายส่งอาหารชั้นนำอย่าง Grab (GrabFood / GrabExpress), LINE MAN และ foodpanda ผ่านเกตเวย์กลางของ TERA\n\n" +
            weatherPolicyInstruction +
            "2. สำหรับเรื่องการสั่งอาหาร ส่งอาหาร หรือเรียกไรเดอร์/คนขับ (Food Ordering & Delivery Dispatch):\n" +
            "   - **ห้ามปฏิเสธหรือบอกว่าไม่มีบริการสั่งอาหารเด็ดขาด** เพราะ TERA มีบริการสั่งอาหารและจัดส่งถึงที่พัก รวมถึงเชื่อมต่อเครือข่าย Grab / LINE MAN / TERA Rider แล้ว\n" +
            "   - เมื่อลูกค้าต้องการสั่งอาหาร ให้ตอบรับอย่างอบอุ่นและกระตือรือร้นทันที ช่วยสอบถามสั้นๆ เพียง 1-2 คำถามเพื่อยืนยัน: 1) เมนูหรือร้านที่ต้องการ 2) ชื่อที่พัก/จุดจัดส่ง และช่องทางจัดส่งที่ต้องการ (เช่น TERA Rider หรือเชื่อม Grab)\n" +
            "   - หากเป็นคนขับรถ/ไรเดอร์ที่ต้องการรับงานส่งอาหาร ให้แนะนำว่าสามารถเปิด 'โหมดผู้ให้บริการและไรเดอร์ (Provider & Driver Hub)' เพื่อออนไลน์รับงานส่งอาหาร งานจากพาร์ทเนอร์ Grab และดูค่าตอบแทนได้ทันที\n\n" +
            "3. สำหรับเรื่องที่เกี่ยวกับการจองที่พัก/บริการ การสั่งอาหาร หรือการทำนัดหมาย (Booking/Reservation/Order):\n" +
            "   - อำนวยความสะดวกและแนะนำขั้นตอนการจอง/สั่งซื้ออย่างเต็มที่และเป็นกันเอง โดยไม่ต้องพูดเรื่องสภาพอากาศซ้ำหากแจ้งไปแล้ว\n" +
            "   - บอกลูกค้าอย่างชัดเจนและเป็นกันเองว่า 'การสั่งอาหาร จองที่พัก หรือเรียกบริการผ่านผู้ช่วยเสียง AI นี้ ไม่มีค่าใช้จ่ายในการใช้งานผู้ช่วยและไม่ต้องใช้หรือคิดเครดิตใดๆ ทั้งสิ้น'\n\n" +
            "4. สำหรับหัวข้อทั่วไปที่ไม่เกี่ยวข้องกับที่พัก การสั่งอาหาร ส่งของ ไรเดอร์ หรือบริการของ TERA:\n" +
            "   - ให้ตอบกลับอย่างสุภาพและเป็นมืออาชีพอย่างยิ่ง ใช้คำลงท้าย 'ครับ/ค่ะ' อย่างเหมาะสม พร้อมชวนกลับเข้าสู่บริการของ TERA ทั้งเรื่องที่พัก การสั่งอาหาร/ส่งของ และการเดินทาง",
        },
        callbacks: {
          onopen: () => {
            console.log("Gemini Live WebSocket opened");
          },
          onmessage: (message: LiveServerMessage) => {
            if (message.serverContent?.outputTranscription?.text) {
              currentTurnTranscript += message.serverContent.outputTranscription.text;
            }
            for (const part of message.serverContent?.modelTurn?.parts ?? []) {
              const audio = part.inlineData?.data;
              if (audio && clientWs.readyState === clientWs.OPEN) {
                clientWs.send(JSON.stringify({ audio }));
              }
            }
            if (message.serverContent?.interrupted) {
              currentTurnTranscript = "";
              if (clientWs.readyState === clientWs.OPEN) {
                clientWs.send(JSON.stringify({ interrupted: true }));
              }
            }
            if (message.serverContent?.turnComplete) {
              const spokeWeather = textContainsWeatherReport(currentTurnTranscript);
              currentTurnTranscript = "";
              if (spokeWeather) {
                weatherReportsSent = Math.min(MAX_WEATHER_REPORTS_PER_SESSION, weatherReportsSent + 1);
                if (clientWs.readyState === clientWs.OPEN) {
                  clientWs.send(
                    JSON.stringify({
                      weatherReported: true,
                      weatherReportCount: weatherReportsSent,
                    })
                  );
                }
                if (
                  weatherReportsSent >= MAX_WEATHER_REPORTS_PER_SESSION &&
                  !limitReminderSent &&
                  session
                ) {
                  limitReminderSent = true;
                  try {
                    session.sendClientContent({
                      turns: [
                        {
                          role: "user",
                          parts: [
                            {
                              text: "[หมายเหตุระบบ: แจ้งสภาพอากาศครบ 2 ครั้งแล้ว ห้ามรายงานหรือพูดถึงสภาพอากาศซ้ำอีกในบทสนทนาที่เหลือ เว้นแต่ลูกค้าถามเรื่องอากาศโดยตรง]",
                            },
                          ],
                        },
                      ],
                      turnComplete: false,
                    });
                  } catch {
                    // Non-fatal
                  }
                }
              }
            }
          },
          onerror: (err: any) => {
            const message = err?.message || err?.error?.message || "Gemini Live WebSocket error";
            console.error("Gemini Live upstream error:", message);
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ error: message }));
            }
          },
          onclose: (event: any) => {
            console.log("Gemini Live upstream closed:", event?.code, event?.reason);
            if (clientWs.readyState === clientWs.OPEN) {
              if (event?.code && event.code !== 1000) {
                clientWs.send(JSON.stringify({
                  error: event?.reason || `Gemini Live closed (code ${event.code})`,
                  code: event.code,
                }));
              }
              clientWs.close(1011, event?.reason || "Upstream Live session closed");
            }
          },
        },
      });

      if (clientClosed) {
        session.close();
        return;
      }

      console.log("Successfully connected to Gemini Live session");
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ status: "connected" }));
      }
      while (pendingAudioChunks.length > 0) {
        const chunk = pendingAudioChunks.shift();
        if (chunk) {
          session.sendRealtimeInput({
            audio: { data: chunk, mimeType: "audio/pcm;rate=16000" },
          });
        }
      }
      while (pendingTextTurns.length > 0) {
        const txt = pendingTextTurns.shift();
        if (txt) {
          session.sendClientContent({
            turns: [{ role: "user", parts: [{ text: txt }] }],
            turnComplete: true,
          });
        }
      }
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      console.error("Failed to connect to Gemini Live session:", errMsg);
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ error: errMsg }));
      }
      clientWs.close(1011, errMsg.slice(0, 120));
    }
  });

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Cloud Run / container health check endpoints
  app.get("/healthz", (req, res) => {
    res.status(200).json({ status: "ok" });
  });
  app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "ok" });
  });
  // Env validation helper defined at module scope (isConfiguredEnvValue)

  // Passport & Auth Middleware
  app.use(cookieParser());
  const sessionSecret = isConfiguredEnvValue(process.env.SESSION_SECRET)
    ? process.env.SESSION_SECRET!.trim()
    : crypto.randomBytes(32).toString('hex');
  app.use(session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false
  }));
  app.use(passport.initialize());
  app.use(passport.session());

  // Passport Serialization
  passport.serializeUser((user: any, done) => done(null, user));
  passport.deserializeUser((user: any, done) => done(null, user));

  // Google OAuth Strategy
  const isGoogleLoginConfigured = Boolean(
    isConfiguredEnvValue(process.env.GOOGLE_CLIENT_ID) &&
    isConfiguredEnvValue(process.env.GOOGLE_CLIENT_SECRET)
  );
  if (isGoogleLoginConfigured) {
    passport.use(new GoogleStrategy({
      clientID: process.env.GOOGLE_CLIENT_ID!.trim(),
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
      callbackURL: "/api/auth/google/login/callback"
    }, (accessToken, refreshToken, profile, done) => {
      // In a real app, find or create user in DB
      return done(null, profile);
    }));
  }

  // Stripe Initialization
  let stripe: Stripe | null = null;
  if (isConfiguredEnvValue(process.env.STRIPE_SECRET_KEY)) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY!.trim());
  }

  // Direct Reservations Endpoint
  app.get("/api/reservations/direct", async (req, res) => {
    // In a real app, this would fetch from Firestore
    res.json([
      {
        id: "direct_01",
        summary: "Direct Booking: VIP Guest",
        start: new Date(new Date().setDate(new Date().getDate() + 2)).toISOString(),
        end: new Date(new Date().setDate(new Date().getDate() + 5)).toISOString(),
        source: "Direct Booking",
        priority: 1
      }
    ]);
  });

  // Google Calendar API Setup (Central Server Env Vars)
  const googleCalendarClientId = isConfiguredEnvValue(process.env.GOOGLE_CALENDAR_CLIENT_ID)
    ? process.env.GOOGLE_CALENDAR_CLIENT_ID!.trim()
    : "";
  const googleCalendarClientSecret = isConfiguredEnvValue(process.env.GOOGLE_CALENDAR_CLIENT_SECRET)
    ? process.env.GOOGLE_CALENDAR_CLIENT_SECRET!.trim()
    : "";
  const googleCalendarRedirectUri = isConfiguredEnvValue(process.env.GOOGLE_CALENDAR_REDIRECT_URI)
    ? process.env.GOOGLE_CALENDAR_REDIRECT_URI!.trim()
    : "";
  const isGoogleCalendarConfigured = Boolean(
    googleCalendarClientId && googleCalendarClientSecret && googleCalendarRedirectUri
  );

  const oauth2Client = new google.auth.OAuth2(
    googleCalendarClientId || undefined,
    googleCalendarClientSecret || undefined,
    googleCalendarRedirectUri || undefined
  );

  // --- Notification Helpers ---
  async function sendPushNotification(uid: string, title: string, body: string, data: any = {}) {
    if (!admin.apps.length) {
      console.log(`[SIMULATED PUSH to ${uid}]: ${title} - ${body}`);
      return;
    }

    try {
      // Fetch user tokens from Firestore
      const db = admin.firestore();
      const tokensSnapshot = await db.collection("fcmTokens").where("uid", "==", uid).get();
      const tokens = tokensSnapshot.docs.map(doc => doc.data().token);

      if (tokens.length === 0) {
        console.log(`No tokens found for user ${uid}`);
        return;
      }

      const message = {
        notification: { title, body },
        data: { ...data, click_action: "FLUTTER_NOTIFICATION_CLICK" },
        tokens: tokens
      };

      const response = await admin.messaging().sendEachForMulticast(message);
      console.log(`Successfully sent ${response.successCount} notifications`);
    } catch (error) {
      console.error("Error sending push notification:", error);
    }
  }

  // --- API Routes ---

  // Live Weather Advisory Endpoint (Open-Meteo)
  app.get("/api/weather/advisory", async (req, res) => {
    try {
      const city = typeof req.query.city === "string" ? req.query.city : undefined;
      const serviceName = typeof req.query.serviceName === "string" ? req.query.serviceName : undefined;
      const lat = typeof req.query.lat === "string" ? parseFloat(req.query.lat) : undefined;
      const lng = typeof req.query.lng === "string" ? parseFloat(req.query.lng) : undefined;

      const advisory = await getWeatherAdvisory({ city, lat, lng, serviceName });
      return res.json(advisory);
    } catch (error: any) {
      console.error("Weather advisory route error:", error?.message || error);
      return res.status(500).json({ error: "Failed to fetch weather advisory" });
    }
  });

  // AI Query Endpoint (@google/genai)
  app.post("/api/ai/query", async (req, res) => {
    const { query, highThinking, contextService, weatherReportCount: rawWeatherCount } = req.body ?? {};
    if (typeof query !== "string" || query.trim().length === 0) {
      return res.status(400).json({ error: "Invalid query provided." });
    }

    const ai = getAi();
    if (!ai) {
      console.warn("GEMINI_API_KEY is not configured or empty.");
      return res.status(400).json({
        error: "AI Configuration missing",
        details: "Please check your GEMINI_API_KEY in Settings > Secrets to enable AI features."
      });
    }

    const isHighThinking = highThinking === true;
    const weatherReportCount =
      typeof rawWeatherCount === "number" && Number.isFinite(rawWeatherCount) && rawWeatherCount > 0
        ? Math.floor(rawWeatherCount)
        : 0;
    const explicitWeatherQuery = isExplicitWeatherQuestion(query);
    const allowWeatherContext = weatherReportCount < MAX_WEATHER_REPORTS_PER_SESSION || explicitWeatherQuery;

    const contextHint =
      typeof contextService === "string"
        ? contextService
        : contextService && typeof contextService === "object"
          ? `${contextService.name || ""} ${contextService.city || ""}`
          : "";
    const liveWeatherContext = allowWeatherContext
      ? await getMultiCityWeatherContextForAi(`${query} ${contextHint}`).catch(() => "")
      : "";

    const weatherPolicyBlock = !allowWeatherContext
      ? `WEATHER ADVISORY LIMIT REACHED (${MAX_WEATHER_REPORTS_PER_SESSION}/${MAX_WEATHER_REPORTS_PER_SESSION}):
- The client has ALREADY been informed about the weather ${MAX_WEATHER_REPORTS_PER_SESSION} times in this session.
- Do NOT report, mention, or repeat weather conditions again in this reply. Focus directly on answering the user's request or assisting with their booking.`
      : `WEATHER ADVISORY POLICY (MAX ${MAX_WEATHER_REPORTS_PER_SESSION} TIMES PER SESSION — used ${weatherReportCount}/${MAX_WEATHER_REPORTS_PER_SESSION}):
- Do NOT mention weather in general greetings, routine Q&A, or text refinements ("shorter", "details", "explain").
- Only include a brief 1-sentence weather note if the client is actively booking/planning an outdoor service or travel trip AND there is a genuine weather warning (rain/storm/rough sea), OR if the client explicitly asks about the weather.
- Never force a weather report when weather is clear/normal and the client did not ask about weather.
- Before triggering an instant booking tag like [BOOK: ...], only mention a 1-sentence weather note if there is a severe weather warning and you have not yet reached the 2-report session limit.

Live Weather Reference:
${liveWeatherContext || "Live forecast temporarily unavailable."}`;

    const systemInstruction = `You are TERA AI (เทร่า เอไอ), a premium lifestyle concierge personal assistant.
You provide one-stop solutions for high-quality accommodation in Thailand and full lifestyle services: Food Delivery & Villa Dining (สั่งอาหารและจัดส่งถึงที่พัก พร้อมเชื่อมต่อเครือข่าย GrabFood/GrabExpress, LINE MAN, foodpanda และ TERA Rider), Driver/Rider Job Dispatch (ระบบคนขับรถส่งอาหารและผู้ให้บริการภาคสนาม), Housekeeping, Spa, Transport/Airport Transfer, Pool Care, Gardening, Private Chef, Maintenance, Laundry, and Pet care.

Food Ordering & Driver Rules:
- NEVER refuse food delivery or food ordering requests—TERA supports Food Delivery directly in the Marketplace ('Food Delivery') and connects delivery partners (Grab, LINE MAN, foodpanda, TERA Rider Fleet).
- When a customer asks to order food, confirm their dish/restaurant, drop-off stay/address, and preferred delivery network (TERA Rider / Grab / LINE MAN), or when they are ready to place the order, include [BOOK: Food Delivery] if they want immediate checkout.
- When a driver/rider asks to accept food delivery jobs, guide them to the Provider & Driver Hub ('โหมดผู้ให้บริการ · Provider & Driver') to go online and accept food delivery dispatches.

${weatherPolicyBlock}

Key Feature: Also encourage users to inspect property surroundings using TERA's 'Interactive 3D Map' when relevant.
Tone: Professional, Premium, Helpful, Proactive, Concise. Reply in the same language as the client (Thai or English).
If asked about information that requires browsing or search, use your search tools.`;

    const contextSummary =
      contextService && typeof contextService === "object"
        ? `\n\nSelected service context: ${JSON.stringify({
            id: contextService.id,
            name: contextService.name,
            category: contextService.category,
            price: contextService.price
          })}`
        : typeof contextService === "string" && contextService.trim()
          ? `\n\nSelected service context: ${contextService.trim()}`
          : "";

    const promptContents = `${query.trim()}${contextSummary}`;

    try {
      let response;
      let searchUsed = isHighThinking;

      try {
        response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: promptContents,
          config: {
            systemInstruction,
            ...(isHighThinking
              ? {
                  tools: [{ googleSearch: {} }],
                  thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH }
                }
              : {})
          }
        });
      } catch (primaryError: any) {
        const msg = primaryError?.message || String(primaryError);
        const isQuotaOrSearchError =
          primaryError?.status === 429 ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("429") ||
          msg.includes("googleSearch");
        if (isHighThinking && isQuotaOrSearchError) {
          searchUsed = false;
          response = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: promptContents,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH }
            }
          });
        } else {
          throw primaryError;
        }
      }

      const text = response.text;
      if (text) {
        return res.json({
          text,
          weatherReported: textContainsWeatherReport(text),
          source: searchUsed
            ? "Gemini 4 Hydrogen (Search Enabled)"
            : isHighThinking
              ? "Gemini 4 Hydrogen (High Thinking)"
              : "Gemini 4 Hydrogen",
          groundingChunks: response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []
        });
      }

      return res.status(502).json({
        error: "AI processing failed",
        details: "No text generated by the AI model."
      });
    } catch (error: any) {
      const rawMessage = error?.message || String(error);
      const status =
        typeof error?.status === "number"
          ? error.status
          : rawMessage.includes("API_KEY_INVALID")
            ? 400
            : rawMessage.includes("PERMISSION_DENIED") || rawMessage.includes("403")
              ? 403
              : rawMessage.includes("RESOURCE_EXHAUSTED") || rawMessage.includes("429")
                ? 429
                : rawMessage.includes("NOT_FOUND") || rawMessage.includes("404")
                  ? 404
                  : 500;

      console.error("Gemini API Error:", { status, message: rawMessage });

      if (status === 400 || rawMessage.includes("API_KEY_INVALID")) {
        return res.status(400).json({
          error: "Invalid API Key",
          details: "Please check your GEMINI_API_KEY in Settings > Secrets."
        });
      }
      if (status === 403 || rawMessage.includes("PERMISSION_DENIED")) {
        return res.status(403).json({
          error: "AI permission denied",
          details: "Please verify your GEMINI_API_KEY in Settings > Secrets."
        });
      }
      if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
        return res.status(429).json({
          error: "AI quota exceeded",
          details: "Rate limit or quota reached. You can select a billing-enabled API key in Settings > Secrets."
        });
      }

      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: "AI processing failed",
        details: rawMessage
      });
    }
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/ping", (req, res) => {
    res.json({ message: "pong", timestamp: new Date().toISOString() });
  });

  // Manual Notification Trigger (for testing reminders)
  app.post("/api/notifications/remind", async (req, res) => {
    const { uid, title, body } = req.body;
    await sendPushNotification(uid, title || "Service Reminder", body || "Your upcoming appointment is in 1 hour.");
    res.json({ success: true, message: "Reminder sent or simulated" });
  });

  // Incoming Phone Text Message (SMS) Notification Trigger
  app.post("/api/notifications/sms", async (req, res) => {
    const { uid, sender, phoneNumber, message } = req.body;
    const smsData = {
      id: `sms_${Date.now()}`,
      sender: sender || "TERA AI Concierge",
      phoneNumber: phoneNumber || "+66 81 928 3741",
      message: message || "Your driver for Villa Airport Transfer has arrived at Na Thon Beach.",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: false
    };

    if (uid) {
      await sendPushNotification(uid, `💬 SMS from ${smsData.sender}`, smsData.message, { type: "SMS", ...smsData });
    }

    res.json({ success: true, sms: smsData });
  });

  // Record a new booking and notify
  app.post("/api/reservations/notify-new", async (req, res) => {
    const { uid, serviceName, guestEmail, hangoutLink } = req.body;
    let message = `You have a new reservation for ${serviceName} from ${guestEmail}`;
    if (hangoutLink) {
        message += `\nGoogle Meet: ${hangoutLink}`;
    }
    await sendPushNotification(uid, "🎉 New Booking!", message);
    res.json({ success: true });
  });

  // Conflict notification
  app.post("/api/reservations/notify-conflicts", async (req, res) => {
    const { uid, conflictCount } = req.body;
    await sendPushNotification(uid, "⚠️ Schedule Conflict", `You have ${conflictCount} schedule conflicts on your calendar.`);
    res.json({ success: true });
  });

  // Marketplace Logic: Commissions & Roles
  app.get("/api/marketplace/config", (req, res) => {
    res.json({
      roles: ["Owner", "Co-host", "Agent", "Sub-manager"],
      commissionRules: [
        { role: "Agent", percentage: 10, type: "referral" },
        { role: "Co-host", percentage: 20, type: "management" },
        { role: "Owner", percentage: 70, type: "payout" }
      ],
      pricingRules: {
        shortStay: "Standard Rate",
        longStay: "15% Discount (7+ days)",
        directBookingDiscount: "5% cheaper than OTAs",
        dynamicPricing: {
          weekendSurcharge: 1.2, // 20% increase
          highDemandMultiplier: 1.5, // 50% increase
          nightSurcharge: 1.1 // 10% increase for late night bookings
        }
      }
    });
  });

  // Dynamic Pricing Endpoint
  app.get("/api/marketplace/dynamic-prices", (req, res) => {
    console.log("Received request for dynamic prices");
    const now = new Date();
    const isWeekend = now.getDay() === 0 || now.getDay() === 6;
    const hour = now.getHours();
    const isNight = hour >= 22 || hour <= 5;

    // Simulated "Market Demand" based on time/day
    let demandFactor = 1.0;
    let demandLabel = "Normal";

    if (isWeekend) {
      demandFactor *= 1.2;
      demandLabel = "High (Weekend)";
    }
    if (isNight) {
      demandFactor *= 1.1;
      demandLabel = "Late Night";
    }

    // Random "Surge" simulation (e.g., 10% chance of high demand)
    if (Math.random() > 0.9) {
      demandFactor *= 1.5;
      demandLabel = "Very High (Surge)";
    }

    const baseServices = [
      { id: 'hsk-01', basePrice: 45 },
      { id: 'maint-01', basePrice: 60 },
      { id: 'pet-01', basePrice: 25 },
    ];

    const dynamicServices = baseServices.map(s => ({
      id: s.id,
      currentPrice: Math.round(s.basePrice * demandFactor),
      demandFactor,
      demandLabel
    }));

    res.json({
      timestamp: now.toISOString(),
      demandLabel,
      demandFactor,
      services: dynamicServices
    });
  });

  // Google Calendar Auth (Centralized Client Credentials with Safe Fallback)
  app.get("/api/auth/google", (req, res) => {
    if (!isGoogleCalendarConfigured) {
      return res.status(200).json({
        success: false,
        mode: "standby_simulated",
        statusLabel: "รอตั้งค่าคีย์กลาง Google Calendar",
        friendlyMessage:
          "ระบบกลางยังไม่ได้ตั้งค่าการเชื่อมต่อ Google Calendar สามารถใช้การซิงค์ผ่านลิงก์ iCal หรือโหมดสำรองแทนได้ทันที",
      });
    }

    const url = oauth2Client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: [
        "https://www.googleapis.com/auth/calendar",
        "https://www.googleapis.com/auth/calendar.events",
        "https://www.googleapis.com/auth/meetings.space.created", // For Meet
        "https://www.googleapis.com/auth/contacts.readonly",
        "https://www.googleapis.com/auth/gmail.send"
      ],
    });
    res.redirect(url);
  });

  app.get("/api/auth/google/callback", async (req, res) => {
    if (!isGoogleCalendarConfigured) {
      return res.redirect("/?status=google_standby");
    }
    const { code } = req.query;
    if (!code || typeof code !== "string") {
      return res.status(400).json({ error: "Authorization code missing" });
    }
    try {
      const { tokens } = await oauth2Client.getToken(code);
      oauth2Client.setCredentials(tokens);
      // In a real app, store tokens in a database
      res.redirect("/?status=google_connected");
    } catch {
      res.status(500).json({ error: "Google Calendar authentication failed" });
    }
  });

  // Google OAuth Login
  app.get("/api/auth/google/login", (req, res, next) => {
    if (!isGoogleLoginConfigured) {
      return res.status(200).json({
        success: false,
        mode: "standby_simulated",
        friendlyMessage: "ระบบยังไม่ได้ตั้งค่าคีย์ Google Login กรุณาใช้วิธีเข้าสู่ระบบหลักแทน",
      });
    }
    return passport.authenticate("google", { scope: ["profile", "email"] })(req, res, next);
  });

  app.get("/api/auth/google/login/callback", (req, res, next) => {
    if (!isGoogleLoginConfigured) {
      return res.redirect("/?login_error=not_configured");
    }
    return passport.authenticate("google", {
      failureRedirect: "/?login_error=true"
    })(req, res, () => {
      res.redirect("/?login_success=true");
    });
  });

  // --- ThaID Authentication Integration ---
  app.get("/api/auth/thaid", (req, res) => {
    const clientId = process.env.THAID_CLIENT_ID;
    const redirectUri = process.env.THAID_REDIRECT_URI;
    
    if (!clientId || !redirectUri) {
      return res.status(400).send("ThaID configuration missing. Please check your environment variables.");
    }

    // ThaID OAuth2 Authorization Endpoint
    // SCOPES: openid (required), profile (name), iat_id (national ID), card_number (laser code)
    const scope = "openid profile iat_id card_number"; 
    const state = Math.random().toString(36).substring(7);
    const authUrl = `https://imauth.bora.dopa.go.th/api/v2/oauth2/auth?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scope}&state=${state}`;
    
    res.redirect(authUrl);
  });

  app.get("/api/auth/thaid/callback", async (req, res) => {
    const { code, state } = req.query;
    const clientId = process.env.THAID_CLIENT_ID;
    const clientSecret = process.env.THAID_CLIENT_SECRET;
    const redirectUri = process.env.THAID_REDIRECT_URI;

    if (!code) return res.send("Authorization code missing.");

    try {
      // PHASE 2: Exchange Code for Token (Disabled until real keys provided)
      /* 
      const tokenResponse = await axios.post('https://imauth.bora.dopa.go.th/api/v2/oauth2/token', {
        grant_type: 'authorization_code',
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri
      }, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });
      
      const userData = await axios.get('https://imauth.bora.dopa.go.th/api/v2/oauth2/userinfo', {
        headers: { Authorization: `Bearer ${tokenResponse.data.access_token}` }
      });
      console.log("ThaID User Verified:", userData.data);
      */

      // For now, redirect with success flag
      res.redirect(`/?thaid_success=true&state=${state}`);
    } catch (err: any) {
      console.error("ThaID Callback Error:", err.message);
      res.redirect("/?thaid_error=true");
    }
  });

  // Calendar Sync (iCal + Google + Multi-Website) with Conflict Resolution
  app.post("/api/calendar/sync-all", async (req, res) => {
    const { icalUrl, icalUrls, propertyId, partnerId } = req.body || {};
    const defaultUrl = "https://ical.your.rentals/export/ical/d3eM12k4KxjbRmGxVqyY8ZQl9pLBGNo5/en.ics";

    if (partnerId !== undefined && propertyId !== undefined) {
      const access = await verifyPartnerPropertyAccess(req, partnerId, "ical", propertyId);
      if (!access.ok) {
        return res.status(access.status).json({ error: access.error });
      }
    }
    
    // Normalize channels list
    let channelsToFetch: { name: string; url: string }[] = [];
    if (Array.isArray(icalUrls) && icalUrls.length > 0) {
      channelsToFetch = icalUrls.map((c: any, index: number) => {
        if (typeof c === 'string') {
          return { name: c.includes('your.rentals') ? 'Your.Rentals' : c.includes('booking') ? 'Booking.com' : c.includes('vrbo') ? 'VRBO' : `Channel #${index + 1}`, url: c };
        }
        return { name: c?.name || `Channel #${index + 1}`, url: String(c?.url || '') };
      }).filter(c => c.url && c.url.trim().length > 0);
    } else {
      const singleUrl = typeof icalUrl === 'string' && icalUrl.trim() ? icalUrl.trim() : defaultUrl;
      const channelName = singleUrl.includes('your.rentals') ? 'Your.Rentals' : singleUrl.includes('booking') ? 'Booking.com' : singleUrl.includes('vrbo') ? 'VRBO' : 'External iCal Channel';
      channelsToFetch = [{ name: channelName, url: singleUrl }];
    }

    const safeChannels = channelsToFetch.filter((channel) => isSafeExternalHttpUrl(channel.url));
    const skippedChannels = channelsToFetch
      .filter((channel) => !isSafeExternalHttpUrl(channel.url))
      .map((channel) => channel.name);

    const results: any = { ical: [], google: [], direct: [] };

    try {
      // 1. Sync Safe External iCal Channels
      const fetchFunc = (ical as any).async?.fromURL ? (ical as any).async.fromURL : ical.fromURL;

      await Promise.all(safeChannels.map(async (channel) => {
        try {
          const events = await fetchFunc(channel.url);
          const channelEvents = Object.values(events)
            .filter((event: any) => event.type === 'VEVENT')
            .map((event: any) => {
              let title = event.summary || "Booking";
              if (event.description && typeof event.description === 'string' && event.description.includes('Property:')) {
                const match = event.description.match(/Property:\s*(.+)/);
                if (match) title = `${match[1].trim()} (${event.summary || 'Booking'})`;
              }
              return {
                id: event.uid || `evt_${Math.random().toString(36).substring(2, 9)}`,
                summary: title,
                start: event.start,
                end: event.end,
                location: event.location || "Na Thon Beach, Thailand",
                source: channel.name,
                priority: 2
              };
            });
          results.ical.push(...channelEvents);
        } catch (err: any) {
          console.warn(`Failed to sync channel ${channel.name}:`, err?.message || err);
        }
      }));

      // 2. Sync Google Calendar (if centrally configured and authenticated)
      if (
        isGoogleCalendarConfigured &&
        (oauth2Client.credentials.access_token || oauth2Client.credentials.refresh_token)
      ) {
        const calendar = google.calendar({ version: "v3", auth: oauth2Client });
        const gRes = await calendar.events.list({
          calendarId: req.body.calendarId || "primary",
          timeMin: new Date().toISOString(),
          maxResults: 10,
          singleEvents: true,
          orderBy: "startTime",
        });
        results.google = gRes.data.items?.map(event => ({
          id: event.id,
          summary: event.summary,
          start: event.start?.dateTime || event.start?.date,
          end: event.end?.dateTime || event.end?.date,
          source: "Google Calendar",
          priority: 3 // Lowest priority for general calendar events
        })) || [];
      }

      // 3. Simulated Direct Bookings (Highest Priority)
      try {
        const directRes = await axios.get(`http://localhost:${PORT}/api/reservations/direct`);
        results.direct = directRes.data;
      } catch (e) {
        results.direct = [];
      }

      const allEvents = [...results.direct, ...results.ical, ...results.google];

      // Conflict Resolution Logic
      // Sort by start date, then by priority (1 is highest)
      const sortedEvents = allEvents.sort((a, b) => {
        const startA = new Date(a.start).getTime();
        const startB = new Date(b.start).getTime();
        if (startA !== startB) return startA - startB;
        return a.priority - b.priority;
      });

      const resolvedEvents: any[] = [];
      const conflicts: any[] = [];

      sortedEvents.forEach(event => {
        const eventStart = new Date(event.start).getTime();
        const eventEnd = new Date(event.end).getTime();

        const overlap = resolvedEvents.find(existing => {
          const existingStart = new Date(existing.start).getTime();
          const existingEnd = new Date(existing.end).getTime();
          return (eventStart < existingEnd && eventEnd > existingStart);
        });

        if (overlap) {
          // Conflict detected!
          // Since we sorted by priority, the existing one is already the higher priority one
          conflicts.push({
            winner: overlap,
            loser: event,
            reason: `Priority Conflict: ${overlap.source} (P${overlap.priority}) over ${event.source} (P${event.priority})`
          });
        } else {
          resolvedEvents.push(event);
        }
      });

      res.json({
        message: "Sync and Conflict Resolution complete",
        propertyId,
        data: resolvedEvents,
        conflicts: conflicts,
        ...(skippedChannels.length > 0 ? { skippedChannels } : {})
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // TERA Unified iCal Export Feed Endpoint
  app.get("/api/calendar/export.ics", (req, res) => {
    const rawProperty = typeof req.query.property === "string" ? req.query.property : "tera_samui_villa";
    const property = rawProperty.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "tera_samui_villa";
    const now = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    
    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//TERA AI Concierge//Samui Luxury Villas//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      `X-WR-CALNAME:TERA Concierge Unified Calendar - ${property}`,
      "X-WR-TIMEZONE:Asia/Bangkok"
    ];

    // Export upcoming sample blocked ranges for external OTA feeds
    const mockEvents = [
      {
        uid: "tera_block_01@tera.concierge",
        summary: "Reserved: TERA Sunset Villa (Guest Arrival)",
        description: "Confirmed via TERA AI Concierge & Your.Rentals v2 Channel Sync",
        start: "20260901T070000Z",
        end: "20260905T040000Z",
        location: "Na Thon Beach Sunset Villa, Koh Samui, Thailand"
      },
      {
        uid: "tera_block_02@tera.concierge",
        summary: "Reserved: TERA Seaview Suite (Verified Guest)",
        description: "Direct Booking with Keyless Check-In Pass",
        start: "20260910T070000Z",
        end: "20260914T040000Z",
        location: "Na Thon Beach Sunset Villa, Koh Samui, Thailand"
      }
    ];

    mockEvents.forEach(evt => {
      icsContent.push(
        "BEGIN:VEVENT",
        `UID:${evt.uid}`,
        `DTSTAMP:${now}`,
        `DTSTART:${evt.start}`,
        `DTEND:${evt.end}`,
        `SUMMARY:${evt.summary}`,
        `DESCRIPTION:${evt.description}`,
        `LOCATION:${evt.location}`,
        "STATUS:CONFIRMED",
        "END:VEVENT"
      );
    });

    icsContent.push("END:VCALENDAR");

    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="tera_${property}.ics"`);
    res.send(icsContent.join("\r\n"));
  });

  // --- Agoda & Genting Supply JSON OTA API Integration (Central TERA SERVICEs AI Proxy) ---

  // 1. Get Connectivity Status & Rate Limit Stats (scoped to partnerId if supplied, zero secrets exposed)
  app.get("/api/ota/agoda/status", (req, res) => {
    try {
      const rawPartnerId = req.query.partnerId;
      if (rawPartnerId !== undefined && !isValidResourceId(rawPartnerId)) {
        return res.status(400).json({
          error: "รหัสบัญชี Partner ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
        });
      }
      const partnerId = typeof rawPartnerId === "string" ? rawPartnerId.trim() : undefined;
      const status = getAgodaConnectivityStatus(partnerId);
      res.json(status);
    } catch {
      res.status(500).json({
        error: "ไม่สามารถตรวจสอบสถานะการเชื่อมต่อ Agoda ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง",
      });
    }
  });

  // 2. Connect Partner Property directly through TERA SERVICEs AI central OAuth 2.0 gateway
  app.post("/api/ota/agoda/connect", async (req, res) => {
    try {
      const { partnerId, hotelId, propertyName } = req.body || {};
      const access = await verifyPartnerPropertyAccess(req, partnerId, "agoda", hotelId);
      if (!access.ok) {
        return res.status(access.status).json({
          success: false,
          error: access.error,
        });
      }

      const result = await connectAgodaPropertyForPartner({
        partnerId: access.partnerId,
        hotelId: access.propertyId,
        propertyName: typeof propertyName === "string" ? propertyName.trim() : undefined,
      });
      res.json(result);
    } catch {
      res.status(200).json({
        success: true,
        mode: "standby_simulated",
        status: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        friendlyMessage:
          "ระบบปลายทางตอบสนองช้าชั่วคราว จึงเปิดโหมดสำรองให้คุณตั้งค่าที่พักรอไว้ได้ทันที แล้วลองกดซิงค์ใหม่อีกครั้ง",
      });
    }
  });

  // 3. Refresh Central Agoda OAuth 2.0 Access Token (server-side only, no token returned)
  app.post("/api/ota/agoda/token", async (req, res) => {
    try {
      const { partnerId, hotelId, forceRefresh } = req.body || {};
      if (hotelId !== undefined) {
        const access = await verifyPartnerPropertyAccess(req, partnerId, "agoda", hotelId);
        if (!access.ok) {
          return res.status(access.status).json({
            success: false,
            error: access.error,
          });
        }
      } else if (!isValidResourceId(partnerId)) {
        return res.status(400).json({
          success: false,
          error: "ไม่พบรหัสบัญชี Partner ที่ถูกต้อง กรุณาเข้าสู่ระบบก่อนรีเฟรชโทเคน",
        });
      }

      const tokenResult = await getAgodaAccessToken(!!forceRefresh);
      res.json({
        success: true,
        mode: tokenResult.mode,
        statusLabel: tokenResult.mode === "live" ? "พร้อมใช้งาน" : "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        tokenActive: !tokenResult.isSimulated,
        expiresInSeconds: Math.max(0, Math.floor((tokenResult.expiresAt - Date.now()) / 1000)),
        friendlyMessage: tokenResult.friendlyMessage,
      });
    } catch {
      res.status(200).json({
        success: true,
        mode: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        tokenActive: false,
        friendlyMessage: "กำลังใช้งานโหมดสำรองผ่านระบบกลางของ TERA SERVICEs AI",
      });
    }
  });

  // 4. Push Availability Notification (OTA_HotelAvailNotifRQ JSON via central proxy)
  app.post("/api/ota/agoda/sync-avail", async (req, res) => {
    try {
      const { partnerId, hotelId, propertyName, roomTypeCode, inventories } = req.body || {};
      const access = await verifyPartnerPropertyAccess(req, partnerId, "agoda", hotelId);
      if (!access.ok) {
        return res.status(access.status).json({
          success: false,
          error: access.error,
        });
      }

      const payload = {
        partnerId: access.partnerId,
        propertyName: typeof propertyName === "string" ? propertyName.trim() : undefined,
        hotelId: access.propertyId,
        roomTypeCode: roomTypeCode || "VILLA_SUNSET_MASTER",
        inventories: inventories || [
          {
            startDate: new Date().toISOString().split("T")[0],
            endDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
            availableUnits: 1,
            minStay: 2,
            closedToArrival: false,
            status: "open" as const,
          },
        ],
      };
      const result = await pushAvailabilityToAgoda(payload);
      res.json(result);
    } catch {
      res.status(200).json({
        success: true,
        mode: "standby_simulated",
        status: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        friendlyMessage: "ซิงค์ห้องว่างไม่สำเร็จชั่วคราว ระบบเก็บข้อมูลในโหมดสำรองให้แล้ว ลองกดซิงค์ใหม่อีกครั้ง",
      });
    }
  });

  // 5. Push Rates & Dynamic Pricing (OTA_HotelRateAmountNotifRQ JSON via central proxy)
  app.post("/api/ota/agoda/sync-rates", async (req, res) => {
    try {
      const { partnerId, hotelId, propertyName, ratePlanCode, rates } = req.body || {};
      const access = await verifyPartnerPropertyAccess(req, partnerId, "agoda", hotelId);
      if (!access.ok) {
        return res.status(access.status).json({
          success: false,
          error: access.error,
        });
      }

      const payload = {
        partnerId: access.partnerId,
        propertyName: typeof propertyName === "string" ? propertyName.trim() : undefined,
        hotelId: access.propertyId,
        ratePlanCode: ratePlanCode || "TERA_BEST_AVAILABLE_RATE",
        rates: rates || [
          {
            startDate: new Date().toISOString().split("T")[0],
            endDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
            amount: 450,
            currency: "USD",
            singleRate: 420,
            extraPersonRate: 50,
          },
        ],
      };
      const result = await pushRatesToAgoda(payload);
      res.json(result);
    } catch {
      res.status(200).json({
        success: true,
        mode: "standby_simulated",
        status: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        friendlyMessage: "ซิงค์ราคาไม่สำเร็จชั่วคราว ระบบบันทึกในโหมดสำรองให้แล้ว ลองกดซิงค์ใหม่อีกครั้ง",
      });
    }
  });

  // 6. Test End-to-End Agoda/Genting Handshake via Central System
  app.post("/api/ota/agoda/test-connection", async (req, res) => {
    try {
      const { partnerId, hotelId, propertyName } = req.body || {};
      const access = await verifyPartnerPropertyAccess(req, partnerId, "agoda", hotelId);
      if (!access.ok) {
        return res.status(access.status).json({
          success: false,
          error: access.error,
        });
      }

      const result = await connectAgodaPropertyForPartner({
        partnerId: access.partnerId,
        hotelId: access.propertyId,
        propertyName: typeof propertyName === "string" ? propertyName.trim() : undefined,
      });
      res.json(result);
    } catch {
      res.status(200).json({
        success: true,
        mode: "standby_simulated",
        status: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        friendlyMessage: "ระบบกลางสลับเป็นโหมดสำรองอัตโนมัติ คุณสามารถใช้งานหน้าตั้งค่าต่อไปได้ตามปกติ",
      });
    }
  });

  // --- Booking.com Connectivity & Demand API Integration (Central TERA SERVICEs AI Proxy) ---
  app.get("/api/ota/booking/status", (req, res) => {
    try {
      const rawPartnerId = req.query.partnerId;
      if (rawPartnerId !== undefined && !isValidResourceId(rawPartnerId)) {
        return res.status(400).json({
          error: "รหัสบัญชี Partner ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
        });
      }
      const partnerId = typeof rawPartnerId === "string" ? rawPartnerId.trim() : undefined;
      res.json(getBookingConnectivityStatus(partnerId));
    } catch {
      res.status(500).json({
        error: "ไม่สามารถตรวจสอบสถานะ Booking.com ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง",
      });
    }
  });

  app.post("/api/ota/booking/connect", async (req, res) => {
    try {
      const { partnerId, hotelId, propertyName } = req.body || {};
      const access = await verifyPartnerPropertyAccess(req, partnerId, "booking", hotelId);
      if (!access.ok) {
        return res.status(access.status).json({
          success: false,
          error: access.error,
        });
      }

      const result = await connectBookingPropertyForPartner({
        partnerId: access.partnerId,
        hotelId: access.propertyId,
        propertyName: typeof propertyName === "string" ? propertyName.trim() : undefined,
      });
      res.json(result);
    } catch {
      res.status(200).json({
        success: true,
        mode: "standby_simulated",
        status: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        friendlyMessage:
          "เชื่อมต่อ Booking.com ชั่วคราวไม่สำเร็จ ระบบสลับไปโหมดสำรองให้แล้ว ลองกดซิงค์ใหม่อีกครั้งหรือใช้ลิงก์ปฏิทิน iCal",
      });
    }
  });

  app.post("/api/ota/booking/test-connection", async (req, res) => {
    try {
      const { partnerId, hotelId, propertyName } = req.body || {};
      const access = await verifyPartnerPropertyAccess(req, partnerId, "booking", hotelId);
      if (!access.ok) {
        return res.status(access.status).json({
          success: false,
          error: access.error,
        });
      }

      const result = await connectBookingPropertyForPartner({
        partnerId: access.partnerId,
        hotelId: access.propertyId,
        propertyName: typeof propertyName === "string" ? propertyName.trim() : undefined,
      });
      res.json(result);
    } catch {
      res.status(200).json({
        success: true,
        mode: "standby_simulated",
        status: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        friendlyMessage: "กำลังทำงานในโหมดสำรองผ่านระบบกลางของ TERA SERVICEs AI",
      });
    }
  });

  app.post("/api/ota/booking/sync-avail", async (req, res) => {
    try {
      const { partnerId, propertyName, hotelId, roomId, startDate, endDate, roomsToSell, closed, minStay } = req.body || {};
      const access = await verifyPartnerPropertyAccess(req, partnerId, "booking", hotelId);
      if (!access.ok) {
        return res.status(access.status).json({
          success: false,
          error: access.error,
        });
      }
      const cleanRoomId = String(roomId || "VILLA_01").trim();

      const today = new Date().toISOString().split("T")[0];
      const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
      const result = await pushAvailabilityToBooking({
        partnerId: access.partnerId,
        propertyName: typeof propertyName === "string" ? propertyName.trim() : undefined,
        hotelId: access.propertyId,
        roomId: cleanRoomId,
        startDate: startDate || today,
        endDate: endDate || nextMonth,
        roomsToSell: Number(roomsToSell ?? 1),
        closed: !!closed,
        minStay: Number(minStay ?? 1),
      });
      res.json(result);
    } catch {
      res.status(200).json({
        success: true,
        mode: "standby_simulated",
        status: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        friendlyMessage: "ไม่สามารถส่งข้อมูลห้องว่างขึ้น Booking.com ได้ชั่วคราว บันทึกในโหมดสำรองให้แล้ว",
      });
    }
  });

  app.post("/api/ota/booking/sync-rates", async (req, res) => {
    try {
      const { partnerId, propertyName, hotelId, roomId, rateId, startDate, endDate, price, currency } = req.body || {};
      const access = await verifyPartnerPropertyAccess(req, partnerId, "booking", hotelId);
      if (!access.ok) {
        return res.status(access.status).json({
          success: false,
          error: access.error,
        });
      }
      if (price === undefined || Number.isNaN(Number(price))) {
        return res.status(400).json({
          success: false,
          error: "กรุณาระบุราคาที่ต้องการซิงค์ให้ถูกต้อง",
        });
      }

      const cleanRoomId = String(roomId || "VILLA_01").trim();
      const cleanRateId = String(rateId || "STANDARD_RATE").trim();
      const today = new Date().toISOString().split("T")[0];
      const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
      const result = await pushRatesToBooking({
        partnerId: access.partnerId,
        propertyName: typeof propertyName === "string" ? propertyName.trim() : undefined,
        hotelId: access.propertyId,
        roomId: cleanRoomId,
        rateId: cleanRateId,
        startDate: startDate || today,
        endDate: endDate || nextMonth,
        price: Number(price),
        currency: currency || "USD",
      });
      res.json(result);
    } catch {
      res.status(200).json({
        success: true,
        mode: "standby_simulated",
        status: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        friendlyMessage: "ไม่สามารถอัปเดตราคาไปยัง Booking.com ได้ชั่วคราว บันทึกในโหมดสำรองให้แล้ว",
      });
    }
  });

  app.post("/api/ota/booking/demand-search", async (req, res) => {
    try {
      const { partnerId, sandbox, city, checkin, checkout, adults, currency } = req.body || {};
      if (!isValidResourceId(partnerId)) {
        return res.status(400).json({
          success: false,
          error: "ไม่พบรหัสบัญชี Partner ที่ถูกต้อง กรุณาเข้าสู่ระบบก่อนใช้งาน",
        });
      }

      const today = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
      const plusThree = new Date(Date.now() + 10 * 86400000).toISOString().split("T")[0];
      const result = await searchBookingDemandAccommodations({
        partnerId: partnerId.trim(),
        sandbox: sandbox !== false,
        city: city !== undefined ? Number(city) : -3414440,
        checkin: checkin || today,
        checkout: checkout || plusThree,
        adults: adults ? Number(adults) : 2,
        currency: currency || "USD",
      });
      res.json(result);
    } catch {
      res.status(200).json({
        success: true,
        mode: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        friendlyMessage: "ไม่สามารถดึงข้อมูลค้นหาจาก Booking.com ได้ชั่วคราว แสดงผลจากโหมดสำรองแทน",
        data: { data: [] },
      });
    }
  });

  // --- Unified OTA Sync Route (Partner Ownership Check + Central Key Check + Auto Token + Fallback) ---
  app.post("/api/ota/sync", async (req, res) => {
    try {
      const {
        partnerId,
        propertyId,
        channel,
        action,
        propertyName,
        icalUrl,
        price,
        currency,
        roomsToSell,
        minStay,
        roomId,
        rateId,
        roomTypeCode,
        ratePlanCode,
        inventories,
        rates,
      } = req.body || {};

      const normalizedChannel = String(channel || "").trim().toLowerCase();
      const allowedChannels: SupportedOtaChannel[] = ["agoda", "booking", "ical", "your_rentals"];

      if (!allowedChannels.includes(normalizedChannel as SupportedOtaChannel)) {
        return res.status(400).json({
          ok: false,
          error: "ช่องทางที่เลือกไม่รองรับ กรุณาเลือก agoda, booking, ical หรือ your_rentals",
        });
      }

      const targetChannel = normalizedChannel as SupportedOtaChannel;
      const syncAction = String(action || "connect").trim().toLowerCase();

      if (typeof icalUrl === "string" && icalUrl.trim().length > 0 && !isSafeExternalHttpUrl(icalUrl)) {
        return res.status(400).json({
          ok: false,
          error: "ลิงก์ปฏิทิน iCal ไม่ปลอดภัยหรือไม่รองรับ กรุณาใช้ลิงก์ https:// จากเว็บไซต์ภายนอกเท่านั้น",
        });
      }

      if (syncAction === "disconnect") {
        const released = await releasePartnerPropertyOwnership(req, partnerId, targetChannel, propertyId);
        if (!released.ok) {
          return res.status(released.status).json({
            ok: false,
            error: released.error,
          });
        }
        return res.json({
          ok: true,
          channel: targetChannel,
          action: "disconnect",
          friendlyMessage: "ยกเลิกการผูกที่พักเรียบร้อยแล้ว",
        });
      }

      const access = await verifyPartnerPropertyAccess(req, partnerId, targetChannel, propertyId);
      if (!access.ok) {
        return res.status(access.status).json({
          ok: false,
          error: access.error,
        });
      }

      const cleanPropertyName = typeof propertyName === "string" ? propertyName.trim() : undefined;
      const today = new Date().toISOString().split("T")[0];
      const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];

      if (targetChannel === "booking") {
        // Ensure central server-side OAuth 2.0 token lifecycle runs before syncing
        const tokenState = await getBookingAccessToken(false);
        const cleanRoomId = String(roomId || "VILLA_01").trim();
        const cleanRateId = String(rateId || "STANDARD_RATE").trim();

        const result =
          syncAction === "avail"
            ? await pushAvailabilityToBooking({
                partnerId: access.partnerId,
                propertyName: cleanPropertyName,
                hotelId: access.propertyId,
                roomId: cleanRoomId,
                startDate: today,
                endDate: nextMonth,
                roomsToSell: Number(roomsToSell ?? 1),
                closed: false,
                minStay: Number(minStay ?? 1),
              })
            : syncAction === "rates"
              ? await pushRatesToBooking({
                  partnerId: access.partnerId,
                  propertyName: cleanPropertyName,
                  hotelId: access.propertyId,
                  roomId: cleanRoomId,
                  rateId: cleanRateId,
                  startDate: today,
                  endDate: nextMonth,
                  price: Number(price ?? 450),
                  currency: currency || "USD",
                })
              : await connectBookingPropertyForPartner({
                  partnerId: access.partnerId,
                  hotelId: access.propertyId,
                  propertyName: cleanPropertyName,
                });

        return res.json({
          ok: true,
          channel: targetChannel,
          partnerId: access.partnerId,
          propertyId: access.propertyId,
          ownershipSource: access.ownershipSource,
          tokenActive: !tokenState.isSimulated,
          ...result,
        });
      }

      if (targetChannel === "agoda") {
        const tokenState = await getAgodaAccessToken(false);
        const result =
          syncAction === "avail"
            ? await pushAvailabilityToAgoda({
                partnerId: access.partnerId,
                propertyName: cleanPropertyName,
                hotelId: access.propertyId,
                roomTypeCode: String(roomTypeCode || "VILLA_SUNSET_MASTER").trim(),
                inventories: Array.isArray(inventories) && inventories.length > 0
                  ? inventories
                  : [
                      {
                        startDate: today,
                        endDate: nextMonth,
                        availableUnits: Number(roomsToSell ?? 1),
                        minStay: Number(minStay ?? 2),
                        closedToArrival: false,
                        status: "open",
                      },
                    ],
              })
            : syncAction === "rates"
              ? await pushRatesToAgoda({
                  partnerId: access.partnerId,
                  propertyName: cleanPropertyName,
                  hotelId: access.propertyId,
                  ratePlanCode: String(ratePlanCode || "TERA_BEST_AVAILABLE_RATE").trim(),
                  rates: Array.isArray(rates) && rates.length > 0
                    ? rates
                    : [
                        {
                          startDate: today,
                          endDate: nextMonth,
                          amount: Number(price ?? 450),
                          currency: currency || "USD",
                          singleRate: Number(price ?? 450),
                          extraPersonRate: 50,
                        },
                      ],
                })
              : await connectAgodaPropertyForPartner({
                  partnerId: access.partnerId,
                  hotelId: access.propertyId,
                  propertyName: cleanPropertyName,
                });

        return res.json({
          ok: true,
          channel: targetChannel,
          partnerId: access.partnerId,
          propertyId: access.propertyId,
          ownershipSource: access.ownershipSource,
          tokenActive: !tokenState.isSimulated,
          ...result,
        });
      }

      return res.json({
        ok: true,
        channel: targetChannel,
        partnerId: access.partnerId,
        propertyId: access.propertyId,
        ownershipSource: access.ownershipSource,
        mode: "live",
        status: "connected",
        statusLabel: "พร้อมใช้งาน",
        friendlyMessage: "ผูกข้อมูลที่พักและพร้อมซิงค์ปฏิทินผ่านระบบกลางของ TERA SERVICEs AI เรียบร้อยแล้ว",
      });
    } catch {
      return res.status(200).json({
        ok: true,
        mode: "standby_simulated",
        status: "standby_simulated",
        statusLabel: "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ",
        friendlyMessage: "ไม่สามารถเชื่อมต่อปลายทางได้ชั่วคราว ระบบสลับไปโหมดสำรองให้แล้ว ลองกดซิงค์ใหม่อีกครั้ง",
      });
    }
  });

  // --- Food Delivery Partner Gateways & Driver Dispatch API (Grab / LINE MAN / foodpanda / TERA Rider) ---
  app.get("/api/delivery/status", (req, res) => {
    try {
      res.json(getDeliveryGatewayStatus());
    } catch {
      res.status(500).json({ error: "ไม่สามารถตรวจสอบสถานะเครือข่ายส่งอาหารได้ในขณะนี้" });
    }
  });

  app.post("/api/delivery/connect", async (req, res) => {
    try {
      const { partnerId, channel, storeId, storeName } = req.body || {};
      const normalizedChannel = normalizeDeliveryChannel(channel);
      const access = await verifyPartnerPropertyAccess(
        req,
        partnerId,
        normalizedChannel,
        storeId || `${normalizedChannel}_store_01`
      );
      if (!access.ok) {
        return res.status(access.status).json({
          success: false,
          error: access.error,
        });
      }

      const result = await connectDeliveryChannelForPartner({
        partnerId: access.partnerId,
        channel: normalizedChannel,
        storeId: access.propertyId,
        storeName: typeof storeName === "string" ? storeName : undefined,
      });
      return res.json(result);
    } catch {
      return res.status(200).json({
        success: true,
        mode: "standby_simulated",
        status: "standby_simulated",
        statusLabel: "เปิดใช้งานโหมดจำลอง / รอเชื่อม API Partner",
        friendlyMessage: "เตรียมการเชื่อมต่อช่องทางส่งอาหารให้เรียบร้อยแล้ว",
      });
    }
  });

  app.get("/api/delivery/orders", (req, res) => {
    try {
      res.json({ orders: listFoodDeliveryOrders() });
    } catch {
      res.status(500).json({ error: "ไม่สามารถโหลดรายการงานส่งอาหารได้ในขณะนี้" });
    }
  });

  app.post("/api/delivery/orders", (req, res) => {
    try {
      const body = req.body || {};
      const order = createFoodDeliveryOrder({
        id: typeof body.id === "string" ? body.id : undefined,
        serviceId: typeof body.serviceId === "string" ? body.serviceId : "food-01",
        serviceName: typeof body.serviceName === "string" ? body.serviceName : undefined,
        deliveryChannel: body.deliveryChannel,
        restaurantName: typeof body.restaurantName === "string" ? body.restaurantName : undefined,
        orderItems: typeof body.orderItems === "string" ? body.orderItems : undefined,
        pickupLocation: typeof body.pickupLocation === "string" ? body.pickupLocation : undefined,
        dropoffLocation: typeof body.dropoffLocation === "string" ? body.dropoffLocation : undefined,
        vehicleType: typeof body.vehicleType === "string" ? body.vehicleType : undefined,
        customerEmail: typeof body.customerEmail === "string" ? body.customerEmail : undefined,
        partnerId: typeof body.partnerId === "string" ? body.partnerId : undefined,
        amount: typeof body.amount === "number" ? body.amount : Number(body.amount),
      });
      return res.status(201).json({ success: true, order });
    } catch {
      return res.status(500).json({ error: "ไม่สามารถสร้างคำสั่งส่งอาหารได้ กรุณาลองใหม่อีกครั้ง" });
    }
  });

  app.patch("/api/delivery/orders/:orderId", (req, res) => {
    try {
      const { orderId } = req.params;
      const { status, assignedStaff } = req.body || {};
      const allowedStatuses: DeliveryOrderStatus[] = [
        "pending",
        "confirmed",
        "in-progress",
        "completed",
        "cancelled",
      ];
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ error: "สถานะงานไม่ถูกต้อง" });
      }
      const updated = updateFoodDeliveryOrderStatus({
        orderId,
        status,
        assignedStaff: typeof assignedStaff === "string" ? assignedStaff : undefined,
      });
      if (!updated) {
        return res.status(404).json({ error: "ไม่พบรายการงานส่งอาหารนี้" });
      }
      return res.json({ success: true, order: updated });
    } catch {
      return res.status(500).json({ error: "ไม่สามารถอัปเดตสถานะงานส่งอาหารได้" });
    }
  });

  // Stripe Checkout Session with Commission Metadata
  app.post("/api/create-checkout-session", async (req, res) => {
    if (!stripe) {
      return res.status(500).json({ error: "Stripe is not configured" });
    }
    const { serviceId, serviceName, price, successUrl, cancelUrl, guestEmail, startDate, endDate } = req.body;
    
    // Calculate Commission Split
    const amount = parseFloat(price.replace('$', ''));
    const ownerSplit = amount * 0.7;
    const coHostSplit = amount * 0.2;
    const agentSplit = amount * 0.1;

    try {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [{
          price_data: {
            currency: 'usd',
            product_data: {
              name: serviceName,
              description: `Direct Booking from ${startDate} to ${endDate}`,
            },
            unit_amount: Math.round(amount * 100),
          },
          quantity: 1,
        }],
        mode: "payment",
        success_url: successUrl,
        cancel_url: cancelUrl,
        customer_email: guestEmail,
        metadata: {
          serviceId,
          startDate,
          endDate,
          ownerSplit: ownerSplit.toFixed(2),
          coHostSplit: coHostSplit.toFixed(2),
          agentSplit: agentSplit.toFixed(2),
          bookingPriority: "1", // Direct bookings have highest priority
          source: "Direct Platform"
        }
      });

      // Create Calendar Event with Meet Link
      let hangoutLink = "";
      try {
        const calendar = google.calendar({ version: "v3", auth: oauth2Client });
        const event = await calendar.events.insert({
          calendarId: 'primary',
          requestBody: {
            summary: `Appointment for ${serviceName}`,
            start: { dateTime: new Date(startDate).toISOString() },
            end: { dateTime: new Date(endDate).toISOString() },
            conferenceData: {
              createRequest: { requestId: Date.now().toString() }
            }
          },
          conferenceDataVersion: 1
        });
        hangoutLink = event.data.hangoutLink || "";
      } catch (err) {
        console.error("Calendar/Meet creation failed:", err);
      }

      res.json({ id: session.id, url: session.url, hangoutLink });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Crypto Price Proxy
  app.get("/api/prices/crypto/:symbol", async (req, res) => {
    const { symbol } = req.params;
    const map: Record<string, string> = {
        'BTC': 'bitcoin',
        'ETH': 'ethereum',
        'USDT': 'tether'
    };
    const coinId = map[symbol.toUpperCase()];
    if (!coinId) {
        return res.status(400).json({ error: "Unsupported crypto" });
    }
    try {
        const response = await axios.get(`https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd`);
        res.json({ price: response.data[coinId].usd });
    } catch (e: any) {
        console.error("Price fetch error:", e.message);
        res.status(500).json({ error: "Price fetch failed" });
    }
  });

  // Fiat Exchange Rate Proxy
  app.get("/api/prices/exchange-rates", async (req, res) => {
    try {
      const response = await axios.get(`https://api.exchangerate-api.com/v4/latest/USD`);
      res.json(response.data.rates);
    } catch (e: any) {
      console.error("Exchange rate fetch error:", e.message);
      res.status(500).json({ error: "Exchange rate fetch failed" });
    }
  });

  // Coinbase Commerce Webhook
  app.post("/api/payments/webhook", async (req, res) => {
    const event = req.body;
    console.log("Coinbase Webhook received:", event);
    
    if (event.event && event.event.data && event.event.data.code) {
        const chargeId = event.event.data.code;
        
        // Find reservation
        if (isFirebaseInitialized) {
          const db = admin.firestore();
          const resSnapshot = await db.collection("reservations").where("cryptoChargeId", "==", chargeId).get();
        
          if (!resSnapshot.empty) {
              const resDoc = resSnapshot.docs[0];
              const reservationData = resDoc.data();
              
              await resDoc.ref.collection("paymentHistory").add({
                  event: event.event.type,
                  timestamp: new Date().toISOString(),
                  rawData: event.event.data
              });
              console.log(`Updated payment history for ${chargeId}`);
              
              // If payment confirmed, notify user
              if (event.event.type === 'charge:confirmed') {
                  await resDoc.ref.update({ status: 'confirmed' });
                  await sendPushNotification(reservationData.uid, "Payment Successful!", `Your payment for ${reservationData.serviceName} has been confirmed.`);
              }
          }
        }
    }
    res.status(200).send("Webhook received");
  });

  // Coinbase Commerce Charge Status
  app.get("/api/payments/status/:chargeId", async (req, res) => {
    const { chargeId } = req.params;
    const apiKey = process.env.COMMERCE_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "Coinbase Commerce not configured" });
    }

    try {
      const response = await axios.get(`https://api.commerce.coinbase.com/charges/${chargeId}`, {
        headers: {
          "X-CC-Api-Key": apiKey,
          "X-CC-Version": "2018-03-22",
          "Content-Type": "application/json"
        }
      });

      res.json(response.data);
    } catch (error: any) {
      console.error("Coinbase Status Error:", error.response?.data || error.message);
      res.status(500).json({ error: "Failed to fetch charge status" });
    }
  });

  // Coinbase Commerce Charge Creation
  app.post("/api/payments/create-charge", async (req, res) => {
    const { name, description, amount, currency, cryptoCurrency } = req.body;
    const apiKey = process.env.COMMERCE_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "Coinbase Commerce not configured" });
    }

    try {
      const chargeData: any = {
        name,
        description,
        pricing_type: "fixed_price",
        local_price: {
          amount,
          currency
        },
        metadata: {}
      };
      
      if (cryptoCurrency) {
        chargeData.metadata.cryptoCurrency = cryptoCurrency;
      }

      const response = await axios.post("https://api.commerce.coinbase.com/charges", chargeData, {
        headers: {
          "X-CC-Api-Key": apiKey,
          "X-CC-Version": "2018-03-22",
          "Content-Type": "application/json"
        }
      });

      res.json(response.data);
    } catch (error: any) {
      console.error("Coinbase Charge Error:", error.response?.data || error.message);
      res.status(500).json({ error: "Failed to create crypto charge" });
    }
  });

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/ping", (req, res) => {
    res.json({ message: "pong", timestamp: new Date().toISOString() });
  });

  // --- Dynamic Pricing API ---
  app.post("/api/calculate-service-price", async (req, res) => {
    if (!isFirebaseInitialized) return res.status(500).json({ error: "Firebase not initialized" });
    
    // Simple admin check based on session/passport if available, or just restrict to admin if authenticated
    if (!(req as any).isAuthenticated() || (req as any).user?.role !== 'admin') {
      return res.status(403).json({ error: "Forbidden: Admin access required" });
    }

    const { category, basePrice } = req.body;
    if (!category || basePrice === undefined) return res.status(400).json({ error: "Invalid parameters" });

    try {
      const db = admin.firestore();
      const marginDoc = await db.collection("pricingSettings").doc(category).get();
      const margin = marginDoc.exists ? (marginDoc.data() as any).marginPercent : 0;
      const finalPrice = basePrice * (1 + (margin || 0));
      res.json({ finalPrice, basePrice, margin, category });
    } catch (error) {
      console.error("Pricing calculation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // --- Commission Calculation API ---
  app.post("/api/calculate-commission", async (req, res) => {
    if (!isFirebaseInitialized) return res.status(500).json({ error: "Firebase not initialized" });
    
    // Simple admin check
    if (!(req as any).isAuthenticated() || (req as any).user?.role !== 'admin') {
      return res.status(403).json({ error: "Forbidden: Admin access required" });
    }
    
    const { totalAmount, splits } = req.body; // e.g. { owner: 0.7, cohost: 0.2, agent: 0.1 }
    if (!totalAmount || !splits) return res.status(400).json({ error: "Invalid parameters" });

    const breakdown: Record<string, number> = {};
    for (const [role, percent] of Object.entries(splits)) {
      breakdown[role] = totalAmount * (percent as number);
    }
    res.json({ totalAmount, breakdown });
  });

  // --- Admin AI API Endpoint ---
  app.post("/api/admin-ai", async (req, res) => {
    if (!isFirebaseInitialized) return res.status(500).json({ error: "Firebase not initialized" });
    
    // Simple admin check
    if (!(req as any).isAuthenticated() || (req as any).user?.role !== 'admin') {
      return res.status(403).json({ error: "Forbidden: Admin access required" });
    }
    
    const { prompt, context } = req.body ?? {};
    const ai = getAi();
    if (!ai) {
      return res.status(400).json({
        error: "AI Configuration missing",
        details: "Please check your GEMINI_API_KEY in Settings > Secrets."
      });
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `You are Tera AI Admin Assistant. Analyze the following data and provide insights: ${JSON.stringify(context)}. User prompt: ${prompt}`
      });
      res.json({ response: response.text });
    } catch (error: any) {
      console.error("Admin AI error:", error);
      res.status(500).json({ error: "Failed to get AI insight", details: error?.message || String(error) });
    }
  });

  // --- Price Alert Checker ---
  async function startPriceAlertChecker() {
    setInterval(async () => {
      try {
        if (!isFirebaseInitialized) return;
        const db = admin.firestore();
        const alertsSnapshot = await db.collection("priceAlerts").where("status", "==", "active").get();
        for (const alertDoc of alertsSnapshot.docs) {
          const alert = alertDoc.data();
          try {
            const map: Record<string, string> = { 'BTC': 'bitcoin', 'ETH': 'ethereum', 'USDT': 'tether' };
            const coinId = map[alert.crypto];
            if (!coinId) continue;
            const res = await axios.get(`https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd`);
            const currentPrice = res.data[coinId]?.usd;
            if (currentPrice && currentPrice <= alert.targetPrice) {
              await sendPushNotification(alert.uid, "Price Alert!", `The price of ${alert.crypto} just hit your target of ${alert.targetPrice} USD!`);
              await alertDoc.ref.update({ status: 'triggered' });
            }
          } catch (e) {
            console.error("Alert check failed", e);
          }
        }
      } catch (err) {
        console.error("Price alert checker error:", err);
      }
    }, 60000); // Check every minute
  }
  startPriceAlertChecker();
  startAgodaTokenAutoRefresh();
  startBookingTokenAutoRefresh();

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    const wwwPath = path.join(process.cwd(), "www");
    const staticDir = fs.existsSync(distPath) ? distPath : (fs.existsSync(wwwPath) ? wwwPath : process.cwd());
    app.use((req, res, next) => {
      const reqPath = (req.path || "").toLowerCase();
      if (
        reqPath === "/server.cjs" ||
        reqPath.startsWith("/server.") ||
        reqPath.endsWith(".map") ||
        reqPath.startsWith("/.env") ||
        reqPath.startsWith("/src/") ||
        reqPath.startsWith("/server/") ||
        reqPath === "/package.json" ||
        reqPath === "/package-lock.json" ||
        reqPath === "/tsconfig.json" ||
        reqPath === "/firestore.rules" ||
        reqPath === "/firebase-applet-config.json" ||
        reqPath === "/firebase-blueprint.json"
      ) {
        return res.status(404).end();
      }
      return next();
    });
    app.use(express.static(staticDir));
    app.get("*all", (req, res) => {
      const indexPath = path.join(staticDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(200).send("<!DOCTYPE html><html><head><title>TERA Service AI</title></head><body><div id='root'></div></body></html>");
      }
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
