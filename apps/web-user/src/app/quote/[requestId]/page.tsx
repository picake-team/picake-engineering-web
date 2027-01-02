"use client";

import { photoBadge } from "@/apps/web-user/features/design/utils/design-fill.util";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/apps/web-user/common/components/icons";
import { Button } from "@/apps/web-user/common/components/buttons/Button";
import { BottomSheet } from "@/apps/web-user/common/components/bottom-sheets/BottomSheet";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import { navigateBack } from "@/apps/web-user/common/utils/navigate-back.util";
import { cn } from "@/apps/web-user/common/lib/utils";
import { QUOTE_NO_REPLAY } from "@/apps/web-user/features/quote/constants/quote.constant";

/** 손님이 직접 쓴 글이라 화면 녹화에서 가리는 줄 */
const FREE_TEXT_ROWS = ["크기", "설명", "요청 사항"];
import {
  useChooseQuote,
  useCloseQuoteRequest,
  useQuoteRequestDetail,
  useQuoteSection,
} from "@/apps/web-user/features/quote/hooks/useQuoteRequests";
import { QuoteCard, quotePriceText } from "@/apps/web-user/features/quote/components/QuoteCards";
import type { ConsumerQuote, QuoteContact } from "@/apps/web-user/features/quote/types/quote.type";
import { useOpenExternal } from "@/apps/web-user/common/hooks/useOpenExternal";
import { storeKakaoChatUrl } from "@/apps/web-user/common/utils/external-link.util";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import { Skeleton } from "@/apps/web-user/common/components/skeleton";
import { LoadErrorState } from "@/apps/web-user/common/components/fallbacks/LoadErrorState";
import getApiMessage from "@/apps/web-user/common/utils/getApiMessage";
import { withEulReul, withWaGwa } from "@/apps/web-user/common/utils/josa.util";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import type { QuoteStoreType } from "@/apps/web-user/common/types/analytics.type";

/** "11월 13일 오후 3시" */
function kstShort(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    hour: "numeric",
  }).format(new Date(iso));
}
import { QuoteStatusBadge } from "@/apps/web-user/features/quote/components/QuoteRequestCard";
import { NoticeBox } from "@/apps/web-user/features/quote/components/form/QuoteFormParts";
import { QuoteLoginGate } from "@/apps/web-user/features/quote/components/QuoteLoginGate";
import { QuoteReservationSheet } from "@/apps/web-user/features/quote/components/QuoteReservationSheet";

/**
 * 요청 상세·견적 고르기(SC-18, 기획 I-46 ②). 가게 견적 카드(먼저 온 것이 위), 어려워요 한 줄,
 * 이 가게로 고르기 → 그 가게와의 채팅. 이 주소는 카카오 알림톡 [견적 보기] 버튼에 고정돼 있다.
 */
