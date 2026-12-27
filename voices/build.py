# Cuts the recordings into game clips and writes src/audio/voice.ts. Run cut.py first.
import json,subprocess,re,os,collections
from concurrent.futures import ThreadPoolExecutor
C=json.load(open('src/cuts.json')); out='../src/audio/voice'; os.makedirs(out,exist_ok=True)
J=[]; T={0:collections.OrderedDict(),1:collections.OrderedDict()}; n=collections.Counter()
for k,L in C.items():
    side=1 if k=='P' else 0
    for l in L:
        s=re.sub(r'[^a-z0-9]+','-',l['id'].lower()); n[side,s]+=1; f=f"{'pact' if side else 'aus'}-{s}-{n[side,s]}.mp3"
        T[side].setdefault(l['id'],[]).append((l['t'],f)); J.append((k,max(0,l['a']-.05),l['b']+.1,f,side))
def go(j):
    k,a,b,f,side=j; d=b-a
    # light radio band: Pact is a touch thinner because it is overheard
    ch=f"atrim={a}:{b},asetpts=PTS-STARTPTS,highpass=f={320 if side else 220},lowpass=f={4600 if side else 5600},acompressor=threshold=-22dB:ratio=3:attack=4:release=90,afade=in:d=0.02,afade=out:st={d-.08}:d=0.08"
    e=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',f'src/{k}.mp3','-af',ch+',volumedetect','-f','null','-'],capture_output=True,text=True).stderr
    g=-17-float(re.search(r'mean_volume: ([-\d.]+)',e)[1])
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'src/{k}.mp3','-af',f'{ch},volume={g}dB,alimiter=limit=0.85:level=0','-ar','22050','-ac','1','-b:a','48k','-map_metadata','-1',f'{out}/{f}'],check=True)
with ThreadPoolExecutor(6) as p: list(p.map(go,J))
q=lambda s:"'"+s.replace("'","\\'")+"'"
o="// Recorded radio voices, written by voices/build.py. Side 0 is the Australian (Rusty), side 1 is Pact Command (Celestine).\nexport interface VoiceLine { text: string; clip: string }\nconst F = import.meta.glob('./voice/*.mp3', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;\nconst v = (text: string, f: string): VoiceLine => ({ text, clip: F['./voice/' + f + '.mp3'] });\nexport const VOICE: Record<number, Record<string, VoiceLine[]>> = {\n"
for s in T:
    o+=f"  {s}: {{\n"+''.join(f"    {q(i)}: [{', '.join(f'v({q(t)}, {q(f[:-4])})' for t,f in L)}],\n" for i,L in T[s].items())+"  },\n"
# Only side 0 ships: the user asked not to hear the enemy. Before writing, drop side 1 again.
open('../src/audio/voice.ts','w').write(o+"};\n")
