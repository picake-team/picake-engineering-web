import React, { useEffect, useState } from "react";
import { BaseButton as Button } from "@/apps/web-admin/common/components/buttons/BaseButton";
import { Card } from "@/apps/web-admin/common/components/cards/Card";
import { EmptyState } from "@/apps/web-admin/common/components/fallbacks/EmptyState";
import { BaseInput } from "@/apps/web-admin/common/components/inputs/BaseInput";
import { Checkbox } from "@/apps/web-admin/common/components/inputs/Checkbox";
import { Label } from "@/apps/web-admin/common/components/labels/Label";
import { ContentLoading } from "@/apps/web-admin/common/components/loading/ContentLoading";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/apps/web-admin/common/components/selects/Select";
import {
  LIST_CARD,
  LIST_FILTER_PANEL,
  LIST_SCREEN_HEADING,
  LIST_SECTION_GAP,
  LIST_STATS_TEXT,
} from "@/apps/web-admin/common/constants/list-typography.constant";
import { useAlertStore } from "@/apps/web-admin/common/store/alert.store";
import getApiMessage from "@/apps/web-admin/common/utils/getApiMessage";
import { MemberSellerTable } from "@/apps/web-admin/features/member-management/components/list/MemberSellerTable";
import { MemberManagementPagination } from "@/apps/web-admin/features/member-management/components/shared/MemberManagementPagination";
import { memberManagementApi } from "@/apps/web-admin/features/member-management/apis/member-management.api";
import {
  endLoginsConfirm,
  MEMBER_LIST_PAGE_SIZE,
  suspendSellerConfirm,
} from "@/apps/web-admin/features/member-management/constants/memberManagement.constant";
import {
  useEndMemberLogins,
  useUpdateMemberSellerActive,
} from "@/apps/web-admin/features/member-management/hooks/mutations/useMemberManagementMutation";
import { useMemberSellerList } from "@/apps/web-admin/features/member-management/hooks/queries/useMemberManagementQuery";
import type {
  MemberSellerItemResponseDto,
  MemberStatus,
  SellerVerificationStatus,
} from "@/apps/web-admin/features/member-management/types/member-management.dto";
import {
  MEMBER_STATUS_FILTER_OPTIONS,
  SELLER_VERIFICATION_STATUS_FILTER_OPTIONS,
} from "@/apps/web-admin/features/member-management/utils/member-status.ui.util";

export const SellerMembersListPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<MemberStatus | undefined>(undefined);
  const [verificationStatus, setVerificationStatus] = useState<
    SellerVerificationStatus | undefined
  >(undefined);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState<string | undefined>(undefined);
  const [showSamples, setShowSamples] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [status, verificationStatus, search, showSamples]);

  const { data, isLoading } = useMemberSellerList({
    page,
    limit: MEMBER_LIST_PAGE_SIZE,
    search,
    status,
    verificationStatus,
    excludeSamples: !showSamples,
  });
  const updateActiveMutation = useUpdateMemberSellerActive();
  const endLoginsMutation = useEndMemberLogins("sellers");
  const { addAlert } = useAlertStore();

  const items = data?.data ?? [];
  const meta = data?.meta;
  const isBusy = updateActiveMutation.isPending || endLoginsMutation.isPending;

  const handleSearch = () => {
    const keyword = searchInput.trim();
    setSearch(keyword ? keyword : undefined);
  };

  const handleToggleActive = async (item: MemberSellerItemResponseDto) => {
    const nextActive = !item.isActive;
    const name = item.nickname ?? item.name ?? item.phone;
    let message = `'${name}' 판매자 계정을 활성 처리할까요?`;
    if (!nextActive) {
      // 비활성 처리는 손님 예약까지 바꾸므로 몇 건인지 알고 누르게 한다. 수를 모르면 진행하지 않는다
      try {
        message = suspendSellerConfirm(
          name,
          await memberManagementApi.getSellerOpenOrders(item.id),
        );
      } catch (error) {
        addAlert({ severity: "error", message: getApiMessage.error(error) });
        return;
      }
    }
    if (!window.confirm(message)) return;
    updateActiveMutation.mutate({ sellerId: item.id, dto: { isActive: nextActive } });
  };

  const handleEndLogins = (item: MemberSellerItemResponseDto) => {
    const name = item.nickname ?? item.name ?? item.phone;
    if (!window.confirm(endLoginsConfirm(name))) return;
    endLoginsMutation.mutate(item.id);
  };

  return (
    <div className={LIST_SECTION_GAP}>
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <h1 className={LIST_SCREEN_HEADING}>회원 관리</h1>
      </div>

      {/* 필터 */}
      <div className={LIST_FILTER_PANEL}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className={LIST_STATS_TEXT}>
            총 <span className="font-semibold text-foreground">{meta?.totalItems ?? 0}</span>명
          </div>
          <Checkbox checked={showSamples} onChange={setShowSamples} label="앱 심사용 계정도 보기" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="min-w-0 space-y-1">
            <Label>검색</Label>
            <div className="flex gap-2">
              <BaseInput
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSearch();
                }}
                placeholder="이름·닉네임·휴대폰 번호"
              />
              <Button variant="outline" onClick={handleSearch}>
                검색
              </Button>
            </div>
          </div>
          <div className="min-w-0 space-y-1">
            <Label>상태</Label>
            <Select
              value={status ?? "ALL"}
              onValueChange={(value) =>
                setStatus(value === "ALL" ? undefined : (value as MemberStatus))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="상태 선택" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">전체</SelectItem>
                {MEMBER_STATUS_FILTER_OPTIONS.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0 space-y-1">
            <Label>검증 상태</Label>
            <Select
              value={verificationStatus ?? "ALL"}
              onValueChange={(value) =>
                setVerificationStatus(
                  value === "ALL" ? undefined : (value as SellerVerificationStatus),
                )
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="검증 상태 선택" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">전체</SelectItem>
                {SELLER_VERIFICATION_STATUS_FILTER_OPTIONS.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* 목록 */}
      {isLoading ? (
        <ContentLoading variant="section" message="판매자를 불러오는 중…" className="py-12" />
      ) : (
        <>
          {items.length === 0 ? (
            <EmptyState message="판매자가 없습니다." />
          ) : (
            <>
              <Card className={LIST_CARD}>
                <MemberSellerTable
                  items={items}
                  onToggleActive={(item) => void handleToggleActive(item)}
                  onEndLogins={handleEndLogins}
                  isBusy={isBusy}
                />
              </Card>
              {meta && (
                <MemberManagementPagination page={page} meta={meta} onPageChange={setPage} />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};
