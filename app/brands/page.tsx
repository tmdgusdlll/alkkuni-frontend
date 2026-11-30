import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getBrands } from "@/lib/queries";
import type { BrandItem } from "@/types/api";

export const metadata: Metadata = {
  title: "브랜드",
  description: "브랜드별 건강기능식품을 찾아보세요",
};

export default function BrandsPage() {
  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-8">
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">브랜드로 찾기</h1>
      {/* 브랜드는 제품명 앞 표기로만 묶여(백엔드 브랜드 사전) 이름에 브랜드가 없는 제품은 빠진다. 개수가 전부로 읽히지 않게 적는다 */}
      <p className="mt-1 text-sm text-ink-muted">
        브랜드를 누르면 그 브랜드 제품을 검색해요. 제품 수는 제품명에 브랜드가 적힌 국내용 제품만 센 값이라 실제보다 적을 수 있어요.
      </p>
      <Suspense fallback={<p className="mt-10 text-center text-ink-muted">불러오는 중…</p>}>
        <BrandList />
      </Suspense>
    </main>
  );
}

const TOP = 8;

async function BrandList() {
  // 요청 때 그린다. 빌드 때 백엔드를 부르면 백엔드 없는 CI에서 빌드가 깨진다(메인 PopularCards와 같음). 실패하면 error.tsx
  await connection();
  const brands = await getBrands();
  const groups = groupByInitial(brands);
  // 링크·제휴와 상관없이 국내용 제품 수로만 고른다(REVIEW.md 신뢰). 판매량 순위로 읽히지 않게 문구를 단다
  const top = [...brands].sort((a, b) => b.domesticCount - a.domesticCount).slice(0, TOP);

  return (
    // 시안 D(2026-11-30): 넓은 화면은 왼쪽 세로 초성표, 폰은 위 가로 띠
    <div className="mt-7 grid items-start gap-3 md:grid-cols-[112px_1fr] md:gap-9">
      <nav
        aria-label="초성"
        className="sticky top-0 z-10 -mx-6 overflow-x-auto border-b border-line bg-white px-6 py-2 md:top-6 md:mx-0 md:rounded-card md:border md:px-2 md:py-2.5"
      >
        <ol className="flex gap-1 md:flex-col md:gap-0.5">
          {groups.map(([key, list]) => (
            // 폰 가로 띠에서 칸이 줄어 "A-Z"가 두 줄로 꺾이지 않게
            <li key={key} className="shrink-0">
              <a
                href={`#brand-${key}`}
                className="flex items-center justify-between rounded-xl px-3 py-1.5 font-bold text-ink-soft hover:bg-surface hover:text-brand-700"
              >
                <Initial>{key}</Initial>
                <small className="hidden text-[11px] font-semibold text-ink-muted md:inline">{list.length}</small>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div>
        <section aria-labelledby="brand-top-h" className="-mx-6 bg-brand-50 p-4 md:mx-0 md:rounded-panel md:p-5">
          <h2 id="brand-top-h" className="font-extrabold text-ink">
            제품이 많은 브랜드
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">알꾼이에 등록된 국내용 제품 수 순서예요. 판매량 순위가 아니에요.</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
            {top.map((b) => (
              <li key={b.id}>
                <Link href={searchHref(b)} className="flex h-full items-center gap-2.5 rounded-tile border border-transparent bg-white px-3 py-2.5 hover:border-brand-500">
                  <BrandLogo name={b.name} size="size-10" />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold break-keep text-ink">{b.name}</span>
                    <span className="block text-[13px] font-extrabold text-brand-700">{b.domesticCount.toLocaleString()}개</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {groups.map(([key, list]) => (
          <section key={key} id={`brand-${key}`} aria-labelledby={`brand-${key}-h`} className="scroll-mt-16 border-line-soft py-6 [&+&]:border-t md:scroll-mt-6">
            <h2 id={`brand-${key}-h`} className="flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-brand-700">
                <Initial>{key}</Initial>
              </span>
              <span className="text-[13px] font-semibold text-ink-muted">{list.length}개 브랜드</span>
            </h2>
            {/* 폰(390px)에서 두 칸 */}
            <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))] sm:gap-2.5">
              {list.map((b) => (
                <li key={b.id}>
                  <Link
                    href={searchHref(b)}
                    className="flex h-full flex-col items-start gap-2 rounded-tile border border-line bg-white p-3 hover:border-brand-500 sm:flex-row sm:items-center sm:gap-3"
                  >
                    <BrandLogo name={b.name} size="size-11" />
                    <span className="min-w-0">
                      <span className="block font-bold break-keep text-ink">{b.name}</span>
                      <span className="block text-[13px] text-ink-muted">
                        {b.domesticCount > 0 ? `제품 ${b.domesticCount.toLocaleString()}개` : "수출용만"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function searchHref(b: BrandItem) {
  return `/search?${new URLSearchParams({ q: b.name })}`;
}

// 브랜드 로고 자리. 아직 로고 데이터가 없어 첫 글자를 연하게 둔다(로고가 생기면 여기서 이미지로)
function BrandLogo({ name, size }: { name: string; size: string }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-tile border border-line bg-surface text-base font-extrabold text-ink-muted/50 ${size}`}>
      {name.trim()[0]}
    </span>
  );
}

// Pretendard의 호환 자모(ㄱ·ㄴ)는 글자보다 작게 그려져 한 단계 키운다. A-Z·기타는 그대로
function Initial({ children }: { children: string }) {
  return <span className={children.length === 1 ? "text-[1.3em] leading-none" : ""}>{children}</span>;
}

// 한글 초성 19자 중 쌍자음은 예사소리 묶음에 넣는다(ㄲ → ㄱ)
const INITIALS = ["ㄱ", "ㄱ", "ㄴ", "ㄷ", "ㄷ", "ㄹ", "ㅁ", "ㅂ", "ㅂ", "ㅅ", "ㅅ", "ㅇ", "ㅈ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

// 이름 첫 글자로 묶는다: 한글은 초성, 영문은 A-Z, 나머지(숫자 등)는 "기타". 한글 → A-Z → 기타 순, 묶음 안은 가나다순
function initialOf(name: string) {
  const c = name.trim().charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return INITIALS[Math.floor((c - 0xac00) / 588)];
  if (/[a-z]/i.test(name.trim()[0] ?? "")) return "A-Z";
  return "기타";
}

function groupByInitial(brands: BrandItem[]) {
  const order = [...new Set(INITIALS), "A-Z", "기타"];
  const groups = new Map<string, BrandItem[]>();
  for (const b of [...brands].sort((x, y) => x.name.localeCompare(y.name, "ko"))) {
    const key = initialOf(b.name);
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  return [...groups].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
}
