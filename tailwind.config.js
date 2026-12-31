/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#050505',
        surface: '#0F0F0F',
        elevated: '#181818',
        subtle: '#242424',
        focus: '#4A4A4A',
        ink: {
          primary: '#F5F5F5',
          secondary: '#8E8E8E',
          muted: '#525252'
        }
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
};