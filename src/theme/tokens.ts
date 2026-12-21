// Design tokens carried over from prototype/styles.css (:root custom properties).

export const colors = {
  blue700: '#002f44',
  blue600: '#003d60',
  blue500: '#005586', // primary
  blue300: '#0076ba', // focus ring
  blueScreen: '#004973',
  surface: '#ffffff',
  page: '#f9f9f9',
  border: '#e3e3e3',
  text: '#000000',
  muted: '#535353', // placeholder and secondary text
  error: '#880000',
  success: '#008839',
  divider: '#eaeaea', // line above the tab bar
  selectedTab: 'rgba(0, 85, 134, 0.1)', // blue500 at 10%, behind the selected tab
  iconCircle: '#e6f3fa', // circle behind the icons in lists of costs
} as const;

export const space = { 4: 4, 8: 8, 12: 12, 16: 16, 20: 20, 24: 24, 32: 32 } as const;

export const radius = { button: 5, input: 10, numberInput: 4, card: 10, noticeCard: 12 } as const;

/**
 * Text sizes. Body text is 16, the common minimum for mobile reading (Apple uses 17, Material
 * 16), and the size below which iPhone browsers zoom in when a text box is tapped. `small` is
 * for supporting text; `caption` only for tiny labels such as the tab bar and calendar days.
 */
export const fontSize = {
  caption: 12,
  small: 14,
  body: 16,
  label: 16,
  section: 18,
  title: 22,
  heading: 24,
  amount: 28,
} as const;
