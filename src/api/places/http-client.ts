import { nearbyPlaceSchema, type NearbyPlace, type Position } from '@/domain/places';

import { PlacesError, type PlacesClient } from './types';

/**
 * Skeleton for the real places client. The path is a PLACEHOLDER until the server exists.
 * Asks `POST {baseUrl}/nearby` with `{ lat, lng, accuracyMetres }` and expects a list of
 * `{ name, lat, lng, tags }`. A place that doesn't match is skipped, so one odd entry from
 * OpenStreetMap doesn't hide the others.
 */
export function createHttpPlacesClient(
  baseUrl: string,
  { timeoutMs = 8_000 }: { timeoutMs?: number } = {},
): PlacesClient {
  const root = baseUrl.replace(/\/+$/, '');
  return {
    async findNearby({ lat, lng, accuracyMetres }: Position): Promise<NearbyPlace[]> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let reply: unknown;
      try {
        const res = await fetch(`${root}/nearby`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat, lng, accuracyMetres }),
          signal: controller.signal,
        });
        if (!res.ok) throw new PlacesError(`Places request failed: ${res.status}`);
        reply = await res.json();
      } catch (e) {
        if (e instanceof PlacesError) throw e;
        throw new PlacesError("Couldn't look up nearby places", [String(e)]);
      } finally {
        clearTimeout(timer);
      }
      if (!Array.isArray(reply)) {
        throw new PlacesError("Couldn't look up nearby places", ['reply is not a list']);
      }
      return reply.flatMap((place) => {
        const r = nearbyPlaceSchema.safeParse(place);
        return r.success ? [r.data] : [];
      });
    },
  };
}
