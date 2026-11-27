/** Pipeline step list with done/active/idle/error states. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../config/theme';

export type StepState = 'done' | 'active' | 'idle' | 'error';

export interface Step {
  key: string;
  label: string;
  state: StepState;
}

const ICONS: Record<StepState, keyof typeof Ionicons.glyphMap> = {
  done: 'checkmark-circle',
  active: 'sync-circle',
  idle: 'ellipse-outline',
  error: 'alert-circle',
};

const COLORS: Record<StepState, string> = {
  done: colors.success,
  active: colors.accent,
  idle: colors.textFaint,
  error: colors.danger,
};

export function StepIndicator({ steps }: { steps: Step[] }) {
  return (
    <View>
      {steps.map((step, i) => (
        <View key={step.key} style={styles.row}>
          <View style={styles.rail}>
            <Ionicons name={ICONS[step.state]} size={20} color={COLORS[step.state]} />
            {i < steps.length - 1 ? <View style={[styles.line, i === steps.length - 2 && styles.lineLast]} /> : null}
          </View>
          <Text style={[styles.label, step.state === 'active' && styles.labelActive, step.state === 'done' && styles.labelDone]}>
            {step.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', minHeight: 34 },
  rail: { width: 24, alignItems: 'center' },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 2 },
  lineLast: { backgroundColor: colors.accent },
  label: { flex: 1, color: colors.textFaint, fontSize: 14, marginLeft: 12, marginTop: 2 },
  labelActive: { color: colors.accent, fontWeight: '700' },
  labelDone: { color: colors.text },
});
