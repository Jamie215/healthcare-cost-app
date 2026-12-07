import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { Suggestion } from '@/domain/suggestions';
import { colors, radius, space } from '@/theme/tokens';

import { TextField, type QuestionStyle } from './fields';
import { Icon } from './icon';
import { Text } from './text';

export type { Suggestion };

/**
 * A text box that suggests answers as you type, such as Ontario hospitals or common
 * medications, as in the prototype. Participants can still type something not on the list,
 * and are told so when nothing matches. Entering the box shows suggestions straight away when
 * `suggest('')` has any, such as the participant's own earlier answers.
 */
export function SuggestionField({
  label,
  value,
  onChange,
  onBlur,
  suggest,
  placeholder,
  noMatchText,
  error,
  ref,
  ...question
}: QuestionStyle & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** The suggestions for what has been typed so far. */
  suggest: (typed: string) => readonly Suggestion[];
  placeholder?: string;
  /** Said when nothing matches, such as "No suggestions found. You can enter … manually." */
  noMatchText?: string;
  error?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const [open, setOpen] = useState(false);
  const matches = open ? suggest(value) : [];
  // Two characters, as the prototype, so the note doesn't flash up after the first letter.
  const noMatch = open && noMatchText && matches.length === 0 && value.trim().length >= 2;
  return (
    <View>
      <TextField
        {...question}
        ref={ref}
        label={label}
        placeholder={placeholder}
        value={value}
        error={error}
        onChangeText={(t) => {
          onChange(t);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        // Wait a moment, so a tap on a suggestion lands before the list closes.
        onBlur={() => {
          setTimeout(() => setOpen(false), 150);
          onBlur?.();
        }}
        trailing={<Icon name="search" size={14} color={colors.muted} />}
      />
      {matches.length > 0 ? (
        <View style={styles.list} accessibilityRole="list">
          {matches.map((m) => (
            <Pressable
              key={m.value}
              accessibilityRole="button"
              onPress={() => {
                onChange(m.value);
                setOpen(false);
              }}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            >
              <Text>{m.value}</Text>
              {m.detail ? <Text variant="muted">{m.detail}</Text> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
      {noMatch ? (
        <Text variant="muted" style={styles.note} accessibilityLiveRegion="polite">
          {noMatchText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    marginTop: space[4],
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  item: { padding: space[12], borderBottomWidth: 1, borderBottomColor: colors.border, gap: 2 },
  pressed: { backgroundColor: colors.selectedTab },
  note: { marginTop: space[4], fontSize: 12, lineHeight: 16 },
});
