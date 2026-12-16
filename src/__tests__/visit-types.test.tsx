import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import VisitTypes from '@/app/visit/index';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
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

  it('narrows the list as the participant types, with no search button', async () => {
    await render(<VisitTypes />);
    await fireEvent.changeText(screen.getByLabelText('Search type of healthcare visit'), 'physio');
    expect(screen.getByRole('button', { name: 'Physiotherapist' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Emergency Care' })).not.toBeOnTheScreen();
    // Only the matching category's heading stays.
    expect(screen.getByRole('header', { name: 'Rehabilitation & Therapy' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Hospital' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Physiotherapist' }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/visit/[category]',
      params: { category: 'rehab', type: 'Physiotherapist' },
    });
  });

  it('finds every type in a category by its heading', async () => {
    await render(<VisitTypes />);
    await fireEvent.changeText(
      screen.getByLabelText('Search type of healthcare visit'),
      'hospital',
    );
    expect(screen.getByRole('button', { name: 'Emergency Care' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Hospital' })).toBeOnTheScreen();
  });

  it('says when nothing matches, and clears the search', async () => {
    await render(<VisitTypes />);
    await fireEvent.changeText(screen.getByLabelText('Search type of healthcare visit'), 'zzz');
    expect(screen.getByText(/No matching visits/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('button', { name: 'Emergency Care' })).toBeOnTheScreen();
    expect(screen.queryByText(/No matching visits/)).not.toBeOnTheScreen();
  });
});
