import HomeScreen from "@/apps/web-user/features/home/components/HomeScreen";
import { magazineDesigns, visibleDesigns } from "@/apps/web-user/features/design/utils/design.util";
import { fetchConsumerApi } from "@/apps/web-user/common/utils/server-api.util";
import type { HomeBannerListResponse } from "@/apps/web-user/features/home-banner/types/home-banner.type";
import type { SearchTrends } from "@/apps/web-user/features/search-trend/types/search-trend.type";
import { JsonLd } from "@/apps/web-user/common/components/seo/JsonLd";
import { buildWebSiteJsonLd } from "@/apps/web-user/common/utils/json-ld.util";

/** 배너를 바꾸면 1분 안에 첫 화면에도 반영된다(화면은 받은 뒤 한 번 더 새로 받음) */
export const revalidate = 60;

/**
 * 손님 홈. 배너 목록을 서버에서 미리 받아 첫 HTML에 배너 그림을 넣는다(첫 화면 LCP).
 * 요즘 뜨는 검색어도 같이 받아 검색창 아래 띠가 첫 HTML에 들어간다(늦게 끼어들며 아이콘이 밀리지 않게, 12-13).
 * 받지 못하면(3초 넘김·서버 오류) 예전처럼 화면이 받는다.
 */
export default async function HomePage() {
  const [banners, trends] = await Promise.all([
    fetchConsumerApi<HomeBannerListResponse>("/home-banners", { revalidate }),
    fetchConsumerApi<SearchTrends>("/search-trends", { revalidate }),
  ]);
  // 홈 매거진 카드(기획 I-112)와 "어떤 날" 시즌 칸은 서버에서 시즌을 정해 넘긴다(60초마다 다시 만든다)
  const magazineIds = magazineDesigns().map((d) => d.id);
  // "어떤 날"의 시즌 칸은 이름이 "크리스마스"라 크리스마스 디자인이 보일 때만(신년·발렌타인 디자인은 따로 셈하지 않는다)
  const showSeason = visibleDesigns().some((d) => d.seasonal === "CHRISTMAS");
  return (
    <>
      {/* 검색 결과에 보이는 사이트 이름(픽케이크) */}
      <JsonLd data={buildWebSiteJsonLd()} />
      {/* 홈은 제목 줄이 없어(동네·알림만) 화면 읽기·검색 로봇에게만 이름을 준다 */}
      <h1 className="sr-only">픽케이크 - 주문제작 케이크 예약</h1>
      <HomeScreen
        initialBanners={banners?.data}
        initialTrends={trends}
        magazineIds={magazineIds}
        showSeason={showSeason}
      />
    </>
  );
}
