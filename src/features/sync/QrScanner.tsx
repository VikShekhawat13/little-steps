import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** Camera preview that reports the first QR code it sees. Unmounts when the screen loses focus. */
export function QrScanner({ onScanned, paused }: { onScanned: (data: string) => void; paused?: boolean }) {
  const { c } = useTheme();
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const last = useRef<string | null>(null);

  if (Platform.OS === 'web') {
    return <Text tone="muted">Scanning works in the phone app, not in the browser preview.</Text>;
  }
  if (!permission) return null;
  if (!permission.granted) {
    return (
      <View style={styles.ask}>
        <Text tone="muted">Little Steps needs the camera only to scan your partner’s invite code. Nothing is recorded or saved.</Text>
        <Button label="Allow camera" icon="camera" onPress={() => void requestPermission()} />
      </View>
    );
  }

  return (
    <View style={[styles.frame, { borderColor: c.primary }]}>
      {focused ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={
            paused
              ? undefined
              : ({ data }) => {
                  if (data === last.current) return;
                  last.current = data;
                  onScanned(data);
                }
          }
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ask: { gap: space.md },
  frame: { width: '100%', aspectRatio: 1, borderRadius: radius.lg, borderWidth: 3, overflow: 'hidden', backgroundColor: '#000' },
});
