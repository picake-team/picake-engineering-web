import { useEffect, useMemo, useRef, useState } from "react";
import { OptionsFieldKey, OrderItem, ViewType } from "./types";
import {
  CakeSizeOption,
  CustomOption,
  VisibleStatus,
} from "@/apps/web-user/features/product/types/product.type";
import {
  calculateItemPrice,
  calculateOptionsPrice,
  findMissingRequiredOption,
  getVisibleCustomOptions,
  type OptionSelection,
  type OptionSelections,
} from "@/apps/web-user/features/product/utils/custom-option.util";
import { buildOrderItem } from "@/apps/web-user/features/product/utils/booking-link.util";
import { useMypageProfile } from "@/apps/web-user/features/mypage/hooks/queries/useMypageProfile";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import type { ReservationDraft } from "@/apps/web-user/features/product/utils/reservation-draft.util";

interface UseReservationBottomSheetProps {
  isOpen: boolean;
  productId: string;
  price: number;
  cakeSizeOptions?: CakeSizeOption[];
  customOptions?: CustomOption[];
  /** 로그인 전에 고른 내용. 있으면 열 때 그대로 채우고 예약 확인 화면부터 보인다 */
  initialDraft?: ReservationDraft | null;
  onClose: () => void;
}

/**
 * 예약 바텀시트 로직을 관리하는 커스텀 훅
 *
 * 플로우: options(옵션선택) -> calendar(날짜선택) -> confirm(예약 확인)
 * - options: 픽업날짜, 사이즈, 추가 옵션(맛 등, 판매자 설정 순서), 요청사항 선택
 * - calendar: 날짜와 시간 선택 (TimePicker 포함)
 * - confirm: 선택한 상품 목록 확인, 수량 조절, 상품 추가/삭제
 */
