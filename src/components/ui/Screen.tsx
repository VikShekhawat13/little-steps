import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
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

/** Room left between the field being typed in and the top of the keyboard. */
const ROOM = space.xl;

export function Screen({ children, header, footer, scroll = true, noTopInset }: Props) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const top = header || noTopInset ? 0 : insets.top + space.lg;
  // The navigation header above this screen, if any: the keyboard is measured from the top of the window.
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const contentRef = useRef<ComponentRef<typeof View>>(null);
  const offset = useRef(0);
  const visible = useRef(0);

  // Android apps run edge to edge, so the window no longer shrinks for the keyboard. The view below makes room,
  // and this brings the field being typed in into view once the keyboard is up.
  useEffect(() => {
    if (!scroll) return;
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => {
        const field = TextInput.State.currentlyFocusedInput?.();
        const content = contentRef.current;
        if (!field || !content || !scrollRef.current) return;
        field.measureLayout(
          content,
          (_x, y, _w, h) => {
            const bottom = y + h + ROOM;
            if (bottom > offset.current + visible.current) scrollRef.current?.scrollTo({ y: bottom - visible.current, animated: true });
            else if (y < offset.current) scrollRef.current?.scrollTo({ y: Math.max(0, y - ROOM), animated: true });
          },
          () => undefined
        );
      }, 120);
    });
    return () => sub.remove();
  }, [scroll]);

  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.content, { paddingTop: header ? 0 : top || space.lg }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onLayout={(e) => (visible.current = e.nativeEvent.layout.height)}
      onScroll={(e) => (offset.current = e.nativeEvent.contentOffset.y)}
      scrollEventThrottle={32}
    >
      <View ref={contentRef} collapsable={false} style={styles.stack}>
        {header}
        <View style={styles.stack}>{children}</View>
      </View>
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
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
      keyboardVerticalOffset={headerHeight}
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
  stack: { gap: space.lg },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
