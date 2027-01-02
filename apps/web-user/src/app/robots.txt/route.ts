import {
  DAUM_WEBMASTER_LINE,
  SITE_BASE_URL,
} from "@/apps/web-user/common/constants/site.constants";
import { isProduction } from "@/apps/web-user/common/utils/environment.util";
import { buildRobotsTxt } from "@/apps/web-user/common/utils/seo.util";

/** 배포할 때 한 번 만들어 두는 글이라 요청마다 만들지 않는다 */
export const dynamic = "force-static";

export function GET() {
  const body = buildRobotsTxt({
    isProduction: isProduction(process.env.NEXT_PUBLIC_NODE_ENV),
    baseUrl: SITE_BASE_URL,
    ownerLine: DAUM_WEBMASTER_LINE,
  });

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
