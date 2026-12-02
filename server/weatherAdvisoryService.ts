import axios from 'axios';

export type WeatherSeverity = 'good' | 'caution' | 'warning';

export interface WeatherForecastDay {
  date: string;
  dayLabel: string;
  tempMaxC: number;
  tempMinC: number;
  rainChancePct: number;
  rainMm: number;
  windMaxKmh: number;
  weatherCode: number;
  conditionLabel: string;
}

export interface WeatherAdvisoryResponse {
  city: string;
  severity: WeatherSeverity;
  conditionLabel: string;
  temperatureC: number;
  rainChancePct: number;
  windKmh: number;
  headlineTh: string;
  headlineEn: string;
  adviceTh: string;
  adviceEn: string;
  serviceImpactTh?: string;
  serviceImpactEn?: string;
  forecastDays: WeatherForecastDay[];
  fetchedAt: string;
  source: 'open-meteo' | 'fallback';
}

const CITY_COORDS: Record<string, { city: string; lat: number; lng: number }> = {
  phuket: { city: 'Phuket', lat: 7.9843, lng: 98.2908 },
  ภูเก็ต: { city: 'Phuket', lat: 7.9843, lng: 98.2908 },
  bangkok: { city: 'Bangkok', lat: 13.7314, lng: 100.5812 },
  กรุงเทพ: { city: 'Bangkok', lat: 13.7314, lng: 100.5812 },
  'koh samui': { city: 'Koh Samui', lat: 9.5312, lng: 100.0617 },
  samui: { city: 'Koh Samui', lat: 9.5312, lng: 100.0617 },
  สมุย: { city: 'Koh Samui', lat: 9.5312, lng: 100.0617 },
  'chiang mai': { city: 'Chiang Mai', lat: 18.7883, lng: 99.0035 },
  เชียงใหม่: { city: 'Chiang Mai', lat: 18.7883, lng: 99.0035 },
};

const CACHE_TTL_MS = 10 * 60 * 1000;
const weatherCache = new Map<string, { expiresAt: number; data: Omit<WeatherAdvisoryResponse, 'serviceImpactTh' | 'serviceImpactEn'> }>();

