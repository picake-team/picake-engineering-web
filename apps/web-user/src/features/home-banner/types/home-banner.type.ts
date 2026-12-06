/**
 * 홈 배너 API 타입 (백엔드 consumer home-banner DTO와 정합)
 */
/** 이미지 가로 정렬 (백엔드 Prisma enum `HomeBannerImageAlign`과 동기화) */
export type HomeBannerImageAlign = "LEFT" | "CENTER" | "RIGHT";

export interface HomeBanner {
  id: string;
  imageUrl: string;
  imageAlign: HomeBannerImageAlign;
  /** 그림 맨 위 줄의 대표 색(#RRGGBB, 서버가 계산 — 아직 못 했거나 예전 서버면 없음). 홈 맨 위 줄·탭 바탕이 따라간다 */
  topColor?: string | null;
  linkUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** 홈 배너 목록 응답 */
export interface HomeBannerListResponse {
  data: HomeBanner[];
}
