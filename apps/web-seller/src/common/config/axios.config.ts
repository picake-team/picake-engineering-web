import axios, { AxiosError, AxiosResponse, CanceledError, InternalAxiosRequestConfig } from "axios";
import { isOtherAccountToken } from "@/apps/web-seller/common/utils/page-account.util";
import { rememberReturnTo } from "@/apps/web-seller/common/utils/return-to.util";
import { getAccessToken, removeAccessToken } from "@/apps/web-seller/common/utils/token.util";
import { ROUTES } from "@/apps/web-seller/common/constants/paths.constant";
import { captureSentryApiError } from "@/apps/web-seller/common/utils/sentry.util";
import {
  endActAsAndLeave,
  getActAsToken,
  isActAsEndedInThisPage,
} from "@/apps/web-seller/common/utils/act-as.util";

const API_BASE_URL = import.meta.env.VITE_PUBLIC_API_DOMAIN;

const axiosConfig = {
  timeout: 10000,
  headers: { "Content-Type": "application/json" },
};

// seller API 클라이언트
export const sellerClient = axios.create({ ...axiosConfig, baseURL: `${API_BASE_URL}/v1/seller` });

// 공통 요청 인터셉터 - Authorization 헤더 추가
const requestInterceptor = (config: InternalAxiosRequestConfig) => {
  // 기본 Content-Type(application/json)이 FormData 요청에 남으면 boundary 없이 전송되어 업로드가 실패함
  if (config.data instanceof FormData && config.headers) {
    const headers = config.headers as InternalAxiosRequestConfig["headers"] & {
      delete?: (name: string) => void;
    };
    if (typeof headers.delete === "function") {
      headers.delete("Content-Type");
    } else {
      delete (headers as Record<string, unknown>)["Content-Type"];
      delete (headers as Record<string, unknown>)["content-type"];
    }
  }

  const token = getAccessToken();
  // 다른 탭에서 다른 계정으로 로그인했다 — 옛 계정 화면이 새 계정으로 요청하지 않게 막고 첫 화면부터 다시 연다
  if (token && isOtherAccountToken(token)) {
    window.location.replace(ROUTES.ROOT);
    return Promise.reject(new CanceledError("다른 계정으로 로그인됨"));
  }
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
};

// 공통 응답 인터셉터 - 401 에러 처리
const responseErrorHandler = async (error: AxiosError<any>) => {
  // 보내기 전에 막은 요청(다른 계정으로 로그인됨)
  if (axios.isCancel(error)) return Promise.reject(error);
  const status = error.response?.status;
  const message = error.response?.data?.data?.message;

  // 운영자 대신 입력(기획 I-41)이 끝났거나 시간이 지났으면 로그인 화면이 아니라 끝난 화면으로.
  // 사장님 출입증(localStorage)은 지우지 않는다
  // 끝낸 뒤 늦게 온 요청의 401도 여기서 끝낸다(로그인 화면으로 덮어쓰지 않게)
  if (status === 401 && (getActAsToken() || isActAsEndedInThisPage())) {
    endActAsAndLeave();
    return Promise.reject(error);
  }

  // 401 && ACCESS_TOKEN_INVALID 오류 처리
  if (status === 401 && message?.includes("ACCESS_TOKEN_INVALID")) {
    removeAccessToken();
    // 로그인 뒤 이 주소(예: 휴대폰 알림으로 연 주문)로 돌아오게 기억
    rememberReturnTo(`${window.location.pathname}${window.location.search}`);
    window.location.href = ROUTES.AUTH.LOGIN;
    // 페이지 이동 전까지 코드가 계속 실행되므로, resolve 하면 호출부가 성공으로 오인해
    // 응답(undefined)을 참조하다 터진다. 반드시 reject 로 요청 체인을 끊는다.
    return Promise.reject(error);
  }

  captureSentryApiError(error);

  return Promise.reject(error);
};

// seller API 인터셉터 설정
sellerClient.interceptors.request.use(requestInterceptor, (error) => Promise.reject(error));
sellerClient.interceptors.response.use((response: AxiosResponse) => response, responseErrorHandler);
