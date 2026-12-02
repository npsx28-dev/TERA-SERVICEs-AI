# TERA SERVICEs AI

**Intelligent Digital Workspace & Lifestyle Concierge** — connecting AI voice & chat assistance, pre-reservation destination weather advisories, curated stays & lifestyle services, interactive 3D property maps, and multi-channel OTA calendar synchronization.

- **Live Hosting:** https://teraservice-app.web.app
- **License:** Apache-2.0 (`LICENSE`)

---

## Key Capabilities

- **AI Concierge & Live Voice (`Gemini API` / Live WebSocket `/live`)**: Real-time bidirectional voice conversation (16kHz PCM mic input / 24kHz PCM audio playback) and text concierge backed by `@google/genai` on Express.
- **Pre-Reservation Weather Advisory**: Destination weather forecasts and safety alerts (rain probability, wind speed, severity levels) via Open-Meteo before confirming stays or outdoor services.
- **Stays & Lifestyle Services Marketplace**: Curated villas, penthouses, suites, and on-demand lifestyle services (housekeeping, spa, airport transfer, pool care, gardening, private chef, laundry, pet care).
- **Interactive Property Maps**: Property geolocation and map views powered by `@vis.gl/react-google-maps`.
- **Multi-Channel OTA & Calendar Sync**: Centralized iCal import/export, conflict detection, and partner channel connections (Agoda, Booking.com, Your.Rentals) managed server-side.
- **Firebase Integration**: User authentication and Firestore persistence (`teraservice-app`).

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Motion, Lucide React
- **Backend:** Node.js, Express 5, WebSocket (`ws`), `@google/genai`
- **Cloud & Data:** Firebase Auth, Cloud Firestore, Firebase Hosting, Google Cloud Run

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your credentials locally (never commit `.env` files or API keys):

```bash
cp .env.example .env
```

Required / optional variables (see `.env.example`):
- `GEMINI_API_KEY` — Server-side Gemini API key for AI Concierge & Live Voice
- `GOOGLE_MAPS_API_KEY` — Interactive map tiles
- `VITE_FIREBASE_*` & `FIREBASE_PROJECT_ID` — Firebase Web & Firestore config
- `VITE_WS_BASE_URL` — Optional Cloud Run `wss://` origin when hosting frontend separately on Firebase Hosting

### 3. Run Locally

```bash
npm run dev
```

The app and Express API/WebSocket server run on `http://localhost:3000`.

### 4. Production Build & Deploy

```bash
npm run build
```

- **Backend + Full-Stack Container (Cloud Run):**
  ```bash
  gcloud config set project teraservice-app
  gcloud run deploy tera-services-ai --source . --region asia-southeast1 --allow-unauthenticated
  ```
- **Frontend Hosting (Firebase Hosting):**
  ```bash
  npx firebase-tools use teraservice-app
  npx firebase-tools deploy --only hosting
  ```
