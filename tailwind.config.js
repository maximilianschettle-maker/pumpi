/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Stil „Glas" (SPEC.md 11h): schwarzer Grund mit weichen Farbflecken aus dem Anlauf-Verlauf,
      // darüber durchscheinende Karten. Der volle Verlauf (`bg-anlauf`) ist Erkennungszeichen und Rahmen,
      // die warme Hälfte (`bg-warm`) gehört der einen wichtigsten Taste je Bildschirm.
      colors: {
        grund: '#0A0A0B', // App-Hintergrund
        flaeche: '#17181A', // deckende Fläche (Blätter, Pausen-Leiste)
        hoch: 'rgba(255, 255, 255, 0.10)', // erhöhte Glas-Fläche (Chips, Tasten, Balken-Spur)
        rand: 'rgba(255, 255, 255, 0.18)',
        schrift: '#FFFFFF',
        gedimmt: '#B4B9C1',
        akzent: '#F6CB85', // Strohgelb: gewählte Zustände, Hervorhebungen
        blau: '#4AA3FF', // was das aktuelle Workout zu den Wochenzielen beiträgt (Volumen-Balken)
        orange: '#F0894E', // Kennfarbe Kraftsport und Tanzen (einfache Ansicht)
        violett: '#8C6FE0', // Kennfarbe Pole Dance und Akrobatik (einfache Ansicht)
        gruen: '#4ADE80',
        gelb: '#FFA64D',
        rot: '#FF7B72',
      },
      backgroundImage: {
        anlauf: 'linear-gradient(100deg, #2F8CF0 0%, #4AA3FF 28%, #8C6FE0 52%, #F0894E 76%, #F6CB85 100%)',
        warm: 'linear-gradient(100deg, #F0894E 0%, #F6CB85 100%)',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Space Grotesk"', '"Inter Variable"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
