import React, { useState, useEffect } from "react";
import { BaseButton as Button } from "@/apps/web-seller/common/components/buttons/BaseButton";
import { BaseInput as Input } from "@/apps/web-seller/common/components/inputs/BaseInput";
import { Label } from "@/apps/web-seller/common/components/labels/Label";
import { useInMobileFrame } from "@/apps/web-seller/common/components/layouts/mobile-frame.context";
import { AddressSearchSheet } from "@/apps/web-seller/common/components/inputs/AddressSearchSheet";
import { ADDRESS_NOT_ON_MAP } from "@/apps/web-seller/common/utils/kakao-address.util";
import type { StoreAddressDto } from "@/apps/web-seller/features/store/types/store.dto";

interface AddressInputProps {
  required?: boolean;
  value: Omit<StoreAddressDto, "detailAddress">;
  onChange: (data: Omit<StoreAddressDto, "detailAddress">) => void;
  error?: string;
}

/**
 * 카카오 주소 검색을 사용하는 주소 입력 컴포넌트
 * Daum 우편번호 서비스를 사용하여 주소를 검색하고 선택할 수 있습니다.
 * PC는 새 창, 휴대폰 화면(휴대폰 틀 안, 앱 웹뷰 포함)은 화면 안 창(AddressSearchSheet, SC-67)으로 연다.
 */
export const AddressInput: React.FC<AddressInputProps> = ({
  required = true,
  value,
  onChange,
  error,
}) => {
  const [displayAddress, setDisplayAddress] = useState<string>("");
  const inFrame = useInMobileFrame();
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    // 도로명 주소가 있으면 도로명 주소를, 없으면 지번 주소를 표시
    setDisplayAddress(value.roadAddress || value.address || "");
  }, [value]);

  const apply = (data: Omit<StoreAddressDto, "detailAddress">) =>
    onChange({
      address: data.address,
      roadAddress: data.roadAddress,
      zonecode: data.zonecode,
      latitude: data.latitude,
      longitude: data.longitude,
    });

  // 주소는 골랐는데 지도 좌표를 못 찾음(연결 끊김·지도에 아직 없는 새 주소). 이대로 저장하면 가게가 지도에서 사라진다
  const notOnMap = Boolean(displayAddress) && !(value.latitude && value.longitude);
  const message = error ?? (notOnMap ? ADDRESS_NOT_ON_MAP : undefined);

  // 주소 검색은 화면 안 창(AddressSearchSheet). 이 칸은 늘 휴대폰 틀 안이라(PC도 같은 화면) 새 창은 쓰지 않는다
  const handleAddressSearch = () => setSheetOpen(true);

  return (
    <div className="space-y-2">
      <Label className={required ? "after:content-['*'] after:ml-0.5 after:text-destructive" : ""}>
        스토어 주소
      </Label>
      <div className="flex gap-2">
        <Input
          placeholder="주소 검색을 눌러 골라 주세요"
          value={displayAddress}
          readOnly
          className={message ? "border-destructive" : ""}
        />
        {/* 휴대폰 틀 안: 입력 칸 바로 옆 버튼은 칸과 같은 48(디자인 기준 Field) */}
        <Button
          type="button"
          variant="outline"
          size={inFrame ? "lg" : undefined}
          onClick={handleAddressSearch}
        >
          주소 검색
        </Button>
      </div>
      {message && <p className="text-sm text-destructive mt-1">{message}</p>}
      <AddressSearchSheet open={sheetOpen} onClose={() => setSheetOpen(false)} onSelect={apply} />
    </div>
  );
};
