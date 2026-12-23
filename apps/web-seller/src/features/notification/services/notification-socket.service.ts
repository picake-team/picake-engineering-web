import { io, type Socket } from "socket.io-client";
import { getAccessToken } from "@/apps/web-seller/common/utils/token.util";
import { isActAsMode } from "@/apps/web-seller/common/utils/act-as.util";
import { authApi } from "@/apps/web-seller/features/auth/apis/auth.api";
import type { SellerNotificationItem } from "@/apps/web-seller/features/notification/types/notification.dto";
import { NOTIFICATION_SOCKET_SURFACE } from "@/apps/web-seller/features/notification/constants/notification.constants";
import { retryAfterServerDisconnect } from "@/apps/web-seller/features/notification/utils/socket-server-disconnect.util";

const API_BASE_URL = import.meta.env.VITE_PUBLIC_API_DOMAIN;

/** 서버 NotificationGateway ChatUpdatedSocketPayload(채팅 새 글 신호, 글 내용은 없음) */
export interface ChatUpdatedSignal {
  threadId: string;
  storeId: string | null;
  /** 손님이 보낸 글이면 손님 닉네임 */
  senderName?: string;
  /** 사장님이 이 방 알림을 껐는지 */
  muted?: boolean;
}

/**
 * 알림 WebSocket (Socket.IO namespace `/notifications`).
 * 주문 알림(`seller_notification`)과 채팅 신호(`chat_updated`, 기획 I-11)를 같이 받는다.
 */
export function connectNotificationSocket(params: {
  storeId: string;
  onNotification: (item: SellerNotificationItem) => void;
  /** 주문이 새로 오거나 바뀜(알림 글 없음). 사장님이 "주문 알림 받기"를 꺼도 켜 둔 목록·홈 숫자를 새로 고친다 */
  onOrdersChanged?: (orderId: string | null) => void;
  onChatUpdated?: (signal: ChatUpdatedSignal) => void;
  onConnectionChange?: (connected: boolean) => void;
}): () => void {
  // 운영자 대신 입력 중(기획 I-41)에는 실시간 주문 알림·채팅 신호를 받지 않는다(서버도 대리 출입증을 받지 않음)
  if (!API_BASE_URL || isActAsMode()) {
    return () => undefined;
  }

  const token = getAccessToken();
  if (!token) {
    return () => undefined;
  }

  let socket: Socket | null = null;

  socket = io(`${API_BASE_URL}/notifications`, {
    path: "/socket.io/",
    transports: ["websocket", "polling"],
    // 토큰은 auth로만 — 주소(query)에 실으면 서버 접속 기록에 출입증이 남는다(서버는 auth를 먼저 읽음, 11-16 검토).
    // 다시 붙을 때마다 지금 토큰을 읽는다
    auth: (cb) => cb({ token: getAccessToken() ?? token }),
    query: { storeId: params.storeId, surface: NOTIFICATION_SOCKET_SURFACE },
    autoConnect: true,
    reconnection: true,
    // 배포로 서버가 잠깐 꺼져도 계속 다시 붙는다(5번에서 포기하면 새로고침 전까지 주문 안내·알림음이 끊겼다)
    reconnectionAttempts: Infinity,
    timeout: 30000,
  });

  const handler = (raw: unknown) => {
    if (!raw || typeof raw !== "object") return;
    const item = raw as SellerNotificationItem;
    // 서버는 이 계정의 알림을 모두 보내므로 다른 표면·다른 스토어 것은 버린다
    if (item.appSurface !== NOTIFICATION_SOCKET_SURFACE) return;
    if (item.storeId !== params.storeId) return;
    params.onNotification(item);
  };

  socket.on("seller_notification", handler);

  const ordersHandler = (raw: unknown) => {
    const signal = (raw ?? {}) as { storeId?: unknown; orderId?: unknown };
    if (signal.storeId !== params.storeId) return;
    params.onOrdersChanged?.(typeof signal.orderId === "string" ? signal.orderId : null);
  };
  socket.on("seller_orders_changed", ordersHandler);

  const chatHandler = (raw: unknown) => {
    if (!raw || typeof raw !== "object") return;
    const signal = raw as ChatUpdatedSignal;
    if (typeof signal.threadId !== "string") return;
    params.onChatUpdated?.(signal);
  };
  const onConnect = () => params.onConnectionChange?.(true);
  const onDisconnect = () => params.onConnectionChange?.(false);
  socket.on("chat_updated", chatHandler);
  socket.on("connect", onConnect);
  socket.on("disconnect", onDisconnect);
  // 서버가 끊으면(점검 모드·접속 확인 오류) socket.io가 다시 붙지 않아 새 예약 안내·알림음이 끊겼다(12-22 검토)
  const detachRetry = retryAfterServerDisconnect(socket, {
    // 가벼운 요청 하나로 만료를 확인한다 — 401이면 공통 처리(axios)가 로그인 화면으로 보낸다
    onTokenExpired: () => void authApi.me().catch(() => undefined),
  });

  return () => {
    detachRetry();
    socket?.off("seller_notification", handler);
    socket?.off("seller_orders_changed", ordersHandler);
    socket?.off("chat_updated", chatHandler);
    socket?.off("connect", onConnect);
    socket?.off("disconnect", onDisconnect);
    params.onConnectionChange?.(false);
    socket?.disconnect();
    socket = null;
  };
}
