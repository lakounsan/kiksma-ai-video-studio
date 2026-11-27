/** Profile: account info, usage stats, settings and sign out. */
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { colors, gradients, radii } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { listProjects } from '../api/endpoints';
import { formatDuration } from '../utils/format';
import { initialsOf } from '../utils/format';
import { Card, PrimaryButton, ScreenContainer, SectionTitle } from '../components';

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { user, signOut } = useAuth();
  const [stats, setStats] = useState({ total: 0, rendered: 0, minutes: 0 });

  useFocusEffect(
    useCallback(() => {
      listProjects()
        .then((projects) => {
          setStats({
            total: projects.length,
            rendered: projects.filter((p) => p.status === 'rendered').length,
            minutes: Math.round(projects.reduce((sum, p) => sum + (p.duration ?? 0), 0) / 60),
          });
        })
        .catch(() => undefined);
    }, []),
  );

  const confirmSignOut = () => {
    Alert.alert('Sign out', 'You will need to log in again to access your projects.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
          <Text style={styles.avatarText}>{initialsOf(user?.email)}</Text>
        </LinearGradient>
        <Text style={styles.email}>{user?.email ?? 'Creator'}</Text>
        <View style={styles.planPill}>
          <Ionicons name="star-outline" size={12} color={colors.warning} />
          <Text style={styles.planText}>Free plan</Text>
        </View>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{stats.total}</Text>
          <Text style={styles.statLabel}>Projects</Text>
        </View>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.success }]}>{stats.rendered}</Text>
          <Text style={styles.statLabel}>Rendered</Text>
        </View>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.accent2 }]}>{stats.minutes}</Text>
          <Text style={styles.statLabel}>Minutes</Text>
        </View>
      </View>

      <SectionTitle title="Account" />
      <Card style={styles.row} onPress={() => navigation.navigate('Settings')}>
        <Ionicons name="settings-outline" size={19} color={colors.accent} />
        <Text style={styles.rowText}>Settings</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Card>
      <Card style={styles.row} onPress={() => navigation.navigate('History')}>
        <Ionicons name="time-outline" size={19} color={colors.accent2} />
        <Text style={styles.rowText}>Project history</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
      </Card>

      <SectionTitle title="Session" />
      <PrimaryButton title="Sign out" variant="danger" icon="log-out-outline" onPress={confirmSignOut} />
      <Text style={styles.note}>Member since {user?.created_at?.slice(0, 10) ?? '-'}</Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', marginTop: 12 },
  avatar: {
    width: 84, height: 84, borderRadius: radii.full,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 30, fontWeight: '900' },
  email: { color: colors.text, fontSize: 17, fontWeight: '800', marginTop: 12 },
  planPill: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.warningSoft,
    borderRadius: radii.full, paddingHorizontal: 10, paddingVertical: 5, marginTop: 8,
  },
  planText: { color: colors.warning, fontSize: 11.5, fontWeight: '700', marginLeft: 5 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 22 },
  stat: {
    flex: 1, backgroundColor: colors.card, borderRadius: radii.md,
    borderWidth: 1, borderColor: colors.border, alignItems: 'center', paddingVertical: 14,
  },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '800' },
  statLabel: { color: colors.textFaint, fontSize: 11.5, marginTop: 3 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, marginBottom: 10 },
  rowText: { color: colors.text, fontSize: 14.5, fontWeight: '600', flex: 1, marginHorizontal: 12 },
  note: { color: colors.textFaint, fontSize: 12, textAlign: 'center', marginTop: 14 },
});
