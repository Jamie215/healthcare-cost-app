import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { useLabelPhoto } from '@/components/label-photo';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { colors, radius, space } from '@/theme/tokens';

/**
 * "Upload label", as in the prototype: the participant takes or chooses a photo of a
 * medication label, then types its details on the next screen with the photo shown above.
 * The app does not read the label by itself, and the photo is not sent anywhere.
 */
export default function Upload() {
  const photo = useLabelPhoto();
  // Passed on, so the review form knows to go back to the intake afterwards.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [message, setMessage] = useState<string | null>(null);

  const keep = (result: ImagePicker.ImagePickerResult) => {
    if (!result.canceled && result.assets[0]) {
      photo.setUri(result.assets[0].uri);
      setMessage(null);
    }
  };

  const takePhoto = async () => {
    // Phones ask once for the camera. In a browser, the browser asks by itself.
    if (Platform.OS !== 'web') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setMessage(
          'The app needs the camera to take a photo. You can allow it in Settings, or choose a ' +
            'photo instead.',
        );
        return;
      }
    }
    keep(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 }));
  };

  const choosePhoto = async () =>
    keep(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 }));

  return (
    <Screen
      header={{ title: 'Upload label', leading: 'close' }}
      footer={
        <View style={styles.footer}>
          <Button
            label="Next"
            onPress={() => {
              if (!photo.uri) {
                setMessage('Choose or take a medication label photo to continue.');
                return;
              }
              router.push({ pathname: '/medications/review', params: from ? { from } : {} });
            }}
          />
          <Button label="Go back" variant="secondary" onPress={() => router.back()} />
        </View>
      }
    >
      <Text style={styles.title} accessibilityRole="header">
        Take a clear photo
      </Text>
      <Text>Make sure the label is well-lit and all text is visible</Text>
      <View style={styles.frame}>
        {photo.uri ? (
          <Image
            source={{ uri: photo.uri }}
            style={styles.photo}
            contentFit="contain"
            accessibilityLabel="Your photo of the medication label"
          />
        ) : (
          <View style={styles.placeholder}>
            <Icon name="camera" size={40} color={colors.muted} />
            <Text variant="muted" style={styles.center}>
              Position the label within the frame
            </Text>
          </View>
        )}
      </View>
      <View style={styles.choices}>
        <Button
          label={photo.uri ? 'Take another photo' : 'Take photo'}
          icon="camera"
          onPress={takePhoto}
        />
        <Button label="Choose from photos" variant="secondary" onPress={choosePhoto} />
      </View>
      {message ? (
        <Text variant="error" accessibilityRole="alert">
          {message}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: 'Inter-600', fontSize: 20, lineHeight: 24 },
  frame: {
    height: 300,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  photo: { flex: 1 },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[12] },
  center: { textAlign: 'center' },
  choices: { gap: space[12] },
  footer: { width: '100%', gap: space[12] },
});
