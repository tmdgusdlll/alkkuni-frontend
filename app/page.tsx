import Link from "next/link";
import { AFFILIATE_NOTICE } from "@/lib/affiliate";
import { connection } from "next/server";
import { Suspense } from "react";
import { AmountCell, barMaxOf } from "@/components/AmountCell";
import { BasisBadge, BrandLabel, ExportBadge, ReviewBadge } from "@/components/badges";
import { Carousel } from "@/components/Carousel";
import { FormIcon } from "@/components/FormIcon";
import { NewsList } from "@/components/NewsList";
import { SearchBar, SearchExamples } from "@/components/SearchBar";
import { formatDate, productMeta } from "@/lib/format";
import { getExplore, getIngredients, getNews, getStatsOrNull } from "@/lib/queries";
import type { IngredientItem, ProductExploreItem } from "@/types/api";

// 인기 성분(고정). 연결된 제품 수가 많고 구매 링크가 있는 성분(2026-11-29 B1·B2 → 오메가3·루테인. 비타민B 복합제·종합비타민이
// B 카드 셋에 똑같이 걸려 겹쳤다, 백엔드 PLANNING.md "메인 인기 성분" 1). id는 환경마다 다를 수 있어 사전 이름으로 찾는다
const POPULAR = ["아연", "비타민 D", "비타민 B6", "EPA와 DHA의 합", "루테인", "비타민 C"];
// 사전 이름(고시 성분명)이 낯선 성분의 카드 제목. 검색 별칭(V23)과 같은 이름을 앞에 두고, "더 보기"로 간 탐색 화면이
// 사전 이름으로 나와도 같은 성분인 줄 알게 괄호에 사전 이름을 같이 쓴다
const CARD_LABEL: Record<string, string> = { "EPA와 DHA의 합": "오메가3(EPA와 DHA의 합)" };
// 카드마다 보여줄 제품 수
const TOP = 3;
// 메인 영양제 소식 줄 수(초안 1번)
const NEWS_COUNT = 4;

// 검색 엔진에 사이트 이름을 알려 준다. 도메인에 이름이 없어 "알꾼이"·"알꾼" 검색과 이어지게 한다(Google "사이트 이름")
const WEBSITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "알꾼이",
  alternateName: ["알꾼", "alkkuni"],
  url: "https://kuromi.click/",
};

export default function Home() {
  return (
    <main>
      <script
        type="application/ld+json"
        // 고정 값이지만 Next 문서대로 "<"를 이스케이프해 둔다
        dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_JSON_LD).replace(/</g, "\\u003c") }}
      />
      <div className="bg-brand-50">
        {/* PC(lg 이상)는 왼쪽 검색, 오른쪽 비교 맛보기. 폰·태블릿은 가운데 검색만(2026-12-08 사용자) */}
        <div className="mx-auto max-w-[1200px] px-6 py-14 text-center sm:py-24 lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:items-center lg:gap-12 lg:py-16 lg:text-left">
          <div className="flex min-w-0 flex-col items-center lg:items-start">
            {/* 폰에서 40px이면 "궁금하/세요?"처럼 단어 중간에서 끊겨 줄이고, 줄바꿈은 어절 단위(break-keep)로 */}
            <h1 className="text-[28px] font-extrabold tracking-tight break-keep text-balance text-ink sm:text-[40px]">어떤 영양제가 궁금하세요?</h1>
            <p className="mt-3 break-keep text-balance text-ink-muted">식약처 공공데이터로 성분과 함량을 한눈에 비교해 드려요</p>
            <div className="mt-8 w-full max-w-[660px] lg:max-w-none">
              <SearchBar size="hero" />
            </div>
            <SearchExamples className="mt-5 justify-center lg:justify-start" />
          </div>
          {/* ponytail: 폰에서도 서버는 맛보기를 그린 뒤 CSS로 숨긴다(캐시된 조회라 가벼움). 무거워지면 클라이언트에서 화면 폭을 보고 부른다 */}
          <div className="hidden lg:block">
            <Suspense fallback={<div className="h-72 rounded-card border border-line bg-white shadow-card" />}>
              <HeroPreview />
            </Suspense>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1200px] px-6 pt-10">
        <Shortcuts />
      </div>

      <section className="mx-auto w-full max-w-[1200px] px-6 py-14">
        {/* 6개를 한 번에 펼치면 두 줄로 길어져 한 줄(넓은 화면 3개)씩 넘겨 본다 */}
        <Carousel
          label="인기 성분"
          heading={
            <>
              <h2 className="text-2xl font-extrabold tracking-tight text-ink">인기 성분 비교</h2>
              {/* 제휴 링크가 순서에 영향을 주는 유일한 곳이라 정렬 기준을 밝힌다(백엔드 PLANNING.md "노출 순서·판매 필터" 예외) */}
              <p className="mt-1 text-ink-muted">많이 찾는 성분의 제품을 구매 링크가 있는 제품부터 보여 드려요.</p>
            </>
          }
        >
          <Suspense fallback={<Message>불러오는 중…</Message>}>
            <PopularCards />
          </Suspense>
        </Carousel>
        <p className="mt-3 text-xs break-keep text-ink-muted">{AFFILIATE_NOTICE}</p>
      </section>

      {/* 초안 1번 배치: 왼쪽 영양제 소식, 오른쪽 공식 데이터. 좁으면 위아래로 쌓인다 */}
      <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-start gap-6 px-6 pb-14">
        <News />
        <OfficialData />
      </div>

      <section className="mx-auto w-full max-w-[1200px] px-6 pb-20">
        <h2 className="text-2xl font-extrabold tracking-tight text-ink">사용자 후기</h2>
        <Reviews />
      </section>
    </main>
  );
}

