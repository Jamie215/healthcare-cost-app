import { createContext, useContext, useState, type ReactNode } from 'react';

type LabelPhoto = {
  /** The photo of a medication label, as a local address the Image component can show. */
  uri: string | null;
  setUri: (uri: string | null) => void;
};

const LabelPhotoContext = createContext<LabelPhoto | null>(null);

/**
 * Keeps the label photo between "Upload label" and "Review information". The photo stays on
 * the phone and is forgotten when the medication screens close: whether EmPOWER can store
 * photos is still an open question (see the README).
 */
export function LabelPhotoProvider({ children }: { children: ReactNode }) {
  const [uri, setUri] = useState<string | null>(null);
  return (
    <LabelPhotoContext.Provider value={{ uri, setUri }}>{children}</LabelPhotoContext.Provider>
  );
}

export function useLabelPhoto(): LabelPhoto {
  const photo = useContext(LabelPhotoContext);
  if (!photo) throw new Error('useLabelPhoto must be used inside <LabelPhotoProvider>');
  return photo;
}
