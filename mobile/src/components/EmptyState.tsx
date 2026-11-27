/** Friendly empty-state placeholder with optional action. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, radii } from '../config/theme';
import { PrimaryButton } from './PrimaryButton';

interface Props {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  hint?: string;
  actionTitle?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, hint, actionTitle, onAction }: Props) {
  return (
    <View style={styles.box}>
      <View style={styles.circle}>
        <Ionicons name={icon} size={34} color={colors.textFaint} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {actionTitle && onAction ? (
        <PrimaryButton title={actionTitle} onPress={onAction} variant="outline" style={{ marginTop: 16, alignSelf: 'center', paddingHorizontal: 20 }} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24 },
  circle: {
    width: 72,
    height: 72,
    borderRadius: radii.full,
    backgroundColor: colors.bgSoft,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  hint: { color: colors.textFaint, fontSize: 13, marginTop: 6, textAlign: 'center', lineHeight: 19 },
});
