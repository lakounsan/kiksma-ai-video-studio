/** Export results: play, save to gallery, share video, SRT and dub audio. */
import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Directory, File, Paths } from 'expo-file-system';
import { useNavigation } from '@react-navigation/native';

import { colors, radii } from '../config/theme';
import { useProject } from '../context/ProjectContext';
import { absoluteUrl, describeApiError } from '../api/client';
import { exportSrtText } from '../api/endpoints';
import { Card, EmptyState, ErrorBanner, PrimaryButton, ScreenContainer, VideoPreview } from '../components';

type Busy = 'save' | 'share' | 'srt' | 'audio' | null;

export default function ExportResultScreen() {
  const navigation = useNavigation<any>();
  const { project, clear } = useProject();
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);

  if (!project) {
    return (
      <ScreenContainer>
        <ErrorBanner message="No project selected." />
      </ScreenContainer>
    );
  }

  const result = project.result;

  const download = async (url: string): Promise<File> => {
    return File.downloadFileAsync(absoluteUrl(url), new Directory(Paths.cache));
  };

  const saveToGallery = async () => {
    if (!result) return;
    setBusy('save');
    setError(null);
    try {
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (!perm.granted) {
        setError('Media library permission is required to save the video.');
        return;
      }
      const file = await download(result.video_url);
      await MediaLibrary.createAssetAsync(file.uri);
      Alert.alert('Saved', 'The dubbed video was saved to your photo library.');
    } catch (err) {
      setError(describeApiError(err, 'Could not save the video'));
    } finally {
      setBusy(null);
    }
  };

  const shareVideo = async () => {
    if (!result) return;
    setBusy('share');
    setError(null);
    try {
      const file = await download(result.video_url);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'video/mp4', dialogTitle: project.title });
      } else {
        await Linking.openURL(absoluteUrl(result.video_url));
      }
    } catch (err) {
      setError(describeApiError(err, 'Share failed'));
    } finally {
      setBusy(null);
    }
  };

  const downloadSrt = async () => {
    setBusy('srt');
    setError(null);
    try {
      const text = await exportSrtText(project.id);
      const file = new File(new Directory(Paths.cache), `kiksma_project_${project.id}.srt`);
      file.write(text);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'application/x-subrip', dialogTitle: 'Subtitles (SRT)' });
      }
    } catch (err) {
      setError(describeApiError(err, 'Could not export the SRT file'));
    } finally {
      setBusy(null);
    }
  };

  const downloadAudio = async () => {
    if (!result) return;
    setBusy('audio');
    setError(null);
    try {
      const file = await download(result.audio_url);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'audio/mpeg', dialogTitle: 'Dub audio (MP3)' });
      }
    } catch (err) {
      setError(describeApiError(err, 'Could not export the audio'));
    } finally {
      setBusy(null);
    }
  };

  const finish = () => {
    clear();
    navigation.popToTop();
  };

  if (!result) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="construct-outline"
          title="Nothing rendered yet"
          hint="Run the render step from the editor to produce the MP4, SRT and audio exports."
          actionTitle="Back to editor"
          onAction={() => navigation.replace('VideoEditor', { projectId: project.id })}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <VideoPreview uri={absoluteUrl(result.video_url)} height={230} />

      <Card style={styles.infoCard}>
        <Text style={styles.infoTitle}>{project.title}</Text>
        <Text style={styles.infoMeta}>
          {result.resolution.toUpperCase()}  -  {result.segments} subtitle segments  -  {result.clips_used} voiced clips
        </Text>
      </Card>

      {error ? <ErrorBanner message={error} /> : null}

      <Card style={styles.action} onPress={saveToGallery}>
        <Ionicons name="save-outline" size={20} color={colors.accent} />
        <Text style={styles.actionText}>{busy === 'save' ? 'Saving...' : 'Save video to photo library'}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Card>
      <Card style={styles.action} onPress={shareVideo}>
        <Ionicons name="share-social-outline" size={20} color={colors.accent2} />
        <Text style={styles.actionText}>{busy === 'share' ? 'Preparing...' : 'Share video'}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Card>
      <Card style={styles.action} onPress={downloadSrt}>
        <Ionicons name="document-text-outline" size={20} color={colors.success} />
        <Text style={styles.actionText}>{busy === 'srt' ? 'Preparing...' : 'Export Khmer subtitles (SRT)'}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Card>
      <Card style={styles.action} onPress={downloadAudio}>
        <Ionicons name="musical-notes-outline" size={20} color={colors.warning} />
        <Text style={styles.actionText}>{busy === 'audio' ? 'Preparing...' : 'Export dub audio (MP3)'}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Card>

      <PrimaryButton title="Done" onPress={finish} style={{ marginTop: 14 }} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  infoCard: { marginTop: 14, marginBottom: 4 },
  infoTitle: { color: colors.text, fontSize: 15.5, fontWeight: '800' },
  infoMeta: { color: colors.textFaint, fontSize: 12, marginTop: 4 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    marginTop: 10,
  },
  actionText: { color: colors.text, fontSize: 14.5, fontWeight: '600', flex: 1, marginHorizontal: 12 },
});
