import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.VITE_SUPABASE_KEY;
const storageBucket = process.env.SUPABASE_STORAGE_BUCKET || 'device-images';

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.');
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, bucket: storageBucket });
});

app.post('/api/ingest', upload.fields([
  { name: 'photo1', maxCount: 1 },
  { name: 'photo2', maxCount: 1 },
  { name: 'photo3', maxCount: 1 },
  { name: 'photo4', maxCount: 1 },
]), async (req, res) => {
  try {
    const body = req.body || {};
    const deviceId = (body.deviceId || body.device_id || '').toString().trim().toUpperCase();
    const ownerUsername = (body.username || body.owner_username || 'demo').toString().trim();
    const timestamp = body.timestamp ? new Date(body.timestamp) : new Date();
    const values = {
      ph: Number(body.ph),
      temperature: Number(body.temperature),
      salinity: Number(body.salinity),
      lat: Number(body.lat),
      lng: Number(body.lng),
      buoy_temp: Number(body.buoyTemp ?? body.buoy_temp),
      battery: Number(body.battery),
    };

    if (!deviceId) {
      return res.status(400).json({ error: 'deviceId is required.' });
    }

    await supabase.from('devices').upsert(
      {
        id: deviceId,
        owner_username: ownerUsername,
        name: `Guardian-${deviceId.slice(-4)}`,
        last_lat: values.lat,
        last_lng: values.lng,
        last_seen: timestamp.toISOString(),
        last_buoy_temp: values.buoy_temp,
        last_battery: values.battery,
      },
      { onConflict: 'id' }
    );

    const { data: readingData, error: readingError } = await supabase
      .from('readings')
      .insert({
        device_id: deviceId,
        timestamp: timestamp.toISOString(),
        ph: values.ph,
        temperature: values.temperature,
        salinity: values.salinity,
        lat: values.lat,
        lng: values.lng,
        buoy_temp: values.buoy_temp,
        battery: values.battery,
      })
      .select('id')
      .single();

    if (readingError || !readingData) {
      throw readingError || new Error('Unable to insert a reading row.');
    }

    const readingId = readingData.id;
    const uploaded = [];
    const photoFields = ['photo1', 'photo2', 'photo3', 'photo4'];

    for (const [index, fieldName] of photoFields.entries()) {
      const file = req.files?.[fieldName]?.[0];
      if (!file) continue;

      const path = `${deviceId}/${timestamp.toISOString().replace(/[:.]/g, '-')}-${index + 1}.jpg`;
      const { error: storageError } = await supabase.storage
        .from(storageBucket)
        .upload(path, file.buffer, {
          contentType: file.mimetype || 'image/jpeg',
          upsert: true,
        });

      if (storageError) {
        continue;
      }

      const { error: imageError } = await supabase.from('images').insert({
        device_id: deviceId,
        reading_id: readingId,
        slot: index + 1,
        storage_path: path,
        created_at: timestamp.toISOString(),
      });

      if (!imageError) {
        uploaded.push({ slot: index + 1, path });
      }
    }

    return res.status(201).json({
      ok: true,
      deviceId,
      readingId,
      uploadedCount: uploaded.length,
      uploaded,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: error.message || 'Failed to ingest sensor payload.' });
  }
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.log(`SEAWAVE ingestion API listening on http://localhost:${port}`);
});
