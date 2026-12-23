import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useUserCurrentLocationStore } from "@/apps/web-user/common/store/user-current-location.store";
import { requestCurrentPosition } from "@/apps/web-user/common/utils/current-position.util";

type Success = (position: { coords: { latitude: number; longitude: number } }) => void;
type Failure = (error: { code: number; PERMISSION_DENIED: number }) => void;

describe("requestCurrentPosition — 브라우저", () => {
  let onSuccess: Success;
  let onFailure: Failure;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { setTimeout, clearTimeout });
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (ok: Success, no: Failure) => {
          onSuccess = ok;
          onFailure = no;
        },
      },
    });
    useUserCurrentLocationStore.setState({
      latitude: null,
      longitude: null,
      isLocationPermissionModalOpen: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("받으면 바로 돌려준다", async () => {
    const result = requestCurrentPosition();
    onSuccess({ coords: { latitude: 37.5, longitude: 127 } });
    await expect(result).resolves.toEqual({ latitude: 37.5, longitude: 127 });
  });

  it("거부하면 기다리지 않고 끝내고 설정 안내 창을 띄운다", async () => {
    const result = requestCurrentPosition();
    onFailure({ code: 1, PERMISSION_DENIED: 1 });
    await expect(result).resolves.toBeNull();
    expect(useUserCurrentLocationStore.getState().isLocationPermissionModalOpen).toBe(true);
  });

  it("15초가 지난 뒤에 허용하면 결과는 null이지만 위치는 넣어 둔다(다시 누르면 바로 되게)", async () => {
    const result = requestCurrentPosition();
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(result).resolves.toBeNull();
    onSuccess({ coords: { latitude: 37.5, longitude: 127 } });
    expect(useUserCurrentLocationStore.getState()).toMatchObject({
      latitude: 37.5,
      longitude: 127,
    });
  });
});
