import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Props = {
  children: ReactNode;
  /** Content above the scroll area (e.g. a hero header) that bleeds to the top edge. */
  header?: ReactNode;
  /** Pinned at the bottom (e.g. the main action button). */
  footer?: ReactNode;
  scroll?: boolean;
  /** Set when a tab bar or header already handles the top inset. */
  noTopInset?: boolean;
};

export function Screen({ children, header, footer, scroll = true, noTopInset }: Props) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const top = header || noTopInset ? 0 : insets.top + space.lg;

  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: header ? 0 : top || space.lg }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {header}
      <View style={header ? styles.afterHeader : undefined}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.fill, { paddingTop: top }]}>
      {header}
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.fill, { backgroundColor: c.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {body}
      {footer ? (
        <View
          style={[
            styles.footer,
            { paddingBottom: insets.bottom + space.lg, backgroundColor: c.bg, borderTopColor: c.border },
          ]}
        >
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.lg },
  afterHeader: { gap: space.lg },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
