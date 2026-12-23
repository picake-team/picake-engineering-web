/**
 * 카카오(좌표→행정구역·장소 검색)가 긴 이름으로 주는 시·도를 앱의 짧은 이름(동네 표의 시·도 이름)으로.
 * 옛 이름(강원도·전라북도)도 받는다.
 */
export const SIDO_SHORT: Record<string, string> = {
  서울특별시: "서울",
  부산광역시: "부산",
  대구광역시: "대구",
  인천광역시: "인천",
  광주광역시: "광주",
  대전광역시: "대전",
  울산광역시: "울산",
  세종특별자치시: "세종",
  경기도: "경기",
  강원특별자치도: "강원",
  강원도: "강원",
  충청북도: "충북",
  충청남도: "충남",
  전북특별자치도: "전북",
  전라북도: "전북",
  전라남도: "전남",
  경상북도: "경북",
  경상남도: "경남",
  제주특별자치도: "제주",
};

export const shortSido = (name: string): string => SIDO_SHORT[name] ?? name;

/** 2026-07-01 광주와 전남이 합쳐진 이름. 카카오·우편번호 검색이 두 곳 주소를 모두 이 이름으로 준다(2026-12-23 확인) */
const MERGED_SIDO = "전남광주통합특별시";
const GWANGJU_DISTRICTS = new Set(["광산구", "남구", "동구", "북구", "서구"]);

/**
 * 주소("시·도 시·군·구 …")의 짧은 시·도 이름. 합쳐진 이름은 뒤가 광주의 다섯 구면 광주, 시·군이면 전남
 * (동네 표가 둘을 나눠 두어서 — 서버 region-filter.util과 같은 규칙)
 */
export function sidoOfAddress(address: string): string {
  const [first = "", second = ""] = address.trim().split(/\s+/);
  if (first === MERGED_SIDO) return GWANGJU_DISTRICTS.has(second) ? "광주" : "전남";
  return shortSido(first);
}

/** 맨 앞 시·도를 짧은 이름으로: "전남광주통합특별시 순천시 장천동" → "전남 순천시 장천동" */
export function withShortSido(address: string): string {
  return address.trim().replace(/^\S+/, sidoOfAddress(address));
}

/** 합쳐진 이름만 짧게 바꾼다. 다른 주소는 그대로 */
export function splitMergedSido(address: string): string {
  return address.trim().startsWith(MERGED_SIDO) ? withShortSido(address) : address;
}
