/** Voice option row with selection radio and audio preview. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, radii } from '../config/theme';
import { Card } from './Card';
import { Voice } from '../types';

interface Props {
  voice: Voice;
  selected: boolean;
  previewing: boolean;
  onSelect: () => void;
  onPreview: () => void;
}

export function VoiceCard({ voice, selected, previewing, onSelect, onPreview }: Props) {
  return (
    <Card onPress={onSelect} style={[styles.card, selected && styles.cardSelected]}>
      <View style={[styles.avatar, { backgroundColor: voice.gender === 'male' ? 'rgba(78,124,255,0.16)' : 'rgba(124,92,252,0.16)' }]}>
        <Ionicons name={voice.gender === 'male' ? 'man' : 'woman'} size={22} color={voice.gender === 'male' ? colors.accent2 : colors.accent} />
      </View>
      <View style={styles.info}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>{voice.name}</Text>
          {selected ? <Ionicons name="checkmark-circle" size={18} color={colors.accent} /> : null}
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {voice.provider}
          {voice.note ? `  -  ${voice.note}` : ''}
        </Text>
      </View>
      {voice.preview_url ? (
        <View style={styles.previewBtn} onTouchEnd={onPreview}>
          <Ionicons name={previewing ? 'pause' : 'play'} size={16} color={colors.accent} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, borderColor: colors.border },
  cardSelected: { borderColor: colors.accent, backgroundColor: colors.cardAlt },
  avatar: { width: 42, height: 42, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, marginHorizontal: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: colors.text, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  meta: { color: colors.textFaint, fontSize: 11.5, marginTop: 3 },
  previewBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
});
