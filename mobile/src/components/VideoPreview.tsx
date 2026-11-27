/** Video preview surface built on expo-video. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';

import { colors, radii } from '../config/theme';

interface Props {
  uri: string | null;
  height?: number;
}

export function VideoPreview({ uri, height = 210 }: Props) {
  const player = useVideoPlayer(uri ?? null, (p) => {
    p.loop = false;
    p.muted = false;
  });

  return (
    <View style={[styles.frame, { height }]}>
      {uri ? (
        <VideoView player={player} style={styles.video} contentFit="contain" nativeControls />
      ) : (
        <View style={[styles.fallback, { height }]}>
          <Ionicons name="videocam-outline" size={34} color={colors.textFaint} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: '#050810',
    borderWidth: 1,
    borderColor: colors.border,
  },
  video: { flex: 1 },
  fallback: {
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
