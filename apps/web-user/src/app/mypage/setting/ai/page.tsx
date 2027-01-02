"use client";

import { useState } from "react";
import { LoadErrorState } from "@/apps/web-user/common/components/fallbacks/LoadErrorState";
import { Modal } from "@/apps/web-user/common/components/modals/Modal";
import { Toast } from "@/apps/web-user/common/components/toast/Toast";
import { COPY_FAILED_MESSAGE, copyText } from "@/apps/web-user/common/utils/clipboard.util";
import { formatRelativeTime } from "@/apps/web-user/common/utils/date.util";
import { openWebOutside } from "@/apps/web-user/common/utils/external-link.util";
import { LoginGate } from "@/apps/web-user/features/auth/components/LoginGate";
import {
  useAiConnections,
  useDisconnectAi,
} from "@/apps/web-user/features/ai/hooks/useAiConnections";
import type { AiConnection } from "@/apps/web-user/features/ai/types/ai-connection.type";

const CLAUDE_CONNECTORS_URL = "https://claude.ai/customize/connectors";
const ROW_BUTTON =
  "h-8 shrink-0 rounded-md border border-gray-100 px-3.5 text-xs font-bold text-gray-900";

const usedText = ({ lastUsedAt, connectedAt }: AiConnection) =>
  lastUsedAt
    ? `${formatRelativeTime(new Date(lastUsedAt))} 사용`
    : `${formatRelativeTime(new Date(connectedAt))} 연결`;

function AiConnectionSettings() {
  const { data, isError, refetch } = useAiConnections();
  const { mutate: disconnect } = useDisconnectAi();
  const [target, setTarget] = useState<AiConnection | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  if (isError && !data) return <LoadErrorState fill onRetry={() => void refetch()} />;
  if (!data) return null;
  const { address, connections } = data;

  const copyAddress = async () => {
    setToastMessage((await copyText(address)) ? "주소를 복사했어요" : COPY_FAILED_MESSAGE);
  };

  const steps = [
    {
      text: "연결 주소를 복사해요",
      detail: address,
      action: { label: "복사", onClick: () => void copyAddress() },
    },
    {
      text: 'PC에서 Claude 커넥터를 열고 "커스텀 커넥터 추가"에 붙여 넣어요',
      detail: "claude.ai/customize/connectors",
      action: { label: "열기", onClick: () => openWebOutside(CLAUDE_CONNECTORS_URL) },
    },
    { text: '"연결"을 누르고 픽케이크에 로그인해요' },
  ];

  return (
    <div className="pb-10 pt-3">
      {connections.length > 0 && (
        <section className="mb-6">
          <h2 className="px-5 py-3 text-base font-bold text-gray-900">연결된 AI</h2>
          {connections.map((connection) => (
            <div
              key={connection.app}
              className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-gray-900">{connection.appName}</p>
                <p className="mt-0.5 text-2sm text-gray-500">{usedText(connection)}</p>
              </div>
              <button type="button" className={ROW_BUTTON} onClick={() => setTarget(connection)}>
                연결 끊기
              </button>
            </div>
          ))}
        </section>
      )}

      <section>
        <h2 className="px-5 py-3 text-base font-bold text-gray-900">Claude 연결하기</h2>
        <ol>
          {steps.map(({ text, detail, action }, index) => (
            <li key={text} className="flex items-start gap-3 border-b border-gray-100 px-5 py-4">
              <span className="text-sm font-bold text-primary">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="break-keep text-sm text-gray-900">{text}</p>
                {detail && <p className="mt-0.5 break-all text-2sm text-gray-500">{detail}</p>}
              </div>
              {action && (
                <button type="button" className={ROW_BUTTON} onClick={action.onClick}>
                  {action.label}
                </button>
              )}
            </li>
          ))}
        </ol>
        <p className="px-5 pt-4 text-2sm text-gray-500">
          한 번 연결하면 휴대폰 Claude 앱에서도 쓸 수 있어요
        </p>
      </section>

      <Modal
        isOpen={target !== null}
        onClose={() => setTarget(null)}
        title={`${target?.appName ?? ""} 연결을 끊을까요?`}
        description={`${target?.appName ?? ""}에서 더는 내 예약과 견적을 볼 수 없어요.`}
        confirmText="취소"
        cancelText="연결 끊기"
        cancelVariant="primary"
        onCancel={() => {
          if (target) disconnect(target.app);
          setTarget(null);
        }}
      />
      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </div>
  );
}

export default function SettingAiPage() {
  return (
    <LoginGate message="로그인하면 AI를 연결할 수 있어요" entryPoint="ai_connect">
      <AiConnectionSettings />
    </LoginGate>
  );
}
