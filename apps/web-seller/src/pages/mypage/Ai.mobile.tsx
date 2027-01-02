/**
 * AI 연결(기획 I-110): 쓰는 AI 앱에 내 스토어를 연결하는 법과 연결된 AI 끊기. 계정에 붙는 설정이라 스토어와 관계없다.
 */
import React, { useState } from "react";
import { AppScreen, BackHeader } from "@/apps/web-seller/common/ui/Screen";
import { Button, ButtonPair } from "@/apps/web-seller/common/ui/Button";
import { GrayBand, GroupTitle, ListRow } from "@/apps/web-seller/common/ui/List";
import { BottomSheet } from "@/apps/web-seller/common/ui/Sheet";
import { LoadErrorState, SkeletonCards } from "@/apps/web-seller/common/ui/Surface";
import { copyWithToast } from "@/apps/web-seller/common/utils/clipboard.util";
import { formatRelativeTime } from "@/apps/web-seller/common/utils/date.util";
import { openOutsideApp } from "@/apps/web-seller/common/utils/app-actions.util";
import { isSellerAppWebView } from "@/apps/web-seller/common/utils/webview.bridge";
import {
  useAiConnections,
  useDisconnectAi,
} from "@/apps/web-seller/features/ai/hooks/useAiConnections";
import type { AiConnectionDto } from "@/apps/web-seller/features/ai/types/ai-connection.dto";

const CLAUDE_CONNECTORS_URL = "https://claude.ai/customize/connectors";

const usedText = ({ lastUsedAt, connectedAt }: AiConnectionDto) =>
  lastUsedAt
    ? `${formatRelativeTime(new Date(lastUsedAt))} 사용`
    : `${formatRelativeTime(new Date(connectedAt))} 연결`;

function openClaude() {
  if (isSellerAppWebView()) void openOutsideApp(CLAUDE_CONNECTORS_URL);
  else window.open(CLAUDE_CONNECTORS_URL, "_blank", "noopener");
}

function StepNumber({ children }: { children: number }) {
  return <span className="w-3 self-start pt-1 text-body font-bold text-brand">{children}</span>;
}

export const MypageAiMobilePage: React.FC = () => {
  const { data, isError, refetch } = useAiConnections();
  const disconnect = useDisconnectAi();
  const [target, setTarget] = useState<AiConnectionDto | null>(null);
  const close = () => setTarget(null);

  return (
    <AppScreen header={<BackHeader title="AI 연결" />}>
      {data ? (
        <>
          {data.connections.length > 0 && (
            <>
              <section>
                <GroupTitle>연결된 AI</GroupTitle>
                {data.connections.map((connection) => (
                  <ListRow
                    key={connection.app}
                    title={connection.appName}
                    description={usedText(connection)}
                    divider={false}
                    trailing={
                      <Button variant="secondary" size="md" onClick={() => setTarget(connection)}>
                        연결 끊기
                      </Button>
                    }
                  />
                ))}
              </section>
              <GrayBand />
            </>
          )}
          <section>
            <GroupTitle>Claude 연결하기</GroupTitle>
            <ListRow
              leading={<StepNumber>{1}</StepNumber>}
              title="연결 주소를 복사해요"
              description={data.address}
              trailing={
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => void copyWithToast(data.address, "주소를 복사했어요")}
                >
                  복사
                </Button>
              }
            />
            <ListRow
              leading={<StepNumber>{2}</StepNumber>}
              title={'PC에서 Claude 커넥터를 열고 "커스텀 커넥터 추가"에 붙여 넣어요'}
              description="claude.ai/customize/connectors"
              trailing={
                <Button variant="secondary" size="md" onClick={openClaude}>
                  열기
                </Button>
              }
            />
            <ListRow
              leading={<StepNumber>{3}</StepNumber>}
              title={'"연결"을 누르고 사장님 계정으로 로그인해요'}
              divider={false}
            />
            <p className="pt-3 text-caption text-ink-600">
              한 번 연결하면 휴대폰 Claude 앱에서도 쓸 수 있어요
            </p>
          </section>
        </>
      ) : isError ? (
        <LoadErrorState big onRetry={() => void refetch()} />
      ) : (
        <SkeletonCards count={3} thumb={false} />
      )}
      <BottomSheet
        open={target !== null}
        onClose={close}
        title={`${target?.appName ?? ""} 연결을 끊을까요?`}
        description={`${target?.appName ?? ""}에서 더는 내 스토어를 보거나 고칠 수 없어요`}
        footer={
          <ButtonPair>
            <Button variant="secondary" onClick={close}>
              돌아가기
            </Button>
            <Button
              loading={disconnect.isPending}
              onClick={() => target && disconnect.mutate(target.app, { onSettled: close })}
            >
              연결 끊기
            </Button>
          </ButtonPair>
        }
      />
    </AppScreen>
  );
};
