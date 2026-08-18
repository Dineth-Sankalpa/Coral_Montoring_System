// Synthetic device/history generation used as a fallback when live Supabase
// data isn't available yet (e.g. before the first reading arrives).

const DEFAULT_LOCATION = {
  lat: 6.135090826543416,
  lng: 80.09930888452736,
};

export const buildDevice = (id) => {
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

export function generateHistory(center, points = 24, variance = 0.5) {
  // If center is -1 (sensor not responding), generate neutral history or zeros
  if (center === -1) {
    const neutral = 0.5; // Use a neutral value for display
    const arr = [];
    for (let i = 0; i < points; i++) {
      const jitter = (Math.sin(i * 0.6) * 0.5 + Math.random() * 0.5 - 0.25) * variance;
      arr.push(Number((neutral + jitter).toFixed(2)));
    }
    return arr;
  }
  const arr = [];
  for (let i = 0; i < points; i++) {
    const jitter = (Math.sin(i * 0.6) * 0.5 + Math.random() * 0.5 - 0.25) * variance;
    arr.push(Number((center + jitter).toFixed(2)));
  }
  return arr;
}
