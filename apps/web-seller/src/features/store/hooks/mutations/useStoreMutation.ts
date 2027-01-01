import { useNavigate } from "react-router-dom";
import { useLeaveAfterSave } from "@/apps/web-seller/common/hooks/useLeaveAfterSave";
import { useInMobileFrame } from "@/apps/web-seller/common/components/layouts/mobile-frame.context";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { storeApi } from "@/apps/web-seller/features/store/apis/store.api";
import { useAlertStore } from "@/apps/web-seller/common/store/alert.store";
import getApiMessage from "@/apps/web-seller/common/utils/getApiMessage";
import {
  CreateStoreRequestDto,
  StoreBusinessCalendarDto,
  StoreResponseDto,
  UpdateStoreRequestDto,
} from "@/apps/web-seller/features/store/types/store.dto";
import { ROUTES } from "@/apps/web-seller/common/constants/paths.constant";
import { storeQueryKeys } from "@/apps/web-seller/features/store/constants/storeQueryKeys.constant";
import {
  currentSellerSurface,
  trackSellerEvent,
} from "@/apps/web-seller/common/utils/analytics.util";

// 스토어 생성 뮤테이션
export function useCreateStore() {
  const { addAlert } = useAlertStore();
  const navigate = useNavigate();
  const inFrame = useInMobileFrame();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateStoreRequestDto) => storeApi.createStore(request),
    onSuccess: async (response) => {
      addAlert({
        severity: "success",
        message: "스토어를 만들었어요",
      });
      // 스토어 목록을 새로 받은 뒤 옮긴다: 서버가 예시 스토어를 지웠으니 옛 목록으로 첫 화면·메뉴를 그리지 않게
      await queryClient.invalidateQueries({ queryKey: storeQueryKeys.all });
      // 휴대폰: 첫 상품 등록·알림 안내가 있는 홈으로. PC: 영업 캘린더부터 정한다
      navigate(
        inFrame ? ROUTES.STORE_DETAIL_HOME(response.id) : ROUTES.STORE_DETAIL_CALENDAR(response.id),
        // 휴대폰: 뒤로를 눌러 스토어 만들기 화면으로 돌아오지 않게
        { replace: inFrame },
      );
    },
    onError: (error) => {
      addAlert({
        severity: "error",
        message: getApiMessage.error(error),
      });
    },
  });
}

/**
 * 예시 스토어 열기(가입 뒤 스토어를 만들기 전에 먼저 둘러보기). 열면 예시 스토어 홈으로 간다.
 * 시작 화면에서 부르므로 뒤로 가기로 시작 화면에 돌아오지 않게 바꿔 넣는다.
 */
export function useOpenDemoStore() {
  const { addAlert } = useAlertStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => storeApi.openDemoStore(),
    onSuccess: async (response) => {
      trackSellerEvent("success_demo_store_open", { surface: currentSellerSurface() });
      await queryClient.invalidateQueries({ queryKey: storeQueryKeys.all });
      navigate(ROUTES.STORE_DETAIL_HOME(response.id), { replace: true });
    },
    onError: (error) => {
      addAlert({ severity: "error", message: getApiMessage.error(error) });
      // 다른 기기에서 이미 스토어를 만들었으면(400) 목록을 새로 받아 첫 화면이 그 스토어로 옮긴다(12-22 검토)
      void queryClient.invalidateQueries({ queryKey: storeQueryKeys.lists() });
    },
  });
}

