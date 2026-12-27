// Adds the maps built as separate parts to the built-in list.
import { N, setGrid } from './core';
import { MAPS, type MapData } from './maps';
import { make as redcentre } from '../parts/redcentre'; import { make as monsoon } from '../parts/monsoon'; import { make as thecrossing } from '../parts/thecrossing'; import { make as southbound } from '../parts/southbound'; import { make as highcountry } from '../parts/highcountry'; import { make as peninsula } from '../parts/peninsula';
/** Makes a map to read its details without disturbing the map in use. */
export function peek<T>(f: () => T): T { const n = N; setGrid(160); try { return f(); } finally { setGrid(n); } }
for (const [id, make] of Object.entries({ southbound, highcountry, peninsula, monsoon, redcentre, thecrossing })) { let i: MapData | null = null; const get = () => (i ??= peek(make)); MAPS[id] = { get name() { return get().name; }, get place() { return get().place; }, get blurb() { return get().blurb; }, make }; }
// The 2 km maps. Skirmish offers these; the small maps above stay for the campaign.
export const BIG = ['bigeast', 'bigwheat', 'bigranges'];
/** What the skirmish screen offers. One map until the game is settled on it; add ids from BIG to open the others. */
export const PLAY = ['bigeast'];
import { make as bigeast } from '../parts/bigeast'; import { make as bigwheat } from '../parts/bigwheat'; import { make as bigranges } from '../parts/bigranges'; import { make as proving } from '../parts/proving';
for (const [id, make] of Object.entries({ bigeast, bigwheat, bigranges, proving: () => proving() })) { let i: MapData | null = null; const get = () => (i ??= peek(make)); MAPS[id] = { get name() { return get().name; }, get place() { return get().place; }, get blurb() { return get().blurb; }, make }; }
export * from './maps';
