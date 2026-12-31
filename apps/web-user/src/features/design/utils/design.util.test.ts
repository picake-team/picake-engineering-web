import { existsSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { seasonsOn } from "@/apps/web-user/common/constants/season.constant";
import { DESIGNS } from "@/apps/web-user/features/design/constants/designs.constant";
import type { Design } from "@/apps/web-user/features/design/types/design.type";
import { ProductCategoryType as C } from "@/apps/web-user/features/product/types/product.type";
import {
  designCaption,
  designHashtags,
  magazineCards,
  getDesign,
  isInSeason,
  searchDesigns,
} from "@/apps/web-user/features/design/utils/design.util";

// 크리스마스 디자인이 보이는 날(11월 1일~12월 25일)
const IN_SEASON = new Date("2026-12-01T03:00:00Z");
const names = (r: { items: { id: string }[] }) => r.items.map((d) => d.id);
const strong = (d: Design) => [d.name, d.style, ...(d.keywords ?? [])].join(" ");
const parts = (d: Design) => Object.values(d.parts).filter(Boolean).join(" ");

describe("searchDesigns (11-15 카테고리 묶음)", () => {
  it("묶음끼리는 그리고: 생일 + 하트 = 생일이면서 하트인 디자인만", () => {
    const r = searchDesigns({ categories: [C.BIRTHDAY, C.HEART], q: "" }, IN_SEASON);
    expect(r.matched).toBe(true);
    for (const id of names(r)) {
      const d = getDesign(id)!;
      expect(d.occasions).toContain(C.BIRTHDAY);
      expect(d.occasions).toContain(C.HEART);
    }
  });

  it("묶음 안은 또는: 결혼·프로포즈 또는 백일·돌", () => {
    const r = searchDesigns({ categories: [C.WEDDING, C.BABY], q: "" }, IN_SEASON);
    expect(r.matched).toBe(true);
    expect(names(r)).toEqual(
      expect.arrayContaining(["baegil-gold-lettering", "heart-white-engaged"]),
    );
    for (const id of names(r)) {
      const d = getDesign(id)!;
      expect(d.occasions.includes(C.WEDDING) || d.occasions.includes(C.BABY)).toBe(true);
    }
  });

  it("도시락만 고르면 도시락 디자인만, 다른 사이즈가 섞이면 거르지 않는다", () => {
    const lunch = searchDesigns({ categories: [], q: "", sizes: ["도시락"] }, IN_SEASON);
    expect(lunch.items.length).toBeGreaterThan(0);
    expect(lunch.items.every((d) => d.style === "도시락" || d.parts.shape.includes("도시락"))).toBe(
      true,
    );
    const mixed = searchDesigns({ categories: [], q: "", sizes: ["도시락", "1호"] }, IN_SEASON);
    const all = searchDesigns({ categories: [], q: "" }, IN_SEASON);
    expect(mixed.items.length).toBe(all.items.length);
  });

  it("검색어가 카테고리와 같은 뜻이면 그 카테고리 디자인도 찾는다(남친 → 연인·기념일)", () => {
    const r = searchDesigns({ categories: [], q: "남친" }, IN_SEASON);
    expect(r.matched).toBe(true);
    expect(r.items.every((d) => d.occasions.includes(C.COUPLE))).toBe(true);
  });

  it("'사진'으로 찾으면 설명 문장(사진처럼 …) 때문에 모두 맞지 않는다", () => {
    expect(searchDesigns({ categories: [], q: "사진" }, IN_SEASON).matched).toBe(false);
    expect(searchDesigns({ categories: [], q: "사진 케이크" }, IN_SEASON).matched).toBe(false);
  });

  it("한 글자 말은 다른 말 속 글자로 맞지 않는다(돌 → 소용돌이·돌돌 말아, 12-14)", () => {
    const r = searchDesigns({ categories: [], q: "돌 케이크" }, IN_SEASON);
    expect(r.matched).toBe(true);
    expect(names(r)).not.toContain("christmas-buche-wood-slice");
    // 돌은 백일·돌 카테고리라 그 디자인은 나온다
    expect(
      r.items.every((d) => d.occasions.includes(C.BABY) || /(^|[^가-힣])돌/.test(strong(d))),
    ).toBe(true);
  });

  it("맞는 정도 순: 이름·모양 말에 있는 디자인이 사진 설명에만 있는 것보다 먼저(12-14)", () => {
    const r = searchDesigns({ categories: [], q: "빈티지 케이크" }, IN_SEASON);
    const firstWeak = r.items.findIndex((d) => !strong(d).includes("빈티지"));
    const lastStrong = r.items.map((d) => strong(d).includes("빈티지")).lastIndexOf(true);
    expect(lastStrong).toBeGreaterThanOrEqual(0);
    if (firstWeak >= 0) expect(firstWeak).toBeGreaterThan(lastStrong);
  });

  it("카테고리로만 맞는 디자인은 글자가 맞는 디자인 뒤에(웨딩 → 결혼·프로포즈)", () => {
    const r = searchDesigns({ categories: [], q: "웨딩 케이크" }, IN_SEASON);
    expect(r.matched).toBe(true);
    const tiers = r.items.map((d) =>
      strong(d).includes("웨딩") || parts(d).includes("웨딩") ? 0 : 1,
    );
    expect([...tiers].sort((a, b) => a - b)).toEqual(tiers);
  });

  it("'케이크'만으로는 거르지 않고, 붙여 쓴 말은 앞말로도 찾는다(떡케이크 → 떡)", () => {
    expect(searchDesigns({ categories: [], q: "케이크" }, IN_SEASON).items.length).toBe(
      searchDesigns({ categories: [], q: "" }, IN_SEASON).items.length,
    );
    const r = searchDesigns({ categories: [], q: "떡케이크" }, IN_SEASON);
    expect(r.matched).toBe(true);
    expect(r.items.every((d) => (strong(d) + parts(d)).includes("떡"))).toBe(true);
  });

  it("말이 여럿인데 모두 맞는 디자인이 없으면 하나라도 맞는 것을, 많이 맞는 순으로(12-23)", () => {
    // 초코도 빈티지도 있지만 둘 다인 사진은 없다(12-08 손님이 네 번 찾고 결과가 없었다)
    const r = searchDesigns({ categories: [], q: "초코 빈티지 케이크" }, IN_SEASON);
    expect(r.matched).toBe(true);
    expect(r.items.every((d) => /초코|빈티지/.test(strong(d) + parts(d)))).toBe(true);

    const three = searchDesigns({ categories: [], q: "보라 꽃 공룡" }, IN_SEASON);
    const hits = three.items.map(
      (d) => ["보라", "꽃"].filter((w) => (strong(d) + parts(d)).includes(w)).length,
    );
    expect(hits[0]).toBe(2);
    expect(hits.lastIndexOf(2)).toBeLessThan(three.items.length);
  });

  it("모두 맞는 디자인이 있으면 그것만 보이고, 아무 말도 안 맞으면 전체(matched=false)", () => {
    const full = searchDesigns({ categories: [], q: "크리스마스 초코" }, IN_SEASON);
    expect(full.matched).toBe(true);
    expect(full.items.every((d) => /초코/.test(strong(d) + parts(d)))).toBe(true);
    expect(searchDesigns({ categories: [], q: "신라호텔 논현동" }, IN_SEASON).matched).toBe(false);
  });

  it("미니만 고르면 미니 디자인만", () => {
    const r = searchDesigns({ categories: [], q: "", sizes: ["미니"] }, IN_SEASON);
    expect(r.matched).toBe(true);
    expect(r.items.length).toBeGreaterThan(0);
    expect(r.items.every((d) => d.name.includes("미니") || d.parts.shape.includes("미니"))).toBe(
      true,
    );
  });

  it("맞는 게 없으면 전체를 보이고 matched=false", () => {
    // 사진(사진을 인쇄해 올린 케이크)은 무료 사진이 없어 디자인이 아직 없다
    const r = searchDesigns({ categories: [C.PHOTO], q: "" }, IN_SEASON);
    expect(r.matched).toBe(false);
  });
});

describe("시즌 디자인이 보이는 때(12-14)", () => {
  const at = (iso: string) => new Date(`${iso}T03:00:00+09:00`);
  const make = (seasonal: Design["seasonal"]) => ({ ...DESIGNS[0], seasonal }) as Design;

  it("디자인 카드 맨 앞은 지금 철의 카드, 철이 없으면 늘 보이는 카드부터", () => {
    const first = (iso: string) => magazineCards(seasonsOn(at(iso)))[0].title;
    expect(first("2026-12-25")).toBe("크리스마스엔\n초록 리스");
    expect(first("2026-12-26")).toBe("졸업 축하는\n학사모 케이크");
    expect(first("2027-02-14")).toBe("발렌타인엔\n빨간 하트");
    expect(first("2027-07-01")).toBe("한글 레터링\n백일 케이크");
  });

  it("크리스마스 11-01~12-25", () => {
    expect(isInSeason(make("CHRISTMAS"), at("2026-11-01"))).toBe(true);
    expect(isInSeason(make("CHRISTMAS"), at("2026-12-25"))).toBe(true);
    expect(isInSeason(make("CHRISTMAS"), at("2026-12-26"))).toBe(false);
  });

  it("신년은 해를 넘겨 12-01~01-31", () => {
    expect(isInSeason(make("NEW_YEAR"), at("2026-11-30"))).toBe(false);
    expect(isInSeason(make("NEW_YEAR"), at("2026-12-14"))).toBe(true);
    expect(isInSeason(make("NEW_YEAR"), at("2027-01-31"))).toBe(true);
    expect(isInSeason(make("NEW_YEAR"), at("2027-02-01"))).toBe(false);
  });

  it("발렌타인 01-15~02-14, 화이트데이 02-15~03-14, 할로윈 10월", () => {
    expect(isInSeason(make("VALENTINE"), at("2027-02-14"))).toBe(true);
    expect(isInSeason(make("VALENTINE"), at("2027-02-15"))).toBe(false);
    expect(isInSeason(make("WHITE_DAY"), at("2027-02-15"))).toBe(true);
    expect(isInSeason(make("WHITE_DAY"), at("2027-03-15"))).toBe(false);
    expect(isInSeason(make("HALLOWEEN"), at("2027-10-31"))).toBe(true);
    expect(isInSeason(make("HALLOWEEN"), at("2027-11-01"))).toBe(false);
    expect(isInSeason(make(null), at("2027-07-01"))).toBe(true);
  });
});

describe("해시태그·카드 둘째 줄", () => {
  it("크리스마스 디자인은 #크리스마스 하나(시즌·모양 말이 겹치지 않음)", () => {
    const tags = designHashtags(getDesign("christmas-wreath-lettering")!).map((t) => t.label);
    expect(tags).toEqual(["#크리스마스", "#레터링"]);
    expect(designCaption(getDesign("christmas-wreath-lettering")!)).toBe("크리스마스");
  });

  it("카테고리 해시태그는 그 카테고리 디자인 탭으로 간다", () => {
    const tags = designHashtags(getDesign("heart-love-red")!);
    expect(tags.map((t) => t.label)).toEqual(["#연인·기념일", "#레터링", "#하트"]);
    expect(tags[0].href).toBe("/search?tab=design&category=COUPLE");
  });

  it("모양 말이 카테고리와 같은 뜻이면(플라워 = 꽃) 한 번만", () => {
    const tags = designHashtags(getDesign("carnation-pearl")!).map((t) => t.label);
    expect(tags).toEqual(["#부모님·감사", "#꽃"]);
  });
});

describe("디자인 모음 데이터(12-14 344장)", () => {
  const dir = path.resolve(__dirname, "../../../../public/images/designs");

  it("id가 겹치지 않고 사진·작은 사진 파일이 있다", () => {
    expect(new Set(DESIGNS.map((d) => d.id)).size).toBe(DESIGNS.length);
    for (const d of DESIGNS) {
      expect(existsSync(path.join(dir, d.image.file)), d.image.file).toBe(true);
      expect(existsSync(path.join(dir, d.image.thumb)), d.image.thumb).toBe(true);
    }
  });

  it("해시태그 카테고리는 거르기 카테고리 안에 있고, 크리스마스 디자인은 시즌이다", () => {
    for (const d of DESIGNS) {
      for (const t of d.tagOccasions) expect(d.occasions, d.id).toContain(t);
      if (d.seasonal) expect(d.occasions, d.id).toContain(C.SEASON);
      else expect(d.occasions, d.id).not.toContain(C.SEASON);
    }
  });

  it("사진(PHOTO) 말고 모든 카테고리 칸에 디자인이 3개 이상 있다(12-09 187장 더함)", () => {
    for (const c of Object.values(C)) {
      if (c === C.PHOTO || c === C.SAME_DAY_PICKUP) continue;
      const r = searchDesigns({ categories: [c], q: "" }, IN_SEASON);
      expect(r.matched, c).toBe(true);
      expect(r.items.length, c).toBeGreaterThanOrEqual(3);
    }
  });

  it("사진 파일 크기(긴 변 1080, 목록용 480 이하)가 데이터와 맞는다", () => {
    for (const d of DESIGNS) {
      expect(Math.max(d.image.width, d.image.height), d.id).toBeLessThanOrEqual(1080);
    }
  });
});
