import type { SportLoadProfile } from '../types.ts'
import type { SportModule } from './index.ts'

/**
 * Sportprofile der Einheiten-Sportarten. Alle Zahlen sind Schätzwerte (Modellparameter), keine Messwerte.
 * Wer sie ändern will, ändert sie hier oder in der App unter Profil → „Werte anpassen"; die Rechenlogik
 * (src/engine/sportLoad.ts) bleibt davon unberührt. Eine neue Sportart ist ein weiteres Profil plus Modul.
 */

/**
 * Pole Dance, fortgeschrittene Anfängerin. 4,6 MET bei mittlerer Intensität nach Nicholas et al. (2019),
 * die übrigen Stufen sind geschätzt. Muskel-Faktoren biomechanisch abgeschätzt.
 */
export const POLE_PROFILE: SportLoadProfile = {
  category: 'Kraftbetontes Ganzkörpertraining: Oberkörper-Zug, Core, Griffkraft',
  met: { leicht: 3.5, mittel: 4.6, intensiv: 6.5, sehr_intensiv: 8 },
  defaultIntensity: 'mittel',
  muscles: {
    unterarme: 1,
    schulter_vorne: 0.9,
    schulter_seite: 0.9,
    schulter_hinten: 0.9,
    core: 0.9,
    ruecken_lat: 0.85,
    bizeps: 0.8,
    ruecken_oben: 0.75,
    adduktoren: 0.6,
    hueftbeuger: 0.6,
    trizeps: 0.5,
    brust: 0.4,
    unterer_ruecken: 0.4,
    glutes: 0.4,
    quads: 0.3,
    hamstrings: 0.3,
    waden: 0.2,
  },
  dimensions: {
    kraft: 0.9,
    kraftausdauer: 0.8,
    griffkraft: 1,
    koordination: 0.9,
    beweglichkeit: 0.7,
    gleichgewicht: 0.8,
    ausdauer: 0.5,
    explosivkraft: 0.4,
  },
  recoveryHours: [24, 48],
}

/** Tanzen (Kurs, Training, Tanzfläche). Alle Werte grob geschätzt, MET angelehnt an übliche Tabellenwerte. */
export const DANCE_PROFILE: SportLoadProfile = {
  category: 'Ausdauer und Koordination, vor allem Beine',
  met: { leicht: 3, mittel: 5, intensiv: 6.5, sehr_intensiv: 7.8 },
  defaultIntensity: 'mittel',
  muscles: {
    waden: 0.7,
    quads: 0.5,
    glutes: 0.5,
    core: 0.5,
    hamstrings: 0.4,
    hueftbeuger: 0.4,
    adduktoren: 0.3,
    unterer_ruecken: 0.3,
    schulter_seite: 0.15,
  },
  dimensions: {
    kraft: 0.2,
    kraftausdauer: 0.5,
    koordination: 1,
    beweglichkeit: 0.4,
    gleichgewicht: 0.7,
    ausdauer: 0.8,
    explosivkraft: 0.3,
  },
  recoveryHours: [12, 36],
}

export const POLE: SportModule = {
  id: 'pole',
  name: 'Pole Dance',
  kind: 'activity',
  summary: 'Kurs oder freies Training an der Stange. Du trägst Dauer und Intensität ein; dazu eine Figuren-Bibliothek mit Zeichnungen und eigene Workouts.',
  detail: 'Die App schätzt daraus Kalorien, Muskelbelastung (vor allem Griff, Schultern, Core, Lat) und Erholung von 24 bis 48 Stunden. Der Wochenplan legt danach kein schweres Training für diese Muskeln direkt hinterher. Die Figuren-Bibliothek hält deinen Stand je Seite und für Static und Spinning fest; die Workouts (Conditioning, Flexibility, Technik) laufen wie die von Flexibility & Mobility und zählen nur einmal.',
  exercises: [],
  templates: [],
  activity: { defaultMinutes: 60, load: POLE_PROFILE },
}

export const TANZEN: SportModule = {
  id: 'tanzen',
  name: 'Tanzen',
  kind: 'activity',
  summary: 'Tanzkurs, Training oder ein langer Abend auf der Tanzfläche. Du trägst Dauer und Intensität ein.',
  detail: 'Die App schätzt daraus Kalorien und Muskelbelastung (vor allem Waden, dazu Beine und Core).',
  exercises: [],
  templates: [],
  activity: { defaultMinutes: 60, load: DANCE_PROFILE },
}
