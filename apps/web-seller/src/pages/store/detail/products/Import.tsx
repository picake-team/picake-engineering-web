/**
 * 네이버에 올린 상품 한꺼번에 만들기(2027-01-02).
 * 고르기 → 모든 상품에 똑같이 넣을 것 → 만드는 중 → 결과. 사진·이름·가격은 네이버에서, 나머지는 한 번만 적는다.
 * 연결한 네이버 매장에서 바로 불러오거나, 스마트스토어센터에서 내려받은 파일을 올린다(매장을 연결하지 않아도 된다).
 * 만든 상품은 숨김이라 결과 화면에서 "손님에게 보이기"를 누르거나 하나씩 확인한 뒤에 보인다. 휴대폰·PC 같은 화면.
 */
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ROUTES } from "@/apps/web-seller/common/constants/route-paths.constant";
import { AppScreen, BackHeader, BottomActionBar } from "@/apps/web-seller/common/ui/Screen";
import { Button, ButtonPair } from "@/apps/web-seller/common/ui/Button";
import { EmptyState, LoadErrorState } from "@/apps/web-seller/common/ui/Surface";
import { Checkbox } from "@/apps/web-seller/common/ui/Toggle";
import { Field, TextInput } from "@/apps/web-seller/common/ui/Field";
import { ListRowLink } from "@/apps/web-seller/common/ui/List";
import { useAlertStore } from "@/apps/web-seller/common/store/alert.store";
import { isActAsMode } from "@/apps/web-seller/common/utils/act-as.util";
import { smallPhotoUrl } from "@/apps/web-seller/common/utils/photo-url.util";
import { formatWon } from "@/apps/web-seller/common/utils/won.util";
import { useStoreDetail } from "@/apps/web-seller/features/store/hooks/queries/useStoreQuery";
import { ProductType } from "@/apps/web-seller/features/product/types/product.dto";
import { useProductList } from "@/apps/web-seller/features/product/hooks/queries/useProductQuery";
import { useLoadNaverProducts } from "@/apps/web-seller/features/product/hooks/mutations/useProductNaverMutation";
import { useNaverBulkImport } from "@/apps/web-seller/features/product/hooks/useNaverBulkImport";
import { ProductGuideRow } from "@/apps/web-seller/features/product/components/ProductGuideRow";
import { SmartstoreFileRow } from "@/apps/web-seller/features/product/components/SmartstoreFileRow";
import { CakeSizeFields } from "@/apps/web-seller/features/product/components/sections/CakeSizeFields";
import {
  ORDER_METHODS,
  PRODUCT_TYPES,
  ProductChoiceCards,
} from "@/apps/web-seller/features/product/components/sections/ProductChoiceCards";
import {
  canBulkImport,
  getBulkCommonProblem,
  initialBulkCommon,
  isBulkCandidate,
  needsLength,
  type BulkCommonValues,
  type BulkImportItem,
} from "@/apps/web-seller/features/product/utils/naver-bulk-import.util";
import type { SmartstoreFile } from "@/apps/web-seller/features/product/utils/smartstore-file.util";

const TITLE = "네이버 상품 한꺼번에 가져오기";

type Step = "pick" | "common" | "run";

function FieldTitle({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <p className="mb-2 text-sub font-bold text-ink-700">
      {children} {required ? <span className="text-brand-ink">*</span> : null}
    </p>
  );
}

