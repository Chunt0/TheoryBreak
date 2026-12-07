# Lengths and triangles

## Pythagoras' theorem
id: pythagoras
aliases: Pythagoras theorem; Pythagoras; hypotenuse
blurb: In a right-angled triangle, the squares on the two shorter sides add up to the square on the longest side.

+-- {.key}
In a right-angled triangle with shorter sides $a$, $b$ and hypotenuse $c$ (the side opposite the right angle):
$$a^2 + b^2 = c^2$$
=--

<svg class="pz-diag" viewBox="0 0 260 150" width="260" height="150" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><path d="M30 130 L190 130 L30 30 Z"/><path d="M30 115 h15 v15"/></g><g fill="currentColor" font-size="15" font-style="italic"><text x="104" y="148">a</text><text x="12" y="85">b</text><text x="118" y="72">c</text></g></svg>

**Why it's true.** Put four copies of the triangle inside a square of side $a+b$, hypotenuses facing in. The hole in the middle is a square of side $c$. Rearranging the same four triangles leaves two holes instead, squares of sides $a$ and $b$. The big square and the triangles didn't change, so the holes have the same area: $c^2 = a^2 + b^2$.

**How to spot it.** Any time you know two sides of a right angle and need the third, or you want an equation linking lengths. In these puzzles the right angle is often hidden:

- a radius drawn to a point where a tangent touches,
- the corner of a square or rectangle,
- the angle in a semicircle,
- a perpendicular dropped from a point onto a line.

**Worked example.** A square of side $6$ has a quarter circle of radius $6$ drawn from one corner. A point on the arc is $2$ above the bottom edge. How far is it from the left edge? The radius to the point is the hypotenuse: $x^2 + 2^2 = 6^2$, so $x = \sqrt{32} = 4\sqrt2$.

**The puzzle trick.** Often you don't need the lengths at all, only $c^2$, because an area of a square or circle is a squared length. The area of a circle of radius $r$ is $\pi r^2$, so if $r^2 = a^2 + b^2$ you can write the area without ever finding $r$.

+-- {.watch}
Make sure $c$ really is opposite the right angle. Writing $a^2 + c^2 = b^2$ by mistake is the most common slip.
=--

## Similar triangles
id: similar-triangles
aliases: similar; similarity; similar triangle; scale factor; length scale factor; area scale factor; similar shapes; scaling
blurb: Triangles with the same angles are scaled copies of each other, so their sides are in proportion.

+-- {.key}
Two triangles are **similar** if their angles match. Then every length scales by the same factor $k$, and every area by $k^2$.
$$\frac{a'}{a} = \frac{b'}{b} = \frac{c'}{c} = k, \qquad \frac{\text{area}'}{\text{area}} = k^2$$
=--

<svg class="pz-diag" viewBox="0 0 300 140" width="300" height="140" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><path d="M20 120 L100 120 L20 60 Z"/><path d="M140 120 L280 120 L140 15 Z"/></g><g fill="currentColor" font-size="13"><text x="50" y="136">4</text><text x="200" y="136">7</text><text x="6" y="95">3</text><text x="106" y="72">5.25</text></g></svg>

**Why it's true.** Two angles are enough to fix the shape of a triangle (the third is $180^\circ$ minus the other two). Two triangles of the same shape are one triangle drawn at two sizes, so all their lengths stretch together.

**How to spot it.** You need two pairs of equal angles. The usual sources:

- a shared angle, when one triangle sits inside another,
- parallel lines, which make equal corresponding or alternate angles,
- vertically opposite angles where two lines cross,
- a right angle split by a perpendicular: in a right-angled triangle, the altitude to the hypotenuse makes two smaller triangles similar to the whole.

**How to use it.** Match up the corresponding vertices first, in the same order (the vertex with the right angle goes with the right angle, and so on). Then write one ratio: $\frac{\text{small side}}{\text{matching big side}}$.

**Worked example.** A line parallel to the base of a triangle cuts the other two sides one-third of the way down. The small triangle on top is similar to the whole with $k = \frac13$, so its area is $\frac19$ of the whole, and the trapezium underneath is $\frac89$.

+-- {.watch}
Area scales by $k^2$, not $k$. Doubling every length makes an area four times bigger.
=--

## Congruent triangles
id: congruent
aliases: congruent; congruency; congruent triangle; congruence; congruent shapes; SAS; ASA; SSS; RHS
blurb: Triangles that match side-for-side and angle-for-angle are exact copies: same lengths, same area.

+-- {.key}
Two triangles are **congruent** (identical) if any of these match:

- **SSS**: all three sides,
- **SAS**: two sides and the angle between them,
- **ASA** (or AAS): two angles and a side,
- **RHS**: a right angle, the hypotenuse and one other side.
=--

**Why it matters.** Once two triangles are congruent, every other length and angle in them is equal too. That's how a puzzle passes a length you know across to where you need it.

**How to spot it.** Look for two triangles that look like turned or flipped copies, especially:

- the triangles cut off at the corners when a square is drawn inside another square,
- the two halves of a shape split by a line of symmetry,
- two triangles sharing a side, like the two halves of a kite.

**Worked example.** A square is drawn inside a bigger square, each corner touching a side. The four corner triangles each have a right angle and a hypotenuse equal to the inner square's side, and their angles match (they're on a straight line with the inner square's right angle). So by ASA all four are congruent: each has the same two short sides $a$ and $b$, and the big square has side $a + b$.

+-- {.watch}
"SSA" (two sides and an angle that is *not* between them) does not prove congruence, except in the right-angled case (RHS).
=--

## Isosceles triangles
id: isosceles
aliases: isosceles; isosceles triangle; base angles
blurb: Two equal sides means two equal angles, and the reverse. Radii of a circle make them everywhere.

+-- {.key}
A triangle has two equal sides **exactly when** the angles opposite them are equal. The line from the apex to the midpoint of the base is perpendicular to it and cuts the triangle into two mirror-image right-angled halves.
=--

**How to spot it.** By far the most common source in these puzzles: two **radii** of the same circle. Any triangle with a vertex at the centre and two vertices on the circle is isosceles. Other sources are the sides of a square or regular polygon, and tangents from the same point.

**How to use it.**

- If you know the apex angle $x$, each base angle is $\frac{180^\circ - x}{2}$.
- Drop the perpendicular from the apex: it splits the base in half and gives you two right-angled triangles to use with Pythagoras or trigonometry.

**Worked example.** In a circle with centre $O$, chord $AB$ makes angle $\angle OAB = 25^\circ$. Since $OA = OB$, $\angle OBA = 25^\circ$ too, so $\angle AOB = 130^\circ$.

