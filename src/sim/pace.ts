import { clamp } from './core';
/** The pace of a skirmish, after World in Conflict: a small force first, more to spend at every escalation, and a control bar that ends the match. Settled by vote, then by simulation. */
export const RAMP = { start: 1400, steps: [0, 700, 1000, 1400] };
/** How far into the fight we are: 0 at the start, 1 at fifteen minutes, climbing slowly and then steeply. */
export const heat = (time: number) => (clamp(time, 0, 1500) / 900) ** 2.2;
/** Units one commander may have in the field. */
export const MAX_UNITS = 5;
/** Australia fields more, in lighter armour: places on top of that, and the share of a Pact-grade hull its vehicles keep. Their guns are untouched, and everything it buys costs a little less, squads by less than machines. With two places more and lower prices its losses weigh a little more on the control bar. */
export const NUMBERS = { extra: 2, hull: 0.83, price: 0.89, men: 0.92, toll: 1.04 }; export const places = (team: number) => MAX_UNITS + (team === 0 ? NUMBERS.extra : 0);
/** Losing something costs: this share of its price comes back, over this many seconds. */
export const REFUND = 0.35; export const refundTime = (time: number) => 100 - 60 * Math.min(1, heat(time));
/** Points a second for everyone, while their force and purse are below what they have been issued. */
export const income = (time: number) => 0.7 + 3.3 * Math.min(1.3, heat(time));
/** Command points a second for fire support. */
export const command = (time: number) => 0.05 + 0.085 * Math.min(1.3, heat(time));
/** Control bar given to the enemy per 1000 points of units lost, and how much more a veteran is worth per level. */
export const TOLL = 1, TOLL_RANK = 0.35;
/** Points for taking a point: more than anything else a squad can do in a minute. */
export const CAPTURE = 130;
/** Seconds of digging, with one unit in the circle, until each position stands. The longer somebody stays, the stronger it gets. */
export const DIG = { at: [20, 60, 115, 180, 250], order: ['fort_mg', 'fort_at', 'fort_aa', 'fort_mg', 'fort_at'] };
/** Share of the bar per second at the start of a match, by how many more points one side holds than the other. */
const RATE = [0, 0.075, 0.115, 0.165, 0.23, 0.32], THREE = [0, 0.085, 0.16, 0.28];
/** How fast the control bar moves, towards whoever holds more. It crawls early and races late, and runs back towards the middle faster than it runs out. */
export function control(lead: number, points: number, time: number, dom: number): number {
  const n = Math.abs(lead), s = Math.sign(lead), T = points > 3 ? RATE : THREE; return s * T[Math.min(n, T.length - 1)] * (0.24 + 2.5 * heat(time)) * (dom && s !== Math.sign(dom) ? 2.1 : 1);
}
