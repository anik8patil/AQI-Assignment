import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { motion } from 'framer-motion';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './App.css';

gsap.registerPlugin(ScrollTrigger);

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000';

type Measurement = {
  pollutant: string;
  value: number;
};

type AqiResult = {
  source: 'cache' | 'live';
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
  measurements: Measurement[];
  attributions: { name: string; url: string | null }[];
  time: {
    local: string | null;
    timezone: string | null;
    iso: string | null;
  };
  forecast: Record<string, unknown> | null;
};

const FEATURED_CITIES = ['San Francisco', 'New Delhi', 'Singapore', 'London', 'Sydney'];

const AQI_GUIDANCE: Record<
  string,
  { headline: string; copy: string; tips: string[]; icon: string }
> = {
  Good: {
    headline: 'Breathable skies',
    copy: 'Ideal outdoor conditions. Enjoy your run, cycle, or picnic plans.',
    tips: ['Open windows for ventilation', 'Plan outdoor workouts', 'Water your plants'],
    icon: '🌿',
  },
  Moderate: {
    headline: 'Mild caution',
    copy: 'Air quality is acceptable, but consider lighter outdoor activity if you are sensitive.',
    tips: ['Stay hydrated', 'Keep allergy meds handy', 'Check AQI before long exposure'],
    icon: '🌤️',
  },
  'Unhealthy for Sensitive Groups': {
    headline: 'Limit prolonged exposure',
    copy: 'Sensitive individuals should reduce outdoor exertion and monitor symptoms.',
    tips: ['Use air purifiers indoors', 'Wear masks during commutes', 'Switch to indoor workouts'],
    icon: '⚠️',
  },
  Unhealthy: {
    headline: 'High pollution alert',
    copy: 'Everyone may start to feel health effects; avoid heavy outdoor exertion.',
    tips: ['Keep windows closed', 'Prefer public transport or carpool', 'Monitor respiratory symptoms'],
    icon: '🚫',
  },
  'Very Unhealthy': {
    headline: 'Health warning',
    copy: 'Serious health effects possible; stay indoors as much as possible.',
    tips: ['Use N95 masks if outside', 'Run air purifiers on high', 'Delay non-essential travel'],
    icon: '🛑',
  },
  Hazardous: {
    headline: 'Emergency conditions',
    copy: 'Health alert: everyone should avoid outdoor exposure.',
    tips: ['Shelter indoors', 'Close air gaps and vents', 'Follow local advisories'],
    icon: '☣️',
  },
  Unavailable: {
    headline: 'No live readings',
    copy: 'The monitoring station did not provide a numeric AQI value.',
    tips: ['Retry shortly', 'Switch to a nearby city', 'Verify network connectivity'],
    icon: 'ℹ️',
  },
};

const AQI_LEGEND = [
  { name: 'Good', range: '0-50', color: '#4CAF50' },
  { name: 'Moderate', range: '51-100', color: '#FFEB3B' },
  { name: 'Sensitive', range: '101-150', color: '#FF9800' },
  { name: 'Unhealthy', range: '151-200', color: '#F44336' },
  { name: 'Very Unhealthy', range: '201-300', color: '#6A1B9A' },
  { name: 'Hazardous', range: '300+', color: '#4A148C' },
];

