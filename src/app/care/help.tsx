import { Linking, StyleSheet, View } from 'react-native';

import { Button, Card, Screen, showToast, Text } from '@/components/ui';
import { helplines } from '@/content/helplines';
import { space } from '@/theme/tokens';

export default function Help() {
  const call = (number: string) => {
    // Opens the phone's dialler with the number filled in; the person decides to press call.
    Linking.openURL(`tel:${number}`).catch(() => showToast(`Dial ${number}`, 'call'));
  };
  return (
    <Screen noTopInset>
      <Text tone="muted">In an emergency, call first and worry about the app later. These work in India and open your phone’s dialler.</Text>
      {helplines.map((h) => (
        <Card key={h.number} style={styles.card}>
          <Text variant="heading">{h.name}</Text>
          <Text tone="muted">{h.about}</Text>
          <Button label={`Call ${h.number}`} icon="call" variant={h.urgent ? 'primary' : 'secondary'} onPress={() => call(h.number)} />
          <Text variant="small" tone="muted">
            Source: {h.source}
          </Text>
        </Card>
      ))}
      <View>
        <Text variant="bodyStrong">Your own hospital and doctor</Text>
        <Text variant="small" tone="muted">
          Save their numbers in your phone’s contacts, on both phones. While you are expecting, you can also add them to Ready for the day.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: space.sm } });
