/** Story Summarizer: recap any existing project or a brand-new video in Khmer. */
import React, { useCallback, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { colors, gradients, radii } from '../config/theme';
import { summarizeProject, summarizeVideo, listProjects } from '../api/endpoints';
import { describeApiError } from '../api/client';
import { useJobPolling } from '../hooks/useJobPolling';
import { PickedVideo, Project } from '../types';
import { formatDate } from '../utils/format';
import {
  Card, EmptyState, ErrorBanner, PrimaryButton, ProgressBar, ScreenContainer, SectionTitle,
} from '../components';

export default function StorySummarizerScreen() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [video, setVideo] = useState<PickedVideo | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<number | null>(null);

  const poll = useJobPolling(jobId, {
    onDone: (job) => {
      setJobId(null);
      setUploadPct(null);
      const result = job.result as { summary?: string; provider?: string } | null;
      if (result?.summary) {
        setSummary(result.summary);
        setProvider(result.provider ?? null);
      } else {
        setError('The summarizer returned no content.');
      }
    },
    onError: (job) => {
      setJobId(null);
      setUploadPct(null);
      setError(job.error || 'Summarization failed');
    },
  });

  useFocusEffect(
    useCallback(() => {
      listProjects()
        .then(setProjects)
        .catch(() => undefined);
    }, []),
  );

  const pickNewVideo = async () => {
    setError(null);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('Photo library permission is required.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setVideo({
        uri: asset.uri,
        name: asset.fileName || `story_${Date.now()}.mp4`,
        mimeType: asset.mimeType || 'video/mp4',
        size: asset.fileSize || 0,
      });
    } catch (err) {
      setError(describeApiError(err, 'Could not open the gallery'));
    }
  };

  const pickFromFiles = async () => {
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'video/*', copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setVideo({
        uri: asset.uri,
        name: asset.name || `story_${Date.now()}.mp4`,
        mimeType: asset.mimeType || 'video/mp4',
        size: asset.size || 0,
      });
    } catch (err) {
      setError(describeApiError(err, 'Could not open the file manager'));
    }
  };

  const summarizeExisting = async (project: Project) => {
    setError(null);
    setSummary(null);
    try {
      const job = await summarizeProject(project.id);
      setJobId(job.id);
    } catch (err) {
      setError(describeApiError(err, 'Could not start summarization'));
    }
  };

  const summarizeNew = async () => {
    if (!video) return;
    setError(null);
    setSummary(null);
    setUploadPct(0);
    try {
      const job = await summarizeVideo(video, setUploadPct);
      setUploadPct(null);
      setJobId(job.id);
    } catch (err) {
      setUploadPct(null);
      setError(describeApiError(err, 'Could not upload the video'));
    }
  };

  const reset = () => {
    setSummary(null);
    setProvider(null);
    setVideo(null);
    setError(null);
  };

  const share = () => {
    if (!summary) return;
    Share.share({ message: summary });
  };

  if (poll.job) {
    return (
      <ScreenContainer>
        <Card style={styles.progressCard}>
          <Text style={styles.progressTitle}>{poll.stage || 'Analyzing the video...'}</Text>
          <ProgressBar value={poll.progress / 100} />
          <Text style={styles.progressPct}>{poll.progress}%</Text>
        </Card>
        {uploadPct != null ? <Text style={styles.uploadNote}>Uploading video: {uploadPct}%</Text> : null}
      </ScreenContainer>
    );
  }

  if (summary) {
    return (
      <ScreenContainer>
        <Card style={styles.storyCard}>
          <View style={styles.storyHeader}>
            <Ionicons name="book" size={18} color={colors.accent} />
            <Text style={styles.storyTitle}>Story Recap  -  សង្ខេបរឿង</Text>
          </View>
          <Text selectable style={styles.storyBody}>{summary}</Text>
          <Text style={styles.providerNote}>Generated by: {provider ?? 'AI'}</Text>
        </Card>
        <PrimaryButton title="Share recap" icon="share-social-outline" onPress={share} />
        <PrimaryButton title="Summarize another video" variant="outline" onPress={reset} style={{ marginTop: 10 }} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <Text style={styles.lead}>
        Turn any video into a Khmer story recap. Pick one of your projects or upload a new video - the AI transcribes and retells the story.
      </Text>

      {error ? <ErrorBanner message={error} /> : null}
      {uploadPct != null ? <Text style={styles.uploadNote}>Uploading video: {uploadPct}%</Text> : null}

      <SectionTitle title="From your projects" />
      {projects.length === 0 ? (
        <EmptyState icon="folder-open-outline" title="No projects yet" hint="Upload a video on Home first, or use the options below." />
      ) : (
        projects.slice(0, 4).map((project) => (
          <Card key={project.id} style={styles.projectRow} onPress={() => summarizeExisting(project)}>
            <View style={styles.projectIcon}>
              <Ionicons name="film-outline" size={17} color={colors.accent} />
            </View>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.projectTitle} numberOfLines={1}>{project.title}</Text>
              <Text style={styles.projectMeta}>{formatDate(project.updated_at)} - {project.segment_count} segments</Text>
            </View>
            <Ionicons name="sparkles-outline" size={16} color={colors.accent} />
          </Card>
        ))
      )}

      <SectionTitle title="Or a new video" />
      <View style={styles.pickers}>
        <Card style={styles.picker} onPress={pickNewVideo}>
          <Ionicons name="images-outline" size={20} color={colors.accent} />
          <Text style={styles.pickerText}>Gallery</Text>
        </Card>
        <Card style={styles.picker} onPress={pickFromFiles}>
          <Ionicons name="folder-open-outline" size={20} color={colors.accent2} />
          <Text style={styles.pickerText}>Files</Text>
        </Card>
      </View>
      {video ? (
        <Text style={styles.pickedNote} numberOfLines={1}>Selected: {video.name}</Text>
      ) : null}

      <PrimaryButton
        title="Summarize new video"
        icon="sparkles-outline"
        disabled={!video || uploadPct != null}
        onPress={summarizeNew}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { color: colors.textDim, fontSize: 13.5, lineHeight: 20, marginBottom: 8 },
  progressCard: { marginTop: 8 },
  progressTitle: { color: colors.text, fontSize: 13.5, marginBottom: 10 },
  progressPct: { color: colors.textFaint, fontSize: 12, marginTop: 8, textAlign: 'right' },
  uploadNote: { color: colors.accent2, fontSize: 12.5, marginTop: 8 },
  storyCard: { marginBottom: 14, borderColor: colors.accent },
  storyHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  storyTitle: {
    color: colors.text, fontSize: 15, fontWeight: '800', marginLeft: 8,
    fontFamily: 'NotoSansKhmer_700Bold',
  },
  storyBody: { color: colors.text, fontSize: 15, lineHeight: 26, fontFamily: 'NotoSansKhmer_400Regular' },
  providerNote: { color: colors.textFaint, fontSize: 11.5, marginTop: 14 },
  projectRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  projectIcon: {
    width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  projectTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  projectMeta: { color: colors.textFaint, fontSize: 11.5, marginTop: 2 },
  pickers: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  picker: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  pickerText: { color: colors.text, fontSize: 13.5, fontWeight: '600', marginLeft: 8 },
  pickedNote: { color: colors.textDim, fontSize: 12, marginBottom: 12 },
});
