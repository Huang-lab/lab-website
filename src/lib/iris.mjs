// Geometry for the lab mark and the ring in the hero figure. Plain JavaScript with no dependencies, so the
// site (src/components) and the favicon and social image (scripts/make-brand.mjs) draw the same shapes.
// The two ends of the hero figure, the DNA going in and the people coming out, are in story.mjs.
//
//   Mark   One turn of the double helix, with the base pair at its exact centre picked out:
//          of the whole genome, the one position that matters.
//   Ring   The 24 chromosomes as a ring. Inside it, a genome-wide scan drawn the way the field
//          draws one (a Manhattan plot, wrapped into a circle): every column of dots is a stretch
//          of the genome, and the tall columns that cross the dashed line are the findings.
//          Lines across the middle join genes that work in the same pathway.

/** Angles are in degrees, clockwise from 12 o'clock. */
export function polar(radius, degrees, centre) {
  const radians = (degrees * Math.PI) / 180;
  return [centre + radius * Math.sin(radians), centre - radius * Math.cos(radians)];
}

const fixed = (value) => Number(value.toFixed(2));

/** SVG path for a clockwise arc from `from` to `to` degrees. */
export function arcPath(radius, from, to, centre) {
  const [x1, y1] = polar(radius, from, centre);
  const [x2, y2] = polar(radius, to, centre);
  const large = to - from > 180 ? 1 : 0;
  return `M${fixed(x1)} ${fixed(y1)}A${radius} ${radius} 0 ${large} 1 ${fixed(x2)} ${fixed(y2)}`;
}

// ---------------------------------------------------------------------------------------------
// The mark
// ---------------------------------------------------------------------------------------------

export const MARK = {
  width: 16,
  height: 32,
  length: 28.6, // of the helix, top to bottom
  amplitude: 6, // how far each strand swings from the middle
  stroke: 3,
  gap: 2.1, // the break in a strand where it passes behind the other
  rungs: [-0.41, 0, 0.41], // base pairs: how far from the middle, as a share of the length
  variant: 1, // which base pair is picked out
  rungStroke: 2.5,
};

/**
 * The mark's shapes, in a 16 x 32 box: two strands (the one in front, and the one behind with
 * its breaks) and the base pairs between them. Draw the base pairs first, then `back`, then
 * `front`. The helix is right-handed, as DNA is: the strand in front rises to the right.
 */
export function mark() {
  const { width, height, length, amplitude, stroke, gap, rungs, variant, rungStroke } = MARK;
  const [cx, cy] = [width / 2, height / 2];
  // `along` runs down the helix from its middle; a strand swings left and right of it.
  const angle = (along) => (2 * Math.PI * along) / length + Math.PI / 2;
  const swing = (along, strand) => strand * amplitude * Math.sin(angle(along));
  const slope = (along, strand) => strand * amplitude * ((2 * Math.PI) / length) * Math.cos(angle(along));
  const curve = (from, to, strand) => {
    const third = (to - from) / 3;
    const point = (along, lean) => `${fixed(cx - swing(along, strand) + lean * slope(along, strand) * third)} ${fixed(cy + along - lean * third)}`;
    return `M${point(from, 0)}C${point(from, -1)} ${point(to, 1)} ${point(to, 0)}`;
  };

  // One turn: the strands are furthest apart at the ends and the middle, and cross at the
  // quarter points. Above the middle one strand is in front, below it the other.
  const [top, upperCross, middle, lowerCross, bottom] = [-0.5, -0.25, 0, 0.25, 0.5].map((share) => share * length);
  const front = curve(top, upperCross, 1) + curve(upperCross, middle, 1) + curve(middle, lowerCross, -1) + curve(lowerCross, bottom, -1);
  const back =
    curve(top, upperCross - gap, -1) + curve(upperCross + gap, middle, -1) + curve(middle, lowerCross - gap, 1) + curve(lowerCross + gap, bottom, 1);

  return {
    width,
    height,
    stroke,
    rungStroke,
    front,
    back,
    rungs: rungs.map((share, index) => {
      const reach = Math.abs(swing(share * length, 1));
      return { d: `M${fixed(cx - reach)} ${fixed(cy + share * length)}H${fixed(cx + reach)}`, variant: index === variant };
    }),
  };
}

