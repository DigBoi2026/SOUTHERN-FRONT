/** In every copy of the game. Press / to freeze the battle, pin things on screen and bank notes for Claude. Notes stay banked until the player sends them all in one go; `link.ts` decides where they go. */
import { connect, type Link, type State } from './link';
import type { Game } from '../game';
import type { Unit } from '../sim/world';

interface Pin { n: number; x: number; y: number; what: string }
/** The parts of the game this panel reaches into. */
interface Inner { draw(dt: number): void; keys: Set<string>; recipe: { map: string; seed: number; specs: unknown; rules: unknown; mission: { title: string } | null; log: unknown[]; me: number; team: number } | null }

const CSS = `
#dn{position:fixed;inset:0;z-index:50;pointer-events:none;font:400 17px/1.35 var(--cond);color:var(--bone)}
#dn *{box-sizing:border-box}#dn button,#dn textarea,#dn input{font:inherit;color:inherit}
#dn-tab{position:absolute;left:12px;top:8px;pointer-events:auto;cursor:pointer;background:#16180f;border:1px solid var(--ochre);padding:3px 10px;font-size:15px;font-weight:600}
#dn-tab.new{background:var(--ochre);color:#17180f}#dn.open #dn-tab{display:none}
#dn-veil{position:absolute;inset:0;pointer-events:auto;cursor:crosshair;display:none}#dn-side{position:absolute;left:0;top:0;bottom:0;width:min(400px,92vw);background:#16180f;pointer-events:auto;display:none;flex-direction:column;overflow-y:auto;padding:18px;gap:12px;scrollbar-color:#5d5b4d #16180f;user-select:text;-webkit-user-select:text}
#dn.open #dn-veil{display:block}#dn.open #dn-side{display:flex}
#dn h2{font-size:24px;font-weight:700;margin:0}#dn h3{font-size:18px;font-weight:600;margin:10px 0 0}#dn p{margin:0;color:#c4bda8}
#dn textarea{width:100%;background:#0d0e0b;border:1px solid #5d5b4d;padding:9px 10px;resize:vertical;min-height:88px;flex:none}#dn textarea#dn-cover{min-height:44px}
#dn :focus-visible{outline:2px solid var(--ochre);outline-offset:1px}#dn label{display:flex;gap:8px;align-items:center;cursor:pointer}#dn input[type=checkbox]{accent-color:var(--ochre);width:17px;height:17px}
#dn img{cursor:crosshair;width:100%;display:block;border:1px solid #5d5b4d}#dn .b{background:#33352a;border:0;padding:9px 14px;font-weight:600;cursor:pointer}#dn .b:hover{background:#414436}#dn .b.go{background:var(--ochre);color:#17180f}#dn .b:disabled{opacity:.45;cursor:default}
#dn .row{display:flex;gap:8px;flex-wrap:wrap}#dn .t{background:none;border:0;padding:2px 0;text-decoration:underline;cursor:pointer;color:#c4bda8}
#dn .n{border-top:1px solid #3a3b30;padding-top:9px}#dn .n>div:first-child{white-space:pre-wrap;overflow-wrap:anywhere}#dn .n .row{justify-content:space-between;color:#a59f8c}
#dn .pin{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:var(--ochre);color:#17180f;font-weight:700;display:grid;place-items:center;border:2px solid #17180f;pointer-events:none}
#dn-err{color:#ff9a6b;font-weight:600}#dn-err:empty{display:none}`;

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const errors: string[] = [];
const wasErr = console.error.bind(console); console.error = (...a: unknown[]) => { errors.push(a.map(x => (x instanceof Error ? x.message : String(x))).join(' ').slice(0, 300)); if (errors.length > 10) errors.shift(); wasErr(...a); };
addEventListener('error', e => { errors.push(e.message); });

