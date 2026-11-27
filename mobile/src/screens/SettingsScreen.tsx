/** Settings: configurable API base URL (runtime override), backend info, defaults. */
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { colors, radii } from '../config/theme';
import { useSettings } from '../context/SettingsContext';
import { absoluteUrl, describeApiError, getApiBaseUrl } from '../api/client';
import { fetchBackendConfig, fetchHealth } from '../api/endpoints';
import { BackendConfig, HealthInfo } from '../types';
import {
  Card, PrimaryButton, ScreenContainer, SectionTitle, TextField,
} from '../components';

export default function SettingsScreen() {
  const { settings, update } = useSettings();
  const [url, setUrl] = useState(settings.apiUrl);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [config, setConfig] = useState<BackendConfig | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        setHealth(await fetchHealth());
        setConfig(await fetchBackendConfig());
      } catch {
        // offline: the banner below still shows the effective URL
      }
    })();
  }, []);

  const saveUrl = async () => {
    setSaving(true);
    try {
      const trimmed = url.trim().replace(/\/+$/, '');
      await update({ apiUrl: trimmed });
      Alert.alert('Saved', `API base URL set to:\n${trimmed || getApiBaseUrl()}`);
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    try {
      const h = await fetchHealth();
      Alert.alert(
        'Connected',
        `${h.app} v${h.version}\nffmpeg: ${h.ffmpeg ? 'OK' : 'missing'}\nKhmer font: ${h.khmer_font ? 'OK' : 'missing'}`,
      );
      setHealth(h);
    } catch (err) {
      Alert.alert('Cannot reach the server', `${describeApiError(err)}\n\nCurrent URL:\n${getApiBaseUrl()}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <ScreenContainer>
      <SectionTitle title="Backend connection" />
      <Card>
        <TextField
          label="API base URL"
          value={url}
          onChangeText={setUrl}
          placeholder={getApiBaseUrl()}
          hint="Leave empty to use the build-time EXPO_PUBLIC_API_URL. No API keys go here."
          keyboardType="url"
          autoCapitalize="none"
        />
        <View style={styles.btnRow}>
          <PrimaryButton title="Save" onPress={saveUrl} loading={saving} style={{ flex: 1, marginRight: 8 }} />
          <PrimaryButton title="Test connection" variant="outline" onPress={testConnection} loading={testing} style={{ flex: 1.3 }} />
        </View>
        <Text style={styles.effective}>Effective URL: {getApiBaseUrl()}</Text>
      </Card>

      <SectionTitle title="Backend capabilities" />
      <Card>
        <Text style={styles.capRow}>App: {health ? `${health.app} v${health.version}` : 'unknown (offline)'}</Text>
        <Text style={styles.capRow}>FFmpeg: {health ? (health.ffmpeg ? 'available' : 'NOT installed') : '?'}</Text>
        <Text style={styles.capRow}>Khmer font: {health ? (health.khmer_font ? 'installed' : 'missing') : '?'}</Text>
        {config ? (
          <>
            <Text style={styles.capRow}>TTS provider: {config.tts_provider}</Text>
            <Text style={styles.capRow}>Translation provider: {config.translation_provider}</Text>
            <Text style={styles.capRow}>Story LLM provider: {config.llm_provider}</Text>
            <Text style={styles.capRow}>Whisper model: {config.whisper_model}</Text>
            <Text style={styles.capRow}>Max upload: {config.max_upload_mb} MB</Text>
          </>
        ) : null}
        <Text style={styles.securityNote}>
          All AI provider keys live only on the server. The mobile app never stores or transmits them.
        </Text>
      </Card>

      <SectionTitle title="About" />
      <Card>
        <Text style={styles.aboutName}>KIKSMA AI Video Studio</Text>
        <Text style={styles.aboutMeta}>Version 1.0.0 - Built for Khmer creators</Text>
        <Text style={styles.aboutMeta}>
          Upload - Whisper transcription - Khmer translation - AI voices - FFmpeg render
        </Text>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  btnRow: { flexDirection: 'row', marginTop: 4 },
  effective: { color: colors.textFaint, fontSize: 11.5, marginTop: 12 },
  capRow: { color: colors.textDim, fontSize: 13, lineHeight: 22 },
  securityNote: {
    color: colors.textFaint, fontSize: 11.5, lineHeight: 17,
    marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border,
  },
  aboutName: { color: colors.text, fontSize: 15, fontWeight: '800' },
  aboutMeta: { color: colors.textFaint, fontSize: 12, lineHeight: 19, marginTop: 6 },
});
