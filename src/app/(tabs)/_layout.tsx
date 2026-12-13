import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { Screen } from '@/components/ui';
import { AccountView } from '@/features/account/AccountView';
import { useAccount } from '@/features/account/useAccount';
import { USAGE_TABS } from '@/features/analytics/events';
import { track } from '@/features/analytics/usage';
import { stageOf, useHousehold } from '@/features/household/repo';
import { OpenFromNotification } from '@/features/reminders/OpenFromNotification';
import { haptic } from '@/lib/haptics';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type IconName = keyof typeof Ionicons.glyphMap;

const tabs: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Today', icon: 'home-outline', iconActive: 'home' },
  { name: 'kicks', title: 'Kicks', icon: 'footsteps-outline', iconActive: 'footsteps' },
  { name: 'calendar', title: 'Calendar', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'lists', title: 'Lists', icon: 'checkbox-outline', iconActive: 'checkbox' },
  { name: 'more', title: 'More', icon: 'grid-outline', iconActive: 'grid' },
];

/** After the birth, the kick counter makes room for the baby. */
const babyTab = { title: 'Baby', icon: 'happy-outline', iconActive: 'happy' } as const;

export default function TabsLayout() {
  const { c } = useTheme();
  const stage = stageOf(useHousehold().data);
  const account = useAccount();
  const shown = stage === 'parent' ? tabs.map((t) => (t.name === 'kicks' ? { ...t, ...babyTab } : t)) : tabs;
  // Takes the place of the tabs only. A kick session or the contraction timer that is open stays open.
  if (account.phase === 'needed') {
    return (
      <Screen>
        <AccountView />
      </Screen>
    );
  }
  return (
    <>
      {Platform.OS === 'web' ? null : <OpenFromNotification />}
      <Tabs
        screenListeners={({ route }) => ({
          tabPress: () => void haptic.tap(),
          focus: () => {
            // The kicks / baby tab is left out on purpose: it would tell which of the two it is.
            const screen = USAGE_TABS.find((t) => t === (route.name === 'index' ? 'today' : route.name));
            if (screen) track('screen_viewed', { screen });
          },
        })}
        screenOptions={{
          headerShown: false,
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
              // No kick counter while the pregnancy view is paused.
              href: t.name === 'kicks' && (stage === 'paused' || stage === 'none') ? null : undefined,
              tabBarIcon: ({ color, focused, size }) => (
                <Ionicons name={focused ? t.iconActive : t.icon} size={size} color={color as string} />
              ),
            }}
          />
        ))}
      </Tabs>
    </>
  );
}
