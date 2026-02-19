import React, { createContext, useContext } from "react";
import {
  theme,
  cardStyle,
  cardStyleGlow,
  primaryButtonStyle,
  primaryButtonTextStyle,
  secondaryButtonStyle,
  secondaryButtonTextStyle,
  textBase,
  textLarge,
  textTitle,
  textMuted,
} from "@/lib/theme";

export type Theme = typeof theme;

const ThemeContext = createContext<{
  theme: Theme;
  cardStyle: typeof cardStyle;
  cardStyleGlow: typeof cardStyleGlow;
  primaryButtonStyle: typeof primaryButtonStyle;
  primaryButtonTextStyle: typeof primaryButtonTextStyle;
  secondaryButtonStyle: typeof secondaryButtonStyle;
  secondaryButtonTextStyle: typeof secondaryButtonTextStyle;
  textBase: typeof textBase;
  textLarge: typeof textLarge;
  textTitle: typeof textTitle;
  textMuted: typeof textMuted;
  /** Duration in ms for smooth transitions (e.g. Animated.timing) */
  transitionDuration: number;
} | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const value = {
    theme,
    cardStyle,
    cardStyleGlow,
    primaryButtonStyle,
    primaryButtonTextStyle,
    secondaryButtonStyle,
    secondaryButtonTextStyle,
    textBase,
    textLarge,
    textTitle,
    textMuted,
    transitionDuration: 200,
  };
  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme,
      cardStyle,
      cardStyleGlow,
      primaryButtonStyle,
      primaryButtonTextStyle,
      secondaryButtonStyle,
      secondaryButtonTextStyle,
      textBase,
      textLarge,
      textTitle,
      textMuted,
      transitionDuration: 200,
    };
  }
  return ctx;
}
