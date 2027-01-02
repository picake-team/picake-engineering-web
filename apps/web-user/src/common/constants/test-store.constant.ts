/**
 * 확인용 가게(실제 가게 아님, hq today/goals.json testStores). 손님 목록에는 두되 검색 로봇용 주소 목록(sitemap)과
 * 홈 "새로 들어온 가게"에서는 뺀다(11-15 운영자, 2027-01-02). 서버 `store.constants.ts`의 TEST_STORE_IDS와 같은 번호.
 * 확인용 가게를 닫으면 둘 다 지운다
 */
export const TEST_STORE_IDS: ReadonlySet<string> = new Set(["cmsq2bbes000149x84qc07vom"]);