/** 카드·두 칸처럼 Field를 못 쓰는 곳의 고칠 곳 문구(Field의 error와 같은 모양) */
function FieldProblem({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-caption font-semibold text-brand-ink">{children}</p>;
}

/** "45,000원". 파일에서 할인가를 읽었으면 정가도 보여 잘못 읽은 것을 알아보게 한다 */
function priceText({ price, file }: BulkImportItem): string {
  const sale = formatWon(price ?? 0);
  return file && file.originalPrice !== price
    ? `${sale} (정가 ${formatWon(file.originalPrice)})`
    : sale;
}

/** 고르기 한 줄 */
function PickRow({
  item,
  checked,
  sameName,
  onChange,
}: {
  item: BulkImportItem;
  checked: boolean;
  /** 같은 이름의 상품이 이미 있음(고를 수는 있다) */
  sameName: boolean;
  onChange: (next: boolean) => void;
}) {
  const note = item.linkedProduct
    ? "이미 가져왔어요"
    : sameName
      ? "같은 이름의 상품이 있어요"
      : item.file?.optionsSkipped
        ? "옵션은 따로 넣어 주세요"
        : null;
  return (
    <Checkbox
      checked={checked}
      disabled={Boolean(item.linkedProduct)}
      onChange={onChange}
      className="border-b border-ink-100 py-2"
    >
      <span className="flex items-center gap-3">
        <span className="size-12 shrink-0 overflow-hidden rounded-control bg-ink-50">
          <img
            src={smallPhotoUrl(item.imageUrl) ?? undefined}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-full object-cover"
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="line-clamp-2 text-sub font-semibold leading-snug text-ink-900">
            {item.name}
          </span>
          <span className="text-caption text-ink-600">
            {[priceText(item), note].filter(Boolean).join(" · ")}
          </span>
        </span>
      </span>
    </Checkbox>
  );
}

export const StoreDetailProductImportPage: React.FC = () => {
  const { storeId = "" } = useParams<{ storeId: string }>();
  const navigate = useNavigate();
  const addAlert = useAlertStore((s) => s.addAlert);
  const { data: store } = useStoreDetail(storeId);
  const products = useProductList({ storeId, limit: 50 });
  const { mutate: load, data: list, isError } = useLoadNaverProducts();
  const [file, setFile] = useState<SmartstoreFile | null>(null);
  const job = useNaverBulkImport(storeId);
  const [step, setStep] = useState<Step>("pick");
  const [picked, setPicked] = useState<string[] | null>(null);
  const [common, setCommon] = useState<BulkCommonValues | null>(null);
  const [tried, setTried] = useState(false);

  const connected = Boolean(store?.naverPlace);
  useEffect(() => {
    if (connected) load(storeId);
  }, [connected, load, storeId]);

  // 만든 상품을 모두 알아야 이미 가져온 것을 알아본다
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = products;
  const moreMine = hasNextPage && !isFetchNextPageError;
  useEffect(() => {
    if (moreMine && !isFetching) void fetchNextPage();
  }, [moreMine, isFetching, fetchNextPage]);
  const mine = useMemo(
    () => products.data?.pages.flatMap((page) => page.data) ?? [],
    [products.data],
  );
  const names = useMemo(() => new Set(mine.map((p) => p.name.trim())), [mine]);
  const candidates = useMemo((): BulkImportItem[] => {
    if (!file) return (list?.items ?? []).filter(isBulkCandidate);
    const made = new Map(mine.map((p) => [p.naverBizItemId, { id: p.id, name: p.name }]));
    return file.items.map((item) => ({ ...item, linkedProduct: made.get(item.itemKey) ?? null }));
  }, [file, list, mine]);
  const open = candidates.filter(canBulkImport);
  const left = file ? file.left : (list?.items.length ?? 0) - candidates.length;
  const ready = Boolean(file ?? list) && !products.isLoading && !moreMine;

  // 상품이 하나도 없으면 모두 골라 둔다. 이미 있으면 사장님이 고른다 — 같은 케이크를 다른 이름으로
  // 올려 둔 경우를 알 수 없어, 모두 골라 두면 같은 상품이 두 번 생긴다
  useEffect(() => {
    if (!ready || picked) return;
    setPicked(mine.length === 0 ? open.map((i) => i.itemKey) : []);
    setCommon((prev) => prev ?? initialBulkCommon(mine[0]));
  }, [ready, picked, open, mine]);

  const chosen = open.filter((i) => picked?.includes(i.itemKey));
  const problem = common ? getBulkCommonProblem(common) : null;
  const patch = (next: Partial<BulkCommonValues>) =>
    setCommon((prev) => (prev ? { ...prev, ...next } : prev));

  const start = () => {
    if (!common) return;
    setTried(true);
    if (problem) return;
    setStep("run");
    void job.run(chosen, common);
  };

  const toList = () => navigate(ROUTES.STORE_DETAIL_PRODUCTS_LIST(storeId), { replace: true });
  const header = (onBack?: () => void) => <BackHeader title={TITLE} onBack={onBack} />;
  const fileRow = (
    <SmartstoreFileRow
      file={file}
      divider={!connected && !file}
      onRead={(next) => {
        setFile(next);
        setPicked(null);
      }}
    />
  );
  const fileCard = <div className="rounded-card border border-ink-100 px-4">{fileRow}</div>;

  if (store && !connected && !file) {
    return (
      <AppScreen header={header()}>
        <div className="rounded-card border border-ink-100 px-4">
          {fileRow}
          <ListRowLink
            tall
            divider={false}
            to={ROUTES.STORE_DETAIL_EDIT(storeId)}
            title="네이버 매장 연결하기"
            description="매장에 보이는 상품을 바로 불러와요"
          />
        </div>
      </AppScreen>
    );
  }
  if (isError && !file) {
    return (
      <AppScreen header={header()}>
        {fileCard}
        <LoadErrorState big onRetry={() => load(storeId)} />
      </AppScreen>
    );
  }
  if (!picked || !common) {
    return (
      <AppScreen header={header()}>
        <p className="py-8 text-center text-sub text-ink-600">상품을 불러오는 중…</p>
      </AppScreen>
    );
  }
  if (candidates.length === 0) {
    return (
      <AppScreen header={header()}>
        {fileCard}
        <EmptyState
          big
          title="네이버 매장에 한꺼번에 가져올 상품이 없어요"
          description="사진과 가격이 있는 상품만 가져와요"
          action={
            <Button
              className="px-8"
              onClick={() =>
                navigate(ROUTES.STORE_DETAIL_PRODUCTS_CREATE(storeId), { replace: true })
              }
            >
              하나씩 등록하기
            </Button>
          }
        />
      </AppScreen>
    );
  }

  // ---------- 만드는 중 ----------
  if (step === "run" && job.progress) {
    const { order, total, name } = job.progress;
    return (
      <AppScreen header={<BackHeader title={TITLE} noBack />}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 pb-16" role="status">
          <p className="text-title font-bold tabular-nums text-ink-900">
            {order} / {total}
          </p>
          <span className="h-1.5 w-full max-w-60 overflow-hidden rounded-full bg-ink-100">
            <span
              className="block h-full rounded-full bg-brand transition-[width]"
              style={{ width: `${Math.round(((order - 1) / total) * 100)}%` }}
            />
          </span>
          <p className="line-clamp-2 max-w-72 text-center text-sub text-ink-600">{name}</p>
          <p className="text-caption text-ink-600">다 만들 때까지 이 화면을 열어 두세요</p>
          <Button variant="quiet" onClick={job.stop}>
            그만두기
          </Button>
        </div>
      </AppScreen>
    );
  }

  // ---------- 결과 ----------
  if (step === "run") {
    const made = job.created.length;
    return (
      <AppScreen
        header={header(toList)}
        footer={
          made > 0 && !isActAsMode() ? (
            <BottomActionBar>
              <ButtonPair>
                <Button variant="secondary" onClick={toList}>
                  하나씩 확인하기
                </Button>
                <Button
                  loading={job.showing}
                  onClick={() =>
                    void job.showAll().then((ok) => {
                      addAlert(
                        ok
                          ? { severity: "success", message: `${made}개를 손님에게 보여요` }
                          : {
                              severity: "error",
                              message: "일부를 보이게 하지 못했어요. 상품 목록에서 확인해 주세요",
                            },
                      );
                      toList();
                    })
                  }
                >
                  손님에게 보이기
                </Button>
              </ButtonPair>
            </BottomActionBar>
          ) : (
            <BottomActionBar>
              <Button block variant="secondary" onClick={toList}>
                상품 목록으로
              </Button>
            </BottomActionBar>
          )
        }
      >
        <EmptyState
          icon={made > 0 ? "check" : "warning"}
          title={made > 0 ? `상품 ${made}개를 만들었어요` : "만들지 못했어요"}
          description={made > 0 ? "아직 손님에게는 안 보여요" : undefined}
          className={job.failed.length === 0 ? "flex-1 justify-center pb-16" : "pt-8"}
        />
        {job.failed.length > 0 ? (
          <section className="flex flex-col">
            <div className="flex min-h-11 items-center justify-between gap-3">
              <h2 className="text-group font-bold text-ink-900">
                못 만든 상품 {job.failed.length}
              </h2>
              <Button
                variant="secondary"
                size="md"
                onClick={() =>
                  void job.run(
                    job.failed.map((f) => f.item),
                    common,
                  )
                }
              >
                다시 시도
              </Button>
            </div>
            <ul>
              {job.failed.map(({ item, error }) => (
                <li key={item.itemKey} className="border-b border-ink-100 py-3">
                  <p className="text-sub font-semibold text-ink-900">{item.name}</p>
                  <p className="mt-1 text-caption text-ink-600">{error}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </AppScreen>
    );
  }

  // ---------- 똑같이 넣을 것 ----------
  if (step === "common") {
    const sized = chosen.filter((i) => i.file?.sizes ?? i.sizeHint?.displayName).length;
    const noLength = tried && needsLength(common.size);
    return (
      <AppScreen
        header={header(() => setStep("pick"))}
        bodyClassName="gap-6 pt-2"
        footer={
          <BottomActionBar reason={tried && problem ? problem : undefined}>
            <Button block onClick={start}>
              상품 {chosen.length}개 만들기
            </Button>
          </BottomActionBar>
        }
      >
        <h2 className="text-group font-bold text-ink-900">모든 상품에 똑같이 넣을 것</h2>
        <div>
          <FieldTitle required>종류</FieldTitle>
          <ProductChoiceCards
            ariaLabel="상품 종류"
            items={PRODUCT_TYPES}
            value={common.productType}
            inFrame
            onPick={(productType) =>
              patch(
                productType === ProductType.BASIC_CAKE
                  ? { productType, orderMethod: "RESERVATION" }
                  : { productType },
              )
            }
          />
          {tried && !common.productType ? <FieldProblem>종류를 골라 주세요</FieldProblem> : null}
        </div>
        {common.productType === ProductType.CUSTOM_CAKE ? (
          <div>
            <FieldTitle>주문 받는 방법</FieldTitle>
            <ProductChoiceCards
              ariaLabel="주문 받는 방법"
              items={ORDER_METHODS}
              value={common.orderMethod}
              inFrame
              onPick={(orderMethod) => patch({ orderMethod })}
            />
          </div>
        ) : null}
        <div>
          <FieldTitle required>사이즈</FieldTitle>
          <CakeSizeFields
            size={common.size}
            onChange={(size) => patch({ size })}
            lengthInvalid={noLength}
          />
          {noLength ? <FieldProblem>지름(cm)을 넣어 주세요</FieldProblem> : null}
          {sized > 0 ? (
            <p className="mt-2 text-caption text-ink-600">
              이름이나 옵션에 사이즈가 적힌 {sized}개는 그 사이즈로 넣어요
            </p>
          ) : null}
        </div>
        <Field
          label={
            <>
              원산지 <span className="text-brand-ink">*</span>
            </>
          }
          error={tried && !common.origin.trim() ? "원산지를 넣어 주세요" : undefined}
        >
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              invalid={invalid}
              value={common.origin}
              onChange={(e) => patch({ origin: e.target.value })}
              placeholder="예: 국내산"
            />
          )}
        </Field>
        {store ? <ProductGuideRow storeId={storeId} guide={store.productGuide} /> : null}
      </AppScreen>
    );
  }

  // ---------- 고르기 ----------
  const allPicked = open.length > 0 && chosen.length === open.length;
  return (
    <AppScreen
      header={header()}
      footer={
        <BottomActionBar>
          <Button block disabled={chosen.length === 0} onClick={() => setStep("common")}>
            {chosen.length > 0 ? `${chosen.length}개 고름 · 다음` : "가져올 상품을 골라 주세요"}
          </Button>
        </BottomActionBar>
      }
    >
      {fileCard}
      <Checkbox
        checked={allPicked}
        disabled={open.length === 0}
        onChange={(on) => setPicked(on ? open.map((i) => i.itemKey) : [])}
        className="border-b border-ink-100"
      >
        <span className="font-semibold">모두 고르기</span>
      </Checkbox>
      <div className="-mt-3 flex flex-col">
        {candidates.map((item) => (
          <PickRow
            key={item.itemKey}
            item={item}
            checked={picked.includes(item.itemKey) || Boolean(item.linkedProduct)}
            sameName={names.has(item.name.trim())}
            onChange={(on) =>
              setPicked((prev) =>
                on
                  ? [...(prev ?? []), item.itemKey]
                  : (prev ?? []).filter((key) => key !== item.itemKey),
              )
            }
          />
        ))}
      </div>
      {left > 0 ? (
        <p className="text-caption text-ink-600">
          {file
            ? `팔고 있지 않거나 사진·가격이 없는 ${left}개는 뺐어요.`
            : `사진이나 가격이 없는 ${left}개는 뺐어요. 상품 등록에서 하나씩 가져올 수 있어요.`}
        </p>
      ) : null}
    </AppScreen>
  );
};
