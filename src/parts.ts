// Collects everything the parts export into flat tables.
import type { BuildingModel, Model, Geo } from './render/kit';
const mods = import.meta.glob('./parts/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;
const slug = (p: string) => p.replace(/^.*\/|\.ts$/g, '');
export const PART: Record<string, any> = {};
export const MODELS: Record<string, (r: () => number) => Model> = {};
export const BUILDINGS: Record<string, (s: { w: number; d: number; h: number }, r: () => number) => BuildingModel> = {};
/** Fine detail for each model, see render/details.ts. */
export const DETAILS: Record<string, any[]> = {};
export let RUBBLE: Record<string, (w: number, d: number, r: () => number) => Geo> = {};
for (const [p, m] of Object.entries(mods)) { const s = slug(p); if (s.startsWith('_')) continue; PART[s] = m; if (m.models) Object.assign(MODELS, m.models); if (m.details) for (const [k, L] of Object.entries(m.details as Record<string, any[]>)) (DETAILS[k] ??= []).push(...L); if (m.buildings) Object.assign(BUILDINGS, m.buildings); if (m.rubble) RUBBLE = m.rubble as typeof RUBBLE; }
