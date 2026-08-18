import { useEffect, useMemo, useState } from 'react';
import { Landing } from './components/Landing';
import { WelcomeBoard } from './components/WelcomeBoard';
import { Dashboard } from './components/Dashboard';
import { buildDevice } from './utils/device';
import {
  supabase,
  fetchSupabaseAccount,
  saveSupabaseAccount,
  fetchSupabaseProfile,
  saveSupabaseProfile,
  fetchDevicesForUser,
  createDeviceForUser,
} from './lib/supabaseClient';

const STORAGE_KEY = 'seaWaveUser';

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
        // If user is logged in and has an active device, go to dashboard; otherwise go to welcome
        setMode(parsed.user && parsed.activeDeviceId ? 'dashboard' : 'welcome');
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

  // Load devices from Supabase when user is already logged in
  useEffect(() => {
    if (!user?.username) return;

    const loadUserDevices = async () => {
      if (supabase) {
        const devicesData = await fetchDevicesForUser(user.username);
        if (devicesData && devicesData.length) {
          const seedDevice = buildDevice('DEMO0001'); // For default location seeding
          const deviceList = devicesData.map(d => {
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
          setDevices(deviceList);
          // Update mode to dashboard if there's an active device
          if (deviceList.length > 0 && mode === 'welcome') {
            setMode('dashboard');
          }
        }
      }
    };

    loadUserDevices();
  }, [user?.username]);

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
