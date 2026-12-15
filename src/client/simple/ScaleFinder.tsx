// Chord finder on the Scales tab: pick any chord, see every scale that fits
// it, and hear or play each one over the chord.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { audio } from '../audio/engine';
import { input } from '../midi/input';
import { chordNotes, chordSymbol, getChord } from '../theory/chords';
import { mod, noteName } from '../theory/core';
import { getScale } from '../theory/scales';
import type { KeyMark } from '../ui/Keyboard';
import { chordVoicing, type Role } from './chordScaleLogic';
import type { Help } from './Lessons';
import { Bar, K, Listen, Pick, playBlock, playEvents, releaseFocus, setMarks, useHotkeys, useModeCleanup, usePref } from './common';
import { CHORD_GROUPS, chordRoot, FIT_TITLE, scalesFor, type Fit, type FoundScale } from './scaleFinderLogic';

const HELP: Help = {
  topics: ['core.chordscale', 'core.modes', 'core.tensions', 'core.melodic', 'core.symmetric'],
  method: [
    'A scale fits when it holds every note of the chord. The other notes decide its colour.',
    'Hold the chord and play each scale slowly over it. Land on chord tones and tensions; pass through the avoid notes.',
    'In a tune, the key narrows the list: start with the scale that shares the most notes with the key.',
  ],
};
const CHORD_CHOICES = CHORD_GROUPS.map((g) => ({
  title: g.title,
  options: g.ids.map((id) => ({ id, label: getChord(id).symbol ? `${getChord(id).symbol}  ·  ${getChord(id).name}` : getChord(id).name })),
}));
const TONE: Record<Role, KeyMark['tone']> = { root: 'root', chord: 'chord', tension: 'scale', avoid: 'wrong' };
const ROLE_WORD: Record<Role, string> = { root: 'root', chord: 'chord tone', tension: 'tension', avoid: 'avoid note: pass through it' };
const FITS: Fit[] = ['first', 'more', 'pent'];
const PCS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const nameOf = (s: FoundScale) => `${noteName(s.root)} ${getScale(s.scale).name.replace(/ \((?!natural).*\)/, '')}`;

export function ScaleFinder({ taskChips }: { taskChips: ReactNode }) {
  useModeCleanup();
  const [rootPc, setRootPc] = usePref('find.root', 0);
  const [type, setType] = usePref('find.type', 'maj7');
  const [picked, setPicked] = useState('');
  const [held, setHeld] = useState(false);

  const root = useMemo(() => chordRoot(rootPc, type), [rootPc, type]);
  const found = useMemo(() => scalesFor(root, type), [root, type]);
  const scale = found.find((s) => s.id === picked) ?? found[0];
  const voicing = useMemo(() => chordVoicing(rootPc, type), [rootPc, type]);
  const base = 60 + rootPc;

  useEffect(() => {
    input.placeRoot(base);
  }, [base]);
  useEffect(() => {
    if (held) void audio.init();
    audio.drone(held ? voicing : []);
  }, [held, voicing]);
  useEffect(() => () => audio.drone([]), []);

  // the scale on show, all the way along the keyboard
  useEffect(() => {
    const marks: Record<number, KeyMark> = {};
    for (let m = 21; m <= 108; m++) {
      const t = scale.tones.find((x) => x.semis === mod(m - rootPc, 12));
      if (t) marks[m] = { label: t.label, tone: TONE[t.role] };
    }
    setMarks(marks);
  }, [scale, rootPc]);

  // stepping through with Enter keeps the chosen scale in view
  const stage = useRef<HTMLElement>(null);
  useEffect(() => {
    if (picked) stage.current?.querySelector('.s-find-row.on')?.scrollIntoView({ block: 'nearest' });
  }, [picked]);

  const strike = () => playBlock(voicing, 1.8);
  /** The scale up to its octave, over the chord. */
  const hear = (s: FoundScale) => {
    const start = base + (s.from > 6 ? s.from - 12 : s.from);
    const line = [...s.tones.map((t) => start + mod(t.semis - s.from, 12)), start + 12];
    playEvents([
      ...(held ? [] : voicing.map((note) => ({ note, start: 0, dur: line.length * 0.26 + 0.6 }))),
      ...line.map((note, i) => ({ note, start: 0.05 + i * 0.26, dur: 0.24 })),
    ]);
  };
  const choose = (s: FoundScale) => {
    setPicked(s.id);
    hear(s);
  };

  useHotkeys((e) => {
    if (e.code === 'Escape') setHeld(false); // panic silenced it: show that
    else if (e.code === 'Space') {
      e.preventDefault();
      hear(scale);
    } else if (e.code === 'Enter' || e.code === 'Backspace') {
      e.preventDefault();
      choose(found[mod(found.indexOf(scale) + (e.code === 'Enter' ? 1 : -1), found.length)]);
    }
  });

  return (
    <div className="s-mode">
      <Bar help={HELP}>
        {taskChips}
        <Pick label="Chord type" value={type} groups={CHORD_CHOICES} onChange={setType} />
      </Bar>

      <section className="s-stage find" ref={stage}>
        <div className="s-q">
          <h1 className="symbol">{chordSymbol(root, type)}</h1>
          <p className="sub">{chordNotes(root, type).map(noteName).join(' ')}</p>
          <div className="s-keystrip" role="radiogroup" aria-label="Chord root">
            {PCS.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={p === rootPc}
                className={p === rootPc ? 'on' : ''}
                onClick={(e) => {
                  setRootPc(p);
                  if (e.detail) releaseFocus(e.currentTarget);
                }}
              >
                {noteName(chordRoot(p, type))}
              </button>
            ))}
          </div>
        </div>

        <div className="s-find-tools">
          <button type="button" className="btn ghost small" onClick={strike}>Chord</button>
          <button type="button" className={`btn small ${held ? 'primary' : 'ghost'}`} aria-pressed={held} onClick={(e) => { setHeld(!held); if (e.detail) releaseFocus(e.currentTarget); }}>Hold chord</button>
          <Listen onClick={() => hear(scale)} label="Hear scale" />
          <button type="button" className="btn ghost small" onClick={() => choose(found[(found.indexOf(scale) + 1) % found.length])}>Next scale <K>Enter</K></button>
        </div>

        <p className="s-find-key"><span className="chord">chord tone</span><span>tension</span><span className="avoid">avoid note</span></p>

        {FITS.map((fit) => {
          const list = found.filter((s) => s.fit === fit);
          return list.length ? (
            <div key={fit} className="s-find">
              <h2>{FIT_TITLE[fit]}<span>{list.length}</span></h2>
              {list.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`s-find-row ${s === scale ? 'on' : ''}`}
                  aria-pressed={s === scale}
                  onClick={(e) => {
                    choose(s);
                    if (e.detail) releaseFocus(e.currentTarget);
                  }}
                >
                  <span>
                    <span className="name">{nameOf(s)}</span>
                    <span className="when">{s.when}</span>
                  </span>
                  <span className="s-find-notes">
                    {s.tones.map((t) => (
                      <span key={t.semis} className={t.role} title={ROLE_WORD[t.role]}><b>{noteName(t.note)}</b><i>{t.label}</i></span>
                    ))}
                  </span>
                </button>
              ))}
            </div>
          ) : null;
        })}
      </section>
    </div>
  );
}
