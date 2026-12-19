"""The games the first table lost or did not win, one line a first-table nation. Use: python3 tools/war/losses.py <name> [all]"""
import json, glob, sys, collections, statistics as st
rows = []
for f in sorted(glob.glob(f'experiments/day-13/{sys.argv[1]}-*.json')): rows += json.load(open(f))
def strikes(r, n): return [e[0] for e in r['plans'] if e[1] == n and e[2] == 'strike']
def deploys(r, n): return [e[0] for e in r['plans'] if e[1] == n and e[2] in ('deploy', 'muster')]
kinds = collections.Counter(); deaths = []; never = 0; total = 0
for r in rows:
    w = r['winner']
    if w is not None and r['side'][w] == 0: continue
    for n in range(len(r['side'])):
        if r['side'][n] != 0: continue
        total += 1
        s = strikes(r, n); d = deploys(r, n); gone = r['gone'][n]
        lost = collections.Counter()
        for c in r['captures']:
            if c[2] == n: lost[c[1]] += c[3]
        took = sum(c[3] for c in r['captures'] if c[1] == n)
        m100 = (r['marks'].get('100') or [None] * 9)[n]
        if gone >= 0: deaths.append(gone)
        if not s: never += 1
        kind = ('died before striking' if gone >= 0 and (not s or gone < s[0]) else 'died after striking' if gone >= 0 else 'alive, never struck' if not s else 'alive, struck')
        kinds[kind] += 1
        if len(sys.argv) > 2:
            print(f"g{r['g']} end {r['turn']} winner {w} | n{n} deploy@{d[:3]} strike@{s[:4]} gone@{gone} took {took} lost {dict(lost)} cities@100 {m100['cities'] if m100 else '-'} field@100 {m100['field'] if m100 else '-'}")
print('first-table nations in games it did not win:', total, dict(kinds))
if deaths: print('  died at turn: median', st.median(deaths), 'before 100:', sum(1 for d in deaths if d < 100), '100-150:', sum(1 for d in deaths if 100 <= d < 150), '150-250:', sum(1 for d in deaths if 150 <= d < 250), 'later:', sum(1 for d in deaths if d >= 250))
