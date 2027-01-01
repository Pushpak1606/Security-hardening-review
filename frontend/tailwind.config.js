/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        emerald: {
          heritage: '#123C32',
          deep: '#0C2A23',
          soft: '#1B5245',
          tint: '#E7EFEA',
        },
        gold: {
          antique: '#B28A46',
          light: '#C9A76A',
          muted: '#DFCBA2',
          tint: '#F5EFE2',
        },
        ivory: {
          DEFAULT: '#FAF8F3',
          surface: '#F4EFE4',
          border: '#E5DDD0',
        },
        charcoal: {
          DEFAULT: '#202822',
          muted: '#5A655D',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', '"Times New Roman"', 'serif'],
        sans: [
          '"Plus Jakarta Sans"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Gujarati"',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
      boxShadow: {
        heritage: '0 10px 30px -14px rgba(18, 60, 50, 0.14)',
        card: '0 2px 12px -4px rgba(32, 40, 34, 0.08)',
      },
    },
  },
  plugins: [],
}
