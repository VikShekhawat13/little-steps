import { StyleSheet, View } from 'react-native';

import { ChipGroup, Text } from '@/components/ui';
import { space } from '@/theme/tokens';
import { VACCINE_CHOICES, type VaccineChoice } from './welcome';

/** Which vaccine list to start with. Leaving it empty is fine. */
export function VaccinePicker({ value, onChange }: { value: VaccineChoice; onChange: (v: VaccineChoice) => void }) {
  return (
    <View style={styles.wrap}>
      <Text variant="bodyStrong">Baby’s vaccine list (optional)</Text>
      <ChipGroup label="Dates follow from the birth date" options={VACCINE_CHOICES} value={value} onChange={onChange} />
      <Text variant="small" tone="muted">
        Not sure? Ask at your clinic which one they follow. You can add or change it any time in Calendar.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: space.sm } });
