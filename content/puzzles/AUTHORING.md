# Writing puzzle files

The Puzzles tab is built from files in this folder by `bun scripts/puzzles.ts`, which writes
`src/client/puzzles/` (served at `/puzzles/`). There are two kinds of file you write:

| file | what it is |
|---|---|
| `redraw/<id>.json` | Clean diagrams and a formula card for one of Catriona Agg's puzzles (text and solutions come from `raw.json`) |
| `new/<id>.json` | A whole new puzzle: question, diagram, formula card, solutions, answer |

`<id>` is the puzzle's slug, e.g. `a-square-and-a-triangle` (the title in lower case, apostrophes removed, everything else that isn't a letter or digit turned into `-`). The example to copy is `redraw/a-square-and-a-triangle.json`.

After writing a file:

```sh
bun scripts/puzzle-preview.ts <id>   # checks the format; draws each diagram beside the original → content/puzzles/.preview/*.png
bun scripts/puzzles.ts               # rebuilds the tab's data (fails loudly on a broken file)
```

Look at every preview PNG (left: the original drawing, right: yours) and fix what's off before moving on.

## Diagrams

A diagram is JSON: named points plus a list of items drawn in order (later items on top).

```json
{
  "points": { "A": [0, 0], "B": [6, 0], "C": [6, 6], "D": [0, 6] },
  "items": [
    { "poly": ["A", "B", "C", "D"] },
    { "circle": [3, 3], "r": 3, "fill": "yellow" },
    { "label": "6", "at": [3, 0], "pos": "s" }
  ]
}
```

**Coordinates** are ordinary maths axes: x to the right, **y up**. Use the puzzle's own numbers as units where it has them (a square of area 36 has side 6), otherwise any convenient scale. The renderer fits the drawing to a fixed size, so the scale doesn't matter, only the shape. A point is a name from `points` or a literal `[x, y]`.

**Geometry must be exact.** A circle that touches a line must really touch it; a point "on the arc" must be exactly on it; congruent shapes must be congruent. Work the coordinates out from the puzzle's conditions (with a scratch script if it helps: `bun -e '…'` or Python), never by eyeballing the drawing. The solutions in `raw.json` often give the actual lengths. Keep 4–6 significant figures.

### Shapes (can be filled)

| item | meaning |
|---|---|
| `{ "poly": [p, p, p, …] }` | closed polygon |
| `{ "circle": p, "r": 3 }` | circle |
| `{ "sector": p, "r": 3, "from": 0, "to": 90 }` | pie slice from angle `from` to `to`, anticlockwise, in degrees (0° = pointing right, 90° = up) |
| `{ "segment": p, "r": 3, "from": 0, "to": 180 }` | region between an arc and its chord (`from`/`to` as for sector) |
| `{ "path": [cmd, …] }` | any region bounded by lines and arcs |

Path commands: `["M", p]` start at p · `["L", p]` straight line to p · `["A", centre, end]` arc around `centre` from the current point to `end`, anticlockwise (add `"cw"` as a 4th entry for clockwise; the radius is the distance from the centre to the current point, so `end` must be the same distance away) · `["Z"]` close. Several `M`s make several pieces; holes work by the even-odd rule.

Every shape takes these optional keys:

- `"fill"`: `red` `orange` `yellow` `green` `teal` `blue` `purple` `pink` `grey` `white` `none` (default `none`)
- `"stroke"`: `solid` (default) `thin` `bold` `dash` `dot` `none`
- `"clip": [shape, …]`: keep only the part inside **all** of these shapes (intersection)
- `"cut": [shape, …]`: remove the parts inside **any** of these shapes (difference)

`clip` and `cut` are how to shade awkward regions: "the part of the circle outside the square" is `{ "circle": O, "r": 5, "fill": "blue", "stroke": "none", "cut": [ { "poly": [...] } ] }`; "where two circles overlap" is a circle with `"clip": [ the other circle ]`. A clipped or cut shape's outline is clipped too, so draw the outlines as separate unfilled items afterwards (fills first, then outlines, then labels is the usual order).

### Lines and marks

| item | meaning |
|---|---|
| `{ "line": [p, p, …] }` | open line through the points; `"stroke"` as above; `"arrow": "end"` or `"both"` |
| `{ "arc": p, "r": 3, "from": 0, "to": 90 }` | arc only (no fill), anticlockwise from `from` to `to` |
| `{ "dim": [p, q], "text": "10" }` | dimension line: arrows between p and q, drawn beside the segment, with the text in the middle. `"side": "left"` (default) or `"right"` of the direction p→q; `"offset"` distance in px (default 18) |
| `{ "angle": [a, v, c] }` | angle mark at vertex v between rays v→a and v→c; `"right": true` for the square right-angle mark; `"label": "x"`; `"fill"`; `"r"` radius in px |
| `{ "ticks": [p, q], "n": 2 }` | equal-length marks across the segment pq (1–3) |
| `{ "dot": p }` | a point marker |
| `{ "label": "A", "at": p, "pos": "ne" }` | text near p. `pos`: `n ne e se s sw w nw` (which side of the point) or `c` (centred on it). `"size"`: `s` `m` (default) `l`. `"colour"`: a colour name. Single letters are set in italic automatically |

