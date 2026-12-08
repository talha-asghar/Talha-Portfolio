/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Inter Tight"', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        // Warm off-white page, near-black ink, bold colour blocks.
        page: '#f3f2ee',
        paper: '#faf9f6',
        ink: { DEFAULT: '#111111', soft: '#3a3a38' },
        muted: '#74726c',
        rail: '#d9d6cf',
        line: '#e4e1da',
        // `orchid` is the accent scale used across the app; it is now a signal red-orange.
        orchid: {
          50: '#fff2ed',
          100: '#ffe1d7',
          200: '#ffc3af',
          300: '#ff9b7e',
          400: '#f7744f',
          500: '#ef5a3c',
          600: '#d6452a',
          700: '#ad3520',
        },
        sun: '#f6d65c',
        sky: '#9ccbf2',
        tag: '#f5e43a',
      },
      boxShadow: {
        glass: '0 1px 2px rgba(17,17,17,0.04), 0 14px 34px -14px rgba(17,17,17,0.14)',
        'glass-hover': '0 1px 2px rgba(17,17,17,0.05), 0 24px 48px -18px rgba(17,17,17,0.22)',
        glow: '0 12px 24px -10px rgba(17,17,17,0.45)',
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        marquee: 'marquee 40s linear infinite',
        'marquee-up': 'marquee-up 38s linear infinite',
        'marquee-down': 'marquee-down 44s linear infinite',
      },
      keyframes: {
        float: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        'marquee-up': {
          '0%': { transform: 'translateY(0)' },
          '100%': { transform: 'translateY(-50%)' },
        },
        'marquee-down': {
          '0%': { transform: 'translateY(-50%)' },
          '100%': { transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
