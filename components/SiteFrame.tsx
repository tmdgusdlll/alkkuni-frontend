import Link from "next/link";

import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { getStatsOrNull } from "@/lib/queries";
import { AccountMenu } from "./AccountMenu";
import { MainNav, NavLinks } from "./MainNav";

// 초안 1번 헤더: 로고 · 메뉴 │ 검색(MainNav가 함께 그림) · 로그인/아바타
export function SiteHeader() {
  return (
    <header className="border-b border-line bg-white">
      {/* 폰(640px 미만)에서는 로그인 버튼까지 한 줄에 들어가지 않아(360px에서 70px 넘침) 메뉴를 둘째 줄로 내린다(DESIGN.md 6.2 줄바꿈). MainNav의 nav가 order-last */}
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-3 gap-y-1 px-6 pt-3 pb-1 sm:h-16 sm:flex-nowrap sm:gap-x-6 sm:py-0">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-xl font-extrabold tracking-tight text-ink hover:text-ink">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-[10px] bg-brand-100 text-brand-700">
            {/* 알약 아이콘 */}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-[18px]">
              <rect x="2.5" y="8" width="19" height="8" rx="4" transform="rotate(-45 12 12)" />
              <path d="m9.2 9.2 5.6 5.6" />
            </svg>
          </span>
          알꾼이
        </Link>
        <Suspense fallback={<NavLinks pathname={null} />}>
          <MainNav />
        </Suspense>
        <AccountMenu />
      </div>
    </header>
  );
}

// 출처 표시는 공공데이터 이용 조건이라 모든 화면에 둔다. 기준일은 통계 API에서 받고, 못 받으면 그 줄만 숨긴다
export function SiteFooter() {
  return (
    <footer className="mt-auto bg-surface-gray">
      <div className="mx-auto max-w-[1200px] px-6 py-8 text-sm text-ink-muted">
        <p className="font-bold text-ink">알꾼이</p>
        <p className="mt-2">데이터 출처: 식품의약품안전처 식품안전나라</p>
        <Suspense>
          <FooterDataDate />
        </Suspense>
        <p>알꾼이는 의학적 진단이나 처방을 대신하지 않아요.</p>
        {/* 처리방침은 다른 링크보다 눈에 띄게 둔다(개인정보 처리방침 작성지침 권고) */}
        <p className="mt-3 flex gap-4">
          <Link href="/terms" className="text-ink-soft hover:text-ink">
            이용약관
          </Link>
          <Link href="/privacy" className="font-bold text-ink hover:text-ink">
            개인정보처리방침
          </Link>
        </p>
      </div>
    </footer>
  );
}

async function FooterDataDate() {
  const dataDate = (await getStatsOrNull())?.dataDate;
  return dataDate ? <p>기준일 {formatDate(dataDate)}</p> : null;
}
