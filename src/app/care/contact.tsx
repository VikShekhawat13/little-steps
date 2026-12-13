import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, ChipGroup, Screen, Text, TextField } from '@/components/ui';
import { addContact, CONTACT_KINDS, deleteContact, dialable, updateContact, useContacts, type Contact, type ContactKind } from '@/features/ready/repo';
import { confirm } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';

export default function ContactEdit() {
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: ContactKind }>();
  const { data } = useContacts();
  const existing = id ? data?.find((x) => x.id === id) : null;
  if (existing === undefined) return <Screen noTopInset>{data ? <Text tone="muted">This number was removed.</Text> : null}</Screen>;
  return <Form key={id ?? 'new'} existing={existing} first={kind ?? 'person'} />;
}

function Form({ existing, first }: { existing: Contact | null; first: ContactKind }) {
  const [kind, setKind] = useState<ContactKind>(existing?.kind ?? first);
  const [label, setLabel] = useState(existing?.label ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [busy, setBusy] = useState(false);
  const valid = dialable(phone) !== null;

  const save = async () => {
    setBusy(true);
    try {
      const input = { kind, label: label.trim() || CONTACT_KINDS.find((k) => k.value === kind)!.label, phone };
      if (existing) await updateContact(existing.id, input);
      else await addContact(input);
      haptic.success();
      goBackOr('/care/ready');
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!existing) return;
    const ok = await confirm({ title: `Remove ${existing.label}?`, message: 'The number is removed for both of you.', confirmLabel: 'Remove', destructive: true });
    if (!ok) return;
    await deleteContact(existing.id);
    goBackOr('/care/ready');
  };

  return (
    <Screen noTopInset footer={<Button label="Save" icon="checkmark" disabled={!valid} loading={busy} onPress={() => void save()} />}>
      <ChipGroup<ContactKind> label="Who is it?" options={CONTACT_KINDS} value={kind} onChange={(v) => v && setKind(v)} compact />
      <TextField label="Name" value={label} onChangeText={setLabel} maxLength={40} autoCapitalize="words" placeholder="e.g. Grandma" />
      <TextField
        label="Phone number"
        value={phone}
        onChangeText={setPhone}
        maxLength={24}
        keyboardType="phone-pad"
        error={phone.trim().length > 2 && !valid ? 'That doesn’t look like a phone number' : undefined}
        hint="Used only for the call button"
      />
      {existing ? <Button label="Remove" icon="trash" variant="ghost" size="md" onPress={() => void remove()} /> : null}
    </Screen>
  );
}
