# SEAWAVE

A dark-themed React dashboard for a coral monitoring system. The site includes:

- Landing page with coral importance and supporting statements
- Authentication flow with account creation and login
- Device onboarding / welcome page for registering a buoy device
- Monitoring dashboard with underwater sensor gauges, camera views, and GPS preview

## Run locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start development server:
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```

## Supabase setup

1. In Supabase, create a project and open the SQL editor.
2. Copy and paste the SQL from `supabase.sql` to create the schema and access policies.
3. In Supabase project settings, copy the `Project URL` and the `anon` public API key.
4. Create a `.env` file in the project root with:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_KEY=your-anon-public-key
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   SUPABASE_STORAGE_BUCKET=device-images
   PORT=3001
   ```
5. Restart the development server after adding `.env`.

## Ingestion API

A backend ingestion endpoint is now included in `server/index.js`.

- Start the ingestion API:
  ```bash
  npm run server
  ```
- Health check:
  ```bash
  curl http://localhost:3001/api/health
  ```
- POST sensor + image payload:
  ```bash
  curl -X POST http://localhost:3001/api/ingest \
    -F "deviceId=DEMO0001" \
    -F "username=demo" \
    -F "timestamp=2026-07-31T08:18:29Z" \
    -F "ph=8.2" \
    -F "temperature=28.5" \
    -F "salinity=33.5" \
    -F "lat=17.501" \
    -F "lng=73.501" \
    -F "buoyTemp=26.3" \
    -F "battery=87" \
    -F "photo1=@/path/to/photo1.jpg" \
    -F "photo2=@/path/to/photo2.jpg" \
    -F "photo3=@/path/to/photo3.jpg" \
    -F "photo4=@/path/to/photo4.jpg"
  ```

The endpoint:
- upserts the device row into the `devices` table
- inserts one consolidated sample row into `readings`
- uploads the four image files into your Supabase Storage bucket
- records image references in the `images` table

## Notes

- The app is built to use Supabase for account/profile storage and sensor history. If Supabase is not available, it falls back to localStorage.
- The sample SQL includes a demo account (`demo` / `demo123`) and a starter device.
- The Storage bucket must be public or you must adjust the front-end to generate signed URLs.
- Do not commit `.env` into version control.
