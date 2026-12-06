"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Me } from "@/types/api";

// 헤더 오른쪽 로그인 버튼 / 프로필 아바타(DESIGN.md 6.3).
// 로그인 여부는 브라우저에서 GET /api/me로 본다. 세션 쿠키가 브라우저에만 있어 Next 서버에서는 알 수 없다(노션 "로그인과 세션" → "프론트와의 약속").
// 이 호출이 XSRF-TOKEN 쿠키도 만들어 로그아웃(POST)에 쓴다
export function AccountMenu() {
  // undefined: 확인 중, null: 비로그인
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  useEffect(() => {
    // 5xx·시간 초과는 비로그인처럼 보여준다. 헤더 때문에 화면 전체를 오류로 만들지 않는다
    api<Me>("/api/me")
      .then((res) => setMe("data" in res ? res.data : null))
      .catch(() => setMe(null));
  }, []);

  // 확인 중에는 같은 로그인 버튼을 안 보이게 그려 자리를 잡는다. 방문자 대부분이 비로그인이라 검색 아이콘이 밀리지 않게 한다
  if (me === undefined) {
    return (
      <span aria-hidden="true" className={`${LOGIN_BUTTON} invisible`}>
        로그인
      </span>
    );
  }

  if (me === null) {
    return (
      <Link href="/login" className={`${LOGIN_BUTTON} hover:bg-brand-800 hover:text-white`}>
        로그인
      </Link>
    );
  }

  async function logout() {
    // 쓰기 요청은 XSRF-TOKEN 쿠키 값을 X-XSRF-TOKEN 헤더로 돌려보낸다(이중 제출)
    const token = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1];
    const res = await fetch("/api/auth/logout", {
      method: "POST",
      headers: token ? { "X-XSRF-TOKEN": decodeURIComponent(token) } : {},
    }).catch(() => null);
    if (res?.ok) return setMe(null);
    // 다른 탭에서 이미 로그아웃했으면 토큰 쿠키가 지워져 403이 온다. 실제로 로그아웃 상태면 그대로 비로그인으로 바꾼다
    const still = await api<Me>("/api/me").catch(() => null);
    if (still && !("data" in still)) setMe(null);
    else alert("로그아웃하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }

  const name = me.nickname ?? "회원";
  return (
    <>
      <button
        type="button"
        popoverTarget="account-menu"
        aria-label={`${name} 계정 메뉴`}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-lime-bg font-bold text-lime-fg hover:ring-2 hover:ring-lime-fg/30"
      >
        {/* 첫 글자는 코드 포인트로 자른다. slice(0, 1)은 이모지(서로게이트 쌍)를 반으로 잘라 깨진다 */}
        {[...name][0]}
      </button>
      {/* 브라우저 기본 popover: 바깥 클릭·Esc로 닫힌다. 맨 위 층에 그려져 위치는 헤더(높이 64px, 본문 1200px) 오른쪽 끝에 맞춘다 */}
      <div
        id="account-menu"
        popover="auto"
        style={{ inset: "60px max(1.5rem, calc((100% - 1200px) / 2 + 1.5rem)) auto auto" }}
        className="absolute m-0 w-60 rounded-xl border border-line bg-white p-2 text-ink shadow-lg"
      >
        <p className="truncate px-3 pt-2 font-bold">{name}</p>
        {me.email && <p className="truncate px-3 text-sm text-ink-muted">{me.email}</p>}
        <hr className="my-2 border-line-soft" />
        <button type="button" onClick={logout} className="w-full rounded-lg px-3 py-2 text-left text-ink-soft hover:bg-surface hover:text-ink">
          로그아웃
        </button>
      </div>
    </>
  );
}

const LOGIN_BUTTON = "shrink-0 rounded-full bg-brand-700 px-3.5 py-2 text-sm font-bold whitespace-nowrap text-white";
