import { isProduction } from "@/apps/web-seller/common/utils/environment.util";

/**
 * 사장님 앱 받기. 정보 사이트의 이 주소가 기기에 맞는 스토어로 보낸다(web-info `app/seller/app/route.ts`).
 * QR 그림(`assets/images/qr-seller-app.svg`)에도 이 주소가 들어 있다 — web-info와 같은 그림이라 주소를 바꾸면 같이 고친다.
 */
export const SELLER_APP_DOWNLOAD_URL = "https://info.picakes.com/seller/app";

/**
 * 사장님 소개 페이지(정보 사이트 web-info, 기획 I-49). 로그인 화면의 "처음이세요? 소개 보기"가 연다.
 * production 판매자 웹은 소개 사이트 production, 그 밖(개발·staging)은 소개 사이트 staging.
 */
export const SELLER_INTRO_URL = isProduction(import.meta.env.VITE_PUBLIC_NODE_ENV)
  ? "https://info.picakes.com/seller/about"
  : "https://info-staging.picakes.com/seller/about";
