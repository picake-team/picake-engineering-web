/**
 * 가입 뒤 시작 화면(2026-12-17): 스토어가 없는 사장님이 처음 보는 화면. 예시 스토어로 기능을 먼저 둘러보거나 바로 스토어를 만든다.
 *
 * 12-17까지 가입한 바깥 사장님 3명이 모두 스토어 만들기 첫 단계(사업자 정보)에서 10초 안에 나가, 가입하자마자
 * 사업자 정보를 묻는 대신 무엇을 할 수 있는지 먼저 보여 준다. 모양은 처음 사용 안내(Welcome)와 같다.
 */
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { APP_COLUMN_CLASS } from "@/apps/web-seller/common/ui/Screen";
import { Button } from "@/apps/web-seller/common/ui/Button";
import { Icon, TabIcon } from "@/apps/web-seller/common/ui/icons";
import { cx } from "@/apps/web-seller/common/ui/cx";
import { useShowMobileScreens } from "@/apps/web-seller/common/hooks/useShowMobileScreens";
import { isSellerAppWebView } from "@/apps/web-seller/common/utils/webview.bridge";
import { ROUTES } from "@/apps/web-seller/common/constants/route-paths.constant";
import {
  currentSellerSurface,
  trackSellerEvent,
} from "@/apps/web-seller/common/utils/analytics.util";
import { useOpenDemoStore } from "@/apps/web-seller/features/store/hooks/mutations/useStoreMutation";
import { storeQueryKeys } from "@/apps/web-seller/features/store/constants/storeQueryKeys.constant";

const FEATURES = ["예약 신청 확인 · 입금 확인", "견적 보내기 · 채팅", "픽업 달력 · 직접 적은 주문"];

export function SellerStartScreen() {
  const navigate = useNavigate();
  const openDemo = useOpenDemoStore();
  // 앱 안(아이패드 포함)은 휴대폰 모양 그대로(로그인 화면과 같은 기준)
  const wide = !useShowMobileScreens() && !isSellerAppWebView();

  // 이 화면에 머문 채 다른 기기(PC 등)에서 스토어를 만들면, 앱·탭으로 돌아올 때 목록을 새로 받아 그 스토어로 옮긴다
  // (창으로 돌아올 때 다시 받기가 꺼져 있어 "예시 스토어 둘러보기"를 눌러도 막히기만 하던 것, 12-22 검토 — 예시 칸과 같게)
  const queryClient = useQueryClient();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void queryClient.invalidateQueries({ queryKey: storeQueryKeys.lists() });
      }
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [queryClient]);

  const createStore = () => {
    trackSellerEvent("engage_store_create", { from: "start", surface: currentSellerSurface() });
    navigate(ROUTES.STORE_CREATE);
  };

  return (
    <div
      className={cx(
        wide
          ? // PC(넓은 브라우저): 같은 화면을 좁은 칸으로 가운데에(로그인 화면과 같음)
            "mx-auto flex min-h-dvh w-full max-w-narrow flex-col justify-center gap-3 bg-white px-5 py-12 font-app text-ink-900"
          : cx(
              APP_COLUMN_CLASS,
              "flex min-h-dvh flex-col gap-3 bg-white px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+40px)] font-app text-ink-900",
            ),
      )}
    >
      {/* 그림·제목 → 할 수 있는 일이 한 줄씩 차례로 올라온다(처음 사용 안내와 같은 움직임) */}
      <div className="flex flex-col gap-3 animate-rise motion-reduce:animate-none">
        <span className="flex size-14 items-center justify-center rounded-card bg-ink-50 text-brand">
          <TabIcon name="store" active size={28} />
        </span>
        <h1 className="text-title font-bold">
          가입을 마쳤어요
          <br />
          예시 스토어로 먼저 둘러보세요
        </h1>
      </div>
      <ul className="mt-2 flex flex-col gap-3">
        {FEATURES.map((feature, i) => (
          <li
            key={feature}
            className="flex items-center gap-3 text-body animate-rise motion-reduce:animate-none"
            style={{ animationDelay: `${(i + 1) * 80}ms` }}
          >
            <span className="text-brand">
              <Icon name="check" size={20} strokeWidth={2.4} />
            </span>
            {feature}
          </li>
        ))}
      </ul>
      <div className={wide ? "h-6" : "flex-1"} />
      <Button
        block
        loading={openDemo.isPending}
        loadingLabel="여는 중"
        onClick={() => openDemo.mutate()}
      >
        예시 스토어 둘러보기
      </Button>
      <Button
        variant="quiet"
        className="self-center"
        disabled={openDemo.isPending}
        onClick={createStore}
      >
        바로 스토어 만들기
      </Button>
    </div>
  );
}
