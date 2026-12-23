// The hero figure's two ends: the DNA strip and the crowd. See src/lib/story.mjs.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IRIS, iris } from '../src/lib/iris.mjs';
import { CROWD, HELIX, crowd, helix } from '../src/lib/story.mjs';

const { findings } = iris();

test('the helix strip repeats, so its loop has no seam', () => {
  const strip = helix();
  assert.equal(strip.width, strip.loop * HELIX.loops);
  assert.equal(strip.slide, 1 / HELIX.loops);
  // The same number of variant dots in every loop, one loop apart.
  const perLoop = HELIX.variants.length;
  assert.equal(strip.variantDots.length, perLoop * HELIX.loops);
  strip.variantDots.slice(perLoop).forEach(([x, y], index) => {
    const [x0, y0] = strip.variantDots[index];
    assert.ok(Math.abs(x - x0 - strip.loop) < 0.01, `variant dot ${index} is not one loop on from its twin`);
    assert.equal(y, y0);
  });
});

test('each variant rung lines up with a dot, so one can turn into the other', () => {
  const rungStep = HELIX.turn / HELIX.rungsPerTurn;
  const dotStep = HELIX.turn / HELIX.dotsPerTurn;
  assert.ok(Math.abs(helix().pitch - dotStep) < 1e-3, 'the dot spacing was rounded too far');
  for (const rung of HELIX.variants) {
    const dots = (rung * rungStep) / dotStep;
    assert.ok(Math.abs(dots - Math.round(dots)) < 1e-9, `rung ${rung} falls between two dots`);
    // ...and it is not one of the rungs left out where the strands cross.
    assert.ok(Math.abs(Math.sin((2 * Math.PI * rung) / HELIX.rungsPerTurn)) >= 0.3, `rung ${rung} is at a crossing`);
  }
});

for (const [name, vertical] of [['wide', false], ['tall', true]]) {
  test(`the ${name} crowd is 100 people with 8 picked out`, () => {
    const layout = crowd(findings, { vertical });
    assert.equal(layout.everyone.flat().length + layout.carriers.length, 100);
    assert.equal(layout.carriers.length, 8);
    assert.equal(layout.carriers.length, CROWD.genes.length);
  });

  test(`in the ${name} crowd every wire has a gap to itself and starts at the ring`, () => {
    const { highlighted, depth, breadth } = CROWD[name];
    const lines = highlighted.map(([, line]) => line);
    assert.equal(new Set(lines).size, lines.length, 'two highlighted people share a line');
    for (const [rank, line] of highlighted) {
      assert.ok(rank >= 0 && rank < depth && line >= 0 && line < breadth, `[${rank}, ${line}] is outside the crowd`);
    }
    const layout = crowd(findings, { vertical });
    const start = vertical ? `M${CROWD.span / 2} 0C` : `M0 ${CROWD.span / 2}C`;
    for (const carrier of layout.carriers) assert.ok(carrier.wire.startsWith(start), carrier.wire);
  });

  test(`the ${name} crowd is as wide as the ring it sits beside`, () => {
    const layout = crowd(findings, { vertical });
    assert.equal(vertical ? layout.width : layout.height, IRIS.size);
  });
}

test('every highlighted person is tied to a finding in the ring', () => {
  const genes = new Set(findings.map((finding) => finding.gene));
  for (const gene of CROWD.genes) assert.ok(genes.has(gene), `${gene} is not a finding in iris.mjs`);
  assert.equal(new Set(CROWD.genes).size, CROWD.genes.length);
});

test('the mark is a right-handed helix that fits its box', async () => {
  const { MARK, mark } = await import('../src/lib/iris.mjs');
  const shape = mark();
  // Every coordinate, with the round ends of the strokes, stays inside the 16 x 32 box.
  const numbers = (shape.front + shape.back).match(/-?\d+(\.\d+)?/g).map(Number);
  const xs = numbers.filter((_, index) => index % 2 === 0);
  const ys = numbers.filter((_, index) => index % 2 === 1);
  const half = MARK.stroke / 2;
  assert.ok(Math.min(...xs) - half >= 0 && Math.max(...xs) + half <= MARK.width, 'a strand leaves the box sideways');
  assert.ok(Math.min(...ys) - half >= 0 && Math.max(...ys) + half <= MARK.height, 'a strand leaves the box at an end');
  // DNA is right-handed: the strand in front rises to the right, so reading down the mark
  // its x falls. The front path starts at the top.
  const [startX, startY] = shape.front.match(/^M(-?[\d.]+) (-?[\d.]+)/).slice(1).map(Number);
  assert.ok(startY < MARK.height / 2 && startX > MARK.width / 2, 'the helix is left-handed');
  // Exactly one base pair is picked out, and it sits at the centre.
  const variants = shape.rungs.filter((rung) => rung.variant);
  assert.equal(variants.length, 1);
  assert.match(variants[0].d, new RegExp(`^M[\\d.]+ ${MARK.height / 2}H`));
});
