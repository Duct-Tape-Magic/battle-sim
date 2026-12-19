"""How the invasions of a run went. Use: python3 tools/war/plans.py <name>   (reads experiments/day-13/<name>-*.json)"""
import json, glob, sys, statistics as st
name = sys.argv[1]
rows = []
for f in sorted(glob.glob(f'experiments/day-13/{name}-*.json')):
    rows += json.load(open(f))
won0 = sum(1 for r in rows if r['winner'] is not None and r['side'][r['winner']] == 0)
won1 = sum(1 for r in rows if r['winner'] is not None and r['side'][r['winner']] == 1)
print(len(rows), 'games; first won', won0, 'second won', won1, 'none', len(rows) - won0 - won1)
recs = []; musters = []
for r in rows:
    ev = r['plans']
    for i, e in enumerate(ev):
        turn, n, phase, t, need, field, sea, tfield, tcities, strength, mycities = e[:11]
        nxt = [x for x in ev[i + 1:] if x[1] == n]
        endturn = nxt[0][0] if nxt else r['turn']
        endphase = nxt[0][2] if nxt else 'gameover'
        if phase in ('muster', 'deploy'):
            musters.append(dict(turn=turn, need=need, field=field, sea=sea, dur=endturn - turn, endphase=endphase, strength=strength))
        if phase != 'strike': continue
        took = sum(c[3] for c in r['captures'] if c[1] == n and c[2] == t and turn <= c[0] <= endturn)
        lost = sum(c[3] for c in r['captures'] if c[2] == n and turn <= c[0] <= endturn)
        lostTo = sum(c[3] for c in r['captures'] if c[2] == n and c[1] == t and turn <= c[0] <= endturn)
        gone = 0 <= r['gone'][t] <= endturn
        died = 0 <= r['gone'][n] <= endturn + 5
        recs.append(dict(g=r['g'], turn=turn, n=n, t=t, need=need, field=field, sea=sea, tfield=tfield, tcities=tcities, strength=strength, mycities=mycities, dur=endturn - turn, took=took, lost=lost, lostTo=lostTo, gone=gone, died=died, endphase=endphase, tside=r['side'][t], won=r['winner'] == n))
def summ(label, rs):
    if not rs: print(f'{label}: none'); return
    m = lambda k: st.mean(r[k] for r in rs)
    print(f"{label}: n {len(rs)}; turn {st.median(r['turn'] for r in rs):.0f}; own cities {m('mycities'):.1f} field {m('field'):.0f} need {m('need'):.0f} | target cities {m('tcities'):.1f} field {m('tfield'):.0f} | {m('dur'):.0f} turns; took {m('took'):.1f}, lost {m('lost'):.1f} ({m('lostTo'):.1f} to the target); wiped out {100*m('gone'):.0f}%; took nothing {100*sum(1 for r in rs if r['took']==0)/len(rs):.0f}%; invader died {100*m('died'):.0f}%; invader won the game {100*m('won'):.0f}%")
summ('all strikes', recs)
summ('by land', [r for r in recs if not r['sea']]); summ('by sea', [r for r in recs if r['sea']])
summ('against the second table', [r for r in recs if r['tside'] == 1]); summ('against the first table', [r for r in recs if r['tside'] == 0])
for lo, hi in [(0, 150), (150, 250), (250, 350), (350, 600)]:
    summ(f'turn {lo}-{hi} land', [r for r in recs if lo <= r['turn'] < hi and not r['sea']])
    summ(f'turn {lo}-{hi} sea', [r for r in recs if lo <= r['turn'] < hi and r['sea']])
print('musters', len(musters), '-> strike', sum(1 for m in musters if m['endphase'] == 'strike'), 'rest', sum(1 for m in musters if m['endphase'] == 'rest'), 'none', sum(1 for m in musters if m['endphase'] == 'none'), 'other', sum(1 for m in musters if m['endphase'] not in ('strike','rest','none')))
if musters:
    for label, ms in [('land', [m for m in musters if not m['sea']]), ('sea', [m for m in musters if m['sea']])]:
        if ms: print(f"  muster {label}: n {len(ms)} first turn median {st.median(m['turn'] for m in ms):.0f}; need {st.mean(m['need'] for m in ms):.0f} field {st.mean(m['field'] for m in ms):.0f}; lasted {st.mean(m['dur'] for m in ms):.0f}; launched {100*sum(1 for m in ms if m['endphase']=='strike')/len(ms):.0f}%")
eng = [(r, n) for r in rows for n in range(len(r['side'])) if r['side'][n] == 0]
first = [min([x['turn'] for x in recs if x['g'] == r['g'] and x['n'] == n] or [999]) for r, n in eng]
print('first-table nations that ever struck:', sum(1 for f in first if f < 999), 'of', len(first), '; median first strike turn', st.median([f for f in first if f < 999] or [0]))
if '-v' in sys.argv:
    for r in recs: print(r)
