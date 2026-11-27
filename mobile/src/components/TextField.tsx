/** Labeled text field with optional secure entry and error line. */
import React, { useState } from 'react';
import { KeyboardTypeOptions, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';

import { colors, radii } from '../config/theme';

interface Props {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  multiline?: boolean;
  error?: string | null;
  hint?: string;
  style?: ViewStyle;
  inputStyle?: ViewStyle;
}

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize = 'none',
  multiline,
  error,
  hint,
  style,
  inputStyle,
}: Props) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secureTextEntry === true);

  return (
    <View style={[{ marginBottom: 14 }, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.box, focused && styles.boxFocused, multiline && styles.multiline, error ? styles.boxError : null]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          secureTextEntry={hidden}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={!secureTextEntry}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, multiline && styles.inputMultiline, inputStyle]}
        />
        {secureTextEntry ? (
          <Text style={styles.toggle} onPress={() => setHidden((h) => !h)}>
            {hidden ? 'Show' : 'Hide'}
          </Text>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.textDim, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSoft,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
  },
  boxFocused: { borderColor: colors.accent },
  boxError: { borderColor: colors.danger },
  multiline: { alignItems: 'flex-start' },
  input: { flex: 1, color: colors.text, fontSize: 15, paddingVertical: 14 },
  inputMultiline: { height: 110, textAlignVertical: 'top', paddingVertical: 12 },
  toggle: { color: colors.accent, fontSize: 13, fontWeight: '600', paddingVertical: 12 },
  error: { color: colors.danger, fontSize: 12, marginTop: 6 },
  hint: { color: colors.textFaint, fontSize: 12, marginTop: 6 },
});
