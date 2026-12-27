# Cuts the senior NCO and Pact radio recordings (src/N*, NP*, PR*) into clips, and writes src/audio/nco-voice.ts and pact-voice.ts.
# Scripts: nco-lines.json, pact-radio.json. Run from voices/. Uses cut.py to find the lines; same radio band and loudness as build.py.
import json,subprocess,re,os,collections,shutil
from concurrent.futures import ThreadPoolExecutor
import lines,cut
S=json.load(open('nco-lines.json')); R=json.load(open('pact-radio.json'))
flat=lambda d:[(i,l['text']) for i,L in d.items() for l in L]
blue,pact,radio=flat(S['blue']),flat(S['pact']),flat(R)
# recording -> (set, lines in the order they were spoken)
B={'N1':('blue',blue[:23]),'N2':('blue',blue[23:]),'NP1':('pact',pact[:22]),'NP2':('pact',pact[22:]),'PR1':('radio',radio[:24]),'PR2':('radio',radio[24:48]),'PR3':('radio',radio[48:])}
# Second takes, cut by hand: (set, id, text) -> (recording, start, end). They replace the line above.
RETAKE={('pact','strike','Fore!'):('NP3',0,1.0),('blue','kill',"Can't park there, mate."):('N3',0,1.5)}
# Hand-set cuts in seconds, where the automatic one is wrong: (recording, text) -> (start, end).
FIX={}
# Lines left out of the game: (set, text).
SKIP=set()
ALL={'blue':blue,'pact':pact,'radio':radio}
at={}
for k,(s,L) in B.items():
    setattr(lines,k,'\n'.join(f'{i}|{t}' for i,t in L))
    for c in cut.run(k): at[s,c['id'],c['t']]=(k,*FIX.get((k,c['t']),(c['a'],c['b'])))
at.update(RETAKE)
def go(j):
    k,a,b,out=j; a=max(0,a-.06); b+=.14; d=b-a
    ch=f"atrim={a}:{b},asetpts=PTS-STARTPTS,highpass=f=220,lowpass=f=5600,acompressor=threshold=-22dB:ratio=3:attack=4:release=90,afade=in:d=0.02,afade=out:st={d-.08}:d=0.08"
    e=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',f'src/{k}.mp3','-af',ch+',volumedetect','-f','null','-'],capture_output=True,text=True).stderr
    g=-17-float(re.search(r'mean_volume: ([-\d.]+)',e)[1])
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'src/{k}.mp3','-af',f'{ch},volume={g}dB,alimiter=limit=0.85:level=0','-ar','22050','-ac','1','-b:a','48k','-map_metadata','-1',out],check=True)
J=[]
def table(s,pre,folder,T=None,n=None):
    T=collections.OrderedDict() if T is None else T; n=collections.Counter() if n is None else n
    for i,t in ALL[s]:
        if (s,t) in SKIP: continue
        n[i]+=1; f=f"{pre}-{i.replace('_','-')}-{n[i]}"; T.setdefault(i,[]).append((t,f)); J.append((*at[s,i,t],f'../src/audio/{folder}/{f}.mp3'))
    return T
for d in ('nco','pact'): shutil.rmtree(f'../src/audio/{d}',ignore_errors=True); os.makedirs(f'../src/audio/{d}')
N=[table('blue','aus','nco'),table('pact','pact','nco')]
# The first Pact recordings, already cut and filtered.
P=collections.OrderedDict(); n=collections.Counter()
for l in lines.P.split('\n'):
    i,t=l.split('|'); n[i]+=1; f=f"pact-{i.replace('_','-')}-{n[i]}"; P.setdefault(i,[]).append((t,f)); shutil.copyfile(f'pact-clips/{f}.mp3',f'../src/audio/pact/{f}.mp3')
P=table('radio','pact','pact',P,n)
with ThreadPoolExecutor(6) as p: list(p.map(go,J))
q=lambda s:"'"+s.replace("'","\\'")+"'"
rows=lambda T,ind:''.join(f"{ind}{q(i)}: [{', '.join(f'v({q(t)}, {q(f)})' for t,f in L)}],\n" for i,L in T.items())
head=lambda d:f"import type {{ VoiceLine }} from './voice';\nconst F = import.meta.glob('./{d}/*.mp3', {{ eager: true, query: '?inline', import: 'default' }}) as Record<string, string>;\nconst v = (text: string, f: string): VoiceLine => ({{ text, clip: F['./{d}/' + f + '.mp3'] }});\n"
open('../src/audio/nco-voice.ts','w').write("// The senior NCO's recordings, written by voices/nco.py. Side 0 is the Australian (Rusty), side 1 the Pact's (Celestine).\n"+head('nco')+"export const NCO: Record<number, Record<string, VoiceLine[]>> = {\n"+''.join(f"  {s}: {{\n{rows(T,'    ')}  }},\n" for s,T in enumerate(N))+"};\n")
open('../src/audio/pact-voice.ts','w').write("// Pact Command's radio (Celestine), for a player on the Pact side. Written by voices/nco.py.\n"+head('pact')+"export const PACT_VOICE: Record<string, VoiceLine[]> = {\n"+rows(P,'  ')+"};\n")
# Samples: the first line of each id, 0.6 s apart.
for s,T in zip(('aussie','pact'),N):
    F=[f'../src/audio/nco/{L[0][1]}.mp3' for L in T.values()]
    fc=''.join(f'[{i}]apad=pad_dur=0.6[a{i}];' for i in range(len(F)))+''.join(f'[a{i}]' for i in range(len(F)))+f'concat=n={len(F)}:v=0:a=1'
    subprocess.run(['ffmpeg','-v','error','-y',*sum((['-i',f] for f in F),[]),'-filter_complex',fc,'-b:a','64k',f'nco-sample-{s}.mp3'],check=True)
json.dump([dict(f=os.path.abspath(j[3]),t=t) for j,t in zip(J,[t for s in ('blue','pact','radio') for _,t in ALL[s] if (s,t) not in SKIP])],open('src/nco-cuts.json','w'))
print('clips',len(J),'+',29)
