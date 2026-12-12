"use client";

import { useEffect, useState } from "react";
import { LoadError } from "@/components/LoadError";
import { MyPageSide, providerEmailNote } from "@/components/MyPageSide";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { confirmAlertEmail, goLogin, memberWrite } from "@/lib/session";
import type { Me } from "@/types/api";

// 알림 설정 본문(백엔드 4단계 ②). 지금 상태는 GET /api/me(email·emailVerified·recallAlertEnabled)로 본다.
// 이메일을 바꾸면 확인 메일이 가고, 링크(/email/verify)를 눌러야 주소가 바뀐다
export function AlertSettingsView() {
  // undefined: 불러오는 중, null: 오류
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [toast, show] = useToast();

  function load() {
    api<Me>("/api/me")
      .then((res) => ("data" in res ? setMe(res.data) : goLogin()))
      .catch(() => setMe(null));
  }

  useEffect(load, []);

  if (me === null)
    return (
      <LoadError
        title="알림 설정을 불러오지 못했어요"
        retry={() => {
          setMe(undefined);
          load();
        }}
      />
    );
  if (me === undefined) return <p className="text-ink-muted">불러오는 중…</p>;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[260px_1fr]">
      <MyPageSide me={me} active="alerts" />
      <div className="flex min-w-0 flex-col gap-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">알림 설정</h1>
        <RecallToggle me={me} onChange={(enabled) => setMe((prev) => prev && { ...prev, recallAlertEnabled: enabled })} show={show} />
        <EmailForm me={me} reload={load} show={show} />
      </div>
      {toast}
    </div>
  );
}

type Show = ReturnType<typeof useToast>[1];

