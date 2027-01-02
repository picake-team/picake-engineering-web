"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useProductDetail } from "@/apps/web-user/features/product/hooks/queries/useProductDetail";
import { SalesStatus, type Product } from "@/apps/web-user/features/product/types/product.type";
import { useProductReviews } from "@/apps/web-user/features/review/hooks/queries/useProductReviews";
import { useAddProductLike } from "@/apps/web-user/features/like/hooks/mutations/useAddProductLike";
import { useRemoveProductLike } from "@/apps/web-user/features/like/hooks/mutations/useRemoveProductLike";
import { ProductDetailImageGallerySection } from "@/apps/web-user/features/product/components/sections/ProductDetailImageGallerySection";
import { ProductDetailInfoSection } from "@/apps/web-user/features/product/components/sections/ProductDetailInfoSection";
import { ProductDetailDescriptionSection } from "@/apps/web-user/features/product/components/sections/ProductDetailDescriptionSection";
import { ProductDetailInformationNoticeSection } from "@/apps/web-user/features/product/components/sections/ProductDetailInformationNoticeSection";
import { ProductDetailReviewSection } from "@/apps/web-user/features/product/components/sections/ProductDetailReviewSection";
import { Tabs } from "@/apps/web-user/common/components/tabs/Tabs";
import {
  ProductDetailSizeOptionSection,
  hasSizeOrOptionInfo,
} from "@/apps/web-user/features/product/components/sections/ProductDetailSizeOptionSection";
import { Icon } from "@/apps/web-user/common/components/icons";
import { LikePop } from "@/apps/web-user/common/components/motion/LikePop";
import { usePresence } from "@/apps/web-user/common/hooks/usePresence";
import { BOTTOM_SHEET_EXIT_MS } from "@/apps/web-user/common/components/bottom-sheets/BottomSheet";
import { Button } from "@/apps/web-user/common/components/buttons/Button";
import { ButtonLink } from "@/apps/web-user/common/components/buttons/ButtonLink";
import {
  ReservationBottomSheet,
  preloadReservationBottomSheet,
} from "@/apps/web-user/features/product/components/sections/reservation-bottom-sheet";
import { ProductDetailSkeleton } from "@/apps/web-user/common/components/skeleton/ProductDetailSkeleton";
import { useStoreDetail } from "@/apps/web-user/features/store/hooks/queries/useStoreDetail";
import { useStoreLinkVisit } from "@/apps/web-user/features/store/hooks/useStoreLinkVisit";
import { useStoreVisit } from "@/apps/web-user/features/store/hooks/useStoreVisit";
import { recordStoreVisit } from "@/apps/web-user/features/store/utils/store-visit.util";
import { StoreInquiryFab } from "@/apps/web-user/features/store/components/StoreInquiryFab";
import { buildQuoteNewHref } from "@/apps/web-user/features/quote/utils/quote-href.util";
import { useAuthStore } from "@/apps/web-user/common/store/auth.store";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import { useLoginSheetStore } from "@/apps/web-user/common/store/login-sheet.store";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import {
  takeReservationDraft,
  type ReservationDraft,
} from "@/apps/web-user/features/product/utils/reservation-draft.util";
import { readProductEntryPoint } from "@/apps/web-user/features/product/utils/product-entry-point.util";
import {
  bookingToDraft,
  readBookingLink,
  resolveBooking,
  withoutBooking,
} from "@/apps/web-user/features/product/utils/booking-link.util";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import type { ProductTabName } from "@/apps/web-user/common/types/analytics.type";

/** 탭 id → 텍소노미 tab_name 매핑 */
const TAB_NAME_MAP: Record<string, ProductTabName> = {
  detail: "detail",
  // 탭 이름은 '사이즈·옵션'으로 바뀌었지만 분석 이벤트 값은 이어서 보려고 그대로 둔다
  "size-flavor": "size_taste",
  review: "review",
  notice: "info",
};

interface ProductDetailScreenProps {
  productId: string;
  /** 서버가 미리 받은 상품(로그인 없이). 하트 등 내 정보는 새로 받은 뒤에 맞춘다 */
  initialProduct?: Product;
}

