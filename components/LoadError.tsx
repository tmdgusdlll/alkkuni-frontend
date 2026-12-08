"use client"; // retry를 버튼에 건다. error.tsx·catchError 대체 화면·DrawerView에서 쓴다

import Link from "next/link";
import { catchError, type ErrorInfo } from "next/error";
import { usePathname } from "next/navigation";

// 다시 시도가 계속 실패해도 막히지 않게 다른 데이터로 찾는 길을 준다. 지금 화면으로 가는 링크는 뺀다
const DETOURS = [
  { href: "/concern", label: "건강고민으로 찾기" },
  { href: "/explore", label: "성분 비교로 가기" },
];

// 백엔드가 꺼져 있거나 5xx일 때(lib/api.ts가 던진 예외) 각 화면의 error.tsx가 이걸 그린다.
// inline이면 화면 전체 대신 결과 영역 자리에 그린다(InlineLoadError)
// compact는 작은 칸(목록 위 제품 검색, 비교 칸)용. 백엔드가 꺼지면 여러 칸이 한꺼번에 실패해 다른 길 링크·큰 여백은 목록 자리 하나에만 둔다
export function LoadError({ title, retry, inline, compact }: { title: string; retry: () => void; inline?: boolean; compact?: boolean }) {
  const pathname = usePathname();
  if (compact) {
    return (
      <div role="alert" className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-card bg-brand-50 px-4 py-4 text-center text-sm">
        <p className="font-bold break-words break-keep text-ink">{title}</p>
        <button type="button" onClick={retry} className="font-bold text-brand-700 underline-offset-2 hover:underline">
          다시 시도
        </button>
      </div>
    );
  }
  const body = (
    <>
      {/* 스트리밍이 먼저 시작돼 상태는 200으로 나간다. 이 화면이 제품 페이지로 색인되지 않게 막는다(React가 head로 올림).
          브라우저에서 그려지는 화면이라 JS를 실행하는 수집기(Googlebot)만 본다. 작은 칸(compact)만 실패하면 화면 주 내용은 있어 넣지 않는다 */}
      <meta name="robots" content="noindex" />
      <p className="text-lg font-bold break-words break-keep text-ink">{title}</p>
      <p className="mt-2 break-keep text-ink-muted">잠시 후 다시 시도하거나, 다른 방법으로 찾아 보세요.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={retry}
          className="h-11 rounded-full bg-brand-700 px-5 font-bold text-white hover:bg-brand-800"
        >
          다시 시도
        </button>
        {DETOURS.filter((d) => d.href !== pathname).map((d) => (
          <Link
            key={d.href}
            href={d.href}
            className="inline-flex h-11 items-center rounded-full border border-brand-500 bg-white px-5 font-bold text-brand-700 hover:bg-brand-50"
          >
            {d.label}
          </Link>
        ))}
      </div>
    </>
  );

  if (inline) {
    return (
      <div role="alert" className="mt-10 rounded-panel bg-brand-50 px-6 py-12 text-center">
        {body}
      </div>
    );
  }
  return <main className="mx-auto w-full max-w-[1200px] px-6 py-24 text-center">{body}</main>;
}

// 화면 일부(검색 결과, 목록)만 감싸는 에러 경계. 실패해도 검색창·필터·비교 칸은 그대로 남는다.
// catchError는 redirect()·notFound()를 잡지 않는다. retry는 페이지를 다시 받아(router.refresh) 이 경계 안을 다시 그리고, 경계 밖 클라이언트 상태는 그대로 둔다.
// 오류 상태는 key나 경로가 바뀔 때만 풀린다. 그래서 쓰는 곳마다 그 칸의 조건을 key로 준다
export const InlineLoadError = catchError(function Fallback(
  { title, compact }: { title: string; compact?: boolean },
  { retry }: ErrorInfo,
) {
  return <LoadError title={title} retry={retry} inline compact={compact} />;
});
