/**
 * 보내기 번호(예약신청·견적 요청의 `clientRequestId`). 같은 내용을 다시 보내면 같은 번호, 내용이 바뀌면 새 번호.
 * 서버는 같은 번호로 이미 만든 것이 있으면 새로 만들지 않고 그것을 돌려준다 — 저장은 됐는데 응답을 놓쳐(10초 초과, 앱 전환)
 * "실패"를 본 손님이 다시 눌러 예약이 두 건 생기지 않게(12-23 검토).
 */
export interface RequestIdKeeper {
  /** 이 내용의 번호 */
  idFor: (content: unknown) => string;
  /** 성공했으면 비운다. 같은 내용을 일부러 한 번 더 보내는 것은 새 요청이다 */
  reset: () => void;
}

const newRequestId = () => `r${Date.now()}${Math.random().toString(36).slice(2, 12)}`;

/** 올릴 사진(File)은 JSON이 비어 나오므로 이름·크기·고친 때로 견준다 */
const toKey = (content: unknown) =>
  JSON.stringify(content, (_, value: unknown) =>
    typeof File !== "undefined" && value instanceof File
      ? `${value.name}/${value.size}/${value.lastModified}`
      : value,
  );

export function createRequestIdKeeper(): RequestIdKeeper {
  let last: { key: string; id: string } | null = null;
  return {
    idFor: (content) => {
      const key = toKey(content);
      if (last?.key !== key) last = { key, id: newRequestId() };
      return last.id;
    },
    reset: () => {
      last = null;
    },
  };
}
