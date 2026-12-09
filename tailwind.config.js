/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        grund: '#0C0F14', // App-Hintergrund
        flaeche: '#151A22', // Karten
        hoch: '#1D2430', // erhöhte Fläche (Chips, Tasten)
        rand: '#283241',
        schrift: '#E2E7EE',
        gedimmt: '#8C96A6',
        akzent: '#F97316',
        gruen: '#22C55E',
        gelb: '#EAB308',
        rot: '#EF4444',
      },
      fontFamily: {
        sans: ['system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