// 첫 화면 비교 맛보기(PC만, DESIGN.md 8.1). 제품 사진은 구매 링크를 수동 등록한 제품에만 있어, 인기 성분 카드와 같은 순서
// (구매 링크 있는 제품부터)로 받아 사진 있는 제품 3개를 보여 준다. 정렬 기준과 제휴 고지를 칸 안에 밝힌다(2026-12-08 사용자: 사진 3개가 다 있는 성분)
const PREVIEW = "비타민 D";

async function HeroPreview() {
  await connection();
  const data = await loadPreview();
  // 실패해도 오른쪽 칸을 비워 두지 않는다(PC 그리드가 두 칸이라 검색만 왼쪽으로 쏠림). 탐색 화면으로 가는 칸만 남긴다
  if (!data)
    return (
      <section className="rounded-card border border-line bg-white p-6 shadow-search">
        <h2 className="text-lg font-extrabold text-ink">성분별 1일 함량 비교</h2>
        <p className="mt-1 text-sm break-keep text-ink-muted">성분을 고르면 제품마다 하루 함량을 나란히 볼 수 있어요</p>
        <Link href="/explore" className="mt-5 flex h-11 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white hover:bg-brand-800 hover:text-white">
          성분 비교 시작하기 →
        </Link>
      </section>
    );
  const { ing, rows, barMax, total } = data;
  return (
    <section aria-labelledby="preview-title" className="rounded-card border border-line bg-white p-6 shadow-search">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="preview-title" className="text-lg font-extrabold text-ink">
          {PREVIEW} 1일 함량 비교
        </h2>
        <span className="shrink-0 text-xs text-ink-muted">판매 추정 제품 {total.toLocaleString("ko-KR")}개 중</span>
      </div>
      <p className="mt-1 text-xs text-ink-muted">구매 링크가 있는 제품부터 보여 드려요</p>
      <ul className="mt-4 flex flex-col divide-y divide-line-soft">
        {rows.map(({ item, values }) => (
          <li key={item.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <FormIcon form={item.form} imageUrl={item.imageUrl} size={40} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <Link href={`/products/${item.id}`} className="truncate text-sm font-bold text-ink hover:text-brand-700 hover:underline">
                  {item.name}
                </Link>
                {/* 긴 제품명 옆에서 배지가 두 줄로 꺾이지 않게. 메인에는 배지 범례가 없어 설명을 펼칠 수 있게 둔다(DESIGN.md 7.3).
                    오류 의심 값은 함량 칸이 "검수 대기"를 달아 겹치지 않게 뺀다(DESIGN.md 7.3.1) */}
                <span className="flex shrink-0 gap-1.5 whitespace-nowrap">
                  <BasisBadge basisCheck={item.basisCheck} />
                  {item.parseStatus === "NEEDS_REVIEW" && !values.some((v) => v.exceedsUpperLimit) && <ReviewBadge />}
                  {item.exportOnly && <ExportBadge />}
                </span>
              </div>
              <div className="mt-1.5">
                <AmountCell values={values} ing={ing} barMax={barMax} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <Link href={`/explore?ingredient=${ing.id}`} className="mt-5 flex h-11 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white hover:bg-brand-800 hover:text-white">
        {PREVIEW} 제품 전체 비교하기 →
      </Link>
      <p className="mt-3 text-[11px] leading-relaxed break-keep text-ink-muted">{AFFILIATE_NOTICE}</p>
    </section>
  );
}

// 맛보기가 실패해도 검색 히어로는 그대로 쓸 수 있게 null(맛보기 칸만 빠짐). 장애를 알 수 있게 서버 로그는 남긴다
async function loadPreview() {
  try {
    const ing = (await getIngredients()).find((i) => i.name === PREVIEW);
    if (!ing) {
      console.error("메인 비교 맛보기: 사전에 없는 이름", PREVIEW);
      return null;
    }
    const res = await getExplore(`ingredient=${ing.id}&size=10&onSale=true`);
    if ("error" in res) {
      console.error("메인 비교 맛보기: 목록 조회 실패", res.error);
      return null;
    }
    // 사진 있는 제품을 앞에 두고, 3개가 안 되면 사진 없는 제품으로 채운다(받은 순서는 유지)
    const all = res.data.items;
    const items = [...all.filter((i) => i.imageUrl), ...all.filter((i) => !i.imageUrl)].slice(0, TOP);
    if (items.length === 0) return null;
    const rows = items.map((item) => ({ item, values: item.amounts.find((a) => a.ingredientId === ing.id)?.values ?? [] }));
    return { ing, rows, barMax: barMaxOf(rows.map((r) => r.values), ing), total: res.data.totalCount };
  } catch (e) {
    console.error("메인 비교 맛보기를 불러오지 못했습니다", e);
    return null;
  }
}

async function PopularCards() {
  // 요청 때 그린다. 빌드 때(prerender) 백엔드를 부르면 백엔드 없는 CI에서 빌드가 깨진다
  await connection();
  let dict: IngredientItem[];
  try {
    dict = await getIngredients();
  } catch (e) {
    // 메인 전체를 에러 화면으로 바꾸지 않는다(검색 히어로는 그대로 쓸 수 있게). 장애를 알 수 있게 서버 로그는 남긴다
    console.error("메인 인기 성분: 성분 사전을 불러오지 못했습니다", e);
    return <Message>인기 성분을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</Message>;
  }
  const ingredients = POPULAR.flatMap((name) => dict.filter((i) => i.name === name));
  // 사전 이름이 바뀌면 카드가 조용히 빠진다. 알아챌 수 있게 로그를 남긴다
  const missing = POPULAR.filter((name) => !ingredients.some((i) => i.name === name));
  if (missing.length > 0) console.error("메인 인기 성분: 사전에 없는 이름", missing);
  if (ingredients.length === 0) return <Message>인기 성분을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</Message>;
  const picked = pickTop(ingredients);

  return (
    // 한 화면에 폰 1개(옆 카드가 살짝 보여 넘길 수 있음을 알림), 중간 2개, 넓은 화면 3개. 간격 20px(gap-5)을 빼고 나눈다
    <ul className="flex gap-5">
      {ingredients.map((ing, i) => (
        <li
          key={ing.id}
          className="flex w-[85%] shrink-0 snap-start flex-col rounded-card border border-line bg-white p-5 shadow-card sm:w-[calc((100%-20px)/2)] lg:w-[calc((100%-40px)/3)]"
        >
          <h3 className="text-lg font-extrabold text-ink">{CARD_LABEL[ing.name] ?? ing.name}</h3>
          {/* 카드마다 경계를 둬 한 성분이 실패해도 나머지 카드는 보인다. 카드 i는 앞 카드(0~i)의 결과가 오면 그린다 */}
          <Suspense fallback={<p className="mt-4 flex-1 text-sm text-ink-muted">불러오는 중…</p>}>
            <TopProducts ing={ing} result={picked[i]} />
          </Suspense>
          <Link href={`/explore?ingredient=${ing.id}`} className="mt-4 self-start text-sm font-bold text-brand-700 hover:underline">
            {CARD_LABEL[ing.name] ?? ing.name} 제품 더 보기 →
          </Link>
        </li>
      ))}
    </ul>
  );
}

type CardResult = { items: ProductExploreItem[] } | { error: string };

// 카드 순서대로 앞 카드에 나온 제품을 건너뛰고 3개씩 고른다(복합제·종합비타민이 여러 카드에 같은 얼굴로 나오지 않게).
// 성분마다 TOP × 카드 수만큼 받아, 앞 카드가 모두 가져가도 3개가 남는다. 요청은 한꺼번에 보내고, 고르기만 카드 순서대로
// 이어 붙여 카드 i는 0~i번 응답만 기다린다. 돌려주는 프로미스는 실패하지 않는다(실패는 그 카드의 error)
function pickTop(ingredients: IngredientItem[]): Promise<CardResult>[] {
  const responses = ingredients.map((ing) =>
    // 구매 링크 있는 제품 먼저, 나머지는 판매 추정 제품 중 1일 함량 상위(백엔드 PLANNING.md "메인 인기 성분" 1, 2026-11-29). 살 수 없는 제품만 보이면 비교가 쓸모없다.
    // "더 보기"(/explore)는 전체 목록이라 쿼리가 달라 서버 캐시를 같이 쓰지 않는다. 실패를 바로 받아 두어 처리되지 않은 거부가 남지 않게 한다
    getExplore(`ingredient=${ing.id}&size=${TOP * POPULAR.length}&onSale=true`).then(
      (value) => ({ value }),
      (reason: unknown) => ({ reason }),
    ),
  );
  const seen = new Set<number>();
  let prev: Promise<unknown> = Promise.resolve();
  return ingredients.map((ing, i) => {
    const card = prev.then(async (): Promise<CardResult> => {
      const r = await responses[i];
      try {
        if ("reason" in r) throw r.reason;
        if ("error" in r.value) return { error: r.value.error.message };
        const items = r.value.data.items.filter((item) => !seen.has(item.id)).slice(0, TOP);
        items.forEach((item) => seen.add(item.id));
        return { items };
      } catch (e) {
        // 응답 모양이 다를 때도 이 카드만 실패로 보여 준다(메인 전체가 에러 화면으로 바뀌지 않게)
        console.error(`메인 인기 성분: ${ing.name} 목록을 불러오지 못했습니다`, e);
        return { error: "불러오지 못했어요." };
      }
    });
    prev = card;
    return card;
  });
}

async function TopProducts({ ing, result }: { ing: IngredientItem; result: Promise<CardResult> }) {
  const res = await result;
  if ("error" in res) return <p className="mt-4 flex-1 text-sm text-ink-muted">{res.error}</p>;
  const { items } = res;
  if (items.length === 0) return <p className="mt-4 flex-1 text-sm text-ink-muted">아직 제품이 없어요.</p>;
  const rows = items.map((item) => ({ item, values: item.amounts.find((a) => a.ingredientId === ing.id)?.values ?? [] }));
  // 막대는 이 카드 3개 중 최댓값 대비. 오류 의심·다른 단위 값은 빼고 센다(DESIGN.md 7.1)
  const barMax = barMaxOf(rows.map((r) => r.values), ing);

  return (
    <ol className="mt-4 flex flex-1 flex-col gap-4">
      {/* 순번(1·2·3)은 함량 순위처럼 읽혀 두지 않는다. 링크 있는 제품이 함량과 상관없이 먼저 온다 */}
      {rows.map(({ item, values }) => (
        <li key={item.id} className="flex gap-3">
          <FormIcon form={item.form} imageUrl={item.imageUrl} size={48} />
          <div className="min-w-0 flex-1">
            <BrandLabel brand={item.brand} name={item.name} />
            <Link href={`/products/${item.id}`} className="font-bold break-keep text-ink hover:text-brand-700 hover:underline">
              {item.name}
            </Link>
            <p className="mt-0.5 text-xs text-ink-muted">{productMeta({ manufacturer: item.manufacturer, form: item.form })}</p>
            {/* 함량 옆에 항상 표시 기준 배지(DESIGN.md 7.3). 메인에는 배지 범례가 없어 설명을 펼칠 수 있게 둔다(카드는 스크롤 상자가 아니라 잘리지 않음).
                오류 의심 값은 함량 칸이 "검수 대기"를 달아 겹치지 않게 뺀다 */}
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <BasisBadge basisCheck={item.basisCheck} />
              {item.parseStatus === "NEEDS_REVIEW" && !values.some((v) => v.exceedsUpperLimit) && <ReviewBadge />}
              {item.exportOnly && <ExportBadge />}
            </div>
            <div className="mt-2">
              <AmountCell values={values} ing={ing} barMax={barMax} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

// 초안 1번 바로가기 5칸. 기능이 없는 칸은 DESIGN.md 7.7 "준비 중"(점선 + 노랑 배지, 링크 없음).
// 기능이 생기면 href를 채운다(남은 것은 AI 도우미, API 뒤)
const SHORTCUTS: { title: string; desc: string; href?: string; tone: string; icon: React.ReactNode }[] = [
  {
    title: "성분 비교",
    desc: "함량을 나란히",
    href: "/explore",
    tone: "bg-brand-100 text-brand-700",
    icon: <path d="M5 7h14M5 12h10M5 17h6" />,
  },
  {
    // 성분을 몰라도 고민에서 시작하는 단계별 찾기(2026-11-30)
    title: "건강고민으로 찾기",
    desc: "고민 → 원료 → 형태",
    href: "/concern",
    tone: "bg-brand-100 text-brand-700",
    icon: (
      <>
        <circle cx="11" cy="11" r="6" />
        <path d="M20 20l-4.5-4.5M11 8.5v5M8.5 11h5" />
      </>
    ),
  },
  {
    title: "내 서랍",
    desc: "먹는 영양제 모아보기",
    href: "/my/drawer",
    tone: "bg-ok-bg text-ok-fg",
    icon: (
      <>
        <rect x="4" y="5" width="16" height="14" rx="2" />
        <path d="M4 12h16M10 15.5h4" />
      </>
    ),
  },
  {
    title: "회수 알림",
    desc: "이메일로 바로",
    href: "/my/alerts",
    tone: "bg-recall-bg text-recall-icon",
    icon: <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4" />,
  },
  {
    title: "AI 도우미에게 묻기",
    desc: "모르는 성분 질문",
    tone: "bg-warn-bg text-warn-fg",
    icon: <path d="M4 5h16v11H9l-5 4zM9 10.5h.01M12 10.5h.01M15 10.5h.01" />,
  },
];

function Shortcuts() {
  // 5칸(2026-11-30 건강고민 추가)이 넓은 화면 한 줄에 들어가게 최소 폭을 줄이고, 좁은 칸에서 제목이 글자 중간에서 끊기지 않게 낱말 단위로 줄바꿈한다
  return (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
      {SHORTCUTS.map((s) => {
        const body = (
          <>
            <span aria-hidden="true" className={`grid size-12 shrink-0 place-items-center rounded-[14px] ${s.tone}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5">
                {s.icon}
              </svg>
            </span>
            <span className="min-w-0 break-keep">
              <span className="block font-bold text-ink">{s.title}</span>
              <span className="mt-0.5 block text-sm text-ink-muted">{s.desc}</span>
            </span>
          </>
        );
        return (
          <li key={s.title}>
            {s.href ? (
              <Link href={s.href} className="flex h-full items-center gap-3 rounded-card border border-line bg-white p-4 shadow-card hover:border-brand-500">
                {body}
              </Link>
            ) : (
              // 누를 수 없는 칸. 링크가 아니라 키보드 초점도 받지 않는다
              <div className="relative flex h-full items-center gap-3 rounded-card border-2 border-dashed border-line bg-white p-4">
                {body}
                {/* 제목과 겹치지 않게 카드 위 테두리에 걸쳐 둔다(5칸이 되며 칸이 좁아졌다, 2026-11-30) */}
                <span className="absolute -top-2.5 right-3 rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-bold text-warn-fg">준비 중</span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// 초안 1번 "영양제 소식"(회수·공지·기사). 지금은 식약처 건강기능식품 회수만 최신 4건. 공지·기사는 데이터 출처가 정해진 뒤
function News() {
  return (
    <section className="min-w-0 flex-[999_1_480px]">
      <div className="flex items-end justify-between gap-2">
        <h2 className="text-2xl font-extrabold tracking-tight text-ink">영양제 소식</h2>
        <Link href="/news" className="text-sm font-bold text-brand-700 hover:underline">
          더 보기
        </Link>
      </div>
      <div className="mt-4">
        <Suspense fallback={<Message>불러오는 중…</Message>}>
          <LatestNews />
        </Suspense>
      </div>
    </section>
  );
}

async function LatestNews() {
  // 요청 때 그린다. 빌드 때(prerender) 백엔드를 부르면 백엔드 없는 CI에서 빌드가 깨진다
  await connection();
  let res;
  try {
    res = await getNews(0, NEWS_COUNT);
  } catch (e) {
    // 메인 전체를 에러 화면으로 바꾸지 않는다(인기 성분과 같음)
    console.error("메인 영양제 소식을 불러오지 못했습니다", e);
    return <Message>소식을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</Message>;
  }
  if ("error" in res) return <Message>{res.error.message}</Message>;
  if (res.data.items.length === 0) return <Message>아직 소식이 없어요.</Message>;
  return <NewsList items={res.data.items} />;
}

// 초안 1번 "공식 데이터로 만들어요"(DESIGN.md 5번: 수록 제품 수 · 매일 갱신 · 기준일 · 출처 표기).
// 숫자 두 칸은 통계 API에서 받는다. 불러오는 동안은 "—"로 네 칸 자리를 잡아 칸 수·순서가 바뀌지 않게 하고(레이아웃 밀림),
// 실패·null이면 그 칸만 뺀다
function OfficialData() {
  return (
    <section className="flex-[1_1_340px] rounded-panel bg-brand-50 p-6">
      <h2 className="text-xl font-extrabold tracking-tight text-ink">공식 데이터로 만들어요</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">식품의약품안전처 식품안전나라 공공데이터를 그대로 옮겨 보여드려요.</p>
      <Suspense fallback={<StatCards productCount="—" dataDate="—" />}>
        <LiveStatCards />
      </Suspense>
    </section>
  );
}

async function LiveStatCards() {
  const stats = await getStatsOrNull();
  return <StatCards productCount={stats?.productCount.toLocaleString("ko-KR")} dataDate={stats?.dataDate ? splitDate(formatDate(stats.dataDate)) : undefined} />;
}

// "2026.11.06"은 폰에서 칸보다 넓다. 칸이 좁을 때만 연도 뒤에서 줄을 바꾼다
function splitDate(d: string) {
  const i = d.indexOf(".") + 1;
  return (
    <>
      {d.slice(0, i)}
      <wbr />
      {d.slice(i)}
    </>
  );
}

// 값이 undefined인 칸은 그리지 않는다
function StatCards({ productCount, dataDate }: { productCount?: React.ReactNode; dataDate?: React.ReactNode }) {
  return (
    <dl className="mt-5 grid grid-cols-2 gap-3">
      {productCount !== undefined && <StatCard value={productCount} label="수록 제품" />}
      <StatCard value="매일" label="데이터 갱신" />
      {dataDate !== undefined && <StatCard value={dataDate} label="데이터 기준일" />}
      <StatCard value="식약처" label="모든 화면에 출처 표기" />
    </dl>
  );
}

function StatCard({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col-reverse justify-end rounded-card bg-white px-5 py-4">
      <dt className="mt-1 text-sm text-ink-muted">{label}</dt>
      <dd className="text-2xl font-extrabold text-brand-700">{value}</dd>
    </div>
  );
}

// 후기 API가 없어 준비 중 칸(DESIGN.md 7.7: 점선 테두리 + 노랑 "준비 중" 배지 + disabled)
function Reviews() {
  return (
    <div className="mt-6 flex flex-col items-center rounded-card border-2 border-dashed border-line px-6 py-12 text-center">
      <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-surface text-ink-muted">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="size-5">
          <path d="M4 5h16v11H9l-5 4z" />
        </svg>
      </span>
      <span className="mt-4 rounded-full bg-warn-bg px-2.5 py-1 text-xs font-bold text-warn-fg">준비 중</span>
      <p className="mt-3 font-bold text-ink">후기 기능을 준비하고 있어요</p>
      <p className="mt-1 text-sm text-ink-muted">알꾼이를 써 본 이야기를 곧 남길 수 있어요</p>
      <button
        type="button"
        disabled
        className="mt-5 h-10 cursor-not-allowed rounded-full border border-line px-5 text-sm font-bold text-ink-muted"
      >
        첫 후기 남기기
      </button>
    </div>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return <p className="my-6 text-center text-ink-muted">{children}</p>;
}
