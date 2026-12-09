import type { Metadata } from "next";
import { AFFILIATE_NOTICE } from "@/lib/affiliate";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { BasisBadge, BrandLabel, ExportBadge, OtherUnitBadge, ReviewBadge } from "@/components/badges";
import { DrawerButton } from "@/components/DrawerButton";
import { DvProgress } from "@/components/DvProgress";
import { FormIcon } from "@/components/FormIcon";
import { api } from "@/lib/api";
import { amountTextSize, breakNumbered, companyName, displayAmount, formatAmount, formatDate } from "@/lib/format";
import type { DetailIngredient, DetailRecall, ProductDetailResponse, PurchaseLink } from "@/types/api";

// 탭 제목과 본문이 같은 요청 안에서 한 번만 부르게 묶는다(api()가 timeout signal을 넘겨 fetch 자동 중복 제거를 믿지 않음).
// 숫자가 아니거나 백엔드 Long(19자리)을 넘는 id는 백엔드가 400을 주지만 사용자에게는 없는 제품과 같아 부르지 않는다
const getProduct = cache(async (id: string) =>
  /^\d{1,18}$/.test(id) ? api<ProductDetailResponse>(`/api/products/${id}`) : null,
);

export async function generateMetadata(props: PageProps<"/products/[id]">): Promise<Metadata> {
  const res = await getProduct((await props.params).id);
  // 에러면 기본 제목(layout default)을 그대로 둔다. 화면은 본문이 처리한다
  if (!res || !("data" in res)) return {};
  const { id, name, manufacturer, ingredients } = res.data;
  // 검색 결과 문구: "제조사 · 성분 3개 함량을 …". 같은 성분 행이 여러 개일 수 있어 이름은 한 번씩만
  const top = [...new Set(ingredients.map((i) => i.name))].slice(0, 3).join(", ");
  const description = [manufacturer && companyName(manufacturer), top && `${top} 함량을 식약처 공공데이터로 확인해요`].filter(Boolean).join(" · ");
  // ?ref= 같은 쿼리나 /products/014처럼 같은 제품을 가리키는 다른 주소가 따로 색인되지 않게 한다
  return { title: name, ...(description && { description }), alternates: { canonical: `/products/${id}` } };
}

// DESIGN.md 8.4. params는 요청 때만 알 수 있어 Suspense 안에서 읽는다(cacheComponents). 바깥 틀은 미리 만들어진다
export default function ProductPage(props: PageProps<"/products/[id]">) {
  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-8">
      <Suspense fallback={<p className="text-ink-muted">불러오는 중…</p>}>
        <ProductContent params={props.params} />
      </Suspense>
    </main>
  );
}

