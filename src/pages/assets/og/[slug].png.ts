import type { APIRoute } from 'astro';
import { ogCards, renderOg, type OgCard } from '../../../lib/og';

export function getStaticPaths() {
  return ogCards.map((c) => ({ params: { slug: c.slug }, props: c }));
}

export const GET: APIRoute = async ({ props }) =>
  new Response(await renderOg(props as OgCard), { headers: { 'Content-Type': 'image/png' } });
