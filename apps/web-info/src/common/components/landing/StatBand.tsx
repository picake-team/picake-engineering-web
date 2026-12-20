import { WRAP } from "@/apps/web-info/common/components/landing/landing.styles";

/**
 * 첫 화면 바로 아래 숫자 띠(운영자 2026-12-20, 사장님 소개에 먼저 넣고 같은 날 손님 소개에도 같은 문장).
 * 숫자를 문장에 넣고 형광펜을 칠한다(첫 화면 휴대폰 형광펜과 같은 분홍빛). 숫자·기준 달과 세는 법은 `site-stats.constants.ts`.
 * - 휴대폰: 첫 화면 바탕이 그대로 이어지고(`tone`은 `PhotoHero`와 같게 — 손님 흰색, 사장님 연한 회색) 얇은 선 아래에 두 줄
 * - PC: 흰 바탕에 한 줄(쉼표로 잇는다)
 * 기준 달은 문장 밑에 작게 적는다.
 */
export function StatBand({
  tone = "dark",
  lines,
  asOf,
}: {
  tone?: "dark" | "light";
  /** 줄마다 앞말·숫자(형광펜)·뒷말. 휴대폰은 줄을 나누고 PC는 쉼표로 잇는다 */
  lines: readonly { before: string; value: string; after: string }[];
  asOf: string;
}) {
  const light = tone === "light";
  return (
    <section
      aria-label="숫자로 보는 픽케이크"
      className={`pb-8 md:bg-white md:py-12 ${light ? "bg-gray-50" : "bg-white"}`}
    >
      <div className={WRAP}>
        {/* 선은 바탕에 맞춰 같은 세기로 보이게(연한 회색 위 #DEDEDC, 흰 바탕 위 gray-100) */}
        <div
          className={`border-t pt-7 text-center md:border-0 md:pt-0 ${
            light ? "border-[#DEDEDC]" : "border-gray-100"
          }`}
        >
          <p className="text-[clamp(18px,5.4vw,21px)] leading-[1.5] font-extrabold tracking-[-0.03em] text-balance text-gray-900 md:text-[28px] lg:text-[34px]">
            {lines.map((line, index) => (
              <span key={line.value}>
                {index > 0 && (
                  <>
                    <span className="hidden md:inline">, </span>
                    <br className="md:hidden" />
                  </>
                )}
                {line.before}{" "}
                <strong className="bg-[linear-gradient(transparent_56%,rgba(255,101,62,0.38)_56%)] px-0.5 font-extrabold whitespace-nowrap md:px-1">
                  {line.value}
                </strong>{" "}
                {line.after}
              </span>
            ))}
          </p>
          <p className="mt-2.5 text-[12px] text-gray-600 md:mt-3.5 md:text-[13px]">{asOf}</p>
        </div>
      </div>
    </section>
  );
}
