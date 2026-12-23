import { captureSentryException } from "@/apps/web-seller/common/utils/sentry.util";
import type { StoreAddressDto } from "@/apps/web-seller/features/store/types/store.dto";

// 카카오 키
const KAKAO_RESTAPI_KEY = import.meta.env.VITE_PUBLIC_KAKAO_RESTAPI_KEY || "";

// TypeScript 전역 타입 선언
declare global {
  interface Window {
    daum?: {
      Postcode: new (options: {
        oncomplete: (data: PostcodeData) => void;
        width?: string;
        height?: string;
      }) => {
        open: () => void;
        /** 새 창 대신 element 안에 검색 화면을 그린다 */
        embed: (element: HTMLElement, options?: { autoClose?: boolean }) => void;
      };
    };
  }
}

/**
 * 카카오 우편번호 주소 검색 스크립트를 동적으로 로드
 * https://postcode.map.daum.net/guide
 */
export const loadKakaoAddressScript = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    // 이미 로드되어 있는지 확인
    if (window.daum && window.daum.Postcode) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = "//t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("카카오 주소 검색 스크립트 로드 실패"));
    document.head.appendChild(script);
  });
};

/** 좌표를 못 찾은 주소(서버도 같은 글로 막는다) */
export const ADDRESS_NOT_ON_MAP =
  "지도에서 스토어 위치를 찾지 못했어요. 주소를 다시 검색해 주세요.";

type Coordinates = { latitude: number; longitude: number };

/** 우편번호 서비스가 주는 값 중 쓰는 칸 (https://postcode.map.daum.net/guide) */
export interface PostcodeData {
  zonecode?: string;
  /** 고른 줄 그대로의 주소(도로명 또는 지번) */
  address?: string;
  /** 지번 하나에 도로명이 여럿이면 지번 줄을 눌렀을 때 빈 값 */
  roadAddress?: string;
  /** 도로명 하나에 지번이 여럿이면 도로명 줄을 눌렀을 때 빈 값 */
  jibunAddress?: string;
}

/**
 * 카카오 "주소로 좌표 변환" (https://developers.kakao.com/docs/latest/ko/local/dev-guide#address-coord)
 * @returns 지도에 없는 주소면 null. 연결 실패 등은 던진다
 */
async function searchCoordinates(query: string): Promise<Coordinates | null> {
  const response = await fetch(
    `https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(query)}`,
    { headers: { Authorization: `KakaoAK ${KAKAO_RESTAPI_KEY}` } },
  );
  if (!response.ok) throw new Error(`카카오 주소 좌표 HTTP ${response.status}`);
  const first = (await response.json())?.documents?.[0];
  const longitude = parseFloat(first?.x);
  const latitude = parseFloat(first?.y);
  return latitude && longitude ? { latitude, longitude } : null;
}

/**
 * 주소들을 차례로 찾아 처음 나온 좌표를 준다(도로명이 지도에 아직 없으면 지번으로). 연결이 끊기면 한 번 더.
 * 못 찾으면 null — 부른 쪽은 (0, 0)으로 저장하지 않게 막는다(가게가 지도에서 사라지고 거리가 1만 km로 보인다)
 */
export async function findCoordinates(
  addresses: (string | undefined)[],
  search: (query: string) => Promise<Coordinates | null> = searchCoordinates,
): Promise<Coordinates | null> {
  for (const query of new Set(addresses.map((a) => a?.trim()).filter((a): a is string => !!a))) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const found = await search(query);
        if (found) return found;
        break;
      } catch (error) {
        // 키·한도 문제면 새 사장님이 모두 여기서 막히므로 남긴다(주소는 넣지 않음)
        if (attempt > 0) {
          captureSentryException(error, {
            level: "warning",
            tags: { module: "store", operation: "address-coordinates" },
          });
        }
      }
    }
  }
  return null;
}

/** 우편번호 서비스가 준 값 → 스토어 주소(좌표 포함). 좌표를 못 찾으면 (0, 0) — 화면이 다시 고르게 한다 */
export async function toStoreAddress(
  data: PostcodeData,
  search?: (query: string) => Promise<Coordinates | null>,
): Promise<Omit<StoreAddressDto, "detailAddress">> {
  const coordinates = await findCoordinates(
    [data.roadAddress, data.jibunAddress, data.address],
    search,
  );
  return {
    address: data.jibunAddress || data.address || "",
    // 도로명이 비면 고른 주소 그대로. 빈 값으로 보내면 서버가 받지 않아 "일시적인 오류"로만 보이고 스토어를 못 만들었다(12-23 검토)
    roadAddress: data.roadAddress || data.address || "",
    zonecode: data.zonecode || "",
    latitude: coordinates?.latitude ?? 0,
    longitude: coordinates?.longitude ?? 0,
  };
}

/**
 * 주소 검색 화면을 element 안에 그린다(휴대폰·PC 같은 창, SC-67·I-48 "주소 검색"). 새 창은 앱 안에서 막혀 쓰지 않는다.
 */
export const embedAddressSearch = async (
  element: HTMLElement,
  onComplete: (data: Omit<StoreAddressDto, "detailAddress">) => void,
): Promise<void> => {
  await loadKakaoAddressScript();
  if (!window.daum || !window.daum.Postcode) {
    throw new Error("카카오 주소 검색 API가 로드되지 않았습니다.");
  }
  new window.daum.Postcode({
    oncomplete: async (data) => onComplete(await toStoreAddress(data)),
    width: "100%",
    height: "100%",
  }).embed(element, { autoClose: false });
};
