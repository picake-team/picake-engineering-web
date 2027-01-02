/**
 * 사장님이 쓰는 AI 앱(Claude 등)이 여는 연결 화면(기획 I-110). 허락하면 AI 앱으로 돌아간다.
 * 내 가게 정보가 AI 회사에 전달되는 것에 동의를 받는 곳이라 받는 곳·내용·목적·기간을 모두 적는다(개인정보 보호법 제17조·제28조의8).
 * 로그인하지 않았으면 로그인 화면에 다녀와 이 주소로 돌아온다(`axios.config`의 401).
 */
import React from "react";
import { useSearchParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { AppScreen, BottomActionBar } from "@/apps/web-seller/common/ui/Screen";
import { Button, ButtonPair } from "@/apps/web-seller/common/ui/Button";
import { GroupTitle } from "@/apps/web-seller/common/ui/List";
import { EmptyState, LoadErrorState, WarningBox } from "@/apps/web-seller/common/ui/Surface";
import getApiMessage from "@/apps/web-seller/common/utils/getApiMessage";
import logoUrl from "@/apps/web-seller/assets/images/logo_picake.svg";
import { AuthInitializerProvider } from "@/apps/web-seller/features/auth/components/providers/AuthInitializer";
import {
  useAiConnectPreview,
  useApproveAiConnect,
} from "@/apps/web-seller/features/ai/hooks/useAiConnect";
import { readAiConnectRequest } from "@/apps/web-seller/features/ai/utils/ai-connect-request.util";
import { useMyStores } from "@/apps/web-seller/features/store/hooks/queries/useMyStores";

/** 연결한 AI가 하는 일(backend `modules/ai-connect/mcp/seller`). 도구를 더하면 여기도 고친다 */
const WHAT_AI_DOES = [
  "상품 등록·수정·삭제(새 상품은 숨긴 채 만들어요)",
  "스토어 소개·영업시간·환불 규정 고치기, 소식 올리기",
  "주문·픽업 일정·매출 보기, 주문 상태 바꾸기",
  "견적 보내기, 손님과 채팅하기",
];

function AiConnectContent() {
  const [params] = useSearchParams();
  const request = readAiConnectRequest(params);
  const { data: app, error, refetch } = useAiConnectPreview(request);
  const { stores } = useMyStores();
  const { mutate: approve, isPending } = useApproveAiConnect();

  if (!request || error) {
    const isRefused = isAxiosError(error) && (error.response?.status ?? 500) < 500;
    return (
      <AppScreen>
        {error && !isRefused ? (
          <LoadErrorState big onRetry={() => void refetch()} />
        ) : (
          <EmptyState
            big
            icon="warning"
            title={error ? getApiMessage.error(error) : "AI 앱에서 다시 연결해 주세요"}
          />
        )}
      </AppScreen>
    );
  }
  if (!app) return null;

  const { appName } = app;
  const consent: [string, string][] = [
    ["받는 곳", app.company ?? `${appName}(${app.host})`],
    [
      "내용",
      "상품·스토어·주문·매출·견적·채팅(손님 닉네임과 쓴 글 포함). 손님 이름·휴대폰 번호와 계좌번호는 빼요",
    ],
    ["목적", `내가 ${appName}에 부탁한 일`],
    ["언제", "부탁할 때마다 인터넷으로"],
    ["기간", "연결을 끊을 때까지(설정 > AI 연결). 이미 전달된 내용은 그 회사의 처리방침을 따라요"],
  ];

  return (
    <AppScreen
      bodyClassName="gap-0 pt-10"
      footer={
        <BottomActionBar>
          <ButtonPair primaryWeight={2}>
            <Button variant="secondary" onClick={() => window.location.assign(app.cancelUrl)}>
              취소
            </Button>
            <Button loading={isPending} onClick={() => approve(request)}>
              동의하고 연결하기
            </Button>
          </ButtonPair>
        </BottomActionBar>
      }
    >
      <img src={logoUrl} alt="Picake" width={48} height={48} />
      <h1 className="mt-4 text-title font-bold">{appName}에 내 스토어를 연결할까요?</h1>
      <p className="mt-1 min-h-5 text-sub text-ink-600">
        {stores.length > 0 &&
          `${stores[0].name}${stores.length > 1 ? ` 외 ${stores.length - 1}곳` : ""}`}
      </p>

      {app.isLocal && (
        <WarningBox className="mt-4">
          이 컴퓨터에서 직접 켠 프로그램이 아니면 취소해 주세요
        </WarningBox>
      )}

      <GroupTitle className="mt-5">연결하면 할 수 있는 일</GroupTitle>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sub text-ink-700">
        {WHAT_AI_DOES.map((work) => (
          <li key={work}>{work}</li>
        ))}
      </ul>

      <GroupTitle className="mt-4">{appName}에 전달되는 정보</GroupTitle>
      <dl className="flex flex-col gap-1 text-sub">
        {consent.map(([label, value]) => (
          <div key={label} className="flex gap-3">
            <dt className="w-13 shrink-0 text-ink-600">{label}</dt>
            <dd className="min-w-0 flex-1 text-ink-700 [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-5 text-caption text-ink-600">
        {!app.isLocal && `${appName}에서 직접 연결을 누른 게 아니면 취소해 주세요. `}
        손님이 쓴 글은 주문을 처리하는 데만 써 주세요. 연결하지 않아도 픽케이크는 그대로 쓸 수
        있어요.
      </p>
    </AppScreen>
  );
}

export const AiConnectPage: React.FC = () => (
  <AuthInitializerProvider>
    <AiConnectContent />
  </AuthInitializerProvider>
);
