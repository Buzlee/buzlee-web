# Next steps: `app.buzlee.com` (buzlee-web)

Follow this order. The architecture plan that lived in `buzlee-app` (`docs/implementation-plans/app-buzlee-com-auth-and-deeplinks.md`) was deleted there in `af6cf1b`; read it through git if needed.

## 1. DNS (e.g. GoDaddy)

- In **Vercel** → project **buzlee-web** → **Domains**, add `app.buzlee.com` and copy the required DNS target.
- In your DNS host, create a record for host **`app`** (FQDN `app.buzlee.com`), usually **CNAME** to what Vercel shows (often `cname.vercel-dns.com` or a project-specific hostname).
- Wait until Vercel shows the domain **Valid** and HTTPS is issued.

## 2. Vercel (buzlee-web)

- Connect the repo if needed; set **Production branch** (e.g. `main`).
- Attach **`app.buzlee.com`** as the production domain (step 1).
- Set environment variables (see `.env.example` in this repo):

  | Variable | Notes |
  |----------|--------|
  | `NEXT_PUBLIC_APP_ORIGIN` | `https://app.buzlee.com` (no trailing slash) |
  | `NEXT_PUBLIC_AUTH_CALLBACK_URL` | Optional; full URL if you want it explicit. Must match Supabase allowlist and Expo `AUTH_CALLBACK_URL`. |
  | `NEXT_PUBLIC_APP_SCHEME` | Production app: `buzlee`. Preview web testing: e.g. `buzlee.preview` to match EAS preview builds. |
  | `BUZLEE_APPLE_APP_IDS` | Comma-separated `TEAMID.bundleId` (e.g. production `com.buzlee`). Powers `/.well-known/apple-app-site-association`. |
  | `BUZLEE_ANDROID_PACKAGE_NAME` | Default `com.buzlee` if unset. |
  | `BUZLEE_ANDROID_SHA256` | Comma-separated SHA-256 cert fingerprints for App Links. |
  | `NEXT_PUBLIC_POSTHOG_KEY` | PostHog project token (same value as buzlee-app `POSTHOG_API_KEY`). Set for Production, Preview and Development. Unset = analytics off. See § 7. |
  | `NEXT_PUBLIC_APP_ENV` | `production` / `preview` / `development`, matching the Vercel environment. Sent as `app_env` on every PostHog event. |

- Redeploy after changing env.

## 3. Supabase

- **Authentication → URL configuration:** add `https://app.buzlee.com/auth/callback` and every **preview** URL you use for real email tests (exact URLs).
- Review **`site_url`** vs product (marketing vs app origin).
- **Edge secrets** for transactional `open-app`: keep **`APP_URL`** as native scheme per branch (`buzlee.preview://`, `buzlee://`, etc.) — not the web auth callback.

## 4. Verify hosted routes

After deploy:

- `https://app.buzlee.com/auth/callback` — loads; query string preserved when you append `?code=…` or Supabase params.
- `https://app.buzlee.com/open?path=…` — loads (transactional landing).
- `https://app.buzlee.com/.well-known/apple-app-site-association` — JSON, `Content-Type: application/json`, no redirect.
- `https://app.buzlee.com/.well-known/assetlinks.json` — JSON array; fingerprints must match your **release** signing cert on Play.

## 5. Mobile (buzlee-app)

- Production EAS: **`AUTH_CALLBACK_URL=https://app.buzlee.com/auth/callback`** (and matching Supabase allowlist).
- Cold-start test: sign up / reset password → open email link on **iOS and Android** → app should open via Universal Links / App Links and complete the same flow as `buzlee://…`.

## 6. Optional later

- Point transactional emails to `https://app.buzlee.com/open?…` when you want desktop users on that path.
- Remove legacy `buzlee.app` associated domains / intent filters in the app after traffic has moved.

## 7. Analytics (PostHog) on share pages

`src/shared/lib/posthog-provider.tsx` (mounted in `src/app/layout.tsx`) initialises `posthog-js` on the client when `NEXT_PUBLIC_POSTHOG_KEY` is set, with autocapture and session recording off, and registers `surface = web` and `app_env = NEXT_PUBLIC_APP_ENV` on every event. Both variables are `NEXT_PUBLIC_*`, so they are inlined at build time: redeploy after changing them.

- `$pageview` fires on every page. On `/flyer/[id]` (and `/flyer/[id]/checkin`) and `/business/[id]`, `<ShareContext>` registers `flyer_id` / `flyer_event_id` (from `?event=`) / `business_id` first so the pageview carries them.
- `open in app tapped` fires from the "Open in app", "App Store" and "Google Play" buttons with `target` = `app` / `app_store` / `play_store` plus the same ids.
- Store links carry attribution: App Store `?ct=share_flyer|share_business`, Play `&referrer=utm_source%3Dshare%26utm_content%3D<id>`.
- Event names: `buzlee-app/src/shared/lib/analytics/events/`. The tracking plan (`buzlee-app/docs/POSTHOG_TRACKING_PLAN.md`) was deleted in buzlee-app `af6cf1b`.

## 8. Share page data (guest mode WP2)

- `/flyer/[id]`, `/flyer/[id]/checkin` and `/business/[id]` read through the buzlee-app functions `get_public_flyer(p_id)` and `get_public_business(p_id)` (`src/shared/lib/supabase-public.ts`), never the tables. Since guest mode WP5 (migration `20261110000000`: dev and preview 2026-11-10, production 2026-12-05) the anon key reads no rows from `flyers`, `businesses`, `flyer_events` or `flyer_tags`.
- There is no table-read fallback. It existed so the pages could ship before a database had the functions, and was removed after WP5 reached production (2026-12-05). A failed function call renders the page's not-found state.
- A flyer with more than one address lists each place with its next date (`src/entities/flyer/lib/public-flyer-stops.ts`, since 2026-12-06).
- Share page data is cached for 300 s (`revalidate` in `supabase-public.ts`), so an edit can take up to 5 minutes to show.
- Deploys: push a commit to `preview` on its own before fast-forwarding `dev` to it. When both branches receive the same SHA at once, Vercel builds it once and the `preview.app.buzlee.com` alias stays on the previous build (2026-11-10).
