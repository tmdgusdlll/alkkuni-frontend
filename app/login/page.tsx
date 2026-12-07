import type { Metadata } from "next";
import { LoginCard } from "@/components/LoginCard";

// 검색 결과에 로그인 화면이 뜰 이유가 없어 이 페이지만 noindex
export const metadata: Metadata = {
  title: "로그인",
  description: "카카오·네이버·Google 계정으로 알꾼이에 로그인해요",
  robots: { index: false, follow: false },
};

// 시안(2026-12-06 사용자 확정): 왼쪽 안내 + 오른쪽 로그인 카드 2단. 폰에서는 카드가 위로 온다
export default function LoginPage() {
  return (
    <main className="mx-auto grid w-full max-w-[1000px] items-start gap-6 px-6 py-10 md:grid-cols-2 md:gap-10 md:py-16">
      <section className="order-2 rounded-2xl bg-brand-50 p-6 sm:p-8 md:order-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">로그인하고 내 영양제를 챙겨요</h1>
        <p className="mt-2 text-ink-soft">검색과 성분 비교는 로그인 없이 쓸 수 있어요.</p>
        <ul className="mt-6 space-y-4">
          {/* "준비 중" 배지는 기능이 열리면 뺀다(docs/PROGRESS.md "준비 중 문구 걷기") */}
          {/* 아이콘·색은 메인 바로가기(app/page.tsx SHORTCUTS)와 같다 */}
          <Benefit
            tone="bg-ok-bg text-ok-fg"
            icon={
              <>
                <rect x="4" y="5" width="16" height="14" rx="2" />
                <path d="M4 12h16M10 15.5h4" />
              </>
            }
            title="내 서랍"
            desc="먹고 있는 영양제를 담아 두고 한곳에서 봐요."
            ready
          />
          <Benefit
            tone="bg-recall-bg text-recall-icon"
            icon={<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4" />}
            title="회수 알림"
            desc="담아 둔 제품이 회수되면 바로 알려 드려요."
          />
        </ul>
      </section>
      <div className="order-1 md:order-2">
        <LoginCard />
      </div>
    </main>
  );
}

function Benefit({ tone, icon, title, desc, ready }: { tone: string; icon: React.ReactNode; title: string; desc: string; ready?: boolean }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-[14px] ${tone}`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5">
          {icon}
        </svg>
      </span>
      <div>
        <p className="flex items-center gap-2 font-bold text-ink">
          {title}
          {!ready && <span className="rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-bold text-warn-fg">준비 중</span>}
        </p>
        <p className="mt-0.5 text-sm text-ink-muted">{desc}</p>
      </div>
    </li>
  );
}
