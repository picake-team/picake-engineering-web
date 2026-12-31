"use client";

import Link from "next/link";
import { useShallow } from "zustand/react/shallow";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { NO_REPLAY } from "@/apps/web-user/common/constants/replay.constant";
import { cn } from "@/apps/web-user/common/lib/utils";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { getDesign } from "@/apps/web-user/features/design/utils/design.util";
import { useQuoteDraftStore } from "@/apps/web-user/features/quote/store/quote-draft.store";
import {
  draftHeadline,
  isDraftResumable,
} from "@/apps/web-user/features/quote/utils/quote-draft.util";

/**
 * 홈 "이어 쓰기"(12-31): 이 기기에 쓰던 견적 요청서가 있을 때만 보이고, 누르면 쓰던 단계부터 이어진다.
 * 12-21 ChatGPT 앱 안 브라우저로 온 손님이 창이 닫혔다 열릴 때마다 홈에서 디자인부터 다시 고르던 것.
 * 요청서는 기기에만 있어 첫 그림(서버가 만든 홈)에는 없다. 모양은 홈 "주문 제작" 탭의 회색 칸과 같다
 */
export function QuoteDraftCard({ className }: { className?: string }) {
  const { draft, started, touchedAt } = useQuoteDraftStore(
    useShallow((s) => ({ draft: s.draft, started: s.started, touchedAt: s.touchedAt })),
  );
  if (!isDraftResumable({ draft, started, touchedAt }, new Date())) return null;
  const photo = draft.photos[0];
  const summary = draftHeadline(draft) || getDesign(photo?.designId)?.name;
  return (
    <Link
      href={PATHS.QUOTE.NEW}
      onClick={() => trackEvent("engage_quote_resume")}
      className={cn("press flex items-center gap-3 rounded-2xl bg-gray-50 px-4 py-3", className)}
    >
      {photo && (
        <img
          src={photo.dataUrl}
          alt=""
          // 손님이 올린 사진일 수 있어 화면 녹화에서 가린다
          className={cn(NO_REPLAY, "h-[44px] w-[44px] shrink-0 rounded-lg bg-white object-cover")}
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-gray-900">쓰던 견적 요청서</span>
        {summary && (
          <span className="mt-[2px] block truncate text-xs text-gray-500">{summary}</span>
        )}
      </span>
      <span className="shrink-0 text-sm font-bold text-primary">이어 쓰기 ›</span>
    </Link>
  );
}
