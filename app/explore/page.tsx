import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { AmountCell, barMaxOf } from "@/components/AmountCell";
import { BasisBadge, BrandLabel, ExportBadge, OtherUnitBadge, ReviewBadge } from "@/components/badges";
import { FormIcon } from "@/components/FormIcon";
import { InlineLoadError } from "@/components/LoadError";
import { Pagination } from "@/components/Pagination";
import { ComparePanel } from "./ComparePanel";
import { getBrands, getCategories, getExplore, getIngredients, getSearch } from "@/lib/queries";
import { materialsOf } from "@/lib/concerns";
import { displayUnitOf, isEok, isMicro, productMeta, shiftExp } from "@/lib/format";
import type { BrandItem, CategoryItem, ErrorBody, IngredientItem, ProductExploreResponse } from "@/types/api";

export const metadata: Metadata = {
  title: "성분 비교",
  description: "성분을 골라 영양제의 1일 함량을 나란히 비교해요",
};

// 아래 비교 칸이 보이게 짧게 둔다(DESIGN.md 8.2)
const PAGE_SIZE = 10;
// 백엔드 page 상한(ProductController MAX_PAGE)
const MAX_PAGE = 500;
// 고른 성분·제외 성분 각각의 상한(ProductExploreService MAX_IDS)
const MAX_IDS = 5;
// 비교 칸에 담을 수 있는 제품 수(ProductCompareService MAX_PRODUCTS)
const MAX_COMPARE = 3;
// 표 위 제품 검색 결과 수
const SEARCH_SIZE = 5;
// 제형 필터 후보. 제품 수가 많은 순이고 "기타"는 뺐다
const FORMS = ["정", "캡슐", "분말", "액상", "젤리", "환", "과립", "겔", "바", "시럽"];
// 처음 화면의 빠른 선택. id는 환경마다 다를 수 있어 이름으로 찾는다
const POPULAR = ["비타민 C", "비타민 D", "아연", "마그네슘", "칼슘", "철", "루테인", "엽산"];

type Params = {
  ingredients: number[];
  // 기능성 카테고리 code(하나만). 비었으면 "". 성분 없이 이것만 있으면 "기능성으로 찾기"(함량 조건 없음, 최신 신고순)
  category: string;
  exclude: number[];
  forms: string[];
  // 숫자 문자열 그대로 넘긴다(소수 변환으로 값이 바뀌지 않게). 비었으면 ""
  min: string;
  max: string;
  meetsReference: boolean;
  // 고른 브랜드(OR). 백엔드는 20개까지 받지만 칩이 넘치지 않게 성분과 같이 5개까지
  brands: number[];
  // 수출용 빼기(API market=domestic). 기본(all)은 수출용을 뒤로 보낸다
  domestic: boolean;
  // API 값 그대로: ""(첫 성분 함량순), "amount:{id}"(다른 고른 성분 함량순), "latest"
  sort: string;
  page: number;
  // 비교 칸에 담은 제품 id(담은 순서). URL은 ids=12,34
  ids: number[];
  // 표 위 제품 검색어(목록 밖 제품을 담을 때). 비었으면 ""
  q: string;
  // 4개째를 담으려 했으면 true. 앞 3개만 쓰고 안내 문구를 보여준다(다음 링크부터는 3개만 넘어가 사라짐)
  overflow: boolean;
};

// 성분을 고르지 않은 처음 화면의 조건
const EMPTY: Params = {
  ingredients: [],
  category: "",
  exclude: [],
  forms: [],
  min: "",
  max: "",
  meetsReference: false,
  brands: [],
  domestic: false,
  sort: "",
  page: 0,
  ids: [],
  q: "",
  overflow: false,
};

