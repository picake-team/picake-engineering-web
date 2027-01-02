import type { AiConnectRequest } from "@/apps/web-user/features/ai/types/ai-connection.type";

/**
 * 연결 화면 주소에서 AI 앱이 적어 보낸 값을 읽는다. 빠진 것이 있으면 null(맞는 값인지는 서버가 본다).
 * PKCE는 비밀값을 미리 정해 둔 AI(카카오 PlayMCP)가 빼고 올 수 있어 없어도 읽는다 — 빼도 되는 AI인지는 서버가 본다
 */
export function readAiConnectRequest(
  params: Pick<URLSearchParams, "get">,
): AiConnectRequest | null {
  const clientId = params.get("client_id");
  const redirectUri = params.get("redirect_uri");
  const responseType = params.get("response_type");
  const codeChallenge = params.get("code_challenge") ?? undefined;
  const codeChallengeMethod = params.get("code_challenge_method") ?? undefined;
  if (!clientId || !redirectUri || !responseType) return null;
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
