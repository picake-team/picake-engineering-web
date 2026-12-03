import { QueryClient, isServer } from "@tanstack/react-query";
import { QUERY_STALE_TIME } from "@/apps/web-user/common/constants/query-cache.constants";

const makeQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // WebView 복귀 시 불필요한 refetch 방지 — 도메인별 override 가능
        staleTime: QUERY_STALE_TIME.DEFAULT,
        // 캐시에서 데이터를 유지하는 시간 (10분)
        gcTime: 10 * 60 * 1000,
        // 자동으로 데이터를 다시 가져오는 간격 (비활성)
        refetchInterval: false,
        // staleTime 이내 캐시가 fresh하면 마운트 시 refetch하지 않음
        refetchOnMount: true,
        // WebView foreground 복귀 시 전역 refetch 방지
        refetchOnWindowFocus: false,
        // 네트워크 재연결 시 자동 리페치
        refetchOnReconnect: true,
        // 에러 발생 시 재시도 횟수
        retry: 0,
        // 가장 가까운 상위 error boundary컴포넌트에서 캐치
        // throwOnError: true,
      },
      mutations: {
        // 뮤테이션 에러 발생 시 재시도 횟수
        retry: 0,
        // 가장 가까운 상위 error boundary컴포넌트에서 캐치
        // throwOnError: true,
      },
    },
  });

let browserQueryClient: QueryClient | undefined;

/**
 * 브라우저는 하나를 계속 쓰고, 서버는 요청마다 새로 만든다(TanStack Query 권장).
 * 서버에서 하나를 같이 쓰면 앞 요청에서 넣은 initialData가 남아, 다음 손님 화면의 HTML이 예전 값으로 그려지고
 * 브라우저는 그 HTML을 그대로 둔다(속성이 달라도 hydration이 고치지 않음). 2026-12-03 홈 배너 그림을 바꿨는데
 * HTML에는 예전 그림, 함께 온 데이터에는 새 그림이 들어 있어 손님에게 예전 그림이 보였다.
 */
export function getQueryClient(): QueryClient {
  if (isServer) return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}
