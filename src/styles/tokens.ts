/**
 * LangRoom Design System Design Tokens
 * Spec Reference: Master Prompt §9.1
 */

export const colors = {
  primary: {
    DEFAULT: "#4F46E5", // Indigo
    50: "#EEF2FF",
    100: "#E0E7FF",
    200: "#C7D2FE",
    300: "#A5B4FC",
    400: "#818CF8",
    500: "#6366F1",
    600: "#4F46E5",
    700: "#4338CA",
    800: "#3730A3",
    900: "#312E81",
  },
  accent: {
    DEFAULT: "#22C55E", // Emerald (live / active microphone)
    50: "#ECFDF5",
    100: "#D1FAE5",
    500: "#22C55E",
    600: "#16A34A",
  },
  warning: {
    DEFAULT: "#F59E0B", // Amber
    50: "#FFFBEB",
    500: "#F59E0B",
  },
  danger: {
    DEFAULT: "#EF4444", // Red
    50: "#FEF2F2",
    500: "#EF4444",
  },
  neutral: {
    50: "#F8FAFC",
    100: "#F1F5F9",
    200: "#E2E8F0",
    300: "#CBD5E1",
    400: "#94A3B8",
    500: "#64748B",
    600: "#475569",
    700: "#334155",
    800: "#1E293B",
    900: "#0F172A",
    950: "#020617",
  },
} as const;

export const radii = {
  button: "12px",
  card: "16px",
  sheet: "24px",
  full: "9999px",
} as const;

export const motion = {
  spring: {
    stiffness: 300,
    damping: 30,
  },
  gentle: {
    stiffness: 200,
    damping: 25,
  },
} as const;

export const typography = {
  fontFamily: {
    sans: ["Inter", "Plus Jakarta Sans", "-apple-system", "sans-serif"],
  },
  fontSize: {
    caption: ["12px", { lineHeight: "16px" }],
    bodySm: ["14px", { lineHeight: "20px" }],
    body: ["16px", { lineHeight: "24px" }],
    headingSm: ["20px", { lineHeight: "28px", fontWeight: "600" }],
    heading: ["24px", { lineHeight: "32px", fontWeight: "700" }],
    display: ["30px", { lineHeight: "36px", fontWeight: "800" }],
  },
} as const;
