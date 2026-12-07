"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loginStarted } from "@/components/AccountMenu";
import { api } from "@/lib/api";
import type { Me } from "@/types/api";

type InApp = "kakao" | "android" | "other" | null;

// 앱 안 브라우저 판별. 구글은 이런 웹뷰의 로그인을 403 disallowed_useragent로 막는다.
// ponytail: 알려진 앱만 본다. 못 잡은 앱에서는 구글 화면의 오류를 보게 되고, 그런 앱이 나오면 여기에 더한다
function detectInApp(ua: string): InApp {
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  if (!/Instagram|FBAN|FBAV|FB_IAB|Line\/|NAVER\(inapp|DaumApps|everytimeApp|; wv\)/i.test(ua)) return null;
  return /Android/i.test(ua) ? "android" : "other";
}

// 백엔드 로그인 시작 주소. 페이지 이동이라 Link가 아닌 a로 둔다(Nginx·로컬 rewrites가 api로 보냄).
// redirect는 로그인 뒤 돌아갈 화면(/login?redirect=…로 받은 값). 백엔드가 우리 사이트 경로인지 다시 검사한다
function loginHref(provider: "kakao" | "naver" | "google", remember: boolean, redirect: string | null) {
  const query = new URLSearchParams();
  if (remember) query.set("remember", "true");
  if (redirect) query.set("redirect", redirect);
  const qs = query.toString();
  return `/oauth2/authorization/${provider}${qs ? `?${qs}` : ""}`;
}

// 로그인 뒤 돌아갈 값이 우리 사이트 경로면 그 경로, 아니면 null(open redirect 방지).
// 브라우저는 주소의 탭·줄바꿈을 지워 "/\t/evil.com"이 "//evil.com"(다른 사이트)이 되므로, 제어 문자·역슬래시를 먼저 버리고
// 실제로 해석한 출처가 같은지 본다
function sitePath(v: string | null): string | null {
  if (!v || /[\u0000-\u001F\u007F\\]/u.test(v) || !v.startsWith("/") || v.startsWith("//")) return null;
  try {
    const u = new URL(v, location.origin);
    // 해석하며 점 구간이 접혀 "/.//evil.com"이 "//evil.com"이 될 수 있어 결과를 다시 본다
    const out = u.pathname + u.search + u.hash;
    return u.origin === location.origin && !out.startsWith("//") ? out : null;
  } catch {
    return null;
  }
}

// 돌아왔을 때 헤더가 "방금 로그인함" 안내를 띄우도록 표시를 남긴다(AccountMenu)
function markLoginStarted() {
  loginStarted("set");
}

