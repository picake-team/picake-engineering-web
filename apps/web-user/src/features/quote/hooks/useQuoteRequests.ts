"use client";

import { designImageSrc, getDesign } from "@/apps/web-user/features/design/utils/design.util";
import type { ReserveQuoteBody } from "@/apps/web-user/features/quote/types/quote.type";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createRequestIdKeeper } from "@/apps/web-user/common/utils/request-id.util";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import getApiMessage from "@/apps/web-user/common/utils/getApiMessage";
import { uploadApi } from "@/apps/web-user/features/upload/apis/upload.api";
import { quoteApi } from "@/apps/web-user/features/quote/apis/quote.api";
import { quoteQueryKeys } from "@/apps/web-user/features/quote/constants/quote.constant";
import type {
  CreateQuoteRequestBody,
  QuoteRequestListTab,
} from "@/apps/web-user/features/quote/types/quote.type";
import type { QuoteDraftPhoto } from "@/apps/web-user/features/quote/store/quote-draft.store";
import { dataUrlToFile } from "@/apps/web-user/features/quote/utils/quote-photo.util";

/** 사진을 올린 뒤 요청서를 보낸다 */
export function useCreateQuoteRequest() {
  const queryClient = useQueryClient();
  const [requestIds] = useState(createRequestIdKeeper);
  return useMutation({
    mutationFn: async ({
      body,
      photos,
    }: {
      body: Omit<CreateQuoteRequestBody, "photoUrls" | "clientRequestId">;
      photos: QuoteDraftPhoto[];
    }) => {
      // 올린 사진 주소는 보낼 때마다 새로 생기므로 요청서와 사진 번호로 만든다
      const clientRequestId = requestIds.idFor({ body, photos: photos.map((p) => p.id) });
      const photoUrls: string[] = [];
      for (const [index, photo] of photos.entries()) {
        // 상품 사진(기획 I-01)은 이미 올라가 있어 그 주소를 그대로 보낸다(서버가 그 요청의 상품 사진인지 확인)
        if (photo.remoteUrl) {
          photoUrls.push(photo.remoteUrl);
          continue;
        }
        const name = `quote-${Date.now()}-${index}.jpg`;
        // 디자인 모음 사진은 앱에 함께 배포한 파일 주소라 내려받아 올린다
        let file: File;
        if (photo.dataUrl.startsWith("data:")) file = dataUrlToFile(photo.dataUrl, name);
        else {
          // 기기에 남긴 주소 대신 지금 앱의 디자인 파일 주소로(나중 배포에서 파일 이름이 바뀌어도 보내지게)
          const design = photo.designId ? getDesign(photo.designId) : null;
          const res = await fetch(design ? designImageSrc(design.image.file) : photo.dataUrl);
          if (!res.ok)
            throw new Error("디자인 사진을 불러오지 못했어요. 사진을 빼고 다시 넣어 주세요.");
          file = new File([await res.blob()], name, { type: "image/jpeg" });
        }
        const uploaded = await uploadApi.uploadFile(file);
        photoUrls.push(uploaded.fileUrl);
      }
      return quoteApi.create({ ...body, photoUrls, clientRequestId });
    },
    onSuccess: () => {
      requestIds.reset();
      queryClient.invalidateQueries({ queryKey: quoteQueryKeys.all });
    },
  });
}

export function useMyQuoteRequests(tab: QuoteRequestListTab, enabled = true) {
  return useQuery({
    queryKey: quoteQueryKeys.list(tab),
    queryFn: () => quoteApi.getList(tab),
    enabled,
  });
}

export function useQuoteRequestDetail(id: string | null) {
  return useQuery({
    queryKey: quoteQueryKeys.detail(id ?? ""),
    queryFn: () => quoteApi.getDetail(id as string),
    enabled: !!id,
    // 견적을 기다리다 화면으로 돌아오면 그사이 온 견적·마감이 보이게(12-23 검토)
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });
}

export function useCloseQuoteRequest() {
  const queryClient = useQueryClient();
  const { showAlert } = useAlertStore();
  return useMutation({
    mutationFn: (id: string) => quoteApi.close(id),
    // 실패해도(그사이 마감·고름으로 끝남) 다시 읽는다 — 끝난 요청에 "닫기"가 그대로 남던 것(12-22 검토)
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: quoteQueryKeys.all });
    },
    onError: (error) => {
      showAlert({ type: "error", title: "오류", message: getApiMessage.error(error) });
    },
  });
}

/** 받은 견적(SC-18). 열면 서버가 새 견적을 본 것으로 적으니 안 본 수도 다시 읽는다 */
export function useQuoteSection(id: string | null, enabled = true) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: quoteQueryKeys.quotes(id ?? ""),
    queryFn: async () => {
      const section = await quoteApi.getQuotes(id as string);
      if (section.quotes.some((q) => q.unseen)) {
        void queryClient.invalidateQueries({ queryKey: quoteQueryKeys.unseen });
      }
      return section;
    },
    enabled: !!id && enabled,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });
}

export function useChooseQuote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      requestId,
      quoteId,
      expectedTotal,
    }: {
      requestId: string;
      quoteId: string;
      /** 손님이 본 합계. 그사이 가게가 고쳤으면 서버가 막고, 아래에서 바뀐 견적을 다시 읽는다 */
      expectedTotal: number;
    }) => quoteApi.choose(requestId, quoteId, expectedTotal),
    // 실패해도 다시 읽는다 — 요청 상태(마감·닫힘)까지 바뀌었을 수 있다(12-22 검토)
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: quoteQueryKeys.all });
    },
  });
}

/** 고른 견적으로 예약하기(기획 I-01) */
export function useReserveQuote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, body }: { requestId: string; body: ReserveQuoteBody }) =>
      quoteApi.reserve(requestId, body),
    // 성공하면 예약 보기로, 실패하면(사장님이 견적을 고침 등) 바뀐 견적을 다시 읽는다
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: quoteQueryKeys.all });
    },
  });
}

/** MY "내 견적"의 아직 보지 않은 견적 수 */
export function useUnseenQuoteCount(enabled: boolean) {
  return useQuery({
    queryKey: quoteQueryKeys.unseen,
    queryFn: () => quoteApi.getUnseenCount(),
    enabled,
    staleTime: 30_000,
  });
}
