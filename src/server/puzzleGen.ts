// "New puzzle": asks Claude for a fresh geometry puzzle in the app's puzzle format, checks it,
// renders it with the same code as the build (src/puzzles/render.ts) and keeps it in DATA_DIR.
// Claude gets the authoring guide, the technique list and a worked example, and a code sandbox
// to verify its geometry and answer numerically before it answers.
import Anthropic from '@anthropic-ai/sdk';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { makeRenderer, type NewPuzzle } from '../puzzles/render';
import techniquesMd from '../../content/puzzles/techniques.md' with { type: 'text' };
import authoringMd from '../../content/puzzles/AUTHORING.md' with { type: 'text' };
import example from '../../content/puzzles/new/point-in-a-square.json';

const MODEL = 'claude-opus-5-5';
const R = makeRenderer(techniquesMd);

type Rendered = ReturnType<typeof R.renderNewPuzzle>;
interface Stored { source: NewPuzzle; rendered: Rendered; created: string }
export interface Job { id: string; status: 'working' | 'failed'; focus: string; started: string; error?: string }

export function createPuzzleGen(dataDir: string, distDir: string) {
  const dir = join(dataDir, 'puzzles');
  const jobs = new Map<string, Job>();
  // the SDK also finds an `ant auth login` profile; the key is the usual way in a container
  const canGenerate = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

  async function list(): Promise<Stored[]> {
    if (!existsSync(dir)) return [];
    const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
    const out: Stored[] = [];
    for (const f of files) {
      try {
        out.push(JSON.parse(await readFile(join(dir, f), 'utf8')) as Stored);
      } catch {
        /* a half-written file: skip it */
      }
    }
    return out.sort((a, b) => b.created.localeCompare(a.created));
  }

  async function existingTitles(): Promise<string[]> {
    try {
      const idx = JSON.parse(await readFile(join(distDir, 'puzzles/index.json'), 'utf8')) as { puzzles: { title: string }[] };
      return [...idx.puzzles.map((p) => p.title), ...(await list()).map((s) => s.source.title)];
    } catch {
      return [];
    }
  }

  const system = (titles: string[]) =>
    [
      'You design geometry puzzles in the style of Catriona Agg for a puzzle app, and write them as JSON in the app\'s puzzle format.',
      'A good puzzle: a clean figure built from squares, rectangles, triangles, circles, semicircles, quarter circles or regular polygons; one short question; a figure that looks as if it can\'t possibly be enough information, yet has exactly one answer; and a short, satisfying solution using standard school geometry. Neat answers (whole numbers, simple fractions, simple multiples of π) are typical.',
      'Use the code execution tool to check your work before answering: compute every point of the diagram from the puzzle\'s conditions, confirm tangencies and lengths, and measure the asked-for area/angle/length from the coordinates to confirm it equals your answer. Also check uniqueness: vary anything the conditions leave free and confirm the answer stays the same.',
      'Your final message must be ONLY the puzzle as one JSON object (the format of content/puzzles/new/<id>.json below), in a ```json code block, nothing after it. Write "author": "Claude" and today\'s date.',
      '\n# The authoring guide\n\n' + authoringMd,
      '\n# Techniques (use these ids in "hint"; [[Name]] in a solution links one)\n\n' +
        R.techs.map((t) => `- ${t.id}: ${t.name} — ${t.blurb}`).join('\n'),
      '\n# A finished example\n\n```json\n' + JSON.stringify(example, null, 1) + '\n```',
      '\n# Titles already used (choose a new title, and a puzzle different from these)\n\n' + titles.join('; '),
    ].join('\n');

  function extractJson(text: string): unknown {
    const fence = [...text.matchAll(/```(?:json)?\s*\n([\s\S]*?)```/g)].pop();
    const raw = fence ? fence[1] : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
    return JSON.parse(raw);
  }

  const slug = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

  async function generate(job: Job): Promise<void> {
    const client = new Anthropic();
    const today = new Date().toISOString().slice(0, 10);
    const titles = await existingTitles();
    const ask = job.focus.trim()
      ? `Make a new puzzle. What I'd like: ${job.focus.trim()}. Today is ${today}.`
      : `Make a new puzzle, on any technique you like. Today is ${today}.`;
    const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: ask }];
    const sys = system(titles);

    for (let attempt = 0; attempt < 3; attempt++) {
      // one turn may pause while the sandbox works; send it back until it finishes
      let msg: Anthropic.Beta.BetaMessage;
      for (let hops = 0; ; hops++) {
        const stream = client.beta.messages.stream({
          model: MODEL,
          max_tokens: 64000,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          thinking: { type: 'adaptive' },
          output_config: { effort: 'high' },
          system: [{ type: 'text', text: sys, cache_control: { type: 'ephemeral' } }],
          tools: [{ type: 'code_execution_20260521', name: 'code_execution' }],
          messages,
        });
        msg = await stream.finalMessage();
        if (msg.stop_reason === 'pause_turn' && hops < 8) {
          messages.push({ role: 'assistant', content: msg.content });
          continue;
        }
        break;
      }
      if (msg.stop_reason === 'refusal') throw new Error('Claude declined to make this puzzle');
      messages.push({ role: 'assistant', content: msg.content });
      const text = msg.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text').map((b) => b.text).join('\n');

      let problems = '';
      try {
        const source = extractJson(text) as NewPuzzle;
        source.author ??= 'Claude';
        source.date ||= today;
        let id = slug(source.title || 'puzzle');
        while (existsSync(join(dir, `${id}.json`))) id += '-2';
        const rendered = R.renderNewPuzzle(id, source);
        await mkdir(dir, { recursive: true });
        const stored: Stored = { source, rendered, created: new Date().toISOString() };
        await writeFile(join(dir, `${id}.json`), JSON.stringify(stored));
        return;
      } catch (e) {
        problems = e instanceof Error ? e.message : String(e);
      }
      messages.push({ role: 'user', content: `That can't be used yet:\n\n${problems}\n\nFix it and send the whole puzzle again as one JSON object in a \`\`\`json block.` });
    }
    throw new Error('Claude’s puzzle still had problems after three tries');
  }

  return {
    canGenerate,
    jobs: () => [...jobs.values()],

    /** Gallery entries for the made puzzles, newest first. */
    async index() {
      return (await list()).map(({ rendered: { note, solutions, formulas, answer, ...p } }) => ({ ...p, count: solutions.length, formulas: formulas.length }));
    },

    async detail(id: string) {
      if (!/^[a-z0-9-]+$/.test(id) || !existsSync(join(dir, `${id}.json`))) return null;
      const s = JSON.parse(await readFile(join(dir, `${id}.json`), 'utf8')) as Stored;
      return { note: s.rendered.note, solutions: s.rendered.solutions, formulas: s.rendered.formulas, answer: s.rendered.answer, source: s.source };
    },

    async remove(id: string) {
      if (!/^[a-z0-9-]+$/.test(id)) return false;
      await rm(join(dir, `${id}.json`), { force: true });
      return true;
    },

    start(focus: string): Job {
      const job: Job = { id: crypto.randomUUID(), status: 'working', focus: focus.slice(0, 300), started: new Date().toISOString() };
      jobs.set(job.id, job);
      generate(job)
        .then(() => jobs.delete(job.id))
        .catch((e: unknown) => {
          console.error('puzzle generation failed:', e);
          job.status = 'failed';
          job.error =
            e instanceof Anthropic.AuthenticationError ? 'The Anthropic API key was refused'
            : e instanceof Anthropic.RateLimitError ? 'Rate limited by the Anthropic API — try again in a minute'
            : e instanceof Anthropic.APIError ? `Anthropic API error ${e.status ?? ''}`.trim()
            : e instanceof Error ? e.message : String(e);
          setTimeout(() => jobs.delete(job.id), 10 * 60_000);
        });
      return job;
    },
  };
}
