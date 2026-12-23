/**
 * 글자 복사. clipboard API가 없거나 막히면(앱 안 화면·오래된 브라우저) 예전 방식(execCommand)으로 한 번 더. 됐는지 돌려준다.
 * 안 됐는데 "복사했어요"라고 하면 손님이 은행 앱에 빈 칸·예전 글을 붙여 넣는다(12-23 검토, 사장님 웹 copyText와 같은 규칙)
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 아래 예전 방식으로
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

/** 복사가 안 됐을 때 띠 글(값은 화면에 보이는 것을 길게 눌러 복사) */
export const COPY_FAILED_MESSAGE = "복사하지 못했어요. 길게 눌러 복사해 주세요";
/** 값이 버튼 안에 있어 길게 눌러도 선택되지 않는 곳(가게 주소 — globals.css "앱처럼") */
export const COPY_FAILED_IN_BUTTON_MESSAGE = "복사하지 못했어요";

/**
 * 바깥 앱을 열지 못해 값을 복사한 뒤 보일 글. 복사가 안 됐으면 값을 띠에 그대로 보인다(직접 적을 수 있게).
 * 안내에 값이 이미 들어 있으면(예: "카카오톡에서 '픽케이크' 채널을 찾아 주세요") 그 안내 그대로
 */
export function copyFallbackMessage(message: string, value: string, copied: boolean): string {
  if (copied || message.includes(value)) return message;
  return `복사하지 못했어요 · ${value}`;
}
