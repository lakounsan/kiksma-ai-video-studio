/** Animated splash: brand mark while the app resolves auth state. */
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { colors, gradients, radii } from '../config/theme';
import { isOnboardingDone } from '../config';

export default function SplashScreen() {
  const scale = useRef(new Animated.Value(0.7)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const navigation = useNavigation<any>();

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 5 }),
      Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => {
      void (async () => {
        const done = await isOnboardingDone();
        navigation.replace(done ? 'Login' : 'Onboarding');
      })();
    }, 1700);
    return () => clearTimeout(timer);
  }, [navigation, opacity, scale]);

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.center, { opacity, transform: [{ scale }] }]}>
        <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}>
          <Ionicons name="videocam" size={44} color="#fff" />
        </LinearGradient>
        <Text style={styles.brand}>KIKSMA</Text>
        <Text style={styles.sub}>AI VIDEO STUDIO</Text>
        <Text style={styles.khmer}>វីដេអូ AI សម្រាប់ខ្មែរ</Text>
      </Animated.View>
      <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center' },
  logo: {
    width: 104,
    height: 104,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOpacity: 0.55,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
  },
  brand: { color: colors.text, fontSize: 32, fontWeight: '900', letterSpacing: 8, marginTop: 24 },
  sub: { color: colors.textDim, fontSize: 12, letterSpacing: 5, marginTop: 6 },
  khmer: { color: colors.accent, fontSize: 15, marginTop: 14, fontFamily: 'NotoSansKhmer_600SemiBold' },
});