async function ProductContent({ params }: { params: PageProps<"/products/[id]">["params"] }) {
  const res = await getProduct((await params).id);
  if (!res) notFound();
  if ("error" in res) {
    if (res.error.code === "PRODUCT_NOT_FOUND") notFound();
    // 그 밖의 4xx는 백엔드 문구를 그대로(ErrorCode.message는 사용자에게 보여도 되는 문장만 쓴다). 5xx는 api()가 던져 error.tsx로
    return (
      <p role="alert" className="mt-10 text-center text-ink-muted">
        {res.error.details?.[0]?.reason ?? res.error.message}
      </p>
    );
  }
  const p = res.data;
  const needsReview = p.parseStatus === "NEEDS_REVIEW";

  return (
    <>
      {/* 다른 화면처럼 지금 화면 이름(제품명)을 둔다. 긴 이름은 한 줄에서 자른다 */}
      <nav aria-label="현재 위치" className="flex min-w-0 text-sm text-ink-muted">
        <Link href="/" className="shrink-0 hover:text-ink">
          홈
        </Link>
        <span aria-hidden="true" className="shrink-0 px-1">
          ›
        </span>
        <span aria-current="page" className="truncate">
          {p.name}
        </span>
      </nav>

      {/* 좁은 화면(한 열)에서는 성분표를 제품명 바로 아래로 올린다(2026-12-08). 두 열 묶음을 contents로 풀고 order로 줄 세운다:
          제품 머리(0) → 성분표(1) → 제품 정보·버튼(2) → 기능성·주의사항·회수(3). 넓은 화면은 왼쪽 요약 / 오른쪽 성분표 그대로 */}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[360px_1fr] lg:gap-8">
        {/* 왼쪽: 제품 요약 */}
        <section className="max-lg:contents lg:sticky lg:top-8">
          <div>
            {/* 사진이 없으면 제형 아이콘뿐이라 좁은 화면에서는 상자를 빼고 제품명 옆에 작은 아이콘만 둔다(2026-12-09 사용자).
                사진은 어디서나 4:3 그대로 */}
            <div
              className={`relative flex items-center justify-center rounded-hero bg-brand-50 ${
                p.imageUrl ? "aspect-[4/3]" : "aspect-[4/3] max-lg:hidden"
              }`}
            >
              {p.imageUrl ? (
                <FormIcon form={p.form} imageUrl={p.imageUrl} size={240} />
              ) : (
                <>
                  <FormIcon form={p.form} size={160} />
                  <span className="absolute bottom-3 left-3 rounded-full bg-white px-2.5 py-1 text-xs text-ink-muted">이미지 준비 중</span>
                </>
              )}
            </div>
            <div className={`flex items-center gap-3 ${p.imageUrl ? "mt-5" : "lg:mt-5"}`}>
              {!p.imageUrl && (
                <span className="shrink-0 lg:hidden">
                  <FormIcon form={p.form} size={56} />
                </span>
              )}
              {/* 브랜드는 제품명 바로 위, 제조사는 아래(DESIGN.md 9). 제조사는 위탁생산 회사라 브랜드처럼 보이지 않게 떼어 둔다 */}
              <div className="min-w-0">
                <BrandLabel brand={p.brand} name={p.name} />
                <h1 className="text-2xl font-extrabold tracking-tight break-keep text-ink">{p.name}</h1>
                {p.manufacturer && <p className="mt-1 text-sm text-ink-muted">제조사 {companyName(p.manufacturer)}</p>}
              </div>
            </div>
            {(p.recalls.length > 0 || needsReview || p.exportOnly) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {p.recalls.length > 0 && (
                  <a
                    href="#recalls"
                    className="inline-flex items-center gap-1 rounded-full bg-recall-bg px-2.5 py-1 text-xs font-bold text-recall-fg"
                  >
                    회수 이력 있음
                  </a>
                )}
                {needsReview && <ReviewBadge />}
                {p.exportOnly && <ExportBadge />}
              </div>
            )}
          </div>
          <div className="max-lg:order-2 lg:mt-5">
            <dl className="grid grid-cols-2 gap-2">
              <InfoTile label="제형" value={p.form} />
              <InfoTile label="신고일" value={p.reportedOn && formatDate(p.reportedOn)} />
              <InfoTile label="섭취 방법" value={p.intakeMethod} wide />
              <InfoTile label="신고번호" value={p.reportNo} wide />
            </dl>
            {/* 상세에는 담은 목록이 없어 이 제품을 담은 채로 비교 화면을 연다(DESIGN.md 8.4).
              #compare는 쓰지 않는다. /explore가 스트리밍이라 이동 때 비교 칸이 아직 없어 해시 스크롤이 안 된다 */}
            <div className="mt-5 flex gap-2">
              <Link
                href={`/explore?ids=${p.id}`}
                className="flex h-12 flex-1 items-center justify-center rounded-full bg-brand-700 font-bold text-white hover:bg-brand-800 hover:text-white"
              >
                다른 제품과 비교하기
              </Link>
              <DrawerButton productId={p.id} />
            </div>
            {p.purchaseLink && <PurchaseButton link={p.purchaseLink} />}
          </div>
        </section>

        {/* 오른쪽: 성분표 → 기능성 → 주의사항 → 회수 이력 */}
        <div className="max-lg:contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          <div className="max-lg:order-1">
            <IngredientTable ingredients={p.ingredients} basisCheck={p.basisCheck} needsReview={needsReview} />
          </div>
          <div className="flex flex-col gap-6 empty:hidden max-lg:order-3">
            {p.functionality && (
              <section className="rounded-panel bg-surface p-6">
                <h2 className="text-lg font-extrabold text-ink">식약처 인정 기능성</h2>
                <p className="mt-1 text-sm text-ink-muted">제품에 표시된 기능성 문구를 그대로 옮겼어요.</p>
                {/* 문구로 나눈 기능성. 같은 기능성이 적힌 제품 목록으로 간다 */}
                {p.categories.length > 0 && (
                  <ul aria-label="같은 기능성 제품 보기" className="mt-3 flex flex-wrap gap-1.5">
                    {p.categories.map((c) => (
                      <li key={c.code}>
                        <Link
                          href={`/explore?category=${c.code}`}
                          className="inline-flex h-8 items-center rounded-full border border-line bg-white px-3 text-sm text-ink-soft hover:border-brand-500 hover:text-brand-700"
                        >
                          {c.label} 제품 보기
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {/* 원문의 줄바꿈·번호를 그대로 둔다(성분별 구조가 제품마다 달라 나누지 않음).
                    글자는 바꾸지 않고, 한 줄에 붙은 ①② 앞에서만 줄을 바꾼다(lib/format.ts) */}
                <p className="mt-4 whitespace-pre-line rounded-card bg-white p-4 text-[15px] leading-relaxed text-ink-soft">
                  {breakNumbered(p.functionality)}
                </p>
              </section>
            )}
            {p.precautions && (
              <section className="rounded-panel bg-warn-surface p-6">
                <h2 className="text-lg font-extrabold text-warn-fg">섭취 시 주의사항</h2>
                <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">{p.precautions}</p>
              </section>
            )}
            {p.recalls.length > 0 && <Recalls recalls={p.recalls} />}
          </div>
        </div>
      </div>
    </>
  );
}

// 네이버 쇼핑 커넥트가 정한 대가성 문구 그대로. 버튼 바로 아래에 둔다(DESIGN.md 7.5)

function PurchaseButton({ link }: { link: PurchaseLink }) {
  return (
    <div className="mt-3">
      {/* 제휴 링크는 rel="sponsored"(검색 엔진 안내). 새 탭이라 noopener.
          noreferrer는 두지 않는다. 제휴 프로그램이 어느 채널(kuromi.click)에서 온 방문인지 Referer로 볼 수 있어서다 */}
      <a
        href={link.url}
        target="_blank"
        rel="sponsored noopener"
        className="flex h-12 items-center justify-center rounded-full border border-brand-700 font-bold text-brand-700 hover:bg-brand-50"
      >
        {link.type === "SEARCH" ? "네이버 쇼핑에서 찾아보기" : "네이버 쇼핑에서 보기"}
        <span aria-hidden="true">&nbsp;↗</span>
        <span className="sr-only">(새 탭)</span>
      </a>
      <p className="mt-2 text-xs break-keep text-ink-muted">{AFFILIATE_NOTICE}</p>
    </div>
  );
}

function InfoTile({ label, value, wide }: { label: string; value: string | null; wide?: boolean }) {
  if (!value) return null;
  return (
    <div className={`rounded-tile bg-surface px-4 py-3 ${wide ? "col-span-2" : ""}`}>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-1 font-bold break-keep text-ink">{value}</dd>
    </div>
  );
}

function IngredientTable({
  ingredients,
  basisCheck,
  needsReview,
}: {
  ingredients: DetailIngredient[];
  basisCheck: ProductDetailResponse["basisCheck"];
  needsReview: boolean;
}) {
  return (
    <section className="rounded-panel border border-line bg-white p-6 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-ink">성분표</h2>
        <BasisBadge basisCheck={basisCheck} />
      </div>
      {needsReview && (
        <p className="mt-3 rounded-tile bg-warn-surface px-4 py-3 text-sm text-warn-fg">
          함량 값이 이상해 검수를 기다리고 있어요. 원문과 다를 수 있어요.
        </p>
      )}
      {ingredients.length === 0 ? (
        <p className="mt-6 text-ink-muted">성분 함량 정보가 없어요.</p>
      ) : (
        <>
          {/* 좁은 화면에서는 막대가 성분·함량 아래로 내려간다(가로 스크롤 없이) */}
          <div aria-hidden="true" className="mt-4 hidden grid-cols-[minmax(0,1fr)_auto_45%] gap-x-6 border-b border-line pb-2 text-xs text-ink-muted sm:grid">
            <span>성분</span>
            <span className="text-right">1일 함량</span>
            <span>1일 기준치 대비</span>
          </div>
          <ul className="mt-2 sm:mt-0">
            {/* 성분표 순서 그대로. 같은 성분 행이 여러 개여도 합치지 않는다(멀티팩 등) */}
            {ingredients.map((g, i) => (
              <IngredientRow key={i} g={g} />
            ))}
          </ul>
        </>
      )}
      <p className="mt-4 text-xs break-keep text-ink-muted">
        100%를 넘는 성분은 막대를 가득 채우고 ‘기준치 초과’를 붙여요.
        {ingredients.some((g) => g.dailyAmount === null) && " 1일 함량을 계산하지 못한 성분은 성분표 원문 값(기준량당)을 그대로 보여줘요."}
      </p>
    </section>
  );
}

function IngredientRow({ g }: { g: DetailIngredient }) {
  const daily = g.dailyAmount === null ? null : displayAmount(g.dailyAmount, g.dailyUnit, g.displayUnit);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 border-b border-line-soft py-3.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto_45%]">
      <p className="font-bold break-keep text-ink">
        {g.name}
        {/* 오류 의심 값(상한 2배 초과)은 판정하지 않고 경고만(DESIGN.md 7.3.1) */}
        {g.exceedsUpperLimit && (
          <span className="ml-2 align-middle">
            <ReviewBadge />
          </span>
        )}
      </p>
      <p className="text-right whitespace-nowrap">
        {daily === null ? (
          // 1일 함량을 계산하지 못한 행은 성분표 원문 값만(DESIGN.md 7.3.1)
          <span className="text-sm text-ink-soft">
            {formatAmount(g.amount)}
            {g.unit} / {formatAmount(g.basisAmount)}
            {g.basisUnit}
          </span>
        ) : (
          <b className={`${amountTextSize(daily.value)} font-extrabold tabular-nums text-ink`}>
            {daily.value}
            <small className="ml-0.5 text-xs font-medium text-ink-muted">{daily.unit}</small>
          </b>
        )}
      </p>
      <div className="col-span-2 empty:hidden sm:col-span-1">
        <ReferenceCell g={g} />
      </div>
    </li>
  );
}

// 기준치 대비 칸(DESIGN.md 7.2, 7.3.1). 판정은 백엔드 값만 쓴다
function ReferenceCell({ g }: { g: DetailIngredient }) {
  // 오류 의심 값은 판정하지 않는다. 막대·%(예: 25,000%)를 그리면 초과 섭취를 단정하는 모양이 돼 "검수 대기"만 남긴다
  if (g.exceedsUpperLimit) return null;
  // 1일 함량을 모르는 행은 원문 값만(함량 칸에 있음)
  if (g.dailyAmount === null) return null;
  // 기준값은 있는데 %가 없으면 단위가 달라 비교하지 못한 것(엽산 DFE·mg 등)
  if (g.referencePercent === null && g.referenceAmount !== null) return <OtherUnitBadge />;
  return <DvProgress percent={g.referencePercent} hasReference={g.referenceAmount !== null} />;
}

// DESIGN.md 7.4: 회수일·공지 링크는 API에 없어 자리를 두지 않는다
function Recalls({ recalls }: { recalls: DetailRecall[] }) {
  return (
    <section id="recalls" className="rounded-panel border border-recall-border bg-recall-bg p-6">
      <h2 className="text-lg font-extrabold text-recall-fg">회수 이력 {recalls.length}건</h2>
      <ul className="mt-4 flex flex-col gap-3">
        {recalls.map((r, i) => (
          <li key={i} className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-tile bg-white px-4 py-3">
              <p className="text-xs text-ink-muted">사유</p>
              <p className="mt-1 font-bold text-ink">{r.reason ?? "사유 정보 없음"}</p>
            </div>
            <div className="rounded-tile bg-white px-4 py-3">
              <p className="text-xs text-ink-muted">대상 소비기한</p>
              <p className="mt-1 font-bold text-ink">{r.expiryText ?? "정보 없음"}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-recall-fg">위 소비기한이 적힌 제품만 해당돼요.</p>
    </section>
  );
}
