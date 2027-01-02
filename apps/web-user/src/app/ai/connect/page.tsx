"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { isAxiosError } from "axios";
import { Button } from "@/apps/web-user/common/components/buttons/Button";
import { EmptyState } from "@/apps/web-user/common/components/fallbacks/EmptyState";
import { LoadErrorState } from "@/apps/web-user/common/components/fallbacks/LoadErrorState";
import { Icon } from "@/apps/web-user/common/components/icons";
import { InfoNotice } from "@/apps/web-user/common/components/notice/InfoNotice";
import { cn } from "@/apps/web-user/common/lib/utils";
import getApiMessage from "@/apps/web-user/common/utils/getApiMessage";
import { LoginGate } from "@/apps/web-user/features/auth/components/LoginGate";
import {
  useAiConnectPreview,
  useApproveAiConnect,
} from "@/apps/web-user/features/ai/hooks/useAiConnect";
import { readAiConnectRequest } from "@/apps/web-user/features/ai/utils/ai-connect-request.util";
import { useMypageProfile } from "@/apps/web-user/features/mypage/hooks/queries/useMypageProfile";

/** 연결한 AI가 하는 일(backend `modules/ai-connect/mcp/consumer`). 도구를 더하면 여기도 고친다 */
const WHAT_AI_DOES = [
  "내 예약·견적 요청·채팅 보기",
  "견적 요청과 예약 보내기, 견적 고르기",
  "예약 날짜와 시간 바꾸기, 취소하기",
  "가게에 채팅 보내기",
];

/**
 * 손님이 쓰는 AI 앱(Claude 등)이 여는 연결 화면(기획 I-110). 허락하면 AI 앱으로 돌아간다.
 * 내 정보가 AI 회사에 전달되는 것에 동의를 받는 곳이라 받는 곳·내용·목적·기간을 모두 적는다(개인정보 보호법 제17조·제28조의8)
 */
function AiConnectContent() {
  const request = readAiConnectRequest(useSearchParams());
  const { data: app, error, refetch } = useAiConnectPreview(request);
  const { data: profile } = useMypageProfile();
  const { mutate: approve, isPending } = useApproveAiConnect();

  if (!request) return <EmptyState fill message="AI 앱에서 다시 연결해 주세요." />;
  if (error) {
    const isRefused = isAxiosError(error) && error.response?.status === 400;
    return isRefused ? (
      <EmptyState fill message={getApiMessage.error(error)} />
    ) : (
      <LoadErrorState fill onRetry={() => void refetch()} />
    );
  }
  if (!app) return null;

  const { appName } = app;
  // 받는 곳·목적·기간은 눈에 띄게(개인정보 처리 방법에 관한 고시 제4조, 카카오 PlayMCP 동의 기준)
  const consent: [label: string, value: string, isKey: boolean][] = [
    ["받는 곳", app.company ?? `${appName}(${app.host})`, true],
    ["내용", "내 예약·견적 요청·채팅(이름·휴대폰 번호·계좌번호는 빼요)", false],
    ["목적", app.purpose ?? `내가 ${appName}에 부탁한 일`, true],
    ["언제", "부탁할 때마다 인터넷으로", false],
    [
      "기간",
      "연결을 끊을 때까지(마이페이지 > 설정 > AI 연결). 이미 전달된 내용은 그 회사의 처리방침을 따라요",
      true,
    ],
  ];

  return (
    <div className="px-5 pb-[calc(100px+env(safe-area-inset-bottom,0px))] pt-10">
      <Icon name="logoPicake" width={48} height={48} />
      <h1 className="mt-4 break-keep text-xl font-bold leading-snug tracking-tight text-gray-900">
        {appName}에 내 픽케이크 계정을 연결할까요?
      </h1>
      <p className="mt-1 h-5 text-sm text-gray-500">{profile && `${profile.nickname}님 계정`}</p>

      {app.isLocal && (
        <InfoNotice
          tone="red"
          className="mt-4"
          message="이 컴퓨터에서 직접 켠 프로그램이 아니면 취소해 주세요"
        />
      )}

      <h2 className="mt-8 text-sm font-bold text-gray-900">연결하면 할 수 있는 일</h2>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-4 text-sm text-gray-700">
        {WHAT_AI_DOES.map((work) => (
          <li key={work}>{work}</li>
        ))}
      </ul>

      <h2 className="mt-6 text-sm font-bold text-gray-900">{appName}에 전달되는 정보</h2>
      <dl className="mt-2 flex flex-col gap-1 text-sm">
        {consent.map(([label, value, isKey]) => (
          <div key={label} className="flex gap-3">
            <dt className="w-[52px] shrink-0 text-gray-500">{label}</dt>
            <dd
              className={cn(
                "min-w-0 flex-1 break-keep [overflow-wrap:anywhere]",
                isKey ? "font-bold text-gray-900" : "text-gray-700",
              )}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 break-keep text-2sm text-gray-500">
        {!app.isLocal && `${appName}에서 직접 연결을 누른 게 아니면 취소해 주세요. `}
        견적 요청이나 예약을 보내면 이름과 휴대폰 번호가 그 가게에 전달돼요. 연결하지 않아도
        픽케이크는 그대로 쓸 수 있어요.
      </p>

      <div className="fixed bottom-0 left-0 right-0 mx-auto flex max-w-[638px] gap-2 bg-white px-5 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-2.5">
        <span className="w-[100px]">
          <Button variant="outline" onClick={() => window.location.assign(app.cancelUrl)}>
            취소
          </Button>
        </span>
        <span className="flex-1">
          <Button loading={isPending} onClick={() => approve(request)}>
            {isPending ? "연결하는 중…" : "동의하고 연결하기"}
          </Button>
        </span>
      </div>
    </div>
  );
}

export default function AiConnectPage() {
  return (
    <Suspense fallback={null}>
      <LoginGate message="로그인하면 AI를 연결할 수 있어요" entryPoint="ai_connect">
        <AiConnectContent />
      </LoginGate>
    </Suspense>
  );
}
