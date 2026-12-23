import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useQueryErrorAlert } from "@/apps/web-user/common/hooks/useQueryErrorAlert";
import { termsApi } from "@/apps/web-user/features/terms/apis/terms.api";
import { CONSUMER_TERMS_TYPES } from "@/apps/web-user/features/terms/constants/terms.constant";
import { termsQueryKeys } from "@/apps/web-user/features/terms/constants/termsQueryKeys.constant";
import type {
  TermsDocumentResponseDto,
  TermsType,
} from "@/apps/web-user/features/terms/types/terms.dto";
import type { TermsAgreementState } from "@/apps/web-user/features/auth/components/TermsAgreementSection";
import {
  buildConsumerTermsDocumentIds,
  mapConsumerActiveTermsToDocIds,
} from "@/apps/web-user/features/terms/utils/terms-consent.util";

/** 타입별 현재 활성 약관 조회 */
export function useActiveTerms(type: TermsType) {
  const query = useQuery<TermsDocumentResponseDto>({
    queryKey: termsQueryKeys.active(type),
    queryFn: () => termsApi.getActiveTerms(type),
  });

  useQueryErrorAlert(query);

  return query;
}

/** 회원가입 등 — 소비자 전체 약관 타입의 활성 문서 일괄 조회 */
export function useConsumerActiveTerms() {
  const query = useQuery<Record<TermsType, TermsDocumentResponseDto>>({
    queryKey: termsQueryKeys.consumerActive(),
    queryFn: async () => {
      const docs = await Promise.all(
        CONSUMER_TERMS_TYPES.map((type) => termsApi.getActiveTerms(type)),
      );
      return Object.fromEntries(
        CONSUMER_TERMS_TYPES.map((type, index) => [type, docs[index]]),
      ) as Record<TermsType, TermsDocumentResponseDto>;
    },
    // 가입 화면이 이것 없이는 가입을 못 하므로 잠깐 끊긴 것(배포·느린 망)은 다시 받는다
    retry: 2,
  });

  useQueryErrorAlert(query);

  return query;
}

/**
 * 가입 화면의 약관 문서 id. 못 받아 왔으면 가입을 누를 때 그 자리에서 한 번 더 받는다
 * (12-23 — 받기가 한 번 실패하면 화면을 나가기 전까지 "약관 정보를 불러오지 못했어요"만 뜨고 가입이 막혔다)
 */
export function useConsumerSignupTerms() {
  const { data, refetch } = useConsumerActiveTerms();
  const activeTermsDocIds = useMemo(() => mapConsumerActiveTermsToDocIds(data ?? {}), [data]);
  // 다시 받는 동안(최대 30초쯤) 가입 버튼을 잠근다 — 아무 표시가 없어 또 누르면 가입이 두 번 나갔다(12-23 검토)
  const [isResolvingTerms, setIsResolvingTerms] = useState(false);

  const resolveTermsDocumentIds = useCallback(
    async (state: TermsAgreementState): Promise<string[] | null> => {
      const ids = buildConsumerTermsDocumentIds(state, activeTermsDocIds);
      if (ids) return ids;
      setIsResolvingTerms(true);
      try {
        const refreshed = (await refetch()).data;
        return refreshed
          ? buildConsumerTermsDocumentIds(state, mapConsumerActiveTermsToDocIds(refreshed))
          : null;
      } finally {
        setIsResolvingTerms(false);
      }
    },
    [activeTermsDocIds, refetch],
  );

  return { resolveTermsDocumentIds, isResolvingTerms };
}
