/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        base: {
          950: '#0a0d12',
          900: '#0f1319',
          850: '#131822',
          800: '#171d29',
          700: '#212938',
          600: '#2c3648',
          500: '#3d495f',
          400: '#5c6a85',
          300: '#8b95a8',
          200: '#c2c9d6',
          100: '#e7eaf0',
        },
        accent: {
          DEFAULT: '#4f8cff',
          600: '#3f70e0',
          500: '#4f8cff',
          400: '#7aa8ff',
          300: '#a8c4ff',
        },
        good: '#2fbf71',
        warn: '#e8a13a',
        bad: '#e5484d',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.04) inset, 0 8px 24px -8px rgba(0,0,0,0.5)',
      },
    },
  },
  plugins: [],
};
