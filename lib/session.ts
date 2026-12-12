// 로그인이 필요한 요청(브라우저 전용). 세션 쿠키가 브라우저에만 있어 서버 컴포넌트에서는 부르지 않는다

// 쓰기 요청은 XSRF-TOKEN 쿠키 값을 X-XSRF-TOKEN 헤더로 돌려보낸다(이중 제출). 쿠키는 GET /api/me가 만든다
export function xsrfHeaders(): Record<string, string> {
  const token = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1];
  return token ? { "X-XSRF-TOKEN": decodeURIComponent(token) } : {};
}

// 로그인 화면 주소. 로그인 뒤 돌아올 화면(우리 사이트 경로)을 붙인다. 백엔드도 경로를 다시 검사한다
export function loginPath(back: string) {
  return `/login?redirect=${encodeURIComponent(back)}`;
}

// 지금 화면으로 돌아오는 로그인 화면으로 보낸다
export function goLogin() {
  location.assign(loginPath(location.pathname + location.search));
}

// 서랍 담기(PUT)·빼기(DELETE). 상태 코드만 돌려준다(204 성공, 401 비로그인, 409 한도, 0 네트워크 오류).
// XSRF 쿠키가 아직 없으면(헤더의 /api/me보다 먼저 누름) /api/me로 만든 뒤 보낸다.
// 비로그인이면 /api/me가 401이고 쿠키도 생기지 않는다. 그대로 보내면 CSRF 검사가 인증보다 먼저 막아 403이 되므로
// 쓰기를 보내지 않고 401로 돌려준다(화면이 로그인으로 보낸다, PR #36 리뷰)
export async function drawerWrite(method: "PUT" | "DELETE", productId: number): Promise<number> {
  try {
    if (!("X-XSRF-TOKEN" in xsrfHeaders())) {
      const me = await fetch("/api/me");
      if (!me.ok) return me.status;
    }
    const res = await fetch(`/api/drawer/items/${productId}`, { method, headers: xsrfHeaders() });
    return res.status;
  } catch {
    return 0;
  }
}

// 로그인한 회원의 JSON 쓰기 요청(PUT 등). 상태 코드와 에러 코드를 돌려준다(0은 네트워크 오류).
// XSRF 쿠키가 아직 없으면 drawerWrite처럼 /api/me로 먼저 만든다
export async function memberWrite(method: "PUT" | "POST", path: string, body: unknown): Promise<{ status: number; code?: string }> {
  try {
    if (!("X-XSRF-TOKEN" in xsrfHeaders())) {
      const me = await fetch("/api/me");
      if (!me.ok) return { status: me.status };
    }
    const res = await fetch(path, {
      method,
      headers: { ...xsrfHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const code = res.ok ? undefined : await res.json().then((b) => b?.error?.code as string | undefined, () => undefined);
    return { status: res.status, code };
  } catch {
    return { status: 0 };
  }
}

// 제공자가 준(이미 확인된) 주소를 회수 알림 받을 곳으로 확정한다. 같은 주소로 PUT /api/me/email을 보내면 메일 없이 204다(백엔드 ADR-007 수정 2).
// 상태 코드를 돌려준다(204 성공, 401 비로그인)
export async function confirmAlertEmail(email: string): Promise<number> {
  return (await memberWrite("PUT", "/api/me/email", { email })).status;
}
