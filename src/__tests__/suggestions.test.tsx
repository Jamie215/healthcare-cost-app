import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { SuggestionField } from '@/components/suggestion-field';
import {
  PREVIOUS_DETAIL,
  previousAnswers,
  withPreviousAnswers,
  type Suggestion,
} from '@/domain/suggestions';

const GENERAL: Suggestion[] = [
  { value: 'Toronto General Hospital', detail: 'Toronto, ON' },
  { value: 'Toronto Western Hospital', detail: 'Toronto, ON' },
];

describe('previousAnswers', () => {
  it('keeps each answer once, newest first, ignoring blanks and capitals', () => {
    expect(
      previousAnswers([
        'Toronto General Hospital',
        undefined,
        ' ',
        'toronto general hospital',
        'Aspirin',
      ]),
    ).toEqual(['Toronto General Hospital', 'Aspirin']);
  });
});

describe('withPreviousAnswers', () => {
  const previous = ['Toronto Western Hospital', 'Home', 'Mount Sinai Hospital', 'Rehab centre'];

  it('shows only earlier answers before anything is typed, at most three', () => {
    expect(withPreviousAnswers('', previous, GENERAL).map((s) => s.value)).toEqual([
      'Toronto Western Hospital',
      'Home',
      'Mount Sinai Hospital',
    ]);
  });

  it('puts matching earlier answers first, without repeating them', () => {
    expect(withPreviousAnswers('toronto', previous, GENERAL)).toEqual([
      { value: 'Toronto Western Hospital', detail: PREVIOUS_DETAIL },
      { value: 'Toronto General Hospital', detail: 'Toronto, ON' },
    ]);
  });

  it('stops at the limit', () => {
    expect(withPreviousAnswers('o', previous, GENERAL, { limit: 2 })).toHaveLength(2);
  });
});

function Field({ suggest }: { suggest: (typed: string) => readonly Suggestion[] }) {
  const [value, setValue] = useState('');
  return (
    <SuggestionField
      label="Name of hospital"
      value={value}
      onChange={setValue}
      suggest={suggest}
      noMatchText="No suggestions found. You can enter the hospital name manually."
    />
  );
}

describe('SuggestionField', () => {
  // As in the app: the general list is searched first, then earlier answers are added.
  const suggest = (typed: string) =>
    withPreviousAnswers(
      typed,
      ['Home'],
      GENERAL.filter((g) => g.value.toLowerCase().includes(typed.toLowerCase())),
    );

  it('shows earlier answers on entering the box, and fills one in when chosen', async () => {
    await render(<Field suggest={suggest} />);
    await fireEvent(screen.getByLabelText('Name of hospital'), 'focus');
    await fireEvent.press(screen.getByRole('button', { name: /Home/ }));
    expect(screen.getByLabelText('Name of hospital')).toHaveDisplayValue('Home');
  });

  it('says when nothing matches, so the participant knows to type it in', async () => {
    await render(<Field suggest={suggest} />);
    await fireEvent.changeText(screen.getByLabelText('Name of hospital'), 'Q');
    expect(screen.queryByText(/No suggestions found/)).not.toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Name of hospital'), 'Qz');
    expect(screen.getByText(/No suggestions found/)).toBeOnTheScreen();
  });
});
