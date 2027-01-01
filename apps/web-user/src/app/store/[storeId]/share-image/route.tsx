import { ImageResponse } from "next/og";
import { fetchStoreForMetadata } from "@/apps/web-user/common/apis/metadata.api";
import { smallPhotoUrl } from "@/apps/web-user/common/utils/photo-url.util";
import { SHARE_PHOTO_COUNT } from "@/apps/web-user/features/store/utils/store-share.util";

const WIDTH = 1000;
const HEIGHT = 525;
const GAP = 5;
/** 주소의 v가 사진마다 달라서 오래 두어도 된다 */
const CACHE = "public, max-age=86400, s-maxage=2592000";

/**
 * 가게 링크 미리보기 그림(1000×525, 1MB 안팎): 케이크 사진 세 장을 나란히. 글은 넣지 않는다 — 메신저가 그림 아래에 제목을 보여 준다.
 * 주소는 storeShareImage가 만든다
 */
export async function GET(_: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const result = await fetchStoreForMetadata(storeId);
  const photos =
    result.status === "ok"
      ? result.data.productRepresentativeImages.slice(0, SHARE_PHOTO_COUNT)
      : [];
  if (photos.length < SHARE_PHOTO_COUNT) return new Response(null, { status: 404 });

  const width = (WIDTH - GAP * (photos.length - 1)) / photos.length;
  return new ImageResponse(
    <div style={{ display: "flex", gap: GAP, width: "100%", height: "100%", background: "#fff" }}>
      {photos.map((photo) => (
        <img
          key={photo.productId}
          src={smallPhotoUrl(photo.imageUrl)}
          alt=""
          width={width}
          height={HEIGHT}
          style={{ objectFit: "cover" }}
        />
      ))}
    </div>,
    { width: WIDTH, height: HEIGHT, headers: { "Cache-Control": CACHE } },
  );
}
