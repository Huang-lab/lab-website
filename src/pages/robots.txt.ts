import type { APIRoute } from 'astro';
import { href } from '../site.config';

// Generated so the sitemap address always matches where the site is actually served.
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL(href('/sitemap-index.xml'), site)}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