export function useReservationBottomSheet({
  isOpen,
  productId,
  price,
  cakeSizeOptions,
  customOptions,
  initialDraft,
  onClose,
}: UseReservationBottomSheetProps) {
  // 구매자에게는 노출 중인 옵션만 보여준다 (서버도 걸러 주지만 한 번 더)
  const sizeOptions = useMemo(
    () => (cakeSizeOptions ?? []).filter((option) => option.visible === VisibleStatus.ENABLE),
    [cakeSizeOptions],
  );
  const visibleCustomOptions = useMemo(
    () => getVisibleCustomOptions(customOptions),
    [customOptions],
  );

  // ========================================
  // 뷰 상태 관리
  // ========================================
  const [view, setView] = useState<ViewType>("options");

  // 옵션 선택 화면에 머무른 시간 측정용 (request_option_complete의 duration_ms)
  const optionsViewEnteredAtRef = useRef<number | null>(null);
  useEffect(() => {
    if (view === "options") {
      optionsViewEnteredAtRef.current = Date.now();
    }
  }, [view]);

  // 주문 확인 화면 view 이벤트 (재진입 포함, 화면에 노출될 때마다 전송)
  useEffect(() => {
    if (isOpen && view === "confirm") {
      trackEvent("view_order_confirm");
    }
  }, [isOpen, view]);

  // ========================================
  // 날짜/시간 선택 상태
  // - selectedDate: 최종 선택된 날짜+시간
  // - tempSelectedDate/Time: 캘린더에서 임시 선택 중인 값
  // ========================================
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [tempSelectedDate, setTempSelectedDate] = useState<Date | null>(null);
  const [tempSelectedTime, setTempSelectedTime] = useState<Date | null>(null);

  // ========================================
  // 주문 상품 목록 관리
  // - orderItems: 확정된 주문 상품 배열
  // - editingIndex: 수정 중인 상품의 인덱스 (null이면 새 상품 추가 모드)
  // - isAddingFromConfirm: confirm 화면에서 추가/수정으로 진입했는지
  // ========================================
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isAddingFromConfirm, setIsAddingFromConfirm] = useState(false);
  const [isEditingFromConfirm, setIsEditingFromConfirm] = useState(false);
  // 0 날짜를 안 고름, 1 처음 고른 직후, 2 이상 그 뒤(달력을 다시 열었거나 날짜를 바꿈)
  const [dateSelectionSignal, setDateSelectionSignal] = useState(0);

  // ========================================
  // 현재 편집 중인 상품 옵션
  // (options 뷰에서 사용자가 선택하는 값들)
  // ========================================
  const [pickedSizeId, setSelectedSizeId] = useState("");
  // 사이즈가 하나뿐이면 고를 것이 없으니 골라 둔 것으로 본다(운영자 2027-01-02). 칸은 그대로 보여 무엇을 사는지 알게 한다
  const selectedSizeId = pickedSizeId || (sizeOptions.length === 1 ? sizeOptions[0].id : "");
  const [selections, setSelections] = useState<OptionSelections>({});
  const [requestMessage, setRequestMessage] = useState("");
  // 새로 담을 수량. 늘 1개이고, 수량까지 정해 준 주소(AI)로 열면 그 수량
  const [newItemQuantity, setNewItemQuantity] = useState(1);
  // '선택완료'를 눌렀는데 비어 있는 항목이 있으면 오류 표시 + 해당 위치로 스크롤
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [invalidFieldSignal, setInvalidFieldSignal] = useState(0);

  // ========================================
  // 모달 상태 관리
  // - isCancelModalOpen: 작성 취소 확인 모달
  // - isDeleteModalOpen: 상품 삭제 확인 모달
  // ========================================
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDateChangeModalOpen, setIsDateChangeModalOpen] = useState(false);
  const [deleteTargetIndex, setDeleteTargetIndex] = useState<number | null>(null);

  // ========================================
  // 예약자 정보 (confirm 단계에서 입력 — 시트 열릴 때 사용자 정보로 1회 prefill)
  // ========================================
  const { data: profile } = useMypageProfile();
  const [reserverName, setReserverName] = useState("");
  const [reserverPhone, setReserverPhone] = useState("");
  const hasPrefilledReserverRef = useRef(false);
  // 이미 채운 로그인 전 내용(같은 내용으로 두 번 채우지 않게)
  const restoredDraftRef = useRef<ReservationDraft | null>(null);

  // ========================================
  // 필수 동의 상태 (confirm 단계)
  // ========================================
  const [agreePayment, setAgreePayment] = useState(false);
  const [agreeRefund, setAgreeRefund] = useState(false);
  const [agreeOptionChange, setAgreeOptionChange] = useState(false);
  const allAgreed = agreePayment && agreeRefund && agreeOptionChange;
  const handleToggleAllAgreements = (next: boolean) => {
    setAgreePayment(next);
    setAgreeRefund(next);
    setAgreeOptionChange(next);
  };

  // 바텀시트가 닫힐 때 모든 상태 초기화
  useEffect(() => {
    if (!isOpen) {
      setView("options");
      setSelectedDate(null);
      setTempSelectedDate(null);
      setTempSelectedTime(null);
      setOrderItems([]);
      setEditingIndex(null);
      setSelectedSizeId("");
      setSelections({});
      setRequestMessage("");
      setNewItemQuantity(1);
      setShowValidationErrors(false);
      setIsAddingFromConfirm(false);
      setIsEditingFromConfirm(false);
      setDateSelectionSignal(0);
      setReserverName("");
      setReserverPhone("");
      hasPrefilledReserverRef.current = false;
      setAgreePayment(false);
      setAgreeRefund(false);
      setAgreeOptionChange(false);
      restoredDraftRef.current = null;
    }
  }, [isOpen]);

  // 로그인 전에 고른 내용으로 다시 열기(고른 다음에 로그인, I-59). 예약자 칸이 비어 있으면 아래에서 가입 정보로 채운다
  useEffect(() => {
    if (!isOpen || !initialDraft || restoredDraftRef.current === initialDraft) return;
    restoredDraftRef.current = initialDraft;
    setSelectedDate(initialDraft.selectedDate ? new Date(initialDraft.selectedDate) : null);
    setOrderItems(initialDraft.orderItems);
    setAgreePayment(initialDraft.agreements.payment);
    setAgreeRefund(initialDraft.agreements.refund);
    setAgreeOptionChange(initialDraft.agreements.optionChange);
    if (initialDraft.reserverName.trim() || initialDraft.reserverPhone.trim()) {
      // 적어 둔 칸은 그대로 두고, 빈 칸만 아래에서 가입 정보로 채운다(이름만 적고 로그인하면 번호가 비던 것)
      setReserverName(initialDraft.reserverName);
      setReserverPhone(initialDraft.reserverPhone);
    }
    const { openItem } = initialDraft;
    if (openItem) {
      setSelectedSizeId(openItem.sizeId);
      setSelections(openItem.selections);
      setRequestMessage(openItem.requestMessage);
      setNewItemQuantity(openItem.quantity);
    }
    setView(initialDraft.orderItems.length > 0 ? "confirm" : "options");
  }, [isOpen, initialDraft]);

  /** 지금 고른 내용을 로그인 전에 남겨 둘 모양으로 */
  const buildDraft = (optionsVersion: number): ReservationDraft => ({
    productId,
    optionsVersion,
    savedAt: Date.now(),
    selectedDate: selectedDate ? selectedDate.toISOString() : null,
    orderItems,
    reserverName,
    reserverPhone,
    agreements: { payment: agreePayment, refund: agreeRefund, optionChange: agreeOptionChange },
  });

  // 시트 열릴 때 사용자 정보로 예약자명/번호 1회 prefill — 비어 있는 칸만
  useEffect(() => {
    if (!isOpen || !profile || hasPrefilledReserverRef.current) return;
    hasPrefilledReserverRef.current = true;
    setReserverName((prev) => (prev.trim() ? prev : (profile.name ?? "")));
    // 휴대폰 번호 모양일 때만 — 스토어 심사용 계정은 번호 칸이 휴대폰 번호가 아니라("REVIEW_ACCOUNT")
    // 그대로 채우면 예약신청이 늘 "올바른 휴대폰 번호가 아니에요"로 실패했다(11-16 검토)
    const phone = profile.phone ?? "";
    setReserverPhone((prev) => (prev.trim() ? prev : /^01\d{8,9}$/.test(phone) ? phone : ""));
  }, [isOpen, profile]);

  // 현재 편집 중인 옵션 상태 초기화
  const resetCurrentOptions = () => {
    setSelectedSizeId("");
    setSelections({});
    setRequestMessage("");
    setNewItemQuantity(1);
    setShowValidationErrors(false);
    setEditingIndex(null);
  };

  const setOptionSelection = (optionId: string, selection: OptionSelection) => {
    setSelections((prev) => ({ ...prev, [optionId]: selection }));
  };

  const selectedSizeOption = sizeOptions.find((option) => option.id === selectedSizeId);
  const missingRequiredOption = findMissingRequiredOption(visibleCustomOptions, selections);

  // 화면 순서대로 처음 비어 있는 필수 항목
  const firstInvalidField: OptionsFieldKey | null = !selectedDate
    ? "date"
    : sizeOptions.length > 0 && !selectedSizeOption
      ? "size"
      : missingRequiredOption
        ? `option:${missingRequiredOption.id}`
        : null;

  // 캘린더 뷰로 전환하고 임시 날짜/시간 세팅
  const openCalendar = () => {
    setTempSelectedDate(selectedDate);
    if (selectedDate) {
      const time = new Date();
      time.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
      setTempSelectedTime(time);
    } else {
      setTempSelectedTime(null);
    }
    setDateSelectionSignal((prev) => (prev > 0 ? prev + 1 : 0));
    setView("calendar");
  };

  const handleOpenCalendar = () => {
    const shouldShowDateChangeModal =
      (isAddingFromConfirm && orderItems.length > 0) ||
      (isEditingFromConfirm && orderItems.length > 1);
    if (shouldShowDateChangeModal) {
      setIsDateChangeModalOpen(true);
      return;
    }
    openCalendar();
  };

  // 날짜 변경 확인 모달 → 확인
  const handleDateChangeConfirm = () => {
    setIsDateChangeModalOpen(false);
    openCalendar();
  };

  // 날짜 변경 확인 모달 → 변경취소
  const handleDateChangeCancel = () => {
    setIsDateChangeModalOpen(false);
  };

  // 캘린더에서 선택한 날짜/시간 확정
  const handleCalendarConfirm = () => {
    let nextSelectedDate: Date | null = tempSelectedDate;

    if (tempSelectedDate && tempSelectedTime) {
      const combined = new Date(tempSelectedDate);
      combined.setHours(tempSelectedTime.getHours(), tempSelectedTime.getMinutes(), 0, 0);
      nextSelectedDate = combined;
    }
    const prevTime = selectedDate?.getTime();
    const nextTime = nextSelectedDate?.getTime();
    const hasChanged = prevTime !== nextTime;

    if (hasChanged) {
      setSelectedDate(nextSelectedDate);
      setDateSelectionSignal((prev) => prev + 1);
    } else {
      setSelectedDate(nextSelectedDate);
    }

    setView("options");
  };

  // 작성 취소 확인 모달 오픈
  const handleCancelClick = () => {
    setIsCancelModalOpen(true);
  };

  // 작성 취소 확정 처리
  const handleConfirmCancel = () => {
    setIsCancelModalOpen(false);
    if (isAddingFromConfirm || isEditingFromConfirm) {
      setView("confirm");
      setIsAddingFromConfirm(false);
      setIsEditingFromConfirm(false);
      return;
    }
    setView("options");
    onClose();
  };

  // 바텀시트 닫기 (X버튼, 배경 클릭, ESC) → 취소 모달 표시
  const handleClose = () => {
    setIsCancelModalOpen(true);
  };

  // 현재 옵션을 주문 목록에 추가하고 확인 뷰로 이동
  const handleGoToConfirm = () => {
    const durationMs = optionsViewEnteredAtRef.current
      ? Date.now() - optionsViewEnteredAtRef.current
      : 0;
    if (firstInvalidField) {
      setShowValidationErrors(true);
      setInvalidFieldSignal((prev) => prev + 1);
      return;
    }
    trackEvent("request_option_complete", { duration_ms: durationMs, product_id: productId });

    const newItem = buildOrderItem({
      size: selectedSizeOption,
      options: visibleCustomOptions,
      selections,
      requestMessage,
      quantity: newItemQuantity,
    });

    if (editingIndex !== null) {
      setOrderItems((prev) =>
        prev.map((item, i) =>
          i === editingIndex ? { ...newItem, quantity: item.quantity } : item,
        ),
      );
    } else {
      setOrderItems((prev) => [...prev, newItem]);
    }

    resetCurrentOptions();
    setIsAddingFromConfirm(false);
    setIsEditingFromConfirm(false);
    setView("confirm");
  };

  // 주문 수량 증감 처리
  const handleQuantityChange = (index: number, delta: number) => {
    setOrderItems((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item,
      ),
    );
  };

  // 삭제 확인 모달 오픈
  const handleDeleteClick = (index: number) => {
    trackEvent("engage_delete_product", { product_id: productId });
    setDeleteTargetIndex(index);
    setIsDeleteModalOpen(true);
  };

  // 삭제 확정 처리
  const handleConfirmDelete = () => {
    if (deleteTargetIndex !== null) {
      setOrderItems((prev) => prev.filter((_, i) => i !== deleteTargetIndex));
    }
    setIsDeleteModalOpen(false);
    setDeleteTargetIndex(null);
  };

  // 특정 상품 편집 모드로 전환
  const handleEditItem = (index: number) => {
    trackEvent("engage_edit_option");
    const item = orderItems[index];
    setSelectedSizeId(item.sizeId);
    // 편집 시 기존 선택값(사진 File 포함) 복원
    setSelections(item.selections);
    setRequestMessage(item.requestMessage);
    setShowValidationErrors(false);
    setEditingIndex(index);
    setIsAddingFromConfirm(false);
    setIsEditingFromConfirm(true);
    setView("options");
  };

  // 새 상품 추가 모드로 전환
  const handleAddNewItem = () => {
    trackEvent("engage_add_product");
    resetCurrentOptions();
    setIsAddingFromConfirm(true);
    setIsEditingFromConfirm(false);
    setView("options");
    setDateSelectionSignal(0);
  };

  // 날짜/시간 표시용 포맷팅
  const formatDateTime = (date: Date | null) => {
    if (!date) return "";
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const dayNames = ["일", "월", "화", "수", "목", "금", "토"];
    const dayOfWeek = dayNames[date.getDay()];
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const period = hours >= 12 ? "오후" : "오전";
    const displayHours = hours > 12 ? hours - 12 : hours === 0 ? 12 : hours;
    return `${year}.${month}.${day}(${dayOfWeek}) · ${period} ${displayHours}:${minutes
      .toString()
      .padStart(2, "0")}`;
  };

  /** 담은 상품 1개 가격 (서버 itemPrice와 같은 계산) */
  const getItemPrice = (item: OrderItem) =>
    calculateItemPrice({
      basePrice: price,
      sizePrice: item.sizePrice,
      optionsPrice: item.optionsPrice,
    });

  const totalQuantity = orderItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = orderItems.reduce((sum, item) => sum + getItemPrice(item) * item.quantity, 0);

  // 현재 선택 중인 옵션의 가격 계산 (options 뷰에서 사용)
  const currentOptionPrice =
    newItemQuantity *
    calculateItemPrice({
      basePrice: price,
      sizePrice: selectedSizeOption?.price,
      optionsPrice: calculateOptionsPrice(visibleCustomOptions, selections, selectedSizeOption?.id),
    });

  const isCalendarValid = tempSelectedDate && tempSelectedTime;

  return {
    // View
    view,
    setView,

    // Date & Time
    selectedDate,
    tempSelectedDate,
    setTempSelectedDate,
    tempSelectedTime,
    setTempSelectedTime,

    // Options
    sizeOptions,
    visibleCustomOptions,
    selectedSizeId,
    setSelectedSizeId,
    selections,
    setOptionSelection,
    requestMessage,
    setRequestMessage,
    showValidationErrors,
    firstInvalidField,
    invalidFieldSignal,

    // Reserver Info
    reserverName,
    setReserverName,
    reserverPhone,
    setReserverPhone,

    // Agreements
    agreePayment,
    setAgreePayment,
    agreeRefund,
    setAgreeRefund,
    agreeOptionChange,
    setAgreeOptionChange,
    allAgreed,
    handleToggleAllAgreements,

    // Order Items
    orderItems,
    editingIndex,

    // Modals
    isCancelModalOpen,
    setIsCancelModalOpen,
    isDeleteModalOpen,
    setIsDeleteModalOpen,
    isDateChangeModalOpen,
    setIsDateChangeModalOpen,

    // Computed
    newItemQuantity,
    currentOptionPrice,
    getItemPrice,
    totalQuantity,
    totalPrice,
    isCalendarValid,
    isAddingFromConfirm,
    isEditingFromConfirm,
    dateSelectionSignal,
    formatDateTime,

    // 로그인 전에 남겨 둘 내용
    buildDraft,

    // Handlers
    handleOpenCalendar,
    handleCalendarConfirm,
    handleDateChangeConfirm,
    handleDateChangeCancel,
    handleCancelClick,
    handleConfirmCancel,
    handleClose,
    handleGoToConfirm,
    handleQuantityChange,
    handleDeleteClick,
    handleConfirmDelete,
    handleEditItem,
    handleAddNewItem,
  };
}
