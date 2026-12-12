"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

type State = "ready" | "sending" | "done" | "invalid" | "error";

// 처음 읽은 토큰을 붙잡아 둔다. 주소창에서 지운 뒤에도 같은 값을 돌려준다(이 화면은 메일 링크로 새로 열려 탭마다 한 번 읽힌다).
// 순서에 기댄다: useSyncExternalStore가 첫 그리기 때 이 값을 읽고, 그 뒤 useEffect가 주소창의 토큰을 지운다
let captured: string | null | undefined;
function readToken() {
  if (captured === undefined) captured = new URL(location.href).searchParams.get("token");
  return captured;
}
const noSubscribe = () => () => {};

// 확인 메일 링크로 여는 화면. 토큰을 읽고 바로 주소창에서 지운다(방문 기록·공유·Referer에 남지 않게).
// 확정은 버튼을 눌러 POST로 보낸다. 메일 서비스가 링크를 미리 열어 봐도(보안 검사·미리보기) 주소가 바뀌지 않게 하려는 것이다.
// 로그인 없이 동작한다. 메일 앱이 연 브라우저에는 로그인이 없을 수 있고, 비밀은 토큰이다(백엔드 POST /api/email/verify)
export function EmailVerifyView() {
  // undefined: 서버에서 미리 그릴 때(주소를 모름)
  const token = useSyncExternalStore(noSubscribe, readToken, () => undefined);
  const [state, setState] = useState<State>("ready");

  useEffect(() => {
    const url = new URL(location.href);
    if (!url.searchParams.has("token")) return;
    url.searchParams.delete("token");
    history.replaceState(history.state, "", url.pathname + url.search);
  }, []);

  async function confirm() {
    setState("sending");
    const res = await fetch("/api/email/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    }).catch(() => null);
    if (res?.status === 204) {
      // 쓴 토큰은 버린다. 다른 화면에 갔다가 뒤로 와도 이미 쓴 토큰으로 버튼이 다시 나오지 않는다(PR #44 리뷰)
      captured = null;
      return setState("done");
    }
    setState(res?.status === 400 ? "invalid" : "error");
  }

  if (token === undefined) return <p className="text-ink-muted">불러오는 중…</p>;
  // 확정 뒤에는 토큰을 버려(null) 아래 "만료" 검사보다 먼저 본다
  if (state === "done")
    return (
      <Result
        title="이메일을 확인했어요"
        body="서랍에 담은 영양제가 회수되면 이 주소로 알려 드려요."
        link={{ href: "/my/alerts", label: "알림 설정 보기" }}
      />
    );
  if (token === null || state === "invalid")
    return (
      <Result
        title="확인 링크가 만료되었거나 올바르지 않아요"
        body="링크는 24시간 동안, 한 번만 쓸 수 있어요. 새 확인 메일을 받았다면 가장 최근 메일의 링크를 눌러 주세요."
        link={{ href: "/my/alerts", label: "알림 설정에서 다시 보내기" }}
      />
    );

  return (
    <div className="rounded-card border border-line p-6 text-center">
      <h1 className="text-2xl font-extrabold text-ink">이메일 확인</h1>
      <p className="mt-3 break-keep text-ink-muted">아래 버튼을 누르면 이 메일 주소로 회수 알림을 받아요.</p>
      <button
        type="button"
        onClick={confirm}
        disabled={state === "sending"}
        className="mt-6 h-12 w-full rounded-xl bg-brand-700 font-bold text-white hover:bg-brand-800 disabled:opacity-60"
      >
        {state === "sending" ? "확인하는 중…" : "이 주소로 알림 받기"}
      </button>
      {state === "error" && (
        <p role="alert" className="mt-3 text-sm font-bold break-keep text-recall-fg">
          확인하지 못했어요. 잠시 뒤 다시 눌러 주세요.
        </p>
      )}
    </div>
  );
}

function Result({ title, body, link }: { title: string; body: string; link: { href: string; label: string } }) {
  return (
    <div role="status" className="rounded-card border border-line p-6 text-center">
      <h1 className="text-2xl font-extrabold break-keep text-ink">{title}</h1>
      <p className="mt-3 break-keep text-ink-muted">{body}</p>
      <Link href={link.href} className="mt-6 inline-flex h-11 items-center rounded-full bg-brand-700 px-5 font-bold text-white hover:bg-brand-800">
        {link.label}
      </Link>
    </div>
  );
}
