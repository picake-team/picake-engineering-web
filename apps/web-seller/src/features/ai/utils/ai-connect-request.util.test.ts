import { describe, expect, it } from "vitest";
import { readAiConnectRequest } from "@/apps/web-seller/features/ai/utils/ai-connect-request.util";

const QUERY = {
  client_id: "https://claude.ai/oauth/client",
  redirect_uri: "https://claude.ai/api/mcp/auth_callback",
  response_type: "code",
  code_challenge: "challenge",
  code_challenge_method: "S256",
};

describe("readAiConnectRequest", () => {
  it("AI 앱이 주소에 적어 보낸 값을 서버가 받는 이름으로 읽는다", () => {
    const params = new URLSearchParams({
      ...QUERY,
      state: "s",
      resource: "https://seller.picakes.com/mcp",
    });
    expect(readAiConnectRequest(params)).toEqual({
      clientId: QUERY.client_id,
      redirectUri: QUERY.redirect_uri,
      responseType: "code",
      codeChallenge: "challenge",
      codeChallengeMethod: "S256",
      state: "s",
      resource: "https://seller.picakes.com/mcp",
    });
  });

  it.each(Object.keys(QUERY))("%s가 빠졌으면 null", (key) => {
    const params = new URLSearchParams(QUERY);
    params.delete(key);
    expect(readAiConnectRequest(params)).toBeNull();
  });
});
