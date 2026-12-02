const rgb = (name) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: Object.fromEntries([50,100,200,300,400,500,600,700,800,900,950].map(n => [n, rgb(`primary-${n}`)])),
        coral: Object.fromEntries([50,100,200,300,400,500,600,700].map(n => [n, rgb(`coral-${n}`)])),
        brand: {
          indigo: rgb('primary-600'),
          deep: rgb('primary-900'),
          coral: rgb('coral-500'),
          orange: rgb('coral-500'),
          navy: rgb('navy'),
          slate: rgb('ink-secondary'),
        },
        surface: rgb('surface'), canvas: rgb('canvas'), line: rgb('line'),
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Noto Sans Devanagari', 'Inter', 'sans-serif'],
      },
      boxShadow: { xs: 'var(--shadow-xs)', sm: 'var(--shadow-sm)', card: 'var(--shadow-card)', float: 'var(--shadow-float)', glow: 'var(--shadow-glow)' },
      borderRadius: { card: 'var(--radius-card)' },
      maxWidth: { site: '80rem' },
    },
  },
  plugins: [],
}