## Equilateral triangles
id: equilateral
aliases: equilateral; equilateral triangle; equilateral triangles; lengths in an equilateral triangle; angles in an equilateral triangle; area of an equilateral triangle; lengths in equilateral triangle; height of an equilateral triangle
blurb: All sides equal and all angles 60°. Its height is √3⁄2 times the side and its area √3⁄4 times the side squared.

+-- {.key}
For an equilateral triangle with side $s$:
$$\text{angles} = 60^\circ, \qquad \text{height} = \frac{\sqrt3}{2}s, \qquad \text{area} = \frac{\sqrt3}{4}s^2$$
=--

**Where the numbers come from.** Cut it in half from a vertex: you get a right-angled triangle with hypotenuse $s$ and base $\frac s2$. Pythagoras gives height $\sqrt{s^2 - \frac{s^2}{4}} = \frac{\sqrt3}{2}s$. Half base times height gives the area.

**Useful facts.**

- The centre is two-thirds of the way down each height. The circumradius is $\frac{s}{\sqrt3}$ and the inradius is half of that.
- Joining the midpoints of the sides cuts it into **four** smaller equilateral triangles, each a quarter of the area.
- Six of them make a regular hexagon.

**How to spot it.** Three equal lengths, a $60^\circ$ angle in an isosceles triangle, or two radii plus a chord equal to the radius (the chord of a circle equal to its radius makes an equilateral triangle with the centre).

+-- {.watch}
Areas of equilateral triangles scale with the square of the side, so a triangle with twice the side has four times the area. Comparing them by side squared is often quicker than computing $\frac{\sqrt3}{4}$ at all.
=--

## Right-angled triangles
id: right-angled-triangles
aliases: right-angled triangle; right-angled triangles; right-angle; right-angles; right angle; right angles; right angled triangle; midpoint of the hypotenuse
blurb: The midpoint of the hypotenuse is the same distance from all three corners.

+-- {.key}
In a right-angled triangle, the **midpoint of the hypotenuse** is equally far from all three vertices. Equivalently, the triangle fits in a circle with the hypotenuse as diameter.
=--

**Why it's true.** Copy the triangle, rotate the copy half a turn and put the two together along the hypotenuse: they make a rectangle. The hypotenuse is a diagonal, and a rectangle's diagonals are equal and cut each other in half. So the midpoint is half a diagonal from every corner. This is the angle in a semicircle seen the other way round.

**Other things to reach for.**

- The two short sides are a base and a height, so the area is $\frac12 ab$.
- The two acute angles add up to $90^\circ$. That's the source of most matching angles in similar-triangle arguments.
- The altitude to the hypotenuse splits it into two triangles similar to the whole.

**Worked example.** A right-angled triangle has hypotenuse $10$. A line from the right angle to the midpoint of the hypotenuse is $5$ long, whatever the other sides are.

## Squares
id: squares
aliases: square; squares; lengths in squares; lengths in a square; area of a square; angles in a square; properties of a square; diagonal of a square; properties of square; properties of a square
blurb: A square's diagonal is √2 times its side, and its area is half the diagonal squared.

+-- {.key}
For a square of side $s$ and diagonal $d$:
$$d = \sqrt2\,s, \qquad \text{area} = s^2 = \frac{d^2}{2}$$
The diagonals are equal, perpendicular, cut each other in half, and make $45^\circ$ with the sides.
=--

**The diagonal trick.** If you know only a square's diagonal, its area is $\frac{d^2}{2}$ without finding the side. A square drawn on the diagonal of another square has twice its area.

**How to spot it.** Many puzzles are "several squares" with an area asked for. Look for:

- **tilted squares**, where the side is the hypotenuse of a right-angled triangle, so the area is $a^2 + b^2$ straight from Pythagoras,
- squares sharing a corner, where the triangles in between are congruent after a quarter turn,
- squares sitting on a line, where the corner triangles are similar or congruent.

**Worked example.** A square is tilted inside another so its corners cut each side of the outer square into lengths $3$ and $4$. The tilted square's side is the hypotenuse of a $3$-$4$-$5$ triangle, so its area is $25$, and the outer square ($7 \times 7 = 49$) loses four triangles of area $6$ each: $49 - 24 = 25$. ✓

## Regular hexagons
id: regular-hexagon
aliases: regular hexagon; hexagon; hexagons; regular hexagons; properties of a regular hexagon; lengths in a regular hexagon; lengths in a hexagon; area of a hexagon; angles in a regular hexagon; area of a regular hexagon
blurb: Six equilateral triangles meeting at the centre. Most hexagon puzzles become counting triangles.

+-- {.key}
A regular hexagon with side $s$ is made of **six equilateral triangles** of side $s$ meeting at the centre.

- Each interior angle is $120^\circ$.
- The long diagonal (corner to opposite corner) is $2s$.
- The short diagonal (skipping one corner) is $\sqrt3\,s$.
- The area is $6 \times \frac{\sqrt3}{4}s^2 = \frac{3\sqrt3}{2}s^2$.
=--

<svg class="pz-diag" viewBox="0 0 200 180" width="200" height="180" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><path d="M55 12 L145 12 L190 90 L145 168 L55 168 L10 90 Z"/></g><g fill="none" stroke="currentColor" stroke-width="1" opacity="0.5"><path d="M55 12 L145 168 M145 12 L55 168 M10 90 L190 90"/></g></svg>

**The counting trick.** Split the hexagon further with a triangular grid: lines of side $\frac s2$ cut it into **24** small equilateral triangles. Shaded regions in hexagon puzzles are very often a whole number of these pieces, so the answer is a fraction of the hexagon with no square roots needed.

**Other useful pieces.**

- Joining alternate corners makes an equilateral triangle with **half** the hexagon's area.
- A short diagonal cuts off an isosceles triangle with angles $120^\circ$, $30^\circ$, $30^\circ$: that's $\frac16$ of the hexagon.
- The hexagon fits inside a circle of radius $s$.

+-- {.watch}
Hexagon areas carry $\sqrt3$. If the puzzle gives the area as a whole number, it is asking for a fraction of it, not for $s$.
=--

## Rectangles, parallelograms and trapezia
id: quadrilaterals
aliases: rectangle; rectangles; parallelogram; parallelograms; trapezium; trapezia; trapezoid; rhombus; kite; quadrilateral; quadrilaterals; area of a rectangle; area of a trapezium; area of a parallelogram; area of a rhombus; rhombuses
blurb: Area formulas for the four-sided shapes, and the triangles hidden inside them.

