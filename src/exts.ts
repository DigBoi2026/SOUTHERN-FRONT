// Loads every plug-in feature (src/parts/x-*.ts) and every map dressing pass (src/parts/d-*.ts). Import this before creating a World.
import { PART } from './parts';
import { register, type Ext } from './sim/ext';
import { UNITS, BUY_ORDER, heavier, type UnitDef } from './sim/units';
import { MAPS } from './sim/allmaps';
import { Rng } from './sim/core';
import { heightAt } from './sim/nav';
export const DRESSED: string[] = [];
export function addUnits(L: UnitDef[] | undefined) { for (const d of L ?? []) { if (UNITS[d.id] !== d) heavier(d); UNITS[d.id] = d; if (!d.fort && !BUY_ORDER.includes(d.id)) BUY_ORDER.push(d.id); } }
for (const [slug, m] of Object.entries(PART)) {
  if (slug.startsWith('x-') && m.ext) { register(m.ext as Ext); addUnits(m.ext.units); if (m.radio && PART.radio) Object.assign(PART.radio.RADIO, m.radio); if (m.sounds && PART['a-sfx']) Object.assign(PART['a-sfx'].SFX, m.sounds); if (m.loops && PART['a-ambient']) Object.assign(PART['a-ambient'].LOOPS, m.loops); if (m.fx && PART['fx-library']) Object.assign(PART['fx-library'].FX, m.fx); if (m.icons && PART.icons) Object.assign(PART.icons.ICONS, m.icons); }
  if (slug.startsWith('d-') && m.dress) { const id = slug.slice(2), q = MAPS[id]; if (!q) continue; const make = q.make.bind(q); DRESSED.push(id); Object.defineProperty(q, 'make', { configurable: true, value: () => { const d = make(); m.dress(d, new Rng(id.length * 7919 + 17)); return d; } }); }
}
void heightAt;
