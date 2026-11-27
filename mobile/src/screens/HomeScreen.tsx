/** Home dashboard: quick actions, stats and recent projects. */
import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';

import { colors, gradients, radii } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { useProject } from '../context/ProjectContext';
import { listProjects } from '../api/endpoints';
import { Project } from '../types';
import { formatDuration, initialsOf } from '../utils/format';
import { Card, EmptyState, ProjectCard, ScreenContainer, SectionTitle } from '../components';

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { setProject, clear } = useProject();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      listProjects()
        .then((data) => active && setProjects(data))
        .catch(() => undefined)
        .finally(() => active && setLoading(false));
      return () => {
        active = false;
      };
    }, []),
  );

  const openProject = (project: Project) => {
    clear();
    setProject(project);
    navigation.navigate(project.status === 'rendered' ? 'ExportResult' : 'VideoEditor', {
      projectId: project.id,
    });
  };

  const rendered = projects.filter((p) => p.status === 'rendered').length;
  const minutes = Math.round(
    projects.reduce((sum, p) => sum + (p.duration ?? 0), 0) / 60,
  );

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View>
          <Text style={styles.greet}>សួស្តី</Text>
          <Text style={styles.name}>{user?.email ?? 'Creator'}</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initialsOf(user?.email)}</Text>
        </View>
      </View>

      <Card style={styles.hero} onPress={() => navigation.navigate('UploadVideo')}>
        <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroBg}>
          <View style={styles.heroIcon}>
            <Ionicons name="videocam" size={24} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>New Video Project</Text>
            <Text style={styles.heroSub}>Upload - Transcribe - Translate - Dub</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.8)" />
        </LinearGradient>
      </Card>

      <Card style={styles.storyCard} onPress={() => navigation.navigate('StorySummarizer')}>
        <View style={styles.storyIcon}>
          <Ionicons name="book-outline" size={20} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.storyTitle}>Summarize a Story</Text>
          <Text style={styles.storySub}>AI recap of any video, written in Khmer</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
      </Card>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{projects.length}</Text>
          <Text style={styles.statLabel}>Projects</Text>
        </View>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.success }]}>{rendered}</Text>
          <Text style={styles.statLabel}>Rendered</Text>
        </View>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.accent2 }]}>{minutes}</Text>
          <Text style={styles.statLabel}>Minutes</Text>
        </View>
      </View>

      <SectionTitle
        title="Recent Projects"
        action={
          projects.length > 0 ? (
            <Text style={styles.seeAll} onPress={() => navigation.navigate('History')}>
              See all
            </Text>
          ) : undefined
        }
      />

      {loading ? null : projects.length === 0 ? (
        <EmptyState
          icon="film-outline"
          title="No projects yet"
          hint="Create your first AI-dubbed video with the button above."
        />
      ) : (
        projects.slice(0, 3).map((project) => (
          <ProjectCard key={project.id} project={project} onPress={() => openProject(project)} />
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  greet: { color: colors.textDim, fontSize: 13, fontFamily: 'NotoSansKhmer_600SemiBold' },
  name: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 2 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.accent, fontSize: 17, fontWeight: '800' },
  hero: { padding: 0, overflow: 'hidden', marginBottom: 12 },
  heroBg: { flexDirection: 'row', alignItems: 'center', padding: 18 },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  heroTitle: { color: '#fff', fontSize: 17, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.78)', fontSize: 12, marginTop: 3 },
  storyCard: { flexDirection: 'row', alignItems: 'center' },
  storyIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  storyTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  storySub: { color: colors.textFaint, fontSize: 12, marginTop: 3 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 16 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', paddingVertical: 14 },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '800' },
  statLabel: { color: colors.textFaint, fontSize: 11.5, marginTop: 3 },
  seeAll: { color: colors.accent, fontSize: 13, fontWeight: '600' },
});
