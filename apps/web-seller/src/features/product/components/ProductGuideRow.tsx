/**
 * 모든 상품에 같은 안내(2027-01-02): 보관·픽업처럼 상품마다 되풀이하던 글을 한 번만 적는다.
 * 취소·환불은 여기서 말하지 않는다 — 스토어의 환불·취소 규정과 두 곳에 다르게 적히지 않게.
 * 누르면 창이 열리고 저장하면 바로 모든 상품에 보인다(손님 상품 화면의 "주문 안내"). 상품 저장과는 따로다.
 * 상품 등록·수정과 네이버 상품 한꺼번에 가져오기가 같이 쓴다.
 */
import { useState } from "react";
import { Button } from "@/apps/web-seller/common/ui/Button";
import { Field, TextArea } from "@/apps/web-seller/common/ui/Field";
import { ListRowButton } from "@/apps/web-seller/common/ui/List";
import { BottomSheet } from "@/apps/web-seller/common/ui/Sheet";
import { useUpdateProductGuide } from "@/apps/web-seller/features/store/hooks/mutations/useStoreMutation";

/** 서버와 같은 글자 수(store-product-guide.dto) */
const GUIDE_MAX = 1000;

export function ProductGuideRow({
  storeId,
  guide,
}: {
  storeId: string;
  /** 지금 저장된 안내 */
  guide: string | null | undefined;
}) {
  const [open, setOpen] = useState(false);
  // 창을 닫아도 쓰던 글은 남겨 둔다(실수로 닫았다가 다시 열 때)
  const [draft, setDraft] = useState<string | null>(null);
  const { mutate: save, isPending } = useUpdateProductGuide(storeId);
  const text = draft ?? guide ?? "";

  return (
    <div className="rounded-card border border-ink-100 px-4">
      <ListRowButton
        tall
        chevron
        divider={false}
        title="모든 상품에 같은 안내"
        description={
          guide ? (
            <span className="line-clamp-2 whitespace-pre-line leading-normal">{guide}</span>
          ) : (
            "보관·픽업 안내를 한 번만 적어요"
          )
        }
        onClick={() => setOpen(true)}
      />
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        showClose
        dismissible={!isPending}
        title="모든 상품에 같은 안내"
        description="손님에게는 설명 아래 ‘주문 안내’로 보여요"
        footer={
          <Button
            block
            loading={isPending}
            disabled={text.trim() === (guide ?? "")}
            onClick={() =>
              save(text.trim(), {
                onSuccess: () => {
                  setDraft(null);
                  setOpen(false);
                },
              })
            }
          >
            저장하기
          </Button>
        }
      >
        <Field counter={`${text.length}/${GUIDE_MAX.toLocaleString("ko-KR")}자`}>
          {({ id, describedBy }) => (
            <TextArea
              id={id}
              aria-label="모든 상품에 같은 안내"
              aria-describedby={describedBy}
              rows={8}
              maxLength={GUIDE_MAX}
              value={text}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                "예: 하루 세 개만 만들어요\n매장에서 직접 받아 가세요\n받은 날 바로 드시면 가장 맛있어요"
              }
            />
          )}
        </Field>
      </BottomSheet>
    </div>
  );
}
