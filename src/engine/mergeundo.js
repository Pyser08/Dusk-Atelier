// 합치기 되돌리기(12-12): 합칠 때 인물·위키 문서 말고도 관계·감정·관계 종류·장면 참가자·성인 기록의 이름이 남길 쪽으로 바뀐다.
// 예전 되돌리기는 인물·문서만 복원해 이 기록들이 합친 채로 남았다 → 합치기 앞뒤를 비교해 바뀐 자리만 적어 두고 되돌린다.
// 합친 뒤에 다른 인물에게 새로 쌓인 기록은 건드리지 않는다.
const SKIP = new Set(["people", "wiki", "v", "revision", "updatedAt"]);
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const J = (v) => JSON.stringify(v) ?? "undefined";
const copy = (v) => v === undefined ? undefined : JSON.parse(JSON.stringify(v));

// 합치기 전(before)과 뒤(after) 폴더를 비교한다. 반환: [{p: 경로, had, b}] 또는 배열이면 [{p, arr: 1, b, a}]
export function linkChanges(before, after) {
  const out = [];
  const walk = (b, a, path) => {
    for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
      if (!path.length && SKIP.has(k)) continue;
      const x = b[k], y = a[k], p = [...path, k];
      if (J(x) === J(y)) continue;
      if (Array.isArray(x) && Array.isArray(y)) {
        // 길이가 같으면 바뀐 줄만(장면 목록이 길어도 작게), 다르면 앞뒤 통째로
        if (x.length === y.length) out.push({ p, rows: x.map((v, i) => [y[i], v]).filter(([n, o]) => J(n) !== J(o)).map(([n, o]) => [J(n), copy(o)]) });
        else out.push({ p, arr: 1, b: copy(x), a: y.map(J) });
      } else if (isObj(x) && isObj(y) && p.length < 3) walk(x, y, p);
      else out.push({ p, had: x !== undefined, b: copy(x) });
    }
  };
  walk(before ?? {}, after ?? {}, []);
  return out;
}

export function undoLinks(folder, changes = []) {
  for (const c of changes ?? []) {
    const last = c.p.at(-1); let at = folder;
    for (const k of c.p.slice(0, -1)) at = isObj(at[k]) ? at[k] : (at[k] = {});
    if (c.rows) { const left = [...c.rows]; if (Array.isArray(at[last])) at[last] = at[last].map((v) => { const i = left.findIndex(([n]) => n === J(v)); return i < 0 ? v : copy(left.splice(i, 1)[0][1]); }); }
    else if (c.arr) { const known = new Set(c.a), fresh = (Array.isArray(at[last]) ? at[last] : []).filter((v) => !known.has(J(v))); at[last] = [...copy(c.b), ...fresh]; }   // 합친 뒤 새로 생긴 줄은 남긴다
    else if (c.had) at[last] = copy(c.b);
    else delete at[last];
  }
  return folder;
}
