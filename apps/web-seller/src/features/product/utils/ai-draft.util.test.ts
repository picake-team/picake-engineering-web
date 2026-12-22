import { describe, expect, it } from "vitest";
import {
  AI_DRAFT_INPUT_LIMITS,
  buildDescriptionDraftRequest,
  hasSellerCheckMark,
  splitBySellerCheckMark,
} from "@/apps/web-seller/features/product/utils/ai-draft.util";

describe("판매자 확인 필요 표시", () => {
  it("두 형태를 모두 찾는다 (저장 막기 기준)", () => {
    expect(hasSellerCheckMark("<p>보관은 [판매자 확인 필요]</p>")).toBe(true);
    expect(hasSellerCheckMark("<p>소비기한은 [판매자 확인 필요: 제작일 기준]입니다</p>")).toBe(
      true,
    );
    expect(hasSellerCheckMark("<p>판매자 확인을 마쳤어요</p>")).toBe(false);
    expect(hasSellerCheckMark(undefined)).toBe(false);
  });

  it("강조할 부분을 나눈다", () => {
    expect(splitBySellerCheckMark("앞 [판매자 확인 필요: 크기] 뒤 [판매자 확인 필요]")).toEqual([
      { text: "앞 ", isMark: false },
      { text: "[판매자 확인 필요: 크기]", isMark: true },
      { text: " 뒤 ", isMark: false },
      { text: "[판매자 확인 필요]", isMark: true },
    ]);
  });
});

describe("AI 초안 요청 만들기(서버 한도 안으로, 12-22 검토)", () => {
  it("네이버에서 가져온 긴 설명·옵션 요약은 서버 한도까지 잘라 보낸다", () => {
    const req = buildDescriptionDraftRequest({
      productName: "  딸기 생크림 케이크  ",
      source: "가".repeat(5000),
      facts: "나".repeat(2500),
      optionSummary: "다".repeat(1500),
    });
    expect(req.productName).toBe("딸기 생크림 케이크");
    expect(req.sourceText).toHaveLength(AI_DRAFT_INPUT_LIMITS.SOURCE);
    expect(req.sellerFacts).toHaveLength(AI_DRAFT_INPUT_LIMITS.FACTS);
    expect(req.optionSummary).toHaveLength(AI_DRAFT_INPUT_LIMITS.OPTIONS);
  });

  it("빈 칸은 보내지 않는다", () => {
    expect(
      buildDescriptionDraftRequest({
        productName: "케이크",
        source: " ",
        facts: "",
        optionSummary: "",
      }),
    ).toEqual({
      productName: "케이크",
      sourceText: undefined,
      sellerFacts: undefined,
      optionSummary: undefined,
    });
  });
});
