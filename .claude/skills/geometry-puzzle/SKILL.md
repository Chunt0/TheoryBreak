---
name: geometry-puzzle
description: Make a new geometry puzzle for TheoryBreak's Puzzles tab (in the style of Catriona Agg's puzzles), or redraw one of the existing puzzles' diagrams and write its formula card. Use when asked for new puzzles, more puzzles, a puzzle about some technique, or to fix or redraw a puzzle's diagram.
---

# Geometry puzzles

Read `content/puzzles/AUTHORING.md` first: it has the file formats, the diagram format and the rules.

## A new puzzle

1. Pick a technique or two (`content/puzzles/techniques.md` lists them; ids are on each `id:` line) and look at a few existing puzzles that use them for the style (`content/puzzles/raw.json`, or the redrawn ones in `content/puzzles/redraw/`).
2. Design the figure so it has exactly one answer, with a short, satisfying solution. Work the geometry out exactly and write the coordinates.
3. Write `content/puzzles/new/<id>.json`: prompt, diagram, labelled figure for the solution, formula card, hint techniques, one or more solutions, answer.
4. Check the answer numerically from the coordinates (a scratch script that measures the area or angle).
5. `bun scripts/puzzle-preview.ts <id>` and look at the PNG; fix anything that looks wrong.
6. `bun scripts/puzzles.ts` to rebuild, then `bun run build`.

## Redrawing an existing puzzle

Write `content/puzzles/redraw/<id>.json` with the `diagram`, a `figures` entry for every image the solution text uses, and `formulas`. Preview, compare with the original, fix, rebuild.