+-- {.key}
$$\text{rectangle} = \text{base} \times \text{height} \qquad \text{parallelogram} = \text{base} \times \text{perpendicular height}$$
$$\text{trapezium} = \tfrac12(a + b)\,h \qquad \text{rhombus or kite} = \tfrac12 d_1 d_2$$
=--

**Why.** A parallelogram slides (shears) into a rectangle with the same base and height. Two copies of a trapezium, one turned upside down, make a parallelogram with base $a + b$. A rhombus or kite is two triangles on a diagonal, each with base $d_1$ and total height $d_2$.

**The half-rectangle rule.** Any triangle with its base on one side of a rectangle (or parallelogram) and its tip anywhere on the opposite side has **exactly half** the area of the rectangle. This one fact solves a surprising number of these puzzles.

**Diagonals.**

- Either diagonal of a parallelogram halves its area, and the two diagonals together cut it into four triangles of equal area.
- A rectangle's diagonals are equal and cross at their midpoints, which is the centre of the circle through its corners.

## Intersecting chords theorem
id: intersecting-chords
aliases: intersecting chords theorem; intersecting chords; power of a point; crossing chords
blurb: Where two chords cross, the two pieces of one multiply to the same as the two pieces of the other.

+-- {.key}
If chords $AB$ and $CD$ of a circle cross at $P$:
$$PA \times PB = PC \times PD$$
=--

<svg class="pz-diag" viewBox="0 0 200 180" width="200" height="180" aria-hidden="true"><circle cx="100" cy="90" r="75" fill="none" stroke="currentColor" stroke-width="2"/><g stroke="currentColor" stroke-width="2"><path d="M30 64 L168 120"/><path d="M84 17 L130 159"/></g><circle cx="110" cy="96" r="3" fill="currentColor"/><g fill="currentColor" font-size="13"><text x="16" y="62">A</text><text x="172" y="128">B</text><text x="78" y="12">C</text><text x="132" y="174">D</text><text x="116" y="90">P</text></g></svg>

**Why it's true.** Triangles $PAC$ and $PDB$ are similar: the angles at $P$ are vertically opposite, and $\angle CAB = \angle CDB$ because they're angles in the same segment. Similar triangles give $\frac{PA}{PD} = \frac{PC}{PB}$, which rearranges to the result.

**The special case you'll use most.** When one chord is a **diameter** and the other crosses it at right angles, the diameter cuts the other chord in half. If the diameter's pieces are $p$ and $q$ and the half-chord is $h$:
$$h^2 = p\,q$$
That gives a length from a semicircle without finding the radius.

**Worked example.** A point on a diameter of length $10$ is $2$ from one end. The perpendicular from it up to the circle has $h^2 = 2 \times 8 = 16$, so $h = 4$.

## Trigonometry
id: trigonometry
aliases: trigonometry; sine; cosine; tangent ratio; SOHCAHTOA; trig; sine rule
blurb: Sine, cosine and tangent turn an angle in a right-angled triangle into a ratio of sides.

+-- {.key}
In a right-angled triangle with angle $\theta$:
$$\sin\theta = \frac{\text{opposite}}{\text{hypotenuse}}, \qquad \cos\theta = \frac{\text{adjacent}}{\text{hypotenuse}}, \qquad \tan\theta = \frac{\text{opposite}}{\text{adjacent}}$$
=--

**Values worth knowing.**

| $\theta$ | $\sin\theta$ | $\cos\theta$ | $\tan\theta$ |
|---|---|---|---|
| $30^\circ$ | $\frac12$ | $\frac{\sqrt3}{2}$ | $\frac{1}{\sqrt3}$ |
| $45^\circ$ | $\frac{1}{\sqrt2}$ | $\frac{1}{\sqrt2}$ | $1$ |
| $60^\circ$ | $\frac{\sqrt3}{2}$ | $\frac12$ | $\sqrt3$ |

**Area with an angle.** Any triangle with two sides $a$, $b$ and the angle $C$ between them has area $\frac12 ab\sin C$.

**When to use it.** These puzzles are designed to have neat solutions without trigonometry, but it's a reliable fallback: label one unknown angle $\theta$, write lengths in terms of $\sin\theta$ and $\cos\theta$, and use $\sin^2\theta + \cos^2\theta = 1$ to finish.

## Cosine rule
id: cosine-rule
aliases: cosine rule; law of cosines; cosine law
blurb: Pythagoras for triangles without a right angle: the third side from two sides and the angle between them.

+-- {.key}
In any triangle with sides $a$, $b$, $c$ and angle $C$ opposite $c$:
$$c^2 = a^2 + b^2 - 2ab\cos C$$
=--

**Why.** Drop a perpendicular from one vertex and apply Pythagoras to both halves. When $C = 90^\circ$, $\cos C = 0$ and it becomes Pythagoras.

**Angles to remember.** In these puzzles $C$ is usually $60^\circ$ or $120^\circ$, from equilateral triangles and hexagons:
$$C = 60^\circ:\ c^2 = a^2 + b^2 - ab \qquad C = 120^\circ:\ c^2 = a^2 + b^2 + ab$$

## Double and compound angle formulae
id: angle-formulae
aliases: double angle formula; double angle formulae; compound angle formulae; compound angle formula; addition formulae; tan double angle; half angle formulae; half angle formula
blurb: Trigonometry of sums of angles, for when one angle in the picture is twice another.

+-- {.key}
$$\sin 2\theta = 2\sin\theta\cos\theta \qquad \cos 2\theta = \cos^2\theta - \sin^2\theta \qquad \tan 2\theta = \frac{2\tan\theta}{1 - \tan^2\theta}$$
$$\tan(A + B) = \frac{\tan A + \tan B}{1 - \tan A\tan B}$$
=--

