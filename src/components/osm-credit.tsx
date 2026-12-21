import { Link } from 'expo-router';
import { StyleSheet } from 'react-native';

import { OSM_COPYRIGHT_URL, OSM_CREDIT } from '@/domain/places';
import { colors } from '@/theme/tokens';

/**
 * "© OpenStreetMap", linked to OpenStreetMap's copyright page, as its licence's attribution
 * guidelines ask wherever its data is shown. Opens in a new browser tab on the web, so the
 * app (and anything typed in it) stays open. Fits inside a sentence or on a line of its own.
 */
export function OsmCredit() {
  return (
    <Link
      href={OSM_COPYRIGHT_URL}
      target="_blank"
      rel="noopener noreferrer"
      accessibilityRole="link"
      style={styles.link}
    >
      {OSM_CREDIT}
    </Link>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.blue500, textDecorationLine: 'underline' },
});
