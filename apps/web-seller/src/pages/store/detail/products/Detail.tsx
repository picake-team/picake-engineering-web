import React, { useMemo } from "react";
import { useInMobileFrame } from "@/apps/web-seller/common/components/layouts/mobile-frame.context";
import { EmptyState, LoadErrorState } from "@/apps/web-seller/common/ui/Surface";
import { StatusPill } from "@/apps/web-seller/common/ui/Badge";
import { PageTitle } from "@/apps/web-seller/common/components/layouts/MobileFrame";
import { useFrameConfirm } from "@/apps/web-seller/common/components/layouts/useFrameConfirm";
import { useParams } from "react-router-dom";
import { ProductCreationForm } from "@/apps/web-seller/features/product/components/forms/ProductCreationForm";
import { UpdateProductRequestDto } from "@/apps/web-seller/features/product/types/product.dto";
import type { ProductForm } from "@/apps/web-seller/features/product/types/product.ui";
import { productFormKey } from "@/apps/web-seller/features/product/utils/product-form.util";
import { useProductDetail } from "@/apps/web-seller/features/product/hooks/queries/useProductQuery";
import {
  useUpdateProduct,
  useDeleteProduct,
} from "@/apps/web-seller/features/product/hooks/mutations/useProductMutation";
import { ContentLoading } from "@/apps/web-seller/common/components/loading/ContentLoading";

export const StoreDetailProductDetailPage: React.FC = () => {
  const { storeId, productId } = useParams<{ storeId: string; productId: string }>();

  const { data: product, isLoading, isError, refetch } = useProductDetail(productId || "");
  const inFrame = useInMobileFrame();
  const updateProductMutation = useUpdateProduct();
  const deleteProductMutation = useDeleteProduct();
  const { confirm: confirmDelete, sheet: confirmDeleteSheet } = useFrameConfirm({
    pcMessage: "이 상품을 삭제할까요?",
    title: "이 상품을 삭제할까요?",
    description:
      "지우면 되돌릴 수 없어요. 주문이 있는 상품은 지울 수 없으니 판매중지로 바꾸거나 숨겨 주세요.",
    confirmLabel: "삭제하기",
  });

  // ProductResponseDto를 ProductForm으로 변환. 폼 칸 값이 실제로 바뀔 때만 새로 만든다 —
  // 화면이 다시 그려지거나 네이버 연결·해제처럼 폼에 없는 값만 바뀌어 다시 받을 때 쓰던 내용이 지워지지 않게
  const formKey = useMemo(() => (product ? productFormKey(product) : null), [product]);
  const productForm = useMemo<ProductForm | null>(
    () => (formKey ? (JSON.parse(formKey) as ProductForm) : null),
    [formKey],
  );

  if (!storeId || !productId) {
    return (
      <div>
        <h2 className="text-xl font-semibold">스토어나 상품을 고르지 않았어요.</h2>
      </div>
    );
  }

  if (isLoading) {
    return (
      <ContentLoading
        variant="page"
        message="상품 정보를 불러오는 중…"
        className="border-0 shadow-none"
      />
    );
  }

  if (!product || !productForm) {
    if (inFrame) {
      return isError ? (
        <LoadErrorState big onRetry={() => void refetch()} />
      ) : (
        <EmptyState big icon="search" title="상품을 찾을 수 없어요" />
      );
    }
    return (
      <div>
        <h2 className="text-xl font-semibold">상품을 찾을 수 없어요.</h2>
      </div>
    );
  }

  const handleUpdate = async (data: ProductForm) => {
    const request: UpdateProductRequestDto = {
      name: data.name,
      images: data.images,
      originalPrice: data.originalPrice!,
      salePrice: data.salePrice!,
      salesStatus: data.salesStatus,
      visibilityStatus: data.visibilityStatus,
      cakeSizeOptions: data.cakeSizeOptions,
      customOptions: data.customOptions,
      productType: data.productType,
      orderMethod: data.orderMethod,
      productCategoryTypes: data.productCategoryTypes,
      searchTags: data.searchTags,
      detailDescription: data.detailDescription,
      productNoticeFoodType: data.productNoticeFoodType,
      productNoticeProducer: data.productNoticeProducer,
      productNoticeOrigin: data.productNoticeOrigin,
      productNoticeAddress: data.productNoticeAddress,
      productNoticeManufactureDate: data.productNoticeManufactureDate,
      productNoticeExpirationDate: data.productNoticeExpirationDate,
      productNoticePackageCapacity: data.productNoticePackageCapacity,
      productNoticePackageQuantity: data.productNoticePackageQuantity,
      productNoticeIngredients: data.productNoticeIngredients,
      productNoticeCalories: data.productNoticeCalories,
      productNoticeSafetyNotice: data.productNoticeSafetyNotice,
      productNoticeGmoNotice: data.productNoticeGmoNotice,
      productNoticeImportNotice: data.productNoticeImportNotice,
      productNoticeCustomerService: data.productNoticeCustomerService,
    };

    await updateProductMutation.mutateAsync({
      productId,
      request,
      storeId,
    });
  };

  const handleDelete = async () => {
    if (await confirmDelete()) {
      await deleteProductMutation.mutateAsync({
        productId,
        storeId,
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageTitle className="text-2xl font-bold">상품 수정</PageTitle>
      {/* 운영자가 가게 대신 만든 상품(기획 I-41) */}
      {product.enteredByOperator ? <StatusPill tone="wait">운영자 입력</StatusPill> : null}
      <ProductCreationForm
        onSubmit={handleUpdate}
        initialValue={productForm}
        disabled={false}
        onDelete={handleDelete}
        isDeleting={deleteProductMutation.isPending || updateProductMutation.isPending}
        storeId={storeId}
        productId={productId}
        naverLink={{
          naverBizItemId: product.naverBizItemId,
          naverLinkedAt: product.naverLinkedAt,
        }}
      />
      {confirmDeleteSheet}
    </div>
  );
};
