# Dropi

**Find every box, even in the dark.**

Night-friendly PWA for newspaper delivery drivers. Record postal-box GPS once, drive the route with proximity alerts, work offline, share routes with another driver.

**Stack:** React + Vite + TypeScript · Tailwind CSS · Leaflet + OpenStreetMap tiles (dark via CSS filter) · Supabase (Auth + Postgres + RLS) · Dexie (IndexedDB) · vite-plugin-pwa

> **No map API key.** CARTO/Google/Mapbox are not used. `.env` only needs Supabase URL + publishable/anon key.

## 1. Create a Supabase project

1. Go to [https://supabase.com](https://supabase.com) and create a free project.
2. **Required:** Open **SQL Editor** → New query → paste and run **everything** in [`supabase/schema.sql`](supabase/schema.sql).  
   Until this runs, routes/stops only live on the phone (IndexedDB) and **will disappear** after clearing site data or logging in on another device. The app needs tables `profiles`, `routes`, `stops`, and `route_shares`.
3. Auth settings (optional): **Authentication → Providers → Email** — for local testing you can disable “Confirm email”.
4. Copy **Project URL** and **anon / publishable** key from **Project Settings → API**.

## 2. Environment variables

```bash
cp .env.example .env
```

Edit `.env`:

```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

Never commit `.env`. Only the anon key is used in the browser (RLS protects data).

## 3. Run locally

```bash
npm install
npm run dev
```

Open the printed URL (usually `http://localhost:5173`).

### Test on an Android phone

1. Put phone and computer on the same Wi‑Fi.
2. Find your computer’s LAN IP (`ipconfig` / `ifconfig` / macOS System Settings).
3. Start Vite bound to the network:

```bash
npm run dev -- --host
```

4. On Chrome for Android open `http://YOUR_LAN_IP:5173`.
5. Allow location when prompted.
6. **Install PWA:** Chrome menu → **Add to Home screen** / **Install app** (needs HTTPS in production; on localhost / LAN install may be limited — use a tunnel or deploy for full install testing).

For a quick HTTPS tunnel while developing:

```bash
npx localtunnel --port 5173
# or: npx cloudflared tunnel --url http://localhost:5173
```

## 4. Deploy on Vercel (recommended)

This repo includes [`vercel.json`](vercel.json) so React Router deep links (`/drive/...`, `/share/...`) work on refresh.

1. Push this repo to GitHub (already set as `origin`).
2. Go to [vercel.com/new](https://vercel.com/new) → **Import** `SansikaDev/Dropi`.
3. Framework Preset: **Vite** (auto-detected). Build: `npm run build`, Output: `dist`.
4. Add **Environment Variables** (Production + Preview):

| Name | Value |
|------|--------|
| `VITE_SUPABASE_URL` | `https://YOUR_PROJECT.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | your publishable / anon key |

5. Deploy. Copy the HTTPS URL (e.g. `https://dropi.vercel.app`).
6. In **Supabase → Authentication → URL Configuration**:
   - **Site URL:** your Vercel URL
   - **Redirect URLs:** `https://your-app.vercel.app/**` (and localhost if you still develop locally)
7. On Android Chrome open the Vercel URL → allow location → **Install app**.

### Netlify (optional)

Build `npm run build`, publish `dist`. Same `VITE_SUPABASE_*` env vars. Add a `_redirects` file with `/* /index.html 200` if you use Netlify instead of Vercel.

## 5. Wrap with Capacitor (APK later)

The UI already uses browser APIs behind helpers (`wakeLock`, geolocation, Dexie). To package as Android APK:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init Dropi com.dropi.app --web-dir dist
npm run build
npx cap add android
npx cap sync
npx cap open android
```

Build a release APK/AAB from Android Studio. For production, prefer Capacitor Geolocation / filesystem plugins if you need tighter native GPS behaviour.

## Features checklist

| Area | Behaviour |
|------|-----------|
| Auth | Email/password via Supabase; `profiles.plan` (`trial` / `lifetime`) ready for future billing |
| Record | Live GPS, Tag box, notes, compressed photos, drag pins, reorder/delete |
| Drive | Next stop, distance/bearing, 25 m proximity alert + vibrate/sound, slide-to-confirm, wake lock, resume |
| Offline | Dexie first; sync queue → Supabase when online; map tiles cached by service worker |
| Share | Share code/link + JSON/GPX export/import |
| UI | Dark night theme, amber/red accents, large touch targets |

## Project layout

See `src/` — `pages/`, `hooks/`, `lib/` (supabase, dexie, sync, geo), `components/`.

## License

Private / your project.
