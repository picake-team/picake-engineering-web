import { useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ROUTES } from "@/apps/web-seller/common/constants/route-paths.constant";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, ButtonPair } from "@/apps/web-seller/common/ui/Button";
import { StatusPill } from "@/apps/web-seller/common/ui/Badge";
import { Chip } from "@/apps/web-seller/common/ui/Choice";
import { Field, TextArea, TextInput } from "@/apps/web-seller/common/ui/Field";
import { BottomSheet } from "@/apps/web-seller/common/ui/Sheet";
import { Icon } from "@/apps/web-seller/common/ui/icons";
import { InfoRow } from "@/apps/web-seller/common/ui/List";
import { Thumb } from "@/apps/web-seller/common/ui/Surface";
import { cx } from "@/apps/web-seller/common/ui/cx";
import getApiMessage from "@/apps/web-seller/common/utils/getApiMessage";
import { useAlertStore } from "@/apps/web-seller/common/store/alert.store";
import { uploadApi } from "@/apps/web-seller/features/upload/apis/upload.api";
import { dataUrlToFile, shrinkPhoto } from "@/apps/web-seller/common/utils/photo.util";
import { quoteApi } from "@/apps/web-seller/features/quote/apis/quote.api";
import { CHAT_NO_REPLAY } from "@/apps/web-seller/features/chat/constants/chat.constants";
import { trackSellerEvent } from "@/apps/web-seller/common/utils/analytics.util";
import { sellerSurface } from "@/apps/web-seller/common/utils/webview.bridge";
import { phoneImageSaver } from "@/apps/web-seller/common/utils/app-actions.util";
import { ImageLightbox } from "@/apps/web-seller/common/components/images/ImageLightbox";
import { PHONE_MAX_WIDTH_PX } from "@/apps/web-seller/common/constants/screen.constant";

const surfaceNow = () =>
  sellerSurface(window.matchMedia(`(max-width: ${PHONE_MAX_WIDTH_PX}px)`).matches);
import type {
  QuoteDeclineReason,
  QuoteRequestForShop,
  QuoteRequestProduct,
  QuoteRequestSize,
  QuoteSimilarity,
  QuoteTargetState,
} from "@/apps/web-seller/features/quote/types/quote.type";

/** 견적 금액 한도 — 서버 QUOTE_LIMITS.UNIT_PRICE_MIN·MAX·PRICE_INVALID와 같다 */
const QUOTE_UNIT_PRICE_MIN = 1_000;
const QUOTE_UNIT_PRICE_MAX = 10_000_000;
const QUOTE_PRICE_INVALID = "금액은 1,000원부터 1,000만 원까지 숫자로 적어 주세요.";

const SIMILARITY: { value: QuoteSimilarity; label: string; detail: string }[] = [
  { value: "EXACT", label: "거의 똑같이", detail: "모양·색·글씨까지 사진대로 만들어요" },
  {
    value: "SIMILAR",
    label: "비슷하게",
    detail: "전체 모양과 색은 같고, 캐릭터 표정·장식은 사장님 솜씨대로 만들어요",
  },
  {
    value: "INSPIRED",
    label: "느낌만 살려서",
    detail: "색과 분위기를 살려 사장님 디자인으로 만들어요",
  },
];

const DECLINE: { value: QuoteDeclineReason; label: string }[] = [
  { value: "FULLY_BOOKED", label: "그날 주문이 꽉 찼어요" },
  { value: "NOT_OUR_STYLE", label: "이런 디자인은 만들지 않아요" },
  { value: "BUDGET", label: "예산으로는 어려워요" },
  { value: "OTHER", label: "다른 이유" },
];

const STATE_TEXT: Record<QuoteTargetState, { tone: "turn" | "wait" | "done"; text: string }> = {
  OPEN: { tone: "turn", text: "견적 기다림" },
  SENT: { tone: "wait", text: "견적 보냄" },
  DECLINED: { tone: "done", text: "어려워요로 답함" },
  CHOSEN_ME: { tone: "turn", text: "손님이 골랐어요" },
  CHOSEN_OTHER: { tone: "done", text: "다른 스토어를 골랐어요" },
  CLOSED: { tone: "done", text: "마감" },
  FULL: { tone: "done", text: "견적이 다 모였어요" },
};

