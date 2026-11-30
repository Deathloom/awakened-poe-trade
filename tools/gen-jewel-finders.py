#!/usr/bin/env python3
# Deathloom fork (W12): builds renderer/src/web/pob/jewel-finders-data.json for the
# Build progress jewel finders (PoE1), from a Path of Building checkout's newest
# tree (src/TreeData/3_*/tree.lua, tree data (c) Grinding Gear Games) and the app's
# own trade stats (renderer/public/data/en/stats.ndjson):
#   cluster:   cluster jewel notable -> its effect lines (Megalomaniac can roll any)
#   forbidden: class -> ascendancy -> notables a Forbidden Flame/Flesh pair can give
# Run when PoB ships a new tree:
#   python3 tools/gen-jewel-finders.py <PathOfBuilding checkout>
import json, os, re, sys

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, '..')
tree_dir = os.path.join(sys.argv[1], 'src', 'TreeData')
versions = [d for d in os.listdir(tree_dir) if re.fullmatch(r'3_\d+', d)]
version = max(versions, key=lambda v: int(v.split('_')[1]))
lua = open(os.path.join(tree_dir, version, 'tree.lua'), encoding='utf-8').read()

def lua_str(s):
    return s.replace('\\"', '"').replace('\\\\', '\\')

# class -> ascendancy display names (PoB keeps old ids, e.g. Raider = Warden)
classes = {}
cls_block = lua[lua.index('["classes"] = {'):]
cls_block = cls_block[:cls_block.index('\n\t},')]
for m in re.finditer(r'\["ascendancies"\] = \{(.*?)\n\t\t\t\},\n.*?\["name"\] = "(\w+)",', cls_block, re.S):
    ascs = re.findall(r'\["id"\] = "([^"]+)",\n\t+\["name"\] = "([^"]+)"', m.group(1))
    classes[m.group(2)] = dict(ascs)

nodes = {}
for m in re.finditer(r'\n\t\t\[(\d+)\] = \{\n(.*?)\n\t\t\},', lua, re.S):
    body = m.group(2)
    name = re.search(r'\n\t\t\t\["name"\] = "((?:[^"\\]|\\.)*)"', '\n' + body)
    if not name:
        continue
    asc = re.search(r'\["ascendancyName"\] = "([^"]+)"', body)
    stats = re.search(r'\["stats"\] = \{\n(.*?)\n\t\t\t\}', body, re.S)
    lines = [lua_str(s) for s in re.findall(r'"((?:[^"\\]|\\.)*)"', stats.group(1))] if stats else []
    nodes[int(m.group(1))] = {
        'name': lua_str(name.group(1)),
        'asc': asc.group(1) if asc else None,
        'notable': '["isNotable"] = true' in body,
        'grouped': '["group"] =' in body,
        'stats': [l for s in lines for l in s.split('\n') if l.strip()],
    }

def stat_lines():
    with open(os.path.join(root, 'renderer', 'public', 'data', 'en', 'stats.ndjson'), encoding='utf-8') as f:
        for line in f:
            d = json.loads(line)
            yield from ([d] if 'ref' in d else d.get('stats', []))

cluster_names = set()
forbidden_ids = {}
for s in stat_lines():
    m = re.fullmatch(r'1 Added Passive Skill is (.+)', s['ref'])
    if m and s['trade']['ids'].get('explicit'):
        cluster_names.add(m.group(1))
    m = re.fullmatch(r'Allocates (.+) if you have the matching modifier on Forbidden Flame', s['ref'])
    if m:
        forbidden_ids[int(s['trade']['ids']['explicit'][0].split('|')[1])] = m.group(1)

# cluster notables live outside the tree's groups
cluster = {}
for n in nodes.values():
    if n['name'] in cluster_names and n['notable'] and not n['grouped'] and not n['asc'] and n['stats']:
        cluster[n['name']] = n['stats']

forbidden = {}
skipped = []
for nid, name in sorted(forbidden_ids.items(), key=lambda x: x[1]):
    n = nodes.get(nid)
    cls = next((c for c, a in classes.items() if n and n['asc'] in a), None)
    if not cls:
        skipped.append(name)
        continue
    forbidden.setdefault(cls, {}).setdefault(classes[cls][n['asc']], []).append(name)

out = os.path.join(root, 'renderer', 'src', 'web', 'pob', 'jewel-finders-data.json')
with open(out, 'w', encoding='utf-8', newline='\n') as f:
    json.dump({'tree': version, 'cluster': dict(sorted(cluster.items())), 'forbidden': forbidden}, f, ensure_ascii=False, separators=(',', ':'))
    f.write('\n')
print(f'{version}: {len(cluster)} of {len(cluster_names)} cluster notables, {sum(len(v) for a in forbidden.values() for v in a.values())} Forbidden notables; not on this tree: {skipped}')
