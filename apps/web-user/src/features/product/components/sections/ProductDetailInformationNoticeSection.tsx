"use client";

import { ProductDetailSubTitle } from "../common/ProductDetailSubTitle";
import { Product } from "@/apps/web-user/features/product/types/product.type";
import { RefundPolicyBox } from "@/apps/web-user/features/store/components/RefundPolicyBox";

interface ProductDetailInformationNoticeSectionProps {
  product: Product;
}

/**
 * 상품 상세의 '이용안내' 탭: 사장님이 적은 상품 정보(원산지 등)와 환불 규정을 접지 않고 바로 보인다.
 * 상품 번호와 제품명은 뺐다 — 번호는 우리끼리 쓰는 값이고, 이름은 화면 맨 위 제목과 같다(운영자 2027-01-02)
 */
export function ProductDetailInformationNoticeSection({
  product,
}: ProductDetailInformationNoticeSectionProps) {
  // 판매자가 적은 항목만 보여 준다 (고시는 원산지만 필수, 나머지는 선택)
  const noticeItems = [
    { label: "식품의 유형", value: product.productNoticeFoodType },
    { label: "제조사", value: product.productNoticeProducer },
    { label: "원산지", value: product.productNoticeOrigin },
    { label: "소재지", value: product.productNoticeAddress },
    { label: "제조연월일", value: product.productNoticeManufactureDate },
    { label: "소비기한 또는 품질유지기한", value: product.productNoticeExpirationDate },
    { label: "포장단위별 용량/수량", value: product.productNoticePackageCapacity },
    { label: "포장 단위별 수량", value: product.productNoticePackageQuantity },
    { label: "원재료명 및 함량", value: product.productNoticeIngredients },
    { label: "영양성분", value: product.productNoticeCalories },
    { label: "소비자안전을 위한 주의사항", value: product.productNoticeSafetyNotice },
    { label: "유전자변형식품에 해당하는 경우", value: product.productNoticeGmoNotice },
    { label: "수입식품의 경우", value: product.productNoticeImportNotice },
    { label: "고객센터", value: product.productNoticeCustomerService },
  ].filter((item) => item.value?.trim());

  return (
    <div className="flex flex-col gap-[24px]">
      {noticeItems.length > 0 && (
        <div>
          <ProductDetailSubTitle>상품 정보</ProductDetailSubTitle>
          {/* 아래 환불 규정 표(RefundPolicyBox)와 같은 모양 */}
          <dl className="overflow-hidden rounded-lg border border-gray-100 bg-white">
            {noticeItems.map(({ label, value }) => (
              <div
                key={label}
                className="flex border-b border-gray-100 text-2sm text-gray-900 last:border-b-0"
              >
                <dt className="flex w-[110px] shrink-0 items-center break-keep border-r border-gray-100 px-4 py-3 text-gray-500">
                  {label}
                </dt>
                <dd className="min-w-0 whitespace-pre-line px-4 py-3 [overflow-wrap:anywhere] [word-break:keep-all]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <div>
        <ProductDetailSubTitle>취소 및 환불</ProductDetailSubTitle>
        <RefundPolicyBox policy={product.storeRefundCancellationPolicy} />
      </div>
    </div>
  );
}
