import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT =
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF';

// The public address. On GitHub the deploy workflow passes in whatever address GitHub Pages
// is serving the site from, so the same code works at huang-lab.github.io/<repository>/
// before the domain is attached and at precisionomics.org afterwards.
const base = (process.env.SITE_BASE || '').replace(/\/$/, '');

export default defineConfig({
  site: process.env.SITE_URL || 'https://precisionomics.org',
  base: base || '/',
  trailingSlash: 'always',
  // Keep the whitespace exactly as written in the page files. With compression on, a line
  // break between a word and a link is dropped ("hosted byOpen Box Science").
  compressHTML: false,
  integrations: [sitemap()],
  // Addresses from the old WordPress site, so existing links and bookmarks keep working.
  redirects: {
    '/science': `${base}/research/`,
    '/members': `${base}/team/`,
    '/publication': `${base}/publications/`,
    '/education': `${base}/join/`,
  },
  // Fonts are served from this site (no third-party requests). The files come from the
  // @fontsource-variable packages, so the build needs no network. Astro generates
  // size-matched fallback fonts, which keeps text from jumping while the fonts load.
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Inter',
      cssVariable: '--font-inter',
      fallbacks: ['ui-sans-serif', 'system-ui', 'sans-serif'],
      options: {
        variants: [
          {
            src: ['@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'],
            weight: '100 900',
            style: 'normal',
            unicodeRange: [LATIN],
          },
          {
            // Accented letters in author names (ş, ğ, ć, ...)
            src: ['@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2'],
            weight: '100 900',
            style: 'normal',
            unicodeRange: [LATIN_EXT],
          },
          {
            src: ['@fontsource-variable/inter/files/inter-latin-wght-italic.woff2'],
            weight: '100 900',
            style: 'italic',
            unicodeRange: [LATIN],
          },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'Newsreader',
      cssVariable: '--font-newsreader',
      fallbacks: ['Georgia', 'serif'],
      options: {
        variants: [
          {
            src: ['@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2'],
            weight: '200 800',
            style: 'normal',
            unicodeRange: [LATIN],
          },
        ],
      },
    },
  ],
});
