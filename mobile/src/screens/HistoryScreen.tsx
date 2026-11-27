/** Project history with refresh, open and long-press delete. */
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { colors } from '../config/theme';
import { useProject } from '../context/ProjectContext';
import { deleteProject, listProjects } from '../api/endpoints';
import { describeApiError } from '../api/client';
import { Project } from '../types';
import { EmptyState, ErrorBanner, ProjectCard, ScreenContainer } from '../components';

export default function HistoryScreen() {
  const navigation = useNavigation<any>();
  const { setProject, clear } = useProject();
  const [projects, setProjects] = useState<Project[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      setProjects(await listProjects());
    } catch (err) {
      setError(describeApiError(err, 'Could not load your projects'));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const open = (project: Project) => {
    clear();
    setProject(project);
    navigation.navigate(project.status === 'rendered' ? 'ExportResult' : 'VideoEditor', {
      projectId: project.id,
    });
  };

  const confirmDelete = (project: Project) => {
    Alert.alert('Delete project', `Remove "${project.title}" and all of its files?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteProject(project.id);
            setProjects((prev) => prev.filter((p) => p.id !== project.id));
          } catch (err) {
            Alert.alert('Delete failed', describeApiError(err));
          }
        },
      },
    ]);
  };

  return (
    <ScreenContainer scroll={false}>
      <ErrorBanner message={error ?? ''} />
      <FlatList
        data={projects}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <ProjectCard project={item} onPress={() => open(item)} onLongPress={() => confirmDelete(item)} />}
        contentContainerStyle={{ paddingTop: 14, paddingBottom: 24, paddingHorizontal: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={colors.accent} colors={[colors.accent]} />}
        ListEmptyComponent={
          refreshing ? undefined : (
            <EmptyState
              icon="time-outline"
              title="No projects yet"
              hint="Your dubbing projects will appear here. Long-press any project to delete it."
            />
          )
        }
        showsVerticalScrollIndicator={false}
      />
    </ScreenContainer>
  );
}
