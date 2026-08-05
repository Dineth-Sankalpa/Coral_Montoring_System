import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { createClient } from '@supabase/supabase-js';
import heroBottom from './assets/hero-bottom.png';
import githubIcon from './assets/github.png';
import linkedinIcon from './assets/linkedin.png';
import mailIcon from './assets/computer.png';
import reefTopImage from './assets/colorful-coral-reef-stockcake.jpg';
import reefBottomImage from './assets/vibrant-coral-bloom-stockcake.jpg';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

const STORAGE_KEY = 'seaWaveUser';
const defaultWelcome = 'Welcome to SEAWAVE - your reef sentinel on the surface and below.';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

async function fetchSupabaseAccount(username) {
  if (!supabase) return null;
  const { data, error } = await supabase.from('accounts').select('password').eq('username', username).single();
  return error ? null : data;
}

async function saveSupabaseAccount(username, password) {
  if (!supabase) return;
  await supabase.from('accounts').upsert({ username, password }, { onConflict: 'username' });
}

async function fetchSupabaseProfile(username) {
  if (!supabase) return null;
  const { data, error } = await supabase.from('profiles').select('active_device_id').eq('username', username).single();
  if (error || !data) return null;
  return { activeDeviceId: data.active_device_id };
}

async function saveSupabaseProfile(username, profile) {
  if (!supabase) return;
  // map activeDeviceId to active_device_id column
  const payload = { username, active_device_id: profile.activeDeviceId || profile.active_device_id || null };
  await supabase.from('profiles').upsert(payload, { onConflict: 'username' });
}

async function fetchMetricHistory(deviceId, metric, limit) {
  // New consolidated readings table: select the metric column from readings
  if (!supabase) return null;
  // Protect against invalid metric names
  const allowed = ['ph', 'temperature', 'salinity'];
  if (!allowed.includes(metric)) return null;
  const selectExpr = `${metric}, timestamp`;
  const { data, error } = await supabase
    .from('readings')
    .select(selectExpr)
    .eq('device_id', deviceId)
    .order('timestamp', { ascending: false })
    .limit(limit);
  if (error || !data) return null;
  return data.map((row) => Number(row[metric])).reverse();
}

async function fetchLatestLocationForDevice(deviceId) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('readings')
    .select('lat, lng, timestamp')
    .eq('device_id', deviceId)
    .order('timestamp', { ascending: false })
    .limit(1)
    .single();

  if (error || !data) return null;
  if (typeof data.lat !== 'number' || typeof data.lng !== 'number') return null;
  return { lat: Number(data.lat), lng: Number(data.lng) };
}

// Fetch devices owned by a username
async function fetchDevicesForUser(username) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('devices')
    .select('*')
    .eq('owner_username', username);
  if (error || !data) return null;
  return data;
}

// Create/register a device row in the devices table
async function createDeviceForUser(deviceId, username) {
  if (!supabase) return null;
  const payload = { id: deviceId, owner_username: username, name: `Guardian-${deviceId.slice(-4)}` };
  const { data, error } = await supabase.from('devices').upsert(payload, { onConflict: 'id' });
  if (error) throw error;
  return data;
}

// Fetch latest image public URLs for a device (uses Supabase Storage bucket 'device-images')
async function fetchLatestImagesForDevice(deviceId, limit = 4) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('images')
    .select('storage_path, created_at')
    .eq('device_id', deviceId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data) return [];

  // Convert storage paths to public URLs (assumes a public bucket 'device-images')
  return data.map((row) => {
    try {
      const normalizedPath = String(row.storage_path || '')
        .replace(/^device-images\//, '')
        .replace(/^\/+,/, '');
      const { data: urlData } = supabase.storage.from('device-images').getPublicUrl(normalizedPath);
      return urlData?.publicUrl || null;
    } catch (e) {
      return null;
    }
  }).filter(Boolean);
}

const DEFAULT_LOCATION = {
  lat: 6.135090826543416,
  lng: 80.09930888452736,
};

const buildDevice = (id) => {
  const seed = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const base = (n) => Math.min(100, Math.max(0, Math.round(((seed + n * 37) % 70) + 15)));
  const gas = (value, min, max) => Math.min(max, Math.max(min, value));

  return {
    id,
    name: `Guardian-${id.slice(-4).toUpperCase()}`,
    location: {
      ...DEFAULT_LOCATION,
    },
    readings: {
      ph: gas(7 + ((seed % 30) / 10), 6.5, 8.5),
      salinity: gas(30 + ((seed % 30) / 2), 28, 38),
      temperature: gas(25 + ((seed % 20) / 2), 20, 32),
    },
    batteries: {
      buoPower: gas(70 + (seed % 31), 35, 100),
    },
    lastUpdate: new Date().toLocaleString(),
    cameras: Array.from({ length: 4 }, (_, index) => ({
      title: `Coral view ${index + 1}`,
      hue: (seed * (index + 1) * 37) % 360,
    })),
  };
};

