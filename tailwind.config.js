/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Palette „Anlauffarben": Stahl, der durch Hitze anläuft (data/20200618-IMG_9335.jpg).
      // Grundtöne sind das dunkle Stahlgrau, der Akzent das Anlauf-Blau; der ganze Verlauf
      // (Blau, Violett, Kupfer, Strohgelb) liegt als `bg-anlauf` auf den wichtigsten Tasten.
      colors: {
        grund: '#10151D', // App-Hintergrund
        flaeche: '#1A222E', // Karten
        hoch: '#26313F', // erhöhte Fläche (Chips, Tasten)
        rand: '#394758',
        schrift: '#F4E9D8', // warmes Strohweiß
        gedimmt: '#9FACBD',
        akzent: '#4AA3FF',
        gruen: '#4ADE80',
        gelb: '#FFA64D',
        rot: '#FF7B72',
      },
      backgroundImage: {
        anlauf: 'linear-gradient(100deg, #2F8CF0 0%, #4AA3FF 28%, #8C6FE0 52%, #F0894E 76%, #F6CB85 100%)',
      },
      fontFamily: {
        sans: ['system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