**When it comes up.** A reflection or fold doubles an angle, and so does the angle at the centre of a circle. If one angle is easy to describe (say $\tan\theta = \frac12$ from a square's midpoint) these formulas give you the doubled one.

**Example.** In a square, the line from a corner to the midpoint of an opposite side has $\tan\theta = \frac12$, so $\tan 2\theta = \frac{1}{1 - \frac14} = \frac43$: a $3$-$4$-$5$ triangle appears.

## Heron's formula
id: herons-formula
aliases: Heron's formula; Heron formula; Herons formula
blurb: The area of a triangle from its three sides alone.

+-- {.key}
With $s = \frac{a + b + c}{2}$ (half the perimeter):
$$\text{area} = \sqrt{s(s-a)(s-b)(s-c)}$$
=--

**When to use it.** When you know all three sides and no height. It's heavy going with square roots, so check first whether the triangle is right-angled or isosceles, which is quicker.

**Example.** Sides $13$, $14$, $15$: $s = 21$, area $= \sqrt{21 \cdot 8 \cdot 7 \cdot 6} = 84$.

## Parallelogram law
id: parallelogram-law
aliases: parallelogram law; parallelogram identity; Apollonius' theorem; Apollonius theorem; median length
blurb: The squares of a parallelogram's diagonals add up to the squares of its four sides.

+-- {.key}
$$d_1^2 + d_2^2 = 2a^2 + 2b^2$$
In a triangle with sides $a$, $b$ and the median $m$ to side $c$ (Apollonius): $a^2 + b^2 = 2m^2 + \frac{c^2}{2}$.
=--

**Why.** Apply the cosine rule across both diagonals: the angles at adjacent corners add to $180^\circ$, so their cosines cancel.

**When it comes up.** When a point is joined to the corners of a rectangle or square, or a circle's centre is joined to points on it, and you only know sums of squared lengths. For a rectangle and any point $P$, the **British flag theorem** follows the same idea: $PA^2 + PC^2 = PB^2 + PD^2$ for opposite corners.

## Difference of two squares
id: difference-of-two-squares
aliases: difference of two squares; difference of squares; factorising
blurb: a² − b² = (a + b)(a − b). It turns a difference of squared lengths into a product.

+-- {.key}
$$a^2 - b^2 = (a + b)(a - b)$$
=--

**Where it shows up.** An **annulus** (ring between two circles) has area $\pi(R^2 - r^2)$. A chord of the outer circle that just touches the inner one has half-length $h$ with $h^2 = R^2 - r^2$ by Pythagoras. So the ring's area is $\pi h^2$, from the chord alone, with no radii needed. The same move works for the gap between two squares.

**Example.** A chord of length $10$ touches the inner circle of a ring. The ring's area is $\pi \times 5^2 = 25\pi$, whatever the radii are.

## Quadratic equations
id: quadratics
aliases: quadratic equations; quadratics; quadratic equation; quadratic formula; completing the square; simultaneous equations; algebra
blurb: When a length is unknown, name it x and let Pythagoras or similarity give you an equation.

+-- {.key}
$$ax^2 + bx + c = 0 \quad\Longrightarrow\quad x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$$
=--

**The method.** Name the unknown length $x$ (often a radius). Write two expressions for the same length, or use Pythagoras on a triangle whose sides you can write in terms of $x$. Expand, collect, solve. Only the positive root is a length.

**Classic example: a circle in a corner.** A circle of radius $r$ touches two sides of a unit square and passes through the opposite corner. Its centre is at $(r, r)$, the far corner at $(1, 1)$, and the distance between them is $r$:
$$2(1 - r)^2 = r^2 \quad\Rightarrow\quad \sqrt2(1 - r) = r \quad\Rightarrow\quad r = \frac{\sqrt2}{1 + \sqrt2} = 2 - \sqrt2$$

**Shortcut.** Squared terms often cancel when you expand, leaving a linear equation. Expand before reaching for the formula.

## Coordinates and straight lines
id: coordinates
aliases: equations of straight lines; equations of lines; equation of a line; gradients of perpendicular lines; gradient; coordinates; coordinate geometry; perpendicular distance; distance formula
blurb: Put the picture on axes and turn the geometry into algebra.

+-- {.key}
A line through $(x_1, y_1)$ with gradient $m$: $y - y_1 = m(x - x_1)$.
Two lines are **perpendicular** when their gradients multiply to $-1$.
The distance between two points is $\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}$.
=--

**When to use it.** It's the dependable method when a clever argument doesn't come. Put a convenient corner at the origin and edges along the axes, and scale so one length is $1$ (or keep a letter for it). Find where lines meet by solving their equations together.

**Area from coordinates (shoelace).** For a triangle with corners $(x_1, y_1)$, $(x_2, y_2)$, $(x_3, y_3)$:
$$\text{area} = \tfrac12\left|x_1(y_2 - y_3) + x_2(y_3 - y_1) + x_3(y_1 - y_2)\right|$$

## Regular pentagons and the golden ratio
id: pentagon
aliases: regular pentagon; pentagon; pentagons; regular pentagons; angles in a regular pentagon; lengths in a regular pentagon; golden ratio; phi
blurb: Every angle in a regular pentagon is a multiple of 36°, and its diagonal is φ ≈ 1.618 times its side.

+-- {.key}
In a regular pentagon, each interior angle is $108^\circ$, and
$$\frac{\text{diagonal}}{\text{side}} = \varphi = \frac{1 + \sqrt5}{2} \approx 1.618, \qquad \varphi^2 = \varphi + 1$$
=--

**Angles.** Draw all five diagonals. Every angle in the picture is $36^\circ$, $72^\circ$ or $108^\circ$. The diagonals from one corner split its $108^\circ$ into three $36^\circ$ angles.

**Where $\varphi$ comes from.** Two diagonals that cross make a small triangle similar to a big one (both have angles $36^\circ$, $72^\circ$, $72^\circ$). If the side is $1$ and the diagonal $d$, the similarity gives $\frac{d}{1} = \frac{1}{d - 1}$, so $d^2 = d + 1$ and $d = \varphi$.

**Useful consequences.**

- Each diagonal is cut by the others in the ratio $\varphi : 1$.
- $\cos 36^\circ = \frac{\varphi}{2}$ and $\cos 72^\circ = \frac{\varphi - 1}{2}$.
- Powers of $\varphi$ simplify: $\varphi^2 = \varphi + 1$, $\frac1\varphi = \varphi - 1$.

# Angles

## Angles in a triangle
id: angles-in-a-triangle
aliases: angles in a triangle; angle sum of a triangle; triangle angles; exterior angle; exterior angle of a triangle; exterior angles
blurb: The three angles add to 180°, and an exterior angle equals the two opposite interior angles.

+-- {.key}
$$\alpha + \beta + \gamma = 180^\circ$$
The **exterior angle** at one corner (between one side and the next side extended) equals the sum of the two interior angles at the other corners.
=--

**Why.** Draw a line through one vertex parallel to the opposite side. The two other angles reappear next to it as alternate angles, and the three together make a straight line.

**How to use it.** Chase angles: start from what you know, fill in each triangle's missing angle, and keep going. Label unknowns with one letter, $x$, and write every other angle in terms of $x$. A puzzle angle question often ends with "$x$ cancels".

