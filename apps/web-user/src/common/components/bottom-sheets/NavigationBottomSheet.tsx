"use client";

import { BottomSheet } from "@/apps/web-user/common/components/bottom-sheets/BottomSheet";
import { BottomSheetOptionList } from "./BottomSheetOptionList";
import { openWebOutside } from "@/apps/web-user/common/utils/external-link.util";

interface NavigationBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  latitude: number;
  longitude: number;
  storeName: string;
}

// 앱이면 휴대폰이 연다(지도 앱이 있으면 지도 앱) — 앱 안 웹뷰에서는 window.open도 같은 화면이라 지도 웹사이트가
// 주문 화면 자리에 주소창 없이 열렸다(12-23 검토). 브라우저는 지금처럼 새 탭
function openKakaoNavigation(lat: number, lng: number, name: string) {
  const encodedName = encodeURIComponent(name);
  openWebOutside(`https://map.kakao.com/link/to/${encodedName},${lat},${lng}`);
}

function openNaverNavigation(lat: number, lng: number, name: string) {
  const encodedName = encodeURIComponent(name);
  openWebOutside(
    `https://map.naver.com/p/directions/-/${lng},${lat},${encodedName},,PLACE_POI/-/transit`,
  );
}

function openAppleNavigation(lat: number, lng: number, name: string) {
  const encodedName = encodeURIComponent(name);
  openWebOutside(`https://maps.apple.com/?daddr=${lat},${lng}&q=${encodedName}`);
}

export function NavigationBottomSheet({
  isOpen,
  onClose,
  latitude,
  longitude,
  storeName,
}: NavigationBottomSheetProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="길찾기"
      footerShadow={false}
      footer={
        <div className="px-5 py-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full h-[52px] rounded-xl border border-gray-100 text-base font-bold text-gray-900"
          >
            취소
          </button>
        </div>
      }
    >
      <BottomSheetOptionList
        items={[
          {
            icon: { type: "image", src: "/images/contents/map_naver.png", alt: "네이버 지도" },
            label: "네이버 지도",
            onClick: () => {
              openNaverNavigation(latitude, longitude, storeName);
              onClose();
            },
          },
          {
            icon: { type: "image", src: "/images/contents/map_kakao.png", alt: "카카오 지도" },
            label: "카카오 지도",
            onClick: () => {
              openKakaoNavigation(latitude, longitude, storeName);
              onClose();
            },
          },
          {
            icon: {
              type: "element",
              element: (
                <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7Z"
                      fill="white"
                    />
                    <circle cx="12" cy="9" r="2.5" fill="black" />
                  </svg>
                </div>
              ),
            },
            label: "Apple 지도",
            onClick: () => {
              openAppleNavigation(latitude, longitude, storeName);
              onClose();
            },
          },
        ]}
      />
    </BottomSheet>
  );
}
