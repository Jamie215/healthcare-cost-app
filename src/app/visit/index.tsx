import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { webNoOutline } from '@/components/fields';
import { CATEGORY_ICONS, Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { searchVisitTypes } from '@/data/search';
import { VISIT_CATEGORIES, type VisitCategory } from '@/data/visit-types';
import { colors, radius, space } from '@/theme/tokens';

/**
 * The participant picks the type of visit, grouped by category. The search box sits at the
 * top and the list below narrows as they type, the usual pattern on phones. The prototype put
 * the box at the bottom, where a phone's keyboard covers it and its results.
 */
export default function VisitTypes() {
  // Opened from an appointment (such as a referral, whose type of visit isn't known): pass its
  // details on to the visit form.
  const from = useLocalSearchParams<{ appointment?: string; date?: string; place?: string }>();
  const open = (category: VisitCategory, type: string) =>
    router.push({ pathname: '/visit/[category]', params: { ...from, category, type } });
  const [query, setQuery] = useState('');
  const groups = searchVisitTypes(query);

  return (
    <Screen header={{ title: 'Record a healthcare visit', leading: 'back' }}>
      <Text>Select the type of visit</Text>
      <View style={styles.search}>
        <Icon name="search" size={16} color={colors.muted} />
        <TextInput
          accessibilityLabel="Search type of healthcare visit"
          placeholder="Search type of healthcare visit"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.searchInput, webNoOutline]}
        />
        {query ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={12}
            onPress={() => setQuery('')}
            style={({ pressed }) => pressed && styles.pressedIcon}
          >
            <Icon name="close" size={12} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {groups.length === 0 ? (
        <Text variant="muted" style={styles.noMatch} accessibilityLiveRegion="polite">
          No matching visits. Try another word, or clear the search to see every type.
        </Text>
      ) : null}
      {groups.map(({ category, types }) => (
        <View key={category} style={styles.group}>
          <View style={styles.groupHeading}>
            <Icon name={CATEGORY_ICONS[category]} size={16} color={colors.text} />
            <Text variant="button" accessibilityRole="header">
              {VISIT_CATEGORIES[category].heading}
            </Text>
          </View>
          <View style={styles.list}>
            {types.map((type, i) => (
              <Row key={type} label={type} divider={i > 0} onPress={() => open(category, type)} />
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}

function Row({
  label,
  divider,
  onPress,
}: {
  label: string;
  divider?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.rowInner, divider && styles.divider]}>
        <Text style={styles.rowText}>{label}</Text>
        <Icon name="chevron" size={10} color={colors.muted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[12] },
  groupHeading: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  // The prototype's lists are white cards with 20-point corners and no border.
  list: { backgroundColor: colors.surface, borderRadius: 20, paddingVertical: space[4] },
  row: { paddingHorizontal: space[20] },
  rowInner: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space[12] },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  rowText: { flex: 1 },
  pressed: { backgroundColor: colors.selectedTab },
  noMatch: { textAlign: 'center' },
  pressedIcon: { opacity: 0.6 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    minHeight: 43,
    paddingHorizontal: space[16],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.numberInput,
  },
  searchInput: {
    flex: 1,
    minHeight: 41,
    fontFamily: 'Inter-500',
    fontSize: 16,
    color: colors.text,
  },
});
