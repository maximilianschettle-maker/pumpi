import type { Exercise, MuscleId, SportId } from '../types.ts'
import type { SportModule } from './index.ts'

/** Belastungs-Übung eines Einheiten-Moduls: nie auswählbar, trägt nur das Muskelprofil. */
function loadExercise(sport: SportId, name: string, primary: MuscleId[], secondary: MuscleId[]): Exercise {
  return {
    id: `aktiv-${sport}`,
    name: `${name} (Belastung)`,
    primaryMuscles: primary,
    secondaryMuscles: secondary,
    locations: ['home', 'gym'],
    equipment: 'bodyweight',
    type: 'compound',
    repMin: 1,
    repMax: 1,
    minutesPerSet: 0,
    isStaple: false,
    unit: 'reps',
    source: 'seed',
    sports: [sport],
    hidden: true,
  }
}

const POLE_LOAD = loadExercise('pole', 'Pole Dance', ['ruecken_lat', 'unterarme', 'core'], ['bizeps', 'ruecken_oben', 'schulter_hinten', 'schulter_seite', 'schulter_vorne', 'adduktoren'])
const DANCE_LOAD = loadExercise('tanzen', 'Tanzen', ['waden'], ['quads', 'glutes', 'core'])

export const POLE: SportModule = {
  id: 'pole',
  name: 'Pole Dance',
  kind: 'activity',
  summary: 'Kurs oder freies Training an der Stange. Du trägst Dauer und Anstrengung ein.',
  detail: 'Belastet vor allem Lat, Griff und Core. Eine Stunde bei mittlerer Anstrengung zählt wie 4 Sätze dafür (Schätzwert); der Wochenplan legt danach kein schweres Zieh-Training direkt hinterher.',
  exercises: [POLE_LOAD],
  templates: [],
  activity: { exerciseId: POLE_LOAD.id, setsPerHour: 4, defaultMinutes: 60 },
}

export const TANZEN: SportModule = {
  id: 'tanzen',
  name: 'Tanzen',
  kind: 'activity',
  summary: 'Tanzkurs, Training oder ein langer Abend auf der Tanzfläche. Du trägst Dauer und Anstrengung ein.',
  detail: 'Belastet vor allem die Waden, dazu leicht Beine und Core. Eine Stunde bei mittlerer Anstrengung zählt wie 2 Sätze Waden (Schätzwert).',
  exercises: [DANCE_LOAD],
  templates: [],
  activity: { exerciseId: DANCE_LOAD.id, setsPerHour: 2, defaultMinutes: 60 },
}