function QuoteRequestDetailContent() {
  const router = useRouter();
  const { requestId } = useParams<{ requestId: string }>();
  const { data, isLoading } = useQuoteRequestDetail(requestId ?? null);
  const {
    data: section,
    isLoading: sectionLoading,
    isError: sectionError,
    refetch: refetchSection,
  } = useQuoteSection(requestId ?? null);
  const close = useCloseQuoteRequest();
  const choose = useChooseQuote();
  const { showAlert } = useAlertStore();
  const [formOpen, setFormOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [picking, setPicking] = useState<ConsumerQuote | null>(null);
  // 예약 창은 열 때 본 견적을 담아 둔다 — 열려 있는 사이 가게가 금액을 고치면 화면은 저절로 바뀌므로, 그 값을 그대로 쓰면
  // 손님이 못 본 금액으로 예약된다(서버가 본 금액과 견줘 "바뀐 금액을 확인"하게 한다, 12-23 검토)
  const [reserving, setReserving] = useState<ConsumerQuote | null>(null);
  const { open: openExternal, toast: externalToast } = useOpenExternal();

  // 요청 상세에서 받은 견적을 봄(열 때 한 번, 견적 ② 성공 기준: 받은 견적 → 고른 요청)
  const viewedRef = useRef(false);
  useEffect(() => {
    if (!section || !data || viewedRef.current) return;
    viewedRef.current = true;
    trackEvent("view_quote_detail", {
      quote_request_id: data.id,
      status: data.status,
      quote_count: section.quotes.length,
      unseen_count: section.quotes.filter((q) => q.unseen).length,
    });
  }, [section, data]);

  const goChat = (threadId: string | null) => {
    if (threadId) router.push(PATHS.CHAT.ROOM(threadId));
  };
  const storeType = (q: ConsumerQuote): QuoteStoreType =>
    q.isPicakeStore ? "picake" : "unentered";
  const onQuoteChat = (q: ConsumerQuote) => {
    if (!data) return;
    trackEvent("engage_quote_chat", {
      quote_request_id: data.id,
      store_type: storeType(q),
      chosen: q.chosen,
    });
    goChat(q.threadId);
  };
  // 고른 가게가 적은 연락할 곳(카카오톡 채널은 1:1 채팅으로 바로). 앱에서 열리지 않으면 값을 복사해 둔다
  const onContact = (c: QuoteContact) => {
    const url = c.type === "KAKAO" ? (storeKakaoChatUrl(c.value) ?? c.href) : c.href;
    const what = c.type === "PHONE" ? "번호" : c.type === "INSTAGRAM" ? "아이디" : "주소";
    openExternal(url, { copyText: c.value, message: `${c.label} ${what}를 복사했어요` });
  };
  const onConfirmChoose = () => {
    if (!picking || !data) return;
    const rechoose = !!section?.chosenTargetId;
    trackEvent("request_quote_choose", {
      quote_request_id: data.id,
      store_type: storeType(picking),
      rechoose,
    });
    const picked = picking;
    choose.mutate(
      { requestId: data.id, quoteId: picking.id, expectedTotal: picking.total },
      {
        onSuccess: (res) => {
          trackEvent("success_quote_choose", {
            quote_request_id: data.id,
            store_type: storeType(picked),
            rechoose,
            quote_count: section?.quotes.length ?? 0,
          });
          setPicking(null);
          goChat(res.threadId);
        },
        onError: (e) => {
          trackEvent("fail_quote_choose", { quote_request_id: data.id, fail_reason: "api_error" });
          setPicking(null);
          showAlert({ type: "error", title: "고르지 못했어요", message: getApiMessage.error(e) });
          // 그사이 마감·다른 기기에서 고름 등으로 바뀌었을 수 있어 견적을 다시 읽는다
          void refetchSection();
        },
      },
    );
  };

  const header = (
    <header className="sticky top-0 z-10 flex h-[52px] items-center bg-white px-[16px]">
      <button
        type="button"
        aria-label="뒤로"
        onClick={() => navigateBack(router, { fallbackPath: PATHS.MY_QUOTES })}
      >
        <Icon name="chevronLeft" width={24} height={24} />
      </button>
      <span className="flex-1 text-center text-sm font-bold text-gray-900">견적 요청</span>
      <span className="w-[24px]" />
    </header>
  );

  if (isLoading)
    return (
      <div>
        {header}
        <p className="py-[40px] text-center text-sm text-gray-400">불러오는 중…</p>
      </div>
    );
  if (!data) {
    return (
      <div>
        {header}
        <p className="py-[40px] text-center text-sm text-gray-500">견적 요청을 찾을 수 없어요.</p>
      </div>
    );
  }

  const open = data.status === "OPEN";
  const quotes = section?.quotes ?? [];
  const chosen = quotes.find((q) => q.chosen) ?? null;
  // 다른 견적이 있을 때만 "다시 고를 수 있어요"를 보인다
  const rechooseOpen =
    quotes.length > 1 &&
    !!section?.rechooseUntil &&
    new Date(section.rechooseUntil).getTime() > Date.now();
  const rows: [string, string | null][] = [
    ["픽업", data.summary.pickup],
    ["받을 동네", data.summary.area],
    ["케이크", data.summary.cake],
    // "다른 크기"에 직접 적은 글(케이크 줄에는 "다른 크기"로만 보인다)
    ["크기", data.sizeText ?? null],
    ["예산", data.summary.budget],
    ["설명", data.description],
    ["요청 사항", data.requestNote],
    [
      "넣은 가게",
      data.stores.map((s) => `${s.name}${s.isPicakeStore ? "" : "(미입점)"}`).join(", ") || null,
    ],
  ];

  return (
    <div className="min-h-screen bg-white pb-[100px]">
      {header}
      <div className="px-[20px] pt-[16px]">
        <div className="mb-[24px] rounded-xl border border-gray-100 px-[16px] py-[12px]">
          <div className="flex gap-[12px]">
            <div className="h-[64px] w-[64px] shrink-0 overflow-hidden rounded-lg bg-gray-50">
              {data.photoUrls[0] ? (
                <img
                  src={data.photoUrls[0]}
                  alt="참고 사진"
                  className={cn("h-full w-full object-cover", QUOTE_NO_REPLAY)}
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Icon name="logoPicake" width={32} height={32} />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-[4px] flex items-center justify-between">
                <QuoteStatusBadge item={data} />
                <button
                  type="button"
                  className="text-xs text-gray-500 underline"
                  onClick={() => setFormOpen(true)}
                >
                  요청서 보기
                </button>
              </div>
              <p className="truncate text-sm font-bold text-gray-900">{data.summary.cake}</p>
              <p className="truncate text-xs text-gray-500">
                {data.summary.pickup} · {data.summary.area}
              </p>
              <p className="truncate text-xs text-gray-500">예산 {data.summary.budget}</p>
            </div>
          </div>
        </div>

        {chosen && (
          <div className="mb-[24px] rounded-xl border border-gray-100 px-[16px] py-[14px]">
            <p className="text-sm font-bold text-gray-900">
              {withEulReul(chosen.storeName)} 골랐어요
            </p>
            <p className="mt-[2px] text-xs text-gray-500">
              {quotePriceText(chosen)} · {chosen.similarityLabel}
            </p>
            <div className="mt-[8px]">
              <NoticeBox>
                {/* 통신판매중개자 고지(법무 점검표 2번). 입점 가게는 이 견적으로 Picake 예약(기획 I-01) */}
                {chosen.isPicakeStore
                  ? section?.reservationOrderId
                    ? "이 견적으로 예약했어요. 예약 상태와 입금 안내는 예약 화면에서 볼 수 있어요."
                    : chosen.storeNotOrderable
                      ? "지금은 예약을 받지 않는 가게예요."
                      : "이 견적으로 예약하면 사장님이 확인한 뒤 입금 안내가 가요. 금액이 바뀌면 사장님이 견적을 고쳐 드려요."
                  : "Picake는 가게를 이어 드려요. 주문과 결제는 가게와 직접 해요."}
                {rechooseOpen && section?.rechooseUntil
                  ? ` 다른 견적은 ${kstShort(section.rechooseUntil)}까지 다시 고를 수 있어요.`
                  : ""}
              </NoticeBox>
            </div>
            {/* 가게가 적은 연락할 곳은 고른 뒤에만 서버가 보낸다(운영자 결정 11-13). 대화는 아래 버튼 */}
            {(chosen.contacts?.length ?? 0) > 0 && (
              <div className="mt-[12px]">
                <p className="mb-[8px] text-xs text-gray-500">가게에 연락하기</p>
                <div className="grid grid-cols-2 gap-[8px]">
                  {chosen.contacts?.map((c) => (
                    <Button
                      key={c.type}
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => onContact(c)}
                    >
                      {c.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mb-[10px] flex items-center justify-between">
          <span className="text-sm font-bold text-gray-900">
            받은 견적{section ? ` ${quotes.length}` : ""}
          </span>
          <span className="text-xs text-gray-500">견적 마감 {data.summary.deadline}까지</span>
        </div>
        {(section?.askedCount ?? 0) > 0 && open && (
          <p className="-mt-[4px] mb-[10px] text-xs text-gray-500">
            Picake가 {section?.askedCount}곳에 물어봤어요
          </p>
        )}
        {/* 견적을 받은 뒤 닫히거나 마감되면 카드가 흐려지기만 해서, 왜 고를 수 없는지 한 줄(11-12 검토) */}
        {quotes.length > 0 && !open && !chosen && (
          <div className="mb-[10px]">
            <NoticeBox>
              {data.closeReason === "CONSUMER"
                ? "닫은 요청이에요. 받은 견적은 볼 수 있지만 고를 수는 없어요."
                : data.closeReason === "ADMIN"
                  ? "Picake가 마감한 요청이에요. 받은 견적은 볼 수 있지만 고를 수는 없어요."
                  : "견적 받는 기간이 끝났어요. 받은 견적은 볼 수 있지만 고를 수는 없어요."}
            </NoticeBox>
          </div>
        )}
        {quotes.length > 0 && (
          <div className="mb-[16px] flex flex-col gap-[10px]">
            {quotes.map((q) => (
              <QuoteCard
                key={q.id}
                quote={q}
                closed={!q.canChoose && !q.chosen}
                onChoose={() => setPicking(q)}
                onChat={() => onQuoteChat(q)}
              />
            ))}
          </div>
        )}
        {(section?.declined.length ?? 0) > 0 && (
          <ul className="mb-[16px] flex flex-col gap-[6px]">
            {section?.declined.map((d) => (
              <li key={d.targetId} className="text-xs text-gray-500">
                {d.storeName} · 이번 요청은 어렵대요
              </li>
            ))}
          </ul>
        )}
        {/* 견적을 불러오는 동안·못 불러왔을 때 "받은 견적 0 · 물어보는 중"으로 보이지 않게(11-12 검토) */}
        {sectionLoading ? (
          <div className="flex flex-col gap-[10px]">
            <Skeleton className="h-[150px] rounded-xl" />
            <Skeleton className="h-[150px] rounded-xl" />
          </div>
        ) : sectionError && !section ? (
          <LoadErrorState onRetry={() => void refetchSection()} />
        ) : quotes.length > 0 ? null : open ? (
          <div className="flex flex-col items-center gap-[16px] rounded-xl bg-gray-50 px-[20px] py-[32px]">
            <Icon name="noData" width={62} height={57} />
            <p className="text-center text-sm leading-[22px] text-gray-700">
              {/* "이 가게에만"(가게·상품 화면에서 연 요청)은 근처 가게를 찾지 않는다 */}
              {data.onlyDesignatedStores
                ? `${data.stores[0]?.name ?? "가게"}에 물어보고 있어요.`
                : "Picake가 근처 가게에 물어보고 있어요."}
              <br />
              견적이 오면 알림으로 알려 드릴게요.
            </p>
          </div>
        ) : (
          <NoticeBox>
            {data.status === "CONNECTED"
              ? "가게를 골랐어요."
              : data.closeReason === "CONSUMER"
                ? "닫은 요청이에요."
                : data.closeReason === "ADMIN"
                  ? "Picake가 마감한 요청이에요."
                  : "견적 받는 기간이 끝났어요."}
            {data.quoteCount === 0 && " 견적을 보낸 가게가 없었어요."}
          </NoticeBox>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 mx-auto flex max-w-[638px] gap-[8px] bg-white px-[20px] pb-[12px] pt-[10px]">
        {chosen && section?.reservationOrderId ? (
          <>
            <span className="w-1/3">
              <Button
                variant="outline"
                size="lg"
                className="w-full"
                onClick={() => onQuoteChat(chosen)}
              >
                채팅하기
              </Button>
            </span>
            <Link href={PATHS.ORDER.DETAIL(section.reservationOrderId)} className="flex-1">
              <Button size="lg" className="w-full">
                예약 보기
              </Button>
            </Link>
          </>
        ) : chosen && section?.canReserve ? (
          <>
            <span className="w-1/3">
              <Button
                variant="outline"
                size="lg"
                className="w-full"
                onClick={() => onQuoteChat(chosen)}
              >
                채팅하기
              </Button>
            </span>
            <span className="flex-1">
              <Button size="lg" className="w-full" onClick={() => setReserving(chosen)}>
                이 견적으로 예약하기
              </Button>
            </span>
          </>
        ) : chosen ? (
          <Button size="lg" className="w-full" onClick={() => onQuoteChat(chosen)}>
            {withWaGwa(chosen.storeName)} 채팅하기
          </Button>
        ) : open ? (
          <Button variant="outline" size="lg" className="w-full" onClick={() => setCloseOpen(true)}>
            요청 닫기
          </Button>
        ) : (
          <Link href={`${PATHS.QUOTE.NEW}?entry=MYPAGE`} className="w-full">
            <Button size="lg" className="w-full">
              새로 견적 받기
            </Button>
          </Link>
        )}
      </div>

      {externalToast}

      {chosen?.isPicakeStore && (
        <QuoteReservationSheet
          isOpen={!!reserving}
          onClose={() => setReserving(null)}
          requestId={data.id}
          quote={reserving ?? chosen}
          pickupDate={data.pickupDate}
          pickupHourFrom={data.pickupHourFrom}
          fallbackImageUrl={data.photoUrls[0] ?? null}
        />
      )}

      <BottomSheet isOpen={formOpen} onClose={() => setFormOpen(false)} title="요청서">
        <div className="px-[20px] pb-[24px]">
          {data.photoUrls.length > 0 && (
            <div className={cn("mb-[12px] flex gap-[6px] overflow-auto", QUOTE_NO_REPLAY)}>
              {data.photoUrls.map((url, i) => {
                const badge = photoBadge(data.photoDetails, i, data.photoUrls.length);
                return (
                  <div key={url} className="relative shrink-0">
                    <img
                      src={url}
                      alt="참고 사진"
                      className="h-[100px] w-[100px] rounded-lg object-cover"
                    />
                    {badge && (
                      <span className="absolute left-[5px] top-[5px] rounded-full bg-white/90 px-[7px] py-[2px] text-2xs font-bold text-gray-900">
                        {badge}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {rows
            .filter((r): r is [string, string] => Boolean(r[1]))
            .map(([label, value]) => (
              <div
                key={label}
                className="flex gap-[12px] border-b border-gray-50 py-[12px] text-sm last:border-b-0"
              >
                <span className="w-[64px] shrink-0 text-gray-500">{label}</span>
                <span
                  className={cn(
                    "min-w-0 flex-1 whitespace-pre-wrap text-gray-900",
                    FREE_TEXT_ROWS.includes(label) && QUOTE_NO_REPLAY,
                  )}
                >
                  {value}
                </span>
              </div>
            ))}
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={!!picking}
        onClose={() => setPicking(null)}
        title="이 가게로 고를까요?"
        footer={
          <div className="flex gap-2 px-5 py-3">
            <Button variant="outline" size="lg" className="flex-1" onClick={() => setPicking(null)}>
              취소
            </Button>
            <Button
              size="lg"
              className="flex-1"
              loading={choose.isPending}
              onClick={onConfirmChoose}
            >
              {choose.isPending ? "고르는 중…" : "고르기"}
            </Button>
          </div>
        }
      >
        {picking && (
          <div className="px-[20px] pb-[16px] text-center">
            {/* 가게 이름이 길면 창 제목이 닫기 버튼과 겹쳐서 이름은 본문 첫 줄에(11-12 검토) */}
            <p className="text-base font-bold text-gray-900 [overflow-wrap:anywhere]">
              {picking.storeName}
            </p>
            <p className="mt-[2px] text-sm text-gray-900">
              {quotePriceText(picking)} · {picking.similarityLabel}
            </p>
            <p className="mt-[8px] text-sm leading-[22px] text-gray-700">
              고르면 그 가게와 채팅으로 이어져요. 견적 마감 전이면 24시간 안에 다른 견적으로 바꿀 수
              있어요.
              <br />
              {picking.isPicakeStore
                ? "고른 뒤 이 견적으로 바로 예약할 수 있어요."
                : "주문과 결제는 가게와 직접 해요."}
            </p>
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        isOpen={closeOpen}
        onClose={() => setCloseOpen(false)}
        title="요청을 닫을까요?"
        footer={
          <div className="flex gap-2 px-5 py-3">
            <Button
              variant="outline"
              size="lg"
              className="flex-1"
              onClick={() => setCloseOpen(false)}
            >
              그대로 두기
            </Button>
            <Button
              size="lg"
              className="flex-1"
              loading={close.isPending}
              onClick={() =>
                close.mutate(data.id, {
                  // 실패하면 안내만 띄우고 창은 닫는다(다시 읽은 화면을 보게)
                  onSettled: () => setCloseOpen(false),
                })
              }
            >
              {close.isPending ? "닫는 중…" : "닫기"}
            </Button>
          </div>
        }
      >
        <p className="px-[20px] pb-[16px] text-center text-sm text-gray-700">
          {quotes.length > 0
            ? "닫으면 더 이상 견적을 받지 않고, 받은 견적도 고를 수 없어요. 되돌릴 수 없어요."
            : "닫으면 더 이상 견적을 받지 않아요. 되돌릴 수 없어요."}
        </p>
      </BottomSheet>
    </div>
  );
}

export default function QuoteRequestDetailPage() {
  const router = useRouter();
  return (
    <QuoteLoginGate
      fallbackHeader={
        <header className="sticky top-0 z-10 flex h-[52px] items-center bg-white px-[16px]">
          <button
            type="button"
            aria-label="뒤로"
            onClick={() => navigateBack(router, { fallbackPath: PATHS.HOME })}
          >
            <Icon name="chevronLeft" width={24} height={24} />
          </button>
          <span className="flex-1 text-center text-sm font-bold text-gray-900">견적 요청</span>
          <span className="w-[24px]" />
        </header>
      }
    >
      <QuoteRequestDetailContent />
    </QuoteLoginGate>
  );
}