// ---------------------------------------------------------------- the picture
let sheet: Promise<string> | null = null;
/** Every style rule on the page, with its fonts inside it: a picture made from HTML cannot load anything. */
function styles(): Promise<string> {
  return (sheet ??= (async () => {
    let css = ''; for (const s of document.styleSheets) if ((s.ownerNode as HTMLElement | null)?.id !== 'dn-css') css += [...s.cssRules].map(r => r.cssText).join('\n');
    const got = new Map<string, string>(); await Promise.all([...new Set([...css.matchAll(/url\("?([^")]+)"?\)/g)].map(m => m[1]))].filter(u => !u.startsWith('data:') && !/\.woff(?!2)/.test(u)).map(async u => { try { const b = await (await fetch(u)).blob(); got.set(u, await new Promise<string>(ok => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.readAsDataURL(b); })); } catch { /* falls back to a plain font */ } }));
    return css.replace(/url\("?([^")]+)"?\)/g, (m, u) => (got.has(u) ? `url("${got.get(u)}")` : m));
  })());
}
/** HUD and menus as markup, frozen now: their canvases become images. */
export function markup(): string {
  return ['hud', 'shell'].map(id => {
    const el = document.getElementById(id)!, c = el.cloneNode(true) as HTMLElement, A = [...el.querySelectorAll('canvas')], B = [...c.querySelectorAll('canvas')];
    A.forEach((a, i) => { const im = document.createElement('img'); try { im.src = a.toDataURL(); } catch { /* left empty */ } for (const t of B[i].attributes) if (t.name !== 'width' && t.name !== 'height') im.setAttribute(t.name, t.value); B[i].replaceWith(im); });
    return new XMLSerializer().serializeToString(c);
  }).join('');
}
export async function panels(html: string, w: number, h: number): Promise<HTMLImageElement> {
  const css = await styles(), root = document.documentElement.getAttribute('style') ?? '', im = new Image();
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="${esc(root)}"><style><![CDATA[${css}]]></style><foreignObject x="0" y="0" width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${w}px;height:${h}px;color:#e9e2d0;font-family:'Saira Condensed',sans-serif">${html}</div></foreignObject></svg>`);
  await im.decode(); return im;
}
/** The battle, the marks drawn over it, then the panels. */
async function photo(g: Game): Promise<{ cv: HTMLCanvasElement; hud: boolean }> {
  const W = innerWidth, H = innerHeight, k = Math.min(1, 1600 / W), cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k); const x = cv.getContext('2d')!;
  if (g.w) (g as unknown as Inner).draw(0.0001); x.drawImage(g.view.canvas, 0, 0, cv.width, cv.height); x.drawImage(document.getElementById('ov') as HTMLCanvasElement, 0, 0, cv.width, cv.height);
  const html = markup(); let hud = true; try { const im = await Promise.race([panels(html, W, H), new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), 6000))]); x.drawImage(im, 0, 0, cv.width, cv.height); cv.toDataURL('image/jpeg', 0.1); } catch { hud = false; }
  return { cv, hud };
}
function finish(cv: HTMLCanvasElement, pins: Pin[]): string {
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d')!, k = cv.width / innerWidth; x.drawImage(cv, 0, 0); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 17px sans-serif';
  for (const p of pins) { x.beginPath(); x.arc(p.x * k, p.y * k, 14, 0, 6.3); x.fillStyle = '#d99a2b'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#17180f'; x.stroke(); x.fillStyle = '#17180f'; x.fillText(String(p.n), p.x * k, p.y * k + 1); } return c.toDataURL('image/jpeg', 0.86);
}

// ---------------------------------------------------------------- what the game was doing
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, r0 = Math.round;
const nameOf = (u: Unit) => (u.team === 1 && (u.def as { enemyName?: string }).enemyName) || u.def.name;
const unit = (g: Game, u: Unit) => `${nameOf(u)} (${u.def.id} #${u.id}, ${u.owner === g.me ? 'mine' : u.team === g.team ? 'friendly' : 'enemy'}, health ${r0(u.hp)}, ${u.state}, cover ${u.cover}${u.orders[0] ? ', order ' + u.orders[0].k : ''}) at ${r0(u.x)},${r0(u.z)}`;
function context(g: Game, playing: boolean): Record<string, unknown> {
  const w = g.w, shell = document.getElementById('shell')!, scr = shell.innerText.trim().split('\n').filter(Boolean).slice(0, 4).join(' | '), base = { screen: scr ? 'menu: ' + scr : 'battle', window: `${innerWidth}x${innerHeight}`, fps: r0((g as unknown as { fps?: number }).fps ?? 0), quality: g.settings.quality, recentErrors: errors.slice() };
  if (!w || g.attract) return base; const c = w.cmds[g.me], n = g as unknown as Inner, near = w.list.filter(u => u.state !== 'dead' && g.view.canSee(u)).map(u => ({ u, d: Math.hypot(u.x - g.rig.x, u.z - g.rig.z) })).filter(q => q.d < g.rig.dist * 1.2).sort((a, b) => a.d - b.d).slice(0, 14);
  return { ...base, running: playing, map: n.recipe?.map, mission: w.mission?.title ?? null, seed: n.recipe?.seed, tick: r0(w.time * 20), clock: clock(w.time), side: g.team === 1 ? 'Pact' : g.team === 0 ? 'Australia' : 'spectator', role: c?.role, points: c && r0(c.rp), supportPoints: c && r0(c.cp), controlBar: r0(w.dom), speed: g.speed, camera: { x: r0(g.rig.x), z: r0(g.rig.z), dist: r0(g.rig.dist), yaw: +g.rig.yaw.toFixed(2) }, places: w.points.map(p => `${p.name}: ${p.owner < 0 ? 'neutral' : p.owner === g.team ? 'ours' : 'theirs'}`), selected: [...g.sel].map(i => w.units.get(i)).filter((u): u is Unit => !!u).map(u => unit(g, u)), onScreen: near.map(q => unit(g, q.u)) };
}
/** What is under a point on the screen: a panel, a unit, a building or the ground. */
function under(g: Game, px: number, py: number): string {
  const el = document.elementsFromPoint(px, py).find(e => !e.closest('#dn') && (e.closest('#hud') || e.closest('#shell')) && e.id !== 'hud' && e.id !== 'shell') as HTMLElement | undefined;
  if (el) { const b = el.closest<HTMLElement>('button,[id]') ?? el, t = (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 140); return `interface: ${b.tagName.toLowerCase()}${b.id ? '#' + b.id : ''}${b.className ? '.' + String(b.className).split(' ').join('.') : ''}${b.dataset.h ? ` [${b.dataset.h} ${b.dataset.v ?? ''}]` : ''}${t ? ` "${t}"` : ''}`; }
  const w = g.w; if (!w || g.attract) return 'the background'; const u = g.hover(px, py); if (u) return unit(g, u); const i = g.view.pickB(px, py); if (i >= 0) { const b = w.buildings[i]; return `building ${b.kind} #${b.id} at ${r0(b.x)},${r0(b.z)}, health ${r0(b.hp)}/${b.max}${b.dead ? ', destroyed' : ''}`; }
  const p = g.view.pick(px, py); if (!p) return 'the sky'; const near = [...w.points].sort((a, b) => Math.hypot(a.circles[0].x - p[0], a.circles[0].z - p[1]) - Math.hypot(b.circles[0].x - p[0], b.circles[0].z - p[1]))[0]; return `ground at ${r0(p[0])},${r0(p[1])}${near ? `, nearest place ${near.name}` : ''}`;
}

// ---------------------------------------------------------------- the panel
export function notes(g: Game): void {
  const css = document.createElement('style'); css.id = 'dn-css'; css.textContent = CSS; document.head.append(css); const room = document.createElement('style'); room.textContent = '#dn-tab{left:calc(234px*var(--ui,1));top:calc(80px*var(--ui,1))}#shell:not(:empty):not(:has([aria-label="Pause menu"]))~#dn #dn-tab{left:240px;top:2px}'; document.head.append(room); // mission goals start below the button; in menus it sits beside the title
  const root = document.createElement('div'); root.id = 'dn'; root.innerHTML = `<button id="dn-tab" title="Pause, write a note and bank it (/). Send them all in one go">Dev notes</button><div id="dn-veil"></div><section id="dn-side" aria-label="Notes to Claude"><div><h2>Notes to Claude</h2><p id="dn-live"></p></div>
<textarea id="dn-text" aria-label="Note" placeholder="What did you notice?"></textarea><div id="dn-pic"><img id="dn-img" alt="Screenshot that goes with this note"><p id="dn-pins"></p></div><div id="dn-opt" class="row" style="justify-content:space-between"><label><input type="checkbox" id="dn-shot" checked>Attach screenshot</label><button class="t" data-n="unpin">Clear pins</button></div>
<div class="row"><button class="b go" data-n="bank" id="dn-bank">Bank note</button><button class="b" data-n="close">Back to game</button></div><div id="dn-err" role="alert"></div>
<h3 id="dn-h"></h3><div id="dn-list"></div><textarea id="dn-cover" aria-label="Overall comment" placeholder="Overall comment (optional)"></textarea><button class="b go" data-n="send" id="dn-send">Send all</button><button class="t" data-n="again" id="dn-again">Save the previous file again (no new notes)</button><h3 id="dn-rh">Replies</h3><div id="dn-rep"></div></section>`; document.body.append(root);
  const $ = <T extends HTMLElement = HTMLElement>(i: string) => document.getElementById('dn-' + i) as T, text = $<HTMLTextAreaElement>('text'), cover = $<HTMLTextAreaElement>('cover'), shot = $<HTMLInputElement>('shot'), veil = $('veil');
  let open = false, resume = false, pins: Pin[] = [], pic: { cv: HTMLCanvasElement; hud: boolean } | null = null, ctx: Record<string, unknown> = {}, recipe: unknown = null, st: State | null = null, editing: string | null = null, busy = false, read = 0, link: Link | null = null; try { read = +(localStorage.getItem('sf.dn.read') ?? 0); } catch { /* no storage here */ }
  const call = async (op: string, body?: Parameters<Link['call']>[1]) => { if (!link) throw new Error('Still connecting. Try again in a moment.'); return link.call(op, body); };
  try { cover.value = localStorage.getItem('sf.dn.cover') ?? ''; text.value = localStorage.getItem('sf.dn.text') ?? ''; } catch { /* private window */ }

  const paint = () => {
    const n = st?.bank.length ?? 0, fresh = (st?.replies.length ?? 0) - read, last = st?.sent.at(-1), waiting = last && !st!.replies.some(r => r.batch === last.name);
    $('tab').textContent = fresh > 0 ? 'Claude replied' : n ? `Dev notes (${n})` : 'Dev notes'; $('tab').classList.toggle('new', fresh > 0);
    $('live').textContent = !link ? 'Connecting. You can write now and bank it in a moment.' : !st ? 'Notes cannot be saved here just now.' : st.mode === 'file' ? 'Notes are banked in this browser. Send all saves them as one file: drop it into the chat with Claude.' : st.mode === 'page' ? 'Notes are banked with this page. Send all, then say "check the notes" in the chat with Claude.' : waiting && last.seen ? 'Claude has your last batch and is working on it.' : st.live ? 'Claude is listening. Click the game or the picture to pin things.' : 'Claude is not listening now. Sent notes will wait; say "check the notes" in the chat.';
    $('h').textContent = n ? `Banked (${n})` : 'Nothing banked yet'; $('list').innerHTML = (st?.bank ?? []).map(b => `<div class="n"><div>${esc(b.text) || 'Screenshot only'}</div><div class="row"><span>${[b.shot ? 'screenshot' : '', b.pins ? `${b.pins} pin${b.pins > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ')}</span><span class="row"><button class="t" data-n="edit" data-id="${b.id}">Edit</button><button class="t" data-n="drop" data-id="${b.id}">Delete</button></span></div></div>`).join('');
    $<HTMLButtonElement>('send').disabled = busy || !st || !(n || cover.value.trim()); $('send').textContent = st?.mode === 'file' ? (n ? `Save ${n} as one file` : 'Save as one file') : n ? `Send ${n} to Claude` : 'Send to Claude'; $<HTMLButtonElement>('bank').disabled = busy || !st; $('bank').textContent = editing ? 'Save changes' : 'Bank note'; $('pic').style.display = !editing && shot.checked && pic ? '' : 'none'; $('opt').style.display = editing ? 'none' : '';
    /* only when nothing new is waiting: with notes in the bank the one button is Send all */ $('again').style.display = st?.mode === 'file' && st.sent.length && !st.bank.length ? '' : 'none'; $('rh').style.display = st?.replies.length ? '' : 'none'; $('rep').innerHTML = (st?.replies ?? []).slice(-6).reverse().map(r => `<div class="n"><div>${esc(r.text)}</div><div class="row"><span>${esc(r.batch)}</span></div></div>`).join('');
    veil.innerHTML = editing ? '' : pins.map(p => `<div class="pin" style="left:${p.x}px;top:${p.y}px">${p.n}</div>`).join(''); $('pins').textContent = pins.map(p => `${p.n}: ${p.what}`).join('\n'); $('pins').style.whiteSpace = 'pre-wrap';
  };
  const keep = () => { try { localStorage.setItem('sf.dn.cover', cover.value); if (!editing) localStorage.setItem('sf.dn.text', text.value); } catch { /* private window */ } };
  const fresh = () => { pins = []; if (pic) $<HTMLImageElement>('img').src = finish(pic.cv, pins); };
  const tell = (e: unknown) => { $('err').textContent = (e as Error | null)?.message ?? String(e); };
  const pull = async () => { try { st = await call('state'); } catch { st = null; } if (st && st.replies.length < read) read = st.replies.length; if (open && st) { read = st.replies.length; try { localStorage.setItem('sf.dn.read', String(read)); } catch { /* no storage here */ } } paint(); };

  async function show() {
    if (open || busy) return; busy = true; const fighting = !!g.w && !g.attract, n = g as unknown as Inner; resume = fighting && !g.paused; if (fighting) g.paused = true; n.keys.clear();
    // the camera stops where it is, so a pin and the picture agree
    const c = g.rig; c.tx = c.x; c.tz = c.z; c.td = c.dist; c.ty = c.yaw; c.tpo = c.po;
    ctx = context(g, resume); const R = n.recipe; recipe = fighting && R ? { map: R.map, seed: R.seed, specs: R.specs, rules: R.rules, mission: R.mission?.title ?? null, me: R.me, team: R.team, log: R.log.slice() } : null; $('err').textContent = '';
    const taken = photo(g); open = true; root.classList.add('open'); paint(); text.focus();
    try { pic = await taken; $<HTMLImageElement>('img').src = finish(pic.cv, pins); } catch (e) { pic = null; tell(e); } busy = false; paint(); void pull();
  }
  function hide() { if (!open) return; keep(); open = false; editing = null; pins = []; root.classList.remove('open'); (document.activeElement as HTMLElement)?.blur(); if (resume) g.paused = false; paint(); }
  async function run(f: () => Promise<State>) { if (busy) return; busy = true; $('err').textContent = ''; paint(); try { st = await f(); } catch (e) { tell(e); } busy = false; paint(); }
  const bank = () => run(async () => {
    const t = text.value.trim(); if (editing) { const s = await call('edit', { id: editing, text: t }); editing = null; text.value = ''; return s; }
    const pics = shot.checked && pic; if (!t && !pics) throw new Error('Write something or attach the screenshot first.');
    const s = await call('bank', { note: { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0'), at: new Date().toISOString(), text: t, hud: pic?.hud, pins: pins.map(p => ({ n: p.n, what: p.what })), ctx, recipe }, shot: pics ? finish(pic!.cv, pins) : undefined }); text.value = ''; fresh(); keep(); text.focus(); return s;
  });
  const send = () => run(async () => { if (text.value.trim()) throw new Error(editing ? 'Save your changes first.' : 'Bank the note you are writing first, or clear it.'); const s = await call('send', { cover: cover.value }); cover.value = ''; keep(); return s; });

  root.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; if (b.id === 'dn-tab') { void show(); return; } const id = b.dataset.id ?? '';
    switch (b.dataset.n) { case 'bank': void bank(); break; case 'send': void send(); break; case 'close': hide(); break; case 'again': void run(() => call('again')); break; case 'unpin': fresh(); paint(); break; case 'drop': if (editing === id) { editing = null; text.value = ''; } void run(() => call('drop', { id })); break; case 'edit': editing = id; text.value = st!.bank.find(q => q.id === id)?.text ?? ''; paint(); text.focus(); break; }
  });
  shot.addEventListener('change', paint); root.addEventListener('input', () => { keep(); $<HTMLButtonElement>('send').disabled = !st || !(st.bank.length || cover.value.trim()); });
  const pin = (x: number, y: number) => { if (editing || !pic || pins.length >= 9) return; pins.push({ n: pins.length + 1, x, y, what: under(g, x, y) }); shot.checked = true; $<HTMLImageElement>('img').src = finish(pic.cv, pins); paint(); text.focus(); };
  veil.addEventListener('pointerdown', e => { e.preventDefault(); pin(e.clientX, e.clientY); });
  // The panel covers the left of the screen, so the picture takes pins too.
  $('img').addEventListener('click', e => { const b = $('img').getBoundingClientRect(); pin(((e.clientX - b.left) / b.width) * innerWidth, ((e.clientY - b.top) / b.height) * innerHeight); });
  // The game must not hear anything while the panel is open.
  for (const t of ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'contextmenu'] as const) root.addEventListener(t, e => { if (!open) return; e.stopPropagation(); if (t === 'contextmenu' && (e.target as HTMLElement).tagName !== 'TEXTAREA') e.preventDefault(); });
  addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName); if (!open) { if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); void show(); } return; }
    e.stopImmediatePropagation(); if (e.isComposing) return; if (e.key === 'Escape') { e.preventDefault(); if (editing) { editing = null; text.value = localStorage.getItem('sf.dn.text') ?? ''; paint(); } else hide(); }
    else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } else if (e.key === 'Enter' && !e.shiftKey && e.target === text) { e.preventDefault(); void bank(); }
  }, true);
  void connect().then(l => { link = l; void pull(); if (l.every) setInterval(() => { if (!busy && (open || l.mode === 'live' || !document.hidden)) void pull(); }, l.every); }); setTimeout(() => void styles(), 3000);
}
