import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { formatDate, formatTime, parseISODate, timeOf, today, toISODate, toTimestamp } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';
import { TextField } from './TextField';

type Props = {
  label: string;
  value: string | null;
  onChange: (iso: string) => void;
  placeholder?: string;
  hint?: string;
  minimumDate?: string;
  maximumDate?: string;
};

export function DateField({ label, value, onChange, placeholder = 'Tap to pick a date', hint, minimumDate, maximumDate }: Props) {
  const { c } = useTheme();
  const [iosOpen, setIosOpen] = useState(false);
  const current = value ? parseISODate(value) : minimumDate ? parseISODate(minimumDate) : new Date();
  const min = minimumDate ? parseISODate(minimumDate) : undefined;
  const max = maximumDate ? parseISODate(maximumDate) : undefined;

  if (Platform.OS === 'web') {
    // Browser preview only: native date pickers don't exist on web.
    return (
      <TextField
        label={label}
        placeholder="YYYY-MM-DD"
        defaultValue={value ?? ''}
        hint={hint}
        onChangeText={(t) => {
          if (/^\d{4}-\d{2}-\d{2}$/.test(t)) onChange(t);
        }}
      />
    );
  }

  const open = () => {
    haptic.tap();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        minimumDate: min,
        maximumDate: max,
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange(toISODate(date));
        },
      });
    } else {
      setIosOpen((o) => !o);
    }
  };

  return (
    <View style={styles.wrap}>
      <Text variant="small" tone="muted">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatDate(value, { weekday: true }) : 'not set'}`}
        accessibilityHint="Opens a date picker"
        onPress={open}
        style={({ pressed }) => [
          styles.field,
          { backgroundColor: c.surface, borderColor: value ? c.primary : c.border },
          pressed && { opacity: 0.85 },
        ]}
      >
        <Ionicons name="calendar" size={22} color={c.primary} />
        <Text variant="bodyStrong" tone={value ? 'default' : 'muted'} style={styles.flex}>
          {value ? formatDate(value, { weekday: true }) : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={c.textMuted} />
      </Pressable>
      {hint ? (
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
      {Platform.OS === 'ios' && iosOpen ? (
        <DateTimePicker
          value={current}
          mode="date"
          display="inline"
          minimumDate={min}
          maximumDate={max}
          accentColor={c.primary}
          onChange={(_, date) => {
            if (date) onChange(toISODate(date));
          }}
        />
      ) : null}
    </View>
  );
}

/** A clock time, as local 'HH:MM'. */
export function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (time: string) => void }) {
  const { c } = useTheme();
  const [iosOpen, setIosOpen] = useState(false);
  const current = new Date(toTimestamp(today(), value));
  const shown = formatTime(current.toISOString());

  if (Platform.OS === 'web') {
    return (
      <TextField
        label={label}
        placeholder="HH:MM"
        defaultValue={value}
        onChangeText={(t) => {
          if (/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) onChange(t);
        }}
      />
    );
  }

  const open = () => {
    haptic.tap();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'time',
        is24Hour: false,
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange(timeOf(date.toISOString()));
        },
      });
    } else {
      setIosOpen((o) => !o);
    }
  };

  return (
    <View style={styles.wrap}>
      <Text variant="small" tone="muted">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown}`}
        accessibilityHint="Opens a time picker"
        onPress={open}
        style={({ pressed }) => [styles.field, { backgroundColor: c.surface, borderColor: c.primary }, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name="time" size={22} color={c.primary} />
        <Text variant="bodyStrong" style={styles.flex}>
          {shown}
        </Text>
        <Ionicons name="chevron-down" size={18} color={c.textMuted} />
      </Pressable>
      {Platform.OS === 'ios' && iosOpen ? (
        <DateTimePicker
          value={current}
          mode="time"
          display="spinner"
          onChange={(_, date) => {
            if (date) onChange(timeOf(date.toISOString()));
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
  },
  flex: { flex: 1 },
});