const describeWmoCode = (code: number): string => {
  if (code === 0) return 'Clear Sky';
  if (code === 1 || code === 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow / Sleet';
  if (code >= 80 && code <= 82) return 'Rain Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Variable Clouds';
};

export function resolveCityFromText(text?: string): { city: string; lat: number; lng: number } {
  const normalized = (text || '').toLowerCase();
  for (const [key, coords] of Object.entries(CITY_COORDS)) {
    if (normalized.includes(key)) {
      return coords;
    }
  }
  return CITY_COORDS.phuket;
}

const buildServiceImpact = (
  severity: WeatherSeverity,
  serviceName?: string
): { serviceImpactTh?: string; serviceImpactEn?: string } => {
  if (!serviceName) return {};
  const s = serviceName.toLowerCase();

  if (severity === 'warning') {
    if (s.includes('transfer') || s.includes('shuttle') || s.includes('รถ')) {
      return {
        serviceImpactTh: `บริการ ${serviceName}: คาดว่ามีฝนตกหนักหรือลมแรง อาจทำให้การจราจรล่าช้า ควรเผื่อเวลาเดินทางล่วงหน้าอย่างน้อย 30-45 นาที`,
        serviceImpactEn: `${serviceName}: Heavy rain or strong winds may slow road traffic. Please allow an extra 30-45 minutes buffer before departure.`,
      };
    }
    if (s.includes('pool') || s.includes('garden') || s.includes('maint') || s.includes('สระ') || s.includes('สวน')) {
      return {
        serviceImpactTh: `บริการ ${serviceName}: เป็นงานกลางแจ้งที่อาจได้รับผลกระทบจากฝนหรือพายุ แนะนำให้พิจารณาเลื่อนวันหรือปรับเป็นงานภายในอาคารก่อนยืนยันจอง`,
        serviceImpactEn: `${serviceName}: Outdoor work may be disrupted by rain or storms. Consider rescheduling or switching to indoor tasks before booking.`,
      };
    }
    return {
      serviceImpactTh: `บริการ ${serviceName}: สภาพอากาศไม่เอื้ออำนวย ทีมงานอาจเดินทางล่าช้าเล็กน้อย แนะนำวางแผนกิจกรรมในร่มควบคู่ไปด้วย`,
      serviceImpactEn: `${serviceName}: Adverse weather may cause slight arrival delays; we recommend planning indoor activities.`,
    };
  }

  if (severity === 'caution') {
    return {
      serviceImpactTh: `บริการ ${serviceName}: มีโอกาสเกิดฝนตกโปรยปราย ควรเตรียมร่มและเผื่อเวลาเดินทางหรือปรับตารางงานกลางแจ้งไว้ด้วย`,
      serviceImpactEn: `${serviceName}: Moderate chance of showers. Please keep rain gear ready and allow flexible timing for outdoor plans.`,
    };
  }

  return {
    serviceImpactTh: `บริการ ${serviceName}: สภาพอากาศปลอดโปร่ง เหมาะสำหรับการเดินทางและให้บริการตามกำหนดเวลา`,
    serviceImpactEn: `${serviceName}: Weather conditions are clear and favorable for your trip and scheduled service.`,
  };
};

export async function getWeatherAdvisory(params: {
  city?: string;
  lat?: number;
  lng?: number;
  serviceName?: string;
}): Promise<WeatherAdvisoryResponse> {
  const resolved =
    typeof params.lat === 'number' && !Number.isNaN(params.lat) && typeof params.lng === 'number' && !Number.isNaN(params.lng)
      ? { city: params.city || 'Selected Destination', lat: params.lat, lng: params.lng }
      : resolveCityFromText(params.city || params.serviceName);

  const cacheKey = `${resolved.city}:${resolved.lat.toFixed(2)},${resolved.lng.toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      ...cached.data,
      ...buildServiceImpact(cached.data.severity, params.serviceName),
    };
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${resolved.lat}&longitude=${resolved.lng}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max&timezone=Asia%2FBangkok&forecast_days=3`;
    const { data } = await axios.get(url, { timeout: 4500 });

    const currentTemp = Math.round(data?.current?.temperature_2m ?? data?.daily?.temperature_2m_max?.[0] ?? 29);
    const currentCode = Number(data?.current?.weather_code ?? data?.daily?.weather_code?.[0] ?? 1);
    const currentWind = Math.round(data?.current?.wind_speed_10m ?? data?.daily?.wind_speed_10m_max?.[0] ?? 12);

    const dates: string[] = data?.daily?.time ?? [];
    const codes: number[] = data?.daily?.weather_code ?? [];
    const maxTemps: number[] = data?.daily?.temperature_2m_max ?? [];
    const minTemps: number[] = data?.daily?.temperature_2m_min ?? [];
    const rainProbs: number[] = data?.daily?.precipitation_probability_max ?? [];
    const rainSums: number[] = data?.daily?.precipitation_sum ?? [];
    const windMaxes: number[] = data?.daily?.wind_speed_10m_max ?? [];

    const forecastDays: WeatherForecastDay[] = dates.slice(0, 3).map((d, idx) => {
      const code = Number(codes[idx] ?? currentCode);
      const dayLabel = idx === 0 ? 'Today' : idx === 1 ? 'Tomorrow' : 'Day 3';
      return {
        date: d,
        dayLabel,
        tempMaxC: Math.round(maxTemps[idx] ?? currentTemp),
        tempMinC: Math.round(minTemps[idx] ?? currentTemp - 5),
        rainChancePct: Math.round(rainProbs[idx] ?? 0),
        rainMm: Number((rainSums[idx] ?? 0).toFixed(1)),
        windMaxKmh: Math.round(windMaxes[idx] ?? currentWind),
        weatherCode: code,
        conditionLabel: describeWmoCode(code),
      };
    });

    const todayRainChance = forecastDays[0]?.rainChancePct ?? 0;
    const max3DayRain = Math.max(todayRainChance, ...forecastDays.map((d) => d.rainChancePct));
    const max3DayRainMm = Math.max(0, ...forecastDays.map((d) => d.rainMm));
    const max3DayWind = Math.max(currentWind, ...forecastDays.map((d) => d.windMaxKmh));
    const hasStormCode = currentCode >= 95 || forecastDays.some((d) => d.weatherCode >= 95);
    const hasRainCode = (currentCode >= 51 && currentCode <= 86) || forecastDays.some((d) => d.weatherCode >= 61 && d.weatherCode <= 86);

    let severity: WeatherSeverity = 'good';
    if (hasStormCode || max3DayRain >= 65 || max3DayRainMm >= 10 || max3DayWind >= 35) {
      severity = 'warning';
    } else if (hasRainCode || max3DayRain >= 35 || max3DayWind >= 24) {
      severity = 'caution';
    }

    const conditionLabel = describeWmoCode(currentCode);

    const headlineTh =
      severity === 'warning'
        ? `คำเตือนสภาพอากาศ ${resolved.city}: คาดว่าจะมีฝนฟ้าคะนองหรือลมแรง (${max3DayRain}%)`
        : severity === 'caution'
          ? `แจ้งเตือนสภาพอากาศ ${resolved.city}: มีโอกาสเกิดฝนตก (${max3DayRain}%)`
          : `สภาพอากาศ ${resolved.city} แจ่มใสพร้อมสำหรับการเดินทาง (${currentTemp}°C)`;

    const headlineEn =
      severity === 'warning'
        ? `Weather Warning for ${resolved.city}: Heavy rain, storms, or strong winds expected (${max3DayRain}% rain chance)`
        : severity === 'caution'
          ? `Weather Caution for ${resolved.city}: Moderate chance of rain (${max3DayRain}%)`
          : `Favorable Weather in ${resolved.city}: Clear/calm outlook (${currentTemp}°C)`;

    const adviceTh =
      severity === 'warning'
        ? `โปรดแจ้งลูกค้าก่อนยืนยันการจอง: ช่วงนี้ ${resolved.city} มีโอกาสเกิดฝนตกหนัก/พายุ (${max3DayRain}%, ลมสูงสุด ${max3DayWind} กม./ชม.) แนะนำให้เตรียมแผนสำรองในร่ม เผื่อเวลาเดินทาง หรือเลือกวันเดินทางใหม่หากเป็นทริปกลางแจ้ง/ทางเรือ`
        : severity === 'caution'
          ? `ควรแจ้งลูกค้าล่วงหน้า: ${resolved.city} มีโอกาสเกิดฝนตกบางช่วง (${max3DayRain}%) แนะนำพกร่มและเผื่อเวลาสำหรับการเดินทางหรือกิจกรรมกลางแจ้ง`
          : `สภาพอากาศใน ${resolved.city} อยู่ในเกณฑ์ดี (${conditionLabel}, อุณหภูมิ ${currentTemp}°C, โอกาสฝน ${todayRainChance}%) เหมาะสำหรับการเข้าพักและการเดินทาง`;

    const adviceEn =
      severity === 'warning'
        ? `Pre-booking warning: ${resolved.city} has a high risk of storms/heavy rain (${max3DayRain}% chance, winds up to ${max3DayWind} km/h). Advise clients to allow extra travel time, consider indoor alternatives, or reschedule outdoor/sea trips before confirming.`
        : severity === 'caution'
          ? `Pre-booking notice: ${resolved.city} shows moderate rain probability (${max3DayRain}%). Recommend packing rain protection and keeping outdoor schedules flexible.`
          : `Conditions in ${resolved.city} look favorable (${conditionLabel}, ${currentTemp}°C, ${todayRainChance}% rain chance) for travel and concierge services.`;

    const basePayload = {
      city: resolved.city,
      severity,
      conditionLabel,
      temperatureC: currentTemp,
      rainChancePct: todayRainChance,
      windKmh: currentWind,
      headlineTh,
      headlineEn,
      adviceTh,
      adviceEn,
      forecastDays,
      fetchedAt: new Date().toISOString(),
      source: 'open-meteo' as const,
    };

    weatherCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: basePayload });

    return {
      ...basePayload,
      ...buildServiceImpact(severity, params.serviceName),
    };
  } catch (err) {
    console.warn('Open-Meteo weather fetch failed, returning safe advisory fallback:', (err as any)?.message || err);
    const fallbackPayload: WeatherAdvisoryResponse = {
      city: resolved.city,
      severity: 'caution',
      conditionLabel: 'Weather Check Recommended',
      temperatureC: 29,
      rainChancePct: 40,
      windKmh: 16,
      headlineTh: `ตรวจสอบสภาพอากาศ ${resolved.city} ก่อนยืนยันการจอง`,
      headlineEn: `Pre-Reservation Weather Check for ${resolved.city}`,
      adviceTh: `ไม่สามารถดึงพยากรณ์อากาศเรียลไทม์ได้ชั่วคราว โปรดแจ้งเตือนลูกค้าให้ตรวจสอบพยากรณ์อากาศท้องถิ่นสำหรับทริปเดินทางหรือบริการกลางแจ้งใน ${resolved.city} ก่อนกดยืนยันการจอง`,
      adviceEn: `Live weather feed is temporarily unavailable. Advise clients to double-check local weather conditions for ${resolved.city} travel or outdoor services before confirming their reservation.`,
      forecastDays: [],
      fetchedAt: new Date().toISOString(),
      source: 'fallback',
      ...buildServiceImpact('caution', params.serviceName),
    };
    return fallbackPayload;
  }
}

export async function getMultiCityWeatherContextForAi(queryText?: string): Promise<string> {
  const citiesToCheck = ['Phuket', 'Bangkok', 'Koh Samui', 'Chiang Mai'];
  const targeted = queryText ? resolveCityFromText(queryText).city : null;
  const targetList = targeted
    ? [targeted, ...citiesToCheck.filter((c) => c !== targeted).slice(0, 1)]
    : citiesToCheck;

  const reports = await Promise.all(targetList.map((city) => getWeatherAdvisory({ city })));
  return reports
    .map(
      (r) =>
        `- ${r.city}: ${r.conditionLabel}, ${r.temperatureC}°C, rain chance ${r.rainChancePct}%, wind ${r.windKmh} km/h, severity=${r.severity.toUpperCase()}. Advisory: ${r.adviceEn}`
    )
    .join('\n');
}
