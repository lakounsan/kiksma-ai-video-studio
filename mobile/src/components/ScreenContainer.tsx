/** Screen scaffolding: dark background + optional scroll view. */
import React from 'react';
import { ScrollView, StyleSheet, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../config/theme';

interface Props {
  children: React.ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
}

export function ScreenContainer({ children, scroll = true, style }: Props) {
  const insets = useSafeAreaInsets();
  const base = [styles.root, { paddingTop: insets.top + 8 }, style];

  if (scroll) {
    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, ...base, style]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    );
  }
  return <View style={[styles.fill, ...base, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 40 },
  root: { backgroundColor: colors.bg, flexGrow: 1 },
  fill: { flex: 1, paddingHorizontal: 20, paddingBottom: 16, backgroundColor: colors.bg },
});
