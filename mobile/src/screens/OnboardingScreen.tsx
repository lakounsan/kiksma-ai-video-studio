/** Three-page onboarding carousel with dots and skip. */
import React, { useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';

import { colors, gradients, radii } from '../config/theme';
import { markOnboardingDone } from '../config';
import { PrimaryButton } from '../components';

const SLIDES = [
  {
    icon: 'cloud-upload-outline' as const,
    title: 'Dub any video into Khmer',
    body: 'Upload a video and KIKSMA transcribes the speech and translates it into natural Khmer automatically.',
  },
  {
    icon: 'mic-outline' as const,
    title: 'Natural AI voices',
    body: 'Pick male or female Khmer AI voices, control the speaking speed and preview every voice before dubbing.',
  },
  {
    icon: 'download-outline' as const,
    title: 'Export anywhere',
    body: 'Render 720p or 1080p MP4 with burned-in subtitles, plus SRT files and standalone dub audio tracks.',
  },
];

export default function OnboardingScreen() {
  const navigation = useNavigation<any>();
  const [page, setPage] = useState(0);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  const finish = async () => {
    await markOnboardingDone();
    navigation.replace('Login');
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / e.nativeEvent.layoutMeasurement.width);
    setPage(Math.max(0, Math.min(SLIDES.length - 1, index)));
  };

  const next = () => {
    if (page === SLIDES.length - 1) void finish();
    else scrollRef.current?.scrollTo({ x: (page + 1) * PAGE_WIDTH, animated: true });
  };

  return (
    <View style={styles.root}>
      <Pressable style={styles.skip} onPress={finish}>
        <Text style={styles.skipText}>Skip</Text>
      </Pressable>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        style={{ flex: 1, alignSelf: 'stretch' }}
        contentContainerStyle={{ alignItems: 'center' }}
      >
        {SLIDES.map((slide) => (
          <View style={styles.page} key={slide.title}>
            <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
              <Ionicons name={slide.icon} size={40} color="#fff" />
            </LinearGradient>
            <Text style={styles.title}>{slide.title}</Text>
            <Text style={styles.body}>{slide.body}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {SLIDES.map((_, i) => (
          <View key={i} style={[styles.dot, i === page && styles.dotActive]} />
        ))}
      </View>

      <PrimaryButton
        title={page === SLIDES.length - 1 ? 'Get Started' : 'Next'}
        onPress={next}
        icon={page === SLIDES.length - 1 ? 'arrow-forward' : undefined}
        style={{ marginHorizontal: 24, alignSelf: 'stretch' }}
      />
    </View>
  );
}

const PAGE_WIDTH = 400;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingTop: 40, paddingBottom: 40 },
  skip: { position: 'absolute', top: 52, right: 24, padding: 8, zIndex: 10 },
  skipText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
  page: { width: PAGE_WIDTH, maxWidth: '100%', flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  icon: {
    width: 96,
    height: 96,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  title: { color: colors.text, fontSize: 24, fontWeight: '800', textAlign: 'center' },
  body: { color: colors.textDim, fontSize: 14.5, lineHeight: 22, textAlign: 'center', marginTop: 12 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 28 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.textFaint },
  dotActive: { width: 22, backgroundColor: colors.accent },
});
