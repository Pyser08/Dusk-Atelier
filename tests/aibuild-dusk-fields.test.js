// AI 제작(Dusk 방식): 앱이 항목에 단 다른 필드(da_aa·da_wiki·da_easy 등)가 있어도, AI가 형식을 조금 틀려도 수정안이 통째로 빠지지 않아야 한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDesignToResponse } from '../src/dev/aibuild/duskdesign.js';
import { parseResponse, applyPacket } from '../src/dev/aibuild/core.js';
import { ruleOf, bodyOf } from '../src/engine/lorerules.js';

const E = (name, x) => ({ key: name, comment: name, secondkey: '', content: name + ' 본문', mode: 'normal', insertorder: 100, alwaysActive: false, selective: false, useRegex: false, extentions: x });
const base = () => [E('유나', { da_rid: 'y', da_rule: { v: 1, on: true, mode: 'all', cond: [{ t: 'keys' }], prob: 100, once: 'none', cool: 3 }, da_wiki: '유나', da_aa: true }), E('카페', { da_easy: { orig: 'x' } })];
const body = (e) => (ruleOf(e) ? bodyOf(e.content) : e.content);
function run(resp, { lore = base(), dusk = true } = {}) {
  const draft = { globalLore: structuredClone(lore), customscript: [], triggerscript: [] };
  let raw = resp, info = { errors: [], warnings: [], fixes: [] };
  if (dusk) { info = applyDesignToResponse(structuredClone(resp), draft.globalLore); if (info.errors.length) return { errors: info.errors }; raw = info.response; }
  const ex = {}, packet = parseResponse(JSON.stringify(raw), raw.task, draft, dusk, ex);
  return { lore: applyPacket(draft, packet).globalLore, notes: [...info.warnings, ...info.fixes, ...(ex.fixes ?? [])] };
}
const lb = (data) => ({ schemaVersion: 1, task: 'lorebook', data });

test('앱이 단 필드(da_wiki·da_aa)가 있는 항목을 설계로 고쳐도 적용되고 필드는 그대로', () => {
  const r = run(lb({ design: { entries: [{ ref: 'l0', content: '왕녀다' }] } }));
  assert.equal(r.errors, undefined);
  assert.match(body(r.lore[0]), /왕녀다/); assert.equal(r.lore[0].extentions.da_wiki, '유나'); assert.equal(r.lore[0].extentions.da_aa, true);
});

test('직접 쓴 upsert의 모르는 Dusk 필드는 그것만 빼고, 기존 값은 유지', () => {
  const r = run(lb({ upsert: [{ ref: 'l1', entry: { content: '새 카페', extentions: { da_easy: { orig: 'y' }, da_zzz: 1 } } }], remove: [] }));
  assert.match(body(r.lore[1]), /새 카페/); assert.deepEqual(r.lore[1].extentions.da_easy, { orig: 'x' }); assert.equal(r.lore[1].extentions.da_zzz, undefined);
  assert.ok(r.notes.some((n) => /da_easy/.test(n)) && r.notes.some((n) => /da_zzz/.test(n)));
});

test('흔한 실수: kind entry·필드 별칭·design 안 감쌈·모르는 필드', () => {
  const r = run(lb({ entries: [{ ref: null, kind: 'entry', comment: '항구', key: ['항구', '부두'], content: '달빛 항구', emoji: '⚓' }] }));
  const e = r.lore.find((x) => x.comment === '항구');
  assert.equal(e.key, '항구,부두'); assert.match(body(e), /달빛 항구/); assert.ok(r.notes.some((n) => /emoji/.test(n)));
});

test('일반 방식: Dusk 필드만 빼고 수정안은 살림', () => {
  const r = run(lb({ upsert: [{ ref: null, entry: { comment: '숲', key: '숲', content: '깊은 숲', extentions: { da_kind: 'place' } } }], remove: [] }), { dusk: false });
  assert.equal(r.lore.at(-1).extentions, undefined); assert.equal(r.lore.at(-1).content, '깊은 숲');
});
