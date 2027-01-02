/** AI 앱이 연결 화면(`/ai/connect`) 주소에 적어 보낸 값 */
export interface AiConnectRequest {
  clientId: string;
  redirectUri: string;
  responseType: string;
  /** PKCE. 비밀값을 미리 정해 둔 AI(카카오 PlayMCP)는 빼고 올 수 있다(서버가 본다) */
  codeChallenge?: string;
  codeChallengeMethod?: string;
  state?: string;
  resource?: string;
}

export interface AiConnectPreview {
  appName: string;
  /** 만든 회사(나라, 개인정보 연락처). 이 컴퓨터의 프로그램이면 null */
  company: string | null;
  /** 허락 화면의 목적을 따로 정한 AI(카카오 PlayMCP)만 */
  purpose?: string;
  /** 허락하면 돌아갈 곳 */
  host: string;
  isLocal: boolean;
  cancelUrl: string;
}

export interface AiConnection {
  app: string;
  appName: string;
  connectedAt: string;
  lastUsedAt: string | null;
}

export interface AiConnectionList {
  /** AI 앱에 붙여 넣을 주소 */
  address: string;
  connections: AiConnection[];
}
