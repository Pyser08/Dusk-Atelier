# 12-15 토글을 켠 시나리오(사용자가 끈 것 제외)만 깨진 턴 세기: AF=1 LP=1 node tools/sim/cache-pipeline.mjs > out.txt; python3 tools/sim/count-on.py out.txt
import re,sys
src=open('tools/sim/cache-pipeline.mjs').read()
def defn(k):
  m=re.search(r'(?<![\w])'+re.escape(k)+r': \{',src)
  if not m: return ''
  i=m.end()-1;dep=0
  for j in range(i,len(src)):
    if src[j]=='{':dep+=1
    elif src[j]=='}':
      dep-=1
      if dep==0: return src[i:j+1]
  return ''
OFF=r'trimOff: true|fitOff: true|append: false|outlenOff|injectOff|liftPost: false|fixedFront: false'
rows={}
for l in open(sys.argv[1]):
  m=re.match(r'^([✔✖])\s+(\S+)\s+(.*)$',l.rstrip())
  if m: rows[m.group(2)]=(sum(1 for x in re.findall(r'\[?\d+\]?',m.group(3)) if x.startswith('[')),m.group(3)[:150])
on={k:v for k,v in rows.items() if not re.search(OFF,defn(k))}
cats={'h':0,'cut':0,'other':0}; lst={'h':[],'cut':[],'other':[]}
for k,(v,t) in on.items():
  if not v: continue
  d=defn(k); c='h' if 'hoist: true' in d else 'cut' if re.search(r'limit:|riskuCut|risuMaxTok|lag:',d) else 'other'
  cats[c]+=v; lst[c].append((k,v))
print('토글 켠 시나리오',len(on),'깨진 턴',sum(v for v,_ in on.values()), cats)
for c in lst: print(c, sorted(lst[c],key=lambda x:-x[1]))
