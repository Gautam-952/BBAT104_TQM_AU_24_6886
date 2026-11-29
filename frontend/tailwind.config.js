/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "rgb(var(--color-primary-rgb) / <alpha-value>)",
      },
      gridTemplateColumns: {
        auto: "repeat(auto-fill,minmax(220px,1fr))",
      },
    },
  },
  plugins: [],
};
