import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

import { TextField, type QuestionStyle } from './fields';
import { Icon } from './icon';
import { Text } from './text';

export type Suggestion = { value: string; detail?: string };

/**
 * A text box that suggests answers as you type, such as Ontario hospitals or common
 * medications, as in the prototype. Participants can still type something not on the list.
 */
export function SuggestionField({
  label,
  value,
  onChange,
  onBlur,
  suggest,
  placeholder,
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
  error?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const [open, setOpen] = useState(false);
  const matches = open && value.trim() ? suggest(value) : [];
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
});
