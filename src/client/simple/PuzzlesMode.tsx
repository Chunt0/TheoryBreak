import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { href, useRoute } from '../app/router';
import { input } from '../midi/input';
import { usePref } from './common';

// Catriona Agg's geometry puzzles, with the solutions from notes.mathforge.org and a write-up of
// every technique they use. The data (math already rendered) loads the first time the tab opens.

interface Technique { id: string; name: string; group: string; blurb: string; html: string; count: number }
interface Solution { title: string; tech: string[]; html: string }
interface Puzzle {
  id: string; page: string; title: string; date: string; year: string; prompt: string; thread: string | null;
  img: { src: string; thumb: string; w: number; h: number } | null;
  svg: string | null; tech: string[]; hint: string[]; count: number; formulas: number; made?: string;
}
interface Formula { name: string; html: string; note: string }
interface Detail { note: string; solutions: Solution[]; formulas: Formula[]; answer?: string }
interface Data { techniques: Technique[]; puzzles: Puzzle[]; tech: Map<string, Technique>; byId: Map<string, Puzzle> }

let loading: Promise<Data> | null = null;
const load = (): Promise<Data> =>
  (loading ??= fetch('/puzzles/index.json')
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Omit<Data, 'tech' | 'byId'>>;
    })
    .then((d) => ({ ...d, tech: new Map(d.techniques.map((t) => [t.id, t])), byId: new Map(d.puzzles.map((p) => [p.id, p])) }))
    .catch((e: unknown) => {
      loading = null;
      throw e;
    }));

function useData(): Data | Error | null {
  const [d, setD] = useState<Data | Error | null>(null);
  useEffect(() => {
    load().then(setD, (e: unknown) => setD(e instanceof Error ? e : new Error(String(e))));
  }, []);
  return d;
}

// ---- puzzles Claude made on request (the server keeps them; see src/server/puzzleGen.ts)
interface Job { id: string; status: 'working' | 'failed'; focus: string; started: string; error?: string }
interface Made { canGenerate: boolean; jobs: Job[]; puzzles: Puzzle[] }
let made: Made = { canGenerate: false, jobs: [], puzzles: [] };
const madeListeners = new Set<() => void>();
let madeTimer: ReturnType<typeof setTimeout> | null = null;
async function refreshMade(): Promise<void> {
  try {
    const r = await fetch('/api/puzzles');
    if (!r.ok) return;
    const d = (await r.json()) as Made;
    made = { ...d, puzzles: d.puzzles.map((p) => ({ ...p, year: 'Made by Claude' })) };
    madeListeners.forEach((f) => f());
  } catch {
    /* offline: the static puzzles still work */
  }
  if (madeTimer) clearTimeout(madeTimer);
  // while Claude is working, check back every few seconds
  if (made.jobs.some((j) => j.status === 'working')) madeTimer = setTimeout(() => void refreshMade(), 5000);
}
function useMade(): Made {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    madeListeners.add(f);
    void refreshMade();
    return () => {
      madeListeners.delete(f);
    };
  }, []);
  return made;
}

const details = new Map<string, Promise<Detail>>();
const loadDetail = (id: string, byClaude: boolean): Promise<Detail> => {
  let p = details.get(id);
  if (!p) {
    p = fetch(byClaude ? `/api/puzzles/${encodeURIComponent(id)}` : `/puzzles/p/${encodeURIComponent(id)}.json`).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Detail>;
    });
    p.catch(() => details.delete(id));
    details.set(id, p);
  }
  return p;
};

function useDetail(id: string, byClaude: boolean): Detail | Error | null {
  const [d, setD] = useState<{ id: string; v: Detail | Error } | null>(null);
  useEffect(() => {
    let live = true;
    loadDetail(id, byClaude).then(
      (v) => live && setD({ id, v }),
      (e: unknown) => live && setD({ id, v: e instanceof Error ? e : new Error(String(e)) }),
    );
    return () => {
      live = false;
    };
  }, [id, byClaude]);
  return d && d.id === id ? d.v : null;
}

type Solved = Record<string, 1>;
const ensureKatexCss = () => {
  if (document.getElementById('katex-css')) return;
  const l = document.createElement('link');
  l.id = 'katex-css';
  l.rel = 'stylesheet';
  l.href = '/katex/katex.min.css';
  document.head.appendChild(l);
};

// the gallery keeps its place when you come back from a puzzle
const scrollMemo = new Map<string, number>();

