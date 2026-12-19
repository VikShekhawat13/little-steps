import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { Screen } from '@/components/ui';
import { AccountView } from '@/features/account/AccountView';
import { FamilyEnded } from '@/features/account/FamilyEnded';
import { useAccount } from '@/features/account/useAccount';
import { stageOf, useHousehold } from '@/features/household/repo';
import { roleLabel } from '@/features/people/roles';
import { useSettings } from '@/features/settings/store';
import { OpenFromNotification } from '@/features/reminders/OpenFromNotification';
import { haptic } from '@/lib/haptics';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type IconName = keyof typeof Ionicons.glyphMap;

const tabs: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Today', icon: 'home-outline', iconActive: 'home' },
  { name: 'me', title: 'Journal', icon: 'heart-outline', iconActive: 'heart' },
  // The addresses stay the same as before 0.19.0: notifications already planned on a phone still open the right place.
  { name: 'kicks', title: 'Pregnancy', icon: 'heart-outline', iconActive: 'heart' },
  { name: 'calendar', title: 'Organise', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'more', title: 'More', icon: 'grid-outline', iconActive: 'grid' },
];

const babyTab = { title: 'Baby', icon: 'happy-outline', iconActive: 'happy' } as const;

/**
 * Expecting: Today, Pregnancy, Organise, More. With a baby: Today, Mom (or Dad, or Parent), Baby, Organise, More.
 * With the pregnancy view hidden, Journal takes the second place and nothing mentions a pregnancy.
 */
function isShown(name: string, stage: ReturnType<typeof stageOf>): boolean {
  if (name === 'me') return stage === 'parent' || stage === 'paused' || stage === 'none';
  if (name === 'kicks') return stage === 'parent' || stage === 'pregnant';
  return true;
}

export default function TabsLayout() {
  const { c } = useTheme();
  const stage = stageOf(useHousehold().data);
  const account = useAccount();
  const familyEnded = useSettings((s) => s.familyEnded);
  const role = useSettings((s) => s.role);
  const skyMorning = useSettings((s) => s.skyMorning);
  const born = stage === 'parent';
  useEffect(() => {
    if (stage && born !== skyMorning) void useSettings.getState().set('skyMorning', born);
  }, [stage, born, skyMorning]);
  const shown = !born
    ? tabs
    : tabs.map((t) => (t.name === 'kicks' ? { ...t, ...babyTab } : t.name === 'me' ? { ...t, title: roleLabel(role, false) } : t));
  // Takes the place of the tabs only. A kick session or the contraction timer that is open stays open.
  if (account.phase === 'needed') {
    return (
      <Screen>
        <AccountView />
      </Screen>
    );
  }
  if (familyEnded) {
    return (
      <Screen>
        <FamilyEnded reason={familyEnded} />
      </Screen>
    );
  }
  return (
    <>
      {Platform.OS === 'web' ? null : <OpenFromNotification />}
      <Tabs
        screenListeners={() => ({
          tabPress: () => void haptic.tap(),
        })}
        screenOptions={{
          headerShown: false,
          // Typing near the bottom: the keyboard gets the space, not the tab bar.
          tabBarHideOnKeyboard: true,
          tabBarActiveTintColor: c.primary,
          tabBarInactiveTintColor: c.textMuted,
          tabBarStyle: { backgroundColor: c.tabBar, borderTopColor: c.border },
          tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 11 },
          sceneStyle: { backgroundColor: c.bg },
        }}
      >
        {shown.map((t) => (
          <Tabs.Screen
            key={t.name}
            name={t.name}
            options={{
              title: t.title,
              href: isShown(t.name, stage) ? undefined : null,
              tabBarIcon: ({ color, focused, size }) => (
                <Ionicons name={focused ? t.iconActive : t.icon} size={size} color={color as string} />
              ),
            }}
          />
        ))}
        {/* Only sends old links on to Organise. */}
        <Tabs.Screen name="lists" options={{ href: null }} />
      </Tabs>
    </>
  );
}
