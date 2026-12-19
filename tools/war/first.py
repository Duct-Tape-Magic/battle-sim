"""What each strike of the first table took on its first turn. Use: python3 tools/war/first.py <name> [list]"""
import json, glob, sys, statistics as st
rows = []
for f in sorted(glob.glob(f'experiments/day-13/{sys.argv[1]}-*.json')): rows += json.load(open(f))
recs = []
for r in rows:
    ev = r['plans']
    for i, e in enumerate(ev):
        turn, n, phase, t, need, field, sea, tfield, tcities, strength, mycities = e[:11]
        if phase != 'strike' or r['side'][n] != 0: continue
        nxt = [x for x in ev[i + 1:] if x[1] == n]
        end = nxt[0][0] if nxt else r['turn']
        caps = [(c[0] - turn, c[3]) for c in r['captures'] if c[1] == n and c[2] == t and turn <= c[0] <= end]
        lost = [(c[0] - turn, c[3]) for c in r['captures'] if c[2] == n and turn <= c[0] <= end + 4]
        prev = [x for x in ev[:i] if x[1] == n]
        dep = turn - prev[-1][0] if prev and prev[-1][2] == 'deploy' else -1
        recs.append(dict(known=(e[11] if len(e) > 11 else -1), sea=sea, turn=turn, tc=tcities, field=field, tfield=tfield, t0=sum(k for d, k in caps if d == 0), t2=sum(k for d, k in caps if d <= 2), tall=sum(k for d, k in caps), l=sum(k for d, k in lost), dep=dep, g=r['g'], n=n, t=t, tside=r['side'][t], dur=end - turn))
def show(label, rs):
    if not rs: return
    m = lambda k: st.mean(r[k] for r in rs)
    deps = [r['dep'] for r in rs if r['dep'] >= 0]
    print(f"{label}: n {len(rs)} | their cities {m('tc'):.1f}, known {m('known'):.1f} | deployed {st.mean(deps) if deps else 0:.0f} turns | first turn {m('t0'):.2f} ({100 * sum(r['t0'] for r in rs) / max(1, sum(r['tc'] for r in rs)):.0f}%), three turns {m('t2'):.2f}, in all {m('tall'):.2f}; lost {m('l'):.2f}; nothing first turn {100 * sum(1 for r in rs if r['t0'] == 0) / len(rs):.0f}%")
show('land <150', [r for r in recs if not r['sea'] and r['turn'] < 150])
show('land 150-250', [r for r in recs if not r['sea'] and 150 <= r['turn'] < 250])
show('land 250+', [r for r in recs if not r['sea'] and r['turn'] >= 250])
show('sea', [r for r in recs if r['sea']])
show('land, on the second table', [r for r in recs if not r['sea'] and r['tside'] == 1])
show('land, on the first table', [r for r in recs if not r['sea'] and r['tside'] == 0])
show('land, 5+ cities, real deployment', [r for r in recs if not r['sea'] and r['tc'] >= 5 and r['dep'] > 0])
if len(sys.argv) > 2:
    z = [r for r in recs if not r['sea'] and r['tside'] == 1 and r['tc'] >= 5 and r['dep'] > 0]
    for r in z[:40]: print(' g', r['g'], 'turn', r['turn'], 'n', r['n'], '->', r['t'], 'cities', r['tc'], 'field', r['field'], 'theirs', r['tfield'], 'deployed', r['dep'], 'first', r['t0'], 'all', r['tall'], 'lost', r['l'])
