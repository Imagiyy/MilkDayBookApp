/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
        },
        credit: {
          light: '#f0fdf4',
          border: '#86efac',
          text: '#15803d',
          bg: '#16a34a',
        },
        debit: {
          light: '#fef2f2',
          border: '#fca5a5',
          text: '#b91c1c',
          bg: '#dc2626',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Noto Sans Tamil', 'sans-serif'],
      }
    },
  },
  plugins: [],
}

