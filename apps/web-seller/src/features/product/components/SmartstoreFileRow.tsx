/**
 * 스마트스토어 파일 올리기 한 줄(네이버 상품 한꺼번에 가져오기 화면 맨 위).
 * 파일은 이 화면에서만 읽는다. 읽지 못하면 까닭을 알림으로 보여 준다.
 */
import { useRef, useState } from "react";
import { ListRowButton } from "@/apps/web-seller/common/ui/List";
import { useAlertStore } from "@/apps/web-seller/common/store/alert.store";
import {
  readSmartstoreFile,
  type SmartstoreFile,
} from "@/apps/web-seller/features/product/utils/smartstore-file.util";
import { TableFileError } from "@/apps/web-seller/features/product/utils/table-file.util";

// 안드로이드는 이름 끝(.csv)만 적으면 내려받은 CSV가 흐리게 잠기기도 해서 파일 종류도 함께 적는다
const ACCEPT = [
  ".xlsx",
  ".csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "text/csv",
  "text/comma-separated-values",
].join(",");

export function SmartstoreFileRow({
  file,
  onRead,
  divider = false,
}: {
  /** 지금 올린 파일 */
  file: SmartstoreFile | null;
  onRead: (file: SmartstoreFile) => void;
  divider?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const addAlert = useAlertStore((s) => s.addAlert);

  const read = async (picked: File) => {
    setReading(true);
    try {
      onRead(await readSmartstoreFile(picked));
    } catch (error) {
      addAlert({
        severity: "error",
        message: error instanceof TableFileError ? error.message : "파일을 읽지 못했어요",
      });
    } finally {
      setReading(false);
    }
  };

  return (
    <>
      <ListRowButton
        tall
        chevron
        divider={divider}
        disabled={reading}
        title={
          <span className="line-clamp-1 break-all">{file?.name ?? "스마트스토어 엑셀 올리기"}</span>
        }
        description={
          reading
            ? "읽는 중…"
            : file
              ? "다른 파일 올리기"
              : "스마트스토어센터에서 내려받은 상품 파일(.xlsx·.csv)"
        }
        onClick={() => inputRef.current?.click()}
      />
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        hidden
        aria-label="스마트스토어 엑셀 파일"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          // 고친 파일을 같은 이름으로 다시 올려도 읽게 비운다
          e.target.value = "";
          if (picked) void read(picked);
        }}
      />
    </>
  );
}
