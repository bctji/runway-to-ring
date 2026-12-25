import re,collections,sys
T=collections.defaultdict(list); D={}
for l in open('/SCRATCH/shots/table3.txt'):
    m=re.match(r'(before|open) (\w+) (\w+): (\d+) ms, (\d+) draws, (\d+) tri',l)
    if m: T[(m[2],m[3],m[1])].append(int(m[4])); D[(m[2],m[3],m[1])]=(int(m[5]),int(m[6]))
for q in ['low','medium','high']:
    b=o=tb=to=0
    for p in ['far25','hub','high','app200','app60','hover','up']:
        if (q,p,'open') not in T: continue
        x=min(T[(q,p,'before')]); y=min(T[(q,p,'open')]); b+=x;o+=y; tb+=D[(q,p,'before')][1]; to+=D[(q,p,'open')][1]
        print(f"{q:7}{p:7} {D[(q,p,'before')][0]:3} -> {D[(q,p,'open')][0]:3} draws  {D[(q,p,'before')][1]//1000:4} -> {D[(q,p,'open')][1]//1000:4} k tri  {x:4} -> {y:4} ms  {100*(y/x-1):+.0f} %   {T[(q,p,'before')]} {T[(q,p,'open')]}")
    if b: print(f"{q} total {b} -> {o} ms {100*(o/b-1):+.1f} %, triangles {100*(to/tb-1):+.0f} %")
