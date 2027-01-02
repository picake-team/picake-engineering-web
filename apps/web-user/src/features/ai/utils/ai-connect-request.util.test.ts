import { describe, expect, it } from "vitest";
import { readAiConnectRequest } from "@/apps/web-user/features/ai/utils/ai-connect-request.util";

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
      resource: "https://picakes.com/mcp",
    });
    expect(readAiConnectRequest(params)).toEqual({
      clientId: QUERY.client_id,
      redirectUri: QUERY.redirect_uri,
      responseType: "code",
      codeChallenge: "challenge",
      codeChallengeMethod: "S256",
      state: "s",
      resource: "https://picakes.com/mcp",
    });
  });

  it("PKCE가 없어도 읽는다(미리 정해 둔 AI인지는 서버가 본다)", () => {
    const params = new URLSearchParams({ ...QUERY, client_id: "picake-playmcp" });
    params.delete("code_challenge");
    params.delete("code_challenge_method");
    expect(readAiConnectRequest(params)).toMatchObject({
      clientId: "picake-playmcp",
      codeChallenge: undefined,
      codeChallengeMethod: undefined,
    });
  });

  it.each(["client_id", "redirect_uri", "response_type"])("%s가 빠졌으면 null", (key) => {
    const params = new URLSearchParams(QUERY);
    params.delete(key);
    expect(readAiConnectRequest(params)).toBeNull();
  });
});
