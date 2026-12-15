// The chord finder on the Scales tab: every scale that can be played over a
// chord. A scale fits when it holds all the chord's notes; on a dominant the
// plain 5th may give way to ♭5 or ♯5, as players do with altered scales.

import { INTERVALS, mod, noteName, pc, practical, spellPc, transpose, type Note } from '../theory/core';
import { chordNotes, getChord } from '../theory/chords';
import { CHORD_SCALES, type ScaleChoice } from '../theory/chordScale';
import { getScale, scaleSemis, SCALES } from '../theory/scales';
import { overChord, type ScaleTone } from './chordScaleLogic';

export const CHORD_GROUPS: { title: string; ids: string[] }[] = [
  { title: 'Triads & sus', ids: ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4', 'pow'] },
  { title: 'Major', ids: ['maj6', 'maj7', '69', 'add9', 'maj9', 'maj13', 'maj7s11', 'maj9s11', 'maj7s5'] },
  { title: 'Minor', ids: ['min6', 'min7', 'm69', 'madd9', 'min9', 'min11', 'min13', 'mmaj7', 'mmaj9'] },
  { title: 'Diminished', ids: ['m7b5', 'm9b5', 'dim7'] },
  { title: 'Dominant', ids: ['dom7', 'dom9', 'dom11', 'dom13', '7sus4', '9sus4', '13sus4', '7sus4b9'] },
  { title: 'Altered dominant', ids: ['7b9', '7s9', '7s11', '7b13', '7b5', 'aug7', '9s5', '13b9', '13s11', '7b9b13', '7alt'] },
];

export type Fit = 'first' | 'more' | 'pent';
export const FIT_TITLE: Record<Fit, string> = { first: 'Start here', more: 'More colours', pent: 'Pentatonics from other notes' };

export interface FoundScale {
  id: string;
  scale: string;
  fit: Fit;
  /** the note the scale starts on: the chord's root, or another for the borrowed pentatonics */
  root: Note;
  /** that note, in semitones above the chord's root */
  from: number;
  when: string;
  /** what each note does over the chord; `semis` counts from the chord's root */
  tones: ScaleTone[];
}

const PENTS = ['major_pent', 'minor_pent'];
const SMALL = [...PENTS, 'blues'];

const semisOf = (type: string) => new Set(getChord(type).intervals.map((i) => mod(INTERVALS[i].semis, 12)));
const isDominant = (c: Set<number>) => c.has(4) && c.has(10);

/** Does a full scale (7 or 8 notes, or whole tone) hold the chord? */
function holds(type: string, scaleId: string): boolean {
  const chord = semisOf(type);
  const s = new Set(scaleSemis(scaleId));
  const dom = isDominant(chord);
  for (const p of chord) if (!s.has(p) && !(p === 7 && dom && getChord(type).optional?.includes('P5'))) return false;
  if (chord.has(3) && !chord.has(4) && s.has(4) && scaleId !== 'ultralocrian') return false; // a major 3rd spoils a minor chord
  if (chord.has(4) && !dom && s.has(3) && scaleId !== 'lydian_s2') return false; // ♯9 is a dominant sound
  if (chord.has(3) && chord.has(6) && !chord.has(7) && s.has(7)) return false; // a diminished chord keeps its ♭5
  if (chord.has(8) && !chord.has(7) && !dom && s.has(7)) return false; // a ♯5 chord has no plain 5th
  if (getChord(type).intervals.includes('d7') && s.has(10)) return false; // nor °7 a ♭7
  if (scaleId === 'bebop_dom' && !chord.has(10)) return false; // its passing 7 is there to lead past the ♭7
  return true;
}

/** The usual choices for the chords CHORD_SCALES leaves out. */
const USUAL: Record<string, ScaleChoice[]> = {
  maj: [{ scale: 'major', when: 'the I chord' }, { scale: 'mixolydian', when: 'the V chord, or rock and blues' }, { scale: 'lydian', when: 'the IV chord, or a brighter I' }, { scale: 'major_pent', when: 'nothing clashes' }],
  min: [{ scale: 'minor', when: 'the minor i or the vi' }, { scale: 'dorian', when: 'the ii, or a brighter minor' }, { scale: 'minor_pent', when: 'nothing clashes' }],
  dim: [{ scale: 'locrian', when: 'the vii° of a major key' }, { scale: 'dim_wh', when: 'whole-half from the root' }],
  aug: [{ scale: 'whole_tone', when: 'symmetrical, like the chord' }, { scale: 'lydian_aug', when: 'with a major 7th' }],
  sus2: [{ scale: 'major_pent', when: 'nothing clashes' }, { scale: 'major', when: 'in a major key' }, { scale: 'dorian', when: 'in a minor setting' }],
  sus4: [{ scale: 'mixolydian', when: 'on its way to a major chord' }, { scale: 'dorian', when: 'in a minor setting' }],
  pow: [{ scale: 'minor_pent', when: 'rock and blues' }, { scale: 'major_pent', when: 'major and country' }, { scale: 'minor', when: 'in a minor key' }, { scale: 'major', when: 'in a major key' }],
  add9: [{ scale: 'major', when: 'the I chord' }, { scale: 'lydian', when: 'the IV chord' }, { scale: 'major_pent', when: 'nothing clashes' }],
  madd9: [{ scale: 'minor', when: 'the minor i or the vi' }, { scale: 'dorian', when: 'the ii, or a brighter minor' }, { scale: 'melodic_minor', when: 'jazz minor tonic' }],
  dom11: [{ scale: 'mixolydian', when: 'IV over V: the sus dominant' }, { scale: 'dorian', when: 'in a minor setting' }],
};

/** Why you would pick a scale over a plain dominant, when the chord symbol alone doesn't say. */
const ON_DOMINANT: Record<string, string> = {
  lydian_dom: 'a dominant that doesn\'t resolve down a 5th; IV7 in a blues',
  mixolydian_b6: 'resolving to a minor chord, with a natural 9',
  phrygian_dominant: 'the V of a minor key',
  altered: 'the most pull towards the next chord; leaves out the natural 5',
  dim_hw: '♭9 and ♯9 with a natural 13',
  whole_tone: 'floating, with the 5th raised; leaves out the natural 5',
  major_pent: 'sweet, country and soul',
  minor_pent: 'the blues rub: ♭3 over the chord\'s major 3rd',
  blues: 'the blues rub, plus the ♭5 blue note',
};

const bluesy = (type: string) => ['dom7', 'dom9', 'dom13', '7s9'].includes(type);

function tonesOver(root: Note, type: string, scale: string): ScaleTone[] {
  return overChord(root, type, scale).map((t) => ({
    ...t,
    note: practical1(t.note),
    // bebop's extra note is a passing note by design
    role: scale === 'bebop_dom' && t.semis === 11 ? 'avoid' : t.role,
  }));
}
/** Double sharps and flats become plain notes; C♭ and E♯ stay. */
const practical1 = (n: Note): Note => (Math.abs(n.acc) > 1 ? practical(n) : n);

/** Every scale that fits the chord, the usual choices first. */
export function scalesFor(root: Note, type: string): FoundScale[] {
  const chord = semisOf(type);
  const dom = isDominant(chord);
  const usual = CHORD_SCALES[type] ?? USUAL[type];
  const full = SCALES.filter((s) => !SMALL.includes(s.id) && holds(type, s.id)).map((s) => s.id);
  const clear = full.map((id) => tonesOver(root, type, id));
  /** a pentatonic fits when a scale that fits already holds it, with none of its avoid notes */
  const parentOf = (pcs: number[]) => clear.findIndex((tones) => pcs.every((p) => tones.some((t) => t.semis === p && t.role !== 'avoid')));

  const small = SMALL.filter((id) => {
    if (usual.some((u) => u.scale === id)) return true;
    if (id !== 'major_pent' && bluesy(type)) return true;
    const s = scaleSemis(id === 'blues' ? 'minor_pent' : id);
    if (id !== 'major_pent' && !chord.has(3)) return false;
    if (id === 'major_pent' && chord.has(5) && !chord.has(4)) return false; // its 3rd undoes the sus
    if (!chord.has(7) && (chord.has(6) || chord.has(8)) && s.includes(7)) return false;
    return full.some((f) => s.every((p) => scaleSemis(f).includes(p)));
  });

  const avoids = (id: string) => tonesOver(root, type, id).filter((t) => t.role === 'avoid').length;
  const rest = [...full, ...small].filter((id) => !usual.some((u) => u.scale === id)).sort((a, b) => avoids(a) - avoids(b));
  const lead = usual.map((u) => u.scale);
  const found: FoundScale[] = [...lead, ...rest.filter((id) => !lead.includes(id))].map((id) => ({
    id,
    scale: id,
    fit: lead.includes(id) ? 'first' : 'more',
    root,
    from: 0,
    when: usual.find((u) => u.scale === id)?.when ?? ((dom && ON_DOMINANT[id]) || getScale(id).usage.replace(/\.$/, '')),
    tones: tonesOver(root, type, id),
  }));

  // the same five-note shape from other notes of those scales
  const pent = chord.has(3) && !chord.has(4) ? 'minor_pent' : 'major_pent';
  const shape = scaleSemis(pent);
  for (let from = 1; from < 12; from++) {
    const pcs = shape.map((s) => mod(s + from, 12));
    const i = parentOf(pcs);
    if (i < 0) continue;
    const by = (p: number) => clear[i].find((t) => t.semis === p)!;
    const start = practical(by(from).note);
    const names = getScale(pent).intervals.map((iv) => practical1(transpose(start, iv)));
    found.push({
      id: `${pent}.${from}`,
      scale: pent,
      fit: 'pent',
      root: start,
      from,
      when: `${pcs.map((p) => by(p).label).join(' ')} of the chord, out of ${noteName(root)} ${getScale(full[i]).name.replace(/ \(.*/, '')}`,
      tones: pcs.map((p, k) => ({ ...by(p), note: names[k] })),
    });
  }
  return found;
}

/** The root spelled the way this chord is usually written: C♯m7 but D♭maj7. */
export function chordRoot(rootPc: number, type: string): Note {
  const usual = rootPc === 6 ? spellPc(6, 'sharp') : spellPc(rootPc, 'flat');
  const cost = (r: Note) => chordNotes(r, type).reduce((n, x) => n + Math.abs(x.acc) + (Math.abs(x.acc) > 1 ? 3 : 0) + (pc(practical(x)) === pc(x) && practical(x).letter !== x.letter ? 2 : 0), 0);
  return [spellPc(rootPc, 'sharp'), spellPc(rootPc, 'flat')].reduce((best, r) => (cost(r) < cost(best) ? r : best), usual);
}
