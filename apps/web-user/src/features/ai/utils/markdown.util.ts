/** AI에게 주는 글(짧은 마크다운)을 잇는 것들. 빈 값은 뺀다 */
type Text = string | false | 0 | null | undefined;

export const joinText = (...parts: Text[]) => parts.filter(Boolean).join(" · ");

/** 한 칸은 늘 한 줄. 가게나 손님이 줄을 바꿔 쓴 글이 다른 칸이나 제목처럼 읽히지 않는다 */
export const bullets = (...items: Text[]) =>
  items
    .filter((item) => !!item)
    .map((item) => `- ${String(item).replace(/\s*\n\s*/g, " ")}`)
    .join("\n");

export const sections = (...parts: Text[]) => parts.filter(Boolean).join("\n\n");
