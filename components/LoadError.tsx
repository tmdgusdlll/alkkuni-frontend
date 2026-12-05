"use client"; // error.tsx에서 쓰고 retry를 버튼에 건다

// 백엔드가 꺼져 있거나 5xx일 때(lib/api.ts가 던진 예외) 각 화면의 error.tsx가 이걸 그린다
export function LoadError({ title, retry }: { title: string; retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-24 text-center">
      {/* 스트리밍이 먼저 시작돼 상태는 200으로 나간다. 이 화면이 제품 페이지로 색인되지 않게 막는다(React가 head로 올림).
          브라우저에서 그려지는 화면이라 JS를 실행하는 수집기(Googlebot)만 본다 */}
      <meta name="robots" content="noindex" />
      <p className="text-lg font-bold text-ink">{title}</p>
      <p className="mt-2 text-ink-muted">잠시 후 다시 시도해 주세요.</p>
      <button
        type="button"
        onClick={retry}
        className="mt-6 rounded-full border border-brand-500 px-5 py-2 font-bold text-brand-700"
      >
        다시 시도
      </button>
    </main>
  );
}
