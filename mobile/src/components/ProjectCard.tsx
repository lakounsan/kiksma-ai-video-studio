/** Reusable project row card for Home/History lists. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../config/theme';
import { formatDate, formatDuration } from '../utils/format';
import { Badge } from './Badge';
import { Card } from './Card';
import { Project } from '../types';

interface Props {
  project: Project;
  onPress: () => void;
  onLongPress?: () => void;
}

export function ProjectCard({ project, onPress, onLongPress }: Props) {
  return (
    <Card onPress={onPress} onLongPress={onLongPress} style={styles.card}>
      <View style={styles.iconBox}>
        <Ionicons name="film-outline" size={20} color={colors.accent} />
      </View>
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>{project.title}</Text>
        <Text style={styles.meta}>
          {formatDate(project.updated_at)}
          {project.duration ? `  -  ${formatDuration(project.duration)}` : ''}
          {project.segment_count ? `  -  ${project.segment_count} segments` : ''}
        </Text>
      </View>
      <Badge status={project.status} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1, marginHorizontal: 12 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  meta: { color: colors.textFaint, fontSize: 12, marginTop: 3 },
});
