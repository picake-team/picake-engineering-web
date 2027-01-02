import { sidoOfAddress, withShortSido } from "@/apps/web-user/common/constants/sido.constant";
import type { QuoteAreaOption } from "@/apps/web-user/features/quote/types/quote.type";
import {
  areasFromPlaces,
  isSidoName,
} from "@/apps/web-user/features/quote/utils/area-from-place.util";

/**
 * 카카오 로컬 검색(서버 전용). 화면은 `/api/kakao-local`로, AI 연결(`/mcp`)은 바로 부른다.
 */
const KAKAO_REST_API_KEY = process.env.NEXT_PUBLIC_KAKAO_REST_API_KEY || "";
const KAKAO_LOCAL = "https://dapi.kakao.com/v2/local";
const KAKAO_TIMEOUT_MS = 5000;

export async function kakaoLocal(path: string, params: Record<string, string>) {
  const url = `${KAKAO_LOCAL}${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, {
    headers: { Authorization: `KakaoAK ${KAKAO_REST_API_KEY}` },
    cache: "no-store",
    // 카카오가 멈추면 함수가 끝날 때까지 붙잡히지 않게 5초에 끊고 "검색하지 못했어요."로 답한다(12-23 검토)
    signal: AbortSignal.timeout(KAKAO_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`kakao ${path} ${res.status}`);
  return res.json();
}

type KakaoAddressDoc = {
  address_name: string;
  address_type: string;
  x: string;
  y: string;
  address?: {
    region_1depth_name: string;
    region_2depth_name: string;
    region_3depth_name: string;
    region_3depth_h_name: string;
  } | null;
};

export type KakaoPlaceDoc = {
  id: string;
  place_name: string;
  road_address_name: string;
  address_name: string;
  x: string;
  y: string;
  phone: string;
  place_url: string;
  category_group_code?: string;
};

/** 동네 이름으로 찾기. 동 이름으로 없으면 그 이름의 역·장소가 있는 동("성수", "홍대", "강남역") */
export async function searchKakaoAreas(query: string): Promise<QuoteAreaOption[]> {
  const data = await kakaoLocal("/search/address.json", { query, size: "10" });
  const areas = (data.documents as KakaoAddressDoc[])
    .filter((d) => d.address_type === "REGION" && d.address)
    .map((d) => {
      const a = d.address!;
      return {
        name: a.region_3depth_name || a.region_3depth_h_name || a.region_2depth_name,
        fullName: withShortSido(d.address_name),
        sido: sidoOfAddress(d.address_name),
        latitude: Number(d.y),
        longitude: Number(d.x),
      };
    })
    .filter((area) => area.name);
  if (areas.length > 0 || isSidoName(query)) return areas;
  // 동 이름이 아니다(성수·홍대·강남역·신도시) → 그 이름의 장소로 한 번 더
  const places = await kakaoLocal("/search/keyword.json", { query, size: "15" });
  return areasFromPlaces(query, places.documents as KakaoPlaceDoc[]);
}
