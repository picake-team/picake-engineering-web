/**
 * 휴대폰 설정 (SC-98): 스토어 탭 위쪽 오른쪽 톱니로 연다. 스토어와 관계없는 설정을 모은다(운영자 결정).
 * 알림 설정(이 스토어의 주문 알림·아침 요약·테스트 알림), 마이페이지(프로필·휴대폰 번호·약관·로그아웃·탈퇴, 앱 버전),
 * AI 연결(쓰는 AI 앱에 내 스토어 연결하기·끊기, 기획 I-110),
 * 문의하기(카카오톡 채널 "픽케이크" 채팅으로 바로, 앱이면 카카오톡 앱으로).
 */
import React from "react";
import { useParams } from "react-router-dom";
import { AppScreen, BackHeader } from "@/apps/web-seller/common/ui/Screen";
import { ListRowLink } from "@/apps/web-seller/common/ui/List";
import { Icon } from "@/apps/web-seller/common/ui/icons";
import { ROUTES } from "@/apps/web-seller/common/constants/route-paths.constant";
import { SUPPORT_KAKAO_CHAT_URL } from "@/apps/web-seller/common/constants/customer-web.constant";
import { externalLinkProps } from "@/apps/web-seller/common/utils/app-actions.util";

export const StoreSettingsMobilePage: React.FC = () => {
  const { storeId = "" } = useParams<{ storeId: string }>();
  return (
    <AppScreen header={<BackHeader title="설정" />} bodyClassName="pt-2">
      <div className="-mt-1">
        <ListRowLink
          to={ROUTES.STORE_DETAIL_NOTIFICATIONS_SETTINGS(storeId)}
          title="알림 설정"
          description="주문 알림·아침 요약·테스트 알림"
          divider={false}
        />
        <ListRowLink
          to={ROUTES.MYPAGE}
          title="마이페이지"
          description="프로필·휴대폰 번호·약관·로그아웃"
          divider={false}
        />
        <ListRowLink
          to={ROUTES.MYPAGE_AI}
          title="AI 연결"
          description="상품·주문·매출을 AI에게 맡기기"
          divider={false}
        />
        <a
          {...externalLinkProps(SUPPORT_KAKAO_CHAT_URL)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-13 w-full items-center gap-3 py-2 active:bg-ink-50"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-body font-semibold text-ink-900">문의하기</span>
            <span className="text-caption text-ink-600">
              카카오톡 채팅으로 바로 물어볼 수 있어요
            </span>
          </span>
          <span className="shrink-0 text-ink-400">
            <Icon name="external" size={18} strokeWidth={1.9} />
          </span>
        </a>
      </div>
    </AppScreen>
  );
};
