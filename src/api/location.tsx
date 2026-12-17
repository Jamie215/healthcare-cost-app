import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { closestPlace, type ClosestPlace, type Position } from '@/domain/places';

import { DEMO_POSITION, usePlaces } from './places';

/*
 * The location check, run when the app opens (and when it comes back to the screen after a
 * while). It reads the phone's position once, asks the places server which health places are
 * nearby, and gives the one the participant seems to be at. The position is never saved: it
 * is sent once to look up places and then forgotten.
 *
 * The participant turns it on or off: on Home the first time, and any time in Account. It uses
 * the browser's own location feature (navigator.geolocation), so it needs no extra library.
 * The iOS and Android apps don't have that feature, so the check is simply unavailable there.
 */

export type LocationCheck =
  /** Not running: no location feature, turned off, or blocked by the browser. */
  | { state: 'unavailable' }
  /** Ask first: the browser's permission prompt only appears after the participant taps. */
  | { state: 'askPermission' }
  | { state: 'checking' }
  /** `place` is null when the participant doesn't seem to be at a health place. */
  | { state: 'done'; place: ClosestPlace | null };

/**
 * The participant's choice: not asked yet, on, or off. Kept in the browser. "Off" is the app's
 * own choice to stop reading the position; a web page can't take back the browser's
 * permission, which the participant changes in the browser's settings.
 */
export type LocationSetting = 'unset' | 'on' | 'off';

export type LocationState = {
  check: LocationCheck;
  setting: LocationSetting;
  /** The browser has a location feature, so the check can be offered at all. */
  available: boolean;
  /** The browser refuses location for this app (the participant blocked it there). */
  browserBlocked: boolean;
  /** Turns the check on and reads the position, so the browser asks permission if needed. */
  turnOn: () => void;
  turnOff: () => void;
};

const SETTING_KEY = 'healthcare-cost-app:location-check';
/** The earlier "Not now", kept as "off". */
const OLD_NOT_NOW_KEY = 'healthcare-cost-app:location-check-not-now';

/** Coming back to the app checks again, at most this often. */
const RECHECK_AFTER_MS = 15 * 60 * 1000;

const geolocation = (): Geolocation | undefined =>
  typeof navigator === 'undefined' ? undefined : navigator.geolocation;

function readSetting(): LocationSetting {
  try {
    const saved = globalThis.localStorage?.getItem(SETTING_KEY);
    if (saved === 'on' || saved === 'off') return saved;
    return globalThis.localStorage?.getItem(OLD_NOT_NOW_KEY) === '1' ? 'off' : 'unset';
  } catch {
    return 'unset'; // Storage can be blocked, as in some private browsing modes.
  }
}

function saveSetting(setting: 'on' | 'off') {
  try {
    globalThis.localStorage?.setItem(SETTING_KEY, setting);
  } catch {
    // Not remembered; the participant may be asked again next time.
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

const LocationContext = createContext<LocationState | null>(null);

/** Runs the location check for the whole app, so Home and Account share it. */
export function LocationProvider({ children }: { children: ReactNode }) {
  const { client, demo } = usePlaces();
  const pretend = demo?.pretend ?? null;
  const [check, setCheck] = useState<LocationCheck>({ state: 'checking' });
  const [setting, setSettingState] = useState<LocationSetting>(readSetting);
  const [browserBlocked, setBrowserBlocked] = useState(false);
  // Read by the check without re-running it when the setting changes; turnOn and turnOff act
  // themselves.
  const settingRef = useRef(setting);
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

  const setSetting = useCallback((next: 'on' | 'off') => {
    settingRef.current = next;
    setSettingState(next);
    saveSetting(next);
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
    if (position === 'denied') {
      if (mounted.current) setBrowserBlocked(true);
      show({ state: 'unavailable' });
    } else if (position === null) show({ state: 'done', place: null });
    else await lookUp(position);
  }, [lookUp, show]);

  const run = useCallback(async () => {
    // A reviewer pretending to be at a fictional place: no real position, no permission.
    if (pretend) return lookUp(DEMO_POSITION);
    if (!geolocation() || settingRef.current === 'off') return show({ state: 'unavailable' });
    const allowed = await permission();
    if (mounted.current) setBrowserBlocked(allowed === 'denied');
    if (allowed === 'denied') return show({ state: 'unavailable' });
    if (allowed === 'granted') return locate();
    // Not allowed yet: ask in the app first, so the browser's prompt never comes by surprise.
    show({ state: 'askPermission' });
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

  const turnOn = useCallback(() => {
    setSetting('on');
    show({ state: 'checking' });
    void locate();
  }, [setSetting, show, locate]);

  const turnOff = useCallback(() => {
    setSetting('off');
    show({ state: 'unavailable' });
  }, [setSetting, show]);

  return (
    <LocationContext.Provider
      value={{
        check,
        setting,
        available: geolocation() !== undefined,
        browserBlocked,
        turnOn,
        turnOff,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationCheck(): LocationState {
  const state = useContext(LocationContext);
  if (!state) throw new Error('useLocationCheck must be used inside <LocationProvider>');
  return state;
}
