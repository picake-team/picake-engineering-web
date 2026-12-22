import React, { useState } from "react";
import { EmptyState, LoadErrorState } from "@/apps/web-seller/common/ui/Surface";
import { PageTitle } from "@/apps/web-seller/common/components/layouts/MobileFrame";
import { useFrameConfirm } from "@/apps/web-seller/common/components/layouts/useFrameConfirm";
import {
  FRAME_SUBMIT_BUTTON_CLASS,
  useInMobileFrame,
} from "@/apps/web-seller/common/components/layouts/mobile-frame.context";
import { FrameSubmitBar } from "@/apps/web-seller/common/components/layouts/FrameSubmitBar";
import { Button as AppButton } from "@/apps/web-seller/common/ui/Button";

import { useParams } from "react-router-dom";
import { useFeedDetail } from "@/apps/web-seller/features/feed/hooks/queries/useFeedQuery";
import {
  useUpdateFeed,
  useDeleteFeed,
} from "@/apps/web-seller/features/feed/hooks/mutations/useFeedMutation";
import type { UpdateFeedRequestDto } from "@/apps/web-seller/features/feed/types/feed.dto";
import { Card, CardContent } from "@/apps/web-seller/common/components/cards/Card";
import { BaseButton as Button } from "@/apps/web-seller/common/components/buttons/BaseButton";
import { BaseInput as Input } from "@/apps/web-seller/common/components/inputs/BaseInput";
import { Label } from "@/apps/web-seller/common/components/labels/Label";
import { Textarea } from "@/apps/web-seller/common/components/textareas/Textarea";
import { ImageMultiUpload } from "@/apps/web-seller/features/upload/components/ImageMultiUpload";
import { ContentLoading } from "@/apps/web-seller/common/components/loading/ContentLoading";

const FEED_MAX_IMAGES = 5;

