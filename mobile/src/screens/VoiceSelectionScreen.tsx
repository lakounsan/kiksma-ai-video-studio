/** Browse Khmer AI voices, preview samples, then generate the voiceover. */
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { useAudioPlayer } from 'expo-audio';
import { useNavigation } from '@react-navigation/native';

import { colors, radii } from '../config/theme';
import { useProject } from '../context/ProjectContext';
import { useSettings } from '../context/SettingsContext';
import { fetchVoices, patchProject, startJob } from '../api/endpoints';
import { absoluteUrl, describeApiError } from '../api/client';
import { useJobPolling } from '../hooks/useJobPolling';
import { getSetting, setSetting } from '../utils/storage';
import { Voice } from '../types';
import {
  Card, EmptyState, ErrorBanner, PrimaryButton, ProgressBar, ScreenContainer, VoiceCard,
} from '../components';

export default function VoiceSelectionScreen() {
  const navigation = useNavigation<any>();
  const { project, refresh } = useProject();
  const { settings } = useSettings();
  const [voices, setVoices] = useState<Voice[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [rate, setRate] = useState(1.0);
  const [loading, setLoading] = useState(true);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<number | null>(null);

  const player = useAudioPlayer(null);

  const poll = useJobPolling(jobId, {
    onDone: () => {
      setJobId(null);
      void refresh().then(() => navigation.navigate('Rendering'));
    },
    onError: (job) => {
      setJobId(null);
      setError(job.error || 'Voiceover generation failed');
      void refresh();
    },
  });

  useEffect(() => {
    (async () => {
      try {
        const list = await fetchVoices('km');
        setVoices(list);
        const savedDefault = await getSetting<string>('default_voice_id');
        setSelected(project?.voice_id || savedDefault || list[0]?.id || null);
      } catch (err) {
        setError(describeApiError(err, 'Could not load voices'));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const preview = (voice: Voice) => {
    if (!voice.preview_url) return;
    if (previewingId === voice.id) {
      player.pause();
      setPreviewingId(null);
      return;
    }
    player.replace(absoluteUrl(voice.preview_url));
    player.play();
    setPreviewingId(voice.id);
    setTimeout(() => setPreviewingId((current) => (current === voice.id ? null : current)), 6000);
  };

  const generate = async () => {
    if (!project || !selected) return;
    setError(null);
    try {
      const updated = await patchProject(project.id, { voice_id: selected, speech_rate: rate });
      void setSetting('default_voice_id', selected);
      const job = await startJob(updated.id, 'tts');
      setJobId(job.id);
    } catch (err) {
      setError(describeApiError(err, 'Could not start the voiceover job'));
    }
  };

  if (!project) {
    return (
      <ScreenContainer>
        <ErrorBanner message="No project selected." />
      </ScreenContainer>
    );
  }

  const selectedVoice = voices.find((v) => v.id === selected) ?? null;
  const isMock = (selectedVoice?.provider ?? '').toLowerCase().includes('mock');

  return (
    <ScreenContainer>
      {poll.job ? (
        <Card style={styles.progressCard}>
          <Text style={styles.progressTitle}>{poll.stage || 'Generating voiceover...'}</Text>
          <ProgressBar value={poll.progress / 100} />
          <Text style={styles.progressPct}>{poll.progress}%</Text>
        </Card>
      ) : null}

      {error ? <ErrorBanner message={error} /> : null}

      {loading ? (
        <Text style={styles.loading}>Loading voices from the server...</Text>
      ) : voices.length === 0 ? (
        <EmptyState
          icon="mic-off-outline"
          title="No voices available"
          hint="The backend TTS provider has no voices for Khmer. Configure GOOGLE_TTS_API_KEY or another provider in backend/.env."
        />
      ) : (
        voices.map((voice) => (
          <VoiceCard
            key={voice.id}
            voice={voice}
            selected={selected === voice.id}
            previewing={previewingId === voice.id}
            onSelect={() => setSelected(voice.id)}
            onPreview={() => preview(voice)}
          />
        ))
      )}

      {voices.length > 0 ? (
        <Card style={styles.rateCard}>
          <Text style={styles.rateLabel}>Speaking speed - {rate.toFixed(1)}x</Text>
          <Slider
            minimumValue={0.8}
            maximumValue={1.3}
            step={0.1}
            value={rate}
            onValueChange={setRate}
            minimumTrackTintColor={colors.accent}
            maximumTrackTintColor={colors.border}
            thumbTintColor={colors.accent}
          />
          <Text style={styles.rateHint}>Applies to the generated voiceover.</Text>
        </Card>
      ) : null}

      {isMock ? (
        <Text style={styles.mockNote}>
          Mock provider active (no TTS key configured) - placeholder audio will be generated so you can test the pipeline.
        </Text>
      ) : null}

      <PrimaryButton
        title={poll.job ? 'Generating voiceover...' : 'Generate voiceover'}
        icon="mic"
        loading={poll.polling}
        disabled={poll.polling || !selected || voices.length === 0}
        onPress={generate}
      />
      <Text style={styles.note}>Voice: {selectedVoice?.name ?? '-'} - Provider: {selectedVoice?.provider ?? '-'}</Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  progressCard: { marginBottom: 14 },
  progressTitle: { color: colors.text, fontSize: 13.5, marginBottom: 10 },
  progressPct: { color: colors.textFaint, fontSize: 12, marginTop: 8, textAlign: 'right' },
  loading: { color: colors.textDim, fontSize: 13.5, textAlign: 'center', marginTop: 24 },
  rateCard: { marginTop: 6, marginBottom: 14 },
  rateLabel: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: 4 },
  rateHint: { color: colors.textFaint, fontSize: 11.5, marginTop: 4 },
  mockNote: { color: colors.warning, fontSize: 12.5, lineHeight: 18, marginBottom: 12 },
  note: { color: colors.textFaint, fontSize: 12, textAlign: 'center', marginTop: 10 },
});
