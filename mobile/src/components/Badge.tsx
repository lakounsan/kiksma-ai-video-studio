/** Status badge with automatic color mapping for the project pipeline. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../config/theme';
import { ProjectStatus } from '../types';

const STATUS_STYLE: Record<ProjectStatus, { bg: string; fg: string; label: string }> = {
  uploaded: { bg: colors.cardAlt, fg: colors.textDim, label: 'Uploaded' },
  transcribing: { bg: colors.warningSoft, fg: colors.warning, label: 'Transcribing' },
  transcribed: { bg: colors.accentSoft, fg: colors.accent, label: 'Transcribed' },
  translating: { bg: colors.warningSoft, fg: colors.warning, label: 'Translating' },
  translated: { bg: colors.accentSoft, fg: colors.accent, label: 'Translated' },
  dubbing: { bg: colors.warningSoft, fg: colors.warning, label: 'Voicing' },
  dubbed: { bg: colors.accentSoft, fg: colors.accent, label: 'Voiced' },
  rendering: { bg: colors.warningSoft, fg: colors.warning, label: 'Rendering' },
  rendered: { bg: colors.successSoft, fg: colors.success, label: 'Ready' },
  failed: { bg: colors.dangerSoft, fg: colors.danger, label: 'Failed' },
};

export function statusLabel(status: ProjectStatus): string {
  return STATUS_STYLE[status]?.label ?? status;
}

interface Props {
  status: ProjectStatus;
}

export function Badge({ status }: Props) {
  const style = STATUS_STYLE[status] ?? STATUS_STYLE.uploaded;
  return (
    <View style={[styles.pill, { backgroundColor: style.bg }]}>
      <Text style={[styles.text, { color: style.fg }]}>{style.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  text: { fontSize: 11, fontWeight: '700' },
});
