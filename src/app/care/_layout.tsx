import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** Everything that opens on top of the tabs: visits, lists, vaccines, baby logs, journal and help. */
export default function CareLayout() {
  const { c } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.primary,
        headerTitleStyle: { fontFamily: fonts.heavy, color: c.text },
        contentStyle: { backgroundColor: c.bg },
        animation: Platform.OS === 'web' ? 'none' : 'default',
      }}
    >
      <Stack.Screen name="contractions" options={{ title: 'Contraction timer' }} />
      <Stack.Screen name="visit" options={{ title: 'Visit' }} />
      <Stack.Screen name="visit-edit" options={{ title: 'Visit details' }} />
      <Stack.Screen name="vaccine" options={{ title: 'Vaccine or test' }} />
      <Stack.Screen name="list" options={{ title: 'Checklist' }} />
      <Stack.Screen name="list-ready" options={{ title: 'Ready-made list' }} />
      <Stack.Screen name="list-item" options={{ title: 'Item' }} />
      <Stack.Screen name="baby" options={{ title: 'Baby’s details' }} />
      <Stack.Screen name="baby-log" options={{ title: 'Baby log' }} />
      <Stack.Screen name="baby-history" options={{ title: 'Baby history' }} />
      <Stack.Screen name="details" options={{ title: 'A little more?' }} />
      <Stack.Screen name="baby-reminders" options={{ title: 'Baby reminders' }} />
      <Stack.Screen name="baby-note" options={{ title: 'Baby note' }} />
      <Stack.Screen name="baby-notes" options={{ title: 'Baby notes' }} />
      <Stack.Screen name="growth" options={{ title: 'Growth' }} />
      <Stack.Screen name="growth-edit" options={{ title: 'Measurement' }} />
      <Stack.Screen name="firsts" options={{ title: 'Firsts' }} />
      <Stack.Screen name="first-edit" options={{ title: 'A happy moment' }} />
      <Stack.Screen name="doctor" options={{ title: 'For the doctor' }} />
      <Stack.Screen name="highlights" options={{ title: 'Your time together' }} />
      <Stack.Screen name="journal" options={{ title: 'Mood journal' }} />
      <Stack.Screen name="me-log" options={{ title: 'For you' }} />
      <Stack.Screen name="my-trends" options={{ title: 'My trends' }} />
      <Stack.Screen name="my-sharing" options={{ title: 'What I share' }} />
      <Stack.Screen name="journey" options={{ title: 'Journey so far' }} />
      <Stack.Screen name="pregnancy-trends" options={{ title: 'Pregnancy trends' }} />
      <Stack.Screen name="names" options={{ title: 'Names together' }} />
      <Stack.Screen name="name" options={{ title: 'Name' }} />
      <Stack.Screen name="letters" options={{ title: 'Letters to baby' }} />
      <Stack.Screen name="ready" options={{ title: 'Ready for the day' }} />
      <Stack.Screen name="contact" options={{ title: 'Who to call' }} />
      <Stack.Screen name="help" options={{ title: 'Help numbers' }} />
    </Stack>
  );
}
