/**
 * 홈 맨 위 줄·탭 바탕이 지금 배너의 맨 위 색을 따라간다(2026-12-06 운영자, 시안 4번).
 * 색은 서버가 배너 그림에서 계산해 준다(`HomeBanner.topColor`, 그림 서버 CORS가 들쭉날쭉해 화면에서 읽지 않음).
 *
 * - white: 색이 없을 때(배너를 못 받음·다른 탭·흰 판이 맨 위에 닿을 만큼 내림) — 지금까지의 흰 머리줄
 * - light: 밝은 배너 — 글씨는 검정
 * - dark: 어두운 배너 — 글씨는 흰색
 */
export type HomeTopTone = "white" | "light" | "dark";

const HEX = /^#[0-9a-f]{6}$/i;
const DARK_TEXT = "#1F1F1E"; // gray-900

/** `#RRGGBB`만 받는다(빈 값·엉뚱한 값은 null → 흰 머리줄) */
export function parseHexColor(value: string | null | undefined): string | null {
  return value && HEX.test(value) ? value.toUpperCase() : null;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** 바탕색에 흰 글씨와 검정 글씨 중 더 또렷한 쪽 */
export function toneOf(hex: string): Exclude<HomeTopTone, "white"> {
  const l = luminance(hex);
  return contrast(l, 1) > contrast(l, luminance(DARK_TEXT)) ? "dark" : "light";
}
