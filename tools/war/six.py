"""A run of long games in short: who won, the late game by side, the strikes with bombers. Use: python3 tools/war/six.py <name>"""
import json, glob, sys, statistics as st
rows = []
for f in sorted(glob.glob(f'experiments/day-13/{sys.argv[1]}-*.json')): rows += json.load(open(f))
won = lambda s: sum(1 for r in rows if r['winner'] is not None and r['side'][r['winner']] == s)
early = lambda s: sum(1 for r in rows if r['winner'] is not None and r['side'][r['winner']] == s and r['turn'] < 600)
print('games', len(rows), '| first won', won(0), f'({early(0)} before turn 600)', '| second won', won(1), f'({early(1)} before 600)', '| none', sum(1 for r in rows if r['winner'] is None), '| mean end %.0f' % st.mean(r['turn'] for r in rows))
strikes = [e for r in rows for e in r['plans'] if e[2] == 'strike' and r['side'][e[1]] == 0]
for lo, hi in [(0, 200), (200, 350), (350, 601)]:
    ss = [e for e in strikes if lo <= e[0] < hi]
    if ss: print(f' strikes of the first table in turns {lo}-{hi}: {len(ss)}; their cities %.1f, known %.1f' % (st.mean(e[8] for e in ss), st.mean(e[11] for e in ss if len(e) > 11) if any(len(e) > 11 for e in ss) else -1))
for t in ['400', '500', '550']:
    for sd in (0, 1):
        ms = [x for r in rows if t in r['marks'] for x in r['marks'][t] if x and x['side'] == sd]
        if not ms: continue
        f = lambda k: st.mean(x.get(k, 0) for x in ms); d = lambda k: st.mean(x['did'].get(k, 0) for x in ms)
        print(t, 'first ' if sd == 0 else 'second', 'n', len(ms), '| cities %.1f money %.0f tax %.0f | field %.0f flak %.1f walls %.1f air %.1f bombers %.1f carriers %.1f | 50 turns: air attacks %.1f won %.1f, aircraft lost %.2f, land attacks on cities %.1f, taken %.2f lost %.2f' % (f('cities'), f('money'), f('tax'), f('field'), f('flak'), f('walls'), f('air'), f('bombers'), f('carriers'), d('airHits'), d('airWins'), d('lostAir'), d('cityHits'), d('taken'), d('lost')))
at = [a for r in rows for a in r.get('airTurns', []) if r['side'][a[1]] == 0 and a[2] >= 0]
print('turns of a strike by the first table with bombers:', len(at))
if at: print(' bombers %.1f (out of attacks %.1f) | air attacks %.1f won %.1f | land attacks on cities %.1f won %.1f | cities taken %.2f | money %.0f tax %.0f' % tuple(st.mean(a[i] for a in at) for i in (3, 4, 5, 6, 7, 8, 9, 10, 11)))
