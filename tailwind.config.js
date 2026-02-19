/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      fontSize: {
        base: ["1rem", { lineHeight: "1.5" }],
        lg: ["1.125rem", { lineHeight: "1.5" }],
        xl: ["1.25rem", { lineHeight: "1.4" }],
      },
      colors: {
        dark: {
          bg: "#020617",
          "bg-radial": "#0f172a",
          card: "#0b122a",
          "card-top": "#0f172a",
          border: "rgba(30, 41, 59, 0.5)",
          text: "#f1f5f9",
          muted: "#94a3b8",
        },
        accent: {
          green: "#22c55e",
          "green-glow": "rgba(34, 197, 94, 0.2)",
          red: "#dc2626",
          blue: "#3b82f6",
        },
      },
      borderRadius: {
        xl: "0.75rem",
        "2xl": "1rem",
        pill: "9999px",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(34, 197, 94, 0.1), 0 4px 14px rgba(34, 197, 94, 0.15)",
        "glow-md": "0 4px 14px rgba(34, 197, 94, 0.2)",
        inner: "inset 0 1px 0 0 rgba(255, 255, 255, 0.03)",
      },
      transitionDuration: {
        premium: "200ms",
      },
    },
  },
  plugins: [],
};
