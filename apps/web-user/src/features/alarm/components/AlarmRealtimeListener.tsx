"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore, useAuthHasHydrated } from "@/apps/web-user/common/store/auth.store";
import { connectAlarmSocket } from "@/apps/web-user/features/alarm/services/alarm-socket.service";
import {
  refreshAfterReconnect,
  refreshFromAlarm,
} from "@/apps/web-user/features/alarm/utils/refresh-from-alarm.util";
import { chatQueryKeys } from "@/apps/web-user/features/chat/constants/chat.constant";
import { useChatSignalStore } from "@/apps/web-user/features/chat/store/chat-signal.store";
import { quoteQueryKeys } from "@/apps/web-user/features/quote/constants/quote.constant";

/**
 * 로그인 시 주문·견적 알림 소켓을 붙이고, 수신 시 알림 목록·미읽음과 그 알림이 가리키는 주문·견적 화면을 갱신합니다.
 * 채팅 새 글 신호(chat_updated)도 같은 소켓으로 받아 채팅 목록·안 읽음을 다시 가져오고 열린 방에 알린다(기획 I-11).
 */
export function AlarmRealtimeListener() {
  const queryClient = useQueryClient();
  const hasHydrated = useAuthHasHydrated();
  const accessToken = useAuthStore((s) => s.accessToken);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    if (!hasHydrated || !accessToken || !isAuthenticated) {
      return;
    }

    let connectedBefore = false;
    return connectAlarmSocket({
      onNotification: (item) => refreshFromAlarm(queryClient, item),
      onChatUpdated: ({ threadId }) => {
        useChatSignalStore.getState().signal(threadId);
        void queryClient.invalidateQueries({ queryKey: chatQueryKeys.unread() });
        void queryClient.invalidateQueries({ queryKey: chatQueryKeys.list() });
        // 견적은 채팅방에도 카드로 온다. 보낸 지 10분 안에 고친 견적은 알림이 없어(P-87) 이 신호로만 견적 화면을 바꿀 수 있다
        void queryClient.invalidateQueries({ queryKey: quoteQueryKeys.all });
      },
      onConnectionChange: (connected) => {
        useChatSignalStore.getState().setSocketConnected(connected);
        if (!connected) return;
        if (connectedBefore) refreshAfterReconnect(queryClient);
        connectedBefore = true;
      },
    });
  }, [hasHydrated, accessToken, isAuthenticated, queryClient]);

  return null;
}
