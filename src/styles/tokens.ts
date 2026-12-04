/**
 * LangRoom Design System Tokens — Ocean Teal, Cerulean, Ice Sky & Sunlit Cream
 */

export const colors = {
  primary: {
    DEFAULT: "#086288",
    50: "#F0F8FE",
    100: "#DCF0FC",
    200: "#BCE4FC",
    300: "#97D7FF",
    400: "#6EB6E2",
    500: "#4D8DBA",
    600: "#086288",
    700: "#064E6D",
    800: "#053B54",
    900: "#042A3D",
  },
  accent: {
    DEFAULT: "#4D8DBA",
    50: "#F0F8FE",
    100: "#DCF0FC",
    300: "#97D7FF",
    500: "#4D8DBA",
    600: "#086288",
  },
  cream: {
    DEFAULT: "#FFEFC4",
    soft: "#FFF8E3",
  },
  warning: {
    DEFAULT: "#F59E0B",
    50: "#FFFDF6",
    500: "#F59E0B",
  },
  danger: {
    DEFAULT: "#EF4444",
    50: "#FEF2F2",
    500: "#EF4444",
  },
  neutral: {
    50: "#F4F9FD",
    100: "#E7F2F9",
    200: "#CFE4F2",
    300: "#97D7FF",
    400: "#4D8DBA",
    500: "#356B8D",
    600: "#086288",
    700: "#072B40",
    800: "#051F2E",
    900: "#03141E",
    950: "#020D14",
  },
} as const;

export const radii = {
  button: "14px",
  card: "22px",
  sheet: "28px",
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
    sans: ["Plus Jakarta Sans", "-apple-system", "sans-serif"],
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
