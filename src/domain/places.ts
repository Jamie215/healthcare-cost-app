import { z } from 'zod';

import { NEARBY_RADIUS_METRES } from '@/config/study';
import type { VisitCategory, VisitTypeName } from '@/data/visit-types';

/*
 * The location check: when the app opens, it asks the study's server which health places are
 * near the phone. The server looks them up in OpenStreetMap, the free, community-made world
 * map, and passes on each place's OpenStreetMap labels ("tags"), such as amenity=pharmacy or
 * healthcare=physiotherapist. The rules below decide which places count, which is closest, and
 * which type of visit each one suggests.
 */

/**
 * The credit OpenStreetMap's licence (the Open Database License, ODbL) asks for wherever its
 * data is shown, since the place names come from it: "© OpenStreetMap", linked to its
 * copyright page (`OsmCredit` in src/components shows both).
 */
export const OSM_CREDIT = '© OpenStreetMap';
export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

/** OpenStreetMap labels, as key=value pairs. */
export const placeTagsSchema = z.record(z.string(), z.string());

/** A place the server found near the phone. */
export const nearbyPlaceSchema = z.object({
  name: z.string().trim().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  tags: placeTagsSchema,
});

export type PlaceTags = z.infer<typeof placeTagsSchema>;
export type NearbyPlace = z.infer<typeof nearbyPlaceSchema>;

/** Where the phone is, and how sure it is: the true spot is within `accuracyMetres`. */
export type Position = { lat: number; lng: number; accuracyMetres: number };

/** The visit a place suggests. Without a category, the participant picks the type of visit. */
export type PlaceVisit = { category?: VisitCategory; visitType?: VisitTypeName };

/** amenity= values that are health places. */
const HEALTH_AMENITIES = ['hospital', 'clinic', 'doctors', 'pharmacy', 'dentist'];

/** healthcare:speciality= values for a specialist, as the app's specialist types. */
const SPECIALITIES: Record<string, VisitTypeName> = {
  allergology: 'Allergist',
  cardiology: 'Cardiologist',
  otolaryngology: 'Ear, Nose & Throat (ENT) Specialist',
  gastroenterology: 'Gastroenterologist',
  haematology: 'Hematologist',
  hematology: 'Hematologist',
  pulmonology: 'Respirologist',
  surgery: 'Surgeon',
  orthopaedics: 'Surgeon',
  orthopedics: 'Surgeon',
};

/** healthcare= values for a therapist, as the app's types. */
const THERAPISTS: Record<string, PlaceVisit> = {
  physiotherapist: { category: 'rehab', visitType: 'Physiotherapist' },
  chiropractor: { category: 'rehab', visitType: 'Chiropractor' },
  occupational_therapist: { category: 'rehab', visitType: 'Occupational Therapist' },
  psychotherapist: { category: 'other', visitType: 'Psychologist' },
};

/** True when OpenStreetMap labels the place as somewhere people get healthcare. */
export function isHealthPlace(tags: PlaceTags): boolean {
  return (
    HEALTH_AMENITIES.includes(tags.amenity ?? '') ||
    (tags.healthcare !== undefined && tags.healthcare !== 'no')
  );
}

/**
 * The visit a place suggests, from its OpenStreetMap labels, or null when it isn't a health
 * place. DRAFT for the study team:
 *
 * - hospital → Hospital or emergency care (the participant picks Emergency Care or Hospital)
 * - pharmacy → Pharmacy
 * - doctors or clinic → Family doctor or walk-in clinic, or a specialist when the label names
 *   a speciality the app lists
 * - physiotherapist, chiropractor, occupational therapist, or massage therapy → Rehabilitation
 * - psychotherapist → Other: Psychologist; naturopathy or herbalism → Other
 * - any other health place (a lab, a dentist) → no category: the participant picks the type
 */
export function placeVisit(tags: PlaceTags): PlaceVisit | null {
  if (!isHealthPlace(tags)) return null;
  const amenity = tags.amenity ?? '';
  const healthcare = tags.healthcare ?? '';
  const speciality = (tags['healthcare:speciality'] ?? '').split(';').map((s) => s.trim());

  if (amenity === 'hospital' || healthcare === 'hospital') return { category: 'hospital' };
  if (amenity === 'pharmacy' || healthcare === 'pharmacy') {
    return { category: 'pharmacy', visitType: 'Pharmacy' };
  }
  if (THERAPISTS[healthcare]) return THERAPISTS[healthcare]!;
  if (speciality.some((s) => s.includes('massage'))) {
    return { category: 'rehab', visitType: 'Massage Therapist' };
  }
  if (speciality.includes('naturopathy')) return { category: 'other', visitType: 'Naturopath' };
  if (speciality.includes('herbalism')) return { category: 'other', visitType: 'Herbalist' };
  if (['doctors', 'clinic'].includes(amenity) || ['doctor', 'clinic'].includes(healthcare)) {
    const specialist = speciality.map((s) => SPECIALITIES[s]).find(Boolean);
    if (specialist) return { category: 'specialist', visitType: specialist };
    return { category: 'primary' };
  }
  return {};
}

/**
 * A short address from a place's OpenStreetMap address labels, such as "800 Commissioners Rd
 * E, London", to help the participant recognise the place. Null when OpenStreetMap has no
 * street for it, which is common for smaller clinics.
 */
export function placeAddress(tags: PlaceTags): string | null {
  const street = tags['addr:street']?.trim();
  if (!street) return null;
  const number = tags['addr:housenumber']?.trim();
  const city = tags['addr:city']?.trim();
  return [number ? `${number} ${street}` : street, city].filter(Boolean).join(', ');
}

const EARTH_RADIUS_METRES = 6_371_000;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * The straight-line distance between two points, in metres, by the haversine formula: the
 * distance along the surface of a sphere the size of the Earth. Close enough for a few hundred
 * metres anywhere in Canada.
 */
export function distanceMetres(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METRES * Math.asin(Math.sqrt(h));
}

export type ClosestPlace = NearbyPlace & PlaceVisit & { distanceMetres: number };

/**
 * The health place the participant seems to be at: the closest one within
 * NEARBY_RADIUS_METRES. None when the phone's position is less accurate than that radius,
 * since it could then be any of several places, or none.
 */
export function closestPlace(
  position: Position,
  places: readonly NearbyPlace[],
  radius = NEARBY_RADIUS_METRES,
): ClosestPlace | null {
  if (!(position.accuracyMetres <= radius)) return null;
  let best: ClosestPlace | null = null;
  for (const place of places) {
    const visit = placeVisit(place.tags);
    if (!visit) continue;
    const distance = distanceMetres(position, place);
    if (distance > radius || (best && distance >= best.distanceMetres)) continue;
    best = { ...place, ...visit, distanceMetres: distance };
  }
  return best;
}
