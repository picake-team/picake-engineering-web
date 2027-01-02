/** AI 앱이 연결 화면(`/ai/connect`) 주소에 적어 보낸 값 */
export interface AiConnectRequestDto {
  clientId: string;
  redirectUri: string;
  responseType: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  state?: string;
  resource?: string;
}

export interface AiConnectPreviewDto {
  appName: string;
  /** 만든 회사(나라, 개인정보 연락처). 이 컴퓨터의 프로그램이면 null */
  company: string | null;
  /** 허락하면 돌아갈 곳 */
  host: string;
  isLocal: boolean;
  cancelUrl: string;
}

export interface AiConnectionDto {
  app: string;
  appName: string;
  connectedAt: string;
  lastUsedAt: string | null;
}

export interface AiConnectionListDto {
  /** AI 앱에 붙여 넣을 주소 */
  address: string;
  connections: AiConnectionDto[];
}
