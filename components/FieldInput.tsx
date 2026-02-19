import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TextInputProps,
  ViewStyle,
} from "react-native";
import { theme } from "@/lib/theme";

const INPUT_HEIGHT = 52;
const FOCUS_GLOW = "rgba(34, 197, 94, 0.35)";

export interface FieldInputProps extends Omit<TextInputProps, "style"> {
  label?: string;
  error?: string;
  containerStyle?: ViewStyle;
  inputStyle?: ViewStyle;
}

export function FieldInput({
  label,
  error,
  containerStyle,
  inputStyle,
  onFocus,
  onBlur,
  ...rest
}: FieldInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={theme.mutedForeground}
        style={[
          styles.input,
          focused && styles.inputFocused,
          error ? styles.inputError : undefined,
          inputStyle,
        ]}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...rest}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: theme.foreground,
    marginBottom: 8,
  },
  input: {
    height: INPUT_HEIGHT,
    minHeight: INPUT_HEIGHT,
    backgroundColor: theme.card,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: theme.cardBorder,
    paddingHorizontal: 16,
    fontSize: 17,
    color: theme.foreground,
  },
  inputFocused: {
    borderColor: theme.primary,
    shadowColor: theme.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  inputError: {
    borderColor: theme.destructive,
  },
  errorText: {
    fontSize: 14,
    color: theme.destructive,
    marginTop: 6,
    fontWeight: "500",
  },
});