const gaugeRanges = {
  ph: { min: 6.5, max: 8.5, label: 'pH', unit: '' },
  salinity: { min: 28, max: 38, label: 'Salinity', unit: 'ppt' },
  temperature: { min: 20, max: 32, label: 'Temp', unit: '°C' },
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function hexToRgba(hex, alpha = 1) {
  const value = hex.replace('#', '');
  const normalized = value.length === 3
    ? value.split('').map((char) => char + char).join('')
    : value;
  const int = Number.parseInt(normalized, 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getCondition(key, value) {
  const thresholds = {
    temperature: [
      { label: 'Normal', color: '#7cff75', min: 27, max: 29.001 },
      { label: 'Warning', color: '#ffd86b', min: 30, max: 31.001 },
      { label: 'Extreme', color: '#ff6c6c', min: 32, max: 34.001 },
      { label: 'Warning', color: '#ffd86b', min: -Infinity, max: 27 },
      { label: 'Extreme', color: '#ff6c6c', min: 34.001, max: Infinity },
    ],
    salinity: [
      { label: 'Normal', color: '#7cff75', min: 32, max: 35.001 },
      { label: 'Warning', color: '#ffd86b', min: 30, max: 32 },
      { label: 'Extreme', color: '#ff6c6c', min: -Infinity, max: 20 },
      { label: 'Warning', color: '#ffd86b', min: 20, max: 30 },
      { label: 'Warning', color: '#ffd86b', min: 35.001, max: Infinity },
    ],
    ph: [
      { label: 'Normal', color: '#7cff75', min: 8.1, max: 8.401 },
      { label: 'Warning', color: '#ffd86b', min: 7.9, max: 8.1 },
      { label: 'Extreme', color: '#ff6c6c', min: -Infinity, max: 7.9 },
      { label: 'Warning', color: '#ffd86b', min: 8.401, max: Infinity },
    ],
  };

  const rules = thresholds[key] || [];
  const condition = rules.find((rule) => value >= rule.min && value < rule.max);
  return condition || { label: 'Unknown', color: '#d0d7ff' };
}

function ArcGauge({ value, min, max, gradientId, stops }) {
  // 270-degree arc from -135deg to +135deg
  const ratio = clamp((value - min) / (max - min), 0, 1);
  const r = 48;
  const startAngle = -135;
  const endAngle = 135;
  const currentAngle = startAngle + (endAngle - startAngle) * ratio;

  return (
    <div className="gauge-card">
      <svg className="gauge-svg" viewBox="0 0 120 80" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="-60" y1="0" x2="60" y2="0">
            {stops.map((stop) => (
              <stop key={stop.offset} offset={stop.offset} stopColor={stop.stopColor} />
            ))}
          </linearGradient>
        </defs>
        <g transform="translate(60,60)">
          {/* background track */}
          <path
            d={describeArcPath(0,0, r, startAngle, endAngle)}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="10"
            fill="none"
            strokeLinecap="round"
          />
          {/* gradient arc */}
          <path
            d={describeArcPath(0,0, r, startAngle, currentAngle)}
            stroke={`url(#${gradientId})`}
            strokeWidth="10"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const angleRad = (angleDeg - 90) * Math.PI / 180.0;
  return {
    x: cx + (r * Math.cos(angleRad)),
    y: cy + (r * Math.sin(angleRad))
  };
}

function describeArcPath(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return ['M', start.x, start.y, 'A', r, r, 0, largeArcFlag, 0, end.x, end.y].join(' ');
}

function LineChart({ data = [], color = '#7fdfff', height = 220, metricLabel = 'Value', xAxisLabel = 'Time' }) {
  if (!data || data.length === 0) return <div className="chart-empty">No data</div>;

  const options = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 700,
      easing: 'easeOutQuart',
    },
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        enabled: true,
        backgroundColor: 'rgba(5, 15, 29, 0.84)',
        borderColor: 'rgba(141, 221, 255, 0.18)',
        borderWidth: 1,
        titleColor: '#f4fbff',
        bodyColor: '#d7f3ff',
        padding: 10,
      },
    },
    scales: {
      x: {
        display: true,
        title: {
          display: true,
          text: xAxisLabel,
          color: '#b9d4f8',
          font: { size: 11, weight: 700 },
          padding: 8,
        },
        ticks: {
          color: '#8db4e7',
          maxTicksLimit: 6,
        },
        grid: {
          color: 'rgba(124, 181, 255, 0.08)',
        },
      },
      y: {
        display: true,
        title: {
          display: true,
          text: metricLabel,
          color: '#b9d4f8',
          font: { size: 11, weight: 700 },
          padding: 8,
        },
        ticks: {
          color: '#8db4e7',
        },
        grid: {
          color: 'rgba(124, 181, 255, 0.08)',
        },
      },
    },
    elements: {
      point: {
        radius: 0,
        hoverRadius: 0,
      },
      line: {
        tension: 0.35,
        borderWidth: 2,
      },
    },
  }), [metricLabel, xAxisLabel]);

  const chartData = useMemo(() => ({
    labels: Array.from({ length: data.length }, (_, index) => `${index + 1}`),
    datasets: [
      {
        data,
        borderColor: color,
        backgroundColor: (context) => {
          const { chart } = context;
          const { ctx, chartArea } = chart;
          if (!chartArea) {
            return hexToRgba(color, 0.08);
          }
          const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          gradient.addColorStop(0, hexToRgba(color, 0.34));
          gradient.addColorStop(1, hexToRgba(color, 0));
          return gradient;
        },
        fill: true,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 0,
        tension: 0.35,
      },
    ],
  }), [data, color]);

  return (
    <div className="chart-shell" style={{ height }}>
      <Line data={chartData} options={options} />
    </div>
  );
}

const gpsMarkerIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function MapPreview({ lat, lng }) {
  const mapText = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  const position = [lat, lng];

  return (
    <div className="map-card glass-card">
      <div className="map-title">Surface buoy GPS preview</div>
      <div className="map-view">
        <MapContainer center={position} zoom={12} scrollWheelZoom={false} className="gps-map">
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={position} icon={gpsMarkerIcon}>
            <Popup>
              Surface buoy location<br />
              {mapText}
            </Popup>
          </Marker>
        </MapContainer>
      </div>
      <div className="map-coordinates">{mapText}</div>
    </div>
  );
}

function Landing({ onAuth, error }) {
  const [selectedPanel, setSelectedPanel] = useState('register');
  const [focusPanel, setFocusPanel] = useState('register');
  const [credentials, setCredentials] = useState({
    register: { username: '', password: '' },
    login: { username: '', password: '' },
  });
  const authRef = useRef(null);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll('.section-fade'));
    if (!sections.length) return undefined;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.02) {
          entry.target.classList.add('is-visible');
        } else {
          entry.target.classList.remove('is-visible');
        }
      });
    }, {
      threshold: [0.02, 0.08, 0.2],
      rootMargin: '0px 0px -18% 0px',
    });

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const scrollToAuth = (panel) => {
    setSelectedPanel(panel);
    setFocusPanel(panel);
    authRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleChange = (section, key) => (event) => {
    setCredentials((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: event.target.value,
      },
    }));
  };

  const handleSubmit = (section) => (event) => {
    event.preventDefault();
    onAuth(credentials[section], section);
    setSelectedPanel(section);
    setFocusPanel(section);
  };

  return (
    <main className="page page-hero">
      <section
        className="landing-hero section-fade is-visible"
        style={{
          backgroundImage: `radial-gradient(circle at top, rgba(168, 243, 255, 0.28), transparent 25%), linear-gradient(180deg, rgba(141, 227, 255, 0.18) 0%, rgba(23, 101, 173, 0.32) 30%, rgba(1, 12, 35, 0.95) 75%, rgba(2, 10, 26, 1) 100%), url(${heroBottom})`,
        }}
      >
        <div className="landing-hero-content">
          <h1>SEAWAVE</h1>
          <p className="hero-subtitle">Coral Monitoring System</p>
          <p className="hero-copy">
            Coral reefs are the vibrant rainforests of the sea, harboring a quarter of all marine life
            despite covering less than one percent of the ocean floor. Their survival dictates the health
            of our oceans, making precise observation an environmental necessity.
          </p>
          <div className="hero-actions">
                      <button className="btn btn-primary hero-get-started liquid-glass-button" onClick={() => scrollToAuth('register')}>GET STARTED</button>
          </div>
        </div>
      </section>

      <section className="landing-story section-fade">
        <div className="story-spotlight glass-card">
          <div className="story-grid">
            <article className="story-tile story-image-tile story-top-left">
              <img src={reefTopImage} alt="Colourful coral reef" />
            </article>
            <article className="story-tile story-copy-tile story-top-right">
              <h2>Where we want to go</h2>
              <p>
                Seawave exists to make environmental stewardship effortless, giving communities the tools to
                preserve the blue planet with confidence and speed.
              </p>
            </article>
            <article className="story-tile story-copy-tile story-bottom-left">
              <h2>Our purpose is simple</h2>
              <p>
                We build intelligent reef monitoring that keeps eyes on the ocean, not just data in a lab.
                Every signal from pH to temperature and underwater imagery is captured to help protect reefs.
              </p>
            </article>
            <article className="story-tile story-image-tile story-bottom-right">
              <img src={reefBottomImage} alt="Vibrant coral bloom" />
            </article>
          </div>
        </div>
      </section>

      <section ref={authRef} className="landing-auth section-fade">
        <div className="auth-heading">
          <span className="eyebrow">Access the reef dashboard</span>
          <h2>Register or sign in to connect your device fleet and monitor coral health.</h2>
        </div>
        {error && <div className="error-panel glass-card">{error}</div>}
        <div className="auth-grid">
          <form className={`auth-panel ${focusPanel === 'register' ? 'focused' : ''}`} onSubmit={handleSubmit('register')}>
            <h3>Register</h3>
            <label>
              Username
              <input
                value={credentials.register.username}
                onFocus={() => setFocusPanel('register')}
                onChange={handleChange('register', 'username')}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={credentials.register.password}
                onFocus={() => setFocusPanel('register')}
                onChange={handleChange('register', 'password')}
                required
              />
            </label>
            <button type="submit" className="btn btn-primary">Create account</button>
          </form>
          <form className={`auth-panel ${focusPanel === 'login' ? 'focused' : ''}`} onSubmit={handleSubmit('login')}>
            <h3>Login</h3>
            <label>
              Username
              <input
                value={credentials.login.username}
                onFocus={() => setFocusPanel('login')}
                onChange={handleChange('login', 'username')}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={credentials.login.password}
                onFocus={() => setFocusPanel('login')}
                onChange={handleChange('login', 'password')}
                required
              />
            </label>
            <button type="submit" className="btn btn-secondary">Sign in</button>
          </form>
        </div>
      </section>

      <footer className="landing-footer section-fade">
        <p>Seawave is here to protect reefs with clarity, speed, and a premium monitoring experience.</p>
        <div className="footer-row contact-row">
          <div className="contact-lines">
            <div className="contact-label">Contact</div>
            <div className="contact-name">Dineth Sankalpa</div>
          </div>
          <div className="social-links">
            <a href="https://www.github.com/Dineth-Sankalpa" target="_blank" rel="noreferrer" aria-label="GitHub" className="social-icon">
              <img src={githubIcon} alt="GitHub" />
            </a>
            <a href="https://www.linkedin.com/in/dineth-sankalpa/" target="_blank" rel="noreferrer" aria-label="LinkedIn" className="social-icon">
              <img src={linkedinIcon} alt="LinkedIn" />
            </a>
            <a href="mailto:dinethsankalpaofficial@gmail.com" aria-label="Email" className="social-icon">
              <img src={mailIcon} alt="Email" />
            </a>
          </div>
        </div>
        <small>We are here to protect the environment.</small>
      </footer>
    </main>
  );
}

