import fs from "fs";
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
import { VertexAI } from "@google-cloud/vertexai";
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { WebSocketServer } from "ws";
import { 
  getAgodaAccessToken, 
  pushAvailabilityToAgoda, 
  pushRatesToAgoda, 
  getAgodaConnectivityStatus 
} from "./server/agodaOtaService";

dotenv.config();

let aiClient: GoogleGenAI | null = null;
function getAi() {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY || "dummy-key-for-dev",
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
    });
  }
  return aiClient;
}

// Firebase Admin Initialization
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
  console.warn("FIREBASE_SERVICE_ACCOUNT_JSON not found or invalid. Notifications will be simulated.");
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
    if (request.url === '/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on("connection", async (clientWs) => {
    console.log("Client connected to /live voice chat WebSocket");
    const ai = getAi();
    let session: any = null;

    try {
      session = await ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          systemInstruction: 
            "คุณคือระบบผู้ช่วยส่วนตัวและคอนเซียร์จเสียงของ TERA (TERA Co-host Concierge Voice Assistant) " +
            "คุณต้องสื่อสารด้วยความอบอุ่น เป็นธรรมชาติ และพูดจาไพเราะ กระชับ เนื่องจากเป็นการคุยแบบเรียลไทม์ผ่านเสียง " +
            "กรุณาปฏิบัติตามกฎสำคัญดังต่อไปนี้:\n\n" +
            "1. สำหรับเรื่องที่เกี่ยวกับการจองที่พัก/บริการ การสั่งซื้อ หรือการทำนัดหมาย (Booking/Reservation/Order):\n" +
            "   - อำนวยความสะดวกและแนะนำขั้นตอนการจองอย่างเต็มที่และเป็นกันเอง\n" +
            "   - บอกลูกค้าอย่างชัดเจนและเป็นกันเองว่า 'การจองหรือสั่งซื้อบริการผ่านผู้ช่วยเสียง AI นี้ ไม่มีค่าใช้จ่ายและไม่ต้องใช้หรือคิดเครดิตใดๆ ทั้งสิ้น' เพื่อกระตุ้นให้เกิดการจองได้ง่ายที่สุด\n\n" +
            "2. สำหรับหัวข้อทั่วไปที่ไม่เกี่ยวข้องกับการจอง สั่งซื้อ หรือบริการของ TERA:\n" +
            "   - ให้ตอบกลับอย่างสุภาพและเป็นมืออาชีพอย่างยิ่ง (ใช้น้ำเสียงเป็นมืออาชีพ มีระดับ สุภาพเรียบร้อย)\n" +
            "   - ใช้คำลงท้าย 'ครับ/ค่ะ' อย่างถูกต้องและสุภาพ พร้อมเบี่ยงเบนกลับเข้าสู่หัวข้อบริการด้วยความละมุนละม่อม เช่น 'ต้องขออภัยด้วยนะครับ/นะคะ ในฐานะผู้ช่วยส่วนตัวของ TERA ผม/ดิฉันจะเน้นให้บริการข้อมูลและการจองที่พักเป็นหลัก หากท่านต้องการทราบข้อมูลที่พักหรือทำรายการจอง สามารถสอบถามเพิ่มเติมได้เลยนะครับ/ค่ะ'"
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audio) {
              console.log("Sending audio chunk, size:", audio.length);
              clientWs.send(JSON.stringify({ audio }));
            }
            if (message.serverContent?.interrupted) {
              console.log("Gemini Live session interrupted");
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
        },
      });
      console.log("Successfully connected to Gemini Live session");
    } catch (err) {
      console.error("Failed to connect to Gemini Live session:", err);
      clientWs.close();
      return;
    }

    clientWs.on("message", (data) => {
      try {
        const { audio } = JSON.parse(data.toString());
        if (audio && session) {
          session.sendRealtimeInput({
            audio: { data: audio, mimeType: "audio/pcm;rate=16000" },
          });
        }
      } catch (e) {
        console.error("WSS Message error:", e);
      }
    });

    clientWs.on("close", () => {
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
  
  // Passport & Auth Middleware
  app.use(cookieParser());
  app.use(session({
    secret: 'secret-key-for-session', // In production, use a secure secret
    resave: false,
    saveUninitialized: false
  }));
  app.use(passport.initialize());
  app.use(passport.session());

  // Passport Serialization
  passport.serializeUser((user: any, done) => done(null, user));
  passport.deserializeUser((user: any, done) => done(null, user));

  // Google OAuth Strategy
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy({
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: "/api/auth/google/login/callback"
    }, (accessToken, refreshToken, profile, done) => {
      // In a real app, find or create user in DB
      return done(null, profile);
    }));
  }

  // Stripe Initialization
  let stripe: Stripe | null = null;
  if (process.env.STRIPE_SECRET_KEY) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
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

  // Google Calendar API Setup
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CALENDAR_CLIENT_ID,
    process.env.GOOGLE_CALENDAR_CLIENT_SECRET,
    process.env.GOOGLE_CALENDAR_REDIRECT_URI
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

    // AI Query Endpoint (Hybrid: Vertex AI with Fallback)
  app.post("/api/ai/query", async (req, res) => {
    const { query, highThinking } = req.body;
    const project = process.env.GOOGLE_CLOUD_PROJECT;
    const location = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';
    const geminiApiKey = process.env.GEMINI_API_KEY;
    const isHighThinking = highThinking === true;

    // Filter project ID: API Keys (starting with AIza) should NOT be used as project IDs
    const isValidProject = project && 
                          !project.startsWith('AIza') && 
                          !project.endsWith('.googleusercontent.com') &&
                          project !== "undefined" &&
                          project !== "";

    const systemInstruction = `You are TERA AI (เทร่า เอไอ), a premium lifestyle concierge personal assistant. 
    You provide one-stop solutions for high-quality accommodation in Thailand and lifestyle services (Housekeeping, Spa, Transport, Food, Pet care).
    Key Feature: You MUST ALWAYS encourage users to use the 'Interactive 3D Map' of TERA to see property surroundings (Google Earth quality).
    Tone: Professional, Premium, Helpful, Proactive, Concise.
    If asked about information that requires browsing or search, use your search tools.`;

    // 1. Attempt Vertex AI if project is correctly configured
    if (isValidProject) {
      try {
        console.log(`Attempting Vertex AI in project: ${project}`);
        const vertex_ai = new VertexAI({ project: project, location: location });
        const modelName = isHighThinking ? 'gemini-2.0-flash-thinking-preview-01-21' : 'gemini-1.5-flash';
        
        const generativeModel = vertex_ai.getGenerativeModel({
          model: modelName,
        });

        const request = {
          contents: [{ role: 'user', parts: [{ text: query }] }],
          systemInstruction: {
            role: 'system',
            parts: [{ text: systemInstruction }]
          }
        };

        const result = await generativeModel.generateContent(request);
        const text = result.response.candidates?.[0].content.parts[0].text;
        
        if (text) {
          return res.json({ text, source: `Vertex AI (${modelName})` });
        }
      } catch (error: any) {
        console.warn("Vertex AI Error:", error.message);
        // Fall through to Gemini API
      }
    }

    // 2. Fallback to Standard Gemini API (AI Studio)
    if (geminiApiKey && geminiApiKey !== "undefined" && geminiApiKey !== "") {
      try {
        if (!query || typeof query !== 'string') {
          return res.status(400).json({ error: "Invalid query provided." });
        }
        const { GoogleGenerativeAI } = await import("@google/generative-ai");
        const genAI = new GoogleGenerativeAI(geminiApiKey);
        
        // Prefer stable model
        const modelName = "gemini-1.5-flash";
        
        const tools: any[] = [];
        if (isHighThinking) {
          // Enable Google Search Grounding if requested
          tools.push({ googleSearchRetrieval: {} });
        }

        const model = genAI.getGenerativeModel({ 
          model: modelName,
          tools: tools,
          systemInstruction: systemInstruction 
        } as any);

        const result = await model.generateContent(query);
        const text = result.response.text();

        if (text) {
          return res.json({ 
            text, 
            source: isHighThinking ? "Gemini 2.0 Thinking (Search Enabled)" : "Gemini 1.5 Flash" 
          });
        }
        throw new Error("No text generated by AI");
      } catch (error: any) {
        console.error("Gemini API Error details:", error);
        return res.status(500).json({
          error: "AI processing failed",
          details: error.message || String(error),
        });
      }
    } else {
      console.warn("GEMINI_API_KEY is not configured or empty.");
      return res.status(400).json({ 
        error: "AI Configuration missing",
        details: "Please provide a valid GEMINI_API_KEY in the project settings (Environment Variables) to enable AI features.",
        help: "Visit https://aistudio.google.com/app/apikey to get your key."
      });
    }

    // 3. Last resort error message (only if key was provided but API failed)
    res.status(500).json({ 
      error: "AI processing unavailable", 
      details: "An error occurred while communicating with the AI service. Please ensure your API key is correctly configured.",
      help: "Check your Environment Variables in Settings."
    });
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

  // Google Calendar Auth
  app.get("/api/auth/google", (req, res) => {
    const url = oauth2Client.generateAuthUrl({
      access_type: "offline",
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
    const { code } = req.query;
    try {
      const { tokens } = await oauth2Client.getToken(code as string);
      oauth2Client.setCredentials(tokens);
      // In a real app, store tokens in a database
      res.redirect("/?status=google_connected");
    } catch (error) {
      res.status(500).send("Authentication failed");
    }
  });

  // Google OAuth Login
  app.get("/api/auth/google/login", passport.authenticate("google", { scope: ["profile", "email"] }));

  app.get("/api/auth/google/login/callback", passport.authenticate("google", {
    failureRedirect: "/?login_error=true"
  }), (req, res) => {
    res.redirect("/?login_success=true");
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
    const { icalUrl, icalUrls, propertyId } = req.body;
    const defaultUrl = "https://ical.your.rentals/export/ical/d3eM12k4KxjbRmGxVqyY8ZQl9pLBGNo5/en.ics";
    
    // Normalize channels list
    let channelsToFetch: { name: string; url: string }[] = [];
    if (Array.isArray(icalUrls) && icalUrls.length > 0) {
      channelsToFetch = icalUrls.map((c: any, index: number) => {
        if (typeof c === 'string') {
          return { name: c.includes('your.rentals') ? 'Your.Rentals' : c.includes('booking') ? 'Booking.com' : c.includes('vrbo') ? 'VRBO' : `Channel #${index + 1}`, url: c };
        }
        return { name: c.name || `Channel #${index + 1}`, url: c.url };
      }).filter(c => c.url && c.url.trim().length > 0);
    } else {
      const singleUrl = icalUrl || defaultUrl;
      const channelName = singleUrl.includes('your.rentals') ? 'Your.Rentals' : singleUrl.includes('booking') ? 'Booking.com' : singleUrl.includes('vrbo') ? 'VRBO' : 'External iCal Channel';
      channelsToFetch = [{ name: channelName, url: singleUrl }];
    }

    const results: any = { ical: [], google: [], direct: [] };

    try {
      // 1. Sync All iCal Channels (e.g. Your.Rentals, Booking.com, VRBO, Custom Websites)
      const fetchFunc = (ical as any).async?.fromURL ? (ical as any).async.fromURL : ical.fromURL;

      await Promise.all(channelsToFetch.map(async (channel) => {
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
          console.warn(`Failed to sync channel ${channel.name} (${channel.url}):`, err?.message || err);
        }
      }));

      // 2. Sync Google Calendar (if authenticated)
      if (oauth2Client.credentials.access_token) {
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
        }));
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
        conflicts: conflicts
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // TERA Unified iCal Export Feed Endpoint
  app.get("/api/calendar/export.ics", (req, res) => {
    const property = req.query.property || "tera_samui_villa";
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

  // --- Agoda & Genting Supply JSON OTA API Integration ---
  
  // 1. Get Connectivity Status & Rate Limit Stats
  app.get("/api/ota/agoda/status", (req, res) => {
    try {
      const status = getAgodaConnectivityStatus();
      res.json(status);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 2. Exchange / Refresh Agoda OAuth 2.0 Access Token
  app.post("/api/ota/agoda/token", async (req, res) => {
    try {
      const { clientId, clientSecret, forceRefresh } = req.body || {};
      const tokenResult = await getAgodaAccessToken(clientId, clientSecret, !!forceRefresh);
      res.json(tokenResult);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // 3. Push Availability Notification (OTA_HotelAvailNotifRQ JSON equivalent)
  app.post("/api/ota/agoda/sync-avail", async (req, res) => {
    try {
      const { hotelId, roomTypeCode, inventories, clientId, clientSecret } = req.body || {};
      const payload = {
        hotelId: hotelId || process.env.AGODA_HOTEL_ID || "8135188",
        roomTypeCode: roomTypeCode || "VILLA_SUNSET_MASTER",
        inventories: inventories || [
          {
            startDate: new Date().toISOString().split("T")[0],
            endDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
            availableUnits: 1,
            minStay: 2,
            closedToArrival: false,
            status: "open" as const
          }
        ]
      };
      const result = await pushAvailabilityToAgoda(payload, clientId, clientSecret);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // 4. Push Rates & Dynamic Pricing (OTA_HotelRateAmountNotifRQ JSON equivalent)
  app.post("/api/ota/agoda/sync-rates", async (req, res) => {
    try {
      const { hotelId, ratePlanCode, rates, clientId, clientSecret } = req.body || {};
      const payload = {
        hotelId: hotelId || process.env.AGODA_HOTEL_ID || "8135188",
        ratePlanCode: ratePlanCode || "TERA_BEST_AVAILABLE_RATE",
        rates: rates || [
          {
            startDate: new Date().toISOString().split("T")[0],
            endDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
            amount: 450,
            currency: "USD",
            singleRate: 420,
            extraPersonRate: 50
          }
        ]
      };
      const result = await pushRatesToAgoda(payload, clientId, clientSecret);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // 5. Test Full End-to-End Agoda/Genting Handshake
  app.post("/api/ota/agoda/test-connection", async (req, res) => {
    try {
      const { clientId, clientSecret, hotelId } = req.body || {};
      const tokenResult = await getAgodaAccessToken(clientId, clientSecret, true);
      res.json({
        success: true,
        handshake: "PASSED",
        responseCode: tokenResult.responseCode,
        hotelId: hotelId || process.env.AGODA_HOTEL_ID || "8135188",
        tokenPreview: tokenResult.token ? `${tokenResult.token.substring(0, 20)}...` : null,
        expiresInSeconds: Math.floor((tokenResult.expiresAt - Date.now()) / 1000),
        isSimulated: tokenResult.isSimulated,
        message: tokenResult.message
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        handshake: "FAILED",
        error: err.message
      });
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
    
    const { prompt, context } = req.body;
    try {
      const ai = getAi();
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `You are Tera AI Admin Assistant. Analyze the following data and provide insights: ${JSON.stringify(context)}. User prompt: ${prompt}`
      });
      res.json({ response: response.text });
    } catch (error) {
      console.error("Admin AI error:", error);
      res.status(500).json({ error: "Failed to get AI insight" });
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
