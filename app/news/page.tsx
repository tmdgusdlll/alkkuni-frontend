import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NewsTimeline } from "@/components/NewsTimeline";
import { Pagination } from "@/components/Pagination";
import { getNews } from "@/lib/queries";

export const metadata: Metadata = {
  title: "영양제 소식",
  description: "식약처가 알린 건강기능식품 회수 소식을 최신순으로 모아 보여드려요",
  // ?page=N이 같은 제목으로 따로 색인되지 않게 첫 쪽으로 묶는다
  alternates: { canonical: "/news" },
};

// 검색·등급 거르기가 한 페이지 안에서만 되어, 전체가 한 페이지에 들어오게 한다(2026-12-09 운영 33건). 넘으면 페이지가 생긴다
const PAGE_SIZE = 50;
// 백엔드 page 상한(NewsController MAX_PAGE)
const MAX_PAGE = 500;

// searchParams는 요청 때만 알 수 있어 Suspense 안에서 읽는다(cacheComponents). 바깥 틀은 미리 만들어진다
export default function NewsPage(props: PageProps<"/news">) {
  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-8">
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">영양제 소식</h1>
      <p className="mt-1 text-sm break-keep text-ink-muted">식약처가 알린 건강기능식품 회수 소식이에요. 회수는 적힌 소비기한의 제품만 해당될 수 있어요.</p>
      <Suspense fallback={<p className="mt-10 text-center text-ink-muted">불러오는 중…</p>}>
        <NewsContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function NewsContent({ searchParams }: { searchParams: PageProps<"/news">["searchParams"] }) {
  const raw = (await searchParams).page;
  const parsed = Number.parseInt((Array.isArray(raw) ? raw[0] : raw) ?? "", 10);
  const page = Number.isInteger(parsed) && parsed >= 0 ? Math.min(parsed, MAX_PAGE) : 0;

  return (
    // key가 바뀌면 새 경계라 페이지 이동 때도 이전 목록 대신 "불러오는 중"을 보여준다(검색과 같음)
    <Suspense key={page} fallback={<p className="mt-10 text-center text-ink-muted">불러오는 중…</p>}>
      <NewsPageList page={page} />
    </Suspense>
  );
}

async function NewsPageList({ page }: { page: number }) {
  const res = await getNews(page, PAGE_SIZE);
  if ("error" in res) return <p role="alert" className="mt-10 text-center text-ink-muted">{res.error.message}</p>;
  const { totalCount, items } = res.data;
  const lastPage = Math.min(Math.ceil(totalCount / PAGE_SIZE) - 1, MAX_PAGE);

  if (items.length === 0) {
    return (
      <p className="mt-10 text-center text-ink-muted">
        {totalCount === 0 ? (
          "아직 소식이 없어요."
        ) : (
          // 주소창에 큰 page를 넣은 경우
          <Link href="/news" className="font-bold text-brand-700">
            첫 페이지로
          </Link>
        )}
      </p>
    );
  }

  return (
    <>
      <NewsTimeline items={items} totalCount={totalCount} />
      <Pagination page={page} lastPage={lastPage} href={(p) => (p > 0 ? `/news?page=${p}` : "/news")} />
    </>
  );
}
