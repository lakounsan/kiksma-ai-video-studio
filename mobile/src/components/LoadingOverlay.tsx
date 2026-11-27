/** Modal loading overlay with stage text. */
import React from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';

import { colors, radii } from '../config/theme';

interface Props {
  visible: boolean;
  text?: string;
}

export function LoadingOverlay({ visible, text }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => undefined}>
      <View style={styles.backdrop}>
        <View style={styles.box}>
          <ActivityIndicator size="large" color={colors.accent} />
          {text ? <Text style={styles.text}>{text}</Text> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(4, 8, 20, 0.78)', alignItems: 'center', justifyContent: 'center' },
  box: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 28,
    paddingVertical: 24,
    alignItems: 'center',
    minWidth: 220,
  },
  text: { color: colors.text, marginTop: 14, fontSize: 14, textAlign: 'center' },
});