export function PuzzlesMode() {
  const route = useRoute();
  const staticData = useData();
  const madeNow = useMade();
  const data = useMemo(() => {
    if (!staticData || staticData instanceof Error) return staticData;
    const puzzles = [...madeNow.puzzles, ...staticData.puzzles];
    return { ...staticData, puzzles, byId: new Map(puzzles.map((p) => [p.id, p])) };
  }, [staticData, madeNow]);
  const [solved, setSolved] = usePref<Solved>('puzzles.solved', {});
  const [sheet, setSheet] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const view = route[1] ?? '';
  const key = route.slice(1).join('/');

  useEffect(ensureKatexCss, []);
  // letters type in the search box and the notes stay quiet on this tab
  useEffect(() => {
    const was = input.qwertyEnabled;
    input.qwertyEnabled = false;
    return () => {
      input.qwertyEnabled = was;
    };
  }, []);

  // scroll: back to the top on a new page, back to where you were on the gallery
  useLayoutEffect(() => {
    const main = root.current?.closest('.s-main');
    if (!main || !data || data instanceof Error) return;
    main.scrollTop = scrollMemo.get(key) ?? 0;
    const save = () => scrollMemo.set(key, main.scrollTop);
    main.addEventListener('scroll', save, { passive: true });
    return () => main.removeEventListener('scroll', save);
  }, [key, data]);
  useEffect(() => setSheet(null), [key]);

  // a technique named inside a solution opens its write-up beside the puzzle
  const onClick = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.pz-tech');
    if (!a || e.metaKey || e.ctrlKey || view === 't') return;
    e.preventDefault();
    setSheet(a.dataset.tech ?? null);
  };

  if (!data) return <div className="pz" ref={root}><p className="pz-empty">Loading puzzles…</p></div>;
  if (data instanceof Error) return <div className="pz" ref={root}><p className="pz-empty">Couldn’t load the puzzles ({data.message}).</p></div>;

  const toggle = (id: string) => {
    const next = { ...solved };
    if (next[id]) delete next[id];
    else next[id] = 1;
    setSolved(next);
  };

  return (
    <div className="pz" ref={root} onClick={onClick}>
      {view === 'p' && data.byId.get(route[2]) ? (
        <PuzzlePage data={data} p={data.byId.get(route[2])!} solved={!!solved[route[2]]} onToggle={() => toggle(route[2])} openTech={setSheet} />
      ) : view === 't' && data.tech.get(route[2]) ? (
        <TechniquePage data={data} t={data.tech.get(route[2])!} solved={solved} />
      ) : view === 'techniques' ? (
        <TechniqueIndex data={data} />
      ) : (
        <Gallery data={data} solved={solved} made={madeNow} />
      )}
      {sheet && data.tech.get(sheet) ? <TechSheet t={data.tech.get(sheet)!} onClose={() => setSheet(null)} /> : null}
    </div>
  );
}

// ------------------------------------------------------------------ gallery

type Show = 'all' | 'todo' | 'done';

