// PORTED FROM buzlee-app/src/entities/flyer/lib/flyer-stops.ts — keep in sync; see docs/admin-sync.md
/**
 * Stops of a flyer (multi-address flyers, slice 2).
 *
 * A stop is one address of a flyer. An event with its own `location` sits at
 * that address; an event without one sits at the flyer's. Events at the same
 * coordinates share a stop. The key rule matches `flyer_stop_key` in
 * buzlee-app supabase/migrations/20261130000000_flyer_event_addresses.sql: lat and lng
 * rounded to 6 decimals.
 */
import type { FlyerEvent, FlyerWithDetails } from "../model/types";
import { getEventOccurrenceWindow } from "./flyer-helper";

/**
 * Most addresses one flyer can have, counting its own when any event uses it.
 * `upsert_flyer_with_events` enforces the same number (error 22023).
 */
export const MAX_FLYER_STOPS = 15;

export type StopCoordinate = { lat: number; lng: number };

export type FlyerStop = {
  /** `lat,lng` at 6 decimals. Unique within one flyer. */
  key: string;
  coordinate: StopCoordinate;
  locationName: string | null;
  locationAddress: string | null;
  townId: string | null;
  /** The flyer's own address (events with no address of their own). */
  isMain: boolean;
  /** Events at this stop, in lineup order. */
  events: FlyerEvent[];
  /** The soonest event here that has not ended. Null when every one has. */
  nextEvent: FlyerEvent | null;
  nextStart: Date | null;
};

/** What the stop helpers read from a flyer: list rows, sheet data and admin summaries all fit. */
export type FlyerStopSource = Pick<
  FlyerWithDetails,
  "location" | "location_name" | "location_address" | "town_id"
> & {
  events?: FlyerEvent[] | null;
  town?: { id: string } | null;
};

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

/** `{ lat, lng }` from a stored location (numbers or numeric strings). Null when unusable. */
export function parseStopCoordinate(location: unknown): StopCoordinate | null {
  if (!location || typeof location !== "object") return null;
  const o = location as Record<string, unknown>;
  const lat = toNumber(o.lat);
  const lng = toNumber(o.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

export function stopKeyFromCoordinate(coordinate: StopCoordinate): string {
  return `${coordinate.lat.toFixed(6)},${coordinate.lng.toFixed(6)}`;
}

/** Stop key of a stored location, or null when it has no usable coordinates. */
export function flyerStopKey(location: unknown): string | null {
  const coordinate = parseStopCoordinate(location);
  return coordinate ? stopKeyFromCoordinate(coordinate) : null;
}

function mainStop(
  flyer: FlyerStopSource,
  coordinate: StopCoordinate,
): FlyerStop {
  return {
    key: stopKeyFromCoordinate(coordinate),
    coordinate,
    locationName: flyer.location_name ?? null,
    locationAddress: flyer.location_address || null,
    townId: flyer.town?.id || flyer.town_id || null,
    isMain: true,
    events: [],
    nextEvent: null,
    nextStart: null,
  };
}

/**
 * Every stop the flyer's events use. Stops with an event still ahead come
 * first, soonest first; stops whose events have all ended follow.
 *
 * A flyer fetched without events (legacy rows) has one stop: its own address.
 * Empty when neither the flyer nor any event has usable coordinates.
 */
export function getFlyerStops(
  flyer: FlyerStopSource,
  now: Date = new Date(),
): FlyerStop[] {
  const mainCoordinate = parseStopCoordinate(flyer.location);
  const events = flyer.events ?? [];

  if (events.length === 0) {
    return mainCoordinate ? [mainStop(flyer, mainCoordinate)] : [];
  }

  const byKey = new Map<string, FlyerStop>();
  for (const event of events) {
    const ownCoordinate = parseStopCoordinate(event.location);
    const coordinate = ownCoordinate ?? mainCoordinate;
    if (!coordinate) continue;
    const key = stopKeyFromCoordinate(coordinate);
    let stop = byKey.get(key);
    if (!stop) {
      // An event address on the flyer's own coordinates is the main stop too.
      const isMain =
        !!mainCoordinate && key === stopKeyFromCoordinate(mainCoordinate);
      stop = isMain
        ? mainStop(flyer, coordinate)
        : {
            key,
            coordinate,
            locationName: event.location_name ?? null,
            locationAddress: event.location_address || null,
            townId: event.town_id ?? null,
            isMain: false,
            events: [],
            nextEvent: null,
            nextStart: null,
          };
      byKey.set(key, stop);
    }
    stop.events.push(event);

    const window = getEventOccurrenceWindow(event, now);
    if (
      window.end >= now &&
      (!stop.nextStart || window.start < stop.nextStart)
    ) {
      stop.nextEvent = event;
      stop.nextStart = window.start;
    }
  }

  const stops = [...byKey.values()];
  const upcoming = stops
    .filter((stop) => stop.nextStart)
    // Web fix: `?? 0` instead of the app's non-null assertions (biome).
    .sort(
      (a, b) => (a.nextStart?.getTime() ?? 0) - (b.nextStart?.getTime() ?? 0),
    );
  const ended = stops.filter((stop) => !stop.nextStart);
  return [...upcoming, ...ended];
}

/**
 * The stops that get a pin: every stop with an event still ahead, soonest
 * first. When nothing is ahead (owner and admin maps also show finished
 * flyers) the flyer keeps one pin at its own address.
 *
 * Pass `stops` when {@link getFlyerStops} was already computed for this flyer.
 */
export function getFlyerMapStops(
  flyer: FlyerStopSource,
  now: Date = new Date(),
  stops: FlyerStop[] = getFlyerStops(flyer, now),
): FlyerStop[] {
  const upcoming = stops.filter((stop) => stop.nextEvent);
  if (upcoming.length > 0) return upcoming;
  const main = stops.find((stop) => stop.isMain);
  if (main) return [main];
  const mainCoordinate = parseStopCoordinate(flyer.location);
  if (mainCoordinate) return [mainStop(flyer, mainCoordinate)];
  return stops.slice(0, 1);
}

/** The stop an event sits at, or null when the event is not in `stops`. */
export function findStopForEvent(
  stops: FlyerStop[],
  eventId: string | null | undefined,
): FlyerStop | null {
  if (!eventId) return null;
  return (
    stops.find((stop) => stop.events.some((event) => event.id === eventId)) ??
    null
  );
}

/**
 * Towns the flyer still has a pin in. Unlike `flyers.town_ids` this is
 * time-aware: a town drops out once its stop's last date has passed.
 */
export function getFlyerUpcomingTownIds(
  flyer: FlyerStopSource,
  now: Date = new Date(),
): string[] {
  const ids = new Set<string>();
  for (const stop of getFlyerMapStops(flyer, now)) {
    if (stop.townId) ids.add(stop.townId);
  }
  if (ids.size === 0) {
    const mainTownId = flyer.town?.id || flyer.town_id;
    if (mainTownId) ids.add(mainTownId);
  }
  return [...ids];
}

/** "Kingsland Point Park", else the address. Null when the stop has neither. */
export function formatStopPlace(
  stop: Pick<FlyerStop, "locationName" | "locationAddress">,
): string | null {
  return stop.locationName || stop.locationAddress || null;
}

/** " and 2 more places" for a header that shows one stop of several. Empty for one stop. */
export function formatMorePlaces(stopCount: number): string {
  const more = stopCount - 1;
  if (more <= 0) return "";
  return more === 1 ? " and 1 more place" : ` and ${more} more places`;
}
