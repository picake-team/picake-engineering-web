"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import Header from "@/apps/web-user/common/components/headers/Header";
import { Input } from "@/apps/web-user/common/components/inputs/Input";
import { Button } from "@/apps/web-user/common/components/buttons/Button";
import {
  useAppleRegister,
  useSendPhoneVerification,
  useVerifyPhoneCode,
} from "@/apps/web-user/features/auth/hooks/mutations/useAuthMutation";
import { OAuthRegisterDuplicateAccountScreen } from "@/apps/web-user/features/auth/components/OAuthRegisterDuplicateAccountScreen";
import { AUTH_ERROR_MESSAGES } from "@/apps/web-user/features/auth/constants/auth.constant";
import type { DuplicateAccountPayload } from "@/apps/web-user/features/auth/types/auth.dto";
import { PHONE_VERIFICATION_PURPOSE } from "@/apps/web-user/features/auth/types/auth.dto";
import { PATHS } from "@/apps/web-user/common/constants/paths.constant";
import {
  isValidPhone,
  isValidVerificationCode,
  normalizePhone,
} from "@/apps/web-user/common/utils/validator.util";
import {
  PHONE_INPUT_MAX_LENGTH,
  toPhoneDigits,
} from "@/apps/web-user/common/utils/phone-input.util";
import {
  TermsAgreementSection,
  INITIAL_TERMS_STATE,
  isRequiredTermsAllChecked,
  type TermsAgreementState,
} from "@/apps/web-user/features/auth/components/TermsAgreementSection";
import { useAlertStore } from "@/apps/web-user/common/store/alert.store";
import { useConsumerSignupTerms } from "@/apps/web-user/features/terms/hooks/queries/useTermsQuery";
import { focusElementById, onEnterKey } from "@/apps/web-user/common/utils/enter-next.util";
import { useKeyboardOpen } from "@/apps/web-user/common/hooks/useKeyboardOpen";
import { trackEvent } from "@/apps/web-user/common/utils/analytics.util";
import { resolvePhoneVerificationFailReason } from "@/apps/web-user/features/auth/utils/phone-verification-error.util";
import {
  readRegisterTicketSavedAt,
  clearRegisterTicket,
  isRegisterTicketExpired,
  readRegisterTicket,
} from "@/apps/web-user/features/auth/utils/register-ticket.util";

/** 가입 요청 실패는 mutation onError가 이미 알렸다 — 화면 함수가 처리 안 된 오류로 끝나지 않게(Sentry에 4xx가 쌓이지 않게, 11-16 검토) */
function ignoreHandledError(): undefined {
  return undefined;
}

function formatCountdownMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

/**
 * 애플 OAuth 이후 휴대폰 인증·회원가입 전용 화면
 * (콜백이 가입표 registerToken을 이 탭에 둔다 — register-ticket.util)
 */
