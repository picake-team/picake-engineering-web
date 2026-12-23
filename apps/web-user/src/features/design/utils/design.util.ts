import { DESIGNS } from "@/apps/web-user/features/design/constants/designs.constant";
import type {
  Design,
  DesignPart,
  DesignSeason,
} from "@/apps/web-user/features/design/types/design.type";
import { ProductCategoryType } from "@/apps/web-user/features/product/types/product.type";
import {
  PRODUCT_CATEGORY_GROUPS,
  PRODUCT_CATEGORY_LABEL,
  matchesProductCategories,
  productCategoryFromKeyword,
} from "@/apps/web-user/features/product/constants/product-category.constant";
import { buildCategorySearchHref } from "@/apps/web-user/features/search/utils/search-category.util";
import type { QuoteDraftPhoto } from "@/apps/web-user/features/quote/store/quote-draft.store";
import { kstMonthDay } from "@/apps/web-user/common/utils/date.util";

/**
 * 디자인 사진은 미리 줄여 넣었다(목록용 `-s` 320×480 평균 37KB, 큰 사진 720×1080 평균 139KB).
 * 손님 웹은 사진을 변환 없이 원본 그대로 보내므로(next.config.ts images.unoptimized) 목록에는 꼭 `-s`를 쓴다
 */
export const DESIGN_IMAGE_BASE = "/images/designs";
export const designImageSrc = (file: string) => `${DESIGN_IMAGE_BASE}/${file}`;

const BY_ID = new Map(DESIGNS.map((d) => [d.id, d]));
export const getDesign = (id: string | null | undefined): Design | null =>
  (id && BY_ID.get(id)) || null;

/**
 * 시즌 디자인이 보이는 때(한국 날짜, 처음·끝 날 포함)와 해시태그 이름.
 * 크리스마스 11-01~12-25, 신년 12-01~01-31(해를 넘김), 발렌타인 01-15~02-14, 화이트데이 02-15~03-14, 할로윈 10월
 */
export const SEASON_WINDOWS: Record<
  DesignSeason,
  { from: [number, number]; to: [number, number]; label: string }
> = {
  CHRISTMAS: { from: [11, 1], to: [12, 25], label: "크리스마스" },
  NEW_YEAR: { from: [12, 1], to: [1, 31], label: "신년" },
  VALENTINE: { from: [1, 15], to: [2, 14], label: "발렌타인" },
  WHITE_DAY: { from: [2, 15], to: [3, 14], label: "화이트데이" },
  HALLOWEEN: { from: [10, 1], to: [10, 31], label: "할로윈" },
};

/** 시즌 디자인은 그 날 무렵에만 보인다(SEASON_WINDOWS) */
export function isInSeason(d: Design, now = new Date()): boolean {
  if (!d.seasonal) return true;
  const { from, to } = SEASON_WINDOWS[d.seasonal];
  const [m, day] = kstMonthDay(now);
  const v = m * 100 + day;
  const start = from[0] * 100 + from[1];
  const end = to[0] * 100 + to[1];
  return start <= end ? v >= start && v <= end : v >= start || v <= end;
}

export function visibleDesigns(now = new Date()): Design[] {
  return DESIGNS.filter((d) => isInSeason(d, now));
}

/** 홈 매거진 카드(정해 둔 순서, 시즌이 지난 카드는 뺀다) */
export function magazineDesigns(now = new Date()): Design[] {
  return visibleDesigns(now)
    .filter((d) => d.magazine)
    .sort((a, b) => (a.magazine?.order ?? 0) - (b.magazine?.order ?? 0));
}

/**
 * 검색어에서 빼는 말: 모든 디자인에 해당해 거르는 힘이 없다(케이크·주문제작·커스텀…).
 * 이런 말만 있으면 디자인 전체를 맞는 것으로 보인다(12-14 요즘 뜨는 "주문제작 케이크"·"커스텀 케이크")
 */
const CAKE_WORDS = new Set([
  "케이크",
  "케익",
  "주문제작",
  "주문",
  "제작",
  "커스텀",
  "디자인",
  "수제",
  "맞춤",
]);
const CAKE_TAIL = /(케이크|케익)$/;

/** 검색어 한 말을 디자인 글에서 찾을 꼴들("떡케이크" → 떡케이크·떡) */
function wordForms(token: string): string[] {
  const forms = [token];
  const base = token.replace(CAKE_TAIL, "");
  if (base && base !== token) forms.push(base);
  return forms;
}

/** 디자인 글을 말 단위로(한 글자 말은 말 머리에서만 맞춘다) */
const splitWords = (text: string) => text.split(/[^0-9a-z가-힣]+/).filter(Boolean);

/** 한 글자 말 뒤에 붙어도 같은 말로 보는 꼬리(꽃을·꽃처럼·돌 모양) */
const ONE_SYLLABLE_TAILS = [
  "",
  "은",
  "는",
  "이",
  "가",
  "을",
  "를",
  "과",
  "와",
  "의",
  "에",
  "로",
  "으로",
  "처럼",
  "만",
  "도",
  "모양",
  "장식",
];

