# Sums the output of review.ts field: what each kind of unit costs its side in losses and what it destroys.
import sys, json, statistics as S
L=[json.loads(l) for f in sys.argv[1:] for l in open(f) if l[0]=='{']; n=len(L); T={}
for m in L:
    for k,v in m['T'].items():
        t=T.setdefault(k,dict(n=0,cost=0,kill=0,lost=0,life=0))
        for q in t: t[q]+=v[q]
print(n,'matches: Australia',sum(m['win']==0 for m in L),'Pact',sum(m['win']==1 for m in L),'median',S.median(m['min'] for m in L),'min')
for side in '01':
    R=[(k[1:],t) for k,t in T.items() if k[0]==side]; tc=sum(t['cost'] for _,t in R); tk=sum(t['kill'] for _,t in R); base=tk/tc
    print('side',side,'spent',round(tc/n),'destroyed',round(tk/n),'per point',round(base,2))
    for k,t in sorted(R,key=lambda r:-r[1]['kill']/max(1,r[1]['cost'])): print(f"  {k:11s} n/match {t['n']/n:5.1f}  share {100*t['cost']/tc:4.0f}%  destroys/point {t['kill']/max(1,t['cost']):.2f}  value vs side {t['kill']/max(1,t['cost'])/base:.2f}")
