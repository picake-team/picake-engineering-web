/**
 * 스마트스토어센터에서 내려받은 상품 파일을 한꺼번에 만들 상품으로 읽는다(2027-01-02, 상품이 많은 가게).
 * - 상품 목록 파일: 번호·이름·가격·판매 상태·대표 사진. 일괄 등록·수정 파일: 추가 사진·옵션까지
 * - 열 이름으로 찾는다(순서는 가게마다 다르다). 읽히는 것만 쓰고, 확실하지 않은 옵션은 넣지 않고 화면에 알린다
 */
import {
  CustomOptionType,
  EnableStatus,
  type CakeSizeOptionDto,
  type CustomOptionDto,
} from "@/apps/web-seller/features/product/types/product.dto";
import { CUSTOM_OPTION_LIMITS } from "@/apps/web-seller/features/product/constants/product.constant";
import { newCakeSize } from "@/apps/web-seller/features/product/utils/cake-size.util";
import { sizeFromHint } from "@/apps/web-seller/features/product/utils/naver-product.util";
import {
  isBulkCandidate,
  type BulkImportItem,
} from "@/apps/web-seller/features/product/utils/naver-bulk-import.util";
import { readSizeHint } from "@/apps/web-seller/features/product/utils/size-hint.util";
import {
  TableFileError,
  readTables,
  type TableRows,
} from "@/apps/web-seller/features/product/utils/table-file.util";

/** 상품 하나의 사진 수(상품 등록과 같다) */
const MAX_IMAGES = 8;
/** 열 이름이 있는 줄을 찾는 범위(양식은 위에 안내 줄이 있다) */
const HEADER_ROWS = 10;

/** 열 이름(띄어쓰기·별표를 뺀 것). 앞에 적은 것을 먼저 찾는다 */
const COLUMNS = {
  productNo: [/^상품번호\(스마트스토어\)$/, /^(스마트스토어|채널)?상품번호$/],
  name: [/^상품명$/],
  price: [/^판매가$/],
  discounted: [/^할인가/],
  status: [/^판매상태$/],
  image: [/^대표이미지/],
  moreImages: [/^추가이미지/],
  optionType: [/^옵션형태$/],
  optionNames: [/^옵션명$/],
  optionValues: [/^옵션값$/],
  optionPrices: [/^옵션가$/],
} satisfies Record<string, RegExp[]>;
type Cells = Record<keyof typeof COLUMNS, string>;

const toHeader = (cell: string) => cell.replace(/[\s*]/g, "");

/** 열 이름이 있는 줄 아래를 상품마다 { 이름: 값 }으로. 상품 파일이 아니면 null */
function readRows(table: TableRows): Cells[] | null {
  for (const [order, row] of table.slice(0, HEADER_ROWS).entries()) {
    const headers = row.map(toHeader);
    const find = (patterns: RegExp[]) =>
      patterns.map((p) => headers.findIndex((h) => p.test(h))).find((i) => i >= 0) ?? -1;
    const columns = Object.entries(COLUMNS).map(
      ([key, patterns]) => [key, find(patterns)] as const,
    );
    const at = Object.fromEntries(columns) as Record<keyof Cells, number>;
    if (at.name < 0 || at.price < 0) continue;
    return table
      .slice(order + 1)
      .map(
        (cells) =>
          Object.fromEntries(columns.map(([key, i]) => [key, (cells[i] ?? "").trim()])) as Cells,
      );
  }
  return null;
}

/** "45,000원" → 45000. 숫자가 아니면 null */
function toNumber(text: string): number | null {
  const digits = text.replace(/[,\s원]/g, "");
  return digits && Number.isFinite(Number(digits)) ? Number(digits) : null;
}

/** 판매를 멈춘 상품의 상태(판매중지·판매종료·판매금지·판매대기·승인대기) */
const STOPPED = /중지|종료|금지|대기|삭제/;