// ---------------------------------------------------------------------------------------------
// The hero figure
// ---------------------------------------------------------------------------------------------

/** Chromosome lengths in megabases (GRCh38). */
export const CHROMOSOMES = [
  ['1', 248.96], ['2', 242.19], ['3', 198.3], ['4', 190.21], ['5', 181.54], ['6', 170.81],
  ['7', 159.35], ['8', 145.14], ['9', 138.39], ['10', 133.8], ['11', 135.09], ['12', 133.28],
  ['13', 114.36], ['14', 107.04], ['15', 101.99], ['16', 90.34], ['17', 83.26], ['18', 80.37],
  ['19', 58.62], ['20', 64.44], ['21', 46.71], ['22', 50.82], ['X', 156.04], ['Y', 57.23],
];

// The peaks sit where real genes from the lab's own papers sit: chromosome, position in
// megabases, and height in dots.
const LOCI = [
  { gene: 'MSH2', chromosome: '2', at: 47.4, height: 14 },
  { gene: 'MLH1', chromosome: '3', at: 37.0, height: 17 },
  { gene: 'APC', chromosome: '5', at: 112.7, height: 12 },
  { gene: 'TREM2', chromosome: '6', at: 41.2, height: 15 },
  { gene: 'PMS2', chromosome: '7', at: 6.0, height: 11 },
  { gene: 'PTEN', chromosome: '10', at: 87.9, height: 11 },
  { gene: 'SPI1', chromosome: '11', at: 47.4, height: 16 },
  { gene: 'ATM', chromosome: '11', at: 108.2, height: 12 },
  { gene: 'BRCA2', chromosome: '13', at: 32.3, height: 20 },
  { gene: 'PALB2', chromosome: '16', at: 23.6, height: 11 },
  { gene: 'BRCA1', chromosome: '17', at: 43.1, height: 22 },
  { gene: 'APOE', chromosome: '19', at: 44.9, height: 28 },
  { gene: 'CHEK2', chromosome: '22', at: 28.7, height: 13 },
];

// Genes joined across the middle work together: microglia in Alzheimer's disease,
// repair of broken DNA, and repair of mismatched DNA.
const LINKS = [
  ['TREM2', 'APOE'], ['SPI1', 'APOE'], ['TREM2', 'SPI1'],
  ['BRCA2', 'BRCA1'], ['BRCA2', 'PALB2'], ['ATM', 'BRCA1'], ['ATM', 'CHEK2'],
  ['MSH2', 'MLH1'], ['MLH1', 'PMS2'],
];

export const IRIS = {
  size: 640,
  ring: 304, // the chromosome ring
  ringStroke: 5,
  chromosomeGap: 1.5, // degrees between chromosomes
  baseline: 293, // where each column of dots starts
  step: 5.5, // distance between dots in a column
  dot: 3.2, // dot diameter
  threshold: 6.5, // columns taller than this many dots are findings
  hub: 126, // the inner circle the links hang from
};

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** When things happen in the hero animation, in seconds. */
export const TIMING = {
  period: 16, // the scan goes once round the ring
  start: 2.3, // the figure draws itself first
};

/** The moment the scan first reaches a given angle (degrees clockwise from the top). */
export const hitAt = (angle) => TIMING.start + (angle / 360) * TIMING.period;

