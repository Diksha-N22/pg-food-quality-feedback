
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      colors: {
        brand: {
          50: "#ecfdf5",
          100: "#d1fae5",
          200: "#a7f3d0",
          300: "#6ee7b7",
          400: "#34d399",
          500: "#10b981",
          600: "#0f8f68",
          700: "#0b7253",
          800: "#085c45",
          900: "#064b39",
        },
        navy: {
          50: "#eef3f9",
          100: "#d8e3f0",
          200: "#b3c7de",
          300: "#7f9dc0",
          400: "#4a6d97",
          500: "#2c4d75",
          600: "#1d3a5c",
          700: "#152c47",
          800: "#0f2136",
          900: "#0a1727",
          950: "#061120",
        },
      },
    },
  },
  plugins: [],
};
