export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#101214",
          900: "#17191d",
          800: "#1e2228",
          700: "#2a3038",
          600: "#3c4450",
        },
        accent: {
          200: "#e4e8ed",
          300: "#c5ced6",
          400: "#8e9bab",
          500: "#5c6d80",
          600: "#3f4e5e",
        },
      },
      fontFamily: { sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
