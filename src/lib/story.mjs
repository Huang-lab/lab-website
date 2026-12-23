// Geometry for the two ends of the hero figure. The middle, the genome ring, is in iris.mjs.
// Plain JavaScript with no dependencies.
//
//   Helix   A strip of double helix that slides towards the ring and dissolves into dots, the
//           way sequencing turns DNA into data. A few rungs, and the dots they become, are in
//           the accent colour: the variants.
//   Crowd   100 people, 8 of them highlighted and wired to the ring. 8 in 100 is the share of
//           patients who carried an inherited risk variant in the lab's study of 10,389 adult
//           cancers (Cell, 2018).

const fixed = (value) => Number(value.toFixed(2));

// ---------------------------------------------------------------------------------------------
// The helix
// ---------------------------------------------------------------------------------------------

export const HELIX = {
  turn: 250, // length of one full turn
  amplitude: 82,
  height: 210, // height of the strip
  rungsPerTurn: 12,
  dotsPerTurn: 21,
  turnsPerLoop: 3, // the pattern repeats after this many turns
  loops: 3, // loops drawn, so the strip can slide by one loop and still fill the view
  variants: [4, 16, 32], // which rungs of a loop are variants; multiples of 4, so each lines up with a dot
  lanes: [-28, -14, 0, 14, 28], // rows of dots, measured from the middle of the strip
};

/**
 * The strip, drawn left to right. It repeats every `loop` units, so sliding it by one loop
 * (`slide` of its width) brings it back to where it started.
 */
export function helix() {
  const { turn, amplitude, height, rungsPerTurn, dotsPerTurn, turnsPerLoop, loops, variants, lanes } = HELIX;
  const middle = height / 2;
  const loop = turn * turnsPerLoop;
  const width = loop * loops;

  // Each strand is a wave. Between one crest and the next it passes either in front of the
  // other strand or behind it, so the strands are cut at the crests and sorted into two paths.
  const half = turn / 2;
  const handle = half * 0.3642; // makes a curve that is close to a sine wave
  const front = [];
  const back = [];
  for (let n = -1; turn / 4 + n * half < width; n++) {
    const from = turn / 4 + n * half;
    const to = from + half;
    const odd = Math.abs(n) % 2 === 1;
    for (const strand of [1, -1]) {
      const y1 = middle + strand * (odd ? -1 : 1) * amplitude;
      const y2 = middle - strand * (odd ? -1 : 1) * amplitude;
      const path = `M${fixed(from)} ${y1}C${fixed(from + handle)} ${y1} ${fixed(to - handle)} ${y2} ${fixed(to)} ${y2}`;
      ((strand === 1) === odd ? front : back).push(path);
    }
  }

  // Rungs join the strands. Where the strands cross there is no room for one.
  const rungStep = turn / rungsPerTurn;
  const rungsPerLoop = rungsPerTurn * turnsPerLoop;
  const rungs = [];
  const variantRungs = [];
  for (let k = 0; k * rungStep <= width; k++) {
    const x = k * rungStep;
    const reach = amplitude * Math.sin((2 * Math.PI * x) / turn);
    if (Math.abs(reach) < amplitude * 0.3) continue;
    const path = `M${fixed(x)} ${fixed(middle - reach)}V${fixed(middle + reach)}`;
    (variants.includes(k % rungsPerLoop) ? variantRungs : rungs).push(path);
  }

  // The dots the helix dissolves into. A variant rung becomes a variant dot at the same place.
  const variantDots = [];
  for (let index = 0; index < loops; index++) {
    variants.forEach((rung, order) => {
      variantDots.push([fixed(index * loop + rung * rungStep), middle + lanes[order % lanes.length]]);
    });
  }

  return {
    width,
    height,
    loop,
    slide: 1 / loops,
    front: front.join(''),
    back: back.join(''),
    rungs: rungs.join(''),
    variantRungs: variantRungs.join(''),
    lanes: lanes.map((offset) => `M0 ${middle + offset}H${width}`),
    pitch: Number((turn / dotsPerTurn).toFixed(4)), // exact enough that the dots do not drift along the strip
    variantDots,
  };
}

