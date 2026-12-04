import { searchHospitals } from '@/data/search';
import { withPreviousAnswers } from '@/domain/suggestions';

import { SuggestionField } from './suggestion-field';

/**
 * A hospital, with the 51 Ontario hospitals as suggestions and the participant's own earlier
 * answers first. Participants can still type an unlisted place.
 */
export function HospitalField({
  previous,
  ...props
}: {
  label: string;
  placeholder: string;
  number?: number | string;
  value: string;
  onChange: (value: string) => void;
  /** Earlier answers to suggest first, newest first. */
  previous: readonly string[];
  error?: string;
}) {
  return (
    <SuggestionField
      {...props}
      suggest={(typed) =>
        withPreviousAnswers(
          typed,
          previous,
          searchHospitals(typed).map((h) => ({
            value: h.name,
            detail: `${h.city}, ${h.province}`,
          })),
        )
      }
      noMatchText="No suggestions found. You can enter the hospital name manually."
    />
  );
}
