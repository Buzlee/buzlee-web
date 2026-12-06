import { flyerStopKey } from "@/entities/flyer/lib";
import type { FlyerEvent } from "@/entities/flyer/model/types";

type WhereEvent = Pick<
  FlyerEvent,
  "id" | "location" | "location_address" | "location_name"
>;

type WhereSource = {
  location_address: string | null;
  location_name?: string | null;
  events?: WhereEvent[] | null;
};

/** An event's own place, or null when it is held at the flyer's address. */
function ownPlace(
  event: WhereEvent,
  flyer: WhereSource,
): { key: string; label: string; short: string } | null {
  const key = flyerStopKey(event.location);
  if (!key || !event.location_address) return null;
  // An event address equal to the flyer's is the same stop.
  if (event.location_address === flyer.location_address) return null;
  return {
    key,
    label: [event.location_name, event.location_address]
      .filter(Boolean)
      .join(", "),
    short: event.location_name || event.location_address,
  };
}

/**
 * "Where" lines of a flyer: its own address (`mainLine`) when an event is held
 * there, then one line per event address. Events at the same coordinates share
 * a line. Same rule as the mobile `flyer-review/[id]` screen.
 */
export function getFlyerWhereLines(
  flyer: WhereSource,
  mainLine: string,
): string[] {
  const events = flyer.events ?? [];
  const lines = new Map<string, string>();
  let mainInUse = events.length === 0;
  for (const event of events) {
    const place = ownPlace(event, flyer);
    if (!place) mainInUse = true;
    else if (!lines.has(place.key)) lines.set(place.key, place.label);
  }
  const all = [...(mainInUse && mainLine ? [mainLine] : []), ...lines.values()];
  if (all.length > 0) return all;
  return mainLine ? [mainLine] : [];
}

/**
 * The place of each event, for lineup rows. Undefined when every event is at
 * the flyer's address: a one-address flyer names its place once, not per row.
 */
export function getEventPlaces(
  flyer: WhereSource,
): Record<string, string> | undefined {
  const events = flyer.events ?? [];
  const own = events.map((event) => ownPlace(event, flyer));
  if (!own.some(Boolean)) return undefined;
  const mainPlace = flyer.location_name || flyer.location_address || "";
  const places: Record<string, string> = {};
  events.forEach((event, index) => {
    const place = own[index]?.short ?? mainPlace;
    if (place) places[event.id] = place;
  });
  return places;
}