export function AppleRegisterVerificationScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sendPhoneVerificationMutation = useSendPhoneVerification();
  const verifyPhoneCodeMutation = useVerifyPhoneCode();

  const [duplicateAccount, setDuplicateAccount] = useState<DuplicateAccountPayload | null>(null);
  const handleDuplicateAccount = useCallback((payload: DuplicateAccountPayload) => {
    setDuplicateAccount(payload);
    // duplicate_type: 현재 백엔드는 휴대폰 번호 기준 중복만 감지 (existing_user_id는 응답에 없어 미전송)
    trackEvent("view_duplicate_account", { provider: "apple", duplicate_type: "phone_number" });
  }, []);
  const { showAlert } = useAlertStore();
  // 키보드가 올라오면 하단 고정 '가입하기' 바가 키보드 위로 따라 올라와 인증번호 입력을 가리므로 숨긴다
  const isKeyboardOpen = useKeyboardOpen();
  const appleRegisterMutation = useAppleRegister({ onDuplicateAccount: handleDuplicateAccount });

  const [appleLoginData, setAppleLoginData] = useState<{ registerToken: string } | null>(null);
  const [booting, setBooting] = useState(true);

  const [displayName, setDisplayName] = useState("");
  const [nameError, setNameError] = useState("");
  const [phone, setPhone] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [verificationCodeError, setVerificationCodeError] = useState("");
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [codeExpiresAt, setCodeExpiresAt] = useState<string | null>(null);
  const [countdownTick, setCountdownTick] = useState(0);
  const [termsState, setTermsState] = useState<TermsAgreementState>(INITIAL_TERMS_STATE);
  const { resolveTermsDocumentIds, isResolvingTerms } = useConsumerSignupTerms();
  // 인증에 성공한 번호. 가입 요청이 실패해 다시 누를 때 이미 쓴 인증번호를 또 확인해 "인증 실패"가 나지 않게
  const verifiedPhoneRef = useRef<string | null>(null);

  useEffect(() => {
    // 가입표(로그인 때 서버가 확인한 소셜 ID가 들어 있음, 30분) — 가입은 이 값으로만 한다
    const registerToken = readRegisterTicket("apple");
    if (!registerToken) {
      router.replace(PATHS.HOME);
      setBooting(false);
      return;
    }
    // 30분이 이미 지났으면 문자를 보내기 전에 다시 로그인하게 한다
    if (
      isRegisterTicketExpired(
        registerToken,
        Date.now(),
        readRegisterTicketSavedAt("apple", registerToken),
      )
    ) {
      clearRegisterTicket("apple");
      router.replace(PATHS.HOME);
      showAlert({
        type: "error",
        title: "오류",
        message: "가입 시간이 지났어요. 다시 로그인해 주세요.",
      });
      setBooting(false);
      return;
    }
    setAppleLoginData({ registerToken });
    // Apple이 최초 인가 시 1회 한정으로 제공하는 이름 — 있으면 재입력을 요구하지 않도록 미리 채움
    // (Apple 심사 가이드라인 4 — 이미 제공된 정보를 다시 입력시키지 말 것)
    const appleName = searchParams.get("appleName")?.trim();
    if (appleName) {
      setDisplayName(appleName);
    }
    setBooting(false);
    trackEvent("view_phone_verification", { provider: "apple" });
  }, [router, searchParams, showAlert]);

  const validateDisplayName = useCallback((value: string) => {
    const t = value.trim();
    if (!t) {
      setNameError(AUTH_ERROR_MESSAGES.NAME_REQUIRED);
      return false;
    }
    if (t.length > 50) {
      setNameError(AUTH_ERROR_MESSAGES.NAME_MAX_LENGTH);
      return false;
    }
    setNameError("");
    return true;
  }, []);

  const handleDisplayNameChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setDisplayName(value);
    if (value.trim()) validateDisplayName(value);
    else setNameError("");
  };

  const handlePhoneChange = (e: ChangeEvent<HTMLInputElement>) => {
    // 기기 자동완성("010-1234-5678", "+82 10-1234-5678")도 숫자만으로
    const value = toPhoneDigits(e.target.value);
    setPhone(value);
    setIsCodeSent(false);
    setCodeExpiresAt(null);
    setVerificationCode("");
    setVerificationCodeError("");

    if (!isValidPhone(value)) {
      setPhoneError(AUTH_ERROR_MESSAGES.PHONE_INVALID_FORMAT);
      return;
    }
    setPhoneError("");
  };

  const handleVerificationCodeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^0-9]/g, "");
    setVerificationCode(value);

    if (!isValidVerificationCode(value)) {
      setVerificationCodeError(AUTH_ERROR_MESSAGES.VERIFICATION_CODE_INVALID_FORMAT);
      return;
    }
    setVerificationCodeError("");
  };

  const handleSendVerificationCode = async () => {
    trackEvent("request_phone_verification", { provider: "apple" });
    const normalized = normalizePhone(phone);
    const { expiresAt } = await sendPhoneVerificationMutation.mutateAsync({
      phone: normalized,
      purpose: PHONE_VERIFICATION_PURPOSE.APPLE_REGISTRATION,
    });
    setCodeExpiresAt(expiresAt);
    setIsCodeSent(true);
    // 재전송 시 이전 인증번호가 남아 있으면 maxLength(6)에 막혀 문자 자동완성 값이 들어가지 않는다
    setVerificationCode("");
    setVerificationCodeError("");
  };

  // 발송(재전송 포함) 직후 인증번호 입력으로 포커스를 옮겨, 문자가 오면 키보드의 인증번호 제안을 바로 누를 수 있게 한다
  useEffect(() => {
    if (!isCodeSent || !codeExpiresAt) return;
    focusElementById("apple-register-code");
  }, [isCodeSent, codeExpiresAt]);

  useEffect(() => {
    if (!isCodeSent || !codeExpiresAt) return;
    const id = window.setInterval(() => {
      setCountdownTick((t) => t + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isCodeSent, codeExpiresAt]);

  const remainingSeconds = useMemo(() => {
    if (!codeExpiresAt) return 0;
    const end = new Date(codeExpiresAt).getTime();
    if (Number.isNaN(end)) return 0;
    return Math.max(0, Math.floor((end - Date.now()) / 1000));
  }, [codeExpiresAt, countdownTick]);

  const handleSubmit = async () => {
    if (!appleLoginData) return;
    if (!validateDisplayName(displayName)) return;
    if (!isCodeSent || remainingSeconds <= 0) return;
    if (!phone || !verificationCode || phoneError || verificationCodeError) return;
    if (!isRequiredTermsAllChecked(termsState)) return;

    // 약관을 먼저 확인한다(인증번호를 확인한 뒤에 약관이 없어 멈추면 그 번호를 다시 쓸 수 없었다)
    const termsDocumentIds = await resolveTermsDocumentIds(termsState);
    if (!termsDocumentIds) {
      showAlert({
        type: "warning",
        title: "약관 동의",
        message: "약관 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
      });
      return;
    }

    const normalized = normalizePhone(phone);
    if (verifiedPhoneRef.current !== normalized) {
      try {
        await verifyPhoneCodeMutation.mutateAsync({
          phone: normalized,
          verificationCode,
          purpose: PHONE_VERIFICATION_PURPOSE.APPLE_REGISTRATION,
        });
      } catch (error) {
        trackEvent("fail_phone_verification", {
          fail_reason: resolvePhoneVerificationFailReason(error),
        });
        return;
      }
      verifiedPhoneRef.current = normalized;
      trackEvent("success_phone_verification", { provider: "apple" });
    }

    trackEvent("request_signup", {
      provider: "apple",
      phone_source: "sms",
      terms_source: "screen",
    });
    await appleRegisterMutation
      .mutateAsync({
        ...appleLoginData,
        phone: normalized,
        name: displayName.trim(),
        agreedToTerms: termsState.termsOfService,
        agreedToPrivacy: termsState.privacyPolicy,
        agreedToThirdParty: termsState.thirdPartyConsent,
        agreedToAge14: termsState.ageOver14,
        agreedToLocationTerms: termsState.locationTerms,
        termsDocumentIds,
      })
      .catch(ignoreHandledError);
  };

  const sendPending = sendPhoneVerificationMutation.isPending;
  const verifyPending = verifyPhoneCodeMutation.isPending;
  const registerPending = appleRegisterMutation.isPending || isResolvingTerms;
  const actionPending = verifyPending || registerPending;

  const canSubmit =
    displayName.trim() &&
    !nameError &&
    phone &&
    verificationCode &&
    !phoneError &&
    !verificationCodeError &&
    isCodeSent &&
    remainingSeconds > 0 &&
    !sendPending &&
    !actionPending &&
    isRequiredTermsAllChecked(termsState);

  if (booting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white">
        <p className="text-sm text-gray-600">불러오는 중...</p>
      </div>
    );
  }

  if (!appleLoginData) {
    return null;
  }

  if (duplicateAccount) {
    return (
      <OAuthRegisterDuplicateAccountScreen
        payload={duplicateAccount}
        onBack={() => setDuplicateAccount(null)}
      />
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-white pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))]">
      <Header variant="back-title" title="회원가입" />

      <div className="flex-1 px-5 pt-6">
        <h2 className="text-xl font-bold leading-snug tracking-tight text-gray-900">
          핸드폰 번호 인증을 진행해주세요.
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-gray-500">
          예약자 확인 및 연락을 위해 필요해요.
        </p>

        <div className="mt-8 flex flex-col">
          <div className="flex flex-col gap-[10px] py-3">
            <label htmlFor="apple-register-name" className="text-sm font-bold text-gray-900">
              이름
            </label>
            <Input
              variant="register"
              id="apple-register-name"
              type="text"
              name="displayName"
              value={displayName}
              onChange={handleDisplayNameChange}
              error={nameError}
              placeholder="이름을 입력해주세요."
              maxLength={50}
              autoComplete="name"
              enterKeyHint="next"
              onKeyDown={onEnterKey(() => focusElementById("apple-register-phone"))}
              aria-invalid={!!nameError}
            />
          </div>

          <div className="mt-4 flex flex-col gap-[10px]">
            <label htmlFor="apple-register-phone" className="text-sm font-bold text-gray-900">
              핸드폰 번호
            </label>
            <div className="flex flex-row items-start gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  variant="register"
                  id="apple-register-phone"
                  type="tel"
                  name="phone"
                  autoComplete="tel"
                  value={phone}
                  onChange={handlePhoneChange}
                  error={phoneError}
                  placeholder="핸드폰 번호를 입력해주세요."
                  maxLength={PHONE_INPUT_MAX_LENGTH}
                  aria-invalid={!!phoneError}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleSendVerificationCode}
                disabled={!phone || !!phoneError || sendPending}
                className="box-border inline-flex !h-[42px] !max-h-[42px] !min-h-[42px] shrink-0 !w-auto !items-center !justify-center !rounded-lg !border !border-gray-100 !bg-white !px-5 !py-0 !text-sm !font-bold !leading-tight !text-gray-900 sm:!w-auto disabled:!border-gray-100 disabled:!bg-gray-50 disabled:!text-gray-400"
              >
                {sendPending ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    발송 중
                  </span>
                ) : isCodeSent ? (
                  <span className="inline-flex flex-row items-center gap-[4px]">
                    재전송
                    <Image
                      src="/images/contents/refresh.png"
                      alt=""
                      width={20}
                      height={20}
                      className="size-5 shrink-0"
                      aria-hidden
                    />
                  </span>
                ) : (
                  "인증번호 전송"
                )}
              </Button>
            </div>

            {isCodeSent ? (
              <div className="flex flex-col gap-1">
                <Input
                  variant="register"
                  id="apple-register-code"
                  type="text"
                  name="verificationCode"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={verificationCode}
                  onChange={handleVerificationCodeChange}
                  error={verificationCodeError}
                  placeholder="인증번호를 입력해주세요."
                  maxLength={6}
                  aria-label="인증번호"
                  aria-invalid={!!verificationCodeError}
                />
                <p className="text-right text-xs font-normal text-blue-400" aria-live="polite">
                  {formatCountdownMmSs(remainingSeconds)} 내 입력
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* 약관 동의 */}
        <TermsAgreementSection value={termsState} onChange={setTermsState} />
      </div>

      <div
        className={`fixed bottom-0 left-0 right-0 z-40 border-t border-gray-100 bg-white px-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-3 sm:mx-auto sm:max-w-[640px] ${isKeyboardOpen ? "hidden" : ""}`}
      >
        <Button
          type="button"
          disabled={!canSubmit}
          onClick={() => void handleSubmit()}
          className="h-[52px] w-full text-base font-bold"
        >
          {actionPending ? (
            <span className="inline-flex items-center justify-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden />
              처리 중
            </span>
          ) : (
            "가입하기"
          )}
        </Button>
      </div>
    </div>
  );
}