const digits = (v: string) => Number(v.replace(/[^0-9]/g, "")) || 0;
const wonFrom = (v: number) => `${v.toLocaleString("ko-KR")}원~`;
const MEMO_MAX = 200;
const PHOTOS_MAX = 3;

export const quoteViewKey = (storeId: string, requestId: string) =>
  ["seller-quote", storeId, requestId] as const;

/**
 * 견적 보내기 창(기획 I-46 ②). 견적 링크(SC-19)와 같은 칸: 금액·비슷한 정도, 사진·메모(접어 둠).
 * 주문 받는 곳은 묻지 않는다(운영자 11-12: 손님이 고르면 이 채팅방에서 주문을 정함).
 */
function QuoteSendSheet({
  storeId,
  view,
  open,
  onClose,
}: {
  storeId: string;
  view: QuoteRequestForShop;
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { addAlert } = useAlertStore();
  const q = view.quote;
  const [price, setPrice] = useState(q ? q.unitPrice.toLocaleString("ko-KR") : "");
  const [similarity, setSimilarity] = useState<QuoteSimilarity | null>(q?.similarity ?? null);
  const [memo, setMemo] = useState(q?.memo ?? "");
  const [photos, setPhotos] = useState<string[]>(q?.photoUrls ?? []);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unit = digits(price);

  const onPick = async (picked: File[]) => {
    if (picked.length === 0) return;
    setUploading(true);
    try {
      for (const f of picked.slice(0, PHOTOS_MAX - photos.length)) {
        const shrunk = await shrinkPhoto(f);
        const res = await uploadApi.uploadFile(dataUrlToFile(shrunk, `quote-${Date.now()}.jpg`));
        // 한 장씩 붙인다 — 둘째 장이 실패해도 올라간 첫 장은 남게
        setPhotos((p) => [...p, res.fileUrl].slice(0, PHOTOS_MAX));
      }
    } catch (e) {
      setError(getApiMessage.error(e));
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async () => {
    setError(null);
    if (!unit) return setError("금액을 적어 주세요");
    if (unit < QUOTE_UNIT_PRICE_MIN) return setError(QUOTE_PRICE_INVALID);
    // 서버 한도(1,000만 원)를 먼저 — 0을 더 눌러 넘기면 "일시적인 오류"만 보였다(12-23)
    if (unit > QUOTE_UNIT_PRICE_MAX) return setError(QUOTE_PRICE_INVALID);
    if (!similarity) return setError("사진과 얼마나 비슷하게 만들 수 있는지 골라 주세요");
    setSending(true);
    try {
      await quoteApi.submit(storeId, view.requestId, {
        unitPrice: unit,
        similarity,
        ...(memo.trim() ? { memo: memo.trim() } : {}),
        photoUrls: photos,
      });
      trackSellerEvent("success_quote_send", {
        quote_request_id: view.requestId,
        edited: !!q,
        similarity,
        photo_count: photos.length,
        surface: surfaceNow(),
      });
      await queryClient.invalidateQueries({ queryKey: quoteViewKey(storeId, view.requestId) });
      // 주문 처리처럼 한 일을 아래 안내 띠로(같은 일 = 같은 모양)
      addAlert({ severity: "success", message: q ? "견적을 고쳤어요" : "견적을 보냈어요" });
      onClose();
    } catch (e) {
      setError(getApiMessage.error(e));
      // 그사이 손님이 닫았거나 다른 스토어를 골랐을 수 있어 카드 상태를 다시 읽는다
      void queryClient.invalidateQueries({ queryKey: quoteViewKey(storeId, view.requestId) });
    } finally {
      setSending(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={q ? "견적 고치기" : "견적 보내기"}
      footer={
        <div className="flex flex-col gap-2">
          {error ? <p className="text-caption font-semibold text-brand-ink">{error}</p> : null}
          {/* 사진을 올리는 중에 보내면 그 사진이 빠진 견적이 간다 */}
          <Button block loading={sending} disabled={uploading} onClick={() => void onSubmit()}>
            {sending
              ? "보내는 중"
              : uploading
                ? "사진 올리는 중…"
                : q
                  ? "고친 견적 보내기"
                  : "이 견적 보내기"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-2">
        <Field
          label={view.quantity > 1 ? "1개 금액" : "금액"}
          helper={
            view.quantity > 1 && unit > 0
              ? `${view.quantity}개 합계 ${(unit * view.quantity).toLocaleString("ko-KR")}원`
              : undefined
          }
          trailing={<span className="text-body text-ink-900">원</span>}
        >
          {(p) => (
            <TextInput
              id={p.id}
              inputMode="numeric"
              value={price}
              placeholder="58,000"
              className="text-right"
              onChange={(e) => {
                const n = digits(e.target.value);
                setPrice(n ? n.toLocaleString("ko-KR") : "");
                setError(null);
              }}
            />
          )}
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-sub font-bold text-ink-700">
            사진과 얼마나 비슷하게 만들 수 있나요?
          </span>
          <div className="flex flex-wrap gap-2">
            {SIMILARITY.map((s) => (
              <Chip
                key={s.value}
                selected={similarity === s.value}
                onClick={() => setSimilarity(s.value)}
              >
                {s.label}
              </Chip>
            ))}
          </div>
          {similarity ? (
            <p className="text-caption text-ink-600">
              {SIMILARITY.find((s) => s.value === similarity)?.detail}
            </p>
          ) : null}
        </div>

        {/* 접는 줄 없이 바로 보여 준다(손님 견적 링크와 같게, 운영자 11-13) */}
        <div className="flex flex-col gap-2">
          <span className="text-sub font-bold text-ink-700">
            비슷하게 만든 케이크 사진{" "}
            <span className="font-normal text-ink-400">선택 · {PHOTOS_MAX}장까지</span>
          </span>
          <div className="flex gap-2">
            {photos.map((url) => (
              <div key={url} className="relative">
                <img src={url} alt="" className="size-[72px] rounded-control object-cover" />
                <button
                  type="button"
                  aria-label="사진 빼기"
                  onClick={() => setPhotos((p) => p.filter((x) => x !== url))}
                  className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-700 before:absolute before:-inset-2 before:content-['']"
                >
                  <Icon name="close" size={14} strokeWidth={2} />
                </button>
              </div>
            ))}
            {photos.length < PHOTOS_MAX ? (
              <label className="flex size-[72px] cursor-pointer items-center justify-center rounded-control border border-ink-200 text-ink-400">
                {uploading ? "…" : <Icon name="camera" size={20} />}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  // 올리는 사이 또 고르면 먼저 끝난 쪽이 "올리는 중"을 풀어, 아직 안 올라간 사진이 빠진 견적이 간다
                  disabled={uploading}
                  onChange={(e) => {
                    const picked = Array.from(e.target.files ?? []);
                    e.target.value = ""; // 뺀 사진을 다시 골라도 알아듣게
                    void onPick(picked);
                  }}
                />
              </label>
            ) : null}
          </div>
        </div>
        <Field
          label={
            <>
              메모 <span className="font-normal text-ink-400">선택</span>
            </>
          }
          counter={`${memo.length}/${MEMO_MAX}`}
        >
          {(p) => (
            <TextArea
              id={p.id}
              rows={3}
              maxLength={MEMO_MAX}
              value={memo}
              placeholder="고를 수 있는 맛, 포함 사항 등"
              onChange={(e) => setMemo(e.target.value)}
            />
          )}
        </Field>
        <p className="text-caption text-ink-600">
          보내면 손님에게 스토어 이름·견적·메모가 보여요. 손님이 고르면 이 채팅방에서 주문을 정해요
        </p>
      </div>
    </BottomSheet>
  );
}

/** 어느 상품의 견적인지(상품 화면에서 연 요청, 운영자 2027-01-02). 누르면 그 상품을 연다 */
function ProductLine({ storeId, product }: { storeId: string; product: QuoteRequestProduct }) {
  const body = (
    <>
      <Thumb size={64} src={product.imageUrl} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sub text-ink-900">
        <span className="line-clamp-2 font-semibold">{product.name}</span>
        {product.price !== null ? (
          <span className="font-bold">{wonFrom(product.price)}</span>
        ) : null}
      </span>
    </>
  );
  const className = "mb-2 flex items-center gap-3";
  if (!product.id) return <div className={className}>{body}</div>;
  return (
    <Link
      to={ROUTES.STORE_DETAIL_PRODUCTS_DETAIL(storeId, product.id)}
      className={cx(className, "rounded-control active:bg-ink-50")}
    >
      {body}
      <Icon name="chevronRight" size={18} strokeWidth={2} className="shrink-0 text-ink-400" />
    </Link>
  );
}

/** "1호" · "1호 · 40,000원~" · "다른 크기 · 3호, 15명쯤 먹어요" */
const sizeText = (size: QuoteRequestSize) =>
  [size.label, size.price !== null ? wonFrom(size.price) : size.text].filter(Boolean).join(" · ");

/**
 * 채팅방 안 손님 견적 요청서 카드(판매자 앱에서 받기 A안, 운영자 결정 2026-11-12).
 * 요청서(손님 이름·연락처는 보낼 때 안내를 본 요청에만, 11-13)와 이 가게 쪽 상태, [어려워요] [견적 보내기].
 */
export function QuoteRequestPanel({ storeId, requestId }: { storeId: string; requestId: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { addAlert } = useAlertStore();
  const {
    data: view,
    isError,
    refetch,
  } = useQuery({
    queryKey: quoteViewKey(storeId, requestId),
    queryFn: () => quoteApi.view(storeId, requestId),
    // 채팅방은 새 글만 가져와 이 카드 상태는 다시 읽지 않는다. 손님이 닫거나 다른 가게를 고르면
    // 30초 안에 "마감"·"다른 스토어를 골랐어요"로 바뀌게, 아직 끝나지 않은 동안만 다시 읽는다
    refetchInterval: (q) =>
      q.state.data && ["OPEN", "SENT", "CHOSEN_ME"].includes(q.state.data.state) ? 30_000 : false,
    refetchIntervalInBackground: false,
  });
  const [sendOpen, setSendOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 크게 보는 사진 번호(주문 상세와 같은 ImageLightbox: 확대·돌리기·넘기기·사진 저장)
  const [viewer, setViewer] = useState<number | null>(null);
  // 긴 설명·요청 사항은 줄여 보이고 "더 보기"로 펼친다(버튼이 화면 아래로 밀리지 않게)
  const [textOpen, setTextOpen] = useState(false);
  // 실제로 잘렸을 때만 "더 보기"(글자 수로 재면 줄이 많은 짧은 설명의 "· 글자:" 줄이 안 보였음, 11-14)
  const descRef = useRef<HTMLParagraphElement>(null);
  const noteRef = useRef<HTMLParagraphElement>(null);
  const [clamped, setClamped] = useState(false);
  useLayoutEffect(() => {
    if (textOpen) return;
    const over = (el: HTMLElement | null) => !!el && el.scrollHeight > el.clientHeight + 1;
    setClamped(over(descRef.current) || over(noteRef.current));
  }, [view?.description, view?.requestNote, textOpen]);

  // 30초마다 다시 읽다 한 번 실패한 것으로 칸을 바꾸지 않는다 — 열어 둔 "견적 보내기" 창이 닫히고 적던 금액이 사라졌다(12-23 검토)
  if (isError && !view) {
    return (
      <div className="w-full rounded-card border border-ink-100 p-4 text-sub text-ink-600">
        요청서를 불러오지 못했어요{" "}
        <button
          type="button"
          className="font-bold text-ink-900 underline"
          onClick={() => void refetch()}
        >
          다시 시도
        </button>
      </div>
    );
  }
  if (!view) return <div className="h-40 w-full animate-pulse rounded-card bg-ink-50" />;

  const state = STATE_TEXT[view.state];
  const onDecline = async (reason: QuoteDeclineReason) => {
    setDeclining(true);
    setError(null);
    try {
      await quoteApi.decline(storeId, requestId, reason);
      trackSellerEvent("success_quote_decline", {
        quote_request_id: requestId,
        reason,
        surface: surfaceNow(),
      });
      await queryClient.invalidateQueries({ queryKey: quoteViewKey(storeId, requestId) });
      setDeclineOpen(false);
      addAlert({ severity: "success", message: "어려워요로 답했어요" });
    } catch (e) {
      setDeclineOpen(false);
      setError(getApiMessage.error(e));
      void queryClient.invalidateQueries({ queryKey: quoteViewKey(storeId, requestId) });
    } finally {
      setDeclining(false);
    }
  };

  // 손님 사진·글은 화면 녹화에서 가린다(채팅 말풍선과 같게). 붙인 사진이 상품 사진 하나뿐이면 위 상품 줄에 이미 보인다
  const onlyProductPhoto =
    view.photoUrls.length === 1 && view.photoUrls[0] === view.product?.imageUrl;
  const photosRow =
    view.photoUrls.length > 0 && !onlyProductPhoto ? (
      <div className={cx(CHAT_NO_REPLAY, "flex gap-1.5 overflow-x-auto")}>
        {view.photoUrls.map((url, i) => {
          // 사진이 여러 장이면 번호만(설명의 "1번 사진처럼"과 맞춤. 가져올 것은 설명 글에 있어 사진 밑에는 쓰지 않는다, 운영자 11-14)
          const multi = view.photoUrls.length > 1;
          return (
            <button
              key={`${i}-${url}`}
              type="button"
              onClick={() => setViewer(i)}
              aria-label={multi ? `${i + 1}번 사진 크게 보기` : "사진 크게 보기"}
              className="shrink-0"
            >
              <span className="relative block">
                <img src={url} alt="참고 사진" className="size-16 rounded-control object-cover" />
                {multi ? (
                  <span className="absolute left-1 top-1 flex size-[18px] items-center justify-center rounded-full bg-ink-900/60 text-badge font-bold text-white">
                    {i + 1}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    ) : null;
  // 설명 6줄(한 장이면 "· 글자:"까지 보이게, 11-14)·요청 사항 2줄까지 보이고 "더 보기"(운영자 11-12)
  const textBox =
    view.description || view.requestNote ? (
      <div className={cx(CHAT_NO_REPLAY, "rounded-control bg-ink-50 px-3 py-2.5")}>
        {view.description ? (
          <p
            ref={descRef}
            className={cx("whitespace-pre-wrap text-sub text-ink-900", !textOpen && "line-clamp-6")}
          >
            {view.description}
          </p>
        ) : null}
        {view.requestNote ? (
          <p
            ref={noteRef}
            className={cx(
              "whitespace-pre-wrap text-sub text-ink-700",
              view.description && "mt-1.5",
              !textOpen && "line-clamp-2",
            )}
          >
            <span className="font-semibold text-ink-600">요청 사항 </span>
            {view.requestNote}
          </p>
        ) : null}
        {!textOpen && clamped ? (
          <button
            type="button"
            onClick={() => setTextOpen(true)}
            className="mt-1 text-sub font-semibold text-ink-900 underline"
          >
            더 보기
          </button>
        ) : null}
      </div>
    ) : null;

  // 정보 줄 모양(주문 상세와 같은 이름 | 값, 운영자 고름 11-12)
  return (
    <div className="w-full rounded-card border border-ink-200 bg-white p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-body font-bold text-ink-900">손님 견적 요청</span>
        <StatusPill tone={state.tone}>{state.text}</StatusPill>
      </div>
      {view.product ? <ProductLine storeId={storeId} product={view.product} /> : null}
      {photosRow}
      <div className="mt-1">
        <InfoRow important={false} className="min-h-9" label="픽업" value={view.pickup} />
        {view.product && view.size ? (
          // 직접 적은 크기는 손님 글이라 녹화에서 가린다
          <div className={view.size.text ? CHAT_NO_REPLAY : undefined}>
            <InfoRow
              important={false}
              className="min-h-9"
              label="크기"
              value={sizeText(view.size)}
            />
          </div>
        ) : (
          <InfoRow important={false} className="min-h-9" label="케이크" value={view.cake} />
        )}
        <InfoRow important={false} className="min-h-9" label="예산" value={view.budget} />
        {view.area ? (
          <InfoRow important={false} className="min-h-9" label="동네" value={`${view.area} 근처`} />
        ) : null}
        {view.customer ? (
          // 손님 이름·번호는 화면 녹화에서 가린다(주문 상세와 같게)
          <div className={CHAT_NO_REPLAY}>
            <InfoRow
              important={false}
              className="min-h-9"
              label="손님"
              value={view.customer.name}
            />
            <InfoRow
              important={false}
              className="min-h-9"
              label="연락처"
              value={
                <a href={`tel:${view.customer.phone.replace(/[^0-9]/g, "")}`} className="underline">
                  {view.customer.phone}
                </a>
              }
            />
          </div>
        ) : null}
      </div>
      {textBox ? <div className="mt-2">{textBox}</div> : null}
      {view.contentHidden ? (
        // 처리방침 보유 기간: 끝난 요청의 손님 글·사진은 서버가 보내지 않는다
        <p className="mt-2 rounded-control bg-ink-50 px-3 py-2.5 text-sub text-ink-600">
          끝난 요청이라 손님이 쓴 내용과 사진은 보이지 않아요
        </p>
      ) : null}
      {/* 손님이 고른 뒤에는 마감 시각이 필요 없어 할 일 한 줄로 바꾼다 */}
      {view.state === "CHOSEN_ME" ? null : (
        <p className="mt-2 text-caption text-ink-600">견적 마감 {view.deadline}</p>
      )}

      {view.quote ? (
        <div className="mt-3 rounded-control bg-ink-50 px-3 py-2 text-sub text-ink-900">
          보낸 견적 {view.quote.total.toLocaleString("ko-KR")}원 · {view.quote.similarityLabel}
          {view.quote.edited ? <span className="text-ink-400"> · 고침</span> : null}
        </div>
      ) : null}
      {view.state === "CHOSEN_ME" ? (
        // 고른 뒤: 손님이 "이 견적으로 예약하기"를 하면 주문 탭에 예약신청으로 들어온다(기획 I-01)
        <p className="mt-2 text-sub font-semibold text-ink-900">
          {view.orderId
            ? "손님이 이 견적으로 예약을 신청했어요. 주문에서 예약을 확인해 주세요"
            : "손님과 채팅으로 디자인·픽업 시간을 정해 주세요. 손님이 예약하면 주문으로 들어와요"}
        </p>
      ) : null}
      {view.state === "CHOSEN_ME" && view.orderId ? (
        <Button
          block
          className="mt-3"
          onClick={() => navigate(ROUTES.STORE_DETAIL_ORDERS_DETAIL(storeId, view.orderId!))}
        >
          예약 보기
        </Button>
      ) : null}
      {error ? <p className="mt-2 text-caption font-semibold text-brand-ink">{error}</p> : null}

      {view.canEdit ? (
        view.quote || view.state === "DECLINED" ? (
          <Button variant="secondary" block className="mt-3" onClick={() => setSendOpen(true)}>
            {view.quote ? "견적 고치기" : "견적 보내기"}
          </Button>
        ) : (
          <ButtonPair className="mt-3" primaryWeight={2}>
            <Button variant="secondary" onClick={() => setDeclineOpen(true)}>
              어려워요
            </Button>
            <Button onClick={() => setSendOpen(true)}>견적 보내기</Button>
          </ButtonPair>
        )
      ) : null}

      {sendOpen ? (
        <QuoteSendSheet
          storeId={storeId}
          view={view}
          open={sendOpen}
          onClose={() => setSendOpen(false)}
        />
      ) : null}
      <BottomSheet
        open={declineOpen}
        onClose={() => setDeclineOpen(false)}
        title="어려운 이유를 골라 주세요"
        description="손님에게는 “이번 요청은 어렵대요”로만 보여요"
      >
        <div className="flex flex-col">
          {DECLINE.map((d) => (
            <button
              key={d.value}
              type="button"
              disabled={declining}
              onClick={() => void onDecline(d.value)}
              className="h-12 border-b border-ink-100 text-left text-body text-ink-900 last:border-b-0"
            >
              {d.label}
            </button>
          ))}
        </div>
      </BottomSheet>
      {viewer !== null ? (
        <div className={CHAT_NO_REPLAY}>
          <ImageLightbox
            images={view.photoUrls}
            initialIndex={viewer}
            alt="참고 사진"
            onClose={() => setViewer(null)}
            onSave={phoneImageSaver()}
          />
        </div>
      ) : null}
    </div>
  );
}
