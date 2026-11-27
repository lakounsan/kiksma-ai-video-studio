/** Smooth animated progress bar (0-1). */
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { colors, radii } from '../config/theme';

interface Props {
  value: number;
  height?: number;
}

export function ProgressBar({ value, height = 8 }: Props) {
  const anim = useRef(new Animated.Value(Math.min(1, Math.max(0, value)))).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.min(1, Math.max(0, value)),
      duration: 320,
      useNativeDriver: false,
    }).start();
  }, [value, anim]);

  const width = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={[styles.track, { height }]}>
      <Animated.View style={[styles.fill, { width }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    backgroundColor: colors.bgSoft,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    width: '100%',
  },
  fill: { height: '100%', backgroundColor: colors.accent, borderRadius: radii.full },
});
