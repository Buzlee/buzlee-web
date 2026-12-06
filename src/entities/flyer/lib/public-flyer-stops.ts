import type { PublicFlyer } from "@/shared/lib/supabase-public";
import type { FlyerEvent } from "../model/types";
import { formatFlyerEventLine } from "./flyer-helper";
import { formatStopPlace, getFlyerStops } from "./flyer-stops";

/** One address of a shared flyer, as the share page lists it. */
export type PublicFlyerStop = {
  key: string;
  /** Venue name, else the address. */
  place: string;
  /** "Sat, Dec 5 · 10 AM–2 PM" of the next event here (the last one when all have ended). */
  when: string;
  /** Other events at this address, not shown. */
  moreEvents: number;
};

/**
 * Every address of a shared flyer with its date, soonest first; addresses
 * whose dates have all passed come last. Same stop rule as the app's pins
 * (`getFlyerStops`). A flyer fetched without events returns none: the page
 * then shows the flyer's own date and address.
 */
export function getPublicFlyerStops(
  flyer: PublicFlyer,
  now: Date = new Date(),
): PublicFlyerStop[] {
  const stops = getFlyerStops(
    {
      location: flyer.location as FlyerEvent["location"],
      location_name: flyer.location_name,
      location_address: flyer.location_address,
      town_id: null,
      // The stop helper reads the schedule and address columns only, which
      // `get_public_flyer` returns for every event.
      events: flyer.events as unknown as FlyerEvent[],
    },
    now,
  );
  return stops.flatMap((stop) => {
    const place = formatStopPlace(stop);
    const event = stop.nextEvent ?? stop.events[stop.events.length - 1];
    if (!place || !event) return [];
    return [
      {
        key: stop.key,
        place,
        when: formatFlyerEventLine(event),
        moreEvents: stop.events.length - 1,
      },
    ];
  });
}
