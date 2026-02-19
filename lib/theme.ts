/**
 * Premium dark theme — high-end field service "shiny" look.
 * Primary: vibrant green (emerald-500). Secondary: soft emerald glow on cards.
 * Background: deep slate-950. Typography: high contrast (slate-100), Inter/system.
 */

/** slate-950 */
export const background = "#020617";
/** slate-900 — card top / gradient start */
export const cardTop = "#0f172a";
/** Between slate-900 and slate-950 for flat card bg */
export const card = "#0b122a";
/** slate-800 at 50% — subtle card border */
export const cardBorder = "rgba(30, 41, 59, 0.5)";
/** Emerald-500/20 — soft glow on cards and hover */
export const glow = "rgba(34, 197, 94, 0.2)";
/** Stronger glow for completed/success */
export const cardBorderGlow = "rgba(34, 197, 94, 0.35)";
export const cardBorderGlowStrong = "rgba(34, 197, 94, 0.5)";

export const muted = "#64748b";
export const mutedForeground = "#94a3b8";
/** High contrast text — slate-100 */
export const foreground = "#f1f5f9";
export const border = "rgba(51, 65, 85, 0.6)";

/** Success, primary actions, completed — emerald-500 */
export const primary = "#22c55e";
export const primaryForeground = "#ffffff";
export const destructive = "#dc2626";
export const urgent = "#dc2626";

/** Icon sizes: lucide 24–32px, touch-friendly */
export const iconSize = 24;
export const iconSizeLarge = 32;

/** Min touch target (mobile-first) */
export const minTouchTarget = 48;

/** Spacing scale: multiples of 4 (p-4, gap-4) */
export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const;

/** Border radius: rounded-xl everywhere */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 12,
  full: 9999,
} as const;

/** Emerald glow for focus/active (shadow) */
export const focusGlow = {
  shadowColor: primary,
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.35,
  shadowRadius: 8,
  elevation: 4,
} as const;

export const theme = {
  background,
  cardTop,
  card,
  cardBorder,
  glow,
  cardBorderGlow,
  cardBorderGlowStrong,
  muted,
  mutedForeground,
  foreground,
  border,
  primary,
  primaryForeground,
  destructive,
  urgent,
  iconSize,
  iconSizeLarge,
  minTouchTarget,
  spacing,
  radius,
  focusGlow,
} as const;

/** Base card: rounded-xl (12), spacing 16, subtle border */
export const cardStyle = {
  backgroundColor: card,
  borderRadius: radius.xl,
  borderWidth: 1,
  borderColor: cardBorder,
  padding: spacing[4],
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.2,
  shadowRadius: 3,
  elevation: 2,
} as const;

/** Card with emerald glow — completed/success state */
export const cardStyleGlow = {
  ...cardStyle,
  borderColor: cardBorderGlow,
  shadowColor: primary,
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.2,
  shadowRadius: 10,
  elevation: 4,
} as const;

/** Primary button: pill-shaped, large touch target, emerald */
export const primaryButtonStyle = {
  backgroundColor: primary,
  paddingVertical: 14,
  paddingHorizontal: 24,
  borderRadius: 9999,
  minHeight: 52,
  minWidth: 140,
  alignItems: "center" as const,
  justifyContent: "center" as const,
  shadowColor: primary,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.25,
  shadowRadius: 6,
  elevation: 3,
};

export const primaryButtonTextStyle = {
  color: primaryForeground,
  fontSize: 17,
  fontWeight: "600" as const,
};

/** Secondary / outline button — pill, border only */
export const secondaryButtonStyle = {
  backgroundColor: "transparent",
  paddingVertical: 14,
  paddingHorizontal: 24,
  borderRadius: 9999,
  borderWidth: 1.5,
  borderColor: cardBorder,
  minHeight: 52,
  minWidth: 140,
  alignItems: "center" as const,
  justifyContent: "center" as const,
};

export const secondaryButtonTextStyle = {
  color: foreground,
  fontSize: 17,
  fontWeight: "600" as const,
};

/** Typography: base 16px+, high contrast */
export const textBase = { fontSize: 16, color: foreground };
export const textLarge = { fontSize: 18, color: foreground, fontWeight: "600" as const };
export const textTitle = { fontSize: 22, color: foreground, fontWeight: "700" as const };
export const textMuted = { fontSize: 14, color: mutedForeground };
