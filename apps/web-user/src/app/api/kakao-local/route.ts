import { NextRequest, NextResponse } from "next/server";
import { sidoOfAddress, withShortSido } from "@/apps/web-user/common/constants/sido.constant";
import {
  kakaoLocal,
  searchKakaoAreas,
  type KakaoPlaceDoc,
} from "@/apps/web-user/features/quote/apis/kakao-local.api";

/**
 * 견적 요청서(기획 I-46)의 동네·가게 찾기용 카카오 로컬 검색.
 * 키는 서버에만 두고, 화면은 필요한 값만 받는다. 기기 좌표는 동네로 바꾸는 데만 쓰고 저장하지 않는다.
 *
 * - type=area&query=연남동            → 동네 목록(이름·시도·중심 좌표). 동 이름으로 없으면 그 이름의 역·장소가 있는 동("성수", "홍대")
 * - type=coord&latitude=&longitude=  → 그 좌표의 동네(중심 좌표로 바꿔서 돌려줌)
 * - type=place&query=&latitude=&longitude= → 가게(카카오 장소) 목록, 좌표가 있으면 가까운 순
 * - type=count&latitude=&longitude=&radius= → 반경 안 "주문제작 케이크" 가게 수(대략)
 */
const PLACE_KEYWORD = "주문제작 케이크";

type KakaoRegionDoc = {
  region_type: string;
  address_name: string;
  region_1depth_name: string;
  region_2depth_name: string;
  region_3depth_name: string;
  x: number;
  y: number;
};

/** 검색어는 50자까지, 좌표는 한국 근처 숫자만 받는다(키를 다른 용도로 쓰지 못하게) */
const cleanQuery = (q: string | null) => (q || "").trim().slice(0, 50);
const isCoord = (lat: string | null, lng: string | null) => {
  const a = Number(lat);
  const b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) && a > 30 && a < 45 && b > 120 && b < 135;
};

export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const type = p.get("type");

  try {
    if (type === "area") {
      const query = cleanQuery(p.get("query"));
      if (!query) return NextResponse.json({ items: [] });
      return NextResponse.json({ items: await searchKakaoAreas(query) });
    }

    if (type === "coord") {
      const latitude = p.get("latitude");
      const longitude = p.get("longitude");
      if (!isCoord(latitude, longitude)) return NextResponse.json({ items: [] }, { status: 400 });
      const data = await kakaoLocal("/geo/coord2regioncode.json", { x: longitude!, y: latitude! });
      const doc = (data.documents as KakaoRegionDoc[]).find((d) => d.region_type === "B");
      const items = doc
        ? [
            {
              name: doc.region_3depth_name || doc.region_2depth_name,
              fullName: withShortSido(doc.address_name),
              sido: sidoOfAddress(doc.address_name),
              latitude: Number(doc.y),
              longitude: Number(doc.x),
            },
          ]
        : [];
      return NextResponse.json({ items });
    }

    if (type === "place") {
      const query = cleanQuery(p.get("query"));
      if (!query) return NextResponse.json({ items: [] });
      const latitude = p.get("latitude");
      const longitude = p.get("longitude");
      const params: Record<string, string> = { query, size: "15" };
      if (isCoord(latitude, longitude)) {
        params.x = longitude!;
        params.y = latitude!;
        params.sort = "distance";
      }
      const data = await kakaoLocal("/search/keyword.json", params);
      const items = (data.documents as KakaoPlaceDoc[]).map((d) => ({
        kakaoPlaceId: d.id,
        name: d.place_name,
        address: d.road_address_name || d.address_name,
        latitude: Number(d.y),
        longitude: Number(d.x),
        phone: d.phone,
        placeUrl: d.place_url,
      }));
      return NextResponse.json({ items });
    }

    if (type === "count") {
      const latitude = p.get("latitude");
      const longitude = p.get("longitude");
      const radius = Math.min(Math.max(Number(p.get("radius")) || 3000, 100), 20000);
      if (!isCoord(latitude, longitude)) return NextResponse.json({ count: null }, { status: 400 });
      const data = await kakaoLocal("/search/keyword.json", {
        query: PLACE_KEYWORD,
        x: longitude!,
        y: latitude!,
        radius: String(Math.round(radius)),
        size: "1",
      });
      return NextResponse.json({ count: data.meta?.total_count ?? null });
    }

    return NextResponse.json({ error: "type이 필요합니다." }, { status: 400 });
  } catch (error) {
    console.error("카카오 로컬 검색 오류:", error);
    return NextResponse.json(
      { items: [], count: null, error: "검색하지 못했어요." },
      { status: 502 },
    );
  }
}
