import { createHttpPlacesClient } from './http-client';
import { createMockPlacesClient } from './mock-client';
import type { PlacesClient } from './types';

export * from './types';
export {
  createMockPlacesClient,
  DEMO_PLACES,
  DEMO_POSITION,
  placesDemoControls,
  type DemoPlaceKind,
} from './mock-client';
export { PlacesProvider, usePlaces } from './context';

/**
 * Uses the study's places server when EXPO_PUBLIC_PLACES_URL is set, otherwise the mock, which
 * finds nothing unless a reviewer pretends to be at a place.
 */
export function createPlacesClient(
  url: string | undefined = process.env.EXPO_PUBLIC_PLACES_URL,
): PlacesClient {
  return url ? createHttpPlacesClient(url) : createMockPlacesClient();
}
