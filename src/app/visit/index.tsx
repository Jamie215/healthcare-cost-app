import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextStyle } from 'react-native';

import { CATEGORY_ICONS, Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { VISIT_CATEGORIES, VISIT_CATEGORY_KEYS, type VisitCategory } from '@/data/visit-types';
import { colors, radius, space } from '@/theme/tokens';

const open = (category: VisitCategory, type: string) =>
  router.push({ pathname: '/visit/[category]', params: { category, type } });

/** Every visit type, with its category, for searching. */
const ALL_TYPES = VISIT_CATEGORY_KEYS.flatMap((category) =>
  VISIT_CATEGORIES[category].types.map((type) => ({ category, type })),
);

/** The participant picks the type of visit, grouped by category, or searches for it. */
export default function VisitTypes() {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matches = q ? ALL_TYPES.filter((t) => t.type.toLowerCase().includes(q)) : [];

  return (
    <Screen
      header={{ title: 'Record a healthcare visit', leading: 'back' }}
      footer={
        <View style={styles.searchArea}>
          {q ? (
            <View style={styles.results} accessibilityLiveRegion="polite">
              {matches.length === 0 ? (
                <Text variant="muted" style={styles.noMatch}>
                  No matching visits
                </Text>
              ) : (
                matches.map((m) => (
                  <Row key={m.type} label={m.type} onPress={() => open(m.category, m.type)} />
                ))
              )}
            </View>
          ) : null}
          <View style={styles.search}>
            <Icon name="search" size={16} color={colors.muted} />
            <TextInput
              accessibilityLabel="Search type of healthcare visit"
              placeholder="Type of healthcare visit"
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
              style={[styles.searchInput, webNoOutline]}
            />
          </View>
        </View>
      }
    >
      <Text>Select the type of visit</Text>
      {VISIT_CATEGORY_KEYS.map((category) => (
        <View key={category} style={styles.group}>
          <View style={styles.groupHeading}>
            <Icon name={CATEGORY_ICONS[category]} size={16} color={colors.text} />
            <Text variant="button" accessibilityRole="header">
              {VISIT_CATEGORIES[category].heading}
            </Text>
          </View>
          <View style={styles.list}>
            {VISIT_CATEGORIES[category].types.map((type, i) => (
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

const webNoOutline = Platform.select({ web: { outlineStyle: 'none' } as unknown as TextStyle });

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
  searchArea: { width: '100%', gap: space[8] },
  results: {
    maxHeight: 280,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.button,
  },
  noMatch: { padding: space[12], textAlign: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 14,
    color: colors.text,
  },
});
