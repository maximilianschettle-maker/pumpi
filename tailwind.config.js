/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Palette „Sunlit Harbor": #0B1F3B, #123A63, #2F5F8F, #F6C445, #FFF2C6.
      // hoch und rand sind Zwischentöne daraus, die Ampelfarben sind auf das Blau abgestimmt.
      colors: {
        grund: '#0B1F3B', // App-Hintergrund
        flaeche: '#123A63', // Karten
        hoch: '#1D4A79', // erhöhte Fläche (Chips, Tasten), zwischen #123A63 und #2F5F8F
        rand: '#2F5F8F',
        schrift: '#FFF2C6',
        gedimmt: '#AFC1D6',
        akzent: '#F6C445',
        gruen: '#4ADE80',
        gelb: '#FF9F43', // Ampel-Mitte bewusst orange, damit sie sich vom gelben Akzent abhebt
        rot: '#FF7B72',
      },
      fontFamily: {
        sans: ['system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
