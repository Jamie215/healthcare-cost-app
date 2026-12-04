// Ported from the prototype's medication suggestions. Manual entry is always allowed.
export const MEDICATION_SUGGESTIONS: readonly string[] = [
  'Aspirin',
  'Celebrex',
  'Indomethacin',
  'Ibuprofen (Advil)',
  'Diclofenac (Arthrotec)',
  'Mobicox (Meloxicam)',
  'Naproxen (Naprosyn)',
  'Plaquenil (Hydroxychloroquine)',
  'Aralen (Chloroquine)',
  'Arava (Leflunomide)',
  'Rheumatrex (Methotrexate)',
  'Azulfidine (Sulfasalazine)',
  'Remicade (Infliximab)',
  'Enbrel (Etanercept)',
  'Humira (Adalimumab)',
  'Tylenol Regular Strength',
  'Tylenol Extra Strength',
  'Tylenol 2, 3',
  'Percocets',
  'Tramacet',
  'Hydromorphone (Dilaudid)',
  'Gabapentin',
  'Lyrica',
  'Fentanyl',
  'Toradol',
];

/** Units for a dose, as in the prototype's "Unit" dropdown. */
export const DOSE_UNITS = ['mg', 'mcg', 'g', 'mL', 'units'] as const;
