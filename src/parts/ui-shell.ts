// Menu screens, set like a magazine: one strong headline per page, a contents list, small print kept readable.
// Pure functions returning HTML. main.ts listens for data-act / data-v (clicks) and data-set (inputs).
import type { CommanderRow, Debrief, MapCard, Settings, Setup } from '../ui/types';
import type { Goal, Mission, Slide } from '../sim/missiontypes';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const num = (n: number) => Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-AU');
const clock = (s: number) => { const t = Math.max(0, Math.round(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const plural = (n: number, one: string, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
const ROLE: Record<string, { name: string; line: string }> = {
  armour: { name: 'Armour', line: 'Tanks and carriers. Own the open ground.' },
  infantry: { name: 'Infantry', line: 'Squads in buildings. Hold what you take.' },
  air: { name: 'Air', line: 'Helicopters. Strike fast, leave faster.' },
  support: { name: 'Support', line: 'Guns, repairs, air defence. Win it for the others.' },
};
const roleName = (r: string) => ROLE[r]?.name ?? r;
const TIME: Record<string, string> = { day: 'Midday', dusk: 'Dusk', night: 'Night', desert: 'Desert sun' };

type Attrs = Record<string, string | number | boolean | undefined>;
const attrs = (a: Attrs) => Object.entries(a).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => v === true ? ` ${k}` : ` ${k}="${esc(v)}"`).join('');
const btn = (cls: string, act: string, inner: string, a: Attrs = {}) => `<button type="button"${cls && ` class="${cls}"`} data-act="${act}"${attrs(a)}>${inner}</button>`;
const primary = (act: string, label: string, a: Attrs = {}) => btn('sh-go', act, esc(label), a);
const plain = (act: string, label: string, a: Attrs = {}) => btn('sh-btn', act, esc(label), a);
const page = (kind: string, inner: string, label: string) => `<div class="sh-page sh-${kind}" role="region" aria-label="${esc(label)}">${inner}</div>`;

export const SHELL_CSS: string = `
.sh-page{--sh-bone:var(--bone,#e9e2d0);--sh-dim:#bdb6a1;--sh-ochre:#d99a2b;--sh-us:var(--us,#7fb59a);--sh-them:var(--them,#e0672a);--sh-ink:#171a12;--sh-line:rgba(233,226,208,.2);
position:absolute;inset:0;font-family:"Saira Condensed","Arial Narrow",sans-serif;font-weight:500;font-size:clamp(15px,min(1.15vw,1.9vh),25px);line-height:1.3;color:var(--sh-bone);color-scheme:dark;overflow:hidden}
.sh-page *,.sh-page *::before,.sh-page *::after{box-sizing:border-box}
.sh-page h1,.sh-page h2,.sh-page h3,.sh-page p,.sh-page ol,.sh-page ul,.sh-page dl,.sh-page dd{margin:0;padding:0;list-style:none}
.sh-page h1{font-weight:800;font-size:4em;line-height:.88;letter-spacing:-.012em;text-wrap:balance}
.sh-page h2{font-weight:700;font-size:1.3em;line-height:1.1}
.sh-page button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;text-align:left;cursor:pointer;border-radius:0}
.sh-page button:disabled{cursor:default}
.sh-page :focus-visible{outline:3px solid var(--sh-ochre);outline-offset:2px}
.sh-page kbd{font:.85em "IBM Plex Mono",monospace;display:inline-block;min-width:1.9em;padding:.1em .45em;text-align:center;background:rgba(233,226,208,.13);border-bottom:2px solid rgba(233,226,208,.34);white-space:nowrap}
.sh-dim{color:var(--sh-dim)}
.sh-x p{margin:.2em 0;max-width:62ch;line-height:1.4}.sh-x svg{max-width:100%;height:auto;display:block}.sh-x table{border-collapse:collapse}.sh-x td,.sh-x th{padding:.15em .8em .15em 0;text-align:left;font-weight:500}
.sh-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.sh-go{background:var(--sh-ochre)!important;color:#171a12!important;font-weight:700!important;font-size:1.3em!important;line-height:1!important;padding:.6em 1.15em!important;white-space:nowrap}
.sh-go:hover{background:#efb449!important}.sh-go:active{background:#c4871d!important}
.sh-page .sh-go:focus-visible{outline-color:var(--sh-bone)}
.sh-btn{font-weight:600!important;font-size:1.1em!important;line-height:1!important;padding:.72em .95em!important;background:rgba(233,226,208,.1)!important;white-space:nowrap}
.sh-btn:hover{background:rgba(233,226,208,.22)!important}
.sh-back{font-weight:600!important;padding:.35em .1em!important;color:var(--sh-dim)!important;white-space:nowrap}
.sh-back::before{content:"";display:inline-block;width:.5em;height:.5em;border:solid currentColor;border-width:0 0 2px 2px;transform:rotate(45deg);margin:0 .45em .08em .15em}
.sh-back:hover{color:var(--sh-bone)!important}

/* menu: no panel, only a falloff behind the type */
.sh-menu,.sh-story{pointer-events:none}
.sh-menu{background:linear-gradient(90deg,rgba(18,21,14,.94) 0,rgba(18,21,14,.86) 27%,rgba(18,21,14,.42) 43%,rgba(18,21,14,0) 58%)}
.sh-cover{position:absolute;inset:0 auto 0 0;width:min(36em,56vw);padding:2.6em 0 2.4em 3.2em;display:flex;flex-direction:column;justify-content:space-between;gap:1.4em;overflow-y:auto;scrollbar-width:none;pointer-events:auto}
.sh-page .sh-mast{font-size:7em;line-height:.77;letter-spacing:-.022em;margin-left:-.035em}
.sh-stand{font-size:1.2em;margin-top:1.05em!important;max-width:25em}
.sh-features{display:grid;gap:.15em}
.sh-feat{display:block;width:100%;padding:.5em .8em .55em 0!important;border-top:1px solid var(--sh-line)!important;position:relative}
.sh-feat b{display:block;font-weight:700;font-size:2.55em;line-height:1}
.sh-feat span{color:var(--sh-dim)}
.sh-feat::before,.sh-item::before{content:"";position:absolute;left:-1.15em;top:.55em;bottom:.55em;width:.32em;background:var(--sh-ochre);transform:scaleY(0);transform-origin:top;transition:transform .16s}
.sh-feat:hover::before,.sh-feat:focus-visible::before,.sh-item:hover:not(:disabled)::before,.sh-item:focus-visible::before{transform:none}
.sh-feat:hover b,.sh-item:hover:not(:disabled) b{color:#f2bd5b}
.sh-items{display:grid;grid-template-columns:1fr 1fr;column-gap:1.8em}
.sh-item{position:relative;padding:.45em 0 .5em!important;border-top:1px solid var(--sh-line)!important}
.sh-item b{display:block;font-weight:600;font-size:1.3em;line-height:1.1}
.sh-item span{color:var(--sh-dim);font-size:.95em}
.sh-item:disabled b{color:#8f8a79}

/* desk: a solid sheet on the left, the battle on the right */
.sh-sheet{position:absolute;inset:0 auto 0 0;background:rgba(23,26,18,.93);display:grid;grid-template-rows:auto minmax(0,1fr) auto}
.sh-head{padding:1.15em 2em .9em 2.4em;display:flex;align-items:baseline;gap:1.5em}
.sh-head h1{font-size:2.7em}
.sh-head .sh-back{order:2;margin-left:auto!important}
.sh-body{padding:0 2em 1.6em 2.4em;overflow-y:auto;min-height:0;scrollbar-width:thin;scrollbar-color:#6d6a55 transparent}
.sh-foot{padding:.85em 2em .95em 2.4em;border-top:1px solid var(--sh-line);display:flex;align-items:center;gap:.6em 1em;flex-wrap:wrap}
.sh-foot p{flex:1 1 12em;color:var(--sh-dim);min-width:0}

/* setup */
.sh-setup .sh-sheet{width:min(58em,84vw)}
.sh-one{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:1.4em;align-items:center;margin-bottom:1.4em}.sh-one img{display:block;width:100%;aspect-ratio:1.5;object-fit:cover}.sh-one h2{font-size:2.3em;line-height:1;margin:0 0 .15em}.sh-one i{font-style:normal;color:var(--sh-dim)}.sh-one p{margin:.7em 0 0;font-size:1.1em;line-height:1.35}
.sh-grounds{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.8em;margin-bottom:1.2em}
.sh-ground{display:flex!important;flex-direction:column;align-items:stretch;text-align:left;padding:.5em .5em .8em!important}
.sh-ground img{display:block;width:100%;aspect-ratio:1.35;object-fit:cover;filter:saturate(.6) brightness(.72);margin-bottom:.55em}
.sh-ground b{font-weight:700;font-size:1.5em;line-height:1.05}.sh-ground i{font-style:normal;color:var(--sh-dim);font-size:.9em;margin:.15em 0 .35em}.sh-ground span{line-height:1.25}
.sh-ground:hover{background:rgba(233,226,208,.09)!important}.sh-ground[aria-pressed=true]{background:rgba(217,154,43,.2)!important;box-shadow:inset 0 .22em var(--sh-ochre)}.sh-ground[aria-pressed=true] img,.sh-ground:hover img{filter:none}
.sh-setup .sh-body{padding-bottom:1em}
.sh-lab{font-weight:600;margin-bottom:.35em!important;display:block}
.sh-roles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.4em;margin-bottom:1.25em}
.sh-sides{grid-template-columns:repeat(2,minmax(0,1fr))}
.sh-role{padding:.6em .75em .7em!important;background:rgba(233,226,208,.07)!important;display:flex!important;flex-direction:column;justify-content:flex-start;align-self:stretch}
.sh-role b{display:block;font-weight:700;font-size:1.4em;line-height:1.15}
.sh-role span{color:var(--sh-dim);line-height:1.2;display:block}
.sh-role:hover,.sh-seg button:hover{background:rgba(233,226,208,.17)!important}
.sh-role[aria-pressed=true]{background:var(--sh-bone)!important;color:var(--sh-ink)!important}
.sh-role[aria-pressed=true] span{color:#4a4a3b}
.sh-seg{display:flex;gap:2px}
.sh-seg button{flex:1 1 auto;padding:.42em .5em!important;text-align:center!important;background:rgba(233,226,208,.09)!important;white-space:nowrap}
.sh-seg button[aria-pressed=true]{background:var(--sh-bone)!important;color:var(--sh-ink)!important;font-weight:700!important}
.sh-page .sh-seg button:focus-visible,.sh-page .sh-role:focus-visible,.sh-page .sh-ground:focus-visible{position:relative;z-index:1}

/* campaign */
.sh-campaign .sh-sheet{width:min(41em,66vw)}
.sh-lead{padding-bottom:1.5em;margin-bottom:.5em}
.sh-lead h2{font-weight:800;font-size:4.4em;line-height:.86;letter-spacing:-.015em;text-wrap:balance;margin:.12em 0 .22em -.03em}
.sh-lead .sh-where{color:#f2bd5b;font-weight:600;font-size:1.1em}
.sh-lead>p{font-size:1.13em;max-width:32em}
.sh-goals{margin:.75em 0 1.15em!important;display:grid;gap:.3em}
.sh-goals li{padding-left:1.1em;position:relative}
.sh-goals li::before{content:"";position:absolute;left:0;top:.42em;width:.5em;height:.5em;background:var(--sh-ochre)}
.sh-goals .sh-opt::before{background:none;box-shadow:inset 0 0 0 2px var(--sh-dim)}
.sh-mission{display:grid!important;grid-template-columns:2em minmax(0,1fr) auto;gap:0 .7em;align-items:baseline;width:100%;padding:.55em .4em .6em 0!important;border-top:1px solid var(--sh-line)!important}
.sh-mission i{font-style:normal;font-weight:700;font-size:1.35em;color:var(--sh-dim);font-variant-numeric:tabular-nums}
.sh-mission b{font-weight:600;font-size:1.35em;line-height:1.1}
.sh-mission span{color:var(--sh-dim)}
.sh-mission b+span{grid-column:3}.sh-mission span+span{grid-column:2/4}
.sh-mission:hover:not(:disabled){background:rgba(233,226,208,.09)!important}
.sh-mission:disabled b{color:#a29c89}
.sh-mission[aria-current] i,.sh-mission[aria-current] b{color:#f2bd5b}

/* story */
.sh-story{background:linear-gradient(90deg,rgba(18,21,14,.9) 0,rgba(18,21,14,.76) 32%,rgba(18,21,14,.28) 52%,rgba(18,21,14,0) 68%),linear-gradient(0deg,rgba(18,21,14,.6),rgba(18,21,14,0) 34%)}
.sh-tale{position:absolute;inset:0 auto 0 0;width:min(44em,64vw);padding:2.4em 0 2.2em 3.2em;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:1.2em;pointer-events:auto}
.sh-tale header b{display:block;font-weight:700;font-size:1.5em;line-height:1.1}
.sh-words{align-self:end;max-height:100%;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#6d6a55 transparent;padding-right:.4em}
.sh-who{display:flex;align-items:baseline;flex-wrap:wrap;gap:0 .8em;margin-bottom:.55em!important}
.sh-who b{font-weight:700;font-size:1.35em;color:#f2bd5b}
.sh-text{font-size:1.95em;line-height:1.24;font-weight:500;max-width:20.5em;white-space:pre-line;text-wrap:pretty;text-shadow:0 1px 6px rgba(0,0,0,.55)}
.sh-text.sh-long{font-size:1.55em;max-width:25em}
.sh-k-note .sh-text{font:1.25em/1.55 "IBM Plex Mono",monospace;max-width:29em}
.sh-k-radio .sh-text{font-weight:600}
.sh-k-brief .sh-text{font-size:1.65em;max-width:24em}
.sh-wave{display:block;width:min(21em,100%);height:2.8em;margin-bottom:.9em;fill:var(--sh-bone)}
.sh-wave g{animation:sh-play 9s linear both}
@keyframes sh-play{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}
.sh-turn{display:flex;align-items:center;gap:.6em;flex-wrap:wrap}
.sh-pips{display:flex;gap:.3em;margin-right:.6em}
.sh-pips i{width:1.5em;height:.25em;background:rgba(233,226,208,.28)}
.sh-pips .sh-on{background:var(--sh-bone)}

/* settings, how to play */
.sh-settings .sh-sheet{width:min(37em,60vw)}
.sh-group{border:0;margin:0 0 1.5em;padding:0;min-width:0}
.sh-group legend{padding:0;font-weight:700;font-size:1.4em;margin-bottom:.35em}
.sh-row{display:grid;grid-template-columns:10.5em minmax(0,1fr);gap:1em;align-items:center;padding:.42em 0;border-top:1px solid var(--sh-line)}
.sh-row small{display:block;font-size:.93em;color:var(--sh-dim);line-height:1.2}
.sh-slide{display:grid;grid-template-columns:3.4em minmax(0,1fr) 3.4em;gap:.7em;align-items:center;color:var(--sh-dim)}
.sh-slide span:first-child{text-align:right}
.sh-page input[type=range]{width:100%;height:1.5em;margin:0;accent-color:var(--sh-ochre);cursor:pointer}
.sh-radios{display:grid;grid-template-columns:repeat(4,1fr);gap:2px}
.sh-radios label{position:relative;cursor:pointer}
.sh-radios input{position:absolute;inset:0;opacity:0;margin:0;width:100%;height:100%;cursor:pointer}
.sh-radios span{display:block;text-align:center;padding:.42em .2em;background:rgba(233,226,208,.09)}
.sh-radios label:hover span{background:rgba(233,226,208,.17)}
.sh-radios input:checked+span{background:var(--sh-bone);color:var(--sh-ink);font-weight:700}
.sh-radios input:focus-visible+span{outline:3px solid var(--sh-ochre);outline-offset:2px;position:relative;z-index:1}
label.sh-row{cursor:pointer;grid-template-columns:minmax(0,1fr) 3em}
label.sh-row:hover{background:rgba(233,226,208,.05)}
.sh-page input[type=checkbox]{appearance:none;-webkit-appearance:none;margin:0;width:3em;height:1.55em;background:rgba(233,226,208,.16);position:relative;cursor:pointer;border-radius:0}
.sh-page input[type=checkbox]::after{content:"";position:absolute;top:.2em;bottom:.2em;left:.2em;width:1.2em;background:var(--sh-dim);transition:transform .14s}
.sh-page input[type=checkbox]:checked{background:var(--sh-ochre)}
.sh-page input[type=checkbox]:checked::after{background:var(--sh-ink);transform:translateX(1.4em)}
.sh-howto .sh-sheet{width:min(52em,82vw)}
.sh-rules{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.9em 1.6em;margin-bottom:1.6em!important}
.sh-rules b{display:block;font-weight:700;font-size:1.25em;line-height:1.15;margin-bottom:.15em}
.sh-rules p{color:var(--sh-dim)}
.sh-board{display:grid;gap:.22em;margin-bottom:1.4em;font:1em "IBM Plex Mono",monospace;width:max-content;max-width:100%}
.sh-board div{display:flex;gap:.22em}
.sh-board span{width:2.5em;height:2.05em;display:grid;place-items:center;background:rgba(233,226,208,.06);color:#8f8a79}
.sh-board .sh-w2{width:3.75em}.sh-board .sh-w3{width:4.6em}.sh-board .sh-w4{width:5.8em}.sh-board .sh-w9{width:15em}
.sh-c-cam{background:var(--sh-us)!important;color:#10150f!important}
.sh-c-ord{background:#d99a2b!important;color:#171a12!important}
.sh-c-cmd{background:var(--sh-bone)!important;color:#171a12!important}
.sh-c-view{background:#6f6d4e!important;color:#fff!important}
.sh-keys{display:grid;grid-template-columns:1fr 1fr;gap:1.3em 2.2em}
.sh-keys h2{display:flex;align-items:center;gap:.45em;margin-bottom:.35em!important}
.sh-keys h2 i{width:.7em;height:.7em}
.sh-keys dl div{display:grid;grid-template-columns:8.9em minmax(0,1fr);gap:.7em;align-items:baseline;padding:.24em 0;border-top:1px solid var(--sh-line)}
.sh-keys dt{display:flex;gap:.2em;flex-wrap:wrap;align-items:baseline}

/* loading */
.sh-loading{background:#171a12}
.sh-contour{position:absolute;right:-6%;top:-12%;height:124%;aspect-ratio:1;fill:none;stroke:#8a8455;stroke-width:1.1;opacity:.55}
.sh-load{position:absolute;left:3.2em;bottom:2.8em;width:min(40em,70vw)}
.sh-load h1{font-size:7em;line-height:.82;margin-left:-.03em}
.sh-load .sh-where{font-size:1.4em;color:#f2bd5b;font-weight:600;margin-bottom:.3em}
.sh-load .sh-tip{font-size:1.4em;margin-top:1.3em;max-width:24em}
.sh-bar{height:.28em;margin-top:1.3em;background:rgba(233,226,208,.16);overflow:hidden;width:22em;max-width:100%}
.sh-bar i{display:block;height:100%;width:34%;background:var(--sh-ochre);animation:sh-run 1.5s ease-in-out infinite alternate;will-change:transform}
@keyframes sh-run{from{transform:translateX(0)}to{transform:translateX(194%)}}

/* pause */
.sh-pause{background:linear-gradient(90deg,rgba(18,21,14,.93) 0,rgba(18,21,14,.82) 22%,rgba(18,21,14,.18) 44%,rgba(18,21,14,.12) 100%)}
.sh-pause .sh-cover{width:min(24em,44vw);justify-content:flex-end}
.sh-pause h1{font-size:6em}

/* debrief */
.sh-debrief .sh-sheet{width:min(62em,90vw)}
.sh-result{display:grid;grid-template-columns:auto minmax(0,1fr);gap:1.8em;align-items:end;padding:1.5em 2em 1em 2.4em}
.sh-result h1{font-size:6.6em;line-height:.78;margin-left:-.03em}
.sh-result p{font-size:1.18em;line-height:1.28;max-width:32em}
.sh-result p b{font-weight:700}
.sh-r-victory h1{color:var(--sh-us)}.sh-r-defeat h1{color:var(--sh-them)}
.sh-chart{display:block;width:100%;height:auto;font:500 15px "Saira Condensed",sans-serif;fill:var(--sh-dim);overflow:visible}
.sh-chart .sh-ax{stroke:var(--sh-line);stroke-width:1}.sh-chart .sh-zero{stroke:var(--sh-dim);stroke-width:1.2}
.sh-a-us{fill:var(--sh-us)}.sh-a-them{fill:var(--sh-them)}
.sh-chart .sh-curve{fill:none;stroke:var(--sh-bone);stroke-width:2;stroke-linejoin:round}
.sh-chart .sh-tick{stroke:var(--sh-bone);stroke-width:1;stroke-dasharray:2 3;opacity:.65}
.sh-chart .sh-key{fill:var(--sh-bone);font-weight:700;font-size:16px}
.sh-sec{margin-top:1.7em}
.sh-sec>h2,.sh-cols h2{margin-bottom:.45em}
.sh-table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.sh-table th{font-weight:600;color:var(--sh-dim);text-align:right;padding:.3em .45em;border-bottom:2px solid var(--sh-dim);white-space:nowrap}
.sh-table td{text-align:right;padding:.36em .45em;border-bottom:1px solid var(--sh-line);font-size:1.08em}
.sh-table th:nth-child(-n+2),.sh-table td:nth-child(-n+2),.sh-table tbody th{text-align:left}
.sh-table tbody th{color:var(--sh-bone);font-size:1.13em;border-bottom:1px solid var(--sh-line);padding-left:0}
.sh-table thead th:first-child{padding-left:0}
.sh-table [aria-sort]{color:var(--sh-bone)}
.sh-table [aria-sort]::after{content:"";display:inline-block;border:.32em solid transparent;border-top-color:currentColor;border-bottom:0;margin-left:.3em;vertical-align:.12em}
.sh-side{display:inline-block;width:.34em;height:1.05em;vertical-align:-.16em;margin-right:.6em}
.sh-side.sh-us{background:var(--sh-us)}.sh-side.sh-them{background:repeating-linear-gradient(0deg,var(--sh-them) 0 .26em,transparent .26em .38em)}
.sh-you{background:rgba(233,226,208,.12)}
.sh-table .sh-best{font-weight:800;color:#f2bd5b}
.sh-cols{display:grid;grid-template-columns:1fr 1fr;gap:1.7em 2.4em;margin-top:1.7em}
.sh-duel{display:grid;grid-template-columns:3em 1fr 3em;gap:0 .6em;align-items:center;padding:.3em 0;font-variant-numeric:tabular-nums}
.sh-duel span{grid-column:1/4;color:var(--sh-dim);line-height:1.15}
.sh-duel b{font-weight:700;font-size:1.25em;line-height:1.1}.sh-duel b:last-child{text-align:right}
.sh-duel i{display:flex;gap:2px;height:.5em;background:rgba(233,226,208,.1)}
.sh-duel i u{display:block;height:100%}
.sh-f-us{background:var(--sh-us)}.sh-f-them{background:var(--sh-them)}
.sh-award{padding:.42em 0;border-top:1px solid var(--sh-line)}
.sh-award b{font-weight:700;font-size:1.2em;line-height:1.15}
.sh-award span{color:var(--sh-dim)}
.sh-time{columns:2;column-gap:2.4em}
.sh-time li{display:grid;grid-template-columns:1.4em 3.4em minmax(0,1fr);gap:.4em;break-inside:avoid;padding:.3em 0;align-items:baseline}
.sh-time i{font-style:normal;font-weight:700}
.sh-time time{font:.87em "IBM Plex Mono",monospace;color:var(--sh-dim)}
.sh-debrief .sh-foot .sh-btn:last-child{margin-left:auto!important}

@media (max-width:1180px){.sh-seg button{padding:.42em .35em!important}.sh-role{padding:.55em .55em .6em!important}}
@media (max-height:760px){.sh-page .sh-mast{font-size:5.6em}.sh-cover{padding-top:1.7em;padding-bottom:1.5em}.sh-feat b{font-size:2.1em}.sh-ground img{aspect-ratio:1.9}.sh-lead h2{font-size:3.5em}.sh-result h1{font-size:5.2em}.sh-tale{padding-top:1.6em;padding-bottom:1.5em}}
@media (prefers-reduced-motion:reduce){.sh-page *,.sh-page *::before,.sh-page *::after{animation:none!important;transition:none!important}.sh-bar i{width:100%;opacity:.6}}
@media (forced-colors:active){.sh-page [aria-pressed=true]{outline:3px solid Highlight}}
`;

// ---------------------------------------------------------------- menu
export function menuHTML(o: { hasReplay: boolean; campaignDone: number }): string {
  const feat = (act: string, name: string, line: string) => btn('sh-feat', act, `<b>${name}</b><span>${line}</span>`);
  const item = (act: string, name: string, line: string, disabled = false) => btn('sh-item', act, `<b>${name}</b><span>${line}</span>`, { disabled });
  const done = Math.max(0, o.campaignDone);
  return page('menu', `<div class="sh-cover">
<header><h1 class="sh-mast">Southern<br>Front</h1><p class="sh-stand">Australia, 2035. The war is in the next suburb, and you have a handful of units to stop it.</p></header>
<nav aria-label="Main menu"><div class="sh-features">
${feat('campaign', 'Campaign', done ? `${plural(done, 'mission')} done. Pick up where you left off.` : 'The people inside it, one mission at a time.')}
${feat('play', 'Skirmish', 'Up to four commanders a side. Four points across two kilometres.')}
</div><div class="sh-items">
${item('sandbox', 'Sandbox', 'Everything unlocked')}${item('spectate', 'Spectate', 'Watch the AI fight it out')}
${item('replay', 'Last replay', o.hasReplay ? 'See it from their side' : 'Play a match first', !o.hasReplay)}${item('howto', 'How to play', 'Controls on one page')}
${item('settings', 'Settings', 'Picture, sound, camera')}
</div></nav></div>`, 'Main menu');
}

// ---------------------------------------------------------------- setup
export function setupHTML(s: Setup, maps: MapCard[]): string {
  const press = (k: keyof Setup, v: string | number | boolean, inner: string, cls = '') => btn(cls, 'set', inner, { 'data-k': k, 'data-v': String(v), 'aria-pressed': String((k === 'side' ? s.side ?? 0 : s[k]) === v) });
  const title = { skirmish: 'Skirmish', sandbox: 'Sandbox', spectate: 'Spectate' }[s.mode];
  const go = { skirmish: 'Start match', sandbox: 'Open sandbox', spectate: 'Watch match' }[s.mode];
  const sum = s.mode === 'sandbox' ? 'Unlimited points and no clock. Break what you like.'
    : s.mode === 'spectate' ? 'Four AI commanders a side, 25 minutes at most.' : 'You and three AI allies against four. Four points, 25 minutes at most. You can change role mid-match.';
  return page('setup', `<div class="sh-sheet">
<header class="sh-head"><h1>${title}</h1>${btn('sh-back', 'back', 'Main menu')}</header>
<div class="sh-body">${maps.length === 1 ? `<div class="sh-one"><img src="${esc(maps[0].thumb)}" alt="Map of ${esc(maps[0].name)}"><div><h2>${esc(maps[0].name)}</h2><i>${esc(maps[0].place)}. ${esc(TIME[maps[0].time] ?? maps[0].time)}.</i><p>${esc(maps[0].blurb)}</p></div></div>` : `<div class="sh-grounds" role="group" aria-label="Map">
${maps.map(x => press('map', x.id, `<img src="${esc(x.thumb)}" alt=""><b>${esc(x.name)}</b><i>${esc(x.place)}. ${esc(TIME[x.time] ?? x.time)}.</i><span>${esc(x.blurb)}</span>`, 'sh-ground')).join('\n')}
</div>`}
${s.mode === 'spectate' ? '' : `<span class="sh-lab">Fight for</span><div class="sh-roles sh-sides" role="group" aria-label="Fight for">${press('side', 0, '<b>Australia</b><span>Tough old armour, real bullets, air strikes, Chocos and bomb dingos.</span>', 'sh-role')}${press('side', 1, '<b>Meridian Pact</b><span>Hover armour, railguns, gatling lasers, robot hounds, Hunter-Killers and strikes from orbit.</span>', 'sh-role')}</div><span class="sh-lab">Your role</span><div class="sh-roles" role="group" aria-label="Your role">${Object.entries(ROLE).map(([id, r]) => press('role', id, `<b>${r.name}</b><span>${r.line}</span>`, 'sh-role')).join('')}</div>`}
<div role="group" aria-label="Difficulty"><span class="sh-lab">Difficulty</span><div class="sh-seg">${([[0, 'Recruit'], [1, 'Regular'], [2, 'Veteran'], [3, 'Elite']] as const).map(([v, t]) => press('difficulty', v, t)).join('')}</div></div>
</div>
<footer class="sh-foot">${primary('start', go)}<p>${sum}</p></footer></div>`, title);
}

// ---------------------------------------------------------------- campaign
const goalList = (gs: Goal[]) => gs.filter(g => !g.after).map(g => `<li${g.optional ? ' class="sh-opt"' : ''}>${esc(g.text)}${g.optional ? ' <span class="sh-dim">(optional)</span>' : ''}</li>`).join('');
export function campaignHTML(ms: Mission[], unlocked: number): string {
  const open = Math.min(ms.length, Math.max(1, unlocked)), over = unlocked > ms.length, at = over ? 0 : open - 1, m = ms[at];
  const force = (x: Mission) => `You command ${roleName(x.role).toLowerCase()}${x.allies ? ` with ${plural(x.allies, 'AI teammate')}` : ', on your own'}. Allow up to ${plural(Math.max(1, Math.round(x.limit / 60)), 'minute')}.`;
  const lead = !m ? '<p>No missions here yet.</p>' : `<section class="sh-lead"><p class="sh-where">${esc(m.date)}, ${esc(m.place)}</p><h2>${esc(m.title)}</h2><p>${force(m)}</p><ul class="sh-goals">${goalList(m.goals)}</ul>${primary('mission', over ? 'Play from the start' : at ? 'Play this mission' : 'Begin campaign', { 'data-v': at })}</section>`;
  const row = (x: Mission, i: number) => { const locked = i >= open, now = i === at && !over, state = locked ? `Finish mission ${i} first` : now ? 'Up next' : 'Done, play again';
    return btn('sh-mission', 'mission', `<i>${i + 1}</i><b>${esc(x.title)}</b><span>${state}</span><span>${esc(x.date)}, ${esc(x.place)}</span>`, { 'data-v': i, disabled: locked, 'aria-current': now ? 'step' : undefined }); };
  return page('campaign', `<div class="sh-sheet"><header class="sh-head"><h1>Campaign</h1>${btn('sh-back', 'back', 'Main menu')}</header>
<div class="sh-body">${lead}${ms.map(row).join('')}</div>
<footer class="sh-foot"><p>${over ? 'You have finished every mission. Play any of them again.' : `${open - 1} of ${plural(ms.length, 'mission')} done.`}</p></footer></div>`, 'Campaign');
}

// ---------------------------------------------------------------- story
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const roll = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** A waveform drawn from the words themselves: vowels are loud, commas quieten, full stops are breaths. */
function wave(text: string): string {
  const n = 84, r = roll(hash(text)), bars: string[] = []; let e = 0.3;
  for (let i = 0; i < n; i++) { const c = text[Math.floor(i / n * text.length)] ?? ' '; const want = /[.!?\n]/.test(c) ? 0.02 : /[,;: ]/.test(c) ? 0.2 : /[aeiou]/i.test(c) ? 0.95 : 0.55; e += (want - e) * 0.6; const h = Math.max(2, e * (0.55 + r() * 0.45) * 40); bars.push(`<rect x="${i * 4}" y="${(20 - h / 2).toFixed(1)}" width="2.4" height="${h.toFixed(1)}"/>`); }
  const b = bars.join(''); return `<svg class="sh-wave" viewBox="0 0 336 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 19.5H336V20.5H0Z" opacity=".3"/><g>${b}</g></svg>`;
}
export function storyHTML(m: Mission, slides: Slide[], i: number): string {
  const s = slides[i], last = i >= slides.length - 1, intro = slides === m.intro;
  const kind = s ? { voicemail: 'Voicemail', brief: 'Briefing', radio: 'Radio', note: 'Written note' }[s.kind] : '';
  const body = s ? `<div class="sh-words sh-k-${s.kind}" aria-live="polite">${s.kind === 'voicemail' ? wave(s.text) : ''}<p class="sh-who"><b>${esc(s.speaker)}</b><span class="sh-dim">${kind}${s.place ? `, ${esc(s.place)}` : ''}</span></p><p class="sh-text${s.text.length > 280 ? ' sh-long' : ''}">${esc(s.text)}</p></div>` : '<div></div>';
  return page('story', `<div class="sh-tale"><header><b>${esc(m.title)}</b><span class="sh-dim">${esc(m.date)}, ${esc(m.place)}</span></header>
${body}
<footer class="sh-turn"><div class="sh-pips" role="img" aria-label="Page ${Math.min(i + 1, slides.length)} of ${slides.length}">${slides.map((_, k) => `<i${k <= i ? ' class="sh-on"' : ''}></i>`).join('')}</div>${primary('next', !last ? 'Next' : intro ? 'Start mission' : 'See debrief')}${i > 0 ? plain('prev', 'Previous') : ''}${last ? '' : plain('skip', intro ? 'Skip to mission' : 'Skip to debrief')}</footer></div>`, `${m.title}, story`);
}

// ---------------------------------------------------------------- settings
export function settingsHTML(s: Settings): string {
  type NumKey = 'master' | 'music' | 'sfx' | 'voice' | 'camSpeed' | 'shake'; type BoolKey = 'edgeScroll' | 'invertY' | 'subtitles' | 'colourblind' | 'details' | 'nukes' | 'gore';
  const slide = (k: NumKey, label: string, lo = 'Off', hi = 'Full', min = 0, max = 1) => `<div class="sh-row"><label for="sh-${k}">${label}</label><div class="sh-slide"><span>${lo}</span><input id="sh-${k}" type="range" data-set="${k}" min="${min}" max="${max}" step="0.05" value="${s[k]}"><span>${hi}</span></div></div>`;
  const flip = (k: BoolKey, label: string, note: string) => `<label class="sh-row"><span>${label}<small>${note}</small></span><input type="checkbox" role="switch" data-set="${k}"${s[k] ?? true ? ' checked' : ''}></label>`;
  const group = (name: string, inner: string) => `<fieldset class="sh-group"><legend>${name}</legend>${inner}</fieldset>`;
  const q = (['low', 'medium', 'high', 'ultra'] as const).map(v => `<label><input type="radio" name="sh-quality" data-set="quality" value="${v}"${s.quality === v ? ' checked' : ''}><span>${v[0].toUpperCase() + v.slice(1)}</span></label>`).join('');
  return page('settings', `<div class="sh-sheet"><header class="sh-head"><h1>Settings</h1>${btn('sh-back', 'back', 'Back')}</header><div class="sh-body">
${group('Picture', `<div class="sh-row"><span id="sh-ql">Quality<small>Drops by itself if frames run short</small></span><div class="sh-radios" role="radiogroup" aria-labelledby="sh-ql">${q}</div></div>${slide('shake', 'Camera shake')}${flip('colourblind', 'Colourblind-safe teams', 'Swaps the green and orange for a clearer pair')}${flip('gore', 'Blood and gore', 'Off: men simply fall')}${flip('details', 'Battlefield details', 'Digging in, drifting smoke, thrown tracks and the rest. Takes effect next battle')}`)}
${group('Battle', flip('nukes', 'Last weapons', 'The Ghost Bat wing and the sub-soil strike. Off removes them from every battle, for both sides. Takes effect next battle'))}
${group('Sound', slide('master', 'Everything') + slide('music', 'Music') + slide('sfx', 'Battle') + slide('voice', 'Radio voices') + flip('subtitles', 'Subtitles', 'Shows radio calls as text'))}
${group('Camera', slide('camSpeed', 'Move speed', 'Slow', 'Fast', 0.4, 2) + flip('edgeScroll', 'Scroll at screen edges', 'Push the pointer against the edge to move') + flip('invertY', 'Invert vertical look', 'Flips up and down when you turn the camera'))}
</div><footer class="sh-foot">${primary('back', 'Done')}<p>Changes apply straight away and are saved.</p></footer></div>`, 'Settings');
}

// ---------------------------------------------------------------- how to play
export function howtoHTML(): string {
  const rule = (t: string, p: string) => `<li><b>${t}</b><p>${p}</p></li>`;
  const cam = 'WASDQEVM', ord = 'GXFRCUZKJYN', cmd = 'BT', view = 'HP';
  const cls = (k: string) => cam.includes(k) ? 'sh-c-cam' : ord.includes(k) || /\d/.test(k) && k !== '0' ? 'sh-c-ord' : cmd.includes(k) ? 'sh-c-cmd' : view.includes(k) || k === '[' || k === ']' ? 'sh-c-view' : '';
  const key = (k: string, c = cls(k), w = '') => `<span${c || w ? ` class="${[c, w].filter(Boolean).join(' ')}"` : ''}>${k}</span>`, run = (s: string) => [...s].map(k => key(k)).join('');
  const board = `<div class="sh-board" role="img" aria-label="Keyboard with the keys used in the game coloured by group. The same keys are listed below.">
<div>${key('Esc', 'sh-c-view')}${run('1234567890')}</div><div>${key('Tab', 'sh-c-cmd', 'sh-w2')}${run('QWERTYUIOP[]')}</div><div>${key('', '', 'sh-w3')}${run('ASDFGHJKL')}</div><div>${key('Shift', 'sh-c-ord', 'sh-w4')}${run('ZXCVBNM')}</div><div>${key('Ctrl', 'sh-c-ord', 'sh-w2')}${key('', '', 'sh-w3')}${key('Space', 'sh-c-cam', 'sh-w9')}</div></div>`;
  const list = (name: string, c: string, rows: [string, string][]) => `<section><h2><i class="${c}"></i>${name}</h2><dl>${rows.map(([k, t]) => `<div><dt>${k.split(' ').map(x => x.startsWith('_') ? `<span>${x.slice(1).replace(/_/g, ' ')}</span>` : `<kbd>${x}</kbd>`).join('')}</dt><dd>${t}</dd></div>`).join('')}</dl></section>`;
  return page('howto', `<div class="sh-sheet"><header class="sh-head"><h1>How to play</h1>${btn('sh-back', 'back', 'Back')}</header><div class="sh-body">
<ul class="sh-rules">
${rule('Hold the points', 'Put a unit in both circles with no enemy in either and the point is yours at once. That is where the big points are. Stay, and it keeps digging in. Hold more points than the enemy and the bar moves your way. Fill it and you win.')}
${rule('Use the buildings', 'Infantry die fast in the open and hold on for ages indoors. Until the building goes. From a tall one they see furthest and fire from the roof. Ten quiet seconds out of sight and their first volley hits almost twice as hard.')}
${rule('Losses hurt', 'You get about a third of the price back, slowly, and the control bar moves the enemy’s way. A veteran costs you more. Pull back what is badly hit.')}
${rule('Take the high ground', 'From above you see and shoot further, hit more often and hit tanks through the thin roof. Shooting uphill is much harder.')}
${rule('Use the dead ground', 'Stop just behind a crest and only the turret shows. Drop behind a rise and shells do half as much. Hills, trees and buildings also block sight.')}
${rule('Spend command points', 'Fighting, capturing, repairing, spotting and carrying all pay for drones, smoke and strikes.')}
${rule('Keep vehicles alive', 'Each one earns three levels from what it destroys, repairs or carries. Each adds a fifth to its damage and bolts on armour. The top level fits a new weapon.')}
${rule('Weight counts', 'Abrams, Hercules and hover tanks drive straight through fences and small empty buildings. Everything lighter looks for a way round.')}
${rule('Know the two sides', 'The dear Pact vehicles hover: about 30% faster or longer-reaching than Australian ones, with 15 to 25% less armour. Against them, get close. As them, keep your distance. Only Australia has Chocos, its cheap militia, and the drone truck: one launch of 96 drones, then the truck leaves. It can also call a naval strike. Only the Pact has the Aegis Projector, which raises a dome that soaks up fire from outside, the rail storm from orbit, and the Golem walking tank, one at a time.')}
${rule('One dog each', 'Australia’s bomb dingo charges what it sees and goes off beside it. Tell it to hold and it waits in ambush. It wrecks guns, launchers and squads, but tanks usually shoot it first. The Pact’s robot hound hunts squads and trucks with a heavy laser.')}
${rule('Attack means chase', 'Units follow a target while anyone can see or hear it. If they lose it they go to where it was last known, look about, and stop.')}
${rule('Burning isn’t finished', 'About one vehicle crew in three gets out of the wreck and fights on with pistols. They won’t win, but they can spot.')}
${rule('Four units to a role', 'You can still buy from the other roles for 40% more. Each side’s strikes differ, but every one has a rough match across the line.')}
${rule('Look after each other', 'Repairs and spotting score too. Support can finish top without killing a tank.')}
</ul>${board}<div class="sh-keys">
${list('Orders', 'sh-c-ord', [['_Left_click', 'Select a unit, or drag a box'], ['_Right_click_a_card', 'Jump to that unit. The cards are along the bottom'], ['_Right_click', 'Move, attack, or get into a building or trees. With squads selected, a shield marks each place they can use'], ['_Double_right_click', 'Send everyone at their own full speed'], ['Shift _+_right_click', 'Add to the orders already given'], ['G _then_click', 'Attack an enemy, or advance and fight along the way'], ['X', 'Stop'], ['_Right_drag_back', 'Pull toward yourself to spread them out, up to 39 m apart'], ['_Right_drag_forward', 'Push away from yourself to close them up'], ['_Right_drag_sideways', 'Set which way they face. Hold Alt to do this in any direction'], ['_Right_drag_in_a_curve', 'Draw a line for them to follow'], ['Z _+_right_click', 'Reverse there, front to the enemy'], ['K _+_right_click', 'Road march: keep to roads, in column'], ['J', 'Load infantry into the nearest carrier'], ['L _then_click', 'Aim at a vehicle’s tracks: half damage, but enough hits stop it'], ['O _then_click', 'Aim at its gun: enough hits silence it for a while'], ['Y', 'Hold fire on or off'], ['N', 'Hold position on or off'], ['F _then_click', 'Artillery: one click, one round. The count at the mark says when it lands. Keep clicking as the gun loads, right-click to stop. R and C load its other rounds'], ['_Special’s_button _then_click_a_unit', 'Missiles and special shots go after the unit you click'], ['R', 'Drone truck: launch the whole swarm, no target needed'], ['R C', 'Move and protect abilities. Smoke and mines then wait for your click'], ['U', 'Everybody out: from vehicles, buildings and trees'], ['_Squad’s_card _then_vehicle’s_card', 'Get in that vehicle'], ['1 _to 9', 'Select a group'], ['Ctrl _+ 1 _to 9', 'Save selection as a group']])}
${list('Camera', 'sh-c-cam', [['W A S D', 'Move, or use the arrow keys. Hold Shift to go faster'], ['Q E', 'Rotate, or hold the middle mouse button'], ['_Mouse_wheel', 'Zoom, all the way down to the street'], ['V', 'Follow the selected unit. In a replay or photo mode, ride with what is in the air'], ['Space', 'Jump to the latest alert'], ['`', 'Jump to the next point'], ['Backspace', 'Jump to your base'], ['M', 'Full map. Click to go there, right-click to send units']])}
${list('Command', 'sh-c-cmd', [['B', 'Bring in reinforcements. After the first drop they go to the same spot. A dashed ring marks it. Click the ring to move it'], ['Tab', 'Fire support and other help. For a gun run, click the middle, turn it any way with the mouse and click again. The number on the mark counts down to the strike'], ['T', 'Ping the map for your team']])}
${list('View', 'sh-c-view', [['H', 'Hide the display'], ['P', 'Photo mode'], ['[ ]', 'Slower or faster, single player'], ['Esc', 'Cancel, or pause']])}
</div></div><footer class="sh-foot">${primary('back', 'Done')}<p>New here? Start with infantry on recruit, and get them indoors.</p></footer></div>`, 'How to play');
}

// ---------------------------------------------------------------- loading, pause
/** Survey contours. Each place name always draws the same hill. */
function contours(name: string): string {
  const r = roll(hash(name)), ph = [0, 1, 2, 3].map(() => r() * 6.283), am = [0.16, 0.1, 0.055, 0.03].map(a => a * (0.6 + r() * 0.8)), dx = (r() - 0.5) * 16, dy = (r() - 0.5) * 16; let d = '';
  for (let k = 1; k <= 24; k++) { const R = 12 + k * 21; for (let i = 0; i <= 72; i++) { const a = (i % 72) / 72 * Math.PI * 2; let q = 1; for (let h = 0; h < 4; h++) q += am[h] * Math.min(1, k / 9) * Math.sin(a * (h + 2) + ph[h] + k * 0.035 * (h + 1)); d += `${i ? 'L' : 'M'}${(500 + dx * (24 - k) / 2 + Math.cos(a) * R * q).toFixed(1)} ${(500 + dy * (24 - k) / 2 + Math.sin(a) * R * q * 0.9).toFixed(1)}`; } d += 'Z'; }
  return `<svg class="sh-contour" viewBox="0 0 1000 1000" aria-hidden="true"><path d="${d}"/></svg>`;
}
export function loadingHTML(name: string, place: string, tip: string): string {
  return page('loading', `${contours(name)}<div class="sh-load" role="status"><p class="sh-where">${esc(place)}</p><h1>${esc(name)}</h1><p class="sh-tip">${esc(tip)}</p><div class="sh-bar" aria-hidden="true"><i></i></div><span class="sh-vh">Loading</span></div>`, 'Loading');
}
export function pauseHTML(): string {
  const item = (act: string, name: string, line: string) => btn('sh-item', act, `<b>${name}</b><span>${line}</span>`);
  return page('pause', `<div class="sh-cover"><h1>Paused</h1><nav aria-label="Pause menu"><div class="sh-features">${btn('sh-feat', 'resume', '<b>Resume</b><span>Or press Esc</span>')}${item('howto', 'How to play', 'Controls on one page')}${item('settings', 'Settings', 'Picture, sound, camera')}${item('quit', 'Quit to main menu', 'This match ends here')}</div></nav></div>`, 'Paused');
}

// ---------------------------------------------------------------- debrief
interface Moment { t: number | null; stamp: string; text: string; }
const moments = (story: string[]): Moment[] => story.map(s => { const m = /^\s*(\d+):(\d\d)\s+([\s\S]*)$/.exec(s); return m ? { t: +m[1] * 60 + +m[2], stamp: `${m[1]}:${m[2]}`, text: m[3] } : { t: null, stamp: '', text: s }; });

/** One or two plain sentences about how the match went, read off the control curve. */
function standfirst(d: Debrief): string {
  const c = d.control, lead = c.filter(v => v > 0).length, against = c.filter(v => v < 0).length; let flips = 0, sign = 0;
  for (const v of c) { const s = v > 3 ? 1 : v < -3 ? -1 : 0; if (s && sign && s !== sign) flips++; if (s) sign = s; }
  const pct = Math.round(lead / Math.max(1, c.length) * 100), min = c.reduce((a, b) => Math.min(a, b), 0), max = c.reduce((a, b) => Math.max(a, b), 0);
  let how = '';
  if (!d.rows.some(r => r.you)) how = flips ? `The lead changed hands ${plural(flips, 'time')}.` : ''; // spectators have no side
  else if (d.mission || c.length < 3 || lead + against === 0) how = '';
  else if (d.result === 'victory' && min < -35) how = 'You were well behind, and came back.';
  else if (d.result === 'defeat' && max > 35) how = 'You were well ahead, and it slipped.';
  else if (flips === 0) how = lead > against ? 'You held the lead from start to finish.' : 'You never got in front.';
  else how = `The lead changed hands ${flips === 1 ? 'once' : flips === 2 ? 'twice' : `${flips} times`}. You had it ${pct}% of the time.`;
  const lost = d.buildingsTotal > 0 ? d.buildingsLost === 0 ? 'Every building is still standing.' : `${d.buildingsLost} of ${plural(d.buildingsTotal, 'building')} ${d.buildingsLost === 1 ? 'is' : 'are'} gone.` : '';
  return [how, lost].filter(Boolean).join(' ');
}
function chart(d: Debrief, ms: Moment[]): string {
  const c = d.control.length > 1 ? d.control : [0, d.control[0] ?? 0], L = 4, R = 996, T = 26, B = 206, mid = (T + B) / 2, dur = Math.max(1, d.duration), X = (i: number) => L + i / (c.length - 1) * (R - L), Y = (v: number) => mid - Math.max(-100, Math.min(100, v)) / 100 * (B - T) / 2;
  const pts = c.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`), line = 'M' + pts.join('L'), area = `M${L} ${mid}L${pts.join('L')}L${R} ${mid}Z`;
  const step = [15, 30, 60, 120, 300, 600].find(s => dur / s <= 9) ?? 1200; let ax = '';
  for (let t = 0; t <= dur; t += step) { const x = L + t / dur * (R - L); if (t && x > R - 45) break; ax += `<line class="sh-ax" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${B}" y2="${B + 6}"/><text x="${x.toFixed(1)}" y="${B + 22}" text-anchor="${t ? 'middle' : 'start'}">${step < 60 ? clock(t) : t ? `${t / 60} min` : 'Start'}</text>`; }
  const xs = ms.map(m => m.t === null ? null : L + Math.min(1, m.t / dur) * (R - L)), lab = xs.slice(); // numerals nudge apart, the dotted lines stay on the true moment
  let prev = -99; lab.forEach((x, i) => { if (x !== null) prev = lab[i] = Math.max(x, prev + 19, L + 6); }); let next = R + 12; for (let i = lab.length - 1; i >= 0; i--) { const x = lab[i]; if (x !== null) next = lab[i] = Math.min(x, next - 19); }
  const marks = ms.map((m, i) => xs[i] === null ? '' : `<path class="sh-tick" fill="none" d="M${lab[i]!.toFixed(1)} 18L${xs[i]!.toFixed(1)} ${T}V${B}"/><text class="sh-key" x="${lab[i]!.toFixed(1)}" y="13" text-anchor="middle">${i + 1}<title>${esc(m.stamp)} ${esc(m.text)}</title></text>`).join('');
  const end = c[c.length - 1], say = end > 0 ? `${Math.round(end)} in your favour` : end < 0 ? `${Math.round(-end)} in their favour` : 'level';
  return `<svg class="sh-chart" viewBox="0 0 1000 232" role="img" aria-label="Control over ${clock(dur)} of battle. It finished ${say}."><defs><clipPath id="sh-up"><rect x="0" y="0" width="1000" height="${mid}"/></clipPath><clipPath id="sh-down"><rect x="0" y="${mid}" width="1000" height="${mid}"/></clipPath></defs>
<path class="sh-a-us" clip-path="url(#sh-up)" d="${area}"/><path class="sh-a-them" clip-path="url(#sh-down)" d="${area}"/><line class="sh-zero" x1="${L}" x2="${R}" y1="${mid}" y2="${mid}"/><line class="sh-ax" x1="${L}" x2="${R}" y1="${T}" y2="${T}"/><line class="sh-ax" x1="${L}" x2="${R}" y1="${B}" y2="${B}"/>${marks}<path class="sh-curve" d="${line}"/>${ax}</svg>`;
}
function scoreboard(rows: CommanderRow[]): string {
  type K = 'score' | 'kills' | 'losses' | 'captures' | 'repairs' | 'spots' | 'transports' | 'support';
  const cols: [K, string, string][] = [['score', 'Score', 'Total score'], ['kills', 'Kills', 'Units destroyed'], ['losses', 'Lost', 'Units lost'], ['captures', 'Captures', 'Points captured'], ['repairs', 'Repairs', 'Repair work'], ['spots', 'Spots', 'Enemies spotted'], ['transports', 'Lifts', 'Squads transported'], ['support', 'Strikes', 'Fire support called']];
  const list = [...rows].sort((a, b) => b.score - a.score), top = (k: K) => k === 'losses' ? NaN : Math.max(0, ...list.map(r => Math.round(r[k]))) || NaN, best = cols.map(([k]) => top(k));
  return `<table class="sh-table"><thead><tr><th scope="col">Commander</th><th scope="col">Role</th>${cols.map(([k, t, full]) => `<th scope="col" title="${full}"${k === 'score' ? ' aria-sort="descending"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${list.map(r => `<tr${r.you ? ' class="sh-you"' : ''}><th scope="row"><i class="sh-side ${r.team === 0 ? 'sh-us' : 'sh-them'}"></i>${esc(r.name)}<span class="sh-vh">, ${r.team === 0 ? 'our side' : 'their side'}</span></th><td>${esc(roleName(r.role))}</td>${cols.map(([k], i) => `<td${Math.round(r[k]) === best[i] ? ' class="sh-best"' : ''}>${num(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
export function debriefHTML(d: Debrief): string {
  const word = { victory: 'Victory', defeat: 'Defeat', draw: 'Draw' }[d.result], ms = moments(d.story);
  const duel = d.stats.map(s => { const t = s.us + s.them; return `<div class="sh-duel"><span>${esc(s.label)}</span><b>${num(s.us)}</b><i>${t > 0 ? `<u class="sh-f-us" style="width:${(s.us / t * 100).toFixed(1)}%"></u><u class="sh-f-them" style="width:${(s.them / t * 100).toFixed(1)}%"></u>` : ''}</i><b>${num(s.them)}</b></div>`; }).join('');
  const award = (name: string, who: string, why: string) => `<div class="sh-award"><b>${esc(name)}</b><br>${esc(who)} <span>${esc(why)}</span></div>`;
  const awards = d.awards.map(a => award(a.name, a.who, a.why)).join('')
    + (d.bestUnit ? award('Unit of the match', d.bestUnit.name, `${plural(d.bestUnit.kills, 'kill')}, ${num(d.bestUnit.damage)} damage`) : '')
    + (d.biggestStrike ? award('Biggest strike', d.biggestStrike.who, `${d.biggestStrike.name}, ${num(d.biggestStrike.value)} points of equipment`) : '');
  const where = d.title === d.map ? `<b>${esc(d.map)}</b>` : `<b>${esc(d.title)}</b>, ${esc(d.map)}`;
  const extra = (p: string) => (d.sections ?? []).filter(s => (s.place ?? 'end') === p).map(s => `<section class="sh-sec sh-x"><h2>${esc(s.title)}</h2>${(s.lines ?? []).map(l => `<p>${esc(l)}</p>`).join('')}${s.html ?? ''}</section>`).join('');
  return page(`debrief sh-r-${d.result}`, `<div class="sh-sheet"><header class="sh-result"><h1>${word}</h1><p>${where}, ${clock(d.duration)}. ${standfirst(d)}</p></header>
<div class="sh-body" tabindex="0" role="group" aria-label="Match details">
<section><h2>Who had control</h2><p class="sh-dim"><i class="sh-side sh-us"></i>Above the line, us. <i class="sh-side sh-them"></i>Below it, them.${ms.some(m => m.t !== null) ? ' Numbers match the moments below.' : ''}</p>${chart(d, ms)}</section>
${extra('top')}
${ms.length ? `<section class="sh-sec"><h2>How it went</h2><ol class="sh-time">${ms.map((m, i) => `<li><i>${m.t === null ? '' : i + 1}</i><time>${m.stamp}</time><span>${esc(m.text)}</span></li>`).join('')}</ol></section>` : ''}
<section class="sh-sec"><h2>Commanders</h2>${scoreboard(d.rows)}</section>
<div class="sh-cols"><section><h2>Us and them</h2>${duel}</section>${awards ? `<section><h2>Worth a mention</h2>${awards}</section>` : ''}</div>
${extra('side') ? `<div class="sh-cols">${extra('side')}</div>` : ''}${extra('end')}
</div><footer class="sh-foot">${primary('rematch', d.mission ? 'Play mission again' : 'Rematch')}${d.mission ? plain('campaign', 'Campaign') : ''}${d.hasReplay ? plain('replay', 'Watch replay') : ''}${plain('explore', 'Walk the battlefield')}${plain('menu', 'Main menu')}</footer></div>`, `${word}, match debrief`);
}