export const StoreDetailFeedDetailPage: React.FC = () => {
  const inFrame = useInMobileFrame();
  const { storeId, feedId } = useParams<{ storeId: string; feedId: string }>();
  const updateFeedMutation = useUpdateFeed();
  const deleteFeedMutation = useDeleteFeed();
  const { confirm: confirmDelete, sheet: confirmDeleteSheet } = useFrameConfirm({
    pcMessage: "이 피드를 삭제할까요?",
    title: "이 피드를 삭제할까요?",
    description: "지우면 되돌릴 수 없어요. 손님 화면에서도 사라져요.",
    confirmLabel: "삭제하기",
  });

  const { data: feed, isLoading, isError, refetch } = useFeedDetail(storeId || "", feedId || "");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [titleError, setTitleError] = useState("");
  const [contentError, setContentError] = useState("");
  // 사진을 올리는 동안은 저장하지 않는다(그 사진이 빠진 채 저장되던 것)
  const [photosUploading, setPhotosUploading] = useState(false);

  // 피드 데이터 로드 시 폼 초기화
  React.useEffect(() => {
    if (feed) {
      setTitle(feed.title);
      setContent(feed.content);
      setImageUrls(feed.imageUrls ?? []);
    }
  }, [feed]);

  if (!storeId || !feedId) {
    return (
      <div>
        <h2 className="text-xl font-semibold">스토어나 피드를 고르지 않았어요.</h2>
      </div>
    );
  }

  if (isLoading) {
    return (
      <ContentLoading
        variant="page"
        message="피드를 불러오는 중…"
        className="border-0 shadow-none"
      />
    );
  }

  if (!feed) {
    if (inFrame) {
      return isError ? (
        <LoadErrorState big onRetry={() => void refetch()} />
      ) : (
        <EmptyState big icon="search" title="피드를 찾을 수 없어요" />
      );
    }
    return (
      <div>
        <h2 className="text-xl font-semibold">피드를 찾을 수 없어요.</h2>
      </div>
    );
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (photosUploading) return;

    // 유효성 검사
    let isValid = true;
    if (!title.trim()) {
      setTitleError("제목을 적어 주세요.");
      isValid = false;
    } else {
      setTitleError("");
    }

    if (!content.trim()) {
      setContentError("내용을 적어 주세요.");
      isValid = false;
    } else {
      setContentError("");
    }

    if (!isValid) return;

    const request: UpdateFeedRequestDto = {
      title: title.trim(),
      content,
      imageUrls,
    };

    await updateFeedMutation.mutateAsync({ storeId, feedId, request });
  };

  const handleDelete = async () => {
    if (!(await confirmDelete())) {
      return;
    }

    await deleteFeedMutation.mutateAsync({ feedId, storeId });
  };

  // PC 버튼(폼 아래 가운데). 휴대폰 틀 안은 아래 저장 줄(FrameSubmitBar)을 따로 그린다
  const submitButtons = (
    <>
      <Button
        type="button"
        variant="destructive"
        onClick={handleDelete}
        disabled={deleteFeedMutation.isPending || updateFeedMutation.isPending}
      >
        삭제하기
      </Button>
      <Button type="submit" disabled={updateFeedMutation.isPending || photosUploading}>
        {updateFeedMutation.isPending
          ? "수정 중..."
          : photosUploading
            ? "사진 올리는 중…"
            : "수정하기"}
      </Button>
    </>
  );

  return (
    <div className={inFrame ? "flex flex-1 flex-col" : "space-y-6"}>
      <PageTitle className="text-3xl font-bold">피드 수정</PageTitle>

      <Card className={inFrame ? "flex flex-1 flex-col" : undefined}>
        <CardContent className={inFrame ? "flex flex-1 flex-col" : "p-6"}>
          {/* 휴대폰 틀 안: 내용이 짧아도 등록 버튼 줄이 화면 아래에 붙게(디자인 A91) */}
          <form
            onSubmit={handleUpdate}
            className={inFrame ? "flex flex-1 flex-col gap-6" : "space-y-6"}
          >
            {/* 제목 */}
            <div className="space-y-2">
              <Label htmlFor="title">제목</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleError) setTitleError("");
                }}
                placeholder="피드 제목을 적어 주세요"
                className={titleError ? "border-destructive" : ""}
              />
              {titleError && <p className="text-sm text-destructive">{titleError}</p>}
            </div>

            {/* 이미지 */}
            <div className="space-y-2">
              <Label>사진</Label>
              <ImageMultiUpload
                value={imageUrls}
                onChange={setImageUrls}
                maxImages={FEED_MAX_IMAGES}
                width={160}
                height={160}
                enableDragDrop={true}
                showMinResolutionHint={false}
                onUploadingChange={setPhotosUploading}
              />
            </div>

            {/* 내용 */}
            <div className="space-y-2">
              <Label htmlFor="content">내용</Label>
              <Textarea
                id="content"
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  if (contentError) setContentError("");
                }}
                placeholder="손님에게 알릴 소식을 적어 주세요"
                rows={8}
                className={contentError ? "border-destructive" : ""}
              />
              {contentError && <p className="text-sm text-destructive">{contentError}</p>}
            </div>

            {/* 버튼 */}
            {inFrame ? (
              <FrameSubmitBar
                below={
                  // 상품 수정과 같게: 삭제는 저장하기 바로 아래 회색 글자
                  <AppButton
                    variant="quiet"
                    onClick={handleDelete}
                    disabled={deleteFeedMutation.isPending || updateFeedMutation.isPending}
                  >
                    피드 삭제
                  </AppButton>
                }
              >
                <Button
                  type="submit"
                  disabled={updateFeedMutation.isPending || photosUploading}
                  className={FRAME_SUBMIT_BUTTON_CLASS}
                >
                  {updateFeedMutation.isPending
                    ? "저장하는 중…"
                    : photosUploading
                      ? "사진 올리는 중…"
                      : "저장하기"}
                </Button>
              </FrameSubmitBar>
            ) : (
              <div className="flex justify-center gap-4 pt-6">{submitButtons}</div>
            )}
          </form>
        </CardContent>
      </Card>
      {confirmDeleteSheet}
    </div>
  );
};
