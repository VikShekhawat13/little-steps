import { TextField } from './TextField';

/** Every free-text note in the app: short, with a gentle reminder to keep medical detail out. */
export const NOTE_MAX = 280;

export function NoteField({
  value,
  onChangeText,
  label = 'Note (optional)',
  placeholder = 'e.g. after lunch, lying on my left side',
}: {
  value: string;
  onChangeText: (v: string) => void;
  label?: string;
  placeholder?: string;
}) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      maxLength={NOTE_MAX}
      multiline
      hint="Keep it short. Please don’t add test results or detailed medical information."
    />
  );
}
