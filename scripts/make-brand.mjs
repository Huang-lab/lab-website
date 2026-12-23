#!/usr/bin/env node
// Draw the files that carry the lab mark outside the pages themselves:
//   public/favicon.svg, public/favicon-32.png, public/apple-touch-icon.png, public/og.png
// The shapes come from src/lib/iris.mjs, the same module the site uses, so they always match.
// Run by hand after changing the mark, the hero figure, or the wording below:
//   node scripts/make-brand.mjs

import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { IRIS, MARK, iris, mark, polar } from '../src/lib/iris.mjs';

const out = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));
const DARK = { bg: '#0e1218', ink: '#eeece6', ink3: '#8d96a5', line: '#333c49', accent: '#ff7a45' };

/** The mark on its own (16 x 32), in the given colours. */
function markShapes({ ink, ink3, accent }) {
  const { stroke, rungStroke, front, back, rungs } = mark();
  const strand = (d) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${stroke}" stroke-linecap="round"/>`;
  return (
    rungs
      .map((rung) => `<path d="${rung.d}" fill="none" stroke="${rung.variant ? accent : ink3}" stroke-width="${rungStroke}"${rung.variant ? '' : ' opacity=".75"'}/>`)
      .join('') +
    strand(back) +
    strand(front)
  );
}

/** The mark on a dark tile: readable on light and dark browser tabs alike. */
function tile(size) {
  const scale = 0.84; // of the tile's height
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}">
  <rect width="32" height="32" rx="7" fill="${DARK.bg}"/>
  <g transform="translate(${16 - (MARK.width / 2) * scale} ${16 - (MARK.height / 2) * scale}) scale(${scale})">${markShapes(DARK)}</g>
</svg>
`;
}

/** The hero figure as a still, with the scan caught at one angle. */
function irisShapes(t, scanAt) {
  const figure = iris();
  const c = figure.centre;
  const dots = `stroke-dasharray="0 ${IRIS.step}" stroke-linecap="round" stroke-width="${IRIS.dot}" fill="none"`;
  let s = '';
  for (let i = 0; i < 36; i++) {
    const [a1, a0] = [scanAt - (i + 1) * 2, scanAt - i * 2];
    const [x1, y1] = polar(300, a1, c);
    const [x2, y2] = polar(300, a0, c);
    const [x3, y3] = polar(IRIS.hub, a0, c);
    const [x4, y4] = polar(IRIS.hub, a1, c);
    const opacity = (0.26 * (1 - i / 36) ** 1.5).toFixed(3);
    s += `<path d="M${x1} ${y1}A300 300 0 0 1 ${x2} ${y2}L${x3} ${y3}A${IRIS.hub} ${IRIS.hub} 0 0 0 ${x4} ${y4}Z" fill="${t.accent}" opacity="${opacity}"/>`;
  }
  figure.chromosomes.forEach((chromosome, index) => {
    s += `<path d="${chromosome.arc}" fill="none" stroke="${index % 2 ? t.ink3 : t.ink}" stroke-width="${IRIS.ringStroke}"/>`;
    s += `<path d="${chromosome.dots}" stroke="${t.ink3}" opacity="${index % 2 ? 0.55 : 0.95}" ${dots}/>`;
  });
  s += `<circle cx="${c}" cy="${c}" r="${figure.thresholdRadius}" fill="none" stroke="${t.ink3}" stroke-dasharray="2 5" opacity=".55"/>`;
  s += `<circle cx="${c}" cy="${c}" r="${figure.hubRadius}" fill="none" stroke="${t.line}"/>`;
  for (const link of figure.links) s += `<path d="${link.path}" fill="none" stroke="${t.ink3}" opacity=".45"/>`;
  for (const finding of figure.findings) {
    s += `<path d="${finding.dots}" stroke="${t.accent}" ${dots}/>`;
    if (finding.linked) {
      s += `<path d="${finding.leader}" stroke="${t.accent}" opacity=".4"/>`;
      s += `<circle cx="${finding.node[0]}" cy="${finding.node[1]}" r="2.2" fill="${t.bg}" stroke="${t.accent}" stroke-width="1.2"/>`;
    }
    s += `<circle cx="${finding.tip[0]}" cy="${finding.tip[1]}" r="4.2" fill="${t.accent}"/>`;
  }
  return s;
}

const W = 1200;
const H = 630;
const FIGURE = 760; // drawn larger than the card, so it runs off the right-hand edge
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="${DARK.bg}"/>
  <g transform="translate(${W - FIGURE * 0.72} ${(H - FIGURE) / 2}) scale(${FIGURE / IRIS.size})">${irisShapes(DARK, 318)}</g>
  <g transform="translate(86 84) scale(3.1)">${markShapes(DARK)}</g>
  <text x="80" y="330" font-family="Georgia, serif" font-size="100" fill="${DARK.ink}">Huang Lab</text>
  <text x="86" y="386" font-family="Menlo, monospace" font-size="23" letter-spacing="3.5" fill="${DARK.ink3}">PRECISION OMICS · MOUNT SINAI</text>
  <text x="84" y="500" font-family="Georgia, serif" font-size="33" fill="#bcc3ce">Finding the genes that drive disease.</text>
</svg>`;

await writeFile(out('favicon.svg'), tile(32));
await sharp(Buffer.from(tile(256))).resize(32).png().toFile(out('favicon-32.png'));
await sharp(Buffer.from(tile(720))).resize(180).png().toFile(out('apple-touch-icon.png'));
await sharp(Buffer.from(og)).png({ compressionLevel: 9 }).toFile(out('og.png'));
console.log('wrote favicon.svg, favicon-32.png, apple-touch-icon.png, og.png');