/**
 * 한 글자 말(돌·꽃·떡·쑥)은 다른 말 속 글자로 맞지 않게 한다
 * ("돌"이 "소용돌이"·"돌돌 말아"에 맞아 부쉬 드 노엘이 돌 케이크로 나오던 것, 12-14).
 * 이름·모양 말에서는 말 머리면 맞고(꽃다발), 사진 설명에서는 그 말 그대로일 때만 맞는다("돌려 놓고"는 돌이 아니다)
 */
function textHas(text: string, form: string, strict = false): boolean {
  if (form.length >= 2) return text.includes(form);
  return splitWords(text).some((w) =>
    strict
      ? ONE_SYLLABLE_TAILS.some((tail) => w === form + tail)
      : w.startsWith(form) && !w.startsWith(form + form),
  );
}

/** 이름·모양 말·검색용 말·해시태그 이름: 여기서 맞으면 가장 먼저 */
function strongText(d: Design): string {
  return [d.name, d.style, ...(d.keywords ?? []), ...d.tagOccasions.map((o) => tagLabel(d, o))]
    .join(" ")
    .toLowerCase();
}

/** 사진에서 읽은 것(모양·색·장식·글자). 설명 문장은 모두 "사진처럼 …"이라 넣지 않는다(11-15 검토) */
function partsText(d: Design): string {
  return Object.values(d.parts)
    .filter((v): v is string => !!v)
    .join(" ")
    .toLowerCase();
}

/**
 * 검색어와 맞는 정도(작을수록 위). 맞지 않으면 null.
 * 0 이름·모양 말·검색용 말·해시태그 / 1 사진에서 읽은 것 / 2 같은 뜻 카테고리(사진으로 확실) / 3 같은 뜻 카테고리(넓게)
 */
function designMatchTier(
  d: Design,
  tokens: string[],
  keywordCategory: ProductCategoryType | undefined,
): number | null {
  const strong = strongText(d);
  const parts = partsText(d);
  let worst = 0;
  let allText = tokens.length > 0;
  for (const token of tokens) {
    const forms = wordForms(token);
    if (forms.some((f) => textHas(strong, f))) continue;
    if (forms.some((f) => textHas(parts, f, true))) {
      worst = Math.max(worst, 1);
      continue;
    }
    allText = false;
    break;
  }
  if (allText) return worst;
  if (keywordCategory && d.tagOccasions.includes(keywordCategory)) return 2;
  if (keywordCategory && d.occasions.includes(keywordCategory)) return 3;
  return null;
}

/** 말마다 따로 맞춰 하나라도 맞는 디자인을, 많이 맞는 것·맞는 정도 순으로 */
function partialMatches(designs: Design[], tokens: string[]): Design[] {
  const words = tokens.map((token) => ({ token, category: productCategoryFromKeyword(token) }));
  return designs
    .map((d, index) => {
      const tiers = words
        .map(({ token, category }) => designMatchTier(d, [token], category))
        .filter((tier): tier is number => tier !== null);
      return { d, index, hits: tiers.length, tier: Math.min(...tiers) };
    })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.tier - b.tier || a.index - b.index)
    .map((x) => x.d);
}

/**
 * 검색 결과 디자인 탭: 카테고리(묶음 안은 또는, 묶음끼리는 그리고) 또는 검색어로 거른다(맞는 게 없으면 전체).
 * 검색어가 카테고리와 같은 뜻이면(남친 → 연인·기념일) 그 카테고리 디자인도 찾는다(상품 검색과 같게).
 * 2026-12-14: 맞는 정도 순으로 세운다 — 이름·모양 말·검색용 말 → 사진에서 읽은 것 → 같은 뜻 카테고리.
 * 같은 정도 안은 추천순(DESIGNS 순서) 그대로.
 * 2026-12-23: 말이 둘 이상인데 모두 맞는 디자인이 없으면 하나라도 맞는 것을 보인다 — "초코 빈티지 케이크"를 네 번 찾은
 * 손님에게 초코도 빈티지도 있는데 결과가 없다고 했다(12-08)
 */
export function searchDesigns(
  {
    categories,
    q,
    sizes = [],
  }: { categories: readonly ProductCategoryType[]; q: string; sizes?: readonly string[] },
  now = new Date(),
): { items: Design[]; matched: boolean } {
  const all = visibleDesigns(now);
  let items = all;
  if (categories.length)
    items = items.filter((d) => matchesProductCategories(d.occasions, categories));
  // 사이즈는 디자인에 "도시락"·"미니"만 있다. 둘 중에서만 골랐을 때 거르고, 다른 사이즈가 섞이면 거르지 않는다
  if (sizes.length && sizes.every((s) => DESIGN_SIZES.has(s)))
    items = items.filter((d) => sizes.some((s) => designHasSize(d, s)));
  const trimmed = q.trim();
  const tokens = trimmed
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w && !CAKE_WORDS.has(w));
  if (tokens.length) {
    const keywordCategory = productCategoryFromKeyword(trimmed);
    const full = items
      .map((d, index) => ({ d, index, tier: designMatchTier(d, tokens, keywordCategory) }))
      .filter((x): x is { d: Design; index: number; tier: number } => x.tier !== null)
      .sort((a, b) => a.tier - b.tier || a.index - b.index)
      .map((x) => x.d);
    items = full.length || tokens.length < 2 ? full : partialMatches(items, tokens);
  }
  return items.length ? { items, matched: true } : { items: all, matched: false };
}

