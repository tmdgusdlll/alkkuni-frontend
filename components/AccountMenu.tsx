"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { xsrfHeaders } from "@/lib/session";
import type { Me } from "@/types/api";

// 헤더 오른쪽 로그인 버튼 / 프로필 아바타(DESIGN.md 6.3).
// 로그인 여부는 브라우저에서 GET /api/me로 본다. 세션 쿠키가 브라우저에만 있어 Next 서버에서는 알 수 없다(노션 "로그인과 세션" → "프론트와의 약속").
// 이 호출이 XSRF-TOKEN 쿠키도 만들어 로그아웃(POST)에 쓴다
export function AccountMenu() {
  // undefined: 확인 중, null: 비로그인
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    // 5xx·시간 초과는 비로그인처럼 보여준다. 헤더 때문에 화면 전체를 오류로 만들지 않는다
    api<Me>("/api/me")
      .catch(() => null)
      .then((res) => {
        const user = res && "data" in res ? res.data : null;
        setMe(user);
        // 백엔드는 로그인 성공 뒤 표시 없이 메인으로 보낸다. 로그인 버튼을 누를 때 남긴 표시로 "방금 로그인함"을 안다(LoginCard).
        // 비로그인일 때는 지우지 않는다. /login에서 버튼을 누른 뒤 이 401이 늦게 오면 방금 남긴 표시를 지우게 된다(실패 정리는 LoginCard가 함)
        // 표시는 여기서 지우지 않는다(아래 안내 타이머가 지움)
        if (user && loginStarted("peek")) setToast(`${user.nickname ?? "회원"}님, 반가워요!`);
      });
  }, []);

  // 안내는 잠깐 보였다가 사라진다
  useEffect(() => {
    if (!toast) return;
    // 로그인 표시는 안내가 끝까지 보인 뒤 지운다. 헤더가 한 번 버려지고 다시 그려지는 화면(/brands 등)에서
    // 버려진 쪽이 지우면 새로 그려진 헤더가 안내를 못 띄웠다(버려지면 이 타이머도 취소된다)
    const t = setTimeout(() => {
      setToast(null);
      loginStarted("clear");
    }, 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // 로그아웃 뒤에는 메인으로 간다(2026-12-07 사용자). 페이지를 다시 받지 않고 이동만 해 헤더(이 컴포넌트)와 안내가 이어진다.
  // 이미 메인이면 맨 위로 부드럽게 올려 화면이 바뀐 것을 보여준다
  function afterLogout(message: string) {
    setMe(null);
    setToast(message);
    // 경로는 누를 때 읽는다. usePathname()은 동적 경로(상세)에서 Suspense 밖이면 빌드가 실패한다
    if (location.pathname === "/") window.scrollTo({ top: 0, behavior: "smooth" });
    else router.push("/");
  }

  return (
    <>
      <Account me={me} onLogout={(msg) => afterLogout(msg)} />
      {/* 화면 아래 가운데 알약. 나타날 때만 살짝 떠오른다(@starting-style).
          스크린 리더는 이미 있던 라이브 영역의 내용이 바뀔 때만 확실히 읽어, role="status" 상자는 늘 두고 안쪽만 바꾼다.
          긴 닉네임은 폰 폭을 넘지 않게 말줄임 */}
      <div role="status">
        {toast && (
          <p className="fixed bottom-6 left-1/2 z-50 max-w-[calc(100%-3rem)] -translate-x-1/2 truncate rounded-full bg-ink px-5 py-3 text-sm font-bold text-white shadow-lg transition duration-200 ease-out starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none">
            {toast}
          </p>
        )}
      </div>
    </>
  );
}

function Account({ me, onLogout }: { me: Me | null | undefined; onLogout: (message: string) => void }) {
  const confirmRef = useRef<HTMLDialogElement>(null);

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
    const res = await fetch("/api/auth/logout", { method: "POST", headers: xsrfHeaders() }).catch(() => null);
    if (res?.ok) return onLogout("로그아웃했어요.");
    // 다른 탭에서 이미 로그아웃했으면 토큰 쿠키가 지워져 403이 온다. 실제로 로그아웃 상태면 그대로 비로그인으로 바꾼다
    const still = await api<Me>("/api/me").catch(() => null);
    if (still && !("data" in still)) onLogout("이미 로그아웃된 상태예요.");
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
        {/* 관리자에게만 보인다(2026-12-13 사용자). 숨김은 편의이고 보호는 API가 한다.
            popoverTarget은 링크에 붙지 않아, 화면 이동 뒤에도 헤더가 남아 열려 있지 않게 직접 닫는다 */}
        {me.role === "ADMIN" && (
          <Link
            href="/admin/recalls"
            onClick={() => document.getElementById("account-menu")?.hidePopover()}
            className="block rounded-lg px-3 py-2 text-ink-soft hover:bg-surface hover:text-ink"
          >
            관리자
          </Link>
        )}
        {/* 계정 관리(탈퇴)는 백엔드 3단계 C 뒤에 연다(2026-12-07 사용자: 프로필 메뉴에 둔다) */}
        <p className="flex items-center px-3 py-2 text-ink-muted">
          계정 관리
          <span className="ml-auto rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-bold text-warn-fg">준비 중</span>
        </p>
        {/* 바로 로그아웃하지 않고 한 번 묻는다(2026-12-07 사용자) */}
        <button
          type="button"
          popoverTarget="account-menu"
          popoverTargetAction="hide"
          onClick={() => confirmRef.current?.showModal()}
          className="w-full rounded-lg px-3 py-2 text-left text-ink-soft hover:bg-surface hover:text-ink"
        >
          로그아웃
        </button>
      </div>
      {/* 브라우저 기본 dialog: 뒤를 막고 Esc·취소로 닫힌다. confirm()은 브라우저마다 모양이 다르고 주소가 찍혀 쓰지 않는다 */}
      <dialog
        ref={confirmRef}
        aria-labelledby="logout-title"
        className="pop m-auto w-[min(20rem,calc(100%-3rem))] rounded-2xl bg-white p-6 text-ink shadow-xl backdrop:bg-ink/40"
      >
        <p id="logout-title" className="text-lg font-bold">
          로그아웃할까요?
        </p>
        <form method="dialog" className="mt-6 flex gap-2">
          <button autoFocus className="h-11 flex-1 rounded-xl border border-line font-bold text-ink-soft hover:bg-surface">
            취소
          </button>
          <button
            type="button"
            onClick={() => {
              confirmRef.current?.close();
              logout();
            }}
            className="h-11 flex-1 rounded-xl bg-brand-700 font-bold text-white hover:bg-brand-800"
          >
            로그아웃
          </button>
        </form>
      </dialog>
    </>
  );
}

const LOGIN_BUTTON = "shrink-0 rounded-full bg-brand-700 px-3.5 py-2 text-sm font-bold whitespace-nowrap text-white";

// 로그인 버튼을 누를 때 남기는 표시(sessionStorage, 같은 탭에서만). LoginCard와 같이 쓴다.
// set: 남김, clear: 지움, peek: 있는지만 봄.
// 저장소를 막은 브라우저에서는 sessionStorage가 던지거나 null이다. 그때는 안내만 빠지고 로그인·헤더는 그대로 돌게 삼킨다
export function loginStarted(action: "set" | "clear" | "peek"): boolean {
  const key = "alkkuni:login-started";
  try {
    if (action === "set") sessionStorage.setItem(key, "1");
    const had = sessionStorage.getItem(key) !== null;
    if (action === "clear") sessionStorage.removeItem(key);
    return had;
  } catch {
    return false;
  }
}
