# 캐시 기록 비교 (12-16): 허브 /api/admin/cache 스냅샷 두 개의 차이(새로 들어온 몫)를 같은 조건끼리 본다.
# 버전별 전체 캐시율은 사용자 구성(연결·모델·많이 쓰는 한 명)에 휘둘려 판단에 못 쓴다 → (버전, 연결, 모델)로 나눠 비교한다.
# 사용: python3 -I tools/cache-compare.py 이전.json 지금.json [이전breaks.json 지금breaks.json]
import json, sys, collections

def rows(p):
    j = json.load(open(p))
    return {(r['mv'], r['route'], r['model']): r for r in j.get('rows', [])}

def main():
    a, b = rows(sys.argv[1]), rows(sys.argv[2])
    out = []
    for k, r in b.items():
        o = a.get(k, {'t': 0, 'i': 0, 'c': 0})
        t, i, c = r['t'] - o['t'], r['i'] - o['i'], r['c'] - o['c']
        if t > 0 and i > 0: out.append((k, t, i, c, r['users']))
    out.sort(key=lambda x: -x[2])
    print(f"{'버전':16} {'연결':10} {'모델':10} {'새 요청':>6} {'입력(M)':>7} {'캐시율':>6} 사용자")
    for (mv, route, model), t, i, c, u in out[:40]:
        print(f"{mv:16} {route:10} {model:10} {t:6} {i/1e6:7.2f} {100*c/i:5.1f}% {u}")
    ti, tc = sum(x[2] for x in out), sum(x[3] for x in out)
    if ti: print(f"합계 새 입력 {ti/1e6:.2f}M · 캐시율 {100*tc/ti:.1f}%")
    if len(sys.argv) > 4:
        def br(p):
            j = json.load(open(p)); return j if isinstance(j, list) else j.get('breaks', [])
        seen = max((x['no'] for x in br(sys.argv[3])), default=0)
        new = [x for x in br(sys.argv[4]) if x['no'] > seen]
        C = collections.Counter(((x.get('mv') or '?'), (x.get('diag') or {}).get('cause', '?').split('.')[0]) for x in new)
        print(f"\n새 깨짐 기록 {len(new)}건 (번호 {seen} 뒤)")
        for (mv, cause), n in C.most_common(20): print(f"  {n:3} {mv:16} {cause}")

if __name__ == '__main__':
    main()