function Gallery({ data, solved, made: m }: { data: Data; solved: Solved; made: Made }) {
  const [q, setQ] = usePref<string>('puzzles.q', '');
  const [show, setShow] = usePref<Show>('puzzles.show', 'all');
  const [tech, setTech] = usePref<string>('puzzles.tech', '');
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return data.puzzles.filter((p) => {
      if (show === 'todo' && solved[p.id]) return false;
      if (show === 'done' && !solved[p.id]) return false;
      if (tech && !p.tech.includes(tech)) return false;
      if (!words.length) return true;
      const hay = `${p.title} ${p.year} ${p.prompt.replace(/<[^>]+>/g, '')} ${p.tech.map((t) => data.tech.get(t)?.name ?? '').join(' ')}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [data, q, show, tech, solved]);
  const done = data.puzzles.filter((p) => solved[p.id]).length;
  const groups = useMemo(() => {
    const m = new Map<string, Puzzle[]>();
    for (const p of list) m.set(p.year, [...(m.get(p.year) ?? []), p]);
    return [...m];
  }, [list]);
  const techs = data.techniques.filter((t) => t.count > 0).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="pz-page">
      <header className="pz-head">
        <div>
          <h1>Geometry puzzles</h1>
          <p className="pz-sub">
            {data.puzzles.length} puzzles by Catriona Agg · {done} solved · <a href={href('puzzles/techniques')}>Techniques</a>
          </p>
        </div>
        <div className="pz-tools">
          <NewPuzzle made={m} techniques={data.techniques} />
          <input className="pz-search" type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search puzzles" />
          <div className="s-seg" role="group" aria-label="Show">
            {([['all', 'All'], ['todo', 'To do'], ['done', 'Solved']] as const).map(([id, label]) => (
              <button key={id} type="button" className={show === id ? 'on' : ''} onClick={() => setShow(id)}>{label}</button>
            ))}
          </div>
          <label className="s-pill">
            <select value={tech} onChange={(e) => setTech(e.target.value)} aria-label="Technique">
              <option value="">Any technique</option>
              {techs.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.count})</option>)}
            </select>
          </label>
        </div>
      </header>
      {m.jobs.length ? (
        <section className="pz-year">
          <h2>Being made</h2>
          <div className="pz-grid">
            {m.jobs.map((j) => (
              <div key={j.id} className={`pz-card pz-job ${j.status}`}>
                <div className="pz-thumb drawn">{j.status === 'working' ? <span className="pz-spin" aria-hidden="true" /> : <span className="pz-job-x">!</span>}</div>
                <div className="pz-card-text">
                  <span className="pz-card-title">{j.status === 'working' ? 'Claude is making a puzzle…' : 'Couldn’t make a puzzle'}</span>
                  <span className="pz-card-date">{j.status === 'failed' ? j.error : j.focus || 'Any technique'}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {list.length === 0 ? <p className="pz-empty">No puzzles match.</p> : null}
      {groups.map(([year, ps]) => (
        <section key={year} className="pz-year">
          <h2>{year} <span>{ps.length}</span></h2>
          <div className="pz-grid">
            {ps.map((p) => <Card key={p.id} p={p} solved={!!solved[p.id]} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function Card({ p, solved }: { p: Puzzle; solved: boolean }) {
  return (
    <a className={`pz-card ${solved ? 'solved' : ''}`} href={href(`puzzles/p/${p.id}`)}>
      {p.svg ? (
        <div className="pz-thumb drawn" dangerouslySetInnerHTML={{ __html: p.svg }} />
      ) : (
        <div className="pz-thumb">{p.img ? <img src={`/${p.img.thumb}`} alt="" loading="lazy" decoding="async" /> : null}</div>
      )}
      <div className="pz-card-text">
        <span className="pz-card-title">{p.title}</span>
        <span className="pz-card-date">{p.date}</span>
      </div>
      {solved ? <span className="pz-tick" aria-label="Solved">✓</span> : null}
    </a>
  );
}

// ------------------------------------------------------------------ one puzzle

function PuzzlePage({ data, p, solved, onToggle, openTech }: { data: Data; p: Puzzle; solved: boolean; onToggle: () => void; openTech: (id: string) => void }) {
  const byClaude = p.year === 'Made by Claude';
  const detail = useDetail(p.id, byClaude);
  const [showAnswer, setShowAnswer] = useState(false);
  const answer = detail && !(detail instanceof Error) ? detail.answer : '';
  const sols = detail && !(detail instanceof Error) ? detail.solutions : [];
  const [hints, setHints] = useState(false);
  const [card, setCard] = useState(false);
  const [open, setOpen] = useState<Set<number>>(new Set());
  useEffect(() => {
    setHints(false);
    setCard(false);
    setShowAnswer(false);
    setOpen(new Set());
  }, [p.id]);
  const i = data.puzzles.indexOf(p);
  const prev = data.puzzles[i - 1];
  const next = data.puzzles[i + 1];
  const flip = (n: number) => setOpen((s) => {
    const c = new Set(s);
    if (c.has(n)) c.delete(n);
    else c.add(n);
    return c;
  });

  return (
    <div className="pz-page pz-detail">
      <nav className="pz-crumbs">
        <a href={href('puzzles')}>← All puzzles</a>
        <span className="pz-step">
          {prev ? <a href={href(`puzzles/p/${prev.id}`)} title={prev.title} aria-label="Newer puzzle">‹</a> : <span />}
          <span>{i + 1} / {data.puzzles.length}</span>
          {next ? <a href={href(`puzzles/p/${next.id}`)} title={next.title} aria-label="Older puzzle">›</a> : <span />}
        </span>
      </nav>

      <div className="pz-layout">
        {p.svg ? (
          <figure className="pz-figure drawn" dangerouslySetInnerHTML={{ __html: p.svg }} />
        ) : (
          <figure className="pz-figure">
            {p.img ? <img src={`/${p.img.src}`} width={p.img.w} height={p.img.h} alt={p.title} /> : <div className="pz-noimg">No diagram</div>}
          </figure>
        )}

        <div className="pz-side">
          <h1>{p.title}</h1>
          <p className="pz-date">{p.date}</p>
          <blockquote className="pz-prompt" dangerouslySetInnerHTML={{ __html: p.prompt }} />
          <div className="pz-actions">
            <button type="button" className={`btn ${solved ? 'pz-done' : 'primary'}`} onClick={onToggle}>{solved ? '✓ Solved' : 'Mark solved'}</button>
            {p.formulas ? (
              <button type="button" className={`btn ${card ? 'pz-on' : ''}`} onClick={() => setCard((c) => !c)} aria-expanded={card}>Formulas</button>
            ) : null}
            {p.hint.length ? (
              <button type="button" className="btn ghost" onClick={() => setHints((h) => !h)} aria-expanded={hints}>{hints ? 'Hide hint' : 'Hint'}</button>
            ) : null}
            {answer ? (
              <button type="button" className="btn ghost" onClick={() => setShowAnswer((a) => !a)} aria-expanded={showAnswer}>{showAnswer ? 'Hide answer' : 'Answer'}</button>
            ) : null}
            {byClaude ? <PuzzleMenu id={p.id} /> : null}
          </div>
          {showAnswer && answer ? <div className="pz-answer"><span>Answer</span> <b dangerouslySetInnerHTML={{ __html: answer }} /></div> : null}
          {card ? (
            <div className="pz-card-formulas" role="region" aria-label="Formula card">
              <div className="pz-fc-head">Formula card</div>
              {detail && !(detail instanceof Error) ? (
                detail.formulas.map((f, n) => (
                  <div key={n} className="pz-fc-row">
                    <div className="pz-fc-name">{f.name}</div>
                    <div className="pz-fc-math" dangerouslySetInnerHTML={{ __html: f.html }} />
                    {f.note ? <div className="pz-fc-note" dangerouslySetInnerHTML={{ __html: f.note }} /> : null}
                  </div>
                ))
              ) : (
                <div className="pz-fc-note">Loading…</div>
              )}
            </div>
          ) : null}
          {hints ? (
            <div className="pz-hint">
              <span>Try</span>
              {p.hint.map((t) => data.tech.get(t)).filter(Boolean).map((t) => (
                <button key={t!.id} type="button" className="pz-chip" onClick={() => openTech(t!.id)}>{t!.name}</button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <section className="pz-solutions">
        <h2>{p.count > 1 ? `${p.count} solutions` : 'Solution'}</h2>
        {detail && !(detail instanceof Error) && detail.note ? <div className="pz-note pz-prose" dangerouslySetInnerHTML={{ __html: detail.note }} /> : null}
        {detail instanceof Error ? <p className="pz-empty-sol">Couldn’t load the solutions ({detail.message}).</p> : null}
        {p.count === 0 ? (
          <p className="pz-empty-sol">No written solution yet.{p.thread ? <> The <a href={p.thread} target="_blank" rel="noreferrer">original thread</a> has answers.</> : null}</p>
        ) : null}
        {!detail && p.count ? <p className="pz-empty-sol">Loading…</p> : null}
        {sols.map((s, n) => (
          <article key={n} className={`pz-sol ${open.has(n) ? 'open' : ''}`}>
            <button type="button" className="pz-sol-head" onClick={() => flip(n)} aria-expanded={open.has(n)}>
              <span className="pz-sol-n">{n + 1}</span>
              <span className="pz-sol-title" dangerouslySetInnerHTML={{ __html: `By ${s.title.replace(/<a [^>]*>|<\/a>/g, '')}` }} />
              <span className="pz-sol-caret" aria-hidden="true">{open.has(n) ? '−' : '+'}</span>
            </button>
            {open.has(n) ? (
              <div className="pz-sol-body">
                {s.tech.length ? (
                  <div className="pz-sol-techs">
                    {s.tech.map((t) => data.tech.get(t)).filter(Boolean).map((t) => (
                      <button key={t!.id} type="button" className="pz-chip" onClick={() => openTech(t!.id)}>{t!.name}</button>
                    ))}
                  </div>
                ) : null}
                <div className="pz-prose" dangerouslySetInnerHTML={{ __html: s.html }} />
              </div>
            ) : null}
          </article>
        ))}
        {p.made ? (
          <p className="pz-credit">Made by {p.made} in the style of Catriona Agg’s puzzles</p>
        ) : <p className="pz-credit">
          Puzzle by Catriona Agg{p.thread ? <> · <a href={p.thread} target="_blank" rel="noreferrer">original post</a></> : null} · solutions from{' '}
          <a href={`https://notes.mathforge.org/notes/published/${p.page.replace(/ /g, '+')}`} target="_blank" rel="noreferrer">Andrew Stacey’s notes</a>
        </p>}
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ techniques

function TechSheet({ t, onClose }: { t: Technique; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <>
      <div className="pz-scrim" onClick={onClose} />
      <aside className="pz-sheet" role="dialog" aria-label={t.name}>
        <header>
          <span className="pz-group">{t.group}</span>
          <button type="button" className="s-icon-btn" onClick={onClose} aria-label="Close">×</button>
        </header>
        <h2>{t.name}</h2>
        <div className="pz-prose" dangerouslySetInnerHTML={{ __html: t.html }} />
        {t.count ? <a className="btn" href={href(`puzzles/t/${t.id}`)}>All {t.count} puzzles that use it</a> : null}
      </aside>
    </>
  );
}

function TechniqueIndex({ data }: { data: Data }) {
  const groups = useMemo(() => {
    const m = new Map<string, Technique[]>();
    for (const t of data.techniques) m.set(t.group, [...(m.get(t.group) ?? []), t]);
    return [...m];
  }, [data]);
  return (
    <div className="pz-page">
      <nav className="pz-crumbs"><a href={href('puzzles')}>← All puzzles</a></nav>
      <header className="pz-head"><h1>Techniques</h1></header>
      {groups.map(([g, ts]) => (
        <section key={g} className="pz-year">
          <h2>{g}</h2>
          <div className="pz-tgrid">
            {ts.map((t) => (
              <a key={t.id} className="pz-tcard" href={href(`puzzles/t/${t.id}`)}>
                <span className="pz-tcard-name">{t.name}</span>
                <span className="pz-tcard-blurb" dangerouslySetInnerHTML={{ __html: t.blurb }} />
                <span className="pz-tcard-count">{t.count ? `${t.count} puzzle${t.count > 1 ? 's' : ''}` : '—'}</span>
              </a>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function TechniquePage({ data, t, solved }: { data: Data; t: Technique; solved: Solved }) {
  const ps = data.puzzles.filter((p) => p.tech.includes(t.id));
  return (
    <div className="pz-page">
      <nav className="pz-crumbs"><a href={href('puzzles/techniques')}>← Techniques</a></nav>
      <article className="pz-tech-article">
        <span className="pz-group">{t.group}</span>
        <h1>{t.name}</h1>
        <div className="pz-prose" dangerouslySetInnerHTML={{ __html: t.html }} />
      </article>
      {ps.length ? (
        <section className="pz-year">
          <h2>Puzzles that use it <span>{ps.length}</span></h2>
          <div className="pz-grid">{ps.map((p) => <Card key={p.id} p={p} solved={!!solved[p.id]} />)}</div>
        </section>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ making puzzles

function NewPuzzle({ made: m, techniques }: { made: Made; techniques: Technique[] }) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState('');
  const [tech, setTech] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const make = async () => {
    setBusy(true);
    setError('');
    const t = techniques.find((x) => x.id === tech);
    const ask = [t ? `uses ${t.name}` : '', focus.trim()].filter(Boolean).join('; ');
    try {
      const r = await fetch('/api/puzzles/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ focus: ask }) });
      const d = (await r.json()) as { error?: string };
      if (!r.ok) throw new Error(d.error ?? `HTTP ${r.status}`);
      setOpen(false);
      setFocus('');
      await refreshMade();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="pz-new">
      <button type="button" className="btn primary" onClick={() => setOpen((o) => !o)} aria-expanded={open} disabled={!m.canGenerate} title={m.canGenerate ? 'Claude makes a new puzzle' : 'Set ANTHROPIC_API_KEY on the server to make puzzles'}>
        + New puzzle
      </button>
      {open ? (
        <div className="pz-new-pop">
          <label className="s-pill pz-new-tech">
            <select value={tech} onChange={(e) => setTech(e.target.value)} aria-label="Technique">
              <option value="">Any technique</option>
              {techniques.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <textarea value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="Anything else? (e.g. a hexagon and two circles, quite hard)" rows={2} maxLength={250} />
          {error ? <p className="pz-new-err">{error}</p> : null}
          <div className="pz-new-row">
            <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="btn primary" onClick={() => void make()} disabled={busy}>{busy ? 'Starting…' : 'Make it'}</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PuzzleMenu({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const del = async () => {
    if (!confirm('Delete this puzzle?')) return;
    await fetch(`/api/puzzles/${encodeURIComponent(id)}`, { method: 'DELETE' });
    details.delete(id);
    await refreshMade();
    location.hash = href('puzzles');
  };
  return (
    <div className="pz-menu">
      <button type="button" className="btn ghost" onClick={() => setOpen((o) => !o)} aria-label="More" aria-expanded={open}>⋯</button>
      {open ? (
        <div className="pz-menu-pop">
          <button type="button" onClick={() => void del()}>Delete puzzle</button>
        </div>
      ) : null}
    </div>
  );
}
