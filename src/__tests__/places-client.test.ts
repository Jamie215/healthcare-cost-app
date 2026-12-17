import {
  createMockPlacesClient,
  createPlacesClient,
  DEMO_POSITION,
  PlacesError,
} from '@/api/places';
import { createHttpPlacesClient } from '@/api/places/http-client';
import { closestPlace } from '@/domain/places';

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
const reply = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValue({ ok: status < 400, status, json: async () => body });

describe('mock places client', () => {
  it('is used when no places URL is configured, and finds nothing by default', async () => {
    const client = createPlacesClient(undefined);
    expect(await client.findNearby(DEMO_POSITION)).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns the fictional place a reviewer pretends to be at, close enough to match', async () => {
    const client = createMockPlacesClient();
    client.demo.setPretend('pharmacy');
    const places = await client.findNearby(DEMO_POSITION);
    expect(closestPlace(DEMO_POSITION, places)).toMatchObject({
      name: 'Maple Street Pharmacy',
      category: 'pharmacy',
    });
    client.demo.setPretend(null);
    expect(await client.findNearby(DEMO_POSITION)).toEqual([]);
  });
});

describe('HTTP places client', () => {
  const place = { name: 'Maple Street Pharmacy', lat: 45, lng: -80, tags: { amenity: 'pharmacy' } };

  it('sends the position and keeps the readable places', async () => {
    reply([place, { ...place, name: '' }, { ...place, lat: 'north' }]);
    const client = createHttpPlacesClient('https://places.example.org/api/');
    expect(await client.findNearby({ lat: 45, lng: -80, accuracyMetres: 12 })).toEqual([place]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://places.example.org/api/nearby');
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({
      lat: 45,
      lng: -80,
      accuracyMetres: 12,
    });
  });

  it('fails plainly when the server fails or replies with something else', async () => {
    const client = createHttpPlacesClient('https://places.example.org');
    reply({}, 500);
    await expect(client.findNearby(DEMO_POSITION)).rejects.toBeInstanceOf(PlacesError);
    reply({ places: [] });
    await expect(client.findNearby(DEMO_POSITION)).rejects.toThrow(
      "Couldn't look up nearby places",
    );
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(client.findNearby(DEMO_POSITION)).rejects.toBeInstanceOf(PlacesError);
  });
});
