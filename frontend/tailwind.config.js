/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#090b10',
          900: '#0e1118',
          800: '#151924',
          700: '#1e2433',
        },
      },
    },
  },
  plugins: [],
};
