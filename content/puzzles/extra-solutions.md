<!-- Solutions for puzzles the source wiki hasn't written up yet. Each "@@ page name" section is
     appended to that puzzle's solution page by scripts/puzzles.ts. -->

@@ two rectangles in two squares

## Solution by the [[Invariance Principle]]

The puzzle doesn't say how far the rectangles are tilted, so the answer can't depend on the tilt. Flatten them: with no tilt, the left rectangle runs along the top of the left square and the right rectangle along the bottom of the right square, and they meet along the horizontal line through the middle. Each square has side $5$, so each rectangle is $5 \times 2\frac12$, exactly half a square. The shaded area is $2 \times 12\frac12 = 25$.

## Solution by [[Angles in Parallel Lines]] and [[Symmetry]]

<svg class="pz-diag" viewBox="0 0 300 165" width="300" height="165" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><path d="M10 10 H290 V150 H10 Z M150 10 V150"/></g><g fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.5"><path d="M10 52 L150 10 L169.2 74.3 L29.2 116.3 Z"/><path d="M150 150 L290 108 L270.8 43.7 L130.8 85.7 Z"/></g><path d="M0 125 L300 35" stroke="currentColor" stroke-dasharray="5 4" opacity="0.6" fill="none"/><circle cx="150" cy="80" r="3" fill="currentColor"/><g fill="currentColor" font-size="13" font-style="italic"><text x="155" y="76">M</text><text x="140" y="8">A</text><text x="0" y="50">B</text><text x="74" y="22">L</text><text x="163" y="44">W</text></g></svg>

Put the two squares side by side, each of side $5$, and call the centre of the whole picture $M$. The picture looks the same after a half turn about $M$: that turn swaps the two squares and swaps the two rectangles.

Both rectangles are tilted at the same angle, so their long sides are all [[parallel]]. The bottom long side of the left rectangle and the top long side of the right rectangle meet each other (a corner of each lies on the other's side), and two parallel lines that share a point are the same line. That line is carried to itself by the half turn, so it passes through $M$, halfway up the squares.

Now look at the left rectangle. Its top long side runs from $B$ on the left edge of the square to $A$, the top of the middle line. Its bottom long side lies on the dashed line through $M$.

- Its **length** $L$ is $AB$. If the tilt is $\theta$, then $AB$ covers the full width $5$ of the square horizontally, so $L = \dfrac{5}{\cos\theta}$.
- Its **width** $W$ is the gap between the two parallel lines. They're $2\frac12$ apart measured vertically (from $A$ down to $M$), so the perpendicular gap is $W = 2\frac12\cos\theta$.

So one rectangle has area $L W = \dfrac{5}{\cos\theta} \times \dfrac{5}{2}\cos\theta = \dfrac{25}{2}$. The $\cos\theta$ cancels, just as the invariance principle predicted. The two rectangles don't overlap (they only touch along the dashed line), so the shaded area is

$$2 \times \frac{25}{2} = 25$$

That's half the area of the two squares.

@@ overlapping hexagon and square

## Solution by [[Lengths in a Regular Hexagon]] and the [[Area of a Triangle]]

<svg class="pz-diag" viewBox="0 0 225 215" width="225" height="215" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><path d="M210 120 L160 33.4 L60 33.4 L10 120 L60 206.6 L160 206.6 Z"/><path d="M60 56.6 H210 V206.6 H60 Z"/></g><path d="M110 120 L173.4 56.6 L210 120 L160 206.6 Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.5"/><path d="M110 120 H210" stroke="currentColor" stroke-dasharray="4 3" opacity="0.6"/><g fill="currentColor" font-size="13" font-style="italic"><text x="94" y="124">O</text><text x="172" y="50">P</text><text x="213" y="124">R</text><text x="163" y="210">Q</text><text x="44" y="214">B</text></g></svg>

Let the hexagon have side $s$, centre $O$, and label its corners as above: $R$ on the right, $Q$ below right and $B$ below left. A [[regular hexagon]] is six [[equilateral triangles]] of side $s$ meeting at the centre.

**Where the square sits.** Its bottom-left corner is the hexagon's corner $B$, and its right side passes through $R$. Going from $B$ to $R$ horizontally covers half a side and then a whole side, so the square has side $\frac32 s$ and area $\frac94 s^2$. The bottom of the square lies along the hexagon's bottom edge $BQ$.

**Split the green shape** along $OR$ into two triangles.

1. Triangle $ORQ$ is one of the six equilateral triangles of the hexagon, so its area is $\dfrac{\sqrt3}{4}s^2$.

2. Triangle $OPR$ has base $OR = s$ along the hexagon's middle line. Its height is how far the square's top edge is above that line. The square's bottom is $\frac{\sqrt3}{2}s$ below the middle line (half the hexagon's height), and the square is $\frac32 s$ tall, so its top is $\frac32 s - \frac{\sqrt3}{2}s$ above it. So triangle $OPR$ has area
$$\frac12 \times s \times \left(\frac32 s - \frac{\sqrt3}{2}s\right) = \frac34 s^2 - \frac{\sqrt3}{4}s^2$$

**Add them up.** The $\sqrt3$ parts cancel:
$$\text{green} = \frac{\sqrt3}{4}s^2 + \frac34 s^2 - \frac{\sqrt3}{4}s^2 = \frac34 s^2$$

As a fraction of the square:
$$\frac{\frac34 s^2}{\frac94 s^2} = \frac13$$

One third of the square is shaded.
