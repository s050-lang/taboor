/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FAFAFA',
        ink: '#1C1917',
        pine: { DEFAULT: '#EA580C', dark: '#C2410C', soft: '#FFEDD5' },
        saffron: { DEFAULT: '#FBBF24', soft: '#FEF3C7' },
        line: '#E7E5E4',
        danger: '#B3402F',
      },
      fontFamily: {
        sans: ['var(--font-tajawal)', 'system-ui', 'sans-serif'],
        display: ['var(--font-kufi)', 'var(--font-tajawal)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