/** 비슷한 디자인: 같은 모양 먼저, 그다음 같은 상황 */
export function similarDesigns(design: Design, limit = 6, now = new Date()): Design[] {
  const others = visibleDesigns(now).filter((d) => d.id !== design.id);
  const score = (d: Design) =>
    (d.style === design.style ? 2 : 0) +
    d.occasions.filter((o) => design.occasions.includes(o)).length;
  return others
    .map((d) => ({ d, s: score(d) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.d);
}

const LUNCHBOX = "도시락";
const MINI = "미니";
/** 디자인으로 거를 수 있는 사이즈(1호·2호처럼 사진으로 모르는 것은 거르지 않는다) */
const DESIGN_SIZES = new Set([LUNCHBOX, MINI]);
function designHasSize(d: Design, size: string): boolean {
  if (size === LUNCHBOX) return d.style === LUNCHBOX || d.parts.shape.includes(LUNCHBOX);
  return d.name.includes(size) || d.parts.shape.includes(size);
}

/** 상황 카테고리(무슨 날·누구에게) */
const SITUATIONS = new Set<ProductCategoryType>(
  PRODUCT_CATEGORY_GROUPS.find((group) => group.key === "situation")?.options.map((o) => o.value) ??
    [],
);

/** 해시태그 이름. 시즌은 그 디자인의 시즌 이름(크리스마스·신년…) */
function tagLabel(d: Design, value: ProductCategoryType): string {
  if (value === ProductCategoryType.SEASON && d.seasonal) return SEASON_WINDOWS[d.seasonal].label;
  return PRODUCT_CATEGORY_LABEL[value] ?? value;
}

/** 카드 둘째 줄: 사진으로 확실한 상황 하나 + 모양("생일 · 도시락", "크리스마스") */
export function designCaption(d: Design): string {
  const situation = d.tagOccasions.find((o) => SITUATIONS.has(o));
  return [situation ? tagLabel(d, situation) : null, d.style]
    .filter((v, i, all): v is string => !!v && all.indexOf(v) === i)
    .join(" · ");
}

/**
 * 상세 이름 아래 해시태그: 사진으로 확실한 카테고리(누르면 그 카테고리 디자인) + 모양 말(누르면 그 말로 찾기).
 * 모양 말이 카테고리와 같은 뜻이면(플라워 = 꽃, 크리스마스 = 시즌) 한 번만
 */
export function designHashtags(d: Design): { label: string; href: string }[] {
  const tags = d.tagOccasions.map((o) => ({
    label: `#${tagLabel(d, o)}`,
    href: buildCategorySearchHref(o, "design"),
  }));
  const styleCategory = productCategoryFromKeyword(d.style);
  const hasStyle =
    tags.some((t) => t.label === `#${d.style}`) ||
    (styleCategory !== undefined && d.tagOccasions.includes(styleCategory));
  if (!hasStyle)
    tags.push({
      label: `#${d.style}`,
      href: `/search?tab=design&q=${encodeURIComponent(d.style)}`,
    });
  return tags;
}

/** 사진 읽기 끄기(그 휴대폰에 기억) */
const READ_OFF_KEY = "picake:photoReadOff";
export function isPhotoReadOff(): boolean {
  try {
    return window.localStorage.getItem(READ_OFF_KEY) === "1";
  } catch {
    return false;
  }
}
export function setPhotoReadOff(off: boolean) {
  try {
    if (off) window.localStorage.setItem(READ_OFF_KEY, "1");
    else window.localStorage.removeItem(READ_OFF_KEY);
  } catch {
    /* 저장 못 해도 이번 화면에서는 따른다 */
  }
}

/** 디자인 모음 사진을 요청서 사진으로(파일 대신 주소와 디자인 번호) */
export function designPhotos(ids: string[], parts: DesignPart[] = ["ALL"]): QuoteDraftPhoto[] {
  return ids
    .map((id) => getDesign(id))
    .filter((d) => d !== null)
    .map((d) => ({
      id: `design-${d.id}-${Date.now()}`,
      dataUrl: designImageSrc(d.image.file),
      designId: d.id,
      parts,
    }));
}

/** 디자인 상세 주소(어디서 왔는지 from) */
export const designDetailHref = (id: string, from?: string) =>
  `/design/${encodeURIComponent(id)}${from ? `?from=${from}` : ""}`;

/** 디자인 상세·매거진에서 요청서로 가는 주소 */
export const designQuoteHref = (ids: string[], parts?: DesignPart[]) =>
  `/quote/new?entry=DESIGN&designId=${ids.map(encodeURIComponent).join(",")}${
    parts && !parts.includes("ALL") && parts.length ? `&parts=${parts.join(",")}` : ""
  }`;
