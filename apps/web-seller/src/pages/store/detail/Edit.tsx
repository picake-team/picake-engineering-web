import React, { useMemo, useState } from "react";
import getApiMessage from "@/apps/web-seller/common/utils/getApiMessage";
import { rebaseEdits } from "@/apps/web-seller/common/utils/form-rebase.util";
import { useAlertStore } from "@/apps/web-seller/common/store/alert.store";
import { useInMobileFrame } from "@/apps/web-seller/common/components/layouts/mobile-frame.context";
import { EmptyState, LoadErrorState } from "@/apps/web-seller/common/ui/Surface";
import { PageTitle } from "@/apps/web-seller/common/components/layouts/MobileFrame";
import { useParams } from "react-router-dom";
import { StoreCreationForm } from "@/apps/web-seller/features/store/components/forms/StoreCreationForm";
import type { StoreForm } from "@/apps/web-seller/features/store/types/store.ui";
import {
  STORE_FIELD_GROUPS,
  storeFormToUpdateRequest,
  storeResponseToStoreForm,
} from "@/apps/web-seller/features/store/utils/store-form.mapper";
import {
  useFetchFreshStore,
  useStoreDetail,
} from "@/apps/web-seller/features/store/hooks/queries/useStoreQuery";
import { useUpdateStore } from "@/apps/web-seller/features/store/hooks/mutations/useStoreMutation";
import { ContentLoading } from "@/apps/web-seller/common/components/loading/ContentLoading";

export const StoreDetailEditPage: React.FC = () => {
  const { storeId } = useParams<{ storeId: string }>();

  const { data: store, isLoading, isError, refetch } = useStoreDetail(storeId || "");
  const inFrame = useInMobileFrame();
  const updateStoreMutation = useUpdateStore();
  const fetchFreshStore = useFetchFreshStore(storeId || "");
  const { addAlert } = useAlertStore();
  const [preparing, setPreparing] = useState(false);
  // 같은 스토어 데이터면 폼을 다시 초기화하지 않도록 고정 (다시 불러오기·창 전환 때 입력 중인 값 유지)
  const storeForm = useMemo<StoreForm | undefined>(
    () => (store ? storeResponseToStoreForm(store) : undefined),
    [store],
  );

  if (!storeId) {
    return (
      <div>
        <h2 className="text-xl font-semibold">스토어를 고르지 않았어요.</h2>
      </div>
    );
  }

  if (isLoading) {
    return (
      <ContentLoading
        variant="page"
        message="스토어 정보를 불러오는 중…"
        showLogo
        className="border-0 shadow-none"
      />
    );
  }

  if (!store) {
    if (inFrame) {
      return isError ? (
        <LoadErrorState big onRetry={() => void refetch()} />
      ) : (
        <EmptyState big icon="search" title="스토어를 찾을 수 없어요" />
      );
    }
    return (
      <div>
        <h2 className="text-xl font-semibold">스토어를 찾을 수 없어요.</h2>
      </div>
    );
  }

  const handleUpdate = async (data: StoreForm, base?: StoreForm) => {
    // 저장은 모든 칸을 통째로 바꾸므로, 저장 직전 서버 값 위에 이 화면에서 고친 칸만 얹는다 — 화면을 연 때의 값으로 보내면
    // 그사이 다른 기기에서 바꾼 정산 계좌·연락처가 되돌아갔다(영업시간 저장과 같은 방식, 12-23 검토)
    let edited = data;
    if (base) {
      setPreparing(true);
      try {
        const latest = storeResponseToStoreForm(await fetchFreshStore());
        edited = rebaseEdits(base, data, latest, STORE_FIELD_GROUPS);
      } catch (error) {
        addAlert({ severity: "error", message: getApiMessage.error(error) });
        return;
      } finally {
        setPreparing(false);
      }
    }
    // 실패 안내는 useUpdateStore가 띄운다
    await updateStoreMutation
      .mutateAsync({ storeId, request: storeFormToUpdateRequest(edited) })
      .catch(() => undefined);
  };

  return (
    <div className="space-y-6">
      <PageTitle className="text-2xl font-bold">스토어 수정</PageTitle>
      <StoreCreationForm
        // 다른 스토어로 바로 건너뛰면(방문 기록) 폼을 새로 만든다 — 쓰던 정산 계좌가 다른 가게에 얹히지 않게
        key={storeId}
        onSubmit={handleUpdate}
        initialValue={storeForm}
        submitButtonText="저장하기"
        naverPlace={{ storeId, connected: store.naverPlace ?? null }}
        submitting={preparing || updateStoreMutation.isPending}
      />
    </div>
  );
};
