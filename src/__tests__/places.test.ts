import { matchHospital } from '@/data/search';
import {
  closestPlace,
  distanceMetres,
  isHealthPlace,
  placeAddress,
  placeVisit,
  type NearbyPlace,
} from '@/domain/places';

describe('which visit a place suggests', () => {
  it.each([
    [{ amenity: 'hospital' }, { category: 'hospital' }],
    [{ amenity: 'pharmacy' }, { category: 'pharmacy', visitType: 'Pharmacy' }],
    [{ healthcare: 'pharmacy' }, { category: 'pharmacy', visitType: 'Pharmacy' }],
    [{ amenity: 'doctors' }, { category: 'primary' }],
    [{ amenity: 'clinic', healthcare: 'clinic' }, { category: 'primary' }],
    [
      { amenity: 'doctors', 'healthcare:speciality': 'general;cardiology' },
      { category: 'specialist', visitType: 'Cardiologist' },
    ],
    [{ healthcare: 'physiotherapist' }, { category: 'rehab', visitType: 'Physiotherapist' }],
    [{ healthcare: 'chiropractor' }, { category: 'rehab', visitType: 'Chiropractor' }],
    [
      { healthcare: 'alternative', 'healthcare:speciality': 'massage_therapy' },
      { category: 'rehab', visitType: 'Massage Therapist' },
    ],
    [{ healthcare: 'psychotherapist' }, { category: 'other', visitType: 'Psychologist' }],
    [{ healthcare: 'laboratory' }, {}],
    [{ amenity: 'dentist' }, {}],
  ])('%j → %j', (tags, expected) => {
    expect(placeVisit(tags)).toEqual(expected);
  });

  it('leaves out places that are not health places', () => {
    expect(placeVisit({ amenity: 'cafe' })).toBeNull();
    expect(placeVisit({ shop: 'chemist' })).toBeNull();
    expect(isHealthPlace({ amenity: 'restaurant', healthcare: 'no' })).toBe(false);
  });
});

describe('distance', () => {
  it('is zero at the same point, and about 111 km per degree of latitude', () => {
    const a = { lat: 43, lng: -81 };
    expect(distanceMetres(a, a)).toBe(0);
    expect(distanceMetres(a, { lat: 44, lng: -81 })).toBeCloseTo(111_195, -2);
  });

  it('measures short distances to within a metre', () => {
    // 0.0009 degrees of latitude is about 100 m.
    expect(distanceMetres({ lat: 43, lng: -81 }, { lat: 43.0009, lng: -81 })).toBeCloseTo(100, 0);
  });
});

describe('the place the participant seems to be at', () => {
  // Fictional places around a fictional point.
  const here = { lat: 43, lng: -81, accuracyMetres: 15 };
  const place = (name: string, metresNorth: number, tags: NearbyPlace['tags']): NearbyPlace => ({
    name,
    lat: 43 + metresNorth / 111_195,
    lng: -81,
    tags,
  });
  const pharmacy = place('Maple Street Pharmacy', 40, { amenity: 'pharmacy' });
  const physio = place('Riverside Physiotherapy', 20, { healthcare: 'physiotherapist' });
  const cafe = place('Corner Café', 5, { amenity: 'cafe' });
  const far = place('Northgate Community Hospital', 300, { amenity: 'hospital' });

  it('picks the closest health place, with its visit', () => {
    expect(closestPlace(here, [pharmacy, physio, cafe, far])).toMatchObject({
      name: 'Riverside Physiotherapy',
      category: 'rehab',
      visitType: 'Physiotherapist',
    });
  });

  it('finds nothing beyond the radius', () => {
    expect(closestPlace(here, [far])).toBeNull();
    expect(closestPlace(here, [far], 400)).toMatchObject({ category: 'hospital' });
  });

  it('finds nothing when the position is less accurate than the radius', () => {
    expect(closestPlace({ ...here, accuracyMetres: 1500 }, [physio])).toBeNull();
    expect(closestPlace({ ...here, accuracyMetres: NaN }, [physio])).toBeNull();
  });
});

describe("matching OpenStreetMap's hospital names to the hospital list", () => {
  it.each([
    // The same name, written differently.
    ['Toronto General Hospital', 'Toronto General Hospital'],
    ['toronto general hospital', 'Toronto General Hospital'],
    ['Hospital for Sick Children', 'The Hospital for Sick Children'],
    ['The Ottawa Hospital - General Campus', 'The Ottawa Hospital – General Campus'],
    ['Hopital Montfort', 'Hôpital Montfort'],
    // Two or more words found in exactly one hospital's name.
    ['University Hospital', 'University Hospital – London Health Sciences Centre'],
  ])('%s → %s', (osmName, listName) => {
    expect(matchHospital(osmName)).toBe(listName);
  });

  it.each([
    // Not on the list.
    'Northgate Community Hospital',
    // Contains a listed name ("Victoria Hospital", London), but is another hospital.
    'Royal Victoria Hospital',
    // In several hospitals' names, so it could be any of them.
    "Children's Hospital",
    // One word is too little to go on.
    'Hospital',
    '',
  ])('keeps "%s" as OpenStreetMap names it', (osmName) => {
    expect(matchHospital(osmName)).toBe(osmName);
  });
});

describe('the address shown for a place', () => {
  it.each([
    [
      { 'addr:housenumber': '120', 'addr:street': 'Maple Street', 'addr:city': 'Northgate' },
      '120 Maple Street, Northgate',
    ],
    [{ 'addr:street': 'Maple Street', 'addr:city': 'Northgate' }, 'Maple Street, Northgate'],
    [{ 'addr:housenumber': '120', 'addr:street': 'Maple Street' }, '120 Maple Street'],
  ])('%j → %s', (tags, address) => {
    expect(placeAddress({ amenity: 'pharmacy', ...tags })).toBe(address);
  });

  it('shows none without a street, since a number or town alone says little', () => {
    expect(placeAddress({ amenity: 'pharmacy' })).toBeNull();
    expect(placeAddress({ 'addr:housenumber': '120', 'addr:city': 'Northgate' })).toBeNull();
    expect(placeAddress({ 'addr:street': '  ' })).toBeNull();
  });
});
