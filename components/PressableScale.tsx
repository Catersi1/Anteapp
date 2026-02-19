import React, { useRef } from "react";
import { Pressable, Animated, StyleSheet, ViewStyle } from "react-native";

const SCALE_ACTIVE = 0.97;

export function PressableScale({
  children,
  style,
  onPress,
  onLongPress,
  disabled,
  ...rest
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: SCALE_ACTIVE,
      useNativeDriver: true,
      speed: 50,
      bounciness: 0,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      style={({ pressed }) => [styles.hitSlop, style]}
      {...rest}
    >
      <Animated.View style={[{ transform: [{ scale: disabled ? 1 : scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hitSlop: { minHeight: 48 },
});
