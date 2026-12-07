// Turns puzzle text into HTML: Markdown, KaTeX math (rendered here, so pages only need KaTeX's
// stylesheet), [[technique]] links, pictures and redrawn figures. Shared by the build script
// (scripts/puzzles.ts) and the server, which renders the puzzles Claude makes.
import MarkdownIt from 'markdown-it';
import katex from 'katex';
import { renderDiagram, validateDiagram, type Diagram } from '../client/geometry/diagram';

export interface Formula { name: string; tex: string; note?: string }
/** A puzzle written by an agent (content/puzzles/new/<id>.json, or made in the app). */
export interface NewPuzzle {
  title: string;
  date: string;
  prompt: string;
  answer: string;
  hint: string[];
  solutions: { title: string; body: string }[];
  diagram: Diagram;
  figures?: Record<string, Diagram>;
  formulas: Formula[];
  note?: string;
  author?: string;
}
type Img = { w: number; h: number };

export function makeRenderer(techniquesMd: string, imgs: Record<string, Img> = {}) {
const md = new MarkdownIt({ html: true, typographer: true });

// ------------------------------------------------------------- techniques

type Tech = { id: string; name: string; group: string; aliases: string[]; blurb: string; body: string };
const norm = (s: string) =>
  s.toLowerCase().replace(/[’']/g, "'").replace(/-/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(the|a|an) /, '').replace(/ (theorem|formula|rule)s$/, ' $1').replace(/s$/, '');

function parseTechniques(text: string): Tech[] {
  const out: Tech[] = [];
  let group = '';
  for (const block of text.split(/^(?=#{1,2} )/m)) {
    const g = /^# (.+)/.exec(block);
    if (g) {
      group = g[1].trim();
      continue;
    }
    const h = /^## (.+)\n/.exec(block);
    if (!h) continue;
    let rest = block.slice(h[0].length);
    const meta: Record<string, string> = {};
    for (;;) {
      const m = /^(id|aliases|blurb): (.*)\n/.exec(rest);
      if (!m) break;
      meta[m[1]] = m[2].trim();
      rest = rest.slice(m[0].length);
    }
    const name = h[1].trim();
    out.push({
      id: meta.id ?? norm(name).replace(/[^a-z0-9]+/g, '-'),
      name,
      group,
      aliases: (meta.aliases ?? '').split(';').map((a) => a.trim()).filter(Boolean),
      blurb: meta.blurb ?? '',
      body: rest.trim(),
    });
  }
  return out;
}
const techs = parseTechniques(techniquesMd);
const techByAlias = new Map<string, Tech>();
for (const t of techs) for (const a of [t.name, ...t.aliases]) techByAlias.set(norm(a), t);
const techOf = (name: string) => techByAlias.get(norm(name));
const unknownLinks = new Map<string, number>();

// ------------------------------------------------------------- wiki markup → HTML

/** Angle notation: A \hat{B} C → ∠ABC */
const angles = (tex: string) =>
  tex.replace(/([A-Za-z](?:'|_\{?\d\}?)?)\s*\\hat\s*\{?\s*([A-Za-z](?:'|_\{?\d\}?)?)\s*\}?\s*([A-Za-z](?:'|_\{?\d\}?)?)/g, '\\angle $1$2$3');

function renderMath(tex: string, display: boolean, labels: Map<string, number>): string {
  let t = angles(tex.trim())
    .replace(/\\label\{([^}]*)\}/g, (_, l: string) => {
      if (!labels.has(l)) labels.set(l, labels.size + 1);
      return `\\tag{${labels.get(l)}}`;
    })
    .replace(/\\eqref\{([^}]*)\}/g, (_, l: string) => `\\text{(${labels.get(l) ?? '?'})}`)
    .replace(/\\gt\b/g, '>').replace(/\\lt\b/g, '<')
    // typos in the source: \fract, and an aligned block closed with a second \begin
    .replace(/\\fract\b/g, '\\frac')
    .replace(/(\\begin\{aligned\}[\s\S]*)\\begin\{aligned\}\s*$/, (m, a: string) => (/\\end\{aligned\}/.test(m) ? m : `${a}\\end{aligned}`));
  if (display && /\\tag\{/.test(t) && /\\begin\{aligned\}/.test(t)) {
    // KaTeX tags whole displays: move one out of an aligned block
    const tags = [...t.matchAll(/\\tag\{(\d+)\}/g)].map((m) => m[1]);
    t = t.replace(/\\tag\{\d+\}/g, '') + `\\tag{${tags.join(', ')}}`;
  }
  try {
    return katex.renderToString(t, { displayMode: display, throwOnError: true, strict: 'ignore', output: 'html' });
  } catch (e) {
    console.warn('KaTeX:', (e as Error).message.slice(0, 120), '::', t.slice(0, 80));
    return katex.renderToString(t, { displayMode: display, throwOnError: false, strict: 'ignore', output: 'html' });
  }
}

function render(src: string, ctx: { techs?: Set<string>; self: string; figures?: Record<string, Diagram> }): string {
  const labels = new Map<string, number>();
  // pass 1: give every label its number, so an \eqref before its equation still resolves
  for (const m of src.matchAll(/\\label\{([^}]*)\}/g)) if (!labels.has(m[1])) labels.set(m[1], labels.size + 1);
  const math: string[] = [];
  const keep = (html: string) => `@@M${math.push(html) - 1}@@`;
  let s = src.replace(/\r/g, '').replace(/^\[\[!(redirects|include)[^\]]*\]\]\s*$/gm, '').replace(/^category:.*$/gm, '');
  // a lone $ on its own line fences a display, like $$
  s = s.replace(/^\$[ \t]*\n([^$]+?)\n\$[ \t]*$/gm, (_, t: string) => `$$${t}$$`);
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, t: string) => `\n\n${keep(renderMath(t, true, labels))}\n\n`);
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_, t: string) => `\n\n${keep(renderMath(t, true, labels))}\n\n`);
  s = s.replace(/\$([^$\n]+?)\$/g, (_, t: string) => keep(renderMath(t, false, labels)));
  s = s.replace(/\\eqref\{([^}]*)\}/g, (_, l: string) => `(${labels.get(l) ?? '?'})`);
  // +-- {.image} … =-- blocks
  s = s.replace(/^\+--\s*\{\s*\.([\w-]+)\s*\}\s*$/gm, (_, c: string) => `\n<div class="pz-${c}">\n`).replace(/^=--\s*$/gm, '\n</div>\n');
  // pictures
  // a redrawn figure replaces the drawing it was made from; [[fig:name]] embeds one by name
  s = s.replace(/\[\[fig:([^\]]+)\]\]/g, (_, name: string) => {
    const fig = ctx.figures?.[name.trim()];
    if (!fig) throw new Error(`${ctx.self}: no figure "${name}"`);
    return `<div class="pz-image pz-drawn">${renderDiagram(fig)}</div>`;
  });
  s = s.replace(/\[\[([^\]|:]+\.(?:png|jpe?g|gif|webp|svg)):pic\]\]/gi, (_, f: string) => {
    const name = f.replace(/\.[a-z]+$/i, '');
    const fig = ctx.figures?.[name];
    if (fig) return `<span class="pz-drawn">${renderDiagram(fig)}</span>`;
    const d = imgs[name];
    if (!d) return '';
    return `<img src="puzzles/img/${encodeURIComponent(name)}.webp" width="${d.w}" height="${d.h}" alt="" loading="lazy">`;
  });
  // wiki links: a technique becomes a link to its write-up, anything else plain text
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target: string, text?: string) => {
    const label = (text ?? target).trim();
    const t = techOf(target);
    if (t) {
      ctx.techs?.add(t.id);
      return `<a class="pz-tech" href="#/puzzles/t/${t.id}" data-tech="${t.id}">${label}</a>`;
    }
    if (norm(target) !== norm(ctx.self)) unknownLinks.set(norm(target), (unknownLinks.get(norm(target)) ?? 0) + 1);
    return label;
  });
  let html = md.render(s);
  html = html.replace(/<p>@@M(\d+)@@<\/p>/g, (_, i: string) => math[Number(i)]).replace(/@@M(\d+)@@/g, (_, i: string) => math[Number(i)]);
  return html.trim();
}

