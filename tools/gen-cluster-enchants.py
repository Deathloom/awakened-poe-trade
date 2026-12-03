#!/usr/bin/env python3
# Deathloom fork (W6 rest, cluster jewel type picker): which "Added Small Passive
# Skills grant: …" enchants each cluster jewel size can roll, as the stat refs the
# price check filters use. Input is RePoE's cluster_jewels.json (game data (c)
# Grinding Gear Games, via https://github.com/repoe-fork) and our stats.ndjson.
# Enchants the trade site doesn't list (no stat ref) are left out.
#
#   python3 tools/gen-cluster-enchants.py <cluster_jewels.json> renderer/public/data/en/stats.ndjson \
#     renderer/src/web/price-check/odd-items/cluster-enchants.json
import json
import sys

src, stats_path, out_path = sys.argv[1:4]
PREFIX = 'Added Small Passive Skills grant: '

refs = set()
with open(stats_path, encoding='utf-8') as f:
    for line in f:
        ref = json.loads(line).get('ref', '')
        if ref.startswith(PREFIX):
            refs.add(ref)

out = {}
for jewel in json.load(open(src, encoding='utf-8')).values():
    rows = []
    for skill in jewel['passive_skills']:
        ref = '\n'.join(PREFIX + t for t in skill['stat_text'])
        if ref in refs:
            rows.append({'name': skill['name'], 'ref': ref})
    rows.sort(key=lambda r: r['name'])
    out[jewel['size']] = rows

with open(out_path, 'w', encoding='utf-8') as f:
    json.dump(out, f, indent=1, ensure_ascii=False)
    f.write('\n')
print({k: len(v) for k, v in out.items()})