// DESIGN.md 8.2. searchParams는 요청 때만 알 수 있어 Suspense 안에서 읽는다(cacheComponents)
export default function ExplorePage(props: PageProps<"/explore">) {
  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-8">
      <Suspense fallback={<Loading />}>
        <ExploreContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

// 표 위 제품 검색. 담기·빼기 때 다시 부르지 않게 캐시된 검색을 쓴다
function searchProducts(q: string) {
  return getSearch(String(new URLSearchParams({ q, size: String(SEARCH_SIZE) })));
}

function exploreQuery(p: Params, byId: Map<number, IngredientItem>) {
  const q = toQuery(p);
  q.set("size", String(PAGE_SIZE));
  // 함량 범위는 화면 단위(μg, 억 CFU)로 받아 주소에도 그대로 두고, API에는 저장 단위(mg, CFU)로 넘긴다
  const baseId = baseOf(p);
  const base = baseId === undefined ? undefined : byId.get(baseId);
  const by = !base ? 0 : isMicro(rangeUnitOf(base), base.displayUnit) ? -3 : isEok(rangeUnitOf(base)) ? 8 : 0;
  if (by !== 0) {
    for (const key of ["min", "max"]) {
      const v = q.get(key);
      if (v) q.set(key, shiftExp(v, by));
    }
  }
  return String(q);
}

// 함량 범위(min·max)가 걸리는 단위(저장 단위). defaultUnit이 없는 성분은 단위가 섞이지 않아 기준값 단위와 같다(백엔드 데이터로 확인, 2026-11-11).
// 기준값도 없는 성분(mg·CFU 등)은 null이고 화면은 결과의 단위를 쓴다
function rangeUnitOf(i: IngredientItem) {
  return i.defaultUnit ?? i.referenceUnit;
}

async function ExploreContent({ searchParams }: { searchParams: PageProps<"/explore">["searchParams"] }) {
  // searchParams를 먼저 기다린다. 사전 조회가 빌드 때(prerender) 백엔드를 부르지 않게
  const sp = await searchParams;
  const [dict, brands, categories] = await Promise.all([getIngredients(), orNull(getBrands), orNull(getCategories)]);
  const byId = new Map(dict.map((i) => [i.id, i]));
  const brandById = new Map((brands ?? []).map((b) => [b.id, b]));
  // 주소의 code 확인은 전체 목록으로, 고르는 칩·select는 제품이 있는 카테고리만(0개는 눌러도 빈 목록)
  const categoryByCode = new Map((categories ?? []).map((c) => [c.code, c]));
  const choosable = categories?.filter((c) => c.productCount > 0) ?? null;
  const params = parseParams(sp, byId, brandById, categoryByCode);
  const categoryLabel = categoryByCode.get(params.category)?.label;
  // 목록 조건만의 key. 담은 제품(ids)·검색어만 바뀌면 목록·필터에 "불러오는 중"을 다시 띄우지 않는다(API는 getExplore 캐시)
  const listKey = String(toQuery(params));
  // 최신 신고순은 판매 추정을 보지 않는다(Guide와 같은 기준)
  const order = params.sort === "latest" ? "최신 신고순으로" : "최근 생산 실적이 있는 제품부터, 1일 함량 순서로";

  return (
    <>
      <nav aria-label="현재 위치" className="text-sm text-ink-muted">
        <Link href="/" className="hover:text-ink">
          홈
        </Link>
        <span aria-hidden="true"> › </span>
        <span aria-current="page">성분 비교</span>
      </nav>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">성분 비교</h1>
      <p className="mt-1 text-ink-muted">
        {!categoryLabel
          ? `고른 성분이 모두 든 제품을 ${order} 보여줘요.`
          : params.ingredients.length === 0
            ? `'${categoryLabel}' 기능성이 표시된 제품을 최신 신고순으로 보여줘요. 성분을 더하면 함량순으로 견줘요.`
            : `'${categoryLabel}' 기능성이 표시된 제품 중 고른 성분이 모두 든 제품을 ${order} 보여줘요.`}
      </p>

      {params.ingredients.length === 0 && !params.category ? (
        <>
          <Start dict={dict} params={params} />
          <div className="mt-8">
            <ProductSearch params={params} />
          </div>
        </>
      ) : (
        <>
          {/* 필터는 결과를 기다리지 않고 바로 보인다. 입력칸이 기본값을 쓰므로 조건이 바뀌면 key로 새로 그린다 */}
          <Filters
            key={listKey}
            params={params}
            dict={dict}
            byId={byId}
            brands={brands}
            brandById={brandById}
            categories={choosable}
            categoryLabel={categoryLabel}
          />
          {params.ingredients.length === 0 && params.category && categoryLabel && (
            <Suspense fallback={null}>
              <ConcernMaterials params={params} dict={dict} category={params.category} label={categoryLabel} />
            </Suspense>
          )}
          <div className="mt-8 flex flex-wrap items-start gap-8">
            <section className="min-w-0 flex-[999_1_560px]">
              <ProductSearch params={params} />
              {/* 5xx는 목록 자리에만 오류를 띄운다. 필터·비교 칸은 남는다. key에 담은 제품·검색어는 넣지 않아(넣으면 담을 때마다 목록을 다시 불러온다)
                  목록이 실패한 채 비교만 바꾸면 오류가 남는다. 그때는 "다시 시도"로 푼다.
                  key가 바뀌면 새 경계라 조건·정렬·페이지가 바뀔 때 이전 결과 대신 "불러오는 중"을 보여준다 */}
              <InlineLoadError key={listKey} title="제품 목록을 불러오지 못했어요.">
                <Suspense fallback={<Loading />}>
                  <Results params={params} byId={byId} />
                </Suspense>
              </InlineLoadError>
            </section>
            <Guide params={params} />
          </div>
        </>
      )}

      <ComparePanel ids={params.ids} href={(ids) => compareHref(params, ids)} />
      {params.overflow && <OverflowNotice params={params} />}
    </>
  );
}

// 4개째를 담으려 할 때. 목록 중간에서 눌러도 보이게 화면 아래에 띄운다(스크롤을 지키는 링크라서).
// 클라이언트 코드 없이 닫기는 안내 없는 주소로 이동한다
function OverflowNotice({ params }: { params: Params }) {
  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-4 z-20 mx-auto flex max-w-xl flex-wrap items-center gap-x-4 gap-y-2 rounded-card bg-ink px-5 py-3.5 text-sm text-white shadow-card"
    >
      <p className="flex-1 basis-60">3개까지만 비교할 수 있어요. 하나를 빼고 추가해 주세요.</p>
      <a href="#compare" className="font-bold text-white underline">
        비교 칸 보기
      </a>
      <Link href={exploreHref(params)} scroll={false} className="text-white/80 hover:text-white">
        닫기
      </Link>
    </div>
  );
}

// 성분·기능성을 아직 고르지 않은 처음 화면
function Start({ dict, params }: { dict: IngredientItem[]; params: Params }) {
  const popular = POPULAR.flatMap((name) => dict.filter((i) => i.name === name));
  return (
    <section className="mt-8 rounded-hero bg-brand-50 px-6 py-12 text-center">
      <p className="text-lg font-bold text-ink">어떤 성분이 든 제품을 볼까요?</p>
      <ul className="mt-5 flex flex-wrap justify-center gap-2">
        {popular.map((i) => (
          <li key={i.id}>
            <Link
              href={exploreHref({ ...params, ingredients: [i.id] })}
              className="inline-flex h-9 items-center rounded-full border border-brand-200 bg-white px-4 text-sm font-bold text-ink-soft hover:border-brand-500 hover:text-brand-700"
            >
              {i.name}
            </Link>
          </li>
        ))}
      </ul>
      <form action="/explore" className="mt-6 inline-flex flex-wrap justify-center gap-2">
        <IngredientSelect name="ingredient" label="다른 성분 고르기" options={dict} required />
        <IdsInput ids={params.ids} />
        <QInput q={params.q} />
        <SubmitButton>보기</SubmitButton>
      </form>
      {/* 성분을 몰라도 고민에서 시작하는 입구. 기능성 칩 24개를 나열하던 자리를 단계별 찾기 한 줄로 바꿨다(2026-11-30) */}
      <Link
        href="/concern"
        className="mx-auto mt-10 flex max-w-[660px] flex-wrap items-center justify-between gap-3 rounded-card border border-brand-200 bg-white px-6 py-5 text-left hover:border-brand-500"
      >
        <span>
          <span className="block font-bold text-ink">성분을 모르겠다면 고민부터 골라 보세요</span>
          <span className="mt-0.5 block text-sm text-ink-muted">고민 → 원료 → 형태 세 단계로 좁혀 보여 드려요</span>
        </span>
        <span className="font-extrabold text-brand-700">건강고민으로 찾기 →</span>
      </Link>
    </section>
  );
}

