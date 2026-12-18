import { describe, expect, it } from 'vitest'
import type { MuscleId } from '../types.ts'
import { workoutName } from './generate.ts'

const ex = (...primaryMuscles: MuscleId[]) => ({ primaryMuscles })

describe('workoutName', () => {
  it('nennt einen klaren Schwerpunkt', () => {
    expect(workoutName([ex('quads'), ex('hamstrings'), ex('glutes'), ex('core')])).toBe('Leg Day')
    expect(workoutName([ex('ruecken_lat'), ex('ruecken_oben'), ex('bizeps')])).toBe('Breites Kreuz')
  })

  it('nennt zwei Bereiche, der größere zuerst', () => {
    expect(workoutName([ex('schulter_seite'), ex('schulter_hinten'), ex('ruecken_lat'), ex('ruecken_oben'), ex('ruecken_lat'), ex('bizeps')])).toBe('V-Form')
    expect(workoutName([ex('brust'), ex('brust'), ex('trizeps'), ex('bizeps')])).toBe('Strandfigur')
  })

  it('nimmt ohne eigenen Paarnamen beide Bereiche', () => {
    expect(workoutName([ex('quads'), ex('glutes'), ex('brust'), ex('brust')])).toBe('Beine & Brust')
  })

  it('fasst drei Bereiche nach Bewegungsrichtung zusammen', () => {
    expect(workoutName([ex('brust'), ex('schulter_seite'), ex('trizeps')])).toBe('Push Day')
    expect(workoutName([ex('ruecken_lat'), ex('schulter_hinten'), ex('bizeps')])).toBe('Pull Day')
    expect(workoutName([ex('brust'), ex('ruecken_lat'), ex('schulter_seite'), ex('bizeps'), ex('core')])).toBe('T-Shirt-Füller')
  })

  it('erkennt Beine mit Oberkörper', () => {
    expect(workoutName([ex('quads'), ex('hamstrings'), ex('ruecken_lat'), ex('schulter_hinten'), ex('bizeps')])).toBe('Leg Day + Pull')
    expect(workoutName([ex('quads'), ex('waden'), ex('brust'), ex('ruecken_lat'), ex('schulter_seite'), ex('bizeps')])).toBe('Rundumschlag')
  })
})
