import * as Sentry from "@sentry/nextjs";
import { isSentryEnabled, sentryInitOptions } from "@/apps/web-user/common/config/sentry.config";
// 뒤로 가기(popstate)를 Next.js보다 먼저 듣게 여기서 불러 둔다. Next 16은 popstate를 듣는 자리에서 돌아온 화면을 바로
// 다 그려서, 이 둘이 늦게 들으면 화면이 "뒤로 왔는지"를 모른다(보던 자리로 못 돌아감)
import "@/apps/web-user/common/hooks/useScrollRestoration";
import "@/apps/web-user/features/search/hooks/useSearchDepth";

if (isSentryEnabled()) {
  Sentry.init(sentryInitOptions);
}

/** App Router 클라이언트 네비게이션 계측 (traces 비활성 시 no-op) */
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
