"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const axios_1 = __importDefault(require("axios"));
const cache_1 = require("./cache");
dotenv_1.default.config();
const PORT = Number(process.env.PORT ?? 4000);
const AQICN_TOKEN = process.env.AQICN_TOKEN ?? '';
const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS ?? 15 * 60 * 1000);
const CACHE_MAX_ENTRIES = Number(process.env.CACHE_MAX_ENTRIES ?? 100);
const allowedOrigins = process.env.CORS_ORIGINS
    ?.split(',')
    .map((value) => value.trim())
    .filter(Boolean);
const app = (0, express_1.default)();
app.use((0, cors_1.default)({
    origin: allowedOrigins && allowedOrigins.length ? allowedOrigins : true,
}));
app.use(express_1.default.json());
if (!AQICN_TOKEN) {
    console.warn('Warning: AQICN_TOKEN is not set. External AQI lookups will fail until you provide a token.');
}
const cache = new cache_1.LruCache(CACHE_MAX_ENTRIES, CACHE_TTL_MS);
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
app.get('/api/aqi', async (req, res, next) => {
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
        const apiResponse = await axios_1.default.get(`https://api.waqi.info/feed/${encodeURIComponent(cityParam)}/`, {
            params: { token: AQICN_TOKEN },
            timeout: 8000,
        });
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
    }
    catch (error) {
        next(error);
    }
});
app.use((error, _req, res, _next) => {
    console.error('Unexpected error while handling request', error);
    res.status(500).json({
        message: 'Unexpected server error.',
        details: error.message,
    });
});
app.listen(PORT, () => {
    console.log(`AQI search service listening on http://localhost:${PORT}`);
});
function formatAqiPayload(data) {
    const aqiValue = typeof data.aqi === 'number' ? data.aqi : null;
    const category = deriveAqiCategory(aqiValue);
    const measurements = Object.entries(data.iaqi ?? {}).map(([key, value]) => ({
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
function deriveAqiCategory(aqi) {
    if (aqi === null) {
        return { label: 'Unavailable', level: 'N/A', color: '#9CA3AF' };
    }
    if (aqi <= 50)
        return { label: 'Good', level: '1', color: '#4CAF50' };
    if (aqi <= 100)
        return { label: 'Moderate', level: '2', color: '#FFEB3B' };
    if (aqi <= 150)
        return { label: 'Unhealthy for Sensitive Groups', level: '3', color: '#FF9800' };
    if (aqi <= 200)
        return { label: 'Unhealthy', level: '4', color: '#F44336' };
    if (aqi <= 300)
        return { label: 'Very Unhealthy', level: '5', color: '#6A1B9A' };
    return { label: 'Hazardous', level: '6', color: '#4A148C' };
}
//# sourceMappingURL=index.js.map