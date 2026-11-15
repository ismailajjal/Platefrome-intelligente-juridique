/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        ui: ["Tajawal", "system-ui", "sans-serif"],
        legal: ["Amiri", "Traditional Arabic", "serif"],
      },
      colors: {
        ink: { 950: "#06130E", 900: "#0A2E24", 800: "#0F3D31", 700: "#14503F", 600: "#1B6650" },
        gold: { DEFAULT: "#B08A2E", light: "#D9BC6A", dark: "#8A6A1C" },
        seal: "#C1272D",
        paper: "#F1F4F1",
      },
      keyframes: {
        shimmer: { "100%": { transform: "translateX(-100%)" } },
      },
      animation: { shimmer: "shimmer 1.6s infinite" },
    },
  },
  plugins: [],
};