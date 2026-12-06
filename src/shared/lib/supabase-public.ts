/**
 * Read-only Supabase access for the public share pages, using the anon key.
 * Server-side only (no NEXT_PUBLIC exposure).
 *
 * Reads go through two SECURITY DEFINER functions (buzlee-app migration
 * `20261109000100_guest_discovery.sql`, guest mode WP2):
 *   - `get_public_flyer(p_id)`    one live, unexpired, public flyer, or null
 *   - `get_public_business(p_id)` one approved business, or null
 * They return only what these pages render and never the business owner's
 * id or a hidden email. There is no table read to fall back to: guest mode
 * WP5 (`20261110000000`) dropped the anon table policies
 * (`flyers_select_live_anon`, `businesses_select_approved_anon`) on every
 * database, production on 2026-12-05, so a direct read returns no rows.
 */
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One event of a flyer. An event with its own address carries all three
 * location fields; all null means it is held at the flyer's address.
 */
export type PublicFlyerEvent = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  recurrence_rule: string | null;
  recurrence_until: string | null;
  location_name: string | null;
  location_address: string | null;
  /** `{ lat, lng, ... }`, same shape as the flyer's. */
  location: unknown;
};

export type PublicFlyer = {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  event_end_date: string | null;
  location_name: string | null;
  location_address: string;
  /** `{ lat, lng, ... }` of the main address. */
  location: unknown;
  /** In lineup order. Empty on a database without the event-address migration. */
  events: PublicFlyerEvent[];
  cover_photo_url: string | null;
  media_url: string;
  media_type: string;
  businesses: { name: string; logo_url: string | null } | null;
};

export type PublicBusiness = {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  website: string | null;
  logo_url: string | null;
  cover_photo_url: string | null;
};

/** Tolerate values pasted with surrounding quotes or whitespace (e.g. copied from a quoted .env). */
function cleanEnv(value: string | undefined): string {
  return (value ?? "").trim().replace(/^["']+|["']+$/g, "");
}

function getSupabaseConfig(): { url: string; anonKey: string } | null {
  const url =
    cleanEnv(process.env.BUZLEE_SUPABASE_URL) ||
    cleanEnv(process.env.SUPABASE_URL) ||
    cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey =
    cleanEnv(process.env.BUZLEE_SUPABASE_ANON_KEY) ||
    cleanEnv(process.env.SUPABASE_ANON_KEY) ||
    cleanEnv(process.env.SUPABASE_KEY) ||
    cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!url || !anonKey) return null;
  try {
    new URL(url);
  } catch {
    return null;
  }
  return { url: url.replace(/\/$/, ""), anonKey };
}

/**
 * The function's JSON, or null on any failure. GET so Next memoizes the call
 * across `generateMetadata` and the page in one render, and caches it for
 * five minutes. `get_public_*` are STABLE, so PostgREST accepts GET for them.
 */
async function restGet(pathAndQuery: string): Promise<unknown> {
  const config = getSupabaseConfig();
  if (!config) return null;
  try {
    const res = await fetch(`${config.url}/rest/v1/${pathAndQuery}`, {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
      },
      next: { revalidate: 300 },
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function toPublicFlyerEvent(row: unknown): PublicFlyerEvent | null {
  if (!isRecord(row) || typeof row.id !== "string") return null;
  if (typeof row.starts_at !== "string") return null;
  return {
    id: row.id,
    title: stringOrNull(row.title) ?? "",
    starts_at: row.starts_at,
    ends_at: stringOrNull(row.ends_at),
    recurrence_rule: stringOrNull(row.recurrence_rule),
    recurrence_until: stringOrNull(row.recurrence_until),
    location_name: stringOrNull(row.location_name),
    location_address: stringOrNull(row.location_address),
    location: isRecord(row.location) ? row.location : null,
  };
}

/** `get_public_flyer` JSON to the shape the flyer page renders. */
function toPublicFlyer(row: unknown): PublicFlyer | null {
  if (!isRecord(row) || typeof row.id !== "string") return null;
  if (typeof row.title !== "string" || typeof row.event_date !== "string") {
    return null;
  }
  const business = isRecord(row.business) ? row.business : null;
  return {
    id: row.id,
    title: row.title,
    description: stringOrNull(row.description),
    event_date: row.event_date,
    event_end_date: stringOrNull(row.event_end_date),
    location_name: stringOrNull(row.location_name),
    location_address: stringOrNull(row.location_address) ?? "",
    location: isRecord(row.location) ? row.location : null,
    events: Array.isArray(row.events)
      ? row.events.flatMap((event) => toPublicFlyerEvent(event) ?? [])
      : [],
    cover_photo_url: stringOrNull(row.cover_photo_url),
    media_url: stringOrNull(row.media_url) ?? "",
    media_type: stringOrNull(row.media_type) ?? "",
    businesses:
      business && typeof business.name === "string"
        ? { name: business.name, logo_url: stringOrNull(business.logo_url) }
        : null,
  };
}

/** `get_public_business` JSON to the shape the business page renders. */
function toPublicBusiness(row: unknown): PublicBusiness | null {
  if (!isRecord(row) || typeof row.id !== "string") return null;
  if (typeof row.name !== "string") return null;
  return {
    id: row.id,
    name: row.name,
    description: stringOrNull(row.description),
    address: stringOrNull(row.address),
    website: stringOrNull(row.website),
    logo_url: stringOrNull(row.logo_url),
    cover_photo_url: stringOrNull(row.cover_photo_url),
  };
}

/** Live, unexpired, public flyer or null (missing, ended, members-only, or Supabase env unset). */
export async function fetchPublicFlyer(
  id: string,
): Promise<PublicFlyer | null> {
  if (!UUID_RE.test(id)) return null;
  return toPublicFlyer(await restGet(`rpc/get_public_flyer?p_id=${id}`));
}

/** Approved business or null. */
export async function fetchPublicBusiness(
  id: string,
): Promise<PublicBusiness | null> {
  if (!UUID_RE.test(id)) return null;
  return toPublicBusiness(await restGet(`rpc/get_public_business?p_id=${id}`));
}

/** Cover image for previews/OG; media_url only when it is an image (may be video). */
export function publicFlyerImageUrl(flyer: PublicFlyer): string | null {
  if (flyer.cover_photo_url) return flyer.cover_photo_url;
  return flyer.media_type === "image" ? flyer.media_url : null;
}

/**
 * Format the date part of a naive event timestamp (`YYYY-MM-DD...`) without
 * timezone shifting — mirrors buzlee-app's local-naive handling.
 */
export function formatEventDate(eventDate: string): string | null {
  const m = eventDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
