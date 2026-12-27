import subprocess,re,math,json,sys
import lines
def run(k):
    L=[l.split('|') for l in getattr(lines,k).split('\n')]; N=len(L)
    f=f'src/{k}.mp3'
    e=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',f,'-af','silencedetect=n=-38dB:d=0.25','-f','null','-'],capture_output=True,text=True).stderr
    dur=float(subprocess.run(['ffprobe','-v','0','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
    s=[float(x) for x in re.findall(r'silence_start: ([-\d.]+)',e)]; n=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',e)]
    G=[(a,b) for a,b in zip(s,n+[dur]) if a>0.05 and b<dur-0.05]
    # segments between gaps; group consecutive segments into lines
    st=[(0 if s[0]>0.05 else n[0])]+[b for a,b in G]; en=[a for a,b in G]+[next((a for a in reversed(s) if a>G[-1][1]),dur)]
    M=len(st); ch=[len(t) for _,t in L]; rate=sum(b-a for a,b in zip(st,en))/sum(ch)
    INF=1e9; D=[[INF]*(N+1) for _ in range(M+1)]; B={}; D[0][0]=0
    for j in range(1,N+1):
        for i in range(1,M+1):
            for p in range(max(0,i-5),i):
                if D[p][j-1]>=INF: continue
                sp=sum(en[q]-st[q] for q in range(p,i)); c=math.log(max(sp,.05)/(ch[j-1]*rate))**2*2
                c+=sum(max(0,(st[q+1]-en[q])-.45)*6 for q in range(p,i-1))
                if p: c+=max(0,.6-(st[p]-en[p-1]))*8
                if D[p][j-1]+c<D[i][j]: D[i][j]=D[p][j-1]+c; B[i,j]=p
    i=M; R=[]
    for j in range(N,0,-1): p=B[i,j]; R.append((st[p],en[i-1],i-p)); i=p
    R=R[::-1]; print('==',k,'segs',M,'cost %.2f'%D[M][N])
    for (id,t),(a,b,c) in zip(L,R):
        r=(b-a)/len(t)/rate; print(f'{a:6.2f} {b-a:5.2f}s x{r:.2f} {c}seg {"<<<" if r>1.6 or r<.6 else ""} {id} | {t}')
    return [dict(id=i,t=t,a=a,b=b) for (i,t),(a,b,c) in zip(L,R)]
if __name__=='__main__': json.dump({k:run(k) for k in ('A1','A2','A3','A4','P')},open('src/cuts.json','w'))
