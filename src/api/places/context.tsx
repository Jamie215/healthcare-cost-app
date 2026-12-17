import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

import { placesDemoControls, type DemoPlaceKind } from './mock-client';
import type { PlacesClient } from './types';

type PlacesState = {
  client: PlacesClient;
  /** Only on the mock: which fictional place a reviewer is pretending to be at. */
  demo?: { pretend: DemoPlaceKind | null; setPretend: (kind: DemoPlaceKind | null) => void };
};

const PlacesContext = createContext<PlacesState | null>(null);

export function PlacesProvider({
  client,
  children,
}: {
  client: PlacesClient | (() => PlacesClient);
  children: ReactNode;
}) {
  const [value] = useState(client);
  const controls = placesDemoControls(value);
  // Kept here as well as in the mock, so the location check runs again when it changes.
  const [pretend, setPretendState] = useState<DemoPlaceKind | null>(null);
  const setPretend = useCallback(
    (kind: DemoPlaceKind | null) => {
      controls?.setPretend(kind);
      setPretendState(kind);
    },
    [controls],
  );
  return (
    <PlacesContext.Provider
      value={{ client: value, demo: controls ? { pretend, setPretend } : undefined }}
    >
      {children}
    </PlacesContext.Provider>
  );
}

export function usePlaces(): PlacesState {
  const state = useContext(PlacesContext);
  if (!state) throw new Error('usePlaces must be used inside <PlacesProvider>');
  return state;
}