export default function ProductDetailScreen({
  productId,
  initialProduct,
}: ProductDetailScreenProps) {
  // 상품 상세로 온 곳(목록이 주소에 붙여 준다)
  const search = useSearchParams().toString();
  const entryPoint = readProductEntryPoint(search);
  // AI가 예약 내용을 채워 준 주소인지(기획 I-110)
  const [bookingLink] = useState(() => readBookingLink(new URLSearchParams(search)));
  const { data, isLoading, isPlaceholderData } = useProductDetail(productId, initialProduct);
  const { data: reviewData } = useProductReviews({ productId, silentError: true });
  const { mutate: addLike, isPending: isAddingLike } = useAddProductLike();
  const { mutate: removeLike, isPending: isRemovingLike } = useRemoveProductLike();
  // 예약 바텀시트 캘린더에서 휴무일 disable + 영업시간 노출용 영업 캘린더
  const { data: storeDetail, isFetched: isStoreFetched } = useStoreDetail(
    data?.storeId ?? "",
    undefined,
    { silentError: true },
  );
  // 사장님이 보낸 상품 링크(?from=link)로 왔으면 그 가게 방문으로 남긴다(I-45)
  useStoreLinkVisit(data?.storeId);
  // 사장님 통계 "상품 조회"(I-119)
  useStoreVisit(data?.storeId, { id: productId, entryPoint });

  const [isLiked, setIsLiked] = useState(false);
  const isLikeLoading = isAddingLike || isRemovingLike;

  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  // 닫힌 뒤에도 내려가는 움직임이 끝날 때까지 예약 창을 그려 둔다
  const reservationSheet = usePresence(isBottomSheetOpen, BOTTOM_SHEET_EXIT_MS, null);
  const { isAuthenticated } = useAuthStore();
  const openLoginSheet = useLoginSheetStore((s) => s.openLoginSheet);
  const showAlert = useAlertStore((s) => s.showAlert);

  // 로그인 없이도 예약 창을 연다. 다 고르고 "로그인하고 예약신청"을 누를 때 로그인한다(I-59 A)
  // 판매중지 상품은 목록에 그대로 두되(11-15 운영자) 예약 버튼을 막아 끝에서 막히지 않게 한다
  const isSalesStopped = data?.salesStatus === SalesStatus.DISABLE;
  // 견적 받기 상품(기획 I-01): 예약신청 대신 이 가게에만 견적 요청
  const isQuote = data?.orderMethod === "QUOTE";

  const handleReservationClick = () => {
    if (!data || isSalesStopped) return;
    trackEvent("engage_reservation", { product_id: productId, store_id: data.storeId });
    recordStoreVisit(data.storeId, { kind: "REQUEST_START" });
    setIsBottomSheetOpen(true);
  };

  // 로그인·가입을 다녀왔으면 그 전에 고른 내용으로 예약 창을 다시 연다(사장님이 그사이 옵션을 바꿨으면 버림)
  const [resumeDraft, setResumeDraft] = useState<ReservationDraft | null>(null);
  const checkedDraftRef = useRef(false);
  const optionsVersion = data?.optionsVersion;
  useEffect(() => {
    // 서버가 미리 받은 값(placeholder, 최대 5분 캐시)이 아니라 새로 받은 상품으로 판단한다
    if (
      !isAuthenticated ||
      bookingLink ||
      optionsVersion === undefined ||
      isPlaceholderData ||
      checkedDraftRef.current
    )
      return;
    checkedDraftRef.current = true;
    void takeReservationDraft(productId).then((draft) => {
      // 판매중지·견적 받기 상품이면 예약 창을 다시 열지 않는다(로그인하는 사이 사장님이 바꿨을 수 있음)
      if (!draft || draft.optionsVersion !== optionsVersion || isSalesStopped || isQuote) return;
      setResumeDraft(draft);
      setIsBottomSheetOpen(true);
    });
  }, [
    isAuthenticated,
    optionsVersion,
    productId,
    isSalesStopped,
    isQuote,
    isPlaceholderData,
    bookingLink,
  ]);

  // 채워 온 예약 내용으로 예약 창을 연다. 새로 받은 상품·영업시간으로 다시 보고, 주소에서는 내용을 지운다
  // (새로 고쳐도 다시 열리지 않게). 동의와 예약신청은 손님이 누른다
  useEffect(() => {
    if (!bookingLink || !data || isPlaceholderData || !isStoreFetched || checkedDraftRef.current)
      return;
    checkedDraftRef.current = true;
    const rest = withoutBooking(new URLSearchParams(window.location.search));
    window.history.replaceState(null, "", `${PATHS.PRODUCT.DETAIL(productId)}${rest}`);
    if (isSalesStopped || isQuote) {
      showAlert({
        type: "warning",
        title: "예약 창을 열 수 없어요",
        message: isSalesStopped
          ? "지금은 판매를 멈춘 상품이에요."
          : "지금은 견적을 받아 주문하는 상품이에요.",
      });
      return;
    }
    recordStoreVisit(data.storeId, { kind: "REQUEST_START" });
    setResumeDraft(
      bookingToDraft(resolveBooking(bookingLink, data, storeDetail?.businessCalendar), data),
    );
    setIsBottomSheetOpen(true);
  }, [
    bookingLink,
    data,
    isPlaceholderData,
    isStoreFetched,
    storeDetail,
    isSalesStopped,
    isQuote,
    productId,
  ]);

  // 예약 창을 연 사이 사장님이 견적 받기로 바꿨으면(새로 받은 값) 창을 닫는다 — 아래 버튼도 견적으로 바뀐다
  useEffect(() => {
    if (isQuote) setIsBottomSheetOpen(false);
  }, [isQuote]);

  /**
   * 예약 시트 청크는 초기 렌더 경로에서 빼되(아래 조건부 렌더),
   * 브라우저가 한가할 때 미리 받아둬 "예약하기"를 눌렀을 때 지연이 없도록 한다.
   */
  useEffect(() => {
    const idle = window.requestIdleCallback;
    if (typeof idle === "function") {
      const id = idle(() => preloadReservationBottomSheet());
      return () => window.cancelIdleCallback?.(id);
    }
    // requestIdleCallback 미지원(iOS Safari 16.3 이하) 대비
    const timer = window.setTimeout(preloadReservationBottomSheet, 2000);
    return () => window.clearTimeout(timer);
  }, []);

  // 상품 상세 페이지 노출
  const storeId = data?.storeId;
  useEffect(() => {
    if (!storeId) return;
    trackEvent("view_product_detail", {
      product_id: productId,
      store_id: storeId,
      entry_point: entryPoint,
    });
  }, [storeId, productId, entryPoint]);

  // 서버에서 isLiked 값이 변경되면 로컬 상태 동기화
  useEffect(() => {
    // 서버가 미리 받은 상품은 로그인 없이 받은 것이라 하트 상태는 새로 받은 뒤에 맞춘다
    if (!isPlaceholderData && data?.isLiked !== undefined && data?.isLiked !== null) {
      setIsLiked(data.isLiked);
    }
  }, [data?.isLiked, isPlaceholderData]);

  const handleLikeToggle = () => {
    if (!isAuthenticated) {
      openLoginSheet("like_button");
      return;
    }
    if (isLikeLoading || isPlaceholderData) return;

    // 낙관적 업데이트
    setIsLiked(!isLiked);

    if (isLiked) {
      removeLike(productId, {
        onError: () => setIsLiked(true),
      });
    } else {
      addLike(productId, {
        onError: () => setIsLiked(false),
      });
    }
  };

  if (isLoading) {
    return <ProductDetailSkeleton />;
  }

  if (!data) {
    return (
      <div className="w-full mx-auto px-5 py-6 text-center text-gray-500">
        상품 정보를 불러오지 못했어요.
      </div>
    );
  }

  return (
    // 아래 여백: 버튼 줄(72px) + 떠 있는 문의 버튼(48px, 위 12px) + 12px
    <div className="pb-[144px]">
      {/* 이미지 갤러리 */}
      <ProductDetailImageGallerySection images={data.images} productName={data.name} />
      {/* 상품 정보 */}
      <ProductDetailInfoSection product={data} />

      {/* 탭 영역 */}
      <Tabs
        defaultTab="detail"
        scrollOnSelect
        swipeable
        onTabChange={(tabId) => {
          const tabName = TAB_NAME_MAP[tabId];
          if (tabName) trackEvent("engage_product_tab_menu", { tab_name: tabName });
        }}
        tabs={[
          {
            id: "detail",
            label: "상세정보",
            content: (
              <ProductDetailDescriptionSection
                detailDescription={data.detailDescription}
                storeProductGuide={data.storeProductGuide}
              />
            ),
          },
          // 사이즈도 고르는 옵션도 없는 상품은 누르면 빈 화면이라 탭을 그리지 않는다
          ...(hasSizeOrOptionInfo(data.cakeSizeOptions, data.customOptions)
            ? [
                {
                  id: "size-flavor",
                  label: "사이즈·옵션",
                  content: (
                    <ProductDetailSizeOptionSection
                      salePrice={data.salePrice}
                      isQuote={isQuote}
                      cakeSizeOptions={data.cakeSizeOptions}
                      customOptions={data.customOptions}
                    />
                  ),
                },
              ]
            : []),
          {
            id: "review",
            label: `후기 ${reviewData?.meta.totalItems ?? 0}`,
            content: <ProductDetailReviewSection productId={productId} />,
          },
          {
            id: "notice",
            label: "이용안내",
            content: <ProductDetailInformationNoticeSection product={data} />,
          },
        ]}
      />

      {/* 예약하기, 좋아요 - 하단 고정 */}
      <div className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-[638px] bg-white border-gray-200 flex flex-col shadow-[0_-4px_12px_-4px_rgba(0,0,0,0.16)]">
        <div className="flex items-center gap-[16px] px-[20px] py-[10px]">
          <button
            type="button"
            onClick={handleLikeToggle}
            disabled={isLikeLoading}
            aria-label={`${isLiked ? "저장 취소" : "저장"} ${data.likeCount}`}
            className={`flex flex-col items-center justify-center w-[40px] h-[40px] ${isLikeLoading ? "opacity-50" : ""}`}
          >
            <LikePop liked={isLiked}>
              <Icon
                name={isLiked ? "favoriteFilled" : "favorite"}
                width={24}
                height={24}
                className={isLiked ? "text-primary" : "text-gray-500"}
              />
            </LikePop>
            <span className="text-xs text-gray-900 font-bold">{data.likeCount}</span>
          </button>
          <span className="flex-1">
            {isSalesStopped ? (
              <Button disabled>판매중지된 상품이에요</Button>
            ) : isQuote ? (
              // 견적 받기 상품(기획 I-01): 이 가게에만, 이 상품 사진으로 요청서를 연다.
              // 들어온 곳은 요청서 단계 이벤트(view_quote_step entry_point "product")로 센다
              <ButtonLink
                href={buildQuoteNewHref("PRODUCT", {
                  storeId: data.storeId,
                  name: data.storeName,
                  only: 1,
                  productId: data.id,
                  productName: data.name,
                  photo: data.images[0],
                })}
                onClick={() => recordStoreVisit(data.storeId, { kind: "REQUEST_START" })}
              >
                이 디자인으로 견적 받기
              </ButtonLink>
            ) : (
              // 모든 상품이 예약신청 → 판매자 확인 순서로 진행되므로 문구를 통일
              <Button
                onClick={handleReservationClick}
                onMouseEnter={preloadReservationBottomSheet}
                onTouchStart={preloadReservationBottomSheet}
              >
                예약신청
              </Button>
            )}
          </span>
        </div>
      </div>

      {/* 떠 있는 문의 버튼(기획 I-01): 아래 버튼 줄(72px) 위로 12px. 예약 창이 열리면 숨긴다 */}
      <StoreInquiryFab
        store={storeDetail}
        productId={data.id}
        bottom="84px"
        hidden={reservationSheet.present}
      />

      {/* 예약 바텀시트 — 열릴 때만 마운트해 상세 진입 시 청크 선다운로드를 막는다(닫힐 때는 내려간 뒤 뺀다) */}
      {reservationSheet.present && (
        <ReservationBottomSheet
          isOpen={isBottomSheetOpen}
          productId={productId}
          price={data.salePrice}
          cakeTitle={data.name}
          cakeImageUrl={data.images[0] ?? ""}
          cakeImages={data.images}
          cakeSizeOptions={data.cakeSizeOptions}
          customOptions={data.customOptions}
          optionsVersion={data.optionsVersion}
          productNoticeProducer={data.productNoticeProducer}
          productNoticeAddress={data.productNoticeAddress}
          storeName={data.storeName}
          storeId={data.storeId}
          entryPoint={entryPoint}
          pickupAddress={data.pickupAddress}
          pickupRoadAddress={data.pickupRoadAddress}
          pickupDetailAddress={data.pickupDetailAddress}
          pickupZonecode={data.pickupZonecode}
          pickupLatitude={data.pickupLatitude}
          pickupLongitude={data.pickupLongitude}
          businessCalendar={storeDetail?.businessCalendar}
          refundCancellationPolicy={data.storeRefundCancellationPolicy}
          initialDraft={resumeDraft}
          onClose={() => {
            setIsBottomSheetOpen(false);
            setResumeDraft(null);
          }}
        />
      )}
    </div>
  );
}
