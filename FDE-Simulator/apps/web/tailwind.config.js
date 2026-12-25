/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        ivory: '#F7F5EF',
        paper: '#FFFFFF',
        charcoal: '#22252A',
        sage: '#A8B6A0',
        softblue: '#B7CBDD',
        ochre: '#D7AE78',
        navy: '#34495E',
        limeaccent: '#C5D96A',
      },
    },
  },
  plugins: [],
};
