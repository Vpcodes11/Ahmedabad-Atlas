import type { Config } from 'tailwindcss';
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#07090d', 900: '#0b0f15', 850: '#0f141c', 800: '#131a24', 700: '#1b2431', 600: '#263244', 500: '#3a475b', 400: '#5d6b80', 300: '#8a96a8', 200: '#b8c1cf', 100: '#e3e8ef' },
        emerald: { 400: '#34d399', 500: '#10b981' },
        cyan: { 300: '#67e8f9', 400: '#22d3ee', 500: '#06b6d4' },
      },
      fontFamily: { sans: ['var(--font-sans)', 'system-ui', 'sans-serif'], mono: ['var(--font-mono)', 'ui-monospace', 'monospace'] },
      fontSize: { '2xs': ['10.5px', '14px'] },
    },
  },
  plugins: [],
} satisfies Config;
