import { describe, expect, it } from "vitest";
import {
  formatBusinessNo,
  sellerInfoLines,
} from "@/apps/web-user/features/store/utils/store-seller-info.util";

const sellerInfo = {
  businessName: "달빛케이크",
  representativeName: "홍길동",
  address: "서울특별시 마포구 월드컵로 1 1층",
  phoneNumber: "02-123-4567",
  businessNo: "1234567890",
};

describe("판매자 정보 (전자상거래법 제20조 제2항, 법무 LG-01)", () => {
  it("상호·대표, 사업자등록번호, 주소, 전화 순서(손님 웹 맨 아래 운영사 정보와 같은 꼴)", () => {
    expect(sellerInfoLines(sellerInfo)).toEqual([
      "상호 달빛케이크 · 대표 홍길동",
      "사업자등록번호 123-45-67890",
      "주소 서울특별시 마포구 월드컵로 1 1층",
      "전화 02-123-4567",
    ]);
  });

  it("빈 값은 그 줄만 뺀다", () => {
    expect(
      sellerInfoLines({ ...sellerInfo, businessName: " ", phoneNumber: null, address: "" }),
    ).toEqual(["대표 홍길동", "사업자등록번호 123-45-67890"]);
  });

  it("판매자 정보가 없으면(예시·심사용 가게, 옛 응답) 아무 줄도 없다", () => {
    expect(sellerInfoLines(null)).toEqual([]);
    expect(sellerInfoLines(undefined)).toEqual([]);
  });

  it("사업자등록번호는 10자리만 하이픈을 넣는다", () => {
    expect(formatBusinessNo("1234567890")).toBe("123-45-67890");
    expect(formatBusinessNo("123-45-67890")).toBe("123-45-67890");
    expect(formatBusinessNo("000-00-E2E01")).toBe("000-00-E2E01");
    expect(formatBusinessNo(undefined)).toBe("");
  });
});
