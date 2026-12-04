import { searchHospitals } from '@/data/search';

import { SuggestionField } from './suggestion-field';

const suggestHospitals = (typed: string) =>
  searchHospitals(typed).map((h) => ({ value: h.name, detail: `${h.city}, ${h.province}` }));

/** Hospital name with Ontario suggestions. Participants can still type an unlisted name. */
export function HospitalField(props: {
  number?: number | string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <SuggestionField
      {...props}
      label="Name of hospital"
      placeholder="Type the name here"
      suggest={suggestHospitals}
    />
  );
}