// 회수 알림 켜기·끄기. 누르면 바로 저장하고, 실패하면 원래대로 둔다
function RecallToggle({ me, onChange, show }: { me: Me; onChange: (enabled: boolean) => void; show: Show }) {
  const [saving, setSaving] = useState(false);
  const on = me.recallAlertEnabled;

  async function toggle() {
    setSaving(true);
    const { status } = await memberWrite("PUT", "/api/me/recall-alert", { enabled: !on });
    setSaving(false);
    if (status === 401) return goLogin();
    if (status !== 204) return show({ text: "바꾸지 못했어요. 잠시 뒤 다시 시도해 주세요." });
    onChange(!on);
    show({ text: on ? "회수 알림을 껐어요." : "회수 알림을 켰어요." });
  }

  return (
    <section className="flex items-start gap-4 rounded-card border border-line p-5">
      <div className="min-w-0 flex-1 break-keep">
        <h2 className="flex flex-wrap items-center gap-2 font-bold text-ink">
          {/* 스위치 이름은 제목 글자만. 배지 문구가 섞여 읽히지 않게 한다(PR #44 리뷰) */}
          <span id="recall-alert-label">회수 알림 메일</span>
          {/* 발송 batch(백엔드 4단계 ③)가 나오면 뺀다 */}
          <span className="rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-bold text-warn-fg">발송 준비 중</span>
        </h2>
        <p className="mt-1 text-sm text-ink-muted">서랍에 담은 영양제가 식약처 회수 목록에 오르면 이메일로 알려 드려요.</p>
        {on && me.alertEmailConfirmed === false && <p className="mt-2 text-sm font-bold text-warn-fg">아래에서 받을 이메일을 확인해야 알림이 가요.</p>}
      </div>
      {/* 켜짐·꺼짐 스위치. 화면 읽기 프로그램에는 switch로 알린다.
          누르는 영역은 44px(DESIGN.md 터치 영역), 보이는 막대는 안쪽 28px(PR #44 리뷰) */}
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="recall-alert-label"
        disabled={saving}
        onClick={toggle}
        className="-my-2 grid h-11 w-14 shrink-0 place-items-center disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className={`relative h-7 w-12 rounded-full transition-colors motion-reduce:transition-none ${on ? "bg-brand-700" : "bg-neutral-fg/40"}`}
        >
          <span
            className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${on ? "translate-x-5" : ""}`}
          />
        </span>
      </button>
    </section>
  );
}

// 받을 이메일. 지금 확인된 주소를 보여주고, 새 주소를 넣으면 확인 메일을 보낸다
function EmailForm({ me, reload, show }: { me: Me; reload: () => void; show: Show }) {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  // 확인 메일을 보낸 주소. 링크를 누르기 전까지 안내를 띄운다
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  // 제공자 주소가 확정 전이면 "이 주소로 받기"가 주 버튼이고, 새 주소 보내기는 테두리 버튼으로 내린다
  const pending = me.email !== null && me.emailVerified && me.alertEmailConfirmed === false;

  async function confirm() {
    setConfirming(true);
    const status = await confirmAlertEmail(me.email!);
    setConfirming(false);
    if (status === 401) return goLogin();
    // 화면을 연 뒤 주소가 바뀌었으면 확인 메일이 간다(202)
    if (status === 202) return show({ text: "이 주소로 확인 메일을 보냈어요. 메일의 링크를 눌러 주세요." });
    if (status !== 204) return show({ text: "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
    show({ text: "이 주소로 회수 알림을 보내 드릴게요." });
    reload();
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const address = email.trim();
    setSending(true);
    setError(null);
    setSentTo(null);
    const { status, code } = await memberWrite("PUT", "/api/me/email", { email: address });
    setSending(false);
    if (status === 401) return goLogin();
    if (status === 202) {
      setSentTo(address);
      setEmail("");
      return;
    }
    // 이미 확인된 같은 주소: 메일 없이 알림 받을 주소로 정해진다
    if (status === 204) {
      setEmail("");
      // 확정 전 제공자 주소를 그대로 입력해도 확정된다
      show({ text: me.alertEmailConfirmed !== false ? "이미 확인된 주소예요." : "이 주소로 회수 알림을 보내 드릴게요." });
      return reload();
    }
    if (code === "EMAIL_SEND_TOO_SOON") return setError("확인 메일은 1분에 한 번, 하루 5번까지 보낼 수 있어요. 잠시 뒤 다시 시도해 주세요.");
    if (status === 400) return setError("이메일 주소를 다시 확인해 주세요.");
    setError("메일을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }

  return (
    <section className="rounded-card border border-line p-5">
      <h2 className="font-bold text-ink">알림 받을 이메일</h2>
      {me.email && me.emailVerified && me.alertEmailConfirmed !== false ? (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-ink">
          <span className="break-all">{me.email}</span>
          <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[11px] font-bold text-ok-fg">확인됨</span>
        </p>
      ) : me.email && me.emailVerified ? (
        // 제공자가 준 주소: 회원이 한 번 확정해야 알림이 간다(백엔드 ADR-007 수정 2)
        <div className="mt-3 rounded-xl bg-brand-50 p-4">
          <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
            <span className="break-all">{me.email}</span>
            <span className="rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-bold text-warn-fg">확인 전</span>
          </p>
          <p className="mt-1 text-sm break-keep text-ink-soft">{providerEmailNote(me)} 이 주소로 회수 알림을 받을까요?</p>
          <button
            type="button"
            disabled={confirming}
            onClick={confirm}
            className="mt-3 h-11 rounded-xl bg-brand-700 px-5 font-bold whitespace-nowrap text-white hover:bg-brand-800 disabled:opacity-60"
          >
            이 주소로 받기
          </button>
        </div>
      ) : (
        <p className="mt-2 text-sm break-keep text-ink-muted">아직 알림 받을 주소가 없어요. 이메일을 입력하고 확인 메일의 링크를 눌러 주세요.</p>
      )}
      {pending && <p className="mt-4 text-sm break-keep text-ink-muted">다른 주소로 받으려면 입력하고 확인 메일의 링크를 눌러 주세요.</p>}

      <form onSubmit={submit} className={`${pending ? "mt-2" : "mt-4"} grid gap-2 sm:grid-cols-[1fr_auto]`}>
        <label htmlFor="alert-email" className="sr-only">
          새 이메일 주소
        </label>
        <input
          id="alert-email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={me.emailVerified ? "다른 주소로 바꾸기" : "name@example.com"}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "alert-email-error" : undefined}
          className="h-11 w-full min-w-0 rounded-xl border border-line px-4 text-ink placeholder:text-ink-muted focus:border-brand-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending}
          className={`h-11 shrink-0 rounded-xl px-5 font-bold whitespace-nowrap disabled:opacity-60 ${
            pending ? "border border-brand-700 bg-white text-brand-700 hover:bg-brand-50" : "bg-brand-700 text-white hover:bg-brand-800"
          }`}
        >
          {sending ? "보내는 중…" : "확인 메일 보내기"}
        </button>
      </form>
      {error && (
        <p id="alert-email-error" role="alert" className="mt-2 text-sm font-bold break-keep text-recall-fg">
          {error}
        </p>
      )}
      {sentTo && (
        <p role="status" className="mt-3 rounded-xl bg-brand-50 px-4 py-3 text-sm break-keep text-brand-800">
          <b className="break-all">{sentTo}</b>로 확인 메일을 보냈어요. 메일의 링크를 24시간 안에 누르면 알림 받을 주소가 바뀌어요. 메일이 안
          보이면 스팸함도 확인해 주세요.
        </p>
      )}
    </section>
  );
}
