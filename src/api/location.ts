import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { closestPlace, type ClosestPlace, type Position } from '@/domain/places';

import { DEMO_POSITION, usePlaces } from './places';

/*
 * The location check, run when the app opens (and when it comes back to the screen after a
 * while). It reads the phone's position once, asks the places server which health places are
 * nearby, and gives the one the participant seems to be at. The position is never saved: it
 * is sent once to look up places and then forgotten.
 *
 * It uses the browser's own location feature (navigator.geolocation), so it needs no extra
 * library. The iOS and Android apps don't have that feature, so the check is simply
 * unavailable there.
 */

export type LocationCheck =
  /** Not offered: no location feature, permission refused, or the participant said "Not now". */
  | { state: 'unavailable' }
  /** Ask first: the browser's permission prompt only appears after the participant taps. */
  | { state: 'askPermission'; turnOn: () => void; notNow: () => void }
  | { state: 'checking' }
  /** `place` is null when the participant doesn't seem to be at a health place. */
  | { state: 'done'; place: ClosestPlace | null };

/** Remembers "Not now" in the browser, so the question isn't asked every time. */
const NOT_NOW_KEY = 'healthcare-cost-app:location-check-not-now';

/** Coming back to the app checks again, at most this often. */
const RECHECK_AFTER_MS = 15 * 60 * 1000;

const geolocation = (): Geolocation | undefined =>
  typeof navigator === 'undefined' ? undefined : navigator.geolocation;

function saidNotNow(): boolean {
  try {
    return globalThis.localStorage?.getItem(NOT_NOW_KEY) === '1';
  } catch {
    return false; // Storage can be blocked, as in some private browsing modes.
  }
}

/** Whether the browser already allows location: 'granted', 'prompt', 'denied' or unknown. */
async function permission(): Promise<PermissionState | 'unknown'> {
  try {
    const status = await navigator.permissions?.query({ name: 'geolocation' });
    return status?.state ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

/** One reading of the phone's position, or why there is none. */
function readPosition(): Promise<Position | 'denied' | null> {
  return new Promise((resolve) => {
    geolocation()!.getCurrentPosition(
      (p) =>
        resolve({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracyMetres: p.coords.accuracy,
        }),
      // 1 is PERMISSION_DENIED; anything else (no signal, too slow) is just "no reading".
      (e) => resolve(e.code === 1 ? 'denied' : null),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  });
}

export function useNearbyPlace(): LocationCheck {
  const { client, demo } = usePlaces();
  const pretend = demo?.pretend ?? null;
  const [check, setCheck] = useState<LocationCheck>({ state: 'checking' });
  const lastChecked = useRef(0);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  const show = useCallback((next: LocationCheck) => {
    if (mounted.current) setCheck(next);
  }, []);

  /** Looks up places near a position. A failed lookup just finds nothing. */
  const lookUp = useCallback(
    async (position: Position) => {
      lastChecked.current = Date.now();
      try {
        show({ state: 'done', place: closestPlace(position, await client.findNearby(position)) });
      } catch {
        show({ state: 'done', place: null });
      }
    },
    [client, show],
  );

  const locate = useCallback(async () => {
    const position = await readPosition();
    if (position === 'denied') show({ state: 'unavailable' });
    else if (position === null) show({ state: 'done', place: null });
    else await lookUp(position);
  }, [lookUp, show]);

  const run = useCallback(async () => {
    // A reviewer pretending to be at a fictional place: no real position, no permission.
    if (pretend) return lookUp(DEMO_POSITION);
    if (!geolocation()) return show({ state: 'unavailable' });
    const allowed = await permission();
    if (allowed === 'granted') return locate();
    if (allowed === 'denied' || saidNotNow()) return show({ state: 'unavailable' });
    show({
      state: 'askPermission',
      turnOn: () => {
        show({ state: 'checking' });
        void locate();
      },
      notNow: () => {
        try {
          globalThis.localStorage?.setItem(NOT_NOW_KEY, '1');
        } catch {
          // Not remembered; it will be asked again next time.
        }
        show({ state: 'unavailable' });
      },
    });
  }, [pretend, lookUp, locate, show]);

  // When the app opens, and again when the reviewer's pretend place changes.
  useEffect(() => {
    void run();
  }, [run]);

  // Coming back to the app after a while (switching back to the browser tab, say) checks
  // again, but only if location is already allowed: it never prompts by surprise.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active' || Date.now() - lastChecked.current < RECHECK_AFTER_MS) return;
      void permission().then((allowed) => {
        if (pretend || allowed === 'granted') void run();
      });
    });
    return () => sub.remove();
  }, [run, pretend]);

  return check;
}