// ---------------------------------------------------------------------------------------------
// The crowd
// ---------------------------------------------------------------------------------------------

/** One person, drawn around (0, 0) to fit a square cell of `cell` units. */
export const PERSON = {
  cell: 34,
  head: { cy: -8, r: 5 },
  body: 'M-9 13v-3a9 9 0 0 1 18 0v3z',
};

export const CROWD = {
  span: 640, // matches the ring, so the two line up
  // `depth` is how many people deep the crowd is, away from the ring; `breadth` is how many
  // across. `fan` is the room the wires get to spread out before they reach the crowd.
  // `highlighted` lists who is picked out, as [how deep, how far across], counting from 0.
  // No two share a line across, so each wire has a gap to itself.
  wide: {
    // to the right of the ring
    depth: 10,
    breadth: 10,
    cell: 38,
    fan: 110,
    highlighted: [[6, 0], [2, 1], [8, 2], [4, 4], [9, 5], [1, 6], [7, 8], [3, 9]],
  },
  tall: {
    // below the ring, on narrow screens
    depth: 5,
    breadth: 20,
    cell: 30,
    fan: 92,
    highlighted: [[2, 1], [4, 3], [1, 6], [3, 8], [0, 11], [4, 13], [2, 16], [3, 18]],
  },
  // Each highlighted person is tied to one finding in the ring, in the same order, and lights
  // up when the scan reaches it.
  genes: ['BRCA2', 'TREM2', 'MSH2', 'APOE', 'MLH1', 'CHEK2', 'SPI1', 'BRCA1'],
};

/**
 * The crowd and its wires. `findings` comes from iris(); `vertical` lays the crowd out below
 * the ring instead of to its right. The wires leave the ring at (0, span / 2), or at
 * (span / 2, 0) when vertical.
 */
export function crowd(findings, { vertical = false } = {}) {
  const { span, genes } = CROWD;
  const { depth, breadth, cell, fan, highlighted } = vertical ? CROWD.tall : CROWD.wide;
  const scale = fixed(cell / PERSON.cell);

  // "Flow" runs away from the ring and "cross" runs across it; `at` turns the pair into x, y.
  const at = (flow, cross) => (vertical ? [fixed(cross), fixed(flow)] : [fixed(flow), fixed(cross)]).join(' ');
  const firstFlow = fan + 12 + cell / 2;
  const firstCross = span / 2 - (breadth * cell) / 2 + cell / 2;
  const length = fan + 12 + depth * cell + 8;
  const geneAt = new Map(highlighted.map(([rank, line], index) => [`${rank},${line}`, genes[index]]));

  // A wire fans out from the ring, runs along the gap beside its line of people, and turns
  // in to touch its person: under them when the crowd is wide, at their side when tall.
  const corner = 3;
  const hook = vertical ? { along: 7 * scale, reach: 9.5 * scale } : { along: 0, reach: 13.5 * scale };
  const wire = (flow, cross) => {
    const lane = cross + cell / 2;
    const turn = flow + hook.along;
    return (
      `M${at(0, span / 2)}C${at(fan * 0.6, span / 2)} ${at(fan * 0.4, lane)} ${at(fan, lane)}` +
      `L${at(turn - corner, lane)}Q${at(turn, lane)} ${at(turn, lane - corner)}L${at(turn, cross + hook.reach)}`
    );
  };

  const everyone = []; // grouped by distance from the ring, so they can appear in a wave
  const carriers = [];
  for (let rank = 0; rank < depth; rank++) {
    const group = [];
    for (let line = 0; line < breadth; line++) {
      const flow = firstFlow + rank * cell;
      const cross = firstCross + line * cell;
      const gene = geneAt.get(`${rank},${line}`);
      if (gene) {
        const finding = findings.find((entry) => entry.gene === gene);
        if (!finding) throw new Error(`story.mjs: no finding called ${gene} in iris.mjs`);
        carriers.push({ gene, angle: finding.angle, at: at(flow, cross), wire: wire(flow, cross) });
      } else {
        group.push(at(flow, cross));
      }
    }
    everyone.push(group);
  }

  return {
    width: vertical ? span : length,
    height: vertical ? length : span,
    scale,
    everyone,
    carriers,
  };
}