## Angles on a straight line and at a point
id: angles-on-a-line
aliases: angles at a point on a straight line; angles on a straight line; angles at a point; angles at a point on a line; angles around a point; angles on a line; straight line
blurb: Angles on a straight line add to 180°; all the way round a point, 360°.

+-- {.key}
Angles on one side of a straight line add up to $180^\circ$. Angles all the way round a point add up to $360^\circ$.
=--

**How it's used.** It's the glue in angle chasing. Two common patterns:

- Three shapes meet at a point on a line: their angles there add to $180^\circ$. With a square's $90^\circ$ in the middle, the two outer angles add to $90^\circ$, which is where matching angles in similar triangles come from.
- Regular polygons fitting round a point: their angles must add to $360^\circ$ (three hexagons: $3 \times 120^\circ$; a square and two octagons: $90^\circ + 2 \times 135^\circ$).

## Vertically opposite angles
id: vertically-opposite
aliases: vertically opposite angles; vertically opposite; vertical angles; opposite angles
blurb: Where two straight lines cross, opposite angles are equal.

+-- {.key}
When two straight lines cross, the angles opposite each other are equal.
=--

**Why.** Each of the two opposite angles makes $180^\circ$ with the same neighbouring angle.

**Where it's used.** Where two diagonals or chords cross, it gives one of the two matching angles you need for similar triangles. The other usually comes from parallel lines (the crossed-trapezium "bow tie") or from angles in the same segment (crossing chords in a circle).

## Angles in parallel lines
id: parallel-lines
aliases: angles in parallel lines; parallel lines; parallel; corresponding angles; alternate angles; co-interior angles; allied angles; F angles; Z angles; cointerior angle; co-interior angle
blurb: A line crossing two parallel lines makes equal corresponding and alternate angles.

+-- {.key}
A line crossing two parallel lines makes:

- **corresponding angles** equal (the "F" shape),
- **alternate angles** equal (the "Z" shape),
- **co-interior angles** adding to $180^\circ$ (the "C" shape).
=--

**Where it's used.** Sides of squares, rectangles and parallelograms are parallel, so any diagonal or line crossing them makes equal angles. That's the most common way to prove two triangles similar.

**The other way round.** If two lines make equal corresponding angles with a third, they're parallel. That can tell you two triangles share a height, and so have areas in the ratio of their bases.

## Angles in polygons
id: polygon-angles
aliases: angles in a quadrilateral; angles in a polygon; interior angle; interior angles; interior angles of regular polygons; angles in polygons; regular polygon; regular polygons; exterior angles of a polygon; angles in a pentagon; angles in an octagon; interior angles in a quadrilateral; interior angles of a quadrilateral; interior angles in a polygon; supplementary
blurb: An n-sided polygon's angles add to (n − 2) × 180°; in a regular one each is that divided by n.

+-- {.key}
The interior angles of an $n$-sided polygon add up to $(n - 2) \times 180^\circ$. In a regular polygon each one is
$$\frac{(n-2) \times 180^\circ}{n}$$
The exterior angles of any polygon add up to $360^\circ$.
=--

**Why.** Pick one corner and draw diagonals to all the others: that makes $n - 2$ triangles.

| shape | triangle | square | pentagon | hexagon | octagon | dodecagon |
|---|---|---|---|---|---|---|
| $n$ | 3 | 4 | 5 | 6 | 8 | 12 |
| each angle | $60^\circ$ | $90^\circ$ | $108^\circ$ | $120^\circ$ | $135^\circ$ | $150^\circ$ |

**Quadrilaterals.** The four angles add to $360^\circ$. In a quadrilateral with two right angles opposite each other (for example, two tangents and two radii), the other two angles add to $180^\circ$.

# Circles

## Circle theorems
id: circle-theorems
aliases: circle theorems; circle theorem; circle geometry; circle properties
blurb: An overview of the angle facts about circles, and which one to reach for.

Most circle puzzles use one or more of these. Each has its own page:

- **Angle at the centre** is twice the angle at the circumference standing on the same arc.
- **Angle in a semicircle** is a right angle.
- **Angles in the same segment** are equal.
- **Opposite angles of a cyclic quadrilateral** add to $180^\circ$.
- **Tangent and radius** meet at a right angle.
- **Alternate segment theorem**: the angle between a tangent and a chord equals the angle in the opposite segment.
- **Perpendicular from the centre** to a chord cuts it in half.
- **Intersecting chords**: $PA \times PB = PC \times PD$.

+-- {.key}
**First move in any circle puzzle:** mark the centre and draw radii to every point where something touches or meets the circle. The radii are all equal (isosceles triangles), and they're perpendicular to any tangent there.
=--

## Angle at the centre
id: angle-at-centre
aliases: angle at the centre is twice the angle at the circumference; angle at the circumference is half the angle at the centre; angle at the center; angle at the centre; inscribed angle theorem; inscribed angle; angle on the circumference; angle at centre is twice angle at circumference
blurb: The angle an arc makes at the centre is twice the angle it makes anywhere on the rest of the circle.

+-- {.key}
If arc $AB$ makes angle $\angle AOB$ at the centre $O$, and $C$ is any point on the rest of the circle:
$$\angle AOB = 2\,\angle ACB$$
=--

<svg class="pz-diag" viewBox="0 0 200 190" width="200" height="190" aria-hidden="true"><circle cx="100" cy="100" r="80" fill="none" stroke="currentColor" stroke-width="2"/><g fill="none" stroke="currentColor" stroke-width="2"><path d="M35 147 L100 100 L165 147"/><path d="M35 147 L100 20 L165 147" opacity="0.6"/></g><g fill="currentColor" font-size="13"><text x="20" y="160">A</text><text x="168" y="160">B</text><text x="95" y="14">C</text><text x="96" y="94">O</text><text x="90" y="127">2x</text><text x="95" y="45">x</text></g></svg>

**Why.** Draw the diameter through $C$ and $O$. It splits the picture into two isosceles triangles ($OA = OC$ and $OB = OC$). In each, the exterior angle at $O$ is twice the base angle at $C$. Add the two halves together.

**Consequences.**

- With $\angle AOB = 180^\circ$ (a diameter) you get the **angle in a semicircle**: $90^\circ$.
- Every $C$ on the same side gives the same angle: **angles in the same segment** are equal.

**How to spot it.** An angle at the centre and an angle at the edge, both standing on the same two points. In a regular polygon inside a circle, each side makes $\frac{360^\circ}{n}$ at the centre and so $\frac{180^\circ}{n}$ at any other vertex.

