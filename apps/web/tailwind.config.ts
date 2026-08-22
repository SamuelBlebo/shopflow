import type { Config } from 'tailwindcss';

/**
 * The one design rule that makes a dense operations screen readable:
 * machine data (money, phones, refs, quantities, times) is mono,
 * human language is sans. Everything else follows from that.
 */
export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0F241D', 2: '#1C3A30' },
        paper: '#EDF0EA',
        line: { DEFAULT: '#D7DCD2', soft: '#E7EBE3' },
        service: { DEFAULT: '#1E7A4F', soft: '#E4F1EA', deep: '#14603C' },
        gold: { DEFAULT: '#D99B1F', soft: '#FBF0D9', deep: '#8A5D00' },
        pepper: { DEFAULT: '#C0402B', soft: '#FAE6E2', deep: '#8C2718' },
        muted: '#67746B',
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'Cascadia Mono', 'Consolas', 'SF Mono', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
