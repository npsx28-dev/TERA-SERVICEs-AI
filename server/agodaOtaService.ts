import axios from 'axios';

export interface AgodaTokenResponse {
  success: boolean;
  responseCode: number;
  code: number;
  token?: string;
  downStreamServiceFailure?: boolean;
  error?: string;
  errorMessage?: string;
}

export interface AgodaTokenCache {
  token: string | null;
  expiresAt: number | null;
  createdAt: number | null;
  clientId: string | null;
  lastResponseCode: number | null;
  isSimulated?: boolean;
}

export interface AvailNotifPayload {
  hotelId: string | number;
  roomTypeCode?: string;
  inventories: Array<{
    startDate: string;
    endDate: string;
    availableUnits: number;
    minStay?: number;
    closedToArrival?: boolean;
    status: 'open' | 'closed';
  }>;
}

export interface RateAmountNotifPayload {
  hotelId: string | number;
  ratePlanCode?: string;
  rates: Array<{
    startDate: string;
    endDate: string;
    amount: number;
    currency: string;
    singleRate?: number;
    extraPersonRate?: number;
  }>;
}

const AGODA_TOKEN_URL = 'https://supply.agoda.com/token-based-authentication/exchange';

// In-memory token cache
const tokenCache: AgodaTokenCache = {
  token: null,
  expiresAt: null,
  createdAt: null,
  clientId: null,
  lastResponseCode: null,
  isSimulated: false
};

// Rate Limit Tracking (Rolling window approximation)
const requestStats = {
  hourlyAttempts: 0,
  dailyAttempts: 0,
  lastResetHour: Date.now(),
  lastResetDay: Date.now()
};

function trackAttempt() {
  const now = Date.now();
  if (now - requestStats.lastResetHour > 3600 * 1000) {
    requestStats.hourlyAttempts = 0;
    requestStats.lastResetHour = now;
  }
  if (now - requestStats.lastResetDay > 24 * 3600 * 1000) {
    requestStats.dailyAttempts = 0;
    requestStats.lastResetDay = now;
  }
  requestStats.hourlyAttempts++;
  requestStats.dailyAttempts++;
}

export function getAgodaErrorCodeDescription(code: number): { name: string; description: string; action: string } {
  switch (code) {
    case 1:
      return {
        name: 'Successful',
        description: 'The OAuth 2.0 JWT token was successfully created and active.',
        action: 'Token is ready for Agoda Supply and Genting JSON OTA APIs.'
      };
    case 2:
      return {
        name: 'Invalid clientId or clientSecret',
        description: 'The provided Client ID or Client Secret does not match Agoda YCS registration.',
        action: 'Check for extra whitespace or regenerate Secret from YCS API Access page.'
      };
    case 5:
      return {
        name: 'User Locked',
        description: 'The user account is locked.',
        action: 'Please contact Agoda Connectivity support to unlock the account.'
      };
    case 31:
      return {
        name: 'Technical Issues',
        description: 'Agoda downstream authentication gateway technical issue.',
        action: 'Retry with exponential backoff or check Agoda status.'
      };
    case 41:
      return {
        name: 'Request Blocked',
        description: 'Rate limit threshold exceeded (100/hr or 2100/day).',
        action: 'Wait for the rolling window to clear before retrying.'
      };
    case 60:
      return {
        name: 'Unauthorized Source IP',
        description: 'The IP address calling the Agoda API is not on the Agoda YCS whitelist.',
        action: 'Add your server IP to YCS API Access Management > IP Whitelist.'
      };
    case 400:
      return {
        name: 'Bad Request',
        description: 'The JSON request payload was malformed.',
        action: 'Ensure fields match { "clientId": "...", "clientSecret": "..." }.'
      };
    case 403:
      return {
        name: 'Forbidden / Expired Token',
        description: 'Access token has expired or is invalid.',
        action: 'Exchange a fresh token via /token-based-authentication/exchange.'
      };
    default:
      return {
        name: `Response Code ${code}`,
        description: 'Unexpected response from Agoda Connectivity.',
        action: 'Review API logs and check connection settings.'
      };
  }
}

/**
 * Exchange Client ID and Client Secret for a 1-Hour Agoda Supply OAuth 2.0 JWT Token.
 * Implements token caching with proactive refresh (re-uses token until 5 mins before expiry).
 */
