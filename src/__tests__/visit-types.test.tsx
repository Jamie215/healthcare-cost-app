import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import VisitTypes from '@/app/visit/index';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useIsFocused: () => true,
}));

beforeEach(() => jest.mocked(router.push).mockClear());

describe('Visit types', () => {
  it("groups the types under the prototype's headings", async () => {
    await render(<VisitTypes />);
    const headings = screen.getAllByRole('header').map((h) => h.props.children);
    expect(headings).toEqual([
      'Record a healthcare visit',
      'Hospital',
      'Pharmacy',
      'Primary Care',
      'Medical Specialists',
      'Rehabilitation & Therapy',
      'Specialty Clinics',
      'Other',
    ]);
  });

  it('opens the form for the chosen type', async () => {
    await render(<VisitTypes />);
    await fireEvent.press(screen.getByRole('button', { name: 'Emergency Care' }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/visit/[category]',
      params: { category: 'hospital', type: 'Emergency Care' },
    });
  });

  it('finds a type by search', async () => {
    await render(<VisitTypes />);
    await fireEvent.changeText(screen.getByLabelText('Search type of healthcare visit'), 'physio');
    // The list and the search result both show it; the result comes last.
    const matches = screen.getAllByRole('button', { name: 'Physiotherapist' });
    expect(matches).toHaveLength(2);
    await fireEvent.press(matches[1]!);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/visit/[category]',
      params: { category: 'rehab', type: 'Physiotherapist' },
    });
  });

  it('says when nothing matches', async () => {
    await render(<VisitTypes />);
    await fireEvent.changeText(screen.getByLabelText('Search type of healthcare visit'), 'zzz');
    expect(screen.getByText('No matching visits')).toBeOnTheScreen();
  });
});
