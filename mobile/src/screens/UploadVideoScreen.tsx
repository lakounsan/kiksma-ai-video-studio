/** Upload a video from gallery or files with real upload progress. */
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { colors, radii } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { useProject } from '../context/ProjectContext';
import { uploadProject } from '../api/endpoints';
import { describeApiError } from '../api/client';
import { PickedVideo } from '../types';
import { formatDuration, formatSize } from '../utils/format';
import { Card, ErrorBanner, PrimaryButton, ProgressBar, ScreenContainer, TextField, VideoPreview } from '../components';

export default function UploadVideoScreen() {
  const navigation = useNavigation<any>();
  const { token } = useAuth();
  const { setProject } = useProject();
  const [video, setVideo] = useState<PickedVideo | null>(null);
  const [title, setTitle] = useState('');
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickFromGallery = async () => {
    setError(null);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('Photo library permission is required to pick a video.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setVideo({
        uri: asset.uri,
        name: asset.fileName || `gallery_${Date.now()}.mp4`,
        mimeType: asset.mimeType || 'video/mp4',
        size: asset.fileSize || 0,
        durationMs: asset.duration ?? undefined,
      });
      setTitle(asset.fileName?.replace(/\.[^.]+$/, '') || '');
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
        name: asset.name || `file_${Date.now()}.mp4`,
        mimeType: asset.mimeType || 'video/mp4',
        size: asset.size || 0,
      });
      setTitle(asset.name?.replace(/\.[^.]+$/, '') || '');
    } catch (err) {
      setError(describeApiError(err, 'Could not open the file manager'));
    }
  };

  const confirmClear = () => {
    Alert.alert('Remove video', 'Discard the selected video?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => { setVideo(null); setProgress(0); } },
    ]);
  };

  const startUpload = async () => {
    if (!video || !token) return;
    setError(null);
    setUploading(true);
    setProgress(0);
    try {
      const project = await uploadProject(video, (title.trim() || video.name).slice(0, 80), setProgress);
      setProject(project);
      navigation.replace('VideoEditor', { projectId: project.id });
    } catch (err) {
      setError(describeApiError(err, 'Upload failed'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <ScreenContainer>
      <Text style={styles.lead}>
        Choose a video to dub into Khmer. Uploads stream directly to your backend with live progress.
      </Text>

      {!video ? (
        <View style={styles.pickers}>
          <Card style={styles.picker} onPress={pickFromGallery}>
            <View style={styles.pickerIcon}>
              <Ionicons name="images-outline" size={22} color={colors.accent} />
            </View>
            <Text style={styles.pickerTitle}>Photo Gallery</Text>
            <Text style={styles.pickerHint}>Pick a video from your library</Text>
          </Card>
          <Card style={styles.picker} onPress={pickFromFiles}>
            <View style={styles.pickerIcon}>
              <Ionicons name="folder-open-outline" size={22} color={colors.accent2} />
            </View>
            <Text style={styles.pickerTitle}>Files</Text>
            <Text style={styles.pickerHint}>Browse the file manager</Text>
          </Card>
        </View>
      ) : (
        <>
          <VideoPreview uri={video.uri} />
          <Card style={styles.fileCard}>
            <View style={styles.fileRow}>
              <Ionicons name="document-outline" size={16} color={colors.textDim} />
              <Text style={styles.fileName} numberOfLines={1}>{video.name}</Text>
              <Pressable onPress={confirmClear} hitSlop={10} disabled={uploading}>
                <Ionicons name="close-circle" size={20} color={colors.danger} />
              </Pressable>
            </View>
            <Text style={styles.fileMeta}>
              {formatSize(video.size)}
              {video.durationMs ? `  -  ${formatDuration(video.durationMs / 1000)}` : ''}
            </Text>
          </Card>
          <TextField label="Project title (optional)" value={title} onChangeText={setTitle} placeholder="My dubbed video" />
        </>
      )}

      {error ? <ErrorBanner message={error} /> : null}

      {uploading ? (
        <Card>
          <Text style={styles.progressLabel}>Uploading... {Math.round(progress)}%</Text>
          <ProgressBar value={progress / 100} />
        </Card>
      ) : (
        <PrimaryButton
          title="Upload and create project"
          icon="cloud-upload-outline"
          disabled={!video}
          onPress={startUpload}
          style={{ marginTop: 8 }}
        />
      )}

      {!token ? <Text style={styles.hint}>Log in first to upload videos.</Text> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { color: colors.textDim, fontSize: 13.5, lineHeight: 20, marginBottom: 16 },
  pickers: { flexDirection: 'row', gap: 12 },
  picker: { flex: 1, alignItems: 'center', paddingVertical: 22 },
  pickerIcon: {
    width: 50,
    height: 50,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  pickerTitle: { color: colors.text, fontSize: 14.5, fontWeight: '700' },
  pickerHint: { color: colors.textFaint, fontSize: 11.5, marginTop: 4, textAlign: 'center' },
  fileCard: { marginTop: 12 },
  fileRow: { flexDirection: 'row', alignItems: 'center' },
  fileName: { color: colors.text, fontSize: 14, fontWeight: '600', flex: 1, marginHorizontal: 8 },
  fileMeta: { color: colors.textFaint, fontSize: 12, marginTop: 6 },
  progressLabel: { color: colors.text, fontSize: 13.5, marginBottom: 10 },
  hint: { color: colors.textFaint, fontSize: 12, textAlign: 'center', marginTop: 12 },
});
