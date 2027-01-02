import * as z from "zod";
import { PRODUCT_CATEGORY_OPTIONS } from "@/apps/web-user/features/product/constants/product-category.constant";
import { ProductCategoryType } from "@/apps/web-user/features/product/types/product.type";

/** 여러 도구가 같이 쓰는 입력 칸 */

export const cakeId = z
  .string()
  .max(300)
  .describe("cake_id from search_cakes, or a picakes.com/product/… URL");

export const shopId = z
  .string()
  .max(300)
  .describe("shop_id from search_shops, or a picakes.com/store/… URL");

export const region = z
  .string()
  .max(50)
  .describe(
    'Korean place name: city, district, neighborhood or station, e.g. "수원", "서울 마포구", "연남동", "강남역"',
  );

export const categories = z
  .array(z.enum(ProductCategoryType))
  .max(5)
  .describe(
    `Occasion, design or service codes: ${PRODUCT_CATEGORY_OPTIONS.map((o) => `${o.value} ${o.label}`).join(", ")}`,
  );

export const page = z.int().min(1).max(50).default(1);

/** YYYY-MM-DD */
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
