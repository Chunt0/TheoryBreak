import { describe, expect, test } from 'bun:test';
import { mod, N, noteName, pc } from '../src/client/theory/core';
import { CHORD_TYPES } from '../src/client/theory/chords';
import { CHORD_SCALES } from '../src/client/theory/chordScale';
import { CHORD_GROUPS, chordRoot, scalesFor } from '../src/client/simple/scaleFinderLogic';

const ids = (type: string) => scalesFor(N('C'), type).map((s) => s.id);

describe('Chord finder', () => {
  test('offers every chord type once', () => {
    expect(CHORD_GROUPS.flatMap((g) => g.ids).sort()).toEqual(CHORD_TYPES.map((c) => c.id).sort());
  });

  test('every chord has scales, with the usual ones first', () => {
    for (const c of CHORD_TYPES) {
      const found = ids(c.id);
      expect(found.length).toBeGreaterThan(0);
      expect(new Set(found).size).toBe(found.length);
      const usual = (CHORD_SCALES[c.id] ?? []).map((u) => u.scale);
      expect(found.slice(0, usual.length)).toEqual(usual);
    }
  });

  test('scales that belong, and scales that do not', () => {
    for (const s of ['mixolydian', 'lydian_dom', 'altered', 'dim_hw', 'whole_tone', 'phrygian_dominant', 'blues', 'major_pent.6']) expect(ids('dom7')).toContain(s);
    for (const s of ['major', 'dorian', 'melodic_minor']) expect(ids('dom7')).not.toContain(s);
    for (const s of ['dorian', 'minor', 'phrygian', 'minor_pent', 'blues', 'minor_pent.2', 'minor_pent.7']) expect(ids('min7')).toContain(s);
    for (const s of ['dim_hw', 'locrian', 'mixolydian']) expect(ids('min7')).not.toContain(s);
    expect(ids('maj7')).toEqual(expect.arrayContaining(['major', 'lydian', 'major_pent', 'major_pent.2', 'major_pent.7']));
    expect(ids('dim7')).toEqual(['dim_wh', 'ultralocrian']);
    expect(ids('7alt')).toEqual(['altered', 'major_pent.6']);
  });

  test('names and pitches agree in every key', () => {
    for (const c of CHORD_TYPES) for (let p = 0; p < 12; p++) {
      const root = chordRoot(p, c.id);
      expect(pc(root)).toBe(p);
      for (const s of scalesFor(root, c.id)) {
        expect(pc(s.root)).toBe(mod(p + s.from, 12));
        for (const t of s.tones) {
          expect(pc(t.note)).toBe(mod(p + t.semis, 12));
          expect(Math.abs(t.note.acc)).toBeLessThanOrEqual(1);
        }
      }
    }
    expect(noteName(chordRoot(1, 'min7'))).toBe('C♯');
    expect(noteName(chordRoot(1, 'maj7'))).toBe('D♭');
    expect(noteName(chordRoot(3, 'maj7'))).toBe('E♭');
  });
});
