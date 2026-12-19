"""Tally the games tools/war/run.sh wrote. Use: python3 tools/war/tally.py <name> [<name> ...]"""
import json, glob, sys, statistics as st

def load(name):
    rows = []
    for f in sorted(glob.glob(f'experiments/day-13/{name}-*.json')):
        try: rows += json.load(open(f))
        except Exception as e: print('bad file', f, e)
    return rows

def points(r, s):
    # 2 for a win before turn 600 ends, 1 for the most citizens when it ends; shared by a side's seats.
    if r['winner'] is not None:
        return 1.0 if r['side'][r['winner']] == s else 0.0
    best, who = -1, -1
    for n, e in enumerate(r['end']):
        if e and e['citizens'] > best: best, who = e['citizens'], n
    mine = r['side'][who] == s
    return 0.75 if mine else 0.25  # (1 point of 2 to the leader's side, counted against 2 for a win: see duel.ts for the true score)

def tally(name):
    rows = load(name)
    if not rows: print(name, 'no games'); return
    n = len(rows)
    won = [sum(1 for r in rows if r['winner'] is not None and r['side'][r['winner']] == s) for s in (0, 1)]
    none = sum(1 for r in rows if r['winner'] is None)
    lead = [0, 0]
    for r in rows:
        if r['winner'] is None:
            es = [(e['citizens'], r['side'][i]) for i, e in enumerate(r['end']) if e]
            lead[max(es)[1]] += 1
    print(f"== {name}: {n} games, mean end {st.mean(r['turn'] for r in rows):.0f}; first won {won[0]}, second won {won[1]}, no winner {none} (first ahead in {lead[0]}, second in {lead[1]})")
    caps = [c for r in rows for c in r['captures']]
    for s in (0, 1):
        mine = [c for r in rows for c in r['captures'] if r['side'][c[1]] == s]
        print(f"   side {s}: cities taken a game {sum(c[3] for c in mine)/n:.1f} (after turn 300: {sum(c[3] for c in mine if c[0]>=300)/n:.1f}; over sea {sum(c[4] for c in mine)/n:.2f})")
    marks = sorted({int(m) for r in rows for m in r['marks']})
    for mark in marks:
        if mark % 100: continue
        for s in (0, 1):
            es = [e for r in rows if str(mark) in r['marks'] for e in r['marks'][str(mark)] if e and e['side'] == s]
            if not es: continue
            m = lambda k: st.mean(e[k] for e in es)
            d = lambda k: st.mean(e['did'][k] for e in es)
            war = [e for e in es if e['wars'] > 0]
            print(f"   t{mark} side {s}: n {len(es):3} cities {m('cities'):5.1f} citizens {m('citizens'):6.0f} money {st.median(e['money'] for e in es):5.0f} tax {m('tax'):3.0f} | field {m('field'):6.1f} empty {m('empty'):5.1f} inCity {100*sum(e['inCity'] for e in es)/max(1,sum(e['field'] for e in es)):3.0f}% | air {m('air'):4.1f} bombers {m('bombers'):4.1f} airEmpty {m('airEmpty'):4.1f} | ships w{m('warships'):4.1f} f{m('ferries'):4.1f} c{m('carriers'):4.1f} | flak {m('flak'):4.1f} walls {m('walls'):4.1f} | at war {100*len(war)/len(es):3.0f}% | last 50 turns: cityHits {d('cityHits'):5.1f} wins {d('cityWins'):5.1f} landHits {d('landHits'):5.1f} airHits {d('airHits'):5.1f} bombs {d('bombs'):4.1f} lostAir {d('lostAir'):4.1f} refuel {d('refuel'):6.0f} taken {d('taken'):4.1f}")

for name in sys.argv[1:]: tally(name)
