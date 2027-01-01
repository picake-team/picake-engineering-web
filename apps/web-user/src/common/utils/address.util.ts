import { sidoOfAddress, splitMergedSido } from "@/apps/web-user/common/constants/sido.constant";

const upTo = (parts: string[], index: number) => parts.slice(0, index + 1).join(" ");

/** 맨 앞 시·도 다음부터 찾는다 — "대구"도 "구"로 끝나 대구 주소가 모두 "대구"에서 끊겼다(12-23) */
const indexAfterSido = (parts: string[], pattern: RegExp) =>
  parts.findIndex((part, i) => i > 0 && pattern.test(part));

/**
 * 주소를 구/군/읍/면/리 단위까지만 표시합니다.
 * @example "서울특별시 서초구 반포동 123" → "서울특별시 서초구"
 * @example "경기도 가평군 청평면 XX리" → "경기도 가평군"
 */
export function shortenAddress(address: string): string {
  const parts = splitMergedSido(address).split(" ");
  for (const pattern of [/[구군읍면리]$/, /시$/]) {
    const i = indexAfterSido(parts, pattern);
    if (i > 0) return upTo(parts, i);
  }
  return parts[0].endsWith("시") ? parts[0] : address;
}

/**
 * 주소를 시/구/동 단위까지 축약합니다.
 * 광역시/특별시는 짧은 형태로 변환합니다.
 * @example "서울특별시 강남구 역삼동 456-789" → "서울시 강남구 역삼동"
 * @example "경기도 수원시 영통구 매탄동 123" → "경기도 수원시 영통구 매탄동"
 * @example "서울특별시 서초구 잠원동 123-456" → "서울시 서초구 잠원동"
 * @example "서울특별시 강남구" → "서울시 강남구"
 */
export function formatAddressToDistrict(address: string): string {
  const parts = splitMergedSido(address).split(" ");

  // 광역시/특별시 축약
  const shortened = parts.map((part) => {
    if (part.endsWith("특별시")) return part.replace("특별시", "시");
    if (part.endsWith("광역시")) return part.replace("광역시", "시");
    if (part.endsWith("특별자치시")) return part.replace("특별자치시", "시");
    if (part.endsWith("특별자치도")) return part.replace("특별자치도", "도");
    return part;
  });

  // 동/읍/면/리까지, 없으면 구/군까지, 그것도 없으면 시까지
  for (const pattern of [/[동읍면리]$/, /[구군]$/, /시$/]) {
    const i = indexAfterSido(shortened, pattern);
    if (i > 0) return upTo(shortened, i);
  }
  return shortened[0].endsWith("시") ? shortened[0] : shortened.join(" ");
}

/**
 * 전체 주소에서 시/군/구를 추출 후 접미사를 제거합니다.
 * 구 > 군 > 시 순서로 우선 추출합니다.
 * @example "서울특별시 서초구 XX동" → "서초"
 * @example "경기도 가평군 XX읍" → "가평"
 * @example "경기도 수원시 XX동" → "수원"
 * @example "세종특별자치시 XX동" → "세종"
 * @example "서울 중구 XX동" → "중구"(한 글자만 남으면 그대로)
 */
export function formatAddress(address: string): string {
  const tokens = splitMergedSido(address).split(" ");
  // 시·군·구는 맨 앞 시·도 다음부터 찾는다 — "대구 수성구"가 "대"로 보였다(12-23)
  const rest = tokens.slice(1);

  // 한 글자만 남는 중구·동구·서구·남구·북구는 "구"를 붙여 둔다("중 · 가게 이름"으로 보이지 않게)
  const gu = rest.find((t) => t.endsWith("구"));
  if (gu) return gu.length > 2 ? gu.slice(0, -1) : gu;

  const gun = rest.find((t) => t.endsWith("군"));
  if (gun) return gun.slice(0, -1);

  const si = rest.find((t) => t.endsWith("시")) ?? tokens.find((t) => t.endsWith("시"));
  if (si) {
    if (si.endsWith("특별자치시")) return si.replace("특별자치시", "");
    if (si.endsWith("광역시")) return si.replace("광역시", "");
    if (si.endsWith("특별시")) return si.replace("특별시", "");
    return si.slice(0, -1);
  }

  return address;
}

/** 시·군·구 이름만으로 어디인지 알아보는 도(특별시·광역시는 시 이름을 앞에 붙인다) */
const PROVINCES = new Set(["경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"]);

/**
 * 사람들이 부르는 동네 이름: 도 안의 시는 도를 빼고("수원 장안구"), 특별시·광역시는 짧게("서울 강남구").
 * 가게 카드와 검색에 나오는 제목에 쓴다("수원 장안구 떡케이크").
 * @example "경기 수원시 장안구 정자로 1" → "수원 장안구"
 * @example "경기도 가평군 청평면 1" → "가평", "부산 기장군 …" → "부산 기장", "세종특별자치시 …" → "세종"
 */
export function formatStoreArea(address: string): string {
  const [first = "", ...rest] = address.trim().split(/\s+/);
  const sido = sidoOfAddress(address).replace(/시$/, "");
  const city = rest.find((t) => /^.{2,}시$/.test(t))?.slice(0, -1);
  const gun = rest.find((t) => /^.{2,}군$/.test(t))?.slice(0, -1);
  const gu = rest.find((t) => /^.+구$/.test(t));
  const head = city ?? (PROVINCES.has(sido) ? undefined : sido);
  return [head, gun ?? gu].filter(Boolean).join(" ") || sido || first;
}
