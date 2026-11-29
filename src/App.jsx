import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Globe from "globe.gl";
import {
  Activity, ArrowDown, ArrowUp, Cloud, CloudDrizzle, CloudLightning, CloudRain,
  Compass, Droplets, Gauge, Globe2, LocateFixed, MapPin, MessageCircle, Search,
  Send, ShieldAlert, Sun, Thermometer, Wind, X, Menu, ChevronRight, Sparkles
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const DEFAULT = { name: "Chennai", country: "India", lat: 13.0827, lon: 80.2707 };

const weatherCode = (code = 0) => {
  if (code === 0) return ["Clear sky", "sun"];
  if ([1, 2].includes(code)) return ["Partly cloudy", "cloud"];
  if (code === 3) return ["Overcast", "cloud"];
  if ([45, 48].includes(code)) return ["Fog", "cloud"];
  if ([51, 53, 55, 56, 57].includes(code)) return ["Drizzle", "rain"];
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ["Rain showers", "rain"];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ["Snow", "cloud"];
  if ([95, 96, 99].includes(code)) return ["Thunderstorm", "storm"];
  return ["Changing conditions", "cloud"];
};

const iconFor = (type, size = 18) => {
  const props = { size, strokeWidth: 1.8 };
  if (type === "sun") return <Sun {...props} />;
  if (type === "rain") return <CloudRain {...props} />;
  if (type === "storm") return <CloudLightning {...props} />;
  return <Cloud {...props} />;
};

function GlobeView({ onSelect }) {
  const host = useRef(null);
  const globe = useRef(null);

  useEffect(() => {
    if (!host.current || globe.current) return;

    const g = Globe()(host.current)
      .globeImageUrl("https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg")
      .bumpImageUrl("https://unpkg.com/three-globe/example/img/earth-topology.png")
      .backgroundImageUrl("https://unpkg.com/three-globe/example/img/night-sky.png")
      .showAtmosphere(true)
      .atmosphereColor("#66c9ff")
      .atmosphereAltitude(0.17)
      .pointColor(() => "#77dcff")
      .pointAltitude(0.012)
      .pointRadius(0.22)
      .pointsData([{ lat: DEFAULT.lat, lng: DEFAULT.lon, name: "Chennai" }])
      .pointLabel(d => `<div style="padding:7px 10px;color:#dff7ff;background:#081827;border:1px solid #28536a;border-radius:8px">${d.name}</div>`)
      .onGlobeClick(({ lat, lng }) => onSelect({ lat, lon: lng }));

    g.width(host.current.clientWidth).height(host.current.clientHeight);
    g.pointOfView({ lat: 18, lng: 15, altitude: 2.25 }, 0);
    globe.current = g;

    const resize = () =>
      g.width(host.current?.clientWidth || 600)
       .height(host.current?.clientHeight || 460);

    window.addEventListener("resize", resize);

    return () => {
      window.removeEventListener("resize", resize);
      host.current?.replaceChildren();
      globe.current = null;
    };
  }, [onSelect]);

  return (
    <div className="globe-host" ref={host}>
      <div className="globe-hint">
        <Compass size={14}/> DRAG TO EXPLORE · CLICK ANYWHERE
      </div>
    </div>
  );
}

function App() {
  const [place, setPlace] = useState(DEFAULT);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hi! I'm Aero, your weather guide. Ask me about the forecast at the selected location."
    }
  ]);
  const [chatBusy, setChatBusy] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const loadWeather = useCallback(async (target) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        latitude: target.lat,
        longitude: target.lon,
        current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl",
        hourly: "temperature_2m,precipitation_probability,precipitation,wind_speed_10m,weather_code",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset",
        forecast_days: "7",
        timezone: "auto"
      });

      const r = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
      if (!r.ok) throw new Error("Weather service did not respond.");

      setWeather(await r.json());
    } catch (e) {
      setError(e.message || "Unable to load weather.");
    } finally {
      setLoading(false);
    }
  }, []);

  const choosePlace = useCallback((target) => {
    setPlace(target);
    setQuery("");
    setMatches([]);
    loadWeather(target);
  }, [loadWeather]);

  const selectGlobeLocation = useCallback(async ({ lat, lon }) => {
    const fallback = {
      name: `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
      country: "",
      admin1: "",
      lat,
      lon
    };

    try {
      const url = new URL(
        "https://api.bigdatacloud.net/data/reverse-geocode-client"
      );

      url.search = new URLSearchParams({
        latitude: String(lat),
        longitude: String(lon),
        localityLanguage: "en"
      });

      const response = await fetch(url);
      if (!response.ok) throw new Error("Location lookup failed");

      const data = await response.json();

      const name =
        data.city ||
        data.locality ||
        data.principalSubdivision ||
        data.countryName ||
        fallback.name;

      choosePlace({
        name,
        admin1: data.principalSubdivision || "",
        country: data.countryName || "",
        lat,
        lon
      });
    } catch (e) {
      console.error("Reverse geocoding failed:", e);
      choosePlace(fallback);
    }
  }, [choosePlace]);
  
  useEffect(() => {
    loadWeather(DEFAULT);
  }, [loadWeather]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setMatches([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);

      try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=en&format=json`;
        const r = await fetch(url);
        const data = await r.json();

        setMatches((data.results || []).map(x => ({
          name: x.name,
          admin1: x.admin1 || "",
          country: x.country || "",
          lat: x.latitude,
          lon: x.longitude
        })));
      } catch {
        setMatches([]);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [query]);

  const current = weather?.current;

  const hourly = useMemo(() => {
    if (!weather?.hourly) return [];

    const h = weather.hourly;
    const start = h.time.findIndex(t => t >= weather.current.time);

    return h.time.slice(start, start + 24).map((time, i) => ({
      time: new Date(time).toLocaleTimeString([], {
        hour: "numeric"
      }),
      temp: h.temperature_2m[start + i],
      rain: h.precipitation_probability[start + i] ?? 0
    }));
  }, [weather]);

  const daily = useMemo(() => {
    if (!weather?.daily) return [];

    const d = weather.daily;

    return d.time.map((time, i) => ({
      day: new Date(time + "T12:00:00").toLocaleDateString([], {
        weekday: "short"
      }),
      high: Math.round(d.temperature_2m_max[i]),
      low: Math.round(d.temperature_2m_min[i]),
      rain: d.precipitation_probability_max[i] ?? 0,
      code: d.weather_code[i]
    }));
  }, [weather]);

  const conditions = weatherCode(current?.weather_code);

  const nextRain = weather?.hourly?.precipitation_probability
    ?.slice(0, 12).findIndex(v => v >= 40);

  const rainInsight = nextRain === undefined || nextRain < 0
    ? "No significant rain signal in the next 12 hours"
    : `Rain chance may rise within ${nextRain} hour${nextRain === 1 ? "" : "s"}`;

  async function sendChat(e) {
    e?.preventDefault();

    const message = chatInput.trim();
    if (!message || chatBusy) return;

    setMessages(m => [...m, { role: "user", text: message }]);
    setChatInput("");
    setChatBusy(true);

    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          location: `${place.name}, ${place.admin1 || ""}, ${place.country}`,
          weather: current ? {
            current,
            hourly: weather.hourly?.time?.slice(0, 6).map((time, i) => ({
              time,
              temperature: weather.hourly.temperature_2m[i],
              rainChance: weather.hourly.precipitation_probability[i],
              precipitation: weather.hourly.precipitation[i]
            }))
          } : null
        })
      });

      const data = await r.json();

      if (!r.ok) throw new Error(data.error || "Assistant unavailable.");

      setMessages(m => [...m, {
        role: "assistant",
        text: data.answer
      }]);
    } catch (err) {
      setMessages(m => [...m, {
        role: "assistant",
        text: `${err.message} You can still explore the live forecast above.`
      }]);
    } finally {
      setChatBusy(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark"><Globe2 size={21}/></div>
          <span>AERO<span className="brand-light">VISTA</span></span>
          <span className="beta">WEATHER INTELLIGENCE</span>
        </div>

        <nav className={mobileMenu ? "nav open" : "nav"}>
          <a className="active" href="#overview">Explore</a>
          <a href="#forecast">Forecast</a>
          <a href="#insights">Insights</a>
        </nav>

        <div className="top-actions">
          <span className="live-dot"><i/> LIVE DATA</span>
          <button
            className="icon-btn mobile-toggle"
            onClick={() => setMobileMenu(!mobileMenu)}
            aria-label="Menu"
          >
            <Menu/>
          </button>
          <button className="ask-top" onClick={() => setChatOpen(true)}>
            <Sparkles size={15}/> Ask Aero
          </button>
        </div>
      </header>

      <main id="overview" className="main">
        <section className="intro-row">
          <div>
            <div className="eyebrow">
              <span/> PLANETARY WEATHER, REIMAGINED
            </div>
            <h1>Weather has a <em>world</em><br className="desktop-break"/> of its own.</h1>
            <p className="subhead">
              Explore atmospheric conditions anywhere on Earth, in real time.
            </p>
          </div>

          <div className="search-wrap">
            <div className="search-box">
              <Search size={18}/>
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search a city, country or place..."
              />
              <kbd>↵</kbd>
            </div>

            {(matches.length > 0 || searching) && (
              <div className="search-results">
                {searching && (
                  <div className="search-result muted">Searching the globe…</div>
                )}

                {matches.map((m, i) => (
                  <button
                    className="search-result"
                    key={`${m.name}-${i}`}
                    onClick={() => choosePlace(m)}
                  >
                    <MapPin size={15}/>
                    <span>
                      {m.name}
                      <small>
                        {[m.admin1, m.country].filter(Boolean).join(", ")}
                      </small>
                    </span>
                    <ChevronRight size={15}/>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="hero-grid">
          <div className="globe-card">
            <div className="card-topline">
              <div>
                <span className="section-kicker">01 / GLOBAL EXPLORER</span>
                <h2>Explore the planet</h2>
              </div>
              <span className="orbit-label">
                <span/> INTERACTIVE GLOBE
              </span>
            </div>

            <GlobeView onSelect={selectGlobeLocation}/>

            <div className="globe-footer">
              <span><span className="legend-dot"/> Selected location</span>
              <span>
                Coordinates · {place.lat.toFixed(2)}°, {place.lon.toFixed(2)}°
              </span>
            </div>
          </div>

          <div className="current-card">
            <div className="card-topline">
              <span className="section-kicker">02 / CURRENT CONDITIONS</span>
              <span className="live-pill"><i/> NOW</span>
            </div>

            <div className="place-line">
              <MapPin size={15}/>
              {[place.name, place.admin1, place.country]
                .filter(Boolean).join(", ")}
            </div>

            {loading ? (
              <div className="loading-state">
                Reading the atmosphere<span>…</span>
              </div>
            ) : error ? (
              <div className="error-state">
                {error}
                <button onClick={() => loadWeather(place)}>Retry</button>
              </div>
            ) : (
              <>
                <div className="temp-block">
                  <div className="weather-icon">
                    {iconFor(conditions[1], 44)}
                  </div>
                  <div className="temperature">
                    {Math.round(current?.temperature_2m ?? 0)}<sup>°</sup>
                  </div>
                </div>

                <div className="condition">
                  {conditions[0]} <span>·</span> Feels like{" "}
                  {Math.round(current?.apparent_temperature ?? 0)}°C
                </div>

                <div className="metric-grid">
                  <Metric
                    icon={<Droplets/>}
                    label="HUMIDITY"
                    value={`${current?.relative_humidity_2m ?? "—"}%`}
                  />
                  <Metric
                    icon={<Wind/>}
                    label="WIND"
                    value={`${Math.round(current?.wind_speed_10m ?? 0)} km/h`}
                  />
                  <Metric
                    icon={<Gauge/>}
                    label="PRESSURE"
                    value={`${Math.round(current?.pressure_msl ?? 0)} hPa`}
                  />
                  <Metric
                    icon={<CloudDrizzle/>}
                    label="PRECIPITATION"
                    value={`${current?.precipitation ?? 0} mm`}
                  />
                </div>

                <div className="rain-note">
                  <div className="rain-icon"><Activity size={17}/></div>
                  <div>
                    <b>Rain outlook</b>
                    <span>{rainInsight}</span>
                  </div>
                </div>
              </>
            )}

            <div className="updated">
              LOCAL TIME · {weather?.timezone || "—"}
            </div>
          </div>
        </section>
    
      <section id="forecast" className="forecast-section">
        <div className="section-heading">
          <div>
            <span className="section-kicker">03 / THE NEXT 24 HOURS</span>
            <h2>Hourly forecast</h2>
          </div>
          <span className="subtle-tag">TEMPERATURE + RAIN PROBABILITY</span>
        </div>

        <div className="chart-card">
          {hourly.length ? (
            <>
              <div className="chart-legend">
                <span><i className="legend-temp"/> Temperature °C</span>
                <span><i className="legend-rain"/> Rain chance %</span>
              </div>

              <div className="chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={hourly}
                    margin={{ top: 12, right: 8, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#69d4f5" stopOpacity={0.25}/>
                        <stop offset="100%" stopColor="#69d4f5" stopOpacity={0}/>
                      </linearGradient>
                    </defs>

                    <CartesianGrid stroke="#203345" strokeDasharray="3 5" vertical={false}/>
                    <XAxis dataKey="time" tick={{ fill: "#8195a8", fontSize: 11 }} axisLine={false} tickLine={false}/>
                    <YAxis yAxisId="temp" tick={{ fill: "#8195a8", fontSize: 11 }} axisLine={false} tickLine={false}/>
                    <YAxis yAxisId="rain" orientation="right" domain={[0, 100]} tick={{ fill: "#8195a8", fontSize: 11 }} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{ background: "#0b1b2b", border: "1px solid #294257", borderRadius: 10, color: "#eaf6ff" }}/>
                    <Area yAxisId="temp" type="monotone" dataKey="temp" name="Temperature" stroke="#70d8f7" strokeWidth={2.5} fill="url(#tempFill)"/>
                    <Area yAxisId="rain" type="monotone" dataKey="rain" name="Rain chance" stroke="#a78bfa" strokeWidth={2} fill="none" strokeDasharray="5 5"/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <div className="empty-chart">
              {loading ? "Loading forecast…" : "Hourly forecast will appear here."}
            </div>
          )}
        </div>
      </section>

      <section id="insights" className="bottom-grid">
        <div className="week-card">
          <div className="section-heading compact">
            <div>
              <span className="section-kicker">04 / LOOKING AHEAD</span>
              <h2>7-day outlook</h2>
            </div>
            <span className="subtle-tag">DAILY RANGE</span>
          </div>

          <div className="week-list">
            {daily.map((d, i) => (
              <div className="day-row" key={d.day + i}>
                <span className="day-name">{i === 0 ? "Today" : d.day}</span>
                <span className="day-weather">
                  {iconFor(weatherCode(d.code)[1], 19)}
                  <small>{weatherCode(d.code)[0]}</small>
                </span>
                <span className="rain-prob">
                  <Droplets size={12}/>{d.rain}%
                </span>
                <span className="day-range">
                  <span>{d.low}°</span>
                  <i>
                    <b
                      style={{
                        left: `${Math.max(0, Math.min(85, (d.low + 5) * 2))}%`,
                        width: `${Math.max(12, Math.min(85, (d.high - d.low) * 3))}%`
                      }}
                    />
                  </i>
                  <strong>{d.high}°</strong>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="ai-card">
          <div className="ai-orb"><Sparkles size={23}/></div>
          <span className="section-kicker">05 / YOUR WEATHER COPILOT</span>
          <h2>Ask the atmosphere.</h2>
          <p>
            Get clear explanations of forecasts, rain chances and weather patterns for any location.
          </p>

          <div className="prompt-chips">
            <button onClick={() => {
              setChatOpen(true);
              setChatInput("Explain the rain outlook for this location.");
            }}>
              Rain outlook <ArrowUp size={12}/>
            </button>
            <button onClick={() => {
              setChatOpen(true);
              setChatInput("What should I know about the next 24 hours?");
            }}>
              Next 24 hours <ArrowUp size={12}/>
            </button>
          </div>

          <button className="ai-cta" onClick={() => setChatOpen(true)}>
            Talk to Aero <MessageCircle size={16}/>
          </button>
        </div>
      </section>

      <footer>
        <div className="brand mini">
          <div className="brand-mark"><Globe2 size={16}/></div>
          <span>AERO<span className="brand-light">VISTA</span></span>
        </div>
        <span>Weather data by Open-Meteo · Forecasts are estimates, not guarantees.</span>
        <span>BUILT FOR THE WHOLE PLANET <Globe2 size={13}/></span>
      </footer>
    </main>

    {chatOpen && (
      <div className="chat-backdrop" onClick={() => setChatOpen(false)}>
        <aside className="chat-panel" onClick={e => e.stopPropagation()}>
          <div className="chat-head">
            <div className="chat-avatar"><Sparkles size={18}/></div>
            <div>
              <b>Aero AI</b>
              <small>WEATHER INTELLIGENCE ASSISTANT</small>
            </div>
            <button className="icon-btn close-chat" onClick={() => setChatOpen(false)}>
              <X/>
            </button>
          </div>

          <div className="chat-context">
            <MapPin size={13}/>
            Context: {[place.name, place.admin1, place.country].filter(Boolean).join(", ")}
          </div>

          <div className="chat-messages">
            {messages.map((m, i) => (
              <div key={i} className={`message ${m.role}`}>{m.text}</div>
            ))}
            {chatBusy && <div className="message assistant typing">Aero is thinking…</div>}
          </div>

          <form className="chat-compose" onSubmit={sendChat}>
            <input
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              placeholder="Ask about the weather…"
            />
            <button disabled={chatBusy || !chatInput.trim()} aria-label="Send">
              <Send size={17}/>
            </button>
          </form>

          <div className="chat-disclaimer">
            AI responses can be inaccurate. Follow official local weather alerts for safety.
          </div>
        </aside>
      </div>
    )}
  </div>
  );
}

function Metric({ icon, label, value }) {
  return (
    <div className="metric">
      <span className="metric-icon">{icon}</span>
      <span className="metric-label">{label}</span>
      <b>{value}</b>
    </div>
  );
}

export default App;
