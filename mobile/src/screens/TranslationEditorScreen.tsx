/** Edit the Khmer translation line by line with live timestamps. */
import React, { useState } from 'react';
import { Alert, FlatList, Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { colors, radii } from '../config/theme';
import { useProject } from '../context/ProjectContext';
import { patchSegment, startJob } from '../api/endpoints';
import { describeApiError } from '../api/client';
import { useJobPolling } from '../hooks/useJobPolling';
import { SubtitleSegment } from '../types';
import { formatTimeRange } from '../utils/format';
import { buildSrt } from '../utils/srt';
import {
  Card, EmptyState, ErrorBanner, PrimaryButton, ProgressBar, ScreenContainer, TextField,
} from '../components';

export default function TranslationEditorScreen() {
  const navigation = useNavigation<any>();
  const { project, refresh } = useProject();
  const [editing, setEditing] = useState<SubtitleSegment | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<number | null>(null);

  const poll = useJobPolling(jobId, {
    onDone: () => {
      setJobId(null);
      void refresh();
    },
    onError: (job) => {
      setJobId(null);
      setError(job.error || 'Translation failed');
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

  const segments = project.segments ?? [];
  const translatedCount = segments.filter((s) => (s.translated_text || '').trim()).length;
  const allTranslated = segments.length > 0 && translatedCount === segments.length;

  const openEditor = (segment: SubtitleSegment) => {
    setDraft(segment.translated_text ?? '');
    setEditing(segment);
  };

  const save = async () => {
    if (!editing || !project) return;
    setSaving(true);
    try {
      await patchSegment(project.id, editing.id, draft.trim() || null);
      setEditing(null);
      await refresh();
    } catch (err) {
      Alert.alert('Save failed', describeApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const clearTranslation = async () => {
    if (!editing || !project) return;
    setSaving(true);
    try {
      await patchSegment(project.id, editing.id, null);
      setEditing(null);
      await refresh();
    } catch (err) {
      Alert.alert('Update failed', describeApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const translateRemaining = async () => {
    setError(null);
    try {
      const job = await startJob(project.id, 'translate');
      setJobId(job.id);
    } catch (err) {
      setError(describeApiError(err, 'Could not start translation'));
    }
  };

  const renderItem = ({ item }: { item: SubtitleSegment }) => {
    const translated = (item.translated_text || '').trim();
    return (
      <Card style={styles.segCard} onPress={() => openEditor(item)}>
        <View style={styles.segHeader}>
          <View style={styles.index}><Text style={styles.indexText}>{item.index + 1}</Text></View>
          <Text style={styles.time}>{formatTimeRange(item.start, item.end)}</Text>
          <Ionicons name="create-outline" size={16} color={colors.accent} />
        </View>
        <Text style={styles.source} numberOfLines={2}>{item.source_text}</Text>
        {translated ? (
          <Text style={styles.khmer}>{item.translated_text}</Text>
        ) : (
          <Text style={styles.missing}>Tap to write the Khmer translation</Text>
        )}
      </Card>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenContainer scroll={false} style={{ flex: 1 }}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryText}>
            {translatedCount}/{segments.length} translated
          </Text>
          <Text
            style={styles.srtLink}
            onPress={() => {
              Alert.alert('SRT preview', buildSrt(segments).slice(0, 800) || 'Nothing to export yet');
            }}
          >
            Preview SRT
          </Text>
        </View>
        <ProgressBar value={segments.length ? translatedCount / segments.length : 0} />

        {error ? <ErrorBanner message={error} /> : null}
        {poll.job ? <Text style={styles.jobStage}>{poll.stage || 'Translating...'} ({poll.progress}%)</Text> : null}

        {segments.length === 0 ? (
          <EmptyState
            icon="language-outline"
            title="No transcript yet"
            hint="Run transcription and translation on the Video Editor screen first."
            actionTitle="Back to editor"
            onAction={() => navigation.goBack()}
          />
        ) : (
          <FlatList
            data={segments}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderItem}
            contentContainerStyle={{ paddingVertical: 14, paddingBottom: 120 }}
            showsVerticalScrollIndicator={false}
          />
        )}
      </ScreenContainer>

      <View style={styles.bottomBar}>
        {allTranslated ? (
          <PrimaryButton title="Continue to AI Voices" icon="arrow-forward" onPress={() => navigation.navigate('VoiceSelection')} />
        ) : (
          <PrimaryButton
            title={translatedCount === 0 ? 'Translate all with AI' : `Translate remaining ${segments.length - translatedCount} lines`}
            icon="language-outline"
            loading={poll.polling}
            disabled={poll.polling}
            onPress={translateRemaining}
          />
        )}
      </View>

      <Modal visible={editing !== null} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Edit Khmer subtitle</Text>
            {editing ? (
              <>
                <Text style={styles.modalTime}>{formatTimeRange(editing.start, editing.end)}</Text>
                <Text style={styles.modalSource}>{editing.source_text}</Text>
                <TextField
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="ខ្លឹមសារខ្មែរ..."
                  multiline
                  style={{ marginBottom: 16 }}
                />
                <View style={styles.modalActions}>
                  <PrimaryButton title="Clear" variant="danger" onPress={clearTranslation} style={{ flex: 1, marginRight: 8 }} />
                  <PrimaryButton title="Cancel" variant="outline" onPress={() => setEditing(null)} style={{ flex: 1, marginRight: 8 }} />
                  <PrimaryButton title="Save" onPress={save} loading={saving} style={{ flex: 1.4 }} />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, marginTop: 4 },
  summaryText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  srtLink: { color: colors.accent, fontSize: 12.5, fontWeight: '600' },
  jobStage: { color: colors.accent, fontSize: 12.5, marginTop: 10 },
  segCard: { marginBottom: 10 },
  segHeader: { flexDirection: 'row', alignItems: 'center' },
  index: {
    width: 24, height: 24, borderRadius: 8, backgroundColor: colors.accentSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  indexText: { color: colors.accent, fontSize: 11, fontWeight: '800' },
  time: { color: colors.textFaint, fontSize: 12, marginLeft: 10, flex: 1 },
  source: { color: colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 8 },
  khmer: {
    color: colors.text, fontSize: 14.5, lineHeight: 24, marginTop: 8,
    fontFamily: 'NotoSansKhmer_600SemiBold',
  },
  missing: { color: colors.textFaint, fontSize: 13, fontStyle: 'italic', marginTop: 8 },
  bottomBar: {
    position: 'absolute', left: 16, right: 16, bottom: 16,
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(4,8,20,0.8)', justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl,
    borderWidth: 1, borderColor: colors.border,
    padding: 20, paddingBottom: 34,
  },
  modalTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  modalTime: { color: colors.textFaint, fontSize: 12, marginTop: 4 },
  modalSource: { color: colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 8, marginBottom: 10 },
  modalActions: { flexDirection: 'row' },
});