/** 스마트스토어 상품 사진이 있는 서버. 서버도 여기 것만 옮긴다(toSmartstoreImageUrl) */
const IMAGE_ORIGIN = "https://shop-phinf.pstatic.net/";
/** 적힌 사진 주소. 파일에는 옛 주소(http://shop1.phinf.naver.net)로 적혀 있어, 같은 사진이 있는 지금 주소로 바꾼다 */
const readImageUrls = (text: string): string[] =>
  (text.match(/https?:\/\/[^\s,;"']+/g) ?? [])
    .map((url) => url.replace(/^https?:\/\/shop\d*\.phinf\.naver\.net\//, IMAGE_ORIGIN))
    .filter((url) => url.startsWith(IMAGE_ORIGIN));

const lines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
const commaList = (text: string) =>
  text
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

/** 사이즈를 고르는 옵션 이름 */
const SIZE_OPTION = /사이즈|크기|호수/;

type ReadOptions = { sizes?: CakeSizeOptionDto[]; options: CustomOptionDto[] };

/** 옵션 한 묶음. 확실하지 않으면 null */
function readOption(name: string, labels: string[], prices: (number | null)[]): ReadOptions | null {
  const extras = prices.length === 0 ? labels.map(() => 0) : prices;
  const fits =
    name.length <= CUSTOM_OPTION_LIMITS.MAX_NAME_LENGTH &&
    labels.length > 0 &&
    labels.length <= CUSTOM_OPTION_LIMITS.MAX_CHOICES &&
    labels.every((label) => label.length <= CUSTOM_OPTION_LIMITS.MAX_CHOICE_LABEL_LENGTH) &&
    new Set(labels).size === labels.length &&
    extras.length === labels.length &&
    extras.every((p) => p !== null && p >= 0 && p <= CUSTOM_OPTION_LIMITS.MAX_CHOICE_PRICE);
  if (!fits) return null;
  const priced = labels.map((label, i) => ({ label, price: extras[i] ?? 0 }));
  if (SIZE_OPTION.test(name)) {
    const sizes = priced.flatMap(({ label, price }) => {
      const hint = readSizeHint(label);
      return hint?.displayName
        ? [{ ...sizeFromHint(hint, newCakeSize(hint.displayName)), price }]
        : [];
    });
    return sizes.length === labels.length ? { sizes, options: [] } : null;
  }
  return {
    options: [
      {
        visible: EnableStatus.ENABLE,
        type: CustomOptionType.SINGLE_SELECT,
        name,
        required: true,
        choices: priced.map((choice) => ({ ...choice, visible: EnableStatus.ENABLE })),
      },
    ],
  };
}

/**
 * 옵션 칸. 묶음이 하나이거나, 서로 따로 고르는 "단독형"만 읽는다.
 * 맛과 사이즈를 엮어 값을 매긴 조합형은 우리 옵션으로 그대로 옮길 수 없어 null(사장님이 따로 넣는다).
 */
function readOptions(row: Cells): ReadOptions | null {
  const names = lines(row.optionNames);
  const values = lines(row.optionValues);
  if (values.length === 0) return { options: [] };
  if (names.length !== values.length) return null;
  if (names.length > 1 && !row.optionType.includes("단독")) return null;
  const prices = names.length === 1 ? commaList(row.optionPrices).map(toNumber) : [];
  const read: ReadOptions = { options: [] };
  for (const [i, name] of names.entries()) {
    const one = readOption(name, commaList(values[i]), prices);
    if (!one || (one.sizes && read.sizes)) return null;
    read.sizes ??= one.sizes;
    read.options.push(...one.options);
  }
  return read.options.length <= CUSTOM_OPTION_LIMITS.MAX_OPTIONS ? read : null;
}

function toItem(row: Cells, order: number): BulkImportItem {
  const listPrice = toNumber(row.price);
  const discounted = toNumber(row.discounted);
  const onSale = listPrice !== null && discounted !== null && discounted > 0;
  const price = onSale && discounted < listPrice ? discounted : listPrice;
  const images = [...new Set([...readImageUrls(row.image), ...readImageUrls(row.moreImages)])];
  const read = readOptions(row);
  return {
    // 번호가 있으면 네이버 매장에서 가져온 것과 같은 상품인지 알 수 있다
    itemKey: /^\d+$/.test(row.productNo) ? `shop-${row.productNo}` : `row-${order}`,
    source: "SMARTSTORE",
    name: row.name,
    summary: null,
    priceText: null,
    price,
    sizeHint: readSizeHint(row.name),
    imageUrl: images[0] ?? null,
    isClosed: STOPPED.test(row.status),
    linkedProduct: null,
    file: {
      originalPrice: listPrice ?? 0,
      imageUrls: images.slice(0, MAX_IMAGES),
      sizes: read?.sizes,
      options: read?.options ?? [],
      optionsSkipped: read === null,
    },
  };
}

export interface SmartstoreFile {
  name: string;
  /** 가져올 수 있는 상품(판매 중이고 사진·가격이 있는 것) */
  items: BulkImportItem[];
  /** 뺀 상품 수 */
  left: number;
}

/** 표들에서 상품을 읽는다. 상품 파일이 아니거나 가져올 것이 없으면 이유를 던진다 */
export function readSmartstoreTables(name: string, tables: TableRows[]): SmartstoreFile {
  const rows = tables.map(readRows).find((found) => found !== null);
  if (!rows) {
    throw new TableFileError(
      "상품명과 판매가가 있는 파일이 아니에요. 스마트스토어센터에서 내려받은 상품 파일을 올려 주세요",
    );
  }
  const all = new Map(
    rows
      .filter((row) => row.name)
      .map((row, i) => toItem(row, i))
      .map((item) => [item.itemKey, item]),
  );
  const items = [...all.values()].filter(isBulkCandidate);
  if (items.length === 0) {
    throw new TableFileError("가져올 상품이 없어요. 판매 중이고 사진 주소가 있는 상품만 가져와요");
  }
  return { name, items, left: all.size - items.length };
}

export const readSmartstoreFile = async (file: File): Promise<SmartstoreFile> =>
  readSmartstoreTables(file.name, readTables(new Uint8Array(await file.arrayBuffer())));