## Angle in a semicircle
id: angle-in-semicircle
aliases: angle in a semi-circle; angles in a semi-circle; angle in a semicircle; angles in a semicircle; Thales' theorem; Thales theorem; Thales
blurb: Any triangle drawn on a diameter with its third corner on the circle has a right angle there.

+-- {.key}
If $AB$ is a diameter and $C$ is any other point on the circle, then $\angle ACB = 90^\circ$. The converse holds too: if $\angle ACB = 90^\circ$, then $C$ lies on the circle with diameter $AB$.
=--

<svg class="pz-diag" viewBox="0 0 220 130" width="220" height="130" aria-hidden="true"><path d="M20 110 A90 90 0 0 1 200 110 Z" fill="none" stroke="currentColor" stroke-width="2"/><g fill="none" stroke="currentColor" stroke-width="2"><path d="M20 110 L155 32 L200 110"/><path d="M148 36 L152 43 L159 39" stroke-width="1.5"/></g><g fill="currentColor" font-size="13"><text x="6" y="124">A</text><text x="202" y="124">B</text><text x="152" y="24">C</text></g></svg>

**Why.** Join $C$ to the centre $O$. Now $OA = OB = OC$, so triangles $OAC$ and $OBC$ are both isosceles. Their base angles together make up the triangle's angles at $A$, $B$ and $C$, and the angle at $C$ is the sum of the other two. Since all three add to $180^\circ$, the angle at $C$ is $90^\circ$.

**How to use it.** It hands you a right-angled triangle, and so Pythagoras, trigonometry, and similar triangles via the altitude. Seeing "semicircle" in a puzzle should prompt you to draw lines from both ends of the diameter to an interesting point on the arc.

**Worked example.** A $w \times h$ rectangle has its corners on a circle. Each corner is a right angle standing on a diagonal, so by the converse each diagonal is a diameter: the circle's diameter is $\sqrt{w^2 + h^2}$.

## Angles in the same segment
id: same-segment
aliases: angles in the same segment; angles in the same segment are equal; same segment; angles subtended by the same arc
blurb: Angles standing on the same chord, from points on the same side of the circle, are equal.

+-- {.key}
If $C$ and $D$ are on the circle on the same side of chord $AB$, then $\angle ACB = \angle ADB$.
=--

**Why.** Both are half of the angle at the centre on arc $AB$.

**How to use it.** It's the standard way to find equal angles inside a circle, to get similar triangles from two crossing chords (that's the proof of the intersecting chords theorem), or to move an angle you know around the circle to where you need it.

## Cyclic quadrilaterals
id: cyclic-quadrilateral
aliases: cyclic quadrilateral; cyclic quadrilaterals; concyclic; opposite angles of a cyclic quadrilateral; angles in a cyclic quadrilateral; opposite angles in a cyclic quadrilateral
blurb: A four-sided shape with its corners on a circle has opposite angles adding to 180°.

+-- {.key}
If $ABCD$ has all four corners on a circle, then
$$\angle A + \angle C = 180^\circ, \qquad \angle B + \angle D = 180^\circ$$
And conversely: if opposite angles add to $180^\circ$, the four points lie on a circle.
=--

**Why.** The angles at $A$ and $C$ stand on the two arcs that make up the whole circle. The angles at the centre on those arcs add to $360^\circ$, so the angles at the edge add to half that.

**The hidden-circle trick.** Two right angles standing on the same segment (for example, two perpendiculars dropped onto a line from the ends of a fixed segment) put four points on one circle. Then you can use all the circle theorems on a picture that had no circle drawn.

## Tangent and radius
id: tangent-radius
aliases: angle between a radius and tangent; angle between a tangent and radius; angle between a tangent and a radius; tangent; tangents; tangent to a circle; radius and tangent; tangent meets radius; tangents from a point; equal tangents; angles between a radius and tangent
blurb: A tangent meets the radius at the touching point at a right angle. Two tangents from one point are equal.

+-- {.key}
A tangent to a circle is **perpendicular** to the radius at the point where it touches. The two tangents from an outside point to a circle are **equal in length**.
=--

**Why.** The touching point is the closest point on the tangent line to the centre, and the shortest path from a point to a line is the perpendicular. The equal tangents come from two congruent right-angled triangles (RHS) sharing the line to the centre.

**How to use it.**

- Circle touching a side of a square or triangle: the radius to the touching point is perpendicular to that side, so the centre is exactly $r$ from that side.
- **Two circles touching:** their centres and the touching point are in a straight line, so the distance between the centres is $r_1 + r_2$ (or $r_1 - r_2$ if one is inside the other). Pythagoras on the centres usually finishes the puzzle.

**Worked example.** A circle of radius $r$ sits in the corner of a square, touching two sides. Its centre is at $(r, r)$, so the corner is $\sqrt2\,r$ from the centre and $(\sqrt2 - 1)r$ from the circle.

## Alternate segment theorem
id: alternate-segment
aliases: alternate segment theorem; alternate segment; tangent-chord angle
blurb: The angle between a tangent and a chord equals the angle the chord makes in the opposite segment.

+-- {.key}
The angle between a tangent at $A$ and the chord $AB$ equals the angle $\angle ACB$ at any point $C$ on the circle on the other side of the chord.
=--

**Why.** Draw the diameter from $A$. The angle between it and the tangent is $90^\circ$. The angle in a semicircle and angles in the same segment do the rest.

**How to use it.** It turns an angle outside the circle (with a tangent) into an angle inside it, ready for angle chasing.

## Chords and perpendicular bisectors
id: chords
aliases: chord; chords; chord properties; properties of chords; perpendicular bisector of a chord; perpendicular bisector; perpendicular bisectors; bisects; bisect; bisector; perpendicular from the centre; equal chords
blurb: The perpendicular from the centre to a chord cuts it in half, so the centre lies on every chord's perpendicular bisector.

+-- {.key}
The line from the centre perpendicular to a chord **cuts it in half**. Equivalently, the **perpendicular bisector** of any chord passes through the centre. Equal chords are the same distance from the centre.
=--

**Why.** The centre and the two ends of the chord make an isosceles triangle (two radii). Its line of symmetry is perpendicular to the chord and goes through the midpoint.

**How to use it.**

- A chord of length $2h$ at distance $d$ from the centre gives $r^2 = h^2 + d^2$.
- **Finding a centre:** the perpendicular bisectors of two chords cross at the centre. When a circle passes through two known points, its centre is on the perpendicular bisector of the segment between them: that's usually where to put your unknown.

