import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import axios from 'axios';
import { LruCache } from './cache';

dotenv.config();

const PORT = Number(process.env.PORT ?? 4000);
const AQICN_TOKEN = process.env.AQICN_TOKEN ?? '';
const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS ?? 15 * 60 * 1000);
const CACHE_MAX_ENTRIES = Number(process.env.CACHE_MAX_ENTRIES ?? 100);

const allowedOrigins = process.env.CORS_ORIGINS
  ?.split(',')
  .map((value) => value.trim())
  .filter(Boolean);

const app = express();
app.use(
  cors({
    origin: allowedOrigins && allowedOrigins.length ? allowedOrigins : true,
  })
);
app.use(express.json());

if (!AQICN_TOKEN) {
  console.warn(
    'Warning: AQICN_TOKEN is not set. External AQI lookups will fail until you provide a token.'
  );
}

const cache = new LruCache<any>(CACHE_MAX_ENTRIES, CACHE_TTL_MS);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get(
  '/api/aqi',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cityParam = String(req.query.city ?? '').trim();

      if (!cityParam) {
        return res.status(400).json({ message: 'Query parameter "city" is required.' });
      }

      const cached = cache.get(cityParam);
      if (cached) {
        return res.json({ source: 'cache', ...cached });
      }

      if (!AQICN_TOKEN) {
        return res.status(500).json({
          message: 'Server misconfiguration: AQI provider token is missing.',
        });
      }

      const apiResponse = await axios.get(
        `https://api.waqi.info/feed/${encodeURIComponent(cityParam)}/`,
        {
          params: { token: AQICN_TOKEN },
          timeout: 8000,
        }
      );

      if (apiResponse.data.status !== 'ok') {
        const vendorMessage = apiResponse.data.data ?? 'Unknown error from AQI provider.';
        return res.status(404).json({
          message: `City "${cityParam}" not found.`,
          providerMessage: vendorMessage,
        });
      }

      const formatted = formatAqiPayload(apiResponse.data.data);
      cache.set(cityParam, formatted);
      res.json({ source: 'live', ...formatted });
    } catch (error) {
      next(error);
    }
  }
);

app.use(
  (error: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unexpected error while handling request', error);
    res.status(500).json({
      message: 'Unexpected server error.',
      details: error.message,
    });
  }
);

app.listen(PORT, () => {
  console.log(`AQI search service listening on http://localhost:${PORT}`);
});

type AqiVendorPayload = {
  city?: {
    name?: string;
    geo?: [number, number];
    url?: string;
  };
  aqi?: number;
  dominentpol?: string;
  iaqi?: Record<string, { v?: number }>;
  time?: {
    s?: string;
    tz?: string;
    iso?: string;
  };
  forecast?: Record<string, unknown>;
  attributions?: { name?: string; url?: string }[];
};

type FormattedAqi = {
  city: {
    name: string;
    geo: [number, number] | null;
    url: string | null;
  };
  aqi: {
    value: number | null;
    category: string;
    level: string;
    color: string;
  };
  dominantPollutant: string | null;
  measurements: { pollutant: string; value: number }[];
  attributions: { name: string; url: string | null }[];
  time: {
    local: string | null;
    timezone: string | null;
    iso: string | null;
  };
  forecast: Record<string, unknown> | null;
};

function formatAqiPayload(data: AqiVendorPayload): FormattedAqi {
  const aqiValue = typeof data.aqi === 'number' ? data.aqi : null;
  const category = deriveAqiCategory(aqiValue);

  const measurements =
    Object.entries(data.iaqi ?? {}).map(([key, value]) => ({
      pollutant: key.toUpperCase(),
      value: typeof value?.v === 'number' ? Number(value.v.toFixed(1)) : NaN,
    })) ?? [];

  return {
    city: {
      name: data.city?.name ?? 'Unknown',
      geo: Array.isArray(data.city?.geo) ? data.city?.geo : null,
      url: data.city?.url ?? null,
    },
    aqi: {
      value: aqiValue,
      category: category.label,
      level: category.level,
      color: category.color,
    },
    dominantPollutant: data.dominentpol ?? null,
    measurements: measurements.filter((m) => !Number.isNaN(m.value)),
    attributions: (data.attributions ?? []).map((attr) => ({
      name: attr.name ?? 'Source',
      url: attr.url ?? null,
    })),
    time: {
      local: data.time?.s ?? null,
      timezone: data.time?.tz ?? null,
      iso: data.time?.iso ?? null,
    },
    forecast: data.forecast ?? null,
  };
}

function deriveAqiCategory(aqi: number | null): {
  label: string;
  level: string;
  color: string;
} {
  if (aqi === null) {
    return { label: 'Unavailable', level: 'N/A', color: '#9CA3AF' };
  }

  if (aqi <= 50) return { label: 'Good', level: '1', color: '#4CAF50' };
  if (aqi <= 100) return { label: 'Moderate', level: '2', color: '#FFEB3B' };
  if (aqi <= 150) return { label: 'Unhealthy for Sensitive Groups', level: '3', color: '#FF9800' };
  if (aqi <= 200) return { label: 'Unhealthy', level: '4', color: '#F44336' };
  if (aqi <= 300) return { label: 'Very Unhealthy', level: '5', color: '#6A1B9A' };
  return { label: 'Hazardous', level: '6', color: '#4A148C' };
}

