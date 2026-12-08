import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AmountCell, barMaxOf } from "@/components/AmountCell";
import { BasisBadge, BrandLabel, ExportBadge, ReviewBadge } from "@/components/badges";
import { FormIcon } from "@/components/FormIcon";
import { CONCERN_FORMS, CONCERN_GROUPS, materialsOf } from "@/lib/concerns";
import { productMeta } from "@/lib/format";
import { getCategories, getExplore, getIngredients } from "@/lib/queries";
import type { CategoryItem, IngredientItem } from "@/types/api";

export const metadata: Metadata = {
  title: "건강고민으로 찾기",
  description: "고민 → 원료 → 형태 세 단계로 좁혀 식약처 인정 기능성 제품을 함량순으로 보여 드려요",
  // 단계마다 쿼리가 붙은 주소(고민 × 원료 × 형태)가 같은 제목으로 따로 색인되지 않게 첫 화면으로 묶는다
  alternates: { canonical: "/concern" },
};

// 결과에 보여 줄 제품 수. 나머지는 성분 비교 화면으로 넘긴다
const TOP = 5;

// 단계별 찾기(docs/superpowers/specs/2026-11-30-health-concern-design.md).
// 단계는 URL(category·ingredient·form·step)로만 정해 뒤로 가기·공유가 되고 클라이언트 코드가 없다.
// 질문은 제품 조건만 묻는다(나이·증상 문진은 의료 조언 영역이라 하지 않음, 백엔드 PLANNING.md 비목표)
export default function ConcernPage(props: PageProps<"/concern">) {
  return (
    <main className="mx-auto w-full max-w-[880px] px-6 py-8">
      <nav aria-label="현재 위치" className="text-sm text-ink-muted">
        <Link href="/" className="hover:text-ink">
          홈
        </Link>
        <span aria-hidden="true"> › </span>
        <span aria-current="page">건강고민으로 찾기</span>
      </nav>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">건강고민으로 찾기</h1>
      <p className="mt-1 text-ink-muted">세 단계로 조건을 좁혀 식약처 인정 기능성이 표시된 제품을 보여 드려요.</p>
      <Suspense fallback={<Message>불러오는 중…</Message>}>
        <ConcernContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

type Sp = Awaited<PageProps<"/concern">["searchParams"]>;
const one = (v: Sp[string]) => (Array.isArray(v) ? v[0] : v) ?? "";

async function ConcernContent({ searchParams }: { searchParams: PageProps<"/concern">["searchParams"] }) {
  const sp = await searchParams;
  let categories: CategoryItem[];
  let dict: IngredientItem[];
  try {
    [categories, dict] = await Promise.all([getCategories(), getIngredients()]);
  } catch (e) {
    console.error("건강고민: 카테고리·성분 목록을 불러오지 못했습니다", e);
    // 상태는 200으로 나가므로 이 화면이 색인되지 않게 막는다(React가 head로 올림)
    return (
      <>
        <meta name="robots" content="noindex" />
        <Message>고민 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</Message>
      </>
    );
  }

  // 주소를 손으로 고쳐도 500이 아니라 맞는 단계로 돌아간다: 모르는 고민 → 1단계, 그 고민에 없는 원료 → 2단계, 모르는 형태 → 무시
  const category = categories.find((c) => c.code === one(sp.category));
  if (!category) return <Steps step={1}><PickConcern categories={categories} /></Steps>;
  const materials = materialsOf(category.code, dict);
  const material = materials.find((m) => String(m.ing.id) === one(sp.ingredient));
  if (!material) return <Steps step={2}><PickMaterial category={category} materials={materials} /></Steps>;
  const form = CONCERN_FORMS.includes(one(sp.form)) ? one(sp.form) : "";
  const cond = { category, material, form };
  if (one(sp.step) !== "result") return <Steps step={3}><PickForm {...cond} /></Steps>;
  return <Steps step={4}><Result {...cond} /></Steps>;
}

type Cond = { category: CategoryItem; material: { ing: IngredientItem; label: string }; form: string };

function query(c: { category: string; ingredient?: number; form?: string }, extra: Record<string, string> = {}) {
  const q = new URLSearchParams({ category: c.category });
  if (c.ingredient !== undefined) q.set("ingredient", String(c.ingredient));
  if (c.form) q.set("form", c.form);
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  return String(q);
}

// 조건에 맞는 제품 수. 실패는 null(그 줄만 "-")
async function countOf(q: string) {
  try {
    const res = await getExplore(`${q}&size=1`);
    return "error" in res ? null : res.data.totalCount;
  } catch (e) {
    console.error("건강고민: 제품 수를 불러오지 못했습니다", q, e);
    return null;
  }
}

const fmt = (n: number | null) => (n === null ? "-" : n.toLocaleString());

function Steps({ step, children }: { step: number; children: React.ReactNode }) {
  return (
    <>
      <ol className="mt-7 grid grid-cols-4 gap-2">
        {["고민", "원료", "형태", "결과"].map((t, i) => (
          <li
            key={t}
            aria-current={i + 1 === step ? "step" : undefined}
            className={`rounded-full py-2.5 text-center text-sm font-bold ${
              i + 1 === step ? "bg-brand-700 text-white" : i + 1 < step ? "bg-brand-100 text-brand-700" : "bg-line-soft text-ink-muted"
            }`}
          >
            {i + 1}. {t}
          </li>
        ))}
      </ol>
      <section className="mt-6 rounded-panel border border-line bg-white p-6 shadow-card sm:p-7">{children}</section>
    </>
  );
}

function PickConcern({ categories }: { categories: CategoryItem[] }) {
  const byCode = new Map(categories.map((c) => [c.code, c]));
  return (
    <>
      <h2 className="text-xl font-extrabold text-ink">어떤 고민이 있나요?</h2>
      <p className="mt-1 text-sm text-ink-muted">제품에 표시된 식약처 인정 기능성 문구로 나눴어요. 하나만 골라요.</p>
      {CONCERN_GROUPS.map((g) => (
        <div key={g.label} className="mt-5">
          <h3 className="text-sm font-bold text-ink-soft">{g.label}</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {g.codes.flatMap((code) => byCode.get(code) ?? []).map((c) => (
              <li key={c.code}>
                {/* 0개 고민은 보이되 고를 수 없다(형태 단계·/explore와 같게) */}
                {c.productCount === 0 ? (
                  <span aria-disabled="true" className={`${CHIP} cursor-not-allowed opacity-40`}>
                    {c.label} <small className="text-xs">0</small>
                  </span>
                ) : (
                  <Link href={`/concern?${query({ category: c.code })}`} className={CHIP}>
                    {c.label} <small className="text-xs text-ink-muted">{c.productCount.toLocaleString()}</small>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

async function PickMaterial({ category, materials }: { category: CategoryItem; materials: Cond["material"][] }) {
  const counts = await Promise.all(materials.map((m) => countOf(query({ category: category.code, ingredient: m.ing.id }))));
  return (
    <>
      <h2 className="text-xl font-extrabold text-ink">원료로 골라 본다면?</h2>
      <p className="mt-1 text-sm text-ink-muted">
        &apos;{category.label}&apos; 기능성이 표시된 제품에 많이 든 원료예요. 원료를 고르면 1일 함량이 많은 순서로 보여 드려요.
      </p>
      <ul className="mt-5 flex flex-col gap-2.5">
        {materials.map((m, i) => (
          <li key={m.ing.id}>
            <Link href={`/concern?${query({ category: category.code, ingredient: m.ing.id })}`} className={OPTION}>
              <span className="text-[17px] font-extrabold text-ink">{m.label}</span>
              <span className="font-extrabold whitespace-nowrap text-brand-700">{fmt(counts[i])}개 →</span>
            </Link>
          </li>
        ))}
        <li>
          {/* 원료 없이 고민만이면 함량으로 견줄 기준이 없어 성분 비교 화면(최신 신고순)으로 보낸다 */}
          <Link href={`/explore?${query({ category: category.code })}`} className={`${OPTION} border-dashed`}>
            <span>
              <span className="block text-[17px] font-extrabold text-ink">원료 상관없이 모두 보기</span>
              <span className="mt-0.5 block text-sm text-ink-muted">함량으로 견줄 기준이 없어 최신 신고순이에요</span>
            </span>
            <span className="font-extrabold whitespace-nowrap text-brand-700">{category.productCount.toLocaleString()}개 →</span>
          </Link>
        </li>
      </ul>
      <div className="mt-6">
        <Back href="/concern">고민 다시 고르기</Back>
      </div>
    </>
  );
}

async function PickForm({ category, material, form }: Cond) {
  const base = { category: category.code, ingredient: material.ing.id };
  const [all, ...counts] = await Promise.all([countOf(query(base)), ...CONCERN_FORMS.map((f) => countOf(query({ ...base, form: f })))]);
  return (
    // GET 폼이라 제출하면 결과 URL로 이동만 한다. 0개 형태는 보이되 고를 수 없다(없다는 것도 정보, 2026-11-30 사용자 결정)
    <form action="/concern">
      <h2 className="text-xl font-extrabold text-ink">어떤 형태가 좋아요?</h2>
      <p className="mt-1 text-sm text-ink-muted">
        {material.label}이(가) 든 &apos;{category.label}&apos; 제품 {fmt(all)}개의 형태예요. 없는 형태는 고를 수 없어요.
      </p>
      <input type="hidden" name="category" value={category.code} />
      <input type="hidden" name="ingredient" value={material.ing.id} />
      <input type="hidden" name="step" value="result" />
      <fieldset className="mt-5 flex flex-wrap gap-2">
        <legend className="sr-only">형태</legend>
        {[{ value: "", label: "상관없음", n: all }, ...CONCERN_FORMS.map((f, i) => ({ value: f, label: f, n: counts[i] }))].map((o) =>
          o.n === 0 ? (
            <span key={o.value} aria-disabled="true" className={`${CHIP} cursor-not-allowed opacity-40`}>
              {o.label} <small className="text-xs">0</small>
            </span>
          ) : (
            <label
              key={o.value}
              className={`${CHIP} cursor-pointer has-checked:border-brand-700 has-checked:bg-brand-700 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-brand-700`}
            >
              <input type="radio" name="form" value={o.value} defaultChecked={o.value === form} className="sr-only" />
              {o.label} <small className="text-xs opacity-80">{fmt(o.n)}</small>
            </label>
          ),
        )}
      </fieldset>
      <div className="mt-6 flex items-center justify-between gap-3">
        <Back href={`/concern?${query({ category: category.code })}`}>원료 다시 고르기</Back>
        {/* 고른 원료+고민 제품이 0개면 갈 결과가 없다. 개수를 못 불러온(null) 때는 결과 화면에서 확인하게 둔다 */}
        {all === 0 ? (
          <p className="text-sm text-ink-muted">조건에 맞는 제품이 없어요.</p>
        ) : (
          <button type="submit" className="h-11 rounded-full bg-brand-700 px-6 font-bold text-white hover:bg-brand-800">
            결과 보기
          </button>
        )}
      </div>
    </form>
  );
}

async function Result({ category, material, form }: Cond) {
  const q = query({ category: category.code, ingredient: material.ing.id, form });
  let res;
  try {
    res = await getExplore(`${q}&size=${TOP}`);
  } catch (e) {
    console.error("건강고민: 결과를 불러오지 못했습니다", q, e);
    return <Message>결과를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</Message>;
  }
  if ("error" in res) return <Message>{res.error.message}</Message>;
  const { totalCount, items } = res.data;
  const ing = material.ing;
  const rows = items.map((item) => ({ item, values: item.amounts.find((a) => a.ingredientId === ing.id)?.values ?? [] }));
  const barMax = barMaxOf(rows.map((r) => r.values), ing);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {[category.label, material.label, form || "형태 상관없음"].map((t) => (
          <span key={t} className="rounded-full bg-brand-100 px-3 py-1.5 text-sm font-bold text-brand-800">
            {t}
          </span>
        ))}
        <Link href={`/concern?${query({ category: category.code, ingredient: ing.id, form })}`} className="text-sm text-brand-700 underline">
          조건 바꾸기
        </Link>
      </div>
      <h2 className="mt-4 text-xl font-extrabold text-ink">조건에 맞는 제품 {totalCount.toLocaleString()}개</h2>
      {/* 함량순은 판매 추정 단계를 함량보다 앞에 둔다(백엔드 PLANNING.md "노출 순서·판매 필터", 2026-11-30) */}
      <p className="mt-1 text-sm text-ink-muted">최근 생산 실적이 있는 제품부터, 1일 함량 순서로 보여 드려요. 위 {TOP}개만 보여요.</p>
      {rows.length === 0 ? (
        <Message>조건에 맞는 제품이 없어요.</Message>
      ) : (
        <ul className="mt-4 divide-y divide-line-soft">
          {/* 순번(1·2·3)은 효능 순위처럼 읽혀 두지 않는다 */}
          {rows.map(({ item, values }) => (
            <li key={item.id} className="flex gap-3.5 py-4">
              <FormIcon form={item.form} imageUrl={item.imageUrl} size={56} />
              <div className="min-w-0 flex-1">
                <BrandLabel brand={item.brand} name={item.name} />
                <Link href={`/products/${item.id}`} className="font-bold break-keep text-ink hover:text-brand-700 hover:underline">
                  {item.name}
                </Link>
                <p className="mt-0.5 text-xs text-ink-muted">{productMeta({ manufacturer: item.manufacturer, form: item.form })}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <BasisBadge basisCheck={item.basisCheck} />
                  {item.parseStatus === "NEEDS_REVIEW" && !values.some((v) => v.exceedsUpperLimit) && <ReviewBadge />}
                  {item.exportOnly && <ExportBadge />}
                </div>
                <div className="mt-2 max-w-[360px]">
                  <AmountCell values={values} ing={ing} barMax={barMax} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link href={`/explore?${q}`} className="mt-4 inline-block font-bold text-brand-700 hover:underline">
        전체 {totalCount.toLocaleString()}개를 성분 비교에서 보기 →
      </Link>
      <p className="mt-5 text-xs leading-relaxed break-keep text-ink-muted">
        식약처 공공데이터에 표시된 기능성·함량으로 고른 목록이에요. 효능을 평가하거나 순위를 매긴 것이 아니에요. 개인 건강 상태에 맞는지는
        의사·약사와 상담하세요.
      </p>
    </>
  );
}

function Back({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex h-11 items-center rounded-full border border-line px-5 text-sm font-bold text-ink-soft hover:border-brand-500">
      ← {children}
    </Link>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return <p className="my-6 text-center text-ink-muted">{children}</p>;
}

const CHIP =
  "inline-flex h-10 items-center gap-1.5 rounded-full border border-brand-200 bg-white px-4 text-[15px] text-ink hover:border-brand-500";
const OPTION =
  "flex items-center justify-between gap-3 rounded-tile border border-line px-5 py-4 hover:border-brand-500";