### Style

- Match the original's composition and colour scheme (the same regions shaded, similar hues), but drawn cleanly. Keep it as uncluttered as the original.
- Shaded regions: `fill` with the default outline, or `"stroke": "none"` when the outline is drawn by other items.
- Numbers the puzzle gives (lengths, areas) are labels or `dim`s placed like the original. A `?` label marks what's asked.
- **Solution figures** reproduce the labelled diagram: the same point letters in the same places (the solution text refers to them), construction lines as `"stroke": "dash"`, right angles marked. Don't add labels the solution doesn't use.
- Unicode is fine in labels: `√2`, `π`, `θ`, `²`, `½`, `°`.

## Formula cards

Each puzzle gets a formula card: the formulas needed to solve it, revealed by the Formulas button.

```json
"formulas": [
  { "name": "Area of a circle", "tex": "A = \\pi r^2", "note": "for the semicircle, halve it" },
  { "name": "Pythagoras' theorem", "tex": "a^2 + b^2 = c^2" }
]
```

- 2–6 entries: everything the solutions need and nothing they don't. Cover each written solution's method; put the most direct method's formulas first.
- `tex` is KaTeX (remember JSON doubles backslashes: `"\\frac{1}{2}"`). Give the formula in general form, not the worked numbers.
- `note` (optional, short, may contain `$…$` math) says how the formula applies here: "for each quarter circle", "the hexagon is 6 of these triangles".
- Facts count as formulas when they're the key step: `{ "name": "Angle in a semicircle", "tex": "\\angle ACB = 90^\\circ" }`, `{ "name": "Tangent meets radius", "tex": "OT \\perp \\text{tangent}" }`.

## redraw/&lt;id&gt;.json

```json
{
  "diagram": { … },
  "figures": { "ASquareandaTriangleLabelled": { … } },
  "formulas": [ … ]
}
```

- `diagram` replaces the puzzle's drawing (the first image in its `src`).
- `figures` replaces drawings inside the solutions. The key is the original image's file name **without the extension**, exactly as it appears in the solution text (`[[ASquareandaTriangleLabelled.jpeg:pic]]` → `"ASquareandaTriangleLabelled"`). Redraw every image the solution text uses. If the solution's first image is the puzzle drawing again, it's already dropped, so skip it.
- The puzzle's source is `raw.json` → `puzzles[]` (find it by `page`, the title in lower case). `src` is the puzzle page, `solution_src` the solutions; the drawings are `src/client/puzzles/img/<name>.webp`.

## new/&lt;id&gt;.json: a new puzzle

```json
{
  "title": "Two Circles in a Square",
  "date": "2026-12-08",
  "author": "Claude",
  "prompt": "Two equal circles touch each other and two sides of the square. What fraction of the square is shaded?",
  "answer": "<the final answer, e.g. $\\frac{\\pi}{8}$>",
  "diagram": { … },
  "figures": { "labelled": { … } },
  "formulas": [ … ],
  "hint": ["tangent-radius", "pythagoras"],
  "solutions": [
    { "title": "Pythagoras' theorem", "body": "[[fig:labelled]]\n\nLet the circles have radius $r$ …" }
  ]
}
```

- **`prompt`**: one or two short sentences in Catriona Agg's style: say what's in the picture, then ask one question ("What's the shaded area?", "What fraction is shaded?", "What's the angle?"). Everything needed must be in the prompt or the diagram. Markdown and `$…$` math are allowed.
- **The puzzle must have exactly one answer.** Check it: vary anything the conditions don't fix and make sure the answer doesn't change. A good puzzle looks underdetermined but isn't, and has a satisfying short solution.
- **`answer`**: the final answer (math allowed).
- **`hint`**: technique ids or names from `techniques.md` (e.g. `pythagoras`, `similar-triangles`, `angle-in-semicircle`, `invariance`). The build fails on unknown ones.
- **`solutions`**: at least one; each `title` is the method ("Similar triangles"), each `body` is Markdown with `$…$` / `$$…$$` math. `[[Technique name]]` links a technique write-up; `[[fig:name]]` embeds a figure from `figures`. Explain each step: why each length or angle is what it is.
- **Verify numerically** before saving: compute the answer from your diagram's coordinates (a short script measuring the shaded area or angle) and check it matches the solution.
- `date` is ISO (`YYYY-MM-DD`); new puzzles show first in the gallery, under "New".
