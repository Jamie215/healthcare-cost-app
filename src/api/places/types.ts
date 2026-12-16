import type { NearbyPlace, Position } from '@/domain/places';

/**
 * The app's contract with the study's places server, which looks up health places near the
 * phone in OpenStreetMap. Screens only talk to this interface, so the mock and the real
 * client are interchangeable, as for EmPOWER.
 *
 * The server is not built yet: it may be part of EmPOWER or a small server of the study's own.
 * The README ("Location check: the places server") says what it must do.
 */
export interface PlacesClient {
  /** Health places near the position. The server must not store or log the position. */
  findNearby(position: Position): Promise<NearbyPlace[]>;
}

export class PlacesError extends Error {
  constructor(
    message: string,
    readonly details: readonly string[] = [],
  ) {
    super(message);
    this.name = 'PlacesError';
  }
}
