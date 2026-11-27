/** Configure render options and run the FFmpeg render job. */
import React, { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';

import { colors, radii } from '../config/theme';
import { useProject } from '../context/ProjectContext';
import { useSettings } from '../context/SettingsContext';
import { startJob } from '../api/endpoints';
import { describeApiError } from '../api/client';
import { useJobPolling } from '../hooks/useJobPolling';
import { RenderResolution } from '../types';
import {
  Card, ErrorBanner, PrimaryButton, ProgressBar, ScreenContainer, SectionTitle, SegmentedControl,
} from '../components';

export default function RenderingScreen() {
  const navigation = useNavigation<any>();
  const { project, refresh } = useProject();
  const { settings } = useSettings();
  const [resolution, setResolution] = useState<RenderResolution>(settings.defaultResolution);
  const [burn, setBurn] = useState(settings.burnSubtitles);
  const [keepAudio, setKeepAudio] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<number | null>(null);

  const poll = useJobPolling(jobId, {
    onDone: () => {
      setJobId(null);
      void refresh().then(() => navigation.replace('ExportResult'));
    },
    onError: (job) => {
      setJobId(null);
      setError(job.error || 'Rendering failed');
      void refresh();
    },
  });

  if (!project) {
    return (
      <ScreenContainer>
        <ErrorBanner message="No project selected." />
      </ScreenContainer>
    );
  }

  const startRender = async () => {
    setError(null);
    try {
      const job = await startJob(project.id, 'render', {
        resolution,
        burn_subtitles: burn,
        keep_original_audio: keepAudio,
      });
      setJobId(job.id);
    } catch (err) {
      setError(describeApiError(err, 'Could not start rendering'));
    }
  };

  const alreadyRendered = project.status === 'rendered' && project.result;

  return (
    <ScreenContainer>
      <SectionTitle title="Render options" />

      <Card style={styles.optionCard}>
        <Text style={styles.optionLabel}>Resolution</Text>
        <SegmentedControl
          options={[
            { label: '720p HD', value: '720p' as RenderResolution },
            { label: '1080p Full HD', value: '1080p' as RenderResolution },
          ]}
          value={resolution}
          onChange={setResolution}
        />
      </Card>

      <Card style={styles.optionCard}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.optionLabel}>Burn subtitles into video</Text>
            <Text style={styles.optionHint}>Khmer subtitles rendered with Noto Sans Khmer directly onto the frames.</Text>
          </View>
          <Switch value={burn} onValueChange={setBurn} trackColor={{ true: colors.accent, false: colors.bgSoft }} thumbColor="#fff" />
        </View>
      </Card>

      <Card style={styles.optionCard}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.optionLabel}>Keep original audio (ducked)</Text>
            <Text style={styles.optionHint}>Mixes the original soundtrack at low volume under the AI voiceover.</Text>
          </View>
          <Switch value={keepAudio} onValueChange={setKeepAudio} trackColor={{ true: colors.accent, false: colors.bgSoft }} thumbColor="#fff" />
        </View>
      </Card>

      {poll.job ? (
        <Card style={styles.progressCard}>
          <Text style={styles.progressTitle}>{poll.stage || 'Rendering...'}</Text>
          <ProgressBar value={poll.progress / 100} />
          <Text style={styles.progressPct}>{poll.progress}%</Text>
        </Card>
      ) : null}

      {error ? <ErrorBanner message={error} /> : null}

      {alreadyRendered ? (
        <Card style={styles.doneCard}>
          <Text style={styles.doneText}>This project already has a rendered export.</Text>
          <PrimaryButton title="Open export" icon="download-outline" onPress={() => navigation.replace('ExportResult')} style={{ marginTop: 10 }} />
        </Card>
      ) : null}

      <PrimaryButton
        title={poll.job ? 'Rendering...' : `Render ${resolution} MP4`}
        icon="film-outline"
        loading={poll.polling}
        disabled={poll.polling}
        onPress={startRender}
      />
      <Text style={styles.note}>
        Rendering runs on your backend with FFmpeg: dubbed audio replaces the original track and Khmer subtitles are burned in.
      </Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  optionCard: { marginBottom: 12 },
  optionLabel: { color: colors.text, fontSize: 14.5, fontWeight: '700' },
  optionHint: { color: colors.textFaint, fontSize: 12, lineHeight: 18, marginTop: 4 },
  switchRow: { flexDirection: 'row', alignItems: 'center' },
  progressCard: { marginTop: 4, marginBottom: 12 },
  progressTitle: { color: colors.text, fontSize: 13.5, marginBottom: 10 },
  progressPct: { color: colors.textFaint, fontSize: 12, marginTop: 8, textAlign: 'right' },
  doneCard: { marginBottom: 12, borderColor: colors.success },
  doneText: { color: colors.success, fontSize: 13.5, fontWeight: '600' },
  note: { color: colors.textFaint, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 12 },
});