// 스토어 수정 뮤테이션
export function useUpdateStore() {
  const { addAlert } = useAlertStore();
  const leave = useLeaveAfterSave();
  const inFrame = useInMobileFrame();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ storeId, request }: { storeId: string; request: UpdateStoreRequestDto }) =>
      storeApi.updateStore(storeId, request),
    onSuccess: (_response, variables) => {
      addAlert({
        severity: "success",
        message: "스토어 정보를 저장했어요",
      });
      queryClient.invalidateQueries({ queryKey: storeQueryKeys.all });
      // 휴대폰: 들어온 곳(스토어 탭)으로 돌아간다. 상품·피드 저장과 같게 useLeaveAfterSave
      leave(
        inFrame
          ? ROUTES.STORE_DETAIL_MENU(variables.storeId)
          : ROUTES.STORE_DETAIL_HOME(variables.storeId),
      );
    },
    onError: (error) => {
      addAlert({
        severity: "error",
        message: getApiMessage.error(error),
      });
    },
  });
}

/** 모든 상품에 같은 안내 저장(PUT /store/:id/product-guide). 저장한 글을 바로 화면에 보인다 */
export function useUpdateProductGuide(storeId: string) {
  const { addAlert } = useAlertStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (productGuide: string) => storeApi.updateProductGuide(storeId, productGuide),
    onSuccess: (productGuide) => {
      queryClient.setQueryData<StoreResponseDto>(storeQueryKeys.detail(storeId), (store) =>
        store ? { ...store, productGuide } : store,
      );
      addAlert({
        severity: "success",
        message: productGuide ? "모든 상품에 안내를 넣었어요" : "안내를 지웠어요",
      });
    },
    onError: (error) => {
      addAlert({ severity: "error", message: getApiMessage.error(error) });
    },
  });
}

/** 스토어 영업 캘린더 저장 (PUT /store/:id/business-calendar) */
export function useUpdateStoreBusinessCalendar() {
  const { addAlert } = useAlertStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ storeId, request }: { storeId: string; request: StoreBusinessCalendarDto }) =>
      storeApi.updateBusinessCalendar(storeId, request),
    onSuccess: (_data, variables) => {
      addAlert({
        severity: "success",
        message: "영업시간을 저장했어요",
      });
      queryClient.invalidateQueries({ queryKey: storeQueryKeys.detail(variables.storeId) });
      queryClient.invalidateQueries({ queryKey: storeQueryKeys.all });
    },
    onError: (error: unknown) => {
      addAlert({
        severity: "error",
        message: getApiMessage.error(error),
        autoHideDuration: null,
      });
    },
  });
}

/** 네이버 플레이스 미리보기 (저장하지 않음) */
export function usePreviewNaverPlace() {
  const { addAlert } = useAlertStore();

  return useMutation({
    mutationFn: (url: string) => storeApi.previewNaverPlace(url),
    onError: (error: unknown) => {
      addAlert({
        severity: "error",
        message: getApiMessage.error(error),
      });
    },
  });
}

/** 스토어에 네이버 플레이스 연결 (PUT /store/:id/naver-place) */
export function useConnectNaverPlace() {
  const { addAlert } = useAlertStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ storeId, placeId }: { storeId: string; placeId: string }) =>
      storeApi.connectNaverPlace(storeId, placeId),
    onSuccess: (_data, variables) => {
      addAlert({
        severity: "success",
        message: "네이버 매장을 연결했어요",
      });
      queryClient.invalidateQueries({ queryKey: storeQueryKeys.detail(variables.storeId) });
    },
    onError: (error: unknown) => {
      addAlert({
        severity: "error",
        message: getApiMessage.error(error),
      });
    },
  });
}

/** 스토어의 네이버 플레이스 연결 해제 (DELETE /store/:id/naver-place) */
export function useDisconnectNaverPlace() {
  const { addAlert } = useAlertStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (storeId: string) => storeApi.disconnectNaverPlace(storeId),
    onSuccess: (_data, storeId) => {
      addAlert({
        severity: "success",
        message: "네이버 매장 연결을 끊었어요. 가져와 저장한 정보는 그대로예요",
      });
      queryClient.invalidateQueries({ queryKey: storeQueryKeys.detail(storeId) });
    },
    onError: (error: unknown) => {
      addAlert({
        severity: "error",
        message: getApiMessage.error(error),
      });
    },
  });
}
