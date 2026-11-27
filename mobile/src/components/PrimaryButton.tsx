/** Primary gradient action button with loading state. */
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { colors, gradients, radii } from '../config/theme';

type Variant = 'primary' | 'outline' | 'ghost' | 'danger';

interface Props {
  title: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
}

export function PrimaryButton({ title, onPress, loading, disabled, variant = 'primary', icon, style }: Props) {
  const blocked = disabled || loading;

  if (variant === 'primary') {
    return (
      <Pressable onPress={onPress} disabled={blocked} style={({ pressed }) => [{ opacity: blocked ? 0.55 : pressed ? 0.9 : 1 }, style]}>
        <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.primary}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              {icon ? <Ionicons name={icon} size={18} color="#fff" style={{ marginRight: 8 }} /> : null}
              <Text style={styles.primaryText}>{title}</Text>
            </>
          )}
        </LinearGradient>
      </Pressable>
    );
  }

  const boxStyle: ViewStyle =
    variant === 'outline'
      ? { borderWidth: 1.5, borderColor: colors.accent, borderRadius: radii.lg, paddingVertical: 15, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' }
      : variant === 'danger'
        ? { backgroundColor: colors.dangerSoft, borderRadius: radii.lg, paddingVertical: 15, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' }
        : { paddingVertical: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' };

  const textStyle =
    variant === 'outline'
      ? { color: colors.accent, fontWeight: '700' as const, fontSize: 15, marginLeft: icon ? 8 : 0 }
      : variant === 'danger'
        ? { color: colors.danger, fontWeight: '700' as const, fontSize: 15, marginLeft: icon ? 8 : 0 }
        : { color: colors.accent, fontWeight: '600' as const, fontSize: 14, marginLeft: icon ? 8 : 0 };

  return (
    <Pressable onPress={onPress} disabled={blocked} style={({ pressed }) => [{ opacity: blocked ? 0.5 : pressed ? 0.85 : 1 }, boxStyle, style]}>
      {loading ? (
        <ActivityIndicator color={variant === 'danger' ? colors.danger : colors.accent} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={textStyle.color as string} /> : null}
          <Text style={textStyle}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  primary: {
    borderRadius: radii.lg,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
