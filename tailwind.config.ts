import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        tg: {
          bg: '#0B0F0E',
          surface: '#121816',
          surface2: '#1A211E',
          border: '#1E2623',
          borderStrong: '#2F3A36',
          text: '#E9E4D8',
          textSecondary: '#A9B2AD',
          textMuted: '#8F9A94',
          mint: '#7CF2C0',
          coral: '#FF5A3C',
          amber: '#F2B84B',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        card: '20px',
        inner: '14px',
        pill: '9999px',
      },
    },
  },
  plugins: [],
};

export default config;
