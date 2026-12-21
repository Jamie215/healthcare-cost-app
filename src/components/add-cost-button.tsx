import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionSheet } from './action-sheet';
import { Button } from './button';

/**
 * "Add a cost", as on the prototype's Home: asks Healthcare visit or Medication in a sheet from
 * the bottom of the screen. Shared by Home and the Costs tab, so both offer the same choices.
 * Full width, unlike the prototype's compact button: a large, labelled button is easier to
 * find and tap, which matters for older participants.
 */
export function AddCostButton() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <View>
      <Button label="Add a cost" icon="add" onPress={() => setMenuOpen(true)} />
      <ActionSheet
        visible={menuOpen}
        title="Add a cost"
        onClose={() => setMenuOpen(false)}
        choices={[
          {
            label: 'Healthcare visit',
            description: 'Hospital, doctor, specialist, pharmacy or other visit',
            icon: 'hospital',
            onPress: () => router.push('/visit'),
          },
          {
            label: 'Medication',
            description: 'Typed in, or from a photo of the label',
            icon: 'medication',
            onPress: () => router.push('/medications'),
          },
        ]}
      />
    </View>
  );
}