function App() {
  const [cityQuery, setCityQuery] = useState('San Francisco');
  const [result, setResult] = useState<AqiResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const measurementRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const featuredCarouselRef = useRef<HTMLDivElement | null>(null);

  const accentColor = result?.aqi.color ?? '#6366F1';

  const cardTone = useMemo(() => {
    if (!result?.aqi.value) return 'tone-neutral';
    if (result.aqi.value <= 50) return 'tone-good';
    if (result.aqi.value <= 100) return 'tone-moderate';
    if (result.aqi.value <= 150) return 'tone-sensitive';
    if (result.aqi.value <= 200) return 'tone-unhealthy';
    return 'tone-hazardous';
  }, [result?.aqi.value]);

  const handleSearch = async (targetCity?: string) => {
    const query = (targetCity ?? cityQuery).trim();
    if (!query) {
      setError('Please enter a city name to search.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await fetch(
        `${API_BASE_URL.replace(/\/$/, '')}/api/aqi?city=${encodeURIComponent(query)}`
      );

      if (!response.ok) {
        const { message } = await response.json();
        throw new Error(message ?? 'Unable to fetch AQI right now.');
      }

      const data = (await response.json()) as AqiResult;
      setResult(data);
      setHistory((prev) => {
        const next = [data.city.name, ...prev.filter((city) => city !== data.city.name)];
        return next.slice(0, 5);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    handleSearch();
  };

  useEffect(() => {
    handleSearch(cityQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!result) return;

    measurementRefs.current.forEach((node) => {
      if (!node) return;
      gsap.fromTo(
        node,
        { scaleX: 0, transformOrigin: 'left center' },
        { scaleX: 1, duration: 0.9, ease: 'power3.out' }
      );
    });
  }, [result]);

  useEffect(() => {
    if (!featuredCarouselRef.current) return;
    gsap.to(featuredCarouselRef.current, {
      x: 6,
      repeat: -1,
      yoyo: true,
      duration: 2,
      ease: 'sine.inOut',
    });
  }, []);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.scroll-fade').forEach((element, index) => {
        gsap.fromTo(
          element,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            delay: index * 0.05,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: element,
              start: 'top 85%',
            },
          }
        );
      });
    });

    return () => ctx.revert();
  }, [result]);

  const formattedTime = useMemo(() => {
    const date = result?.time.iso ?? result?.time.local;
    if (!date) return 'Unknown';
    return new Date(date).toLocaleString();
  }, [result?.time]);

  const measurementData =
    result && result.measurements.length ? result.measurements : mockMeasurements();
  measurementRefs.current = [];

  const heroStats = [
    { value: '120+', label: 'Global stations tracked' },
    { value: '15 min', label: 'Cache freshness window' },
    { value: result?.aqi.category ?? 'Live', label: 'Current AQI mode' },
  ];

  return (
    <motion.div className="app-shell" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.header
        className="hero"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
      >
        <div className="hero-pill">Signature Experience Layer</div>
        <motion.p className="hero-kicker" layoutId="hero-kicker">
          Live Air Quality Assistant
        </motion.p>
        <motion.h1 layoutId="hero-heading">Breathe easier with instant AQI snapshots.</motion.h1>
        <motion.p className="hero-copy" layoutId="hero-copy">
          Search any city worldwide and see pollution levels, dominant pollutants, and trustworthy
          attributions powered by the World Air Quality Index (WAQI) API.
        </motion.p>
        <div className="hero-stats">
          {heroStats.map((stat) => (
            <div className="hero-stat" key={stat.label}>
              <p className="hero-stat-value">{stat.value}</p>
              <p className="hero-stat-label">{stat.label}</p>
            </div>
          ))}
        </div>
      </motion.header>

      <motion.section
        className="search-card"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <form onSubmit={onSubmit} className="search-form">
          <div className="search-input-group">
            <label htmlFor="city-input">City</label>
            <input
              id="city-input"
              placeholder="Try London, Tokyo, Bengaluru..."
              value={cityQuery}
              onChange={(event) => setCityQuery(event.target.value)}
              disabled={isLoading}
            />
          </div>
          <motion.button
            type="submit"
            disabled={isLoading}
            whileHover={{ scale: isLoading ? 1 : 1.02 }}
            whileTap={{ scale: isLoading ? 1 : 0.98 }}
          >
            {isLoading ? 'Searching…' : 'Search AQI'}
          </motion.button>
        </form>

        <div className="featured-cities" ref={featuredCarouselRef}>
          <span>Quick picks:</span>
          {FEATURED_CITIES.map((featuredCity) => (
            <motion.button
              key={featuredCity}
              type="button"
              whileHover={{ y: -2 }}
              onClick={() => {
                setCityQuery(featuredCity);
                handleSearch(featuredCity);
              }}
            >
              {featuredCity}
            </motion.button>
          ))}
        </div>

        {error && <p className="error-banner">{error}</p>}
      </motion.section>

      {result && (
        <motion.section
          className="aqi-panel"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <motion.div
            className={`aqi-highlight ${cardTone}`}
            style={{ borderColor: accentColor }}
            layout
          >
            <div className="aqi-meta">
              <p className="panel-label">Current AQI</p>
              <div className="aqi-value">{result.aqi.value ?? '—'}</div>
              <p className="aqi-category">{result.aqi.category}</p>
              <p className="aqi-source">
                City: <strong>{result.city.name}</strong> · Source: {result.source.toUpperCase()}
              </p>
              <p className="aqi-time">Observed: {formattedTime}</p>
            </div>
            <motion.div className="aqi-badge" style={{ background: accentColor }} layout>
              {result.dominantPollutant ? (
                <>
                  <span>Dominant pollutant</span>
                  <strong>{result.dominantPollutant.toUpperCase()}</strong>
                </>
              ) : (
                <>
                  <span>Dominant pollutant</span>
                  <strong>Unknown</strong>
                </>
              )}
            </motion.div>
          </motion.div>

          <div className="metrics-grid">
            <div className="metric-card scroll-fade">
              <p className="metric-label">Latitude / Longitude</p>
              <p className="metric-value">
                {result.city.geo ? `${result.city.geo[0]}, ${result.city.geo[1]}` : 'Unavailable'}
              </p>
            </div>
            <div className="metric-card scroll-fade">
              <p className="metric-label">Local timezone</p>
              <p className="metric-value">{result.time.timezone ?? 'Unknown'}</p>
            </div>
            <div className="metric-card scroll-fade">
              <p className="metric-label">Observation link</p>
              {result.city.url ? (
                <a href={result.city.url} target="_blank" rel="noreferrer">
                  View station ↗
                </a>
              ) : (
                <p className="metric-value">N/A</p>
              )}
            </div>
            <div className="metric-card scroll-fade">
              <p className="metric-label">Forecast data</p>
              <p className="metric-value">{result.forecast ? 'Available' : 'Not shared'}</p>
            </div>
          </div>

          <div className="insights-grid">
            <div className="legend-card scroll-fade">
              <div className="section-heading">
                <h3>WHO AQI legend</h3>
                <p>Understand how your city compares across global thresholds.</p>
              </div>
              <div className="legend-list">
                {AQI_LEGEND.map((tier) => (
                  <div className="legend-row" key={tier.name}>
                    <span className="legend-color" style={{ background: tier.color }} />
                    <div className="legend-copy">
                      <p className="legend-label">{tier.name}</p>
                      <p className="legend-range">{tier.range}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="guidance-card scroll-fade">
              <div className="guidance-icon">{AQI_GUIDANCE[result.aqi.category]?.icon}</div>
              <div>
                <p className="guidance-label">{AQI_GUIDANCE[result.aqi.category]?.headline}</p>
                <p className="guidance-copy">{AQI_GUIDANCE[result.aqi.category]?.copy}</p>
              </div>
              <ul>
                {(AQI_GUIDANCE[result.aqi.category]?.tips ?? []).map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="measurements">
            <div className="section-heading">
              <h2>Pollutant breakdown</h2>
              <p>Each measurement is expressed as the AQI equivalent for its pollutant.</p>
            </div>
            <div className="measurement-table">
              {measurementData.map((measurement, index) => (
                <motion.div
                  className="measurement-row"
                  key={measurement.pollutant}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <div className="measurement-label">{measurement.pollutant}</div>
                  <div className="measurement-bar">
                    <span
                      className="measurement-fill"
                      ref={(node) => {
                        measurementRefs.current[index] = node;
                      }}
                      style={{
                        width: `${Math.min(100, (measurement.value / 300) * 100)}%`,
                        background: accentColor,
                      }}
                    />
                  </div>
                  <div className="measurement-value">{measurement.value.toFixed(1)}</div>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="info-panels">
            <motion.div className="info-card scroll-fade" whileHover={{ translateY: -4 }}>
              <h3>Attributions</h3>
              <ul>
                {result.attributions.length ? (
                  result.attributions.map((attr) => (
                    <li key={`${attr.name}-${attr.url ?? ''}`}>
                      {attr.url ? (
                        <a href={attr.url} target="_blank" rel="noreferrer">
                          {attr.name}
                        </a>
                      ) : (
                        attr.name
                      )}
                    </li>
                  ))
                ) : (
                  <li>No attribution data.</li>
                )}
              </ul>
            </motion.div>

            <motion.div className="info-card scroll-fade" whileHover={{ translateY: -4 }}>
              <h3>Recent searches</h3>
              <ul className="history-list">
                {history.length ? (
                  history.map((historyCity) => (
                    <li key={historyCity}>
                      <button
                        type="button"
                        onClick={() => {
                          setCityQuery(historyCity);
                          handleSearch(historyCity);
                        }}
                      >
                        {historyCity}
                      </button>
                    </li>
                  ))
                ) : (
                  <li>No searches yet.</li>
                )}
              </ul>
            </motion.div>
          </div>
        </motion.section>
      )}
    </motion.div>
  );
}

function mockMeasurements(): Measurement[] {
  return [
    { pollutant: 'PM2.5', value: 0 },
    { pollutant: 'PM10', value: 0 },
    { pollutant: 'O3', value: 0 },
  ];
}

export default App;
