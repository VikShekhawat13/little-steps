import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { AppState, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Text } from '@/components/ui';
import { radius, space } from '@/theme/tokens';

/**
 * A button that opens the camera on the whole screen and reports the first QR code it sees. The frame sits high,
 * close to the phone's own camera, so people line up the code without tilting the phone.
 */
export function QrScanner({ onScanned, paused, label, hint }: { onScanned: (data: string) => void; paused?: boolean; label: string; hint: string }) {
  const [open, setOpen] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  if (Platform.OS === 'web') {
    return <Text tone="muted">Scanning works in the phone app, not in the browser preview.</Text>;
  }

  const start = async () => {
    if (permission?.granted || (await requestPermission()).granted) setOpen(true);
  };
  return (
    <View style={styles.ask}>
      {permission && !permission.granted ? (
        <Text variant="small" tone="muted">
          {permission.canAskAgain
            ? 'The camera is used only to scan this code. Nothing is recorded or saved.'
            : 'The camera is off for Little Steps. Turn it on in your phone’s Settings → Apps → Little Steps → Permissions.'}
        </Text>
      ) : null}
      <Button label={label} icon="qr-code" disabled={paused} onPress={() => void start()} />
      {open ? (
        <Scanner
          hint={hint}
          onClose={() => setOpen(false)}
          onScanned={(data) => {
            setOpen(false);
            onScanned(data);
          }}
        />
      ) : null}
    </View>
  );
}

function Scanner({ hint, onClose, onScanned }: { hint: string; onClose: () => void; onScanned: (data: string) => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const size = Math.round(Math.min(width * 0.72, height * 0.4, 320));
  // The camera can report the same code several times before the screen closes.
  const seen = useRef(false);
  // Out of sight: close, so the camera never stays on and nothing covers the app lock.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') onClose();
    });
    return () => sub.remove();
  }, [onClose]);
  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.fill}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (seen.current) return;
            seen.current = true;
            onScanned(data);
          }}
        />
        <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close the camera" hitSlop={12} onPress={onClose} style={styles.close}>
            <Ionicons name="close" size={26} color="#FFFFFF" />
          </Pressable>
        </View>
        <View style={[styles.frame, { width: size, height: size }]} />
        <View style={styles.hint}>
          <Text variant="bodyStrong" align="center" style={styles.white}>
            {hint}
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  ask: { gap: space.md },
  fill: { flex: 1, backgroundColor: '#000' },
  top: { paddingHorizontal: space.lg, paddingBottom: space.md, alignItems: 'flex-end' },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  frame: { alignSelf: 'center', borderRadius: radius.lg, borderWidth: 4, borderColor: '#FFFFFF' },
  hint: { alignSelf: 'center', marginTop: space.lg, marginHorizontal: space.xl, padding: space.md, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.6)' },
  white: { color: '#FFFFFF' },
});
