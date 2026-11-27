/** Video editor: pipeline control center (transcribe -> translate -> voice -> render). */
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';

import { colors, radii } from '../config/theme';
import { useProject } from '../context/ProjectContext';
import { fetchProject, startJob } from '../api/endpoints';
import { describeApiError, absoluteUrl } from '../api/client';
import { useJobPolling } from '../hooks/useJobPolling';
import { formatDuration } from '../utils/format';
import {
  Card, ErrorBanner, PrimaryButton, ProgressBar, ScreenContainer, StepIndicator, VideoPreview,
  type Step,
} from '../components';

export default function VideoEditorScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { project, setProject, refresh } = useProject();
  const [error, setError] = useState<string | null>(null);
  const [activeKind, setActiveKind] = useState<string | null>(null);

  // Accept a project id handed over from Upload/History screens.
  useEffect(() => {
    const passedId: number | undefined = route.params?.projectId;
    if (passedId && project?.id !== passedId) {
      fetchProject(passedId)
        .then((p) => setProject(p))
        .catch((err) => setError(describeApiError(err, 'Could not load the project')));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.projectId]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [project?.id]),
  );

  const [jobId, setJobId] = useState<number | null>(null);
  const poll = useJobPolling(jobId, {
    onDone: () => {
      setJobId(null);
      setActiveKind(null);
      void refresh();
    },
    onError: (job) => {
      setJobId(null);
      setActiveKind(null);
      setError(job.error || 'The job failed');
      void refresh();
    },
  });

  const launch = async (kind: 'transcribe' | 'translate') => {
    if (!project) return;
    setError(null);
    try {
      setActiveKind(kind);
      const job = await startJob(project.id, kind);
      setJobId(job.id);
    } catch (err) {
      setActiveKind(null);
      setError(describeApiError(err, `Could not start ${kind}`));
    }
  };

  if (!project) {
    return (
      <ScreenContainer>
        <ErrorBanner message="No project selected. Pick one from Home or History." />
      </ScreenContainer>
    );
  }

  const hasSegments = project.segment_count > 0;
  const allTranslated = (project.segments ?? []).length > 0
    ? (project.segments ?? []).every((s) => (s.translated_text || '').trim().length > 0)
    : false;

  const steps: Step[] = [
    { key: 'upload', label: 'Video uploaded', state: 'done' },
    {
      key: 'transcribe',
      label: 'Speech transcription (Whisper)',
      state: activeKind === 'transcribe' ? 'active' : hasSegments ? 'done' : project.status === 'failed' ? 'error' : 'idle',
    },
    {
      key: 'translate',
      label: 'Khmer translation',
      state: activeKind === 'translate' ? 'active' : allTranslated ? 'done' : hasSegments ? 'idle' : 'idle',
    },
    { key: 'voice', label: 'AI voiceover (TTS)', state: project.status === 'dubbed' ? 'done' : 'idle' },
    { key: 'render', label: 'Render and export', state: project.status === 'rendered' ? 'done' : 'idle' },
  ];

  const busy = poll.polling || activeKind !== null;

  return (
    <ScreenContainer>
      <VideoPreview uri={absoluteUrl(project.video_url)} />

      <Card style={styles.metaCard}>
        <View style={styles.metaRow}>
          <View style={styles.chip}>
            <Ionicons name="language-outline" size={13} color={colors.accent} />
            <Text style={styles.chipText}>{(project.source_lang ?? '?').toUpperCase()} detected</Text>
          </View>
          <View style={styles.chip}>
            <Ionicons name="list-outline" size={13} color={colors.accent2} />
            <Text style={styles.chipText}>{project.segment_count} segments</Text>
          </View>
          <View style={styles.chip}>
            <Ionicons name="time-outline" size={13} color={colors.success} />
            <Text style={styles.chipText}>{formatDuration(project.duration)}</Text>
          </View>
        </View>
        <View style={{ marginTop: 14 }}>
          <StepIndicator steps={steps} />
        </View>
      </Card>

      {busy && poll.job ? (
        <Card style={styles.progressCard}>
          <Text style={styles.progressTitle}>{poll.stage || 'Working...'}</Text>
          <ProgressBar value={poll.progress / 100} />
          <Text style={styles.progressPct}>{poll.progress}%</Text>
        </Card>
      ) : null}

      {error ? <ErrorBanner message={error} /> : null}

      <PrimaryButton
        title={hasSegments ? 'Re-run transcription' : 'Auto-detect language and transcribe'}
        icon="mic-outline"
        loading={activeKind === 'transcribe'}
        disabled={busy}
        onPress={() => void launch('transcribe')}
      />
      <PrimaryButton
        title="Translate to Khmer"
        icon="language-outline"
        variant="outline"
        loading={activeKind === 'translate'}
        disabled={busy || !hasSegments}
        onPress={() => void launch('translate')}
        style={{ marginTop: 10 }}
      />
      <PrimaryButton
        title="Open translation editor"
        icon="create-outline"
        variant="ghost"
        disabled={!hasSegments}
        onPress={() => navigation.navigate('TranslationEditor')}
        style={{ marginTop: 4 }}
      />
      <PrimaryButton
        title={allTranslated ? 'Choose AI voice' : 'Choose AI voice (after translation)'}
        icon="mic-circle-outline"
        variant="outline"
        disabled={!allTranslated}
        onPress={() => navigation.navigate('VoiceSelection')}
        style={{ marginTop: 10 }}
      />
      {project.status === 'rendered' && project.result ? (
        <PrimaryButton
          title="Open export"
          icon="download-outline"
          variant="ghost"
          onPress={() => navigation.navigate('ExportResult')}
          style={{ marginTop: 4 }}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  metaCard: { marginTop: 14 },
  metaRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSoft,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { color: colors.textDim, fontSize: 11.5, marginLeft: 5, fontWeight: '600' },
  progressCard: { marginTop: 14 },
  progressTitle: { color: colors.text, fontSize: 13.5, marginBottom: 10 },
  progressPct: { color: colors.textFaint, fontSize: 12, marginTop: 8, textAlign: 'right' },
});
