// Supabase client and all data-access helpers (accounts, profiles, devices,
// readings, images). Every function is a no-op returning null/empty when
// Supabase env vars aren't configured, so the app still runs on local data.

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY;
export const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export async function fetchSupabaseAccount(username) {
  if (!supabase) return null;
  const { data, error } = await supabase.from('accounts').select('password').eq('username', username).single();
  return error ? null : data;
}

export async function saveSupabaseAccount(username, password) {
  if (!supabase) return;
  await supabase.from('accounts').upsert({ username, password }, { onConflict: 'username' });
}

export async function fetchSupabaseProfile(username) {
  if (!supabase) return null;
  const { data, error } = await supabase.from('profiles').select('active_device_id').eq('username', username).single();
  if (error || !data) return null;
  return { activeDeviceId: data.active_device_id };
}

export async function saveSupabaseProfile(username, profile) {
  if (!supabase) return;
  // map activeDeviceId to active_device_id column
  const payload = { username, active_device_id: profile.activeDeviceId || profile.active_device_id || null };
  await supabase.from('profiles').upsert(payload, { onConflict: 'username' });
}

export async function fetchMetricHistory(deviceId, metric, limit) {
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

// Fetch the latest reading for a device (all metrics at once)
export async function fetchLatestReading(deviceId) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('readings')
    .select('ph, temperature, salinity, timestamp')
    .eq('device_id', deviceId)
    .order('timestamp', { ascending: false })
    .limit(1)
    .single();
  if (error || !data) return null;
  return {
    ph: data.ph !== null ? Number(data.ph) : null,
    temperature: data.temperature !== null ? Number(data.temperature) : null,
    salinity: data.salinity !== null ? Number(data.salinity) : null,
    timestamp: data.timestamp,
  };
}

export async function fetchLatestLocationForDevice(deviceId) {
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
export async function fetchDevicesForUser(username) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('devices')
    .select('*')
    .eq('owner_username', username);
  if (error || !data) return null;
  return data;
}

// Create/register a device row in the devices table
export async function createDeviceForUser(deviceId, username) {
  if (!supabase) return null;
  const payload = { id: deviceId, owner_username: username, name: `Guardian-${deviceId.slice(-4)}` };
  const { data, error } = await supabase.from('devices').upsert(payload, { onConflict: 'id' });
  if (error) throw error;
  return data;
}

// Fetch latest image public URLs for a device (uses Supabase Storage bucket 'device-images')
export async function fetchLatestImagesForDevice(deviceId, limit = 4) {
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
