import { describe, expect, it } from "vitest";
import {
  CakeSizeDisplayName,
  CustomOptionType,
} from "@/apps/web-seller/features/product/types/product.dto";
import { readSmartstoreTables } from "./smartstore-file.util";

// 스마트스토어센터 파일을 본뜬 예시(실제 가게 데이터 아님)
const PHOTO = "http://shop1.phinf.naver.net/20260101_1/main.jpg";
const LIST_HEADER = [
  "그룹상품번호",
  "상품번호(스마트스토어)",
  "판매자상품코드",
  "상품명",
  "판매상태",
  "판매가",
  "할인가",
  "대표이미지 URL",
];
const listRow = (over: Partial<Record<(typeof LIST_HEADER)[number], string>> = {}) => {
  const cells: Record<string, string> = {
    그룹상품번호: "900",
    "상품번호(스마트스토어)": "5589414763",
    상품명: "환갑 떡케이크 3호+1호 2단",
    판매상태: "판매중",
    판매가: "50000",
    할인가: "45000",
    "대표이미지 URL": PHOTO,
    ...over,
  };
  return LIST_HEADER.map((name) => cells[name] ?? "");
};
const list = (...rows: string[][]) => readSmartstoreTables("상품.csv", [[LIST_HEADER, ...rows]]);

const FORM_HEADER = [
  "상품명*",
  "판매가*",
  "대표 이미지",
  "추가 이미지",
  "옵션형태",
  "옵션명",
  "옵션값",
  "옵션가",
];
const form = (type: string, names: string, values: string, prices = "", more = "") =>
  readSmartstoreTables("양식.xlsx", [
    [
      ["안내: 별표는 꼭 적어 주세요"],
      FORM_HEADER,
      ["꽃 떡케이크", "45,000", PHOTO, more, type, names, values, prices],
    ],
  ]).items[0].file;

describe("상품 목록 파일", () => {
  it("번호·이름·가격·대표 사진·이름에 적힌 사이즈를 읽고, 옛 사진 주소는 지금 주소로 바꾼다", () => {
    const { items, left } = list(listRow());
    expect(left).toBe(0);
    expect(items[0]).toMatchObject({
      itemKey: "shop-5589414763",
      source: "SMARTSTORE",
      name: "환갑 떡케이크 3호+1호 2단",
      price: 45000,
      imageUrl: "https://shop-phinf.pstatic.net/20260101_1/main.jpg",
      sizeHint: {
        displayName: CakeSizeDisplayName.SIZE_3,
        topDisplayName: CakeSizeDisplayName.SIZE_1,
      },
      file: { originalPrice: 50000, options: [], optionsSkipped: false },
    });
  });

  it("할인가가 비었거나 판매가와 같으면 판매가로", () => {
    expect(list(listRow({ 할인가: "" })).items[0]).toMatchObject({
      price: 50000,
      file: { originalPrice: 50000 },
    });
    expect(list(listRow({ 할인가: "-" })).items[0].price).toBe(50000);
    expect(list(listRow({ 할인가: "50000" })).items[0].price).toBe(50000);
  });

  it("팔지 않거나 사진·가격이 없는 상품은 빼고 몇 개인지 알린다", () => {
    const row = (no: string, over: Parameters<typeof listRow>[0]) =>
      listRow({ "상품번호(스마트스토어)": no, ...over });
    const { items, left } = list(
      row("1", {}),
      row("2", { 판매상태: "판매중지" }),
      row("3", { 판매상태: "승인대기" }),
      row("4", { "대표이미지 URL": "" }),
      row("5", { 판매가: "", 할인가: "" }),
      row("6", { 판매상태: "품절" }),
    );
    expect(items.map((i) => i.itemKey)).toEqual(["shop-1", "shop-6"]);
    expect(left).toBe(4);
  });

  it("네이버가 아닌 곳의 사진 주소는 쓰지 않는다", () => {
    expect(() => list(listRow({ "대표이미지 URL": "https://example.com/a.jpg" }))).toThrow(
      "가져올 상품이 없어요",
    );
  });

  it("상품 파일이 아니면 까닭을 알린다", () => {
    expect(() => readSmartstoreTables("주문.csv", [[["주문번호", "받는 사람"]]])).toThrow(
      "상품명과 판매가가 있는 파일이 아니에요",
    );
  });
});

describe("일괄 등록·수정 파일의 추가 사진·옵션", () => {
  it("추가 사진은 줄바꿈·쉼표로 나뉘어 있어도 읽고, 모두 8장까지", () => {
    const more = Array.from(
      { length: 9 },
      (_, i) => `https://shop-phinf.pstatic.net/${i}.jpg`,
    ).join(",\n");
    expect(form("", "", "", "", more)?.imageUrls).toHaveLength(8);
  });

  it("옵션 하나는 '하나 고르기(필수)'로, 옵션가는 추가금으로", () => {
    expect(form("조합형", "맛", "백설기,흑임자", "0,5000")).toMatchObject({
      optionsSkipped: false,
      options: [
        {
          type: CustomOptionType.SINGLE_SELECT,
          name: "맛",
          required: true,
          choices: [
            { label: "백설기", price: 0 },
            { label: "흑임자", price: 5000 },
          ],
        },
      ],
    });
  });

  it("사이즈를 고르는 옵션은 사이즈로 넣는다", () => {
    const file = form("조합형", "사이즈", "1호,2호,3호+1호 2단", "0,20000,60000");
    expect(file?.options).toEqual([]);
    expect(file?.sizes).toMatchObject([
      { displayName: CakeSizeDisplayName.SIZE_1, lengthCm: 15, price: 0 },
      { displayName: CakeSizeDisplayName.SIZE_2, lengthCm: 18, price: 20000 },
      {
        displayName: CakeSizeDisplayName.SIZE_3,
        topDisplayName: CakeSizeDisplayName.SIZE_1,
        price: 60000,
      },
    ]);
  });

  it("단독형은 여러 묶음도 읽는다", () => {
    const file = form("단독형", "맛\n초", "백설기,흑임자\n기본초,숫자초");
    expect(file?.options.map((o) => o.name)).toEqual(["맛", "초"]);
  });

  it("엮인 조합형·뺄셈 금액·개수가 안 맞는 금액·모르는 사이즈는 넣지 않고 알린다", () => {
    const skipped = { options: [], sizes: undefined, optionsSkipped: true };
    expect(form("조합형", "맛\n초", "백설기,흑임자\n기본초,숫자초")).toMatchObject(skipped);
    expect(form("조합형", "맛", "백설기,흑임자", "0,-5000")).toMatchObject(skipped);
    expect(form("조합형", "맛", "백설기,흑임자", "0")).toMatchObject(skipped);
    expect(form("조합형", "사이즈", "소,중,대", "0,1,2")).toMatchObject(skipped);
  });
});
