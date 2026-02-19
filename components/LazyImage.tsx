import React, { useState } from "react";
import { View, Image, ImageSourcePropType, StyleSheet, ViewStyle } from "react-native";
import { Skeleton } from "@/components/Skeleton";

export function LazyImage({
  source,
  style,
  resizeMode = "cover",
  placeholder,
}: {
  source: ImageSourcePropType | { uri: string };
  style?: ViewStyle;
  resizeMode?: "cover" | "contain" | "stretch";
  placeholder?: React.ReactNode;
}) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  return (
    <View style={[styles.wrap, style]}>
      {(!loaded || error) && (
        <View style={[StyleSheet.absoluteFill, styles.placeholder]}>
          {placeholder ?? <Skeleton width="100%" height="100%" borderRadius={12} />}
        </View>
      )}
      <Image
        source={source}
        style={[styles.img, style, (!loaded || error) && styles.hidden]}
        resizeMode={resizeMode}
        onLoad={() => setLoaded(true)}
        onError={() => setError(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: "hidden" },
  img: { width: "100%", height: "100%" },
  hidden: { opacity: 0 },
  placeholder: { backgroundColor: "rgba(30, 41, 59, 0.5)" },
});
