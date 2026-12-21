/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#07060a',
        charcoal: '#120e14',
        burgundy: {
          DEFAULT: '#43101f',
          deep: '#2a0a16',
          soft: '#5c1a2c',
        },
        cream: {
          DEFAULT: '#f3e7d3',
          warm: '#ecdcbf',
          dim: '#d9c8ab',
        },
        coral: '#ff6a55',
        flamingo: '#e07a8f',
        peach: '#ffb488',
        amber: '#ffb347',
        gold: '#f6c36a',
        ocean: '#1d5e78',
        turquoise: '#3fd0c9',
        neonred: '#ff3b4e',
        plum: '#3b1d3f',
      },
      fontFamily: {
        display: ['Anton', 'Impact', 'Haettenschweiler', 'sans-serif'],
        condensed: ['"Oswald Variable"', 'Oswald', '"Arial Narrow"', 'sans-serif'],
        editorial: ['"Playfair Display"', 'Georgia', 'serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      letterSpacing: {
        hud: '0.22em',
        wide2: '0.32em',
      },
      transitionTimingFunction: {
        cinema: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        'pulse-ring': {
          '0%': { transform: 'scale(0.6)', opacity: '0.9' },
          '100%': { transform: 'scale(2.4)', opacity: '0' },
        },
        'spin-slow': {
          to: { transform: 'rotate(360deg)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'scan-y': {
          '0%': { transform: 'translateY(-10%)', opacity: '0' },
          '15%': { opacity: '1' },
          '85%': { opacity: '1' },
          '100%': { transform: 'translateY(1100%)', opacity: '0' },
        },
        'float-y': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 2.4s cubic-bezier(0.2, 0.6, 0.3, 1) infinite',
        'spin-slow': 'spin-slow 14s linear infinite',
        shimmer: 'shimmer 2.2s linear infinite',
        'scan-y': 'scan-y 1.6s linear infinite',
        'float-y': 'float-y 3.2s ease-in-out infinite',
        marquee: 'marquee 26s linear infinite',
      },
    },
  },
  plugins: [],
};
