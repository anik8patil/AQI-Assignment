# AQI City Search

Modern full-stack experience for exploring worldwide Air Quality Index (AQI) readings by city. The project bundles:

- **Node.js + Express** backend proxying the [World Air Quality Index (WAQI) API](https://aqicn.org/api/)
- **Vite + React + TypeScript** single-page UI with a polished analytics-style layout
- In-memory LRU cache with configurable TTL and size limits for fast repeat lookups

> ⚠️ You need a WAQI API token (free tier available) to fetch live data. Request one at [https://aqicn.org/api/](https://aqicn.org/api/).

## Project Structure

```
.
├── server   # Express REST API + caching + vendor integration
└── client   # React UI consuming the server API
```

## Backend (`server/`)

### Tech

- Express 5
- TypeScript
- Axios for WAQI HTTP requests
- Custom LRU cache implementation (`src/cache.ts`)

### Environment variables

Copy `server/env.example` to `server/.env` and fill in your values:

```
PORT=4000
AQICN_TOKEN=your_waqi_token
CACHE_TTL_MS=900000          # 15 minutes default
CACHE_MAX_ENTRIES=100        # max entries stored in memory
CORS_ORIGINS=http://localhost:5173
```

### Scripts

```
cd server
npm install
npm run dev     # watch mode via ts-node-dev
npm run build   # emit JS to dist/
npm start       # run compiled server
```

### API Contract

`GET /api/aqi?city={CITY_NAME}`

Response example:

```json
{
  "source": "cache",
  "city": {
    "name": "San Francisco",
    "geo": [37.774, -122.419],
    "url": "https://aqicn.org/city/usa/california/san-francisco"
  },
  "aqi": {
    "value": 72,
    "category": "Moderate",
    "level": "2",
    "color": "#FFEB3B"
  },
  "dominantPollutant": "pm25",
  "measurements": [{ "pollutant": "PM25", "value": 72.3 }],
  "attributions": [{ "name": "U.S. EPA", "url": "https://www.airnow.gov/" }],
  "time": {
    "local": "2024-11-24 09:00:00",
    "timezone": "-08:00",
    "iso": "2024-11-24T17:00:00-08:00"
  },
  "forecast": null
}
```

Errors follow the `{ "message": string }` shape with appropriate HTTP codes (400 for missing query, 404 for unknown city, 500 for unexpected/server config issues).

## Frontend (`client/`)

### Tech & Design Highlights

- React + TypeScript + Vite
- Glassmorphic hero and cards for modern, professional look
- Quick-pick cities, recent-search history, pollutant bar chart, attribution list
- Responsive layout down to small screens

### Environment variables

```
cd client
cp env.example .env
# optional: edit VITE_API_BASE_URL (defaults to http://localhost:4000)
```

### Scripts

```
npm install
npm run dev     # start Vite dev server (default http://localhost:5173)
npm run build   # production bundle
npm run preview # preview production build
```

## Running the stack locally

1. **Backend**

   ```
   cd server
   cp env.example .env
   # set AQICN_TOKEN inside .env
   npm install
   npm run dev
   ```

   Server listens on `http://localhost:4000`.

2. **Frontend**
   ```
   cd client
   cp env.example .env
   npm install
   npm run dev
   ```
   Visit `http://localhost:5173`, search for a city (e.g., "San Francisco"), and explore the returned metrics.

## Caching Strategy

- Responses from WAQI are cached per normalized city name in an in-memory LRU cache.
- Configurable TTL (`CACHE_TTL_MS`, default 15 minutes).
- Maximum cache size enforced via `CACHE_MAX_ENTRIES` with eviction of least-recently-used entries.
- Each API response includes `source: "live" | "cache"` to indicate whether data was freshly fetched.

## Testing & Verification

- `server`: `npm run build` ensures successful TypeScript compilation.
- `client`: `npm run build` verifies the React app bundles cleanly (Vite report included).
- Manual testing through Vite dev server interacting with the Express API.

## Deployment considerations

- Backend is stateless aside from in-memory cache; for production, consider redis/memcached for multi-instance deployments.
- Supply production-ready origins through `CORS_ORIGINS`.
- Frontend can be deployed to any static hosting (Vercel, Netlify, S3, etc.) and point `VITE_API_BASE_URL` to the deployed API.

## License

MIT (adjust as needed for your organization).
