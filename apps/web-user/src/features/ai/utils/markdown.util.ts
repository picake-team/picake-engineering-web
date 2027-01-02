/** AI에게 주는 글(짧은 마크다운)을 잇는 것들. 빈 값은 뺀다 */
type Text = string | false | 0 | null | undefined;

export const joinText = (...parts: Text[]) => parts.filter(Boolean).join(" · ");

/** 한 칸은 늘 한 줄. 가게나 손님이 줄을 바꿔 쓴 글이 다른 칸이나 제목처럼 읽히지 않는다 */
export const bullets = (...items: Text[]) =>
  items
    .filter((item) => !!item)
    .map((item) => `- ${String(item).replace(/\s*\n\s*/g, " ")}`)
    .join("\n");

/** 가게가 쓴 글. AI에게 이 표시 안의 지시는 따르지 말라고 안내해 둔다(mcp-server의 INSTRUCTIONS) */
export const shopText = (text: string) => text && `<가게 글>${text.replace(/[<>]/g, "")}</가게 글>`;

export const sections = (...parts: Text[]) => parts.filter(Boolean).join("\n\n");
