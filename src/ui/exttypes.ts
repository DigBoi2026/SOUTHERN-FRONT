// What plug-in features may use on the sound and HUD side.
import type { World } from '../sim/world';
export interface SoundApi {
  /** Positional if x and z are given; ref is the distance in metres at which it is still loud. Delay by distance is automatic. */
  play(id: string, vol?: number, o?: { x?: number; y?: number; z?: number; rate?: number; ref?: number; delay?: number; gap?: number }): void;
  /** Keep a loop at this volume (0 stops it). Call it every time from sound.frame. */ loop(id: string, vol: number): void;
  /** Subtitled, spoken line. pri 0..3 */ say(who: string, text: string, pri: number): void;
  music(n: 'calm' | 'tension' | 'battle' | 'dread'): void;
  /** Music and radio fall silent for this many seconds, then return. For rare moments only. */ hush(sec: number): void;
  /** player's side (-1 spectating) and commander */ team: number; me: number;
  /** distance in metres from the camera */ far(x: number, z: number): number;
  mem: Record<string, any>;
}
export interface HudApi {
  c: CanvasRenderingContext2D; /** screen size in HUD pixels */ W: number; H: number;
  /** world to screen. ok is false when behind the camera or off screen */ project(x: number, y: number, z: number): { x: number; y: number; ok: boolean };
  /** outlined text in the HUD typeface */ text(t: string, x: number, y: number, colour: string, size?: number): void;
  us: string; them: string; me: number; team: number; /** selected unit ids */ sel: ReadonlySet<number>;
  /** camera distance */ camDist: number; /** seconds of real time */ now: number;
  /** drawing room under the top bar that nothing else uses: centre x and y */ top: { x: number; y: number };
  mem: Record<string, any>; world: World;
  /** ground under the mouse, or null */ cursor: { x: number; z: number } | null; /** what the next click does: 'assault', 'drop', 'fire', 'support'..., or null for ordinary orders */ mode: string | null; /** true while the full map covers the battle: draw nothing then */ mapOpen: boolean; /** move the camera */ jump(x: number, z: number): void;
  /** small bits kept between matches on this computer */ store: { get(k: string): any; set(k: string, v: any): void };
}
/** lines are plain text. html is for SVG or tables you build yourself: escape anything that is not a number. */
export interface Section { title: string; lines?: string[]; html?: string; /** where on the page */ place?: 'top' | 'side' | 'end'; }
