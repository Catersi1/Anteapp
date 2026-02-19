import React from "react";
import { View, Text, StyleSheet, ViewStyle, TextStyle } from "react-native";
import { PressableScale } from "@/components/PressableScale";
import {
  theme,
  primaryButtonStyle,
  primaryButtonTextStyle,
  secondaryButtonStyle,
  secondaryButtonTextStyle,
} from "@/lib/theme";

type Variant = "primary" | "secondary";

export function ShineButton({
  onPress,
  title,
  variant = "primary",
  disabled,
  style,
  textStyle,
  leftIcon,
  rightIcon,
}: {
  onPress: () => void;
  title: string;
  variant?: Variant;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}) {
  const isPrimary = variant === "primary";
  const btnStyle = isPrimary ? primaryButtonStyle : secondaryButtonStyle;
  const txtStyle = isPrimary ? primaryButtonTextStyle : secondaryButtonTextStyle;

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      style={[btnStyle, styles.minTouch, disabled && styles.disabled, style]}
    >
      <View style={styles.content}>
        {leftIcon}
        <Text style={[txtStyle, textStyle]} numberOfLines={1}>
          {title}
        </Text>
        {rightIcon}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  minTouch: { minHeight: theme.minTouchTarget },
  content: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: theme.spacing[2] },
  disabled: { opacity: 0.6 },
});