/** Checks a redrawn or new puzzle's diagrams; a broken one stops the build. */
function checked<T extends { diagram?: Diagram; figures?: Record<string, Diagram> }>(id: string, f: T): T {
  const errs = [...(f.diagram ? validateDiagram(f.diagram).map((e) => `diagram: ${e}`) : [])];
  for (const [k, d] of Object.entries(f.figures ?? {})) errs.push(...validateDiagram(d).map((e) => `figure ${k}: ${e}`));
  if (errs.length) throw new Error(`${id}:\n  ${errs.join('\n  ')}`);
  return f;
}
const formulaCard = (fs: Formula[] | undefined) =>
  (fs ?? []).map((x) => ({ name: x.name, html: renderMath(x.tex, true, new Map()), note: x.note ? render(x.note, { self: '' }).replace(/^<p>|<\/p>$/g, '') : '' }));


/** A new puzzle as the app's data: the gallery entry and the detail file. Throws on anything broken. */
function renderNewPuzzle(id: string, f: NewPuzzle) {
  checked(id, f);
  for (const k of ['title', 'date', 'prompt', 'answer', 'diagram', 'solutions', 'formulas', 'hint'] as const) if (!f[k] || (Array.isArray(f[k]) && !(f[k] as unknown[]).length)) throw new Error(`${id}: missing "${k}"`);
  const hint = f.hint.map((h) => {
    const t = techOf(h) ?? techs.find((x) => x.id === h);
    if (!t) throw new Error(`${id}: unknown technique "${h}" (use an id from techniques.md)`);
    return t.id;
  });
  const uses = new Set(hint);
  const solutions = f.solutions.map((sol) => {
    const used = new Set<string>();
    const html = render(sol.body, { techs: used, self: f.title, figures: f.figures });
    for (const u of used) uses.add(u);
    return { title: render(sol.title, { self: f.title }).replace(/^<p>|<\/p>$/g, ''), tech: [...used], html };
  });
  return {
    id,
    page: '',
    title: f.title,
    date: f.date,
    year: 'New',
    img: null,
    svg: renderDiagram(f.diagram, f.title),
    prompt: render(f.prompt, { self: f.title }).replace(/^<p>|<\/p>$/g, ''),
    thread: null as string | null,
    formulas: formulaCard(f.formulas),
    note: f.note ? render(f.note, { self: f.title }) : '',
    answer: render(f.answer, { self: f.title }).replace(/^<p>|<\/p>$/g, ''),
    hint,
    tech: [...uses],
    solutions,
    made: f.author ?? 'Claude',
  };
}

return { techs, techOf, render, renderMath, formulaCard, checked, unknownLinks, norm, renderNewPuzzle };
}
