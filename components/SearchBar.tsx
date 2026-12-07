import Link from "next/link";

// 서버 컴포넌트. 폼 제출이 /search?q=로 이동만 하므로 클라이언트 코드가 필요 없다
export function SearchBar({ defaultValue, size = "compact" }: { defaultValue?: string; size?: "hero" | "compact" }) {
  const hero = size === "hero";
  return (
    <form
      action="/search"
      role="search"
      className={`flex w-full items-center gap-2 rounded-full bg-white pl-5 pr-1.5 ${
        hero ? "h-[68px] border-2 border-brand-500 shadow-search" : "h-12 border border-line"
      }`}
    >
      <label htmlFor={`q-${size}`} className="sr-only">
        검색어
      </label>
      <input
        id={`q-${size}`}
        name="q"
        type="search"
        defaultValue={defaultValue}
        required
        // 백엔드 최소 길이(ProductSearchService TEXT_MIN_LENGTH)와 맞춘다
        minLength={2}
        maxLength={100}
        placeholder="제품명이나 성분을 검색해 보세요 (예: 비타민C, 아연)"
        className={`min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-muted ${hero ? "text-lg" : "text-[15px]"}`}
      />
      <button
        type="submit"
        className={`shrink-0 rounded-full bg-brand-700 font-bold text-white hover:bg-brand-800 ${
          hero ? "h-[52px] px-7" : "h-9 px-5 text-sm"
        }`}
      >
        검색
      </button>
    </form>
  );
}

// 검색 예시 칩(초안 1번 그대로). 메인 "인기 성분 비교"(POPULAR)와 다른 목록이라 '인기 성분'이라 부르지 않는다
// ("추천"은 DESIGN.md 금지어). 검색어로 넘겨 성분명·제품명 어느 쪽이든 찾게 한다(오메가3·유산균은 사전 성분명이 아님)
const EXAMPLES = ["비타민D", "마그네슘", "오메가3", "루테인", "유산균"];

// 메인 히어로와 검색어 없는 /search 화면이 같이 쓴다
export function SearchExamples({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span className="text-sm font-bold text-ink-soft">검색 예시</span>
      {EXAMPLES.map((q) => (
        <Link
          key={q}
          href={`/search?${new URLSearchParams({ q })}`}
          className="inline-flex h-9 items-center rounded-full border border-brand-200 bg-white px-4 text-sm text-ink-soft hover:border-brand-500 hover:text-brand-700"
        >
          # {q}
        </Link>
      ))}
    </div>
  );
}