function AuthForm({ title, buttonText, onSubmit, toggleText, onToggle, fields }) {
  const [form, setForm] = useState({ username: '', password: '' });

  const handleChange = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const submit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <div className="auth-shell glass-card">
      <h2>{title}</h2>
      <p>Access your reef dashboard and manage your devices from one secure account.</p>
      <form onSubmit={submit} className="auth-form">
        <label>
          Username
          <input value={form.username} onChange={handleChange('username')} required />
        </label>
        <label>
          Password
          <input type="password" value={form.password} onChange={handleChange('password')} required />
        </label>
        <button type="submit" className="btn btn-primary">{buttonText}</button>
        <button type="button" className="btn btn-ghost" onClick={onToggle}>{toggleText}</button>
      </form>
    </div>
  );
}

function WelcomeBoard({ user, devices, onAddDevice, onSelectDevice }) {
  const [deviceId, setDeviceId] = useState('');

  return (
    <main className="page page-welcome">
      <section className="welcome-panel glass-card">
        <div>
          <p>{defaultWelcome}</p>
          <h2>Design your reef monitoring fleet with fast device onboarding.</h2>
        </div>
        <div className="welcome-actions">
          <div className="device-entry glass-card">
            <h3>Enter a device ID to begin</h3>
            <input
              value={deviceId}
              placeholder="Device ID"
              onChange={(e) => setDeviceId(e.target.value.toUpperCase())}
            />
            <button className="btn btn-primary" disabled={!deviceId.trim()} onClick={() => {
              onAddDevice(deviceId.trim());
              setDeviceId('');
            }}>
              Register device
            </button>
          </div>
          {devices.length > 0 && (
            <div className="device-list glass-card">
              <h3>Devices registered to {user.username}</h3>
              <ul>
                {devices.map((device) => (
                  <li key={device.id}>
                    <button type="button" onClick={() => onSelectDevice(device.id)}>
                      {device.name} - {device.id}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function Dashboard({ device, devices, onSwitchDevice, onAddDevice, onLogout }) {
  const { readings, location, cameras, lastUpdate, id, name } = device;
  const [showRegister, setShowRegister] = useState(false);
  const [deviceMenuOpen, setDeviceMenuOpen] = useState(false);
  const [deviceMenuPosition, setDeviceMenuPosition] = useState({ top: 0, left: 0, width: 320 });
  const deviceButtonRef = useRef(null);
  const [mapLocation, setMapLocation] = useState({ lat: location.lat, lng: location.lng });
  const [newDeviceId, setNewDeviceId] = useState('');
  const [history, setHistory] = useState({
    ph: generateHistory(readings.ph, 24, 0.1),
    temperature: generateHistory(readings.temperature, 24, 0.6),
    salinity: generateHistory(readings.salinity, 24, 0.4),
  });
  const [cameraUrls, setCameraUrls] = useState([]);

  useEffect(() => {
    let active = true;
    const loadImages = async () => {
      if (!id) return;
      if (!supabase) return;
      const urls = await fetchLatestImagesForDevice(id, 4);
      if (active) {
        setCameraUrls(urls || []);
      }
    };
    loadImages();
    return () => { active = false; };
  }, [id]);

  const gaugeItems = useMemo(
    () => [
      {
        key: 'ph',
        value: readings.ph,
        gradientId: 'grad-ph',
        stops: [
          { offset: '0%', stopColor: '#ff3b3b' },
          { offset: '20%', stopColor: '#ff9d2d' },
          { offset: '40%', stopColor: '#fff156' },
          { offset: '60%', stopColor: '#69ff88' },
          { offset: '80%', stopColor: '#4cc9ff' },
          { offset: '100%', stopColor: '#9d4dff' },
        ],
      },
      {
        key: 'salinity',
        value: readings.salinity,
        gradientId: 'grad-salinity',
        stops: [
          { offset: '0%', stopColor: '#46ff8c' },
          { offset: '50%', stopColor: '#4ad9ff' },
          { offset: '100%', stopColor: '#3b7dff' },
        ],
      },
      {
        key: 'temperature',
        value: readings.temperature,
        gradientId: 'grad-temperature',
        stops: [
          { offset: '0%', stopColor: '#35d87a' },
          { offset: '40%', stopColor: '#f7e440' },
          { offset: '70%', stopColor: '#ff9b4c' },
          { offset: '100%', stopColor: '#ff3e3e' },
        ],
      },
    ],
    [readings]
  );

  const [trendRange, setTrendRange] = useState('hours');

  const updateDeviceMenuPosition = () => {
    const rect = deviceButtonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setDeviceMenuPosition({
      top: rect.bottom + 10,
      left: rect.left,
      width: rect.width,
    });
  };

  const rangeToPoints = (r) => {
    switch (r) {
      case 'hours': return 24;
      case 'days': return 168; // 7 days
      case 'weeks': return 672; // 4 weeks
      default: return 24;
    }
  };

  const points = rangeToPoints(trendRange);

  useEffect(() => {
    if (deviceMenuOpen) {
      updateDeviceMenuPosition();
    }
  }, [deviceMenuOpen]);

  useEffect(() => {
    if (!deviceMenuOpen) return undefined;
    const handleResize = () => updateDeviceMenuPosition();
    const handlePointerDown = (event) => {
      const menu = document.querySelector('.device-select-menu');
      const button = deviceButtonRef.current;
      if (menu && !menu.contains(event.target) && button && !button.contains(event.target)) {
        setDeviceMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [deviceMenuOpen]);

  useEffect(() => {
    let active = true;
    const loadLocation = async () => {
      const latestLocation = await fetchLatestLocationForDevice(id);
      if (!active) return;
      if (latestLocation) {
        setMapLocation(latestLocation);
      } else {
        setMapLocation({ lat: location.lat, lng: location.lng });
      }
    };

    loadLocation();
    const timer = window.setInterval(loadLocation, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [id, location.lat, location.lng]);

  useEffect(() => {
    let active = true;
    const loadHistory = async () => {
      const nextHistory = {
        ph: generateHistory(readings.ph, points, 0.1),
        temperature: generateHistory(readings.temperature, points, 0.6),
        salinity: generateHistory(readings.salinity, points, 0.4),
      };

      if (!supabase) {
        if (active) setHistory(nextHistory);
        return;
      }

      const metrics = ['ph', 'temperature', 'salinity'];
      for (const metric of metrics) {
        const values = await fetchMetricHistory(id, metric, points);
        if (active) {
          nextHistory[metric] = values && values.length ? values : nextHistory[metric];
        }
      }

      if (active) setHistory(nextHistory);
    };

    loadHistory();
    return () => {
      active = false;
    };
  }, [id, points, readings.ph, readings.temperature, readings.salinity]);

  return (
    <main className="page page-dashboard">
      <section className="dash-hero glass-card">
        <div>
          <span className="eyebrow">Device dashboard</span>
          <h1>{name}</h1>
          <p>Live reef status delivered from your buoy-powered coral guardian every 10 minutes.</p>
        </div>
        <div className="hero-menu">
          <div className="device-switch-group">
            <span className="device-switch-label">Switch device</span>
            <div className="device-select-root">
              <button
                ref={deviceButtonRef}
                type="button"
                className="device-select-button"
                onClick={() => {
                  updateDeviceMenuPosition();
                  setDeviceMenuOpen((current) => !current);
                }}
              >
                <span>{name}</span>
                <span className="device-select-arrow">▾</span>
              </button>

              {deviceMenuOpen && createPortal(
                <div
                  className="device-select-menu"
                  style={{
                    top: `${deviceMenuPosition.top}px`,
                    left: `${deviceMenuPosition.left}px`,
                    width: `${deviceMenuPosition.width}px`,
                  }}
                >
                  {devices.map((deviceItem) => (
                    <button
                      key={deviceItem.id}
                      type="button"
                      className={`device-select-item ${deviceItem.id === id ? 'is-active' : ''}`}
                      onClick={() => {
                        setDeviceMenuOpen(false);
                        setShowRegister(false);
                        onSwitchDevice(deviceItem.id);
                      }}
                    >
                      <span>{deviceItem.name}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="device-select-item register-new"
                    onClick={() => {
                      setDeviceMenuOpen(false);
                      setShowRegister(true);
                    }}
                  >
                    Register new device
                  </button>
                </div>,
                document.body
              )}
            </div>
          </div>
          <button className="btn btn-ghost" onClick={onLogout}>Log out</button>
        </div>
      </section>
 
      {showRegister && (
        <section className="register-device-panel glass-card">
          <div className="panel-heading">
            <span>Register a new device</span>
          </div>
          <div className="register-device-row">
            <label>
              Device ID
              <input
                value={newDeviceId}
                placeholder="Enter device ID"
                onChange={(e) => setNewDeviceId(e.target.value.toUpperCase())}
              />
            </label>
            <div className="register-device-actions">
              <button
                className="btn btn-primary"
                onClick={() => {
                  if (newDeviceId.trim()) {
                    onAddDevice(newDeviceId.trim().toUpperCase());
                    setNewDeviceId('');
                    setShowRegister(false);
                  }
                }}
                disabled={!newDeviceId.trim()}
              >
                Register device
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setShowRegister(false);
                  setNewDeviceId('');
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </section>
      )}
 
      <section className="dash-grid">        <div className="sensor-panel glass-card">
          <div className="panel-heading">
            <span>Water quality readings</span>
            <small>Updated: {lastUpdate}</small>
          </div>
          <div className="gauge-row">
            {gaugeItems.map((item) => (
              <div key={item.key} className="gauge-block">
                <ArcGauge
                  value={item.value}
                  min={gaugeRanges[item.key].min}
                  max={gaugeRanges[item.key].max}
                  gradientId={item.gradientId}
                  stops={item.stops}
                />
                <div className="gauge-label">
                  <strong>{gaugeRanges[item.key].label}</strong>
                  <span>{item.value.toFixed(1)} {gaugeRanges[item.key].unit}</span>
                </div>
                <div className="condition-label" style={{ color: getCondition(item.key, item.value).color }}>
                  {getCondition(item.key, item.value).label}
                </div>
              </div>
            ))}
          </div>
        </div>
        <MapPreview lat={mapLocation.lat} lng={mapLocation.lng} />
      </section>

      <div className="camera-panel-wrapper">
        <div className="camera-panel glass-card">
          <div className="panel-heading"><span>Underwater cameras</span></div>
          <div className="camera-grid four-cols">
            {(cameraUrls.length ? cameraUrls : cameras.map((c, i) => null)).map((url, i) => {
              if (url) {
                return (
                  <div key={`cam-${i}`} className="camera-tile rect" style={{ backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
                    <div className="camera-badge">Coral view {i + 1}</div>
                  </div>
                );
              }

              // fallback synthetic tiles
              const camera = cameras[i] || { title: `Coral view ${i + 1}`, hue: (i * 90) % 360 };
              return (
                <div key={camera.title} className="camera-tile rect" style={{ background: `linear-gradient(145deg, hsl(${camera.hue}, 62%, 22%), hsl(${camera.hue + 40}, 68%, 17%))` }}>
                  <div className="camera-badge">{camera.title}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <section className="trend-panel glass-card">
        <div className="panel-heading trend-controls">
          <span>Sensor trends</span>
          <div className="range-controls">
            <button className={`btn range-btn ${trendRange === 'hours' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTrendRange('hours')}>Hours</button>
            <button className={`btn range-btn ${trendRange === 'days' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTrendRange('days')}>Days</button>
            <button className={`btn range-btn ${trendRange === 'weeks' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTrendRange('weeks')}>Weeks</button>
          </div>
        </div>
        <div className="trend-grid three-cols">
          <div className="trend-card">
            <strong>pH over time</strong>
            <LineChart
              data={history.ph}
              color="#63d0ff"
              height={280}
              metricLabel="pH"
              xAxisLabel={trendRange === 'hours' ? 'Time (hours)' : trendRange === 'days' ? 'Time (days)' : 'Time (weeks)'}
            />
          </div>
          <div className="trend-card">
            <strong>Temperature over time</strong>
            <LineChart
              data={history.temperature}
              color="#77d0c5"
              height={280}
              metricLabel="Temperature (°C)"
              xAxisLabel={trendRange === 'hours' ? 'Time (hours)' : trendRange === 'days' ? 'Time (days)' : 'Time (weeks)'}
            />
          </div>
          <div className="trend-card">
            <strong>Salinity over time</strong>
            <LineChart
              data={history.salinity}
              color="#41a7ff"
              height={280}
              metricLabel="Salinity (ppt)"
              xAxisLabel={trendRange === 'hours' ? 'Time (hours)' : trendRange === 'days' ? 'Time (days)' : 'Time (weeks)'}
            />
          </div>
        </div>
      </section>
    </main>
  );
}

function generateHistory(center, points = 24, variance = 0.5) {
  const arr = [];
  for (let i = 0; i < points; i++) {
    const jitter = (Math.sin(i * 0.6) * 0.5 + Math.random() * 0.5 - 0.25) * variance;
    arr.push(Number((center + jitter).toFixed(2)));
  }
  return arr;
}

function App() {
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState('landing');
  const [devices, setDevices] = useState([]);
  const [activeDeviceId, setActiveDeviceId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    // Seed a demo account for quick testing (username: demo, password: demo123)
    try {
      if (!localStorage.getItem('user:demo')) {
        localStorage.setItem('user:demo', JSON.stringify({ username: 'demo', password: 'demo123' }));
        const demoDevice = buildDevice('DEMO0001');
        const demoProfile = { devices: [demoDevice], activeDeviceId: demoDevice.id };
        localStorage.setItem('profile:demo', JSON.stringify(demoProfile));
      }
    } catch (e) {
      // ignore storage errors
    }

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setUser(parsed.user);
        setDevices(parsed.devices || []);
        setActiveDeviceId(parsed.activeDeviceId || '');
        setMode(parsed.user ? 'welcome' : 'landing');
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user, devices, activeDeviceId })
    );
  }, [user, devices, activeDeviceId]);

  const activeDevice = useMemo(() => devices.find((device) => device.id === activeDeviceId) || null, [devices, activeDeviceId]);

  const handleAuth = async ({ username, password }, modeType) => {
    if (!username || !password) return;
    const existingLocal = localStorage.getItem(`user:${username}`);
    const existingSupabase = supabase ? await fetchSupabaseAccount(username) : null;
    const exists = existingSupabase || existingLocal;

    if (modeType === 'register') {
      if (exists) {
        setError('Username already exists. Choose a different name.');
        return;
      }
      const account = { username, password };
      localStorage.setItem(`user:${username}`, JSON.stringify(account));
      if (supabase) {
        try {
          await saveSupabaseAccount(username, password);
        } catch {
          // Supabase account save failed, continue with local data.
        }
      }
      setUser({ username });
      setDevices([]);
      setActiveDeviceId('');
      setMode('welcome');
      setError('');
      return;
    }

    if (!exists) {
      setError('No account found. Please register first.');
      return;
    }

    const account = existingSupabase
      ? { username, password: existingSupabase.password }
      : JSON.parse(existingLocal);

    if (account.password !== password) {
      setError('Invalid password.');
      return;
    }

    const stored = localStorage.getItem(`profile:${username}`);
    let profile = stored ? JSON.parse(stored) : null;

    // Determine devices and activeDeviceId using Supabase when available
    let devicesList = [];
    let activeDeviceIdLocal = profile?.activeDeviceId || '';

    if (supabase) {
      const supabaseProfile = await fetchSupabaseProfile(username);
      if (supabaseProfile) {
        activeDeviceIdLocal = supabaseProfile.activeDeviceId || activeDeviceIdLocal;
      }

      const devicesData = await fetchDevicesForUser(username);
      if (devicesData && devicesData.length) {
        devicesList = devicesData.map((d) => {
          const seed = buildDevice(d.id);
          return {
            id: d.id,
            name: d.name || seed.name,
            location: {
              lat: d.last_lat || seed.location.lat,
              lng: d.last_lng || seed.location.lng,
            },
            readings: {
              ph: seed.readings.ph,
              salinity: seed.readings.salinity,
              temperature: seed.readings.temperature,
            },
            batteries: { buoPower: d.last_battery || seed.batteries.buoPower },
            lastUpdate: d.last_seen ? new Date(d.last_seen).toLocaleString() : seed.lastUpdate,
            cameras: seed.cameras,
          };
        });
      } else {
        devicesList = profile?.devices || [];
      }
    } else {
      devicesList = profile?.devices || [];
    }

    setUser({ username });
    setDevices(devicesList);
    setActiveDeviceId(activeDeviceIdLocal || '');
    setMode('welcome');
    setError('');
  };

  const saveProfile = (nextDevices, nextActiveDeviceId) => {
    if (!user) return;
    const stored = { devices: nextDevices, activeDeviceId: nextActiveDeviceId };
    localStorage.setItem(`profile:${user.username}`, JSON.stringify(stored));
    if (supabase) {
      saveSupabaseProfile(user.username, stored).catch(() => {});
    }
  };

  const handleAddDevice = async (deviceId) => {
    if (!deviceId) return;
    const isDuplicate = devices.some((device) => device.id === deviceId);
    if (isDuplicate) {
      setError('That device already exists on your account.');
      return;
    }
    const nextDevice = buildDevice(deviceId);
    const nextDevices = [...devices, nextDevice];
    const nextActiveDeviceId = deviceId;

    // Persist device to Supabase if available
    if (supabase && user && user.username) {
      try {
        await createDeviceForUser(deviceId, user.username);
      } catch (e) {
        // ignore persistence errors, still allow local UX
      }
    }

    setDevices(nextDevices);
    setActiveDeviceId(nextActiveDeviceId);
    saveProfile(nextDevices, nextActiveDeviceId);
    setMode('dashboard');
    setError('');
  };

  const handleSelectDevice = (deviceId) => {
    setActiveDeviceId(deviceId);
    saveProfile(devices, deviceId);
    setMode('dashboard');
    setError('');
  };

  const handleLogout = () => {
    setUser(null);
    setMode('landing');
    setDevices([]);
    setActiveDeviceId('');
    setError('');
  };

  const rendered = () => {
    if (mode === 'landing' || !user) {
      return <Landing onAuth={handleAuth} error={error} />;
    }

    if (activeDevice) {
      return <Dashboard device={activeDevice} devices={devices} onSwitchDevice={handleSelectDevice} onAddDevice={handleAddDevice} onLogout={handleLogout} />;
    }

    return <WelcomeBoard user={user} devices={devices} onAddDevice={handleAddDevice} onSelectDevice={handleSelectDevice} />;
  };

  return <div className="app-shell">{rendered()}</div>;
}

export default App;
