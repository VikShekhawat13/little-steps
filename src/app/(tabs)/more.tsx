import Constants from 'expo-constants';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ProfileButton } from '@/components/Avatar';
import { ListRow, Screen, Section, showToast, Text } from '@/components/ui';
import { track } from '@/features/analytics/usage';
import { useBoot } from '@/features/app/boot';
import { emailUs } from '@/features/app/contact';
import { stageOf, useHousehold } from '@/features/household/repo';
import { FamilyCard } from '@/features/plan/FamilyCard';
import { CONTACT_EMAIL } from '@/features/privacy/notice';
import { useSettings } from '@/features/settings/store';
import { syncConfigured } from '@/sync/supabase';
import { space } from '@/theme/tokens';

/** The plan, your people, and help. Settings live in the profile (src/app/settings/index.tsx). */
export default function More() {
  const { data } = useHousehold();
  const stage = stageOf(data);
  const resetTips = useSettings((s) => s.resetTips);
  const encrypted = useBoot((s) => s.encrypted);

  return (
    <Screen>
      <View style={styles.head}>
        <ProfileButton />
        <Text variant="title">More</Text>
      </View>
      <FamilyCard />

      {syncConfigured ? (
        <Section title="Your people">
          <ListRow icon="heart-half" title="Partner" subtitle="Invite, remove, or leave this family" onPress={() => router.push('/settings/partner')} />
          <ListRow
            icon="people-circle"
            iconTone="accent"
            title="Family circle"
            subtitle="Grandparents and family follow along, read-only"
            onPress={() => router.push('/settings/circle')}
          />
        </Section>
      ) : null}

      <Section title="When you need someone">
        <ListRow icon="call" iconTone="secondary" title="Help numbers" subtitle="Emergency, ambulance, someone to talk to" onPress={() => router.push('/care/help')} />
        {stage === 'parent' || stage === 'pregnant' ? (
          <ListRow icon="people" title="Who to call" subtitle="Hospital, doctor and your own people" onPress={() => router.push('/care/ready')} />
        ) : null}
      </Section>

      <Section title="Help">
        <ListRow
          icon="person-circle"
          title="Looking for settings?"
          subtitle="Family, themes, notifications and your data are in your profile"
          onPress={() => router.push('/settings')}
        />
        <ListRow
          icon="bulb"
          iconTone="accent"
          title="Show tips again"
          subtitle="Replay the guided tips on every screen"
          onPress={async () => {
            await resetTips();
            track('tips_replayed');
            showToast('Tips will show again as you explore', 'bulb');
            router.navigate('/');
          }}
        />
        {syncConfigured ? (
          <ListRow icon="chatbubble-ellipses" iconTone="secondary" title="Suggest an idea" subtitle="Tell us what to build next" onPress={() => router.push('/settings/suggest')} />
        ) : null}
        <ListRow icon="mail" title="Write to us" subtitle={CONTACT_EMAIL} onPress={emailUs} />
      </Section>

      <Text variant="small" tone="muted" align="center">
        Little Steps {Constants.expoConfig?.version ?? ''} · {encrypted ? 'Encrypted storage on' : 'Dev build: storage not encrypted'}
        {'\n'}A diary, not medical advice. Ask your doctor or midwife.
        {'\n'}Made with care for your family 💗
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'center', gap: space.md } });
