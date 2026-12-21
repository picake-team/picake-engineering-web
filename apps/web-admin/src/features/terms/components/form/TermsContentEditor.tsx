import { useState } from "react";
import { Eye } from "lucide-react";
import { Button } from "@/apps/web-admin/common/components/buttons/Button";
import { TERMS_TYPE_LABEL } from "@/apps/web-admin/features/terms/constants/terms.constant";
import { TermsHtmlPreviewDialog } from "@/apps/web-admin/features/terms/components/dialog/TermsHtmlPreviewDialog";
import type { TermsType } from "@/apps/web-admin/features/terms/types/terms.dto";

// 약관 글의 정본은 picake-hq `legal/`(적용 중인 사본 terms/, 다음 버전 초안 drafts/)이다. 예전 "샘플 불러오기"는
// 2026-11-04 글이 그대로 남아 새 버전에 옛 약관을 채울 위험이 있어 뺐다(hq 법무 LG-07, 2026-12-21).
// 새 버전은 hq 워크플로 "법무 · 공지와 약관 올리기"로 올리거나 초안 HTML을 붙여 넣는다.
interface TermsContentEditorProps {
  termsType: TermsType;
  title: string;
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
}

export function TermsContentEditor({
  termsType,
  title,
  value,
  onChange,
  readOnly,
}: TermsContentEditorProps) {
  const [previewOpen, setPreviewOpen] = useState(false);

  const canPreview = value.trim().length > 0;
  const previewDialogTitle = title.trim() || TERMS_TYPE_LABEL[termsType];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={readOnly || !canPreview}
          onClick={() => setPreviewOpen(true)}
          className="h-8 shrink-0"
        >
          <Eye className="size-3.5" aria-hidden />
          미리보기
        </Button>
      </div>

      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        readOnly={readOnly}
        spellCheck={false}
        placeholder="<h1>약관 제목</h1>&#10;<p>내용…</p>"
        className="min-h-[400px] w-full resize-y rounded-md border border-input bg-background px-3 py-2 font-mono text-sm leading-relaxed text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      />

      <TermsHtmlPreviewDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={previewDialogTitle}
        content={value}
        description="작성 중인 내용 미리보기"
      />
    </div>
  );
}