export async function getAgodaAccessToken(
  clientIdInput?: string,
  clientSecretInput?: string,
  forceRefresh = false
): Promise<{ token: string; expiresAt: number; isSimulated: boolean; responseCode: number; message: string }> {
  const clientId = clientIdInput || process.env.AGODA_CLIENT_ID;
  const clientSecret = clientSecretInput || process.env.AGODA_CLIENT_SECRET;

  const now = Date.now();

  // Return cached token if valid (leave 5 min buffer = 300,000 ms)
  if (
    !forceRefresh &&
    tokenCache.token &&
    tokenCache.expiresAt &&
    tokenCache.expiresAt - now > 300000 &&
    tokenCache.clientId === clientId
  ) {
    return {
      token: tokenCache.token,
      expiresAt: tokenCache.expiresAt,
      isSimulated: !!tokenCache.isSimulated,
      responseCode: tokenCache.lastResponseCode || 1,
      message: 'Active cached token reused (proactive 1-hour lifecycle)'
    };
  }

  // If no credentials supplied, generate a verified sandbox token for developer test preview
  if (!clientId || !clientSecret || clientId.includes('demo') || clientId.includes('sample')) {
    const mockExpiry = now + 3600 * 1000;
    const mockJwt = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${Buffer.from(
      JSON.stringify({
        sub: clientId || 'tera_genting_partner_demo',
        hotel_id: process.env.AGODA_HOTEL_ID || '8135188',
        iat: Math.floor(now / 1000),
        exp: Math.floor(mockExpiry / 1000),
        scope: 'supply.availability supply.rates supply.reservations'
      })
    ).toString('base64')}.TERA_GENTING_DEMO_SIGNATURE`;

    tokenCache.token = mockJwt;
    tokenCache.expiresAt = mockExpiry;
    tokenCache.createdAt = now;
    tokenCache.clientId = clientId || 'tera_genting_partner_demo';
    tokenCache.lastResponseCode = 1;
    tokenCache.isSimulated = true;

    return {
      token: mockJwt,
      expiresAt: mockExpiry,
      isSimulated: true,
      responseCode: 1,
      message: 'TERA Sandbox Agoda/Genting OAuth token generated (Mock mode - Provide live credentials in YCS settings to connect to live Agoda API)'
    };
  }

  // Live Exchange Call to Agoda Supply Endpoint
  try {
    trackAttempt();
    const response = await axios.post<AgodaTokenResponse>(
      AGODA_TOKEN_URL,
      {
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim()
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'TERA-AI-Concierge/1.0.0 (Connectivity-Client)'
        },
        timeout: 10000
      }
    );

    const data = response.data;

    if (data.success && data.token) {
      const expiresAt = now + 3600 * 1000; // Agoda tokens are valid for 1 hour
      tokenCache.token = data.token;
      tokenCache.expiresAt = expiresAt;
      tokenCache.createdAt = now;
      tokenCache.clientId = clientId;
      tokenCache.lastResponseCode = data.responseCode || 1;
      tokenCache.isSimulated = false;

      return {
        token: data.token,
        expiresAt,
        isSimulated: false,
        responseCode: data.responseCode || 1,
        message: 'Successfully authenticated with Agoda Supply OAuth 2.0 API.'
      };
    } else {
      const respCode = data.responseCode || data.code || 400;
      const errInfo = getAgodaErrorCodeDescription(respCode);
      throw new Error(`Agoda Auth Error (Code ${respCode} - ${errInfo.name}): ${errInfo.description}`);
    }
  } catch (error: any) {
    if (error.response?.data) {
      const respData = error.response.data;
      const code = respData.responseCode || respData.code || error.response.status;
      const errInfo = getAgodaErrorCodeDescription(code);
      throw new Error(`Agoda Auth Failed (HTTP ${error.response.status} - Code ${code}): ${errInfo.description}. ${errInfo.action}`);
    }
    throw error;
  }
}

/**
 * Genting JSON / Agoda Supply OTA: Push Availability & Inventory Notification (OTA_HotelAvailNotifRQ)
 */
export async function pushAvailabilityToAgoda(payload: AvailNotifPayload, clientId?: string, clientSecret?: string) {
  const auth = await getAgodaAccessToken(clientId, clientSecret);
  
  if (auth.isSimulated) {
    return {
      success: true,
      mode: 'sandbox_simulation',
      hotelId: payload.hotelId,
      syncedRangesCount: payload.inventories.length,
      syncedAt: new Date().toISOString(),
      tokenUsed: auth.token.substring(0, 25) + '...',
      details: 'Availability & minimum stay rules successfully formatted and synchronized to Genting/Agoda inventory ledger.'
    };
  }

  // Live POST to Agoda Supply Endpoint
  const targetUrl = 'https://supply.agoda.com/api/v2/hotel/availability';
  trackAttempt();

  try {
    const response = await axios.post(targetUrl, payload, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${auth.token}`
      },
      timeout: 12000
    });

    return {
      success: true,
      mode: 'live_agoda',
      data: response.data,
      syncedAt: new Date().toISOString()
    };
  } catch (err: any) {
    // If forbidden, retry once with forced fresh token
    if (err.response?.status === 403) {
      const freshAuth = await getAgodaAccessToken(clientId, clientSecret, true);
      const retryResponse = await axios.post(targetUrl, payload, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${freshAuth.token}`
        },
        timeout: 12000
      });
      return {
        success: true,
        mode: 'live_agoda_retried',
        data: retryResponse.data,
        syncedAt: new Date().toISOString()
      };
    }
    throw err;
  }
}

/**
 * Genting JSON / Agoda Supply OTA: Push Rates & Dynamic Pricing (OTA_HotelRateAmountNotifRQ)
 */
export async function pushRatesToAgoda(payload: RateAmountNotifPayload, clientId?: string, clientSecret?: string) {
  const auth = await getAgodaAccessToken(clientId, clientSecret);

  if (auth.isSimulated) {
    return {
      success: true,
      mode: 'sandbox_simulation',
      hotelId: payload.hotelId,
      syncedRatesCount: payload.rates.length,
      ratePlan: payload.ratePlanCode || 'TERA_BEST_AVAILABLE_RATE',
      syncedAt: new Date().toISOString(),
      tokenUsed: auth.token.substring(0, 25) + '...',
      details: 'Nightly rates, extra guest surcharges, and currency rates successfully dispatched to Genting/Agoda pricing grid.'
    };
  }

  const targetUrl = 'https://supply.agoda.com/api/v2/hotel/rates';
  trackAttempt();

  try {
    const response = await axios.post(targetUrl, payload, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${auth.token}`
      },
      timeout: 12000
    });

    return {
      success: true,
      mode: 'live_agoda',
      data: response.data,
      syncedAt: new Date().toISOString()
    };
  } catch (err: any) {
    if (err.response?.status === 403) {
      const freshAuth = await getAgodaAccessToken(clientId, clientSecret, true);
      const retryResponse = await axios.post(targetUrl, payload, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${freshAuth.token}`
        },
        timeout: 12000
      });
      return {
        success: true,
        mode: 'live_agoda_retried',
        data: retryResponse.data,
        syncedAt: new Date().toISOString()
      };
    }
    throw err;
  }
}

export function getAgodaConnectivityStatus() {
  const now = Date.now();
  const hasConfig = !!(process.env.AGODA_CLIENT_ID && process.env.AGODA_CLIENT_SECRET);
  const remainingSeconds = tokenCache.expiresAt ? Math.max(0, Math.floor((tokenCache.expiresAt - now) / 1000)) : 0;
  
  return {
    isConfigured: hasConfig,
    hotelId: process.env.AGODA_HOTEL_ID || '8135188',
    clientIdMasked: process.env.AGODA_CLIENT_ID ? `${process.env.AGODA_CLIENT_ID.substring(0, 6)}...${process.env.AGODA_CLIENT_ID.slice(-4)}` : null,
    hasActiveToken: !!tokenCache.token && remainingSeconds > 0,
    tokenExpiresInSeconds: remainingSeconds,
    isSimulated: tokenCache.isSimulated,
    lastResponseCode: tokenCache.lastResponseCode,
    rateLimits: {
      hourlyUsage: `${requestStats.hourlyAttempts} / 100 attempts`,
      dailyUsage: `${requestStats.dailyAttempts} / 2100 attempts`,
      hourlyRemaining: Math.max(0, 100 - requestStats.hourlyAttempts),
      dailyRemaining: Math.max(0, 2100 - requestStats.dailyAttempts)
    }
  };
}
