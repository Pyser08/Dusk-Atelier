// 성인 항목 UI 작업 허용 여부는 대상 문서의 존재만 확인한다.
export async function adultAllowed(_env, doc) {
  return Boolean(doc?.id);
}
