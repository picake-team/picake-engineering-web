---
name: picake-review-ios-app-store
description: 손님·사장님 앱 스토어 심사 준비·반려 대응, 심사노트 초안(App Store 중심, Google Play 앱 액세스 포함). "iOS 심사 준비", "리젝됐어", "심사노트 써줘", "심사용 로그인"에 쓴다. 앱 코드는 앱 레포 picake-engineering-app.
---

# 앱 스토어 심사 대응 (iOS 중심)

> **이 문서의 `apps/backend/...` 경로와 `deploy-*-backend-ec2.yml` 워크플로우는 별도 레포 [`picake-engineering-backend`](https://github.com/picake-team/picake-engineering-backend)의 것입니다.** 로컬에서는 이 레포의 형제 폴더(`../picake-engineering-backend`)에서 확인하세요. `apps/web-*` 경로는 이 레포입니다.

> **현재 상태(2026-11-29): 손님 1.0.1(Capacitor)·판매자 1.0.0 모두 App Store 공개.** 손님 1.0.0(Flutter)은 2026-08-30 승인·배포(4차 반려 §1의 2.1(a)+1.5, §3-2까지 대응한 재심사에서 통과). 손님 1.0.1은 11-27 09:53 제출 → 같은 날 11:56쯤 지적 없이 승인·공개. 판매자 1.0.0은 11-27 09:56 제출 → 22:57 반려(§1의 4.1(c) 부제 브랜드 + 2.1(b) 사업 모델 질문) → 11-28 00:42 고쳐서 회신·다시 제출 → 11-29 21:24 승인·공개(미국 추수감사절 주말이라 약 45시간 걸림). 판매자 Google Play는 11-25 출시. 다음 판매자 iOS는 1.0.1 이상(앱 레포 `scripts/ios.mjs` `LIVE`). 제출 전에는 앱 레포 `docs/release-checklist.md`(출시 관문 — 코드·정책·콘솔·사람)를 처음부터 끝까지 돌립니다. 새 반려가 오면 §4 절차대로 대응해 §1에 이어서 기록하세요.

> **판매자 앱(2026-11-05~ 준비 중, 기획 I-48)도 이 기록을 기준으로 준비합니다.** 판매자 앱은 `web-seller`를 같은 방식(웹뷰 앱 껍데기)으로 감싼 별도 앱입니다. 2026-11-05 기준 판매자 쪽에는 Apple 로그인(4.8)·심사용 로그인(2.1(a))·미리 채운 심사용 가게(2.1(a) 데모 콘텐츠)가 없었고, 앱 안 탈퇴(5.1.1(v))는 판매자 마이페이지에 이미 있습니다. 심사용 로그인·심사용 가게는 2026-11-07에 만들었습니다(§2-1). Apple 로그인은 2026-11-27 상용 사장님 웹(production v0.0.69)에 켰습니다(`SELLER_APPLE_LOGIN_ENABLED`, [[picake-auth-social-login]] §5). Support URL은 손님 앱과 같은 `https://picakes.com/mypage/support`를 씁니다. 운영자는 App Store Connect(2026-11-23)·Play Console(11-24, 두루랩스 계정) **관리자**라 등록정보·개인정보 라벨·연령 등급·심사 메모는 AI가 운영자 계정으로 넣습니다. 애플 개발자 계정은 앱담당자 개인 계정이라 **Identifiers(Services ID의 Return URL 등)·팀 API 키·인증서는 계정 주인(앱담당자)만** 다룹니다(운영자 관리자 계정은 팀 키 403, 11-26 확인). 앱 코드는 앱 레포 `picake-engineering-app`(2026-11-13 Flutter → Capacitor)에 있습니다.

> **비밀번호·개인 연락처를 이 문서에 적지 마세요.** 이 레포는 공개 레포입니다. 2026-11-05에 §3-2의 구글 데모 계정 비밀번호와 운영자 개인 번호를 지웠습니다. git 기록에는 남아 있으므로 그 계정 비밀번호는 바꿔야 합니다.

Picake web-user는 겉면만 앱 껍데기로 감싼 **웹뷰 앱**입니다 — 로그인부터 주문·결제까지 대부분의 로직이 `apps/web-user`(Next.js)와 `apps/backend`에 있고, 네이티브 쪽(앱 레포)은 스플래시, FCM 푸시 토큰, 위치, 바깥 링크 열기, 딥링크 스킴 처리 정도만 담당합니다(웹과는 앱이 넣는 `window.PicakeApp`으로 주고받음, `apps/web-user/src/common/utils/webview.bridge.ts` 참고). 이 구조 자체가 Apple 심사에서 반복적으로 걸리는 지점이므로, **반려 메일을 받으면 먼저 이 문서에서 해당 가이드라인 번호를 찾아 이미 구현된 대응이 있는지 확인하고, 없는 부분만 새로 작업하세요.**

## 0. 이 저장소에서 할 수 있는 일 vs 없는 일

- 네이티브 앱(Info.plist 권한 문구, 앱 아이콘, Associated Domains 등)은 앱 레포 `picake-engineering-app`(형제 폴더)에서 고친다(앱 레포 스킬 `picake-app-release`). 이 레포에서 고칠 수 있는 건 web-user/backend 코드다.
- 다음 항목은 **스토어 콘솔·실제 설정 확인이 필요** — 임의로 답하거나 추측해서 심사노트에 쓰지 않습니다(권한 문구·아이콘은 앱 레포에서 확인, 콘솔 항목은 운영자 관리자 계정으로 콘솔을 열어 확인):
  - Info.plist 권한 사용 설명 문구(위치·알림 등), 앱 아이콘, 스크린샷, 앱 이름/부제
  - App Store Connect의 **App Privacy(개인정보 수집 항목 설문)** — 실제 수집 항목(휴대폰번호, 위치, 소셜 로그인 식별자 등, [[picake-legal-terms]] skill의 개인정보처리방침 항목과 일치해야 함)과 어긋나면 그 자체로 반려 사유가 됨
  - Associated Domains capability 설정 여부(현재 iOS는 Universal Links를 껐으므로 **켜져 있으면 안 됨** — 아래 §1의 딥링크 항목 참고)
- 실제 반려/재현 이력: **4.8 (Sign in with Apple 누락)**, **Universal Links로 인한 iOS 자체 백그라운드 전환 버그**(크래시성 동작으로 반려·재현 가능성 있었음). 아래 §1에서 원인과 대응을 정리합니다.

## 1. 가이드라인별 위험 지점과 이 저장소의 대응 현황

### 4.2 Minimum Functionality — "그냥 웹사이트를 감싼 것" 반려, 상시 최대 위험

웹뷰 비중이 높은 앱에서 가장 흔한 반려 사유입니다. 이 앱이 단순 웹사이트 래핑이 아니라는 근거로 심사노트·질의응답에 쓸 수 있는 사실:

- 네이티브 기능(`window.PicakeApp`)으로 OS 기능을 실제로 사용: FCM 푸시 토큰 등록/해제(`getPushToken`·`getDeviceId` → `registerPushDevice`/`unregisterPushDevice`), 위치 정보 요청(`getLocation` → `requestLocationFromApp`, 지도·거리순 검색 결과를 열 때 한 번 — 2026-11-16부터 앱 진입 때는 묻지 않음, `useLocationWhenNeeded`), OS 설정 화면 열기(`openSettings` → `openAppSettings`), 바깥 앱 열기(`openExternal`) — 웹 쪽은 전부 `webview.bridge.ts`. 2026-11-21에 Flutter 때 채널(`requestFcmTokenUpsert` 등)에서 바꿨습니다.
- 커스텀 URL 스킴(`picake://`)으로 카카오 알림톡 등 외부에서 앱을 직접 열 수 있음 ([[picake-link-app-deep-links]] skill).
- 콘텐츠가 100% 웹 렌더링이 아니라 위치 기반 필터링, FCM 실시간 알림 등 디바이스 상태에 반응하는 기능이 있음.
- **반려 근거로 계속 쓰였다면**: 웹뷰 비중을 줄이라는 요구일 수 있으므로, 반려 메일의 정확한 문구를 사용자에게 받아 어떤 하위 사유(4.2.1 기능 없음 / 4.2.2 사업성 등)인지 먼저 특정하세요 — 뭉뚱그려 "웹뷰라서"로 판단하지 않습니다.

### 4.8 Sign in with Apple — 실제 반려 이력 2건, 둘 다 대응 완료

**1차 반려(2026-08-02)**: Google 로그인을 제공하면서 Apple 로그인 자체가 없었음. `apps/web-user`에 Apple 로그인 구현 완료 — 상세는 [[picake-auth-social-login]] skill §5.

**2차 반려(2026-08-04, 가이드라인 4 — 디자인/UX 요구사항)**: "Apple로 로그인 사용 후 인증 프레임워크가 이미 제공한 이름/이메일을 사용자에게 다시 입력하도록 요구함." 원인은 Apple OAuth authorize URL이 `scope=email`만 요청해 Apple의 `user`(이름) 객체를 아예 안 받았고, 그래서 `AppleRegisterVerificationScreen.tsx`의 "이름" 필드가 항상 빈 채로 강제 입력을 요구했기 때문 — 이메일은 원래도 사용자에게 재입력을 요구하지 않았음(백엔드가 조용히 전달).
**수정 완료(2026-08-04)**: `getAppleOAuthLoginUrl()`(`oauth-login-url.util.ts`)의 scope를 `name email`로 변경 → Apple이 **최초 인가 1회 한정**으로 보내는 `user` JSON(form_post 바디)을 `/auth/login/apple/route.ts`가 파싱(`extractAppleDisplayName`)해 `appleName` 쿼리로 콜백(`login/apple/callback/page.tsx`) → 회원가입 화면(`AppleRegisterVerificationScreen.tsx`)까지 전달, "이름" 필드를 미리 채워둠(수정은 여전히 가능 — Apple도 편집 가능한 pre-filled 필드는 허용). **재발 방지 포인트**: Apple은 두 번째 로그인부터는 `user`를 다시 안 보내므로(계정 재인가 등) 그때는 정상적으로 빈 입력을 받는 게 맞음 — "왜 이번엔 이름이 안 채워지지"라고 이걸 다시 버그로 오인하지 말 것.
**제출 전 확인**: `NEXT_PUBLIC_APPLE_CLIENT_ID`가 `web-user-staging`/`web-user-production` Vercel 프로젝트에 실제로 설정돼 있는지, staging Return URL이 Apple 쪽에 등록됐는지 — 이 두 가지는 로컬에서 재현 불가능하므로 실기기/스테이징에서 **탈퇴 후 재가입** 등으로 최초 인가 상태를 만들어 이름이 실제로 채워지는지 검증하세요(같은 Apple 계정으로 이미 한 번 이 앱에 인가했다면 `user`가 다시 안 옴 — Apple ID 설정 > 로그인 및 보안 > Apple로 로그인 사용 중인 앱에서 Picake 연결을 해제해야 최초 인가 상태로 재현 가능).

### 4 (Design) 위치 기능이 제3자 지도 앱으로만 연결됨 — 2026-08-17 반려, 이후 다시 지적되지 않음

**반려 내용(2026-08-17)**: 위치 기능이 기본 지도(Apple 지도)와 이어지지 않고 제3자 지도 앱으로만 연결된다 → Apple 지도를 열 수 있게 하라는 요구. 심사 계정에 주문 이력이 없는 상태에서 나온 지적이었다.

**한 일**: 길찾기 창(`apps/web-user/src/common/components/bottom-sheets/NavigationBottomSheet.tsx`)에 Apple 지도(`maps.apple.com`)를 더했다(`a085d951`). 다만 이 창은 주문이 있어야 보이는 화면(`ConfirmedOrderCard`·`OrderDetailView` 등)에서만 쓰여 심사관은 못 봤을 수 있다. 로그인·주문 없이 닿는 위치 기능은 하단 "지도" 탭(`/map`, `MapPageClient.tsx`, 카카오맵)뿐이고 여기에는 Apple 지도 연결이 없다.

**결과**: 다음 반려(08-18, 2.1(a)+1.5)와 08-30 승인 때 다시 나오지 않았다. 다시 나오면 반려 문구를 그대로 받아, 지도 탭 가게 카드(`MapStoreCard`)에 "Apple 지도에서 보기"를 넣을지부터 정한다 — 주문 화면만 고치고 해결됐다고 하지 않는다.

### 5.1.1(v) 계정 삭제 — 대응 완료

앱 내에서 고객센터 문의 없이 바로 탈퇴 가능해야 합니다. `apps/web-user/src/app/mypage/setting/account/page.tsx` + `WithdrawBottomSheet` + `useWithdraw` 훅으로 마이페이지 > 설정 > 계정에서 즉시 탈퇴 가능. Apple 계정으로 가입한 경우 탈퇴 시 `POST https://appleid.apple.com/auth/revoke`까지 호출([[picake-auth-social-login]] skill §5 "탈퇴 시 revoke 필수"). 진행 중인 주문이 있으면 탈퇴가 막히는데(`WITHDRAW_BLOCKED_ACTIVE_ORDERS`), 이건 정상 비즈니스 로직이지 심사 반려 사유가 아님 — 다만 심사관 계정에 진행 중 주문이 남아있으면 탈퇴 테스트가 막혔음. backend #189(2026-11-26, 상용 전)부터 손님 심사용 계정(`REVIEW_ACCOUNT`)은 진행 중 예약을 "심사용 계정 탈퇴"로 취소하고 탈퇴됨(판매자 심사 계정과 같게). #189가 상용에 나가기 전에는 심사 전 확인.

### 2.1(a) 필요한 정보 / 데모 콘텐츠 — 실제 반려 이력, 근본 원인은 "활성 지역" 판정 버그, 대응 완료

**반려 내용(2026-08-04)**: "앱의 전체 또는 일부에 성공적으로 접근할 수 없음 — 모든 계정 유형의 모든 기능을 확인할 방법이 필요하며, 데모 계정에는 케이크 콘텐츠·홈페이지 상점 목록 같은 미리 채워진 콘텐츠가 포함돼야 함." 첨부 스크린샷 기준 재현: 심사관 위치(미국 Cupertino 지역)뿐 아니라 **한국 실제 구(예: 종로구)를 지역 선택 시트에서 직접 선택해도** 홈 화면 "신규케이크"/"인기케이크" 섹션이 계속 "등록된 상품이 없습니다"로 비어 있었음.

**근본 원인**: 지역이 "선택 가능(활성)"인지 판정하는 `StoreListService.getRegionCounts()`(`apps/backend/src/modules/store/services/store-list.service.ts`)가 **그 지역에 스토어 레코드가 하나라도 있는지**만 셌지, **노출 가능한 상품이 있는지**는 확인하지 않았음. 그래서 셀러가 스토어만 등록하고 상품을 아직 안 올렸거나(또는 전부 비공개) 하는 지역도 `storeCount > 0`으로 잡혀 `RegionSelectSheet`(선택 가능 목록 필터: `d.storeCount > 0`)에서 정상 선택 가능한 지역으로 노출되고, `Header.tsx`의 GPS 자동 매칭도 그 지역을 "활성"으로 판단해 넘어갔음. 실제 홈 화면 상품 목록(`ProductListService.getProductsForUser`)은 `visibilityStatus: ENABLE` 상품만 필터링하므로 이 둘의 기준이 어긋나 있었음 — 심사관이 어느 지역을 고르든(또는 자동 매칭되든) 상품 없는 지역에 걸리면 "앱이 안 된다"는 인상을 주는 구조.

**수정 완료(2026-08-04)**: `getRegionCounts()`의 스토어 카운트 조건에 `products: { some: { visibilityStatus: EnableStatus.ENABLE } }`를 추가 — 이제 노출 가능한 상품을 1개 이상 가진 스토어가 있어야만 그 지역이 "활성"으로 집계되고, `RegionSelectSheet`/GPS 자동 매칭 양쪽 모두 실제로 콘텐츠가 있는 지역만 사용자에게 보여줌.

**남은 확인 필요 사항(코드로 해결 불가, 운영 데이터 문제)**: 이 수정은 "비어있는 지역을 활성으로 잘못 보여주는" 버그만 고친 것이지, 상품이 아예 없는 지역에서 콘텐츠가 저절로 생기는 게 아닙니다. 심사 제출 전 반드시:

1. 프로덕션 DB에 `visibilityStatus: ENABLE` 상품을 가진 스토어가 실제로 존재하는지, 몇 개 지역에 분포하는지 확인 (관리자 페이지 또는 `db:studio` 등으로).
2. 활성 지역이 극소수(예: 강남구 하나)라면, 심사관이 그 지역으로 자동/수동 유도되는지 실기기로 직접 검증 — 특히 GPS 위치가 한국이 아닌 경우(Apple 심사는 대체로 해외에서 진행) `Header.tsx`의 "outside" 분기(`handleOutsideConfirm`)가 기본 지역(강남구)으로 정상 리셋되는지 확인. (2026-11-15 새 홈부터 홈은 지역으로 거르지 않고 "준비 중" 창도 저절로 뜨지 않는다 — 검색의 지역 창에서 고를 때만 뜬다. 심사 전에는 홈 "바로 예약할 수 있는 케이크"에 상품이 보이는지를 먼저 본다)
3. 가능하면 활성 지역을 1곳보다 늘려서(실제 셀러 온보딩 또는 데모용 스토어/상품 등록) 심사관이 지역을 이리저리 눌러봐도 빈 화면을 안 만나게 하는 게 가장 안전합니다.

**3차 반려(2026-08-17, 별개 사유 — 인증 코드 요구)**: 이번엔 "제공한 데모 계정 아이디/비밀번호만으로는 부족하고, 콘텐츠 접근·기능 검증을 위한 **인증 코드**가 추가로 필요하다"는 지적으로, 위 활성 지역 버그와는 다른 사유임. Apple은 통화로 코드를 받거나, 데모 계정이 코드 검증을 건너뛰게 하거나, 고정 코드를 Review Notes에 적어달라고 제안함. 대응은 §2의 심사용 로그인(코드는 이미 고정값)을 안내하는 것으로 충분해 보이나, **이 반려가 왜 발생했는지(심사관이 §2의 탭-10회 진입법을 못 찾았는지, 아니면 구글 로그인 자체에서 2단계 인증을 요구했는지)는 확인되지 않음** — 재발 방지를 위해 심사노트(§3)에 §2의 로그인 방법을 반드시 명시하고, 구글 데모 계정(`picakeee@gmail.com`)도 함께 제공해 Apple에 재확인 요청함. Apple 응답이 오면 실제 원인을 여기 갱신할 것.

**4차 반려(2026-08-18 리뷰, Submission ID `ce18c36d-a87a-48d5-b722-60c43c98a365`, 빌드 1.0.0 (16)) — 이번엔 명확히 "Sign in with Apple 과정"으로 한정**: 메일 원문: "in addition to the demo account username and password you provided, we need an authentication code to complete the **Sign in with Apple** process."

**원인 조사 과정**: 처음엔 백엔드 코드(`auth-apple-oauth.service.ts:240` — 신규 `appleId`는 휴대폰 SMS 인증번호 화면으로 빠짐)가 원인이라 보고 "계정을 미리 가입시켜두면 해결"이라 판단했으나, 사용자가 실제로 신규 Apple ID를 만들어 로그인해보니 **Apple 계정 자체의 2단계 인증(신뢰 기기로만 전송되는 코드)**이 진짜 원인이었음이 확인됨. 동일 문제가 Google 계정에서도 재현됨(새 환경 로그인 시 "인증 방법 선택" 챌린지) — **Google/Apple 둘 다 낯선 기기 로그인 시 계정 소유자에게만 코드/알림을 보내는 구조**라, 어떤 소셜 계정을 제공해도(미리 가입시켜놔도) 심사관은 로그인을 완주할 수 없다. Apple Developer Forums에도 동일 사례가 다수 확인됨(다른 개발자들도 Google 데모 계정이 리뷰어 로그인 시 "suspicious activity"로 막혀 통화로 대응한 사례) — https://developer.apple.com/forums/thread/127987

**최종 대응(2026-08-23, Apple에 회신 완료)**: §2 심사용 로그인(소셜 로그인을 아예 안 거치는 REVIEW_ACCOUNT 바이패스)을 1순위로 안내하되, Google 데모 계정(`picakeee@gmail.com`)도 백업으로 제공하고 Google 2단계 인증 화면이 뜨면 실시간으로 인증코드를 전달해줄 연락처(운영자 휴대폰, 국제전화 형식. 번호는 문서에 적지 않음)를 함께 명시해 회신함. App Store Connect의 App Review Information 전화번호 필드는 팀원 번호라 그대로 두고, 실제 연락 가능한 번호는 Notes 텍스트에만 별도로 적음 — 이 경우 Apple의 공식 "call me" 절차가 Notes 속 번호를 쓸 거란 보장은 없다는 점을 사용자에게 안내했고, 그 상태로 진행하기로 함.

**보낸 회신 원문(영문)**은 아래 §3-2에 보관.

**재발 방지**: App Review Information/Review Notes에 실제 Google·Apple 계정을 등록/안내할 땐 이 구조적 한계를 항상 먼저 고려할 것 — "계정을 미리 가입시켜두면 되지 않을까"는 함정이다(낯선 기기 2FA는 계정 상태와 무관하게 항상 뜬다). 코드로 할 수 있는 일은 없음 — REVIEW_LOGIN_CODE 최신값 재확인(§2)과 Review Notes 재점검/재제출이 전부.

### 2.1 App Completeness — 로그인 없이 둘러보기 가능한지 확인 완료

홈/상품/스토어 상세는 로그인 없이 열람 가능 (`useRequireLogin`은 주문 상세(`useOrderDetail.ts`) 등 사용자 전용 데이터에만 적용, 홈 목록/검색/지도에는 없음). 심사관이 로그인 없이 앱을 처음 켰을 때 빈 화면이나 강제 로그인 벽을 만나지 않는지 실제로 확인하세요.

### 1.5 Safety — Support URL이 실제 지원 페이지로 연결되지 않음 — 코드 대응 완료

**반려 내용(2026-08-18)**: "The Support URL provided in App Store Connect, http://picakes.com, does not direct to a website with information users can use to ask questions and request support." → Support URL을 실제 지원 정보가 있는 페이지로 바꾸라는 요구.

**원인**: `http://picakes.com`은 App Store Connect의 "Support URL" 메타데이터 필드 값인데, 도메인 루트는 web-user 앱의 홈 화면(상품/스토어 목록)이 그대로 뜰 뿐 지원/문의 페이지로는 전혀 기능하지 않았음. 로그인 없이 볼 수 있는 고객센터/연락처 페이지 자체가 저장소에 없었음.

**대응 완료(2026-08-19, PR #159·#160)**: 마이페이지 > 고객 서비스에 "고객센터" 메뉴 추가 → `/mypage/support` 신설(로그인 불필요). `CustomerSupportScreen.tsx`에 이메일(`picakeee@gmail.com`)·전화(`010-3007-5647`)·카카오톡 채널("픽케이크")·인스타그램(`@picake_app`)을 라벨+값 형태로 노출(전부 탭 불가능한 단순 정보 행으로 통일, 카카오 채널은 실제 URL 미확보로 텍스트만). staging(`web-user/staging-v0.0.225`)·production(`web-user/production-v0.0.13`) 배포 완료.

**App Store Connect 쪽 대응**: Support URL 필드 자체(`https://picakes.com/mypage/support`로 교체)는 앱담당자가 App Store Connect에서 직접 수정해야 하는 부분이라 이 저장소로는 할 수 없었지만, §3-2 회신 시점에 앱담당자가 실제로 교체 완료(회신문에 "We have also updated the Support URL field..."로 명시). 재심사에서 승인됨 — 상세는 §3-2 결과 참고. **2026-11-26에 보니 콘솔 칸이 다시 `http://picakes.com`이어서** 1.0.1에 `https://picakes.com/mypage/support`로 넣었습니다(버전마다 칸을 확인).

**남겨진 TODO**: 카카오톡 채널의 실제 `pf.kakao.com` URL을 확보하면 `CustomerSupportScreen.tsx`의 텍스트 표시를 클릭 가능한 링크로 바꿀 수 있음 (현재는 URL을 몰라 지어내지 않고 텍스트만 표시 — §0 원칙과 동일).

### 3.1.1 / 3.1.5 인앱결제 — 구조상 해당 없음, 오해 방지용으로 심사노트에 명시 권장

실제 결제 수단은 PG 카드결제가 아니라 **스토어 정산 계좌로의 계좌이체(무통장입금)**입니다 (`apps/backend/src/modules/order`, [[picake-legal-terms]] skill §2 참고). 디지털 콘텐츠가 아니라 베이커리 등 실물/서비스 거래이므로 In-App Purchase 대상이 아니지만, 심사관이 "결제 버튼이 외부로 연결된다"고 오인해 3.1.1로 잘못 반려하는 경우가 있어 §3 심사노트 초안에 이 사실을 명시해 둡니다.

### 2.1(b) 사업 모델 질문 — 판매자 앱 2026-11-27, 회신 뒤 승인

**내용(Submission ID `f960277c-0d3c-4bb7-a013-f0050c847251`, 빌드 1.0.0 (1), iPad Air 11-inch (M3))**: "it appears the app may access or include paid digital content or services" — 유료 콘텐츠를 누가 쓰는지, 어디서 사는지, 예전에 산 것, IAP 없이 여는 것, 기업용 판매 대상 다섯 질문. 반려라기보다 답을 기다리는 상태다. 판매자 앱은 "매출·정산 계좌·입금 확인"이 보이고 설명에 "주문 수수료·월 이용료 0원"이 있어 돈이 오가는 앱으로 보였을 수 있다(짐작).

**사실(11-28 코드로 확인)**: 판매자 화면에 유료 기능·구독·결제 화면이 없다(`apps/web-seller/src`의 "결제"는 손님이 가게에 내는 케이크값, "구독"은 달력 ics). 사장님에게 주문 수수료·월 이용료를 받지 않는다(기획 01 "수익 모델", 2026-11-19).

**회신(11-28, 영문)**: 다섯 질문에 하나씩 "없다"로 답하고, 4번에 "손님이 실물 케이크값을 가게 자기 계좌로 직접 이체하고 매장에서 픽업한다. 픽케이크는 그 돈을 처리하지도 떼지도 않는다. 앱에서는 사장님이 입금 왔음을 표시할 뿐"이라고 씀. 같은 날 §2-1 심사 메모 PAYMENTS에 무료 한 줄을 더했다. 광고 같은 유료 상품을 사장님에게 팔기 시작하면 이 답과 메모를 먼저 고친다.

**결과**: 2026-11-29 21:24 승인·공개 — 이 회신으로 끝났다(App Store Connect API 상태 READY_FOR_SALE, 공개 페이지 `apps.apple.com/kr/app/id6839501046`).

### 4.1(c) Copycats — 부제에 다른 회사 브랜드, 판매자 앱 2026-11-27 반려, 대응 완료

**내용(같은 제출)**: "The app's subtitle contains an icon, brand, or product name that belongs to the following developer: KakaoTalk and Instagram." 부제가 "카톡·인스타 주문까지 달력 하나에"였다.

**한 일(11-28, 운영자가 고름)**: 부제를 "메신저·전화 주문까지 달력 하나에"로. 애플이 짚지 않았지만 잘 보이는 홍보 문구("카톡·인스타로 받은 주문까지" → "메신저·전화로 받은 주문까지")와 키워드(`카톡주문` → `주문정리`, 2.3.7은 키워드에 다른 앱 이름을 막음)도 바꿈. 설명 본문("카톡·인스타로 받은 주문", "카카오톡 채널·인스타그램·전화 중 손님에게 보일 곳")과 스크린샷 03·06의 글자는 사실을 말하는 글이라 그대로 뒀다 — 다시 지적되면 그때 고친다. Google Play 짧은 설명·대표 그래픽은 같은 문구로 11-25 통과해 그대로다(App Store와 글이 달라짐, 원문은 hq `marketing/store-listing.md`).

**결과**: 2026-11-29 승인 — 설명 본문·스크린샷의 "카톡·인스타" 글자는 지적 없이 통과했다(부제만 문제였다).

**앞으로**: 이름·부제·키워드·홍보 문구에는 카톡·카카오톡·인스타·네이버 같은 다른 회사 이름을 쓰지 않는다(§5).

### Universal Links로 인한 iOS 백그라운드 전환 — 실제 버그, 대응 완료 (재활성화 금지)

카카오톡 인앱브라우저 등에서 Universal Links로 앱이 열리면 진입 직후(~1초) iOS가 자체적으로 앱을 백그라운드로 내리고 Safari를 다시 띄우는 현상이 실기기에서 확인됐습니다(앱 쪽 코드에 외부 브라우저를 여는 경로 없음 확인, iOS 자체 동작으로 판단). 이런 동작은 심사관에게 "앱이 예기치 않게 종료/전환된다"는 인상을 줘 반려·재현 조사로 이어질 수 있습니다. 현재 iOS만 Universal Links를 끄고 커스텀 스킴으로 전환한 상태 — 상세와 재활성화 시 주의사항은 [[picake-link-app-deep-links]] skill §2 참고. **AASA(`apple-app-site-association`)에 appID를 다시 채워 Universal Links를 켜는 작업은 이 버그의 원인 규명 없이 하지 않습니다.**

## 2. 심사관용 로그인 (Review Account)

앱스토어 심사관이 실제 휴대폰 인증 없이 로그인할 수 있도록 별도 진입점을 만들어 두었습니다.

1. 앱에서 **마이페이지 > 버전 정보**(`/mypage/version`, `VersionInfoScreen.tsx`)로 이동
2. "앱 버전" 라벨을 **2초 이내 간격으로 10회 연속 탭** → 심사용 로그인 바텀시트(`ReviewLoginBottomSheet`) 노출
3. 6자리 코드 입력 → `POST /v1/consumer/auth/review-login` 호출 → 심사용 계정(`phone: "REVIEW_ACCOUNT"`, 최초 호출 시 자동 생성)으로 로그인

**코드 관리(2026-11-15~)**: 판매자(§2-1)와 같이 **코드를 레포에 두지 않습니다.** 코드는 운영자 비밀번호 관리자에만 두고, 서버는 GitHub Actions 비밀값 `CONSUMER_REVIEW_LOGIN_CODE_SHA256`(코드의 SHA-256 16진수)과 비교합니다. 비밀값이 없으면 손님 심사용 로그인은 꺼집니다. 예전에는 코드가 `auth.constants.ts`에 그대로 있어(공개 레포) 11-15에 새 코드로 바꿨고, 예전 코드는 막힙니다. 로그인 시도는 IP당 1시간 20번(2026-11-26 backend #189, 전에는 5번)(성공한 로그인도 셈 — 아이폰·아이패드로 다시 들어오다 막힐 수 있어 backend #189 상용 뒤 20번). 2026-11-25 Google Play 손님 앱 심사를 낼 때 운영자가 다시 새 코드로 정했습니다(서버 production v0.0.72). 코드를 바꿀 때: `printf '<새 6자리>' | shasum -a 256` 값을 `gh secret set CONSUMER_REVIEW_LOGIN_CODE_SHA256 --repo picake-team/picake-engineering-backend`로 넣고 backend를 다시 배포합니다. 비밀값만 바뀌었으면 마지막 production 태그와 같은 main 커밋에 다음 번호 태그를 붙입니다(판매자 11-25 v0.0.71, 손님 11-25 v0.0.72). 다시 배포하기 전에는 새 코드가 통하지 않으니, 콘솔에 새 코드를 넣고 심사를 내는 것은 배포가 끝난 뒤에 합니다. 심사노트에는 `{REVIEW_CODE}`로 쓰고 App Store Connect·Play Console에 붙일 때만 채웁니다. 테스트(CI·로컬 `.env.test`)는 테스트 전용 코드 000000의 해시를 씁니다.

## 2-1. 판매자 앱 심사용 로그인 (픽케이크 사장님, 기획 I-48)

손님 앱 §2와 같은 방식입니다(둘 다 코드를 레포에 두지 않습니다).

1. 판매자 앱 로그인 화면(`/auth/login` 휴대폰 화면, `Login.mobile.tsx`)에서 **로고를 2초 안에 10번** 누름 → "심사용 로그인" 창(`ReviewLoginSheet`, SC-62)
2. 6자리 코드 입력 → `POST /v1/seller/auth/review-login` → 심사용 사장님 계정(`Seller.phone = "REVIEW_SELLER_ACCOUNT"`)으로 로그인, 홈이 열림
3. 들어가면 손님 화면(목록·검색·지도·지역별 수·사이트맵)에 보이지 않는 **"픽케이크 심사용 가게"**(`Store.businessNo = "REVIEW-STORE"`)에 예시 상품 2개와 상태별 예시 주문 8건(예약신청·입금대기·입금완료·예약확정·픽업대기·취소환불대기·픽업완료·취소완료)이 있음. **심사용 로그인을 할 때마다 예시 주문만 처음 상태로 되돌림**(가게·상품은 그대로라, 심사 제출 전에 운영자가 한 번 들어가 예시 상품 사진을 올려 두면 남음)
4. 심사관이 회원 탈퇴까지 확인할 수 있게 **심사용 계정은 예시 주문이 진행 중이어도 탈퇴**되고 심사용 가게는 지워짐. 다음 심사용 로그인 때 새로 만듦
5. 예시 주문의 손님은 휴대폰 번호가 없는 예시 계정이라 알림톡이 나가지 않음. 휴대폰 알림 확인은 스토어 탭 위 톱니(설정) → 알림 설정 → "테스트 알림 보내기"

**코드 관리**: 코드는 운영자 비밀번호 관리자에만 두고, 서버는 GitHub Actions 비밀값 `SELLER_REVIEW_LOGIN_CODE_SHA256`(코드의 SHA-256 16진수)과 비교합니다. 비밀값이 없으면 심사용 로그인은 꺼져 있습니다(항상 "심사용 로그인 코드가 올바르지 않습니다."). 6자리라 해시만 보여도 바로 풀리므로 해시도 레포·문서에 적지 않습니다. IP당 1시간에 20번까지라(2026-11-26 backend #189, 전에는 5번), 확인하다 막히면 1시간 기다립니다(서버를 다시 켜면 풀림 — 로컬).

코드를 바꿀 때: `printf '<새 6자리>' | shasum -a 256`의 값을 `gh secret set SELLER_REVIEW_LOGIN_CODE_SHA256 --repo picake-team/picake-engineering-backend`로 넣고 backend를 다시 배포(staging·production 태그)합니다. 심사노트에는 아래처럼 `{SELLER_REVIEW_CODE}`로 쓰고 App Store Connect에 붙일 때만 채웁니다.

```
HOW TO SIGN IN (no social account needed)
1. On the login screen, tap the Picake logo 10 times within 2 seconds.
2. A "심사용 로그인" (review login) sheet opens. Enter the 6-digit code: {SELLER_REVIEW_CODE} and tap "로그인" (Log in).
You will be signed in to a sample store that is hidden from customers, with sample orders in every status. The orders reset each time you use the review login.

Kakao, Naver, Google and Apple sign-in ask for a Korean phone number (SMS) and the account owner's 2-step verification, so please use the review login above.

ABOUT THIS APP
This is the shop-owner app of Picake. Customers order through the separate Picake (픽케이크) app; shop owners use this app to receive reservations, send quotes and chat with customers.

WHAT TO TRY
- Open an order to see the lettering and reference photos, and move it to the next status.
- Sample customer chats are in the 채팅 (Chat) tab.
- Push test: 스토어 (Store) tab → gear icon → 알림 설정 → 테스트 알림 보내기.

ACCOUNT DELETION
마이페이지 → 회원 탈퇴. The review account can always be deleted; signing in with the code again creates it again.

NATIVE FEATURES
Push notifications for new reservations, customer payments, chat and the morning pickup summary; camera and photo library for product photos.

PAYMENTS
Physical goods only (custom cakes picked up at the store). Customers pay the store directly by bank transfer. No in-app digital purchases.
The app and all its features are free for shop owners: no subscription, no monthly fee and no commission.
```

위 글은 2026-11-26 App Store Connect 사장님 앱 1.0.0 심사 메모에 넣은 그대로입니다(코드 칸은 비워 두고 제출 직전 운영자가 채움, "로그인 필요" 체크는 끔 — 손님 앱과 같음). 마지막 줄(무료)은 11-28 2.1(b) 질문(§1) 뒤에 더했습니다 — 메모에 코드가 들어 있어 AI는 내용을 출력하지 않고 그 문장 뒤에만 붙였습니다. "Apple sign-in" 문장은 판매자 애플 로그인(backend #191·web #565)이 켜진 뒤에 맞는 말이라, 켜기 전에 제출하면 빼야 합니다. 원문 정본은 비공개 hq `marketing/store-listing.md` "판매자 앱 — App Store".

## 2-2. Google Play 심사 (앱 액세스·데이터 보안)

Play Console에는 App Store 심사노트 대신 **앱 콘텐츠 → 로그인 세부정보**(예전 이름 "앱 액세스")에 들어가는 방법을 적는다. 이름 "Review login (심사용 로그인)", 코드는 **비밀번호 칸**에만 넣고(운영자가 직접), 안내 글에는 "enter the 6-digit code from the Password field above"라고 쓴다. 두 앱에 실제로 넣은 안내 글·데이터 보안·콘텐츠 등급 답의 원문은 비공개 hq `marketing/store-listing.md`에 있다(판매자 앱 11-25 출시, 손님 앱 11-25 등록정보 검토 제출). 손님 앱은 §2, 판매자 앱은 §2-1의 심사용 로그인을 같은 글로 쓰고(코드는 붙일 때만 채운다), **데이터 보안** 설문은 App Store의 App Privacy와 같은 기준([[picake-legal-terms]] 처리방침의 수집 항목)으로 맞춘다.

## 3. App Store Connect 심사노트(App Review Information → Notes) 문구

**손님 1.0.1에 2026-11-26 실제로 넣은 글(영문)**이 정본입니다(비공개 hq `marketing/store-listing.md` "App Store 1.0.1"과 같음). 화면 경로는 실제 화면 글자 그대로(아래 탭 "MY" → 맨 아래 "버전정보" → "앱 버전" 라벨, `BottomNav.tsx`·`mypage/page.tsx`·`VersionInfoScreen.tsx`)이고, Play 로그인 세부정보 안내 글(§2-2)과 같은 경로입니다. 콘솔에는 코드 자리를 `______`로 비워 두고 **제출 전에 운영자가 코드를 넣습니다**(여기서는 `{REVIEW_CODE}`). "로그인 필요" 체크는 끔(데모 계정 칸을 쓰지 않음). 화면 경로·탈퇴 경로·앱 기능이 바뀌면 이 글과 Play 안내 글을 같이 고칩니다.

```
HOW TO SIGN IN (no social account needed)
1. Open the app and tap the "MY" tab at the bottom.
2. Scroll to the end of the list and tap "버전정보" (Version Info).
3. Tap the "앱 버전" (App Version) label 10 times within 2 seconds.
4. A review login sheet opens. Enter the 6-digit code: {REVIEW_CODE} and tap "로그인" (Log in).

Kakao, Naver, Google and Apple sign-in ask for a Korean phone number (SMS) and the account owner's 2-step verification, so please use the review login above.

WHAT TO TRY
- Browsing cakes, stores and cake designs needs no login.
- With the review login you can send a quote request (견적 요청) and reserve a cake at the test store. Quote requests go to nearby cake shops, so a reply may not arrive during review.
- Chat with a store: open a store page and tap the chat icon.

ACCOUNT DELETION
MY > gear icon (설정) > 내 계정 정보 > 회원탈퇴. The review account can be deleted even with an active reservation; signing in with the code again creates a new review account.

NATIVE FEATURES
Push notifications for reservations, quotes and chat; KakaoTalk message buttons open the app (picake://); location for nearby stores.

PAYMENTS
Physical goods only (custom cakes picked up at the store). Customers pay the store directly by bank transfer. No in-app digital purchases.
```

- "The review account can be deleted even with an active reservation"은 backend #189가 상용에 나간 뒤에 맞는 말입니다. 제출 전에 #189가 상용인지 확인합니다.
- 4.2(웹을 감싼 앱) 대비로 앱만의 기능(NATIVE FEATURES)을 적고, 설명 글에서는 "앱이 없어도 웹에서" 문장을 뺐습니다.
- 판매자 앱 심사노트는 §2-1 글을 쓰고, 앱만의 기능(알림·테스트 알림)과 결제 안내를 같은 모양으로 붙입니다.

## 3-2. 4차 반려(2.1(a) + 1.5)에 실제로 보낸 회신 (2026-08-23)

Resolution Center에 아래 영문으로 회신 완료. 구글 데모 계정 비밀번호와 연락처(운영자 개인 번호)는 실제 회신에는 적었지만 이 문서에서는 `{…}`로 가렸습니다. 이 계정(`picakeee@gmail.com`)은 고객센터 이메일과 같은 계정이라 실 서비스 계정입니다. 비밀번호는 운영자가 따로 보관합니다. 2026-11-26 손님 1.0.1부터는 데모 계정을 쓰지 않습니다(§3, "로그인 필요" 체크 끔). 연락처는 App Store Connect의 App Review Information 필드(팀원 번호)와는 별개로 Notes 텍스트에만 적어 보냄.

```
Hello,

Thank you for the feedback. Please find our response to both items below.

Guideline 2.1(a) - Information Needed

1. Sign in with Apple
Sign in with Apple is already implemented in our app and is offered alongside
our other social login options (Google, etc.).

2. Social login demo account
For review purposes, we are providing a Google OAuth demo account:
- Email: picakeee@gmail.com
- Password: {운영자가 따로 보관하는 비밀번호}

Per Google's own policy, the sign-in flow may present a 2-step verification
screen (asking you to choose a verification method). If you encounter this
screen, please contact us at any time at {운영자 휴대폰, +82 형식} and we will relay
the verification code to you in real time.

3. Verifying the full app without any social login
We also provide a built-in reviewer login that lets you verify the entire app
experience without going through any social login flow: go to My Page > App
Version, tap the "App Version" label 10 times within 2 seconds to reveal a
review-login sheet, then enter the code "{손님 심사용 코드}" to sign in.

Guideline 1.5 - Safety

We have updated our Support URL destination. It now points to a dedicated
in-app support page (https://picakes.com/mypage/support) that lists our
contact information — email, phone number, KakaoTalk channel, and Instagram —
so users can reach us with questions directly. This page is accessible
without signing in.

We have also updated the Support URL field in App Store Connect to point to
this page.

Please let us know if you need any further information.

Thank you.
```

**결과(2026-08-30 기준): 위 회신에 대한 재심사에서 승인되어 iOS 앱스토어 배포 성공.** 4차 반려(2.1(a) 소셜 로그인 2FA + 1.5 Support URL)는 §2 심사용 로그인 안내 + `/mypage/support` 페이지 신설 + Support URL 필드 교체로 최종 해결됨. 이후 새 반려가 오면 이 사이클과 별개의 새 항목으로 §1에 추가할 것 — 위 대응이 "검증된 해결책"이라고 해서 향후 재현 없이 재사용하지 말고, §4 절차대로 매번 원인부터 재확인.

## 4. 반려 메일을 받았을 때 대응 절차

1. 반려 메일의 **가이드라인 번호와 정확한 문구**를 사용자에게 그대로 받습니다 — 요약하지 말고 원문 그대로.
2. §1에서 해당 번호를 찾아 이미 대응이 있는지 확인. 있으면 왜 이번에도 걸렸는지(코드 값 미갱신, Vercel 환경변수 누락 등 §1 각 항목의 "제출 전 확인" 문구) 먼저 의심합니다.
3. 새로운 사유라면 원인을 코드에서 먼저 확인(추측 금지) 후 수정하고, 이 skill 문서(§1)에 새 항목으로 추가해 다음 제출/다음 담당자가 반복하지 않도록 합니다.
4. 네이티브 앱 쪽(Info.plist, 권한 문구) 관련 반려면 앱 레포에서 고쳐 다시 내고, App Privacy 설문처럼 콘솔 항목이면 §0 목록대로 콘솔에서 고칩니다.

## 5. 제출 전 체크리스트

전체 출시 관문(코드·정책·콘솔·사람)은 앱 레포 `docs/release-checklist.md`가 정본이고, 아래는 심사 메모·로그인 쪽 세부입니다.

- [ ] Firebase(`project-3-7612d`) → 클라우드 메시징 → 두 iOS 앱의 **프로덕션** APNs 인증 키 칸이 채워졌는지(2026-11-27 운영자가 두 앱 모두 올림 — 개발 칸만 있으면 TestFlight·App Store 아이폰에 알림이 안 감)
- [ ] App Store Connect 연령 등급 새 질문(메시지·채팅 예, 사용자 생성 콘텐츠 예, 위치 공유·데이팅 아니요 → 4+)에 답했는지 — 버전마다 확인
- [ ] 이름·부제·키워드·홍보 문구에 다른 회사 이름(카톡·카카오톡·인스타·네이버 등)이 없는지 — 4.1(c)·2.3.7, 2026-11-27 판매자 부제로 반려(§1)
- [ ] 심사 메모 PAYMENTS에 "실물만, 가게 계좌 직접 이체, 앱 안 디지털 구매 없음"과 (판매자 앱) "사장님은 모두 무료"가 있는지 — 2.1(b) 사업 모델 질문 예방(§1)

- [ ] (손님 앱) §2 비밀값 `CONSUMER_REVIEW_LOGIN_CODE_SHA256`이 들어간 뒤 배포됐고, 운영자 비밀번호 관리자의 코드로 production 손님 앱에서 심사용 로그인이 되는지 확인. 심사노트의 `{REVIEW_CODE}`를 채웠는지 확인(코드는 11-15부터 레포에 없음)
- [ ] (판매자 앱) §2-1 비밀값 `SELLER_REVIEW_LOGIN_CODE_SHA256`이 들어간 뒤 배포됐고, 운영자 비밀번호 관리자의 코드로 production 판매자 앱에서 심사용 로그인이 되는지 확인. 심사노트의 `{SELLER_REVIEW_CODE}`를 채웠는지 확인
- [ ] Apple 로그인이 스테이징/프로덕션에서 실제로 끝까지 되는지 실기기로 검증 (Vercel env, Apple Return URL 등록)
- [ ] Apple 로그인 최초 인가 시 "이름" 필드가 실제로 미리 채워지는지 검증 (Apple ID 설정에서 Picake 연결 해제 후 재인가해야 재현 가능 — §1의 4.8 항목 참고)
- [ ] 프로덕션에 `visibilityStatus: ENABLE` 상품을 가진 스토어가 실제로 존재하고, 심사관이 자동/기본으로 도달하는 지역(기본값: 강남구)에 그 상품이 보이는지 확인 (§1의 2.1(a) 항목 참고) — 활성 지역이 1곳뿐이면 심사관이 지역을 바꿔볼 경우를 대비해 늘리는 것을 권장
- [ ] 로그인 없이 홈/상품/스토어 진입이 실제로 되는지 확인 (강제 로그인 벽 없음)
- [ ] 마이페이지 > 설정 > 계정에서 탈퇴가 실제로 끝까지 되는지 확인, 심사 계정에 진행 중 주문이 남아있지 않은지 확인
- [ ] `curl https://picakes.com/.well-known/apple-app-site-association`가 `{ applinks: { details: [] } }`인지(Universal Links 비활성 유지) 확인
- [ ] App Store Connect의 App Privacy 설문(Play는 데이터 보안)이 [[picake-legal-terms]] skill의 개인정보처리방침(수집 항목)과 일치하는지 콘솔에서 확인
- [ ] (판매자 앱) Apple 로그인이 켜져 있고(`SELLER_APPLE_LOGIN_ENABLED`) 실제로 끝까지 되는지 — 카카오·구글 로그인이 있으면 4.8 대상
- [ ] §3 심사노트에 최신 코드 값·연락처를 채워 App Store Connect에 실제로 붙여넣기
- [ ] Review Notes에 §2 심사용 로그인을 1순위로 명시했는지, 소셜 로그인 데모 계정(구글 등)을 백업으로 쓸 경우 2단계 인증 대응 연락처를 함께 적었는지 확인 — 소셜 계정은 낯선 기기 로그인 시 계정 소유자에게만 코드가 가는 구조라 계정을 미리 가입시켜놔도 못 피함 (§1의 2.1(a) 4차 반려 항목, §3-2 참고)
- [ ] App Store Connect의 Support URL이 실제 지원/문의 정보가 있는 페이지(`https://picakes.com/mypage/support`)를 가리키는지 확인 (§1의 1.5 항목 참고 — 4차 반려 재심사에서 승인 확인됨, 이후 필드가 다시 바뀌지 않았는지만 재확인)
