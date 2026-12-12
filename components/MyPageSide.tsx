import Link from "next/link";
import type { Me } from "@/types/api";

const MENU = [
  { key: "drawer", label: "내 서랍", href: "/my/drawer" },
  { key: "alerts", label: "알림 설정", href: "/my/alerts" },
] as const;

export const PROVIDER = {
  KAKAO: { label: "카카오", mark: "K", tone: "bg-[#FEE500] text-black/85" },
  NAVER: { label: "네이버", mark: "N", tone: "bg-[#03C75A] text-white" },
  GOOGLE: { label: "Google", mark: "G", tone: "border border-line bg-white text-ink" },
};

// 마이페이지 왼쪽 프로필·메뉴(내 서랍, 알림 설정). 계정 관리는 헤더 아바타 메뉴에 있다(2026-12-07 사용자)
export function MyPageSide({ me, active }: { me: Me; active: "drawer" | "alerts" }) {
  const name = me.nickname ?? "회원";
  const provider = me.provider && PROVIDER[me.provider];
  return (
    <aside className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-card bg-surface p-5">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-lime-bg text-lg font-bold text-lime-fg">
          {[...name][0]}
        </span>
        <div className="min-w-0">
          <p className="truncate font-bold text-ink">{name}</p>
          {/* 제공자별로 따로 가입돼 다른 제공자로 들어오면 서랍이 비어 보여 알려 준다 */}
          {provider && (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-muted">
              <span aria-hidden="true" className={`grid size-4 place-items-center rounded-full text-[10px] font-extrabold ${provider.tone}`}>
                {provider.mark}
              </span>
              {provider.label} 로그인
            </p>
          )}
        </div>
      </div>
      <nav aria-label="마이페이지" className="flex flex-col gap-1 text-[15px]">
        {MENU.map((m) =>
          m.key === active ? (
            <span key={m.key} aria-current="page" className="rounded-xl bg-brand-50 px-4 py-3 font-bold text-brand-700">
              {m.label}
            </span>
          ) : (
            <Link key={m.key} href={m.href} className="rounded-xl px-4 py-3 text-ink-soft hover:bg-surface hover:text-ink">
              {m.label}
            </Link>
          ),
        )}
      </nav>
    </aside>
  );
}

// 확정 전 주소의 출처 안내("카카오 계정 이메일이에요")
export function providerEmailNote(me: Me) {
  return `${me.provider ? PROVIDER[me.provider].label : "로그인한"} 계정 이메일이에요.`;
}
