import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArcGauge } from './ArcGauge';
import { LineChart } from './LineChart';
import { MapPreview } from './MapPreview';
import { gaugeRanges, getCondition, formatValue } from '../utils/gauge';
import { generateHistory } from '../utils/device';
import {
  supabase,
  fetchLatestImagesForDevice,
  fetchLatestReading,
  fetchLatestLocationForDevice,
  fetchMetricHistory,
} from '../lib/supabaseClient';

export function Dashboard({ device, devices, onSwitchDevice, onAddDevice, onLogout }) {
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
  // State for latest readings from database
  const [displayReadings, setDisplayReadings] = useState({
    ph: readings.ph,
    temperature: readings.temperature,
    salinity: readings.salinity,
  });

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

  // Fetch latest readings from Supabase database
  useEffect(() => {
    let active = true;
    const loadLatestReadings = async () => {
      if (!id) return;

      // Use Supabase if available, otherwise use local data
      if (supabase) {
        const latest = await fetchLatestReading(id);
        if (active && latest) {
          setDisplayReadings({
            ph: latest.ph !== null ? latest.ph : readings.ph,
            temperature: latest.temperature !== null ? latest.temperature : readings.temperature,
            salinity: latest.salinity !== null ? latest.salinity : readings.salinity,
          });
        } else if (active) {
          // Fallback to device readings if no Supabase data
          setDisplayReadings(readings);
        }
      } else {
        setDisplayReadings(readings);
      }
    };
    loadLatestReadings();
    return () => { active = false; };
  }, [id, readings.ph, readings.temperature, readings.salinity]);

  const gaugeItems = useMemo(
    () => [
      {
        key: 'ph',
        value: displayReadings.ph,
        gradientId: 'grad-ph',
        stops: [
          { offset: '0%', stopColor: '#ff3b3b' },
          { offset: '20%', stopColor: '#ff9d2d' },
          { offset: '40%', stopColor: '#fff156' },
          { offset: '60%', stopColor: '#69ff88' },
          { offset: '80%', stopColor: '#4cc9ff' },
          { offset: '100%', stopColor: '#9d4dff' },
        ],
        unit: gaugeRanges.ph.unit,
        label: gaugeRanges.ph.label,
      },
      {
        key: 'salinity',
        value: displayReadings.salinity,
        gradientId: 'grad-salinity',
        stops: [
          { offset: '0%', stopColor: '#46ff8c' },
          { offset: '50%', stopColor: '#4ad9ff' },
          { offset: '100%', stopColor: '#3b7dff' },
        ],
        unit: gaugeRanges.salinity.unit,
        label: gaugeRanges.salinity.label,
      },
      {
        key: 'temperature',
        value: displayReadings.temperature,
        gradientId: 'grad-temperature',
        stops: [
          { offset: '0%', stopColor: '#35d87a' },
          { offset: '40%', stopColor: '#f7e440' },
          { offset: '70%', stopColor: '#ff9b4c' },
          { offset: '100%', stopColor: '#ff3e3e' },
        ],
        unit: gaugeRanges.temperature.unit,
        label: gaugeRanges.temperature.label,
      },
    ],
    [displayReadings]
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

  // Poll for latest readings from database (every 30 seconds)
  useEffect(() => {
    if (!id) return;

    let active = true;
    const loadLatestReadings = async () => {
      if (!supabase) return;

      const latest = await fetchLatestReading(id);
      if (!active) return;

      if (latest) {
        setDisplayReadings(prev => ({
          ph: latest.ph !== null ? latest.ph : prev.ph,
          temperature: latest.temperature !== null ? latest.temperature : prev.temperature,
          salinity: latest.salinity !== null ? latest.salinity : prev.salinity,
        }));
      }
    };

    loadLatestReadings();
    const timer = window.setInterval(loadLatestReadings, 30000); // Poll every 30 seconds
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    const loadHistory = async () => {
      // Use displayReadings for fallback (latest values from database or device)
      const nextHistory = {
        ph: generateHistory(displayReadings.ph, points, 0.1),
        temperature: generateHistory(displayReadings.temperature, points, 0.6),
        salinity: generateHistory(displayReadings.salinity, points, 0.4),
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
  }, [id, points, displayReadings.ph, displayReadings.temperature, displayReadings.salinity]);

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
            {gaugeItems.map((item) => {
              const isSensorDown = item.value === -1;
              const isUnknown = item.value === null || item.value === undefined || Number.isNaN(item.value);
              const condition = getCondition(item.key, item.value);
              const displayValue = isSensorDown || isUnknown ? gaugeRanges[item.key].min : item.value;

              return (
                <div key={item.key} className={`gauge-block ${isSensorDown ? 'sensor-down' : ''} ${isUnknown ? 'sensor-unknown' : ''}`}>
                  <ArcGauge
                    value={displayValue}
                    min={gaugeRanges[item.key].min}
                    max={gaugeRanges[item.key].max}
                    gradientId={item.gradientId}
                    stops={item.stops}
                  />
                  <div className="gauge-header">
                    <strong>{item.label}</strong>
                    <span className={`sensor-status ${isSensorDown ? 'down' : 'up'} ${isUnknown ? 'unknown' : ''}`}>
                      {isSensorDown ? '⚫' : (isUnknown ? '?' : '●')}
                    </span>
                  </div>
                  <div className="gauge-value">
                    {formatValue(item.value)} {item.unit}
                  </div>
                  <div className="condition-label" style={{ color: condition.color }}>
                    {condition.label}
                    {isSensorDown && <span className="sensor-down-text"> (sensor not responding)</span>}
                  </div>
                </div>
              );
            })}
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
