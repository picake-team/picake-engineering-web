import {
  SIDO_SHORT,
  sidoOfAddress,
  withShortSido,
} from "@/apps/web-user/common/constants/sido.constant";
import type { QuoteAreaOption } from "@/apps/web-user/features/quote/types/quote.type";

/** 카카오 장소 찾기(keyword.json) 답에서 쓰는 칸 */
export interface KakaoPlaceForArea {
  place_name: string;
  /** 지번 주소 — "서울 성동구 성수동2가 300-1" */
  address_name: string;
  /** 지하철역 "SW8", 관광명소(망리단길·호수공원) "AT4" */
  category_group_code?: string;
  x: string;
  y: string;
}

/** 먼저 보이고, "성수역 2호선 근처"처럼 이름을 붙이는 곳. 그 밖(가게·아파트)은 동 이름만 보인다 */
const LANDMARKS = ["SW8", "AT4"];
const MAX_AREAS = 5;

const squeeze = (value: string) => value.replace(/\s+/g, "").toLowerCase();

/** 시·도 이름만 적은 것인지("서울", "제주도") — 장소로 찾으면 경복궁·해수욕장 같은 엉뚱한 동네가 나온다 */
export function isSidoName(query: string): boolean {
  const q = squeeze(query).replace(/(특별자치시|특별자치도|통합특별시|특별시|광역시|시|도)$/, "");
  if (q === "전남광주") return true;
  return Object.entries(SIDO_SHORT).some(([long, short]) => short === q || long === squeeze(query));
}

/** 지번 주소에서 동까지만: "서울 마포구 서교동 348-40" → "서울 마포구 서교동", "… 용산동2가 산 1-3" → "… 용산동2가" */
export function regionOfAddress(address: string): string | null {
  const tokens = address.trim().split(/\s+/);
  while (tokens.length > 0 && /^(산$|산?\d)/.test(tokens[tokens.length - 1])) tokens.pop();
  // 시·도와 시·군·구만 있고 동이 없거나 도로 이름("광안해변로")이면 쓰지 않는다. "로"로 끝나는 법정동은 세종로뿐이다
  const last = tokens[tokens.length - 1] ?? "";
  const isDong = /(동|가|읍|면|리)\d*$/.test(last) || last === "세종로";
  return tokens.length >= 2 && isDong ? tokens.join(" ") : null;
}

/** 목록에 보이는 이름: 리는 앞의 읍·면과 같이("조천읍 함덕리") */
function areaName(region: string): string {
  const tokens = region.split(" ");
  const last = tokens[tokens.length - 1];
  const before = tokens[tokens.length - 2] ?? "";
  return /리$/.test(last) && /[읍면]$/.test(before) ? `${before} ${last}` : last;
}

/**
 * 동 이름으로 못 찾은 말("성수", "홍대", "강남역", "배곧신도시")을 그 이름의 역·장소가 있는 동으로 바꾼다.
 * 카카오 주소 찾기는 동 이름을 거의 다 적어야 나와서, 손님이 같은 창에서 열다섯 번 넘게 고쳐 적다 떠났다(12-21 상용 기록).
 * - 이름에 찾은 말이 든 곳만(도로 이름이 같은 다른 도시가 섞이지 않게), 지하철역 → 명소 → 나머지, 같은 동은 하나만
 * - 위치는 그 장소의 위치 — 동 한가운데보다 손님이 말한 곳에 가깝다
 */
export function areasFromPlaces(query: string, places: KakaoPlaceForArea[]): QuoteAreaOption[] {
  const q = squeeze(query);
  if (!q) return [];
  const named = places.filter((p) => squeeze(p.place_name).includes(q));
  const rank = (p: KakaoPlaceForArea) => {
    const i = LANDMARKS.indexOf(p.category_group_code ?? "");
    return i < 0 ? LANDMARKS.length : i;
  };
  const ordered = [...named].sort((a, b) => rank(a) - rank(b));
  const areas = new Map<string, QuoteAreaOption>();
  for (const place of ordered) {
    const region = regionOfAddress(place.address_name);
    if (!region || areas.has(region)) continue;
    areas.set(region, {
      name: areaName(region),
      fullName: withShortSido(region),
      sido: sidoOfAddress(region),
      latitude: Number(place.y),
      longitude: Number(place.x),
      ...(rank(place) < LANDMARKS.length ? { near: place.place_name } : {}),
    });
    if (areas.size >= MAX_AREAS) break;
  }
  return [...areas.values()];
}
