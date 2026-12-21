import type { NearbyPlace, PlaceTags, Position } from '@/domain/places';

import type { PlacesClient } from './types';

/** The kinds of fictional place a reviewer can pretend to be at. */
export const DEMO_PLACES = {
  // Fictional addresses, in OpenStreetMap's address labels. The physiotherapist has none, as
  // many small clinics in OpenStreetMap don't.
  pharmacy: {
    name: 'Maple Street Pharmacy',
    tags: {
      amenity: 'pharmacy',
      'addr:housenumber': '120',
      'addr:street': 'Maple Street',
      'addr:city': 'Northgate',
    },
  },
  physio: { name: 'Riverside Physiotherapy', tags: { healthcare: 'physiotherapist' } },
  clinic: {
    name: 'Lakeside Walk-In Clinic',
    tags: {
      amenity: 'clinic',
      healthcare: 'clinic',
      'addr:housenumber': '45',
      'addr:street': 'Lakeshore Road',
      'addr:city': 'Northgate',
    },
  },
  hospital: {
    name: 'Northgate Community Hospital',
    tags: {
      amenity: 'hospital',
      'addr:housenumber': '900',
      'addr:street': 'Hospital Drive',
      'addr:city': 'Northgate',
    },
  },
} as const satisfies Record<string, { name: string; tags: PlaceTags }>;

export type DemoPlaceKind = keyof typeof DEMO_PLACES;

/**
 * A made-up position for the demo, with a 10 m accuracy. A desktop browser usually guesses its
 * position from the internet connection, often a kilometre or more out, which the location
 * check rightly ignores; so while pretending, the app uses this instead of the real position.
 */
export const DEMO_POSITION: Position = { lat: 45, lng: -80, accuracyMetres: 10 };

/** Controls for reviewers, offered by the mock only. The real places client has none. */
export type PlacesDemoControls = {
  /** Pretend to be at a fictional place of this kind, or stop pretending (null). */
  setPretend: (kind: DemoPlaceKind | null) => void;
};

export type MockPlacesClient = PlacesClient & { demo: PlacesDemoControls };

/** The demo controls, when the app runs on the mock; undefined on the real server. */
export function placesDemoControls(client: PlacesClient): PlacesDemoControls | undefined {
  return 'demo' in client ? (client as MockPlacesClient).demo : undefined;
}

/**
 * Stand-in for the places server. It finds nothing, unless a reviewer pretends to be at a
 * fictional place (Account tab, "Demo for reviewers"): then it returns that place, 20 m from
 * wherever it is asked about. It never returns real businesses and never contacts
 * OpenStreetMap.
 */
export function createMockPlacesClient(): MockPlacesClient {
  let pretend: DemoPlaceKind | null = null;
  return {
    async findNearby(position: Position): Promise<NearbyPlace[]> {
      if (!pretend) return [];
      const { name, tags } = DEMO_PLACES[pretend];
      // About 20 m north: 1 degree of latitude is about 111 km.
      return [{ name, tags: { ...tags }, lat: position.lat + 20 / 111_195, lng: position.lng }];
    },
    demo: {
      setPretend(kind) {
        pretend = kind;
      },
    },
  };
}