export function LoginCard() {
  const [remember, setRemember] = useState(false);
  const [failed, setFailed] = useState(false);
  // 로그인이 필요한 기능(서랍 등)에서 보내져 왔는지. 그런 화면만 돌아갈 경로(redirect)를 붙여 보낸다(lib/session goLogin).
  // 버린 경로(다른 사이트 등)면 "보던 화면으로 돌아가요"가 거짓이 되어 띄우지 않는다
  const [required, setRequired] = useState(false);
  const [inApp, setInApp] = useState<InApp>(null);
  // 외부 브라우저로 여는 주소. 지금 주소를 그대로 넘긴다
  const [externalHref, setExternalHref] = useState<string | null>(null);
  // 로그인 뒤 돌아갈 화면. 우리 사이트 경로만(sitePath)
  const [redirect, setRedirect] = useState<string | null>(null);

  // 주소·UA는 브라우저에서만 안다. 서버에서 읽으면 이 화면이 요청마다 그려져야 한다
  useEffect(() => {
    // 이미 로그인했으면(북마크·뒤로 가기) 돌아갈 화면(없으면 메인)으로 보낸다. 비로그인이면 401이라 그대로 둔다
    const params = new URLSearchParams(location.search);
    const back = params.get("redirect");
    const safeBack = sitePath(back);
    api<Me>("/api/me")
      // 로그인 안내는 비로그인이 확인된 뒤에 띄운다(로그인한 사람이 넘어가기 전에 잠깐 보지 않게, PR #37 리뷰)
      .then((res) => ("data" in res ? location.replace(safeBack ?? "/") : setRequired(safeBack !== null)))
      .catch(() => {});
    /* eslint-disable react-hooks/set-state-in-effect -- 브라우저에서만 알 수 있는 값을 한 번 읽는다 */
    setFailed(params.has("loginError"));
    setRedirect(safeBack);
    // 실패해 돌아왔거나 그냥 다시 온 경우 지난 표시를 지운다(다음 화면에서 환영 안내가 잘못 뜨지 않게)
    loginStarted("clear");
    const kind = detectInApp(navigator.userAgent);
    setInApp(kind);
    if (kind === "kakao") {
      const href = `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`;
      setExternalHref(href);
      // 카카오톡은 바로 기본 브라우저로 넘긴다. 실패해도 이 화면은 남아 아래 버튼으로 다시 누를 수 있다
      location.href = href;
    } else if (kind === "android") {
      setExternalHref(`intent://${location.host}${location.pathname}${location.search}#Intent;scheme=https;package=com.android.chrome;end`);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  return (
    <section aria-labelledby="login-title" className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
      <h2 id="login-title" className="text-xl font-extrabold text-ink">
        간편 로그인
      </h2>
      <p className="mt-1 text-sm text-ink-muted">따로 가입하지 않아도 쓰던 계정으로 바로 시작해요.</p>

      {failed && (
        <p role="alert" className="mt-5 rounded-xl border border-recall-border bg-recall-bg px-4 py-3 text-sm font-bold text-recall-fg">
          로그인하지 못했어요. 다시 시도해 주세요.
        </p>
      )}

      {required && !failed && (
        <p role="status" className="mt-5 rounded-xl bg-brand-50 px-4 py-3 text-sm font-bold text-brand-800">
          로그인 후 사용할 수 있는 기능이에요. 로그인하면 보던 화면으로 돌아가요.
        </p>
      )}

      {inApp && (
        <div className="mt-5 rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn-fg">
          <p className="font-bold">앱 안의 브라우저에서는 Google 로그인이 막혀요.</p>
          <p className="mt-1">
            {externalHref
              ? "아래 버튼으로 외부 브라우저에서 열거나, 카카오·네이버로 로그인해 주세요."
              : "메뉴(⋯)에서 ‘다른 브라우저로 열기’를 누르거나, 카카오·네이버로 로그인해 주세요."}
          </p>
          {externalHref && (
            <a href={externalHref} className="mt-2 inline-block font-bold text-warn-fg underline hover:text-warn-fg">
              외부 브라우저로 열기
            </a>
          )}
        </div>
      )}

      {/* 버튼 색·로고·문구는 각 제공자 가이드를 따른다(DESIGN.md 8 "로그인") */}
      <div className="mt-6 flex flex-col gap-3">
        <a
          href={loginHref("kakao", remember, redirect)}
          onClick={markLoginStarted}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#FEE500] font-bold text-black/85 hover:bg-[#F5DC00] hover:text-black/85"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="currentColor">
            <path d="M12 3C6.48 3 2 6.48 2 10.8c0 2.78 1.86 5.22 4.66 6.6l-.95 3.48c-.08.3.26.54.52.37l4.15-2.74c.53.06 1.07.09 1.62.09 5.52 0 10-3.48 10-7.8S17.52 3 12 3z" />
          </svg>
          카카오 로그인
        </a>
        <a
          href={loginHref("naver", remember, redirect)}
          onClick={markLoginStarted}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#03C75A] font-bold text-white hover:bg-[#02B350] hover:text-white"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5" fill="currentColor">
            <path d="M16.27 12.84 7.46 0H0v24h7.73V11.16L16.54 24H24V0h-7.73z" />
          </svg>
          네이버 로그인
        </a>
        {inApp ? (
          <span aria-disabled="true" className={`${GOOGLE} cursor-not-allowed opacity-50`}>
            <GoogleLogo />
            Google 계정으로 로그인
          </span>
        ) : (
          <a href={loginHref("google", remember, redirect)} onClick={markLoginStarted} className={`${GOOGLE} hover:bg-[#F8F9FA] hover:text-[#1F1F1F]`}>
            <GoogleLogo />
            Google 계정으로 로그인
          </a>
        )}
      </div>

      <label className="mt-5 flex items-center gap-2 text-[15px] text-ink-soft">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-brand-700" />
        로그인 유지 <span className="text-ink-muted">(7일)</span>
      </label>
      <p className="mt-1 pl-6 text-xs text-ink-muted">여럿이 쓰는 컴퓨터에서는 체크하지 마세요. 체크하지 않으면 브라우저를 닫을 때 로그아웃돼요.</p>

      <p className="mt-6 border-t border-line-soft pt-4 text-xs leading-relaxed text-ink-muted">
        로그인하면 <Link href="/terms">이용약관</Link>에 동의하고 <Link href="/privacy">개인정보처리방침</Link>을 확인한 것으로 봐요. 만 14세 미만은
        가입할 수 없어요.
      </p>
    </section>
  );
}

const GOOGLE = "flex h-12 items-center justify-center gap-2 rounded-xl border border-[#747775] bg-white font-bold text-[#1F1F1F]";

function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-[18px]">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