**Worked example.** A circle passes through two adjacent corners of a unit square and touches the opposite side. Its centre is on the square's vertical midline, at height $y$, with $r = 1 - y$ (touching the top). Then $\left(\frac12\right)^2 + y^2 = (1 - y)^2$, so $y = \frac38$ and $r = \frac58$.

## Area and circumference of a circle
id: circle-area
aliases: area of a circle; circle area; circle areas; circumference; area of a sector; sector; sectors; radius; diameter; circle; circles; quarter circle; quarter circles; semi-circle; semicircle; semi-circles; arc length; area of a semi-circle; radii; segment; segments; concentric
blurb: Area πr², circumference 2πr, and a sector is the same fraction of each as its angle is of 360°.

+-- {.key}
$$\text{area} = \pi r^2 \qquad \text{circumference} = 2\pi r \qquad \text{sector of angle }\theta: \ \frac{\theta}{360^\circ}\pi r^2$$
A semicircle is half, a quarter circle a quarter.
=--

**The key idea in these puzzles: work with $r^2$.** You rarely need $r$ itself. Pythagoras gives $r^2$ directly, and the area is $\pi r^2$. Many answers come out with the $\pi$ cancelling, when a curved region is compared with another curved region.

**Areas scale with the square.** A semicircle on a side twice as long has four times the area. Two quarter circles of radius $r$ have the same area as a semicircle of radius $r$, and four of them make a whole circle.

**Segment (the piece between a chord and its arc).** It's the sector minus the triangle:
$$\frac{\theta}{360^\circ}\pi r^2 - \frac12 r^2 \sin\theta$$
For a quarter circle, the segment is $\frac{\pi}{4}r^2 - \frac12 r^2$.

## Incircles and circumcircles
id: incircle-circumcircle
aliases: in-circle; incircle; inscribed circle; circumcircle; circumscribed circle; circumradius; inradius; incentre; circumcentre
blurb: The circle through a shape's corners, and the circle touching its sides, and how to find their radii.

+-- {.key}
- **Circumcircle**: passes through all the vertices. Its centre is where the perpendicular bisectors of the sides meet.
- **Incircle**: touches all the sides. Its centre is where the angle bisectors meet.
- For any triangle with area $A$ and semi-perimeter $s$: $\text{inradius} = \frac{A}{s}$.
=--

**Why $r = \frac{A}{s}$.** Join the incentre to the three corners. That cuts the triangle into three triangles, each with height $r$ and one side as base. Their areas add to $\frac12 r(a + b + c) = rs$.

**Quick values.**

- Right-angled triangle with legs $a$, $b$ and hypotenuse $c$: inradius $\frac{a + b - c}{2}$, circumradius $\frac c2$.
- Equilateral triangle with side $s$: inradius $\frac{s}{2\sqrt3}$, circumradius $\frac{s}{\sqrt3}$.
- Square with side $s$: inradius $\frac s2$, circumradius $\frac{s}{\sqrt2}$, so the circumcircle has twice the area of the incircle.

## Lunes
id: lune
aliases: lune; lunes; lune of Hippocrates; Hippocrates
blurb: Crescent shapes whose curved areas cancel out, leaving an area with no π.

+-- {.key}
**Lune of Hippocrates:** draw semicircles outward on the two short sides of a right-angled triangle, and the semicircle on the hypotenuse over the triangle. The two crescents (lunes) outside the big semicircle have the same total area as the triangle.
=--

**Why.** By Pythagoras, the two small semicircles together have the same area as the big one (semicircle areas are proportional to the squares of their diameters). Take the big semicircle away from "triangle + two small semicircles" and only the triangle's area is left over in the lunes.

**The general lesson.** When curved regions are added and subtracted, the $\pi$ terms often cancel. Write each area as (circle part) + (polygon part), collect the circle parts, and check whether they total zero.

# Area

## Area of a triangle
id: triangle-area
aliases: area of a triangle; triangle area; triangle areas; area; areas; base times height; half base times height; triangles; triangle; same base same height; perpendicular height
blurb: Half base times height, and its powerful consequence: triangles with the same base and height have the same area.

+-- {.key}
$$\text{area} = \tfrac12 \times \text{base} \times \text{perpendicular height}$$
=--

**The two consequences that solve puzzles.**

1. **Same base, same height, same area.** Slide the tip of a triangle along a line parallel to its base and its area doesn't change. (This is shearing; see the invariance principle.)
2. **Same height, areas in the ratio of the bases.** Triangles with their tips at the same point and bases on the same line have areas proportional to their bases. A line from a vertex to the midpoint of the opposite side (a median) cuts a triangle into two equal areas.

**Choose the base wisely.** Any side can be the base. Pick the one where the height is easy, often a side lying along an edge of a square, so the height is just the square's side.

**Worked example.** A triangle has its base along the bottom of a $6 \times 6$ square, from one corner to the bottom midpoint, and its tip anywhere on the top edge. Area $= \frac12 \times 3 \times 6 = 9$, wherever the tip is.

## Crossed trapezium
id: crossed-trapezium
aliases: crossed trapezium; butterfly; bow tie; trapezium diagonals; crossed trapezia
blurb: The diagonals of a trapezium cut it into four triangles; the two side triangles always have equal area.

+-- {.key}
Draw both diagonals of a trapezium with parallel sides $a$ (top) and $b$ (bottom). They cut it into four triangles:

- the **two side triangles** have **equal area**,
- the top and bottom triangles are similar with ratio $a : b$,
- if the top and bottom triangles have areas $P$ and $Q$, each side triangle has area $\sqrt{PQ}$.
=--

<svg class="pz-diag" viewBox="0 0 240 140" width="240" height="140" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><path d="M80 20 L160 20 L220 120 L20 120 Z"/><path d="M80 20 L220 120 M160 20 L20 120"/></g><path d="M80 20 L120 48.6 L20 120 Z" fill="currentColor" opacity="0.18"/><path d="M160 20 L120 48.6 L220 120 Z" fill="currentColor" opacity="0.18"/></svg>

**Why the side triangles are equal.** Triangle (bottom-left corner, bottom-right corner, top-left corner) and triangle (bottom-left, bottom-right, top-right) share the base $b$ and have the same height, so they have equal area. Both contain the bottom triangle; take it away and the two side triangles are left, equal.

**Why $\sqrt{PQ}$.** The diagonals cut each other in the ratio $a : b$. So a side triangle and the top triangle share a height and have bases in the ratio $b : a$, giving side $= P \cdot \frac ba$, and $Q = P \cdot \frac{b^2}{a^2}$.