/** Everything needed to draw the ring. The same seed always gives the same figure. */
export function iris(seed = 10389) {
  const { size, ring, chromosomeGap, baseline, step, threshold, hub } = IRIS;
  const centre = size / 2;
  const random = mulberry32(seed);
  const point = (radius, degrees) => polar(radius, degrees, centre).map(fixed);

  const total = CHROMOSOMES.reduce((sum, [, length]) => sum + length, 0);
  const perMb = (360 - chromosomeGap * CHROMOSOMES.length) / total;
  const columnStep = ((step / baseline) * 180) / Math.PI; // same spacing around as along

  // Where each chromosome starts and ends on the ring.
  let cursor = chromosomeGap / 2;
  const spans = CHROMOSOMES.map(([name, length]) => {
    const span = { name, from: cursor, to: cursor + length * perMb };
    cursor = span.to + chromosomeGap;
    return span;
  });
  const angleOf = (chromosome, megabase) => spans.find((span) => span.name === chromosome).from + megabase * perMb;
  const loci = LOCI.map((locus) => ({ ...locus, angle: angleOf(locus.chromosome, locus.at) }));

  // One column of dots per step around the ring. Background columns are short, as chance
  // findings are; columns near a locus rise towards it.
  const columns = [];
  spans.forEach((span, chromosome) => {
    const count = Math.max(1, Math.floor((span.to - span.from) / columnStep));
    const offset = (span.to - span.from - (count - 1) * columnStep) / 2;
    for (let index = 0; index < count; index++) {
      const angle = span.from + offset + index * columnStep;
      const height = Math.min(5, 2 + Math.floor(-Math.log(1 - random()) * 0.95));
      columns.push({ angle, chromosome, height, locus: null });
    }
  });
  for (const locus of loci) {
    const nearest = columns.reduce((best, column) =>
      Math.abs(column.angle - locus.angle) < Math.abs(best.angle - locus.angle) ? column : best,
    );
    const middle = columns.indexOf(nearest);
    locus.angle = nearest.angle; // snap to the column so the marker sits on its tip
    for (let distance = -3; distance <= 3; distance++) {
      const column = columns[middle + distance];
      if (!column || column.chromosome !== nearest.chromosome) continue;
      const shape = Math.exp(-((distance / 1.25) ** 2));
      const height = distance === 0 ? locus.height : Math.round(locus.height * shape * (0.7 + 0.5 * random()));
      if (height > column.height) Object.assign(column, { height, locus: locus.gene });
    }
  }

  // A column is one straight stroke; a dash pattern turns it into dots (see the component).
  const stroke = (angle, first, last) => {
    const [x1, y1] = point(baseline - first * step, angle);
    const [x2, y2] = point(baseline - last * step, angle);
    return `M${x1} ${y1}L${x2} ${y2}`;
  };
  const below = Math.floor(threshold); // dots 0..below-1 sit under the dashed line
  const chromosomes = spans.map((span, index) => ({
    name: span.name,
    arc: arcPath(ring, span.from, span.to, centre),
    dots: columns
      .filter((column) => column.chromosome === index)
      .map((column) => stroke(column.angle, 0, Math.min(column.height, below + 1) - 1))
      .join(''),
  }));
  const linked = new Set(LINKS.flat());
  const findings = loci.map((locus) => ({
    gene: locus.gene,
    linked: linked.has(locus.gene), // joined to another gene across the middle
    angle: fixed(locus.angle),
    dots: columns
      .filter((column) => column.locus === locus.gene && column.height > below + 1)
      .map((column) => stroke(column.angle, below + 1, column.height - 1))
      .join(''),
    tip: point(baseline - (locus.height - 1) * step, locus.angle),
    node: point(hub, locus.angle),
    leader: `M${point(baseline - (locus.height + 0.6) * step, locus.angle).join(' ')}L${point(hub, locus.angle).join(' ')}`,
  }));

  // A link bows towards the centre: straight across for genes on opposite sides of the ring,
  // a shallow curve for neighbours.
  const byGene = new Map(findings.map((finding) => [finding.gene, finding]));
  const links = LINKS.map(([from, to]) => {
    const a = byGene.get(from);
    const b = byGene.get(to);
    const apart = Math.abs(a.angle - b.angle) > 180 ? 360 - Math.abs(a.angle - b.angle) : Math.abs(a.angle - b.angle);
    const between = Math.abs(a.angle - b.angle) > 180 ? (a.angle + b.angle) / 2 + 180 : (a.angle + b.angle) / 2;
    const control = point(hub * Math.max(0, 1 - apart / 150) ** 1.6, between);
    return { from, to, angle: a.angle, path: `M${a.node.join(' ')}Q${control.join(' ')} ${b.node.join(' ')}` };
  });

  return {
    size,
    centre,
    chromosomes,
    findings,
    links,
    thresholdRadius: fixed(baseline - threshold * step),
    hubRadius: hub,
  };
}