// 조건은 모두 URL에 둔다. GET 폼이라 제출하면 /explore?ingredient=..&form=.. 로 이동만 한다(클라이언트 코드 없음).
// 고른 성분·제외 성분은 hidden으로 다시 보내고, 고른 select 값이 뒤에 붙어 추가된다(빈 값은 parseParams가 버린다)
function Filters({
  params,
  dict,
  byId,
  brands,
  brandById,
  categories,
  categoryLabel,
}: {
  params: Params;
  dict: IngredientItem[];
  byId: Map<number, IngredientItem>;
  // null이면 브랜드 목록을 못 불러와 브랜드 필터를 숨긴다
  brands: BrandItem[] | null;
  brandById: Map<number, BrandItem>;
  // null이면 카테고리 목록을 못 불러와 기능성 필터를 숨긴다(parseParams가 category도 버림)
  categories: CategoryItem[] | null;
  // 고른 기능성 이름. 고르지 않았으면 undefined
  categoryLabel: string | undefined;
}) {
  // 기준 성분. 기능성만 골랐으면 없고, 함량 범위·기준 충족을 두지 않는다(백엔드가 거절)
  const baseId = baseOf(params);
  const base = baseId === undefined ? undefined : byId.get(baseId);
  // 함량 범위 단위(화면 단위). 비타민 D는 μg, 유산균은 억 CFU로 입력받고 API에만 저장 단위로 넘긴다(exploreQuery)
  const rangeUnit = base && displayUnitOf(rangeUnitOf(base), base.displayUnit);
  const unit = isEok(rangeUnit) ? `억 ${rangeUnit}` : rangeUnit;
  const used = new Set([...params.ingredients, ...params.exclude]);
  const rest = dict.filter((i) => !used.has(i.id));
  const noReference = params.ingredients.map((id) => byId.get(id)!).filter((i) => i.referenceAmount === null);
  // 접힌 필터에 걸린 조건 수(제외 성분·제형·브랜드·수출용·함량 범위·기준 충족)
  const active = [
    params.exclude.length > 0,
    params.forms.length > 0,
    params.brands.length > 0,
    params.domestic,
    params.min || params.max,
    params.meetsReference,
  ].filter(Boolean).length;

  return (
    <form action="/explore" className="mt-6 flex flex-col gap-4 rounded-panel border border-line bg-white p-5 shadow-card">
      <FilterRow label="고른 성분">
        {params.ingredients.map((id) => (
          <Chip
            key={id}
            label={byId.get(id)!.name}
            action="빼기"
            href={nextHref(params, { ingredients: params.ingredients.filter((x) => x !== id) })}
          />
        ))}
        {params.ingredients.map((id) => (
          <input key={id} type="hidden" name="ingredient" value={id} />
        ))}
        {params.ingredients.length < MAX_IDS && <IngredientSelect name="ingredient" label="+ 성분 추가" options={rest} />}
        {params.ingredients.length === 0 && <span className="text-xs text-ink-muted">성분을 더하면 그 성분 함량순으로 견줘요</span>}
      </FilterRow>

      {/* 기능성은 하나만 고른다(백엔드 category=). 성분과 함께 고르면 그 기능성 제품 안에서 함량순으로 견준다 */}
      {categories && (
        <FilterRow label="기능성">
          {categoryLabel ? (
            <>
              <Chip
                label={categoryLabel}
                action="빼기"
                href={nextHref(params, { category: "" })}
              />
              <input type="hidden" name="category" value={params.category} />
            </>
          ) : (
            <select name="category" aria-label="+ 기능성" defaultValue="" className="h-9 w-44 max-w-full rounded-full border border-line bg-white px-3 text-sm text-ink-soft">
              <option value="">+ 기능성</option>
              {categories.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </FilterRow>
      )}

      {/* 성분 칩만 두고 나머지 조건은 접어 둔다(DESIGN.md 8.2). 걸린 조건 수를 머리에 적어 접혀 있어도 알 수 있게 한다 */}
      {/* 조건이 걸려 있으면 펼친다. 적용한 조건이 바로 보이고, 잘못된 입력이 접힌 채 제출을 막지 않게 */}
      <details className="fold group" open={active > 0}>
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className="transition-transform group-open:rotate-90">
            ›
          </span>
          필터 더 보기
          {active > 0 && <span className="text-brand-700">({active}개 적용 중)</span>}
        </summary>
        <div className="mt-4 flex flex-col gap-4">
          <FilterRow label="제외 성분">
            {params.exclude.map((id) => (
              <Chip
                key={id}
                label={byId.get(id)!.name}
                action="제외 해제"
                tone="neutral"
                href={nextHref(params, { exclude: params.exclude.filter((x) => x !== id) })}
              />
            ))}
            {params.exclude.map((id) => (
              <input key={id} type="hidden" name="exclude" value={id} />
            ))}
            {params.exclude.length < MAX_IDS && <IngredientSelect name="exclude" label="+ 제외할 성분" options={rest} />}
          </FilterRow>

          <FilterRow label="제형">
            {FORMS.map((f) => (
              <label
                key={f}
                className="inline-flex h-9 cursor-pointer items-center rounded-full border border-line px-3.5 text-sm text-ink-soft has-checked:border-brand-700 has-checked:bg-brand-700 has-checked:font-bold has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-brand-700"
              >
                <input type="checkbox" name="form" value={f} defaultChecked={params.forms.includes(f)} className="sr-only" />
                {f}
              </label>
            ))}
          </FilterRow>

          {brands && (
          <FilterRow label="브랜드">
            {params.brands.map((id) => (
              <Chip
                key={id}
                label={brandById.get(id)!.name}
                action="빼기"
                tone="neutral"
                href={nextHref(params, { brands: params.brands.filter((x) => x !== id) })}
              />
            ))}
            {params.brands.map((id) => (
              <input key={id} type="hidden" name="brand" value={id} />
            ))}
            {params.brands.length < MAX_IDS && (
              <select name="brand" aria-label="+ 브랜드" defaultValue="" className="h-9 w-44 max-w-full rounded-full border border-line bg-white px-3 text-sm text-ink-soft">
                <option value="">+ 브랜드</option>
                {brands
                  // 수출용을 빼면 국내 제품이 없는 브랜드는 결과가 늘 0개라 뺀다
                  .filter((b) => !params.brands.includes(b.id) && !(params.domestic && b.domesticCount === 0))
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            )}
            {/* 브랜드는 제품명에서 찾아 연결된 제품이 일부(약 12%)라 고르면 이름에 브랜드가 없는 제품은 빠진다 */}
            <span className="text-xs text-ink-muted">제품명에 브랜드가 적힌 제품만 골라져요</span>
          </FilterRow>
          )}

          <FilterRow label="수출용">
            <label className="inline-flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" name="market" value="domestic" defaultChecked={params.domestic} className="size-4 accent-brand-700" />
              수출용 제품 빼기
            </label>
            <span className="text-xs text-ink-muted">빼지 않아도 목록 뒤쪽에 놓여요</span>
          </FilterRow>

          {/* 함량 범위는 기준 성분 하나에만 걸린다(백엔드 baseIngredientId) */}
          {base && (
            <>
              <FilterRow label={`${base.name} 1일 함량`}>
                <AmountInput name="min" label="최소" defaultValue={params.min} />
                <span aria-hidden="true" className="text-ink-muted">
                  ~
                </span>
                <AmountInput name="max" label="최대" defaultValue={params.max} />
                {unit ? (
                  <span className="text-sm text-ink-muted">{unit}</span>
                ) : (
                  <Suspense fallback={null}>
                    <ResultUnit params={params} byId={byId} baseId={base.id} />
                  </Suspense>
                )}
              </FilterRow>

              <FilterRow label="기준 충족">
                <label className={`inline-flex items-center gap-2 text-sm ${noReference.length ? "text-ink-muted" : "text-ink-soft"}`}>
                  <input
                    type="checkbox"
                    name="meetsReference"
                    value="true"
                    defaultChecked={params.meetsReference}
                    disabled={noReference.length > 0}
                    className="size-4 accent-brand-700"
                  />
                  고른 성분 모두 1일 기준치 이상
                </label>
                {/* 기준값이 없는 성분을 고르면 확인할 수 없는 성분까지 "충족"으로 보이게 되어 끈다(DESIGN.md 8.2) */}
                {noReference.length > 0 && (
                  <span className="text-xs text-ink-muted">{noReference.map((i) => i.name).join(", ")}에는 기준치가 없어요</span>
                )}
              </FilterRow>
            </>
          )}
        </div>
      </details>

      {params.sort && <input type="hidden" name="sort" value={params.sort} />}
      <IdsInput ids={params.ids} />
      <QInput q={params.q} />
      <div>
        <SubmitButton>조건 적용</SubmitButton>
      </div>
    </form>
  );
}

// 기준값이 없는 기준 성분의 단위. 결과 표와 같은 응답(getExplore)에서 찾는다
// 단위 표시는 보조라 5xx면 비운다(목록 오류는 결과 자리에서 알린다). 에러 경계 대신 여기서 잡아, 목록 "다시 시도"(페이지 다시 받기) 때 함께 다시 그려진다
async function ResultUnit({ params, byId, baseId }: { params: Params; byId: Map<number, IngredientItem>; baseId: number }) {
  let res;
  try {
    res = await getExplore(exploreQuery(params, byId));
  } catch (e) {
    // Next 내부 신호(요청 때로 미루기 등)는 다시 던진다
    unstable_rethrow(e);
    return null;
  }
  if ("error" in res) return null;
  const unit = res.data.items
    .flatMap((it) => it.amounts.find((a) => a.ingredientId === baseId)?.values ?? [])
    .find((v) => v.dailyUnit)?.dailyUnit;
  return unit ? <span className="text-sm text-ink-muted">{unit}</span> : null;
}

async function Results({ params, byId }: { params: Params; byId: Map<number, IngredientItem> }) {
  const res = await getExplore(exploreQuery(params, byId));
  if ("error" in res) return <ExploreError params={params} error={res.error} />;
  const data = res.data;
  const lastPage = Math.min(Math.ceil(data.totalCount / PAGE_SIZE) - 1, MAX_PAGE);
  // 기능성만 골랐으면 최신 신고순 하나뿐이라 정렬 메뉴를 두지 않는다
  const sorts =
    data.ingredients.length === 0
      ? []
      : [
          ...data.ingredients.map((ing, i) => ({ value: i === 0 ? "" : `amount:${ing.id}`, label: `${ing.name} 함량순` })),
          { value: "latest", label: "최신 신고순" },
        ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-extrabold text-ink">
          조건에 맞는 제품 <span className="tabular-nums text-brand-700">{data.totalCount.toLocaleString("ko-KR")}</span>개
        </h2>
        {sorts.length > 0 && (
          <nav aria-label="정렬" className="flex flex-wrap gap-1">
            {sorts.map((s) => (
              <Link
                key={s.value}
                href={nextHref(params, { sort: s.value })}
                aria-current={s.value === params.sort ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-sm ${
                  s.value === params.sort ? "bg-brand-50 font-bold text-brand-700" : "text-ink-soft hover:bg-surface"
                }`}
              >
                {s.label}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {data.totalCount === 0 ? (
        <p className="mt-16 text-center text-ink-muted">조건에 맞는 제품이 없어요. 조건을 줄여 보세요.</p>
      ) : params.page > lastPage ? (
        // 공유 링크나 데이터가 줄어 마지막 페이지를 넘은 경우
        <p className="mt-16 text-center text-ink-muted">
          이 페이지에는 결과가 없어요.{" "}
          <Link href={exploreHref({ ...params, page: 0 })} className="font-bold text-brand-700">
            첫 페이지로
          </Link>
        </p>
      ) : (
        <ProductTable params={params} data={data} />
      )}

      <Pagination page={params.page} lastPage={lastPage} href={(page) => exploreHref({ ...params, page })} />
    </>
  );
}

// 넓은 표는 가로 스크롤 상자에 넣고 제품명 열을 고정한다(DESIGN.md 6.2)
function ProductTable({ params, data }: { params: Params; data: ProductExploreResponse }) {
  // 기능성만 골랐으면 기준 성분이 없다(성분 열 없이 기능성 원료 열만)
  const base = data.ingredients.find((i) => i.id === data.baseIngredientId);
  // 막대는 기준 성분만, 이 페이지의 최댓값 대비(DESIGN.md 7.1)
  const barMax = base
    ? barMaxOf(
        data.items.map((it) => it.amounts.find((a) => a.ingredientId === base.id)?.values ?? []),
        base,
      )
    : null;

  return (
    <div className="mt-4 overflow-x-auto rounded-card border border-line bg-white shadow-card">
      <table className="w-full border-collapse text-left">
        <thead className="border-b border-line text-xs text-ink-muted">
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-white px-4 py-3 font-medium shadow-[1px_0_0_var(--color-line-soft)]">
              제품
            </th>
            {data.ingredients.map((ing) => (
              <th key={ing.id} scope="col" className="min-w-40 px-4 py-3 font-medium">
                <span className="font-bold text-ink-soft">{ing.name}</span> 1일 함량
              </th>
            ))}
            {!base && (
              <th scope="col" className="min-w-60 px-4 py-3 font-medium">
                기능성 원료
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {data.items.map((item, i) => (
            <tr key={item.id} className="border-b border-line-soft last:border-b-0">
              <th
                scope="row"
                className="sticky left-0 z-10 w-[240px] min-w-[180px] bg-white px-4 py-4 align-top font-normal shadow-[1px_0_0_var(--color-line-soft)]"
              >
                <div className="flex gap-3">
                  <span className="w-6 shrink-0 pt-0.5 text-right text-sm font-bold tabular-nums text-ink-muted">
                    {params.page * PAGE_SIZE + i + 1}
                  </span>
                  {/* 모바일은 고정 첫 칸이 화면 대부분을 차지해 사진까지 넣으면 함량 열이 가려진다. sm 이상에서만 */}
                  <span className="hidden sm:block">
                    <FormIcon form={item.form} imageUrl={item.imageUrl} size={48} />
                  </span>
                  <div className="min-w-0">
                    <BrandLabel brand={item.brand} name={item.name} />
                    <Link href={`/products/${item.id}`} className="font-bold break-keep text-ink hover:text-brand-700 hover:underline">
                      {item.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-ink-muted">{productMeta(item)}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <BasisBadge basisCheck={item.basisCheck} explain={false} />
                      {item.parseStatus === "NEEDS_REVIEW" && <ReviewBadge />}
                      {item.exportOnly && <ExportBadge />}
                    </div>
                    <AddButton params={params} id={item.id} />
                  </div>
                </div>
              </th>
              {/* 열 순서는 머리(data.ingredients)를 따른다. 응답 amounts 순서가 달라도 셀이 옆 열로 밀리지 않게 id로 찾는다 */}
              {data.ingredients.map((ing) => (
                <td key={ing.id} className="px-4 py-4 align-top">
                  <AmountCell
                    values={item.amounts.find((a) => a.ingredientId === ing.id)?.values ?? []}
                    ing={ing}
                    barMax={ing.id === base?.id ? barMax : null}
                  />
                </td>
              ))}
              {!base && (
                <td className="px-4 py-4 align-top text-sm">
                  {/* 원문 그대로. 길면 세 줄까지만 보이고 전체는 상세에서 본다 */}
                  <p className="line-clamp-3 break-keep text-ink-soft">{item.functionalMaterials ?? "—"}</p>
                  {item.categories.length > 0 && (
                    <p className="mt-1.5 text-xs text-ink-muted">기능성: {item.categories.map((c) => c.label).join(" · ")}</p>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// 표 위 제품 검색(DESIGN.md 8.2). 목록에 원하는 제품이 없을 때 이름으로 찾아 담는다.
// 검색 응답에는 성분별 함량이 없어 순위 표에 섞지 않고 짧은 목록(5개)으로 따로 보여준다
function ProductSearch({ params }: { params: Params }) {
  const keep = toQuery(params);
  return (
    <div className="mb-6">
      {/* 입력칸이 기본값을 쓰므로 "검색 닫기" 등으로 검색어가 바뀌면 key로 새로 그린다 */}
      <form key={`form:${params.q}`} action="/explore" role="search" className="flex h-11 items-center gap-2 rounded-full border border-line bg-white pr-1.5 pl-4">
        <label htmlFor="compare-q" className="sr-only">
          비교에 담을 제품 검색
        </label>
        <input
          id="compare-q"
          name="q"
          type="search"
          defaultValue={params.q}
          required
          // 백엔드 최소·최대 길이(검색 API)와 맞춘다
          minLength={2}
          maxLength={100}
          placeholder="목록에 없는 제품은 이름으로 찾아 담아요"
          className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted"
        />
        {/* 목록 조건과 담은 제품을 그대로 둔다 */}
        {[...keep].map(([k, v], i) => (
          <input key={i} type="hidden" name={k} value={v} />
        ))}
        <IdsInput ids={params.ids} />
        <button type="submit" className="h-8 shrink-0 rounded-full bg-brand-700 px-4 text-sm font-bold text-white hover:bg-brand-800">
          찾기
        </button>
      </form>
      {params.q && (
        <InlineLoadError key={params.q} title={`‘${params.q}’ 검색 결과를 불러오지 못했어요.`} compact>
          <Suspense fallback={<p className="mt-3 text-sm text-ink-muted">찾는 중…</p>}>
            <ProductSearchResults params={params} />
          </Suspense>
        </InlineLoadError>
      )}
    </div>
  );
}

async function ProductSearchResults({ params }: { params: Params }) {
  const res = await searchProducts(params.q);
  const close = (
    <Link href={exploreHref({ ...params, q: "" })} scroll={false} className="text-sm text-ink-muted hover:text-ink">
      검색 닫기
    </Link>
  );
  // 4xx(너무 짧은 검색어 등)는 백엔드 문구
  if ("error" in res) {
    return (
      <p role="alert" className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-ink-muted">
        {res.error.details?.[0]?.reason ?? res.error.message} {close}
      </p>
    );
  }
  const { items, totalCount } = res.data;
  return (
    <div className="mt-3 rounded-card border border-line bg-white px-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft py-2.5 text-sm text-ink-muted">
        <span>
          &lsquo;{params.q}&rsquo; 제품 {totalCount.toLocaleString("ko-KR")}개
          {totalCount > SEARCH_SIZE && ` 중 ${SEARCH_SIZE}개. 더 정확한 이름으로 찾아 보세요`}
        </span>
        {close}
      </div>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-muted">찾는 제품이 없어요.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line-soft py-3 last:border-b-0">
              <FormIcon form={item.form} imageUrl={item.imageUrl} size={40} />
              <div className="min-w-0 flex-1 basis-48">
                <BrandLabel brand={item.brand} name={item.name} />
                <Link href={`/products/${item.id}`} className="font-bold break-keep text-ink hover:text-brand-700 hover:underline">
                  {item.name}
                </Link>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {productMeta(item)}
                  {item.exportOnly && " · 수출용"}
                </p>
              </div>
              <AddButton params={params} id={item.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// "비교에 추가" 링크. 3개가 찼어도 링크는 두고, 4개째는 parseParams가 받지 않고 안내한다(DESIGN.md 8.3).
// 스크롤을 지켜 목록에서 연달아 담을 수 있게 한다
function AddButton({ params, id }: { params: Params; id: number }) {
  if (params.ids.includes(id)) {
    return <span className="mt-2 inline-flex h-8 items-center text-sm font-bold text-ink-muted">✓ 담김</span>;
  }
  return (
    <Link
      href={compareHref(params, [...params.ids, id])}
      scroll={false}
      className="mt-2 inline-flex h-8 items-center rounded-full border border-brand-500 px-3 text-sm font-bold text-brand-700 hover:bg-brand-50"
    >
      + 비교에 추가
    </Link>
  );
}

// 4xx는 백엔드 문구를 그대로(ErrorCode.message는 사용자에게 보여도 되는 문장만). 5xx는 api()가 던져 목록 자리의 InlineLoadError로
function ExploreError({ params, error }: { params: Params; error: ErrorBody }) {
  return (
    <div role="alert" className="mt-10 text-center text-ink-muted">
      <p>{error.details?.[0]?.reason ?? error.message}</p>
      <Link
        href={exploreHref({ ...params, exclude: [], forms: [], brands: [], domestic: false, min: "", max: "", meetsReference: false, sort: "", page: 0 })}
        className="mt-3 inline-block font-bold text-brand-700"
      >
        {params.ingredients.length === 0 ? "고른 기능성만 남기고 조건 지우기" : params.category ? "고른 성분·기능성만 남기고 조건 지우기" : "고른 성분만 남기고 조건 지우기"}
      </Link>
    </div>
  );
}

// 기능성만 고른 화면에서 그 고민의 대표 원료로 함량순 비교를 여는 칸(lib/concerns.ts, 2026-11-30).
// 원료를 고르면 지금 "+ 성분 추가"와 같이 ingredient가 붙어 함량순이 된다. 원료가 없는 고민은 칸을 숨긴다
async function ConcernMaterials({ params, dict, category, label }: { params: Params; dict: IngredientItem[]; category: string; label: string }) {
  const materials = materialsOf(category, dict);
  if (materials.length === 0) return null;
  // 개수와 링크를 같은 조건으로 만든다(지금 걸린 형태·브랜드·제외 필터까지 같이 센다)
  const targetOf = (id: number): Params => ({ ...params, ingredients: [id], sort: "", page: 0 });
  const counts = await Promise.all(
    materials.map(async (m) => {
      try {
        const q = toQuery(targetOf(m.ing.id));
        q.set("size", "1");
        const res = await getExplore(String(q));
        return "error" in res ? null : res.data.totalCount;
      } catch (e) {
        console.error("성분 비교: 원료 제품 수를 불러오지 못했습니다", category, m.ing.name, e);
        return null;
      }
    }),
  );
  return (
    <section className="mt-6 rounded-panel border border-line bg-white p-6 shadow-card">
      <h2 className="text-lg font-extrabold text-ink">&apos;{label}&apos; 고민에 많이 찾는 성분이에요!</h2>
      <p className="mt-1 text-sm text-ink-muted">원료를 고르면 1일 함량이 많은 순서로 보여 드려요.</p>
      <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2.5">
        {materials.map((m, i) => (
          <li key={m.ing.id}>
            <Link
              href={exploreHref(targetOf(m.ing.id))}
              className="flex items-center justify-between gap-3 rounded-tile border border-line px-4 py-3.5 hover:border-brand-500"
            >
              <span className="font-extrabold text-ink">{m.label}</span>
              <span className="font-bold whitespace-nowrap text-brand-700">{counts[i] === null ? "-" : `${counts[i]!.toLocaleString()}개`} →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// 비교 기준 설명과 배지 범례(DESIGN.md 8.2 사이드 안내). 순위가 효능 평가로 읽히지 않게 적는다
function Guide({ params }: { params: Params }) {
  const categoryOnly = params.ingredients.length === 0;
  return (
    <aside className="flex-[1_1_280px] rounded-panel bg-brand-50 p-6 text-sm leading-relaxed text-ink-soft">
      <h2 className="text-base font-extrabold text-ink">이렇게 비교해요</h2>
      <ul className="mt-3 flex list-disc flex-col gap-2 pl-4">
        {/* 기능성을 골랐을 때만. 판정이 문구 기준이라 빠지는 제품이 있을 수 있음을 알린다(효능 평가로 읽히지 않게) */}
        {params.category && (
          <li>기능성은 제품에 표시된 식약처 인정 기능성 문구로 나눠요. 문구가 다르게 적힌 제품은 빠질 수 있어요.</li>
        )}
        {categoryOnly ? (
          <>
            <li>기능성만 고르면 최신 신고순이에요. 성분을 더하면 그 성분 함량순으로 견줘요.</li>
            <li>제외 성분이 하나라도 든 제품은 빼요.</li>
          </>
        ) : (
          <li>고른 성분이 모두 든 제품만 보여주고, 제외 성분이 하나라도 든 제품은 빼요.</li>
        )}
        {/* 함량 설명은 성분을 골라 함량 열이 있을 때만 */}
        {!categoryOnly && (
          <>
            <li>순서는 고른 성분 하나의 1일 함량 순서예요. 제품이 더 좋다는 뜻은 아니에요.</li>
            {/* 함량순만. 최신 신고순은 판매 추정을 보지 않는다(백엔드 PLANNING.md "노출 순서·판매 필터", 2026-11-30) */}
            {params.sort !== "latest" && (
              <li>함량순은 최근 생산실적이 있는 국내 제품을 먼저 보여줘요. 추정이라 판매 중인데 뒤에 있는 제품도 있어요.</li>
            )}
            <li>막대는 이 페이지에서 가장 많은 값에 견준 길이예요.</li>
            <li>기준치는 비타민·무기질은 영양성분 기준치, 기능성 원료는 식약처 고시 1일 섭취량의 최솟값이에요.</li>
            <li>같은 성분이 여러 번 적힌 제품(멀티팩 등)은 합치지 않고 따로 보여줘요.</li>
            <li>1일 함량을 계산하지 못한 값은 성분표 원문(기준량당)을 그대로 보여줘요.</li>
          </>
        )}
      </ul>
      <h3 className="mt-6 font-extrabold text-ink">배지</h3>
      <dl className="mt-3 flex flex-col gap-3">
        <Legend badge={<BasisBadge basisCheck="DAILY" />}>하루 섭취량 기준으로 확인한 함량이에요.</Legend>
        <Legend badge={<BasisBadge basisCheck={null} explain={false} />}>
          제품 성분표에 적힌 기준량당 함량이에요. 하루 섭취량과 같은지 확인하지 못했어요.
        </Legend>
        <Legend badge={<ReviewBadge />}>값이 이상해 검수를 기다리고 있어요. 원문과 다를 수 있어요.</Legend>
        <Legend badge={<OtherUnitBadge />}>다른 단위로 적혀 있어 기준치·다른 제품과 견주지 않아요.</Legend>
        <Legend badge={<ExportBadge />}>제품명에 수출용으로 적힌 제품이에요. 국내에서 사기 어려워 뒤쪽에 놓여요.</Legend>
      </dl>
    </aside>
  );
}

function Legend({ badge, children }: { badge: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <dt>{badge}</dt>
      <dd className="mt-1 text-xs text-ink-muted">{children}</dd>
    </div>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-2 sm:grid-cols-[120px_1fr] sm:items-center">
      <legend className="float-left text-sm font-bold text-ink sm:py-2">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </fieldset>
  );
}

function Chip({ label, action, href, tone = "brand" }: { label: string; action: string; href: string; tone?: "brand" | "neutral" }) {
  return (
    <Link
      href={href}
      aria-label={`${label} ${action}`}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold ${
        tone === "brand"
          ? "bg-brand-700 text-white hover:bg-brand-800 hover:text-white"
          : "bg-neutral-bg text-neutral-fg hover:text-ink"
      }`}
    >
      {label}
      <span aria-hidden="true">✕</span>
    </Link>
  );
}

function IngredientSelect({ name, label, options, required }: { name: string; label: string; options: IngredientItem[]; required?: boolean }) {
  return (
    <select
      name={name}
      aria-label={label}
      defaultValue=""
      required={required}
      className="h-9 w-44 max-w-full rounded-full border border-line bg-white px-3 text-sm text-ink-soft"
    >
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  );
}

function AmountInput({ name, label, defaultValue }: { name: string; label: string; defaultValue: string }) {
  return (
    <input
      type="number"
      name={name}
      aria-label={label}
      placeholder={label}
      defaultValue={defaultValue}
      min={0}
      step="any"
      inputMode="decimal"
      className="h-9 w-28 rounded-full border border-line px-3.5 text-sm tabular-nums"
    />
  );
}

function SubmitButton({ children }: { children: React.ReactNode }) {
  return (
    <button type="submit" className="h-9 rounded-full bg-brand-700 px-5 text-sm font-bold text-white hover:bg-brand-800">
      {children}
    </button>
  );
}

// GET 폼이 담은 제품을 잃지 않게 다시 보낸다
function IdsInput({ ids }: { ids: number[] }) {
  return ids.length ? <input type="hidden" name="ids" value={ids.join(",")} /> : null;
}

// 검색어도 같은 이유로 다시 보낸다
function QInput({ q }: { q: string }) {
  return q ? <input type="hidden" name="q" value={q} /> : null;
}

function Loading() {
  return <p className="mt-10 text-center text-ink-muted">불러오는 중…</p>;
}

// 함량순·함량 범위가 걸린 성분. 기능성만 골랐으면 undefined
function baseOf(p: Params): number | undefined {
  return sortIdOf(p.sort) ?? p.ingredients[0];
}

// "amount:{id}"의 id. 다른 정렬이면 null
function sortIdOf(sort: string) {
  return sort.startsWith("amount:") ? Number(sort.slice("amount:".length)) : null;
}

function parseParams(
  sp: Record<string, string | string[] | undefined>,
  byId: Map<number, IngredientItem>,
  brandById: Map<number, BrandItem>,
  categoryByCode: Map<string, CategoryItem>,
): Params {
  const all = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
  const one = (v: string | string[] | undefined) => all(v)[0] ?? "";
  // 사전에 없는 id·중복·빈 값(고르지 않은 select)은 버린다(없는 브랜드는 백엔드가 400으로 거절함)
  const ids = (v: string | string[] | undefined, known: Map<number, unknown> = byId) =>
    [...new Set(all(v).filter((s) => /^\d{1,15}$/.test(s)).map(Number))].filter((id) => known.has(id)).slice(0, MAX_IDS);
  // type=number 입력이 보내는 0 이상 숫자(".5", "1e3" 포함, 백엔드 BigDecimal이 그대로 읽음). 그 밖의 값은 조건 없음
  const amount = (v: string | string[] | undefined) => {
    const s = one(v).trim();
    return /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? s : "";
  };

  const ingredients = ids(sp.ingredient);
  const compareIds = [
    ...new Set(
      all(sp.ids)
        .flatMap((s) => s.split(","))
        .filter((s) => /^\d{1,15}$/.test(s))
        .map(Number),
    ),
  ];
  // ids=12,34 (같은 이름이 여러 번 와도 이어 붙인다). 숫자 아닌 값·중복은 버린다. 없는 제품은 비교 칸이 백엔드 문구로 알려준다.
  // id는 15자리까지만(Number가 2^53을 넘으면 다른 수로 바뀜)
  const keep = {
    ids: compareIds.slice(0, MAX_COMPARE),
    overflow: compareIds.length > MAX_COMPARE,
    // 백엔드 최대 길이(100자)를 넘으면 자른다. 너무 짧은 검색어는 백엔드 문구로 알려준다
    q: one(sp.q).trim().slice(0, 100),
  };
  // 없는 카테고리는 성분처럼 버린다(백엔드는 400)
  const category = categoryByCode.has(one(sp.category)) ? one(sp.category) : "";
  // 성분·기능성을 고르지 않은 처음 화면에서는 목록 조건(page·form 등)이 보이지 않으니 버린다. 성분을 고를 때 그대로 따라가지 않게
  if (ingredients.length === 0 && !category) return { ...EMPTY, ...keep };
  const sortRaw = one(sp.sort);
  const sortId = sortIdOf(sortRaw);
  const page = Number.parseInt(one(sp.page), 10);
  return withoutBase({
    ingredients,
    category,
    exclude: ids(sp.exclude).filter((id) => !ingredients.includes(id)),
    forms: [...new Set(all(sp.form))].filter((f) => FORMS.includes(f)),
    min: amount(sp.min),
    max: amount(sp.max),
    // 기준값이 없는 성분이 섞이면 백엔드가 거절한다. 그 성분을 방금 추가한 경우라 조용히 끈다(체크박스도 꺼져 보인다)
    meetsReference: one(sp.meetsReference) === "true" && ingredients.every((id) => byId.get(id)!.referenceAmount !== null),
    brands: ids(sp.brand, brandById),
    // 수출용만 보기(market=export)는 화면에 두지 않는다. 기본 정렬이 이미 수출용을 뒤로 보낸다
    domestic: one(sp.market) === "domestic",
    // 첫 성분 함량순은 기본값("")으로 맞춘다. 고르지 않은 성분 기준이면 기본값
    sort: sortRaw === "latest" ? "latest" : sortId !== null && ingredients.indexOf(sortId) > 0 ? sortRaw : "",
    page: Number.isInteger(page) && page >= 0 ? Math.min(page, MAX_PAGE) : 0,
    ...keep,
  });
}

// 기능성만 골랐으면 기준 성분이 없어 함량 범위·기준 충족·함량순을 버린다(백엔드가 거절). 정렬은 최신 신고순 하나라 기본값("").
// 주소를 읽을 때(parseParams)와 만들 때(nextHref) 같이 쓴다
function withoutBase(p: Params): Params {
  return p.ingredients.length > 0 ? p : { ...p, min: "", max: "", meetsReference: false, sort: "" };
}

// 조건을 바꾸는 링크. 첫 페이지로 돌아가고, 기준 성분이 바뀌면 함량 범위(그 성분의 값·단위)를 비운다
function nextHref(p: Params, change: Partial<Params>) {
  const n: Params = { ...p, page: 0, ...change };
  if (n.ingredients.length === 0) {
    // 성분·기능성을 모두 빼면 처음 화면이다. 거기서는 다른 조건이 보이지 않아 남기지 않는다
    if (!n.category) return exploreHref({ ...EMPTY, ids: p.ids, q: p.q });
    return exploreHref(withoutBase(n));
  }
  const sortId = sortIdOf(n.sort);
  if (sortId !== null && n.ingredients.indexOf(sortId) <= 0) n.sort = "";
  if (baseOf(n) !== baseOf(p)) {
    n.min = "";
    n.max = "";
  }
  return exploreHref(n);
}

// 화면 주소. 목록 조건(toQuery)에 담은 제품을 더한다. ids는 쉼표가 %2C로 바뀌지 않게 직접 붙인다
function exploreHref(p: Params) {
  const q = String(toQuery(p));
  const ids = p.ids.length ? `ids=${p.ids.join(",")}` : "";
  const search = p.q ? String(new URLSearchParams({ q: p.q })) : "";
  const query = [q, search, ids].filter(Boolean).join("&");
  return query ? `/explore?${query}` : "/explore";
}

// 담은 제품을 바꾸는 링크("비교에 추가"·"빼기"). 목록 조건·페이지는 그대로 둔다
function compareHref(p: Params, ids: number[]) {
  return exploreHref({ ...p, ids });
}

// 목록 API 조건. URL과 API가 같은 이름을 쓴다(ProductController.explore)
function toQuery(p: Params) {
  const sp = new URLSearchParams();
  p.ingredients.forEach((id) => sp.append("ingredient", String(id)));
  if (p.category) sp.set("category", p.category);
  p.exclude.forEach((id) => sp.append("exclude", String(id)));
  p.forms.forEach((f) => sp.append("form", f));
  if (p.min) sp.set("min", p.min);
  if (p.max) sp.set("max", p.max);
  if (p.meetsReference) sp.set("meetsReference", "true");
  p.brands.forEach((id) => sp.append("brand", String(id)));
  if (p.domestic) sp.set("market", "domestic");
  if (p.sort) sp.set("sort", p.sort);
  if (p.page > 0) sp.set("page", String(p.page));
  return sp;
}

// 브랜드·카테고리 목록은 필터 하나에만 쓰여 실패해도 성분 목록은 보여준다(URL의 brand·category도 버려진다)
async function orNull<T>(load: () => Promise<T>) {
  try {
    return await load();
  } catch (e) {
    console.error(e);
    return null;
  }
}
