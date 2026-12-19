# The response to bombing: how each side fared from the air in recorded games. Use: python3 tools/war/resp.py <name>
import json, glob, sys, statistics as st
rows=[]
for f in sorted(glob.glob('experiments/day-13/%s-*.json' % sys.argv[1])): rows+=json.load(open(f))
W=lambda r: None if r['winner'] is None else r['side'][r['winner']]
print('games',len(rows),'| first won',sum(1 for r in rows if W(r)==0),'| second won',sum(1 for r in rows if W(r)==1),'| none',sum(1 for r in rows if W(r) is None))
for sd,nm in ((0,'first '),(1,'second')):
    aa=aw=n=taken=0
    for r in rows:
        for a in r.get('airTurns',[]):
            if r['side'][a[1]]!=sd or a[2]<0 or r['side'][a[2]]==sd: continue
            n+=1; aa+=a[5]; aw+=a[6]; taken+=a[9]
    print(nm,'table striking the other table with bombers: %d turns | air attacks %d, won %d (%.0f%%) | cities taken %d' % (n,aa,aw,100*aw/max(1,aa),taken))
for t in ['400','450','500','550']:
    for sd,nm in ((0,'first '),(1,'second')):
        ms=[x for r in rows if t in r['marks'] for k,x in enumerate(r['marks'][t]) if x and r['side'][k]==sd]
        if not ms: continue
        d=[x.get('did') or {} for x in ms]
        keys=sorted(set(k for x in d for k in x))
        print(t,nm,'n %d | cities %.1f field %.0f | flak %.1f walls %.1f | air %.1f bombers %.1f | in the 50 turns before: %s' % (len(ms),st.mean(x['cities'] for x in ms),st.mean(x['field'] for x in ms),st.mean(x['flak'] for x in ms),st.mean(x['walls'] for x in ms),st.mean(x['air'] for x in ms),st.mean(x['bombers'] for x in ms),', '.join('%s %.1f' % (k,st.mean(x.get(k,0) for x in d)) for k in keys)))
