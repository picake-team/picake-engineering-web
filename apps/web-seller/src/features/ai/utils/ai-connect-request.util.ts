import type { AiConnectRequestDto } from "@/apps/web-seller/features/ai/types/ai-connection.dto";

/** 연결 화면 주소에서 AI 앱이 적어 보낸 값을 읽는다. 빠진 것이 있으면 null(맞는 값인지는 서버가 본다) */
export function readAiConnectRequest(
  params: Pick<URLSearchParams, "get">,
): AiConnectRequestDto | null {
  const clientId = params.get("client_id");
  const redirectUri = params.get("redirect_uri");
  const responseType = params.get("response_type");
  const codeChallenge = params.get("code_challenge");
  const codeChallengeMethod = params.get("code_challenge_method");
  if (!clientId || !redirectUri || !responseType || !codeChallenge || !codeChallengeMethod) {
    return null;
  }
  return {
    clientId,
    redirectUri,
    responseType,
    codeChallenge,
    codeChallengeMethod,
    state: params.get("state") ?? undefined,
    resource: params.get("resource") ?? undefined,
  };
}