**How to spot it.** Any time two lines cross inside a pair of parallel lines, especially the sides of a square or rectangle.

## Dissection
id: dissection
aliases: dissection; dissections; cutting up; rearrangement; rearranging; splitting; decomposition; dissecting
blurb: Cut the shape into pieces you know, or rearrange the pieces into a shape you know.

+-- {.key}
Cutting a shape into pieces and moving them around never changes the total area. So:

- **cut** a strange region into triangles, rectangles and sectors, and add up,
- **rearrange** pieces into a simpler shape with the same area,
- **subtract**: the shaded area is often (big simple shape) − (unshaded pieces).
=--

**How to look for one.** Draw extra lines through points that matter (centres, corners, midpoints) and look for congruent pieces: a piece that's shaded in one place may match an unshaded piece somewhere else and can be swapped. Grid lines through the corners of squares, or the triangular grid inside a hexagon, often show the answer as "this many identical pieces out of that many".

**Worked example.** A square has a quarter circle drawn in from two opposite corners. The two curved pieces overlap in a lens. Lens area $= 2 \times \text{quarter circle} - \text{square} = 2 \cdot \frac{\pi}{4}s^2 - s^2 = \left(\frac\pi2 - 1\right)s^2$, by counting each region in a sum.

## Tessellation
id: tessellation
aliases: tessellation; tessellations; tiling; tile; tiles; grid; tessellate
blurb: Repeating the shape (or a grid of it) shows what fraction of the area each piece is.

+-- {.key}
Fill the area with copies of one small shape (squares, equilateral triangles, small hexagons). The shaded region then becomes a count of tiles, and its area a fraction of the whole.
=--

**When it works.** Shapes built from squares, equilateral triangles and hexagons, whose corners all land on one grid. In a hexagon, a triangular grid of side $\frac s2$ or $\frac s3$ usually catches every corner in the picture.

**Half tiles.** A diagonal through a grid square or a parallelogram of two triangles cuts it exactly in half, so count those as halves.

## Shearing
id: shearing
aliases: shearing; shear; sliding; slide the vertex; shears
blurb: Slide a vertex parallel to the opposite side: the shape's area doesn't change.

+-- {.key}
Moving a triangle's tip along a line parallel to its base keeps the base and the height the same, so **the area doesn't change**. The same goes for sliding the top side of a parallelogram along its line.
=--

<svg class="pz-diag" viewBox="0 0 260 120" width="260" height="120" aria-hidden="true"><path d="M10 25 H250" stroke="currentColor" stroke-dasharray="4 4" fill="none" opacity="0.5"/><g fill="none" stroke="currentColor" stroke-width="2"><path d="M60 100 L140 100 L40 25 Z"/><path d="M60 100 L140 100 L210 25 Z" opacity="0.5"/></g></svg>

**How to use it.** Slide an awkward vertex to a convenient place: a corner of the square, the foot of a perpendicular, or onto another line so two triangles merge into one. Each slide must be along a line parallel to the base you're keeping.

**Worked example.** A triangle has its base on the bottom of a square and its tip somewhere on the top edge. Slide the tip to the top-left corner: now it's a right-angled triangle with area $\frac12 \times \text{base} \times \text{side}$.

## Invariance principle
id: invariance
aliases: invariance principle; invariance principles; Agg invariance principle; strong invariance principle; weak invariance principle; invariance; the puzzle is invariant; special case; extreme case
blurb: If the puzzle has one answer, it has that answer in the easiest case too. Move the free parts to somewhere convenient.

+-- {.key}
Catriona Agg's puzzles give just enough information for one answer. If something in the picture isn't fixed by what you're told (a point that could slide, a size that could vary), the answer can't depend on it. So **move it to the easiest position**, even an extreme one, and work out the answer there.
=--

**How to use it.**

1. Ask: what in this picture could change without breaking the information given?
2. Push it to a special position: shrink a square to nothing, slide a point to a corner, make a rectangle into a square, make two circles the same size.
3. Solve that easy case.

**Example.** Two circles share a centre. A chord of the outer circle, $10$ long, just touches the inner one. What's the area of the ring between them? Neither radius is given, so the answer can't depend on them: shrink the inner circle to a point. The chord becomes a diameter of the outer circle, radius $5$, and the ring is the whole circle: $25\pi$. (Pythagoras confirms it in general: see *difference of two squares*.)

+-- {.watch}
**This finds the answer, not a proof.** It relies on the puzzle being well posed. It's a great way to check an answer or get a target, but to be sure, show *why* the free part doesn't matter: usually by shearing, similar triangles, or an area that stays constant. The **strong** version of the principle claims the answer is the same in every allowed position; the **weak** version only uses it to guess.
=--

## Symmetry
id: symmetry
aliases: symmetry; symmetric; symmetrical; reflection; reflections; line of symmetry; mirror
blurb: A line or point the picture is symmetric about halves the work, and often shows equal lengths for free.

+-- {.key}
If the picture is symmetric about a line, everything on one side equals its mirror image. Shapes on the line of symmetry are cut into two equal halves, and the line crosses any segment joining mirror-image points at right angles.
=--

**How to use it.**

- Work out half of the shape and double it.
- The centre of a circle drawn symmetrically lies on the line of symmetry, which pins one coordinate.
- A puzzle whose answer is a fraction of the whole often splits into identical symmetric parts.

**Reflection as a tool.** Reflecting part of the picture in a line can put a piece next to its match, or straighten a bent path (the shortest route from $A$ to a line and then to $B$ is found by reflecting $B$ in the line).

## Rotations and transformations
id: transformations
aliases: rotation; rotations; transformation; transformations; translation; translations; rotate; rotational symmetry; enlargement
blurb: Turning or sliding part of the picture moves a region to where it's easier to measure.

+-- {.key}
Rotations, reflections and translations keep every length, angle and area. An **enlargement** by scale factor $k$ multiplies lengths by $k$ and areas by $k^2$.
=--

**How to use it.**

- **Quarter turns about a square's centre or corner.** Two squares sharing a corner: turn one triangle a quarter turn about that corner and it lands exactly on another, showing they're congruent.
- **Rotate a piece into a gap.** A shaded region with a curved edge can often be swung round into the matching unshaded hole, making a simple shape.
- **Rotational symmetry.** A shape with $n$-fold rotational symmetry (a regular hexagon has 6-fold) is made of $n$ identical pieces around its centre, so a shaded part may be exactly $\frac1n$ of it.
