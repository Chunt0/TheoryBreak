// Renders a puzzle's redrawn diagrams to PNG beside the original drawings, for checking by eye.
//   bun scripts/puzzle-preview.ts <puzzle-id> [more ids…]
// Writes content/puzzles/.preview/<id>.png (and <id>--<figure>.png for each solution figure).
// Also checks every diagram against the format and prints any problems.
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { renderDiagram, standaloneSvg, validateDiagram, type Diagram } from '../src/client/geometry/diagram';
import { loadPuzzleFile } from './puzzle-files';

const OUT = 'content/puzzles/.preview';
mkdirSync(OUT, { recursive: true });
const H = 520;

async function panel(svg: string | null, imgPath: string | null, label: string): Promise<Buffer> {
  const parts: Buffer[] = [];
  if (imgPath && existsSync(imgPath)) parts.push(await sharp(imgPath).flatten({ background: '#fff' }).resize({ height: H, width: H, fit: 'inside' }).png().toBuffer());
  if (svg) parts.push(await sharp(Buffer.from(standaloneSvg(svg)), { density: 144 }).resize({ height: H, width: H, fit: 'inside' }).png().toBuffer());
  const metas = await Promise.all(parts.map((p) => sharp(p).metadata()));
  const width = metas.reduce((s, m) => s + (m.width ?? 0), 0) + 20 * (parts.length + 1);
  let x = 20;
  const comp = parts.map((p, i) => {
    const c = { input: p, left: x, top: 40 };
    x += (metas[i].width ?? 0) + 20;
    return c;
  });
  const title = Buffer.from(`<svg width="${width}" height="34" xmlns="http://www.w3.org/2000/svg"><text x="20" y="24" font-family="Helvetica" font-size="16">${label.replace(/&/g, '&amp;').replace(/</g, '&lt;')}${imgPath ? '  —  left: original, right: redrawn' : ''}</text></svg>`);
  return sharp({ create: { width, height: H + 60, channels: 3, background: '#f2f2f2' } })
    .composite([{ input: title, left: 0, top: 0 }, ...comp])
    .png()
    .toBuffer();
}

const ids = process.argv.slice(2);
if (!ids.length) {
  console.log('usage: bun scripts/puzzle-preview.ts <puzzle-id> [more ids…]');
  process.exit(1);
}
let bad = 0;
for (const id of ids) {
  const file = loadPuzzleFile(id);
  if (!file) {
    console.error(`${id}: no file in content/puzzles/redraw/ or content/puzzles/new/`);
    bad++;
    continue;
  }
  const check = (d: Diagram | undefined, what: string) => {
    if (!d) return false;
    const errs = validateDiagram(d);
    for (const e of errs) console.error(`${id} ${what}: ${e}`);
    bad += errs.length ? 1 : 0;
    return errs.length === 0;
  };
  const orig = (name: string | undefined) => (name ? `src/client/puzzles/img/${name}.webp` : null);
  if (check(file.data.diagram, 'diagram')) {
    const out = `${OUT}/${id}.png`;
    await sharp(await panel(renderDiagram(file.data.diagram!), orig(file.mainImage), `${id} — puzzle`)).toFile(out);
    console.log(out);
  }
  for (const [name, d] of Object.entries(file.data.figures ?? {})) {
    if (!check(d, `figure ${name}`)) continue;
    const out = `${OUT}/${id}--${name}.png`;
    await sharp(await panel(renderDiagram(d), orig(name), `${id} — figure ${name}`)).toFile(out);
    console.log(out);
  }
  if (!file.data.formulas?.length) console.warn(`${id}: no formulas yet`);
}
process.exit(bad ? 1 : 0);

