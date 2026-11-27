/** Login / Register screen wired to the real backend. */
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { colors, gradients, radii } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { describeApiError, getApiBaseUrl } from '../api/client';
import { fetchHealth } from '../api/endpoints';
import { Card, ErrorBanner, PrimaryButton, ScreenContainer, SegmentedControl, TextField } from '../components';

export default function LoginScreen() {
  const navigation = useNavigation<any>();
  const { signIn, signUp } = useAuth();
  const { settings } = useSettings();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validate = (): string | null => {
    if (!email.includes('@') || email.length < 5) return 'Enter a valid email address.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    if (mode === 'register' && password !== confirm) return 'Passwords do not match.';
    return null;
  };

  const submit = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') await signIn(email.trim(), password);
      else await signUp(email.trim(), password);
      // RootNavigator swaps to the main stack automatically via auth state.
    } catch (err) {
      setError(describeApiError(err, mode === 'login' ? 'Login failed' : 'Registration failed'));
    } finally {
      setBusy(false);
    }
  };

  const testConnection = async () => {
    try {
      const health = await fetchHealth();
      Alert.alert(
        'Server reachable',
        `${health.app} v${health.version}\nffmpeg: ${health.ffmpeg ? 'OK' : 'missing'}\nKhmer font: ${health.khmer_font ? 'OK' : 'missing'}`,
      );
    } catch (err) {
      Alert.alert('Cannot reach the server', describeApiError(err));
    }
  };

  const serverLabel = (settings.apiUrl.trim() || getApiBaseUrl()).replace(/^https?:\/\//, '');

  return (
    <ScreenContainer>
      <View style={styles.hero}>
        <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}>
          <Ionicons name="videocam" size={34} color="#fff" />
        </LinearGradient>
        <Text style={styles.brand}>KIKSMA</Text>
        <Text style={styles.tag}>AI Video Studio for Khmer creators</Text>
      </View>

      <Card>
        <SegmentedControl
          options={[
            { label: 'Log in', value: 'login' },
            { label: 'Create account', value: 'register' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <View style={{ height: 18 }} />
        <TextField label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" />
        <TextField label="Password" value={password} onChangeText={setPassword} placeholder="At least 6 characters" secureTextEntry />
        {mode === 'register' ? (
          <TextField label="Confirm password" value={confirm} onChangeText={setConfirm} placeholder="Repeat the password" secureTextEntry />
        ) : null}
        {error ? <ErrorBanner message={error} /> : null}
        <PrimaryButton title={mode === 'login' ? 'Log in' : 'Create account'} onPress={submit} loading={busy} />
        <Pressable style={styles.testBtn} onPress={testConnection}>
          <Ionicons name="server-outline" size={14} color={colors.textFaint} />
          <Text style={styles.testText}>Test server connection</Text>
        </Pressable>
      </Card>

      <Text style={styles.server}>Server: {serverLabel}</Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 30, marginBottom: 24 },
  logo: { width: 78, height: 78, borderRadius: radii.xl, alignItems: 'center', justifyContent: 'center' },
  brand: { color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: 7, marginTop: 16 },
  tag: { color: colors.textDim, fontSize: 13, marginTop: 6 },
  testBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  testText: { color: colors.textFaint, fontSize: 12.5, marginLeft: 6 },
  server: { color: colors.textFaint, fontSize: 12, textAlign: 'center', marginTop: 18 },
});
