"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { providerEmailNote } from "@/components/MyPageSide";
import { confirmAlertEmail, goLogin } from "@/lib/session";
import type { Me } from "@/types/api";

// 회수 알림 받을 주소를 "처음 한 번" 확정받는 곳들(2026-12-12 시안 확정, 백엔드 ADR-007 수정 2).
// 제공자 주소는 로그인 때 자동으로 저장되지만, 회원이 "이 주소로 받기"를 누르기 전엔 메일이 가지 않는다

// 상세 첫 담기 모달을 이미 띄웠다는 표시. 한 번만 묻고 그 뒤로는 기존 토스트만 띄운다
const PROMPTED_KEY = "alkkuni.alertEmailPrompted";

export function BellIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

// 확정할 수 있는 주소(제공자가 확인해 준 주소)가 있는지. 없으면 알림 설정에서 직접 입력해야 한다
const hasVerified = (me: Me) => me.email !== null && me.emailVerified;

// 확정을 물을 회원인지. 알림을 꺼 둔 회원은 확정해도 메일이 가지 않아 묻지 않는다.
// 필드가 없으면(백엔드가 아직 옛 버전) 묻지 않는다: === false로만 본다(PR #45 리뷰)
export const needsAlertConfirm = (me: Me) => me.recallAlertEnabled && me.alertEmailConfirmed === false;

// 이번 담기에서 모달을 띄울지. 물을 회원이고 이 회원에게 아직 한 번도 묻지 않았으면 띄우고 물었다고 적는다.
// 키는 회원별이다. 같은 브라우저에서 다른 계정으로 들어와도 그 계정에 한 번은 묻는다(PR #45 리뷰)
export function takeAlertPrompt(me: Me): boolean {
  if (!needsAlertConfirm(me)) return false;
  const key = `${PROMPTED_KEY}.${me.id}`;
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, "1");
  } catch {
    // 저장소를 못 쓰는 브라우저(사생활 보호 모드 등)는 묻지 않는다. 내 서랍 배너·알림 설정에서 확정할 수 있다
    return false;
  }
  return true;
}

// "이 주소로 받기" 버튼 동작. 성공하면 onDone, 실패하면 onError(문구)
async function confirm(me: Me, onDone: () => void, onError: (text: string) => void) {
  const status = await confirmAlertEmail(me.email!);
  if (status === 401) return goLogin();
  if (status === 204) return onDone();
  // 화면을 연 뒤 주소가 바뀌었으면 백엔드가 같은 주소가 아니라고 보고 확인 메일을 보낸다(202)
  if (status === 202) return onError("이 주소로 확인 메일을 보냈어요. 메일의 링크를 눌러 주세요.");
  onError("저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
}

// 상세에서 처음 담았을 때 가운데 모달. Esc·바깥 클릭은 "나중에"와 같다
export function AlertEmailDialog({ me, onClose, show }: { me: Me; onClose: () => void; show: (t: { text: string }) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  // 확정 실패 안내. 모달 밖 토스트는 backdrop 아래에 깔려 보이지도 읽히지도 않아 모달 안에 띄운다(PR #45 리뷰)
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  function close() {
    ref.current?.close();
  }

  const secondary = "h-11 flex-1 rounded-xl border border-line font-bold text-ink-soft hover:bg-surface";
  return (
    <dialog
      ref={ref}
      aria-labelledby="alert-email-title"
      onClose={onClose}
      // 바깥(뒤 어두운 곳) 클릭이면 닫는다. target만 보면 카드 안 여백을 눌러도 dialog라 닫혀 좌표로 본다(PR #45 리뷰).
      // 키보드로 누른 버튼 클릭은 좌표가 0이라 target이 dialog일 때만 본다
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
      }}
      className="pop m-auto w-[min(24rem,calc(100%-3rem))] rounded-2xl bg-white p-6 text-center text-ink shadow-xl backdrop:bg-ink/40"
    >
      <span aria-hidden="true" className="mx-auto grid size-12 place-items-center rounded-tile bg-brand-50 text-brand-700">
        <BellIcon className="size-6" />
      </span>
      <p id="alert-email-title" className="mt-4 text-xl font-extrabold">
        서랍에 담았어요
      </p>
      {hasVerified(me) ? (
        <>
          <p className="mt-2 break-keep text-ink-soft">
            이 제품이 회수되면
            <br />
            <b className="block truncate text-ink">{me.email}</b>로 알려 드릴까요?
          </p>
          <p className="mt-2 text-sm break-keep text-ink-muted">{providerEmailNote(me)} 한 번만 확인하면 돼요.</p>
          <button
            type="button"
            autoFocus
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              await confirm(
                me,
                () => {
                  close();
                  show({ text: "이 주소로 회수 알림을 보내 드릴게요." });
                },
                setError,
              );
              setBusy(false);
            }}
            className="mt-5 h-13 w-full rounded-xl bg-brand-700 text-lg font-bold text-white hover:bg-brand-800 disabled:opacity-60"
          >
            이 주소로 받기
          </button>
          {error && (
            <p role="alert" className="mt-2 text-sm font-bold break-keep text-recall-fg">
              {error}
            </p>
          )}
          <div className="mt-2 flex gap-2">
            <Link href="/my/alerts" className={`${secondary} grid place-items-center`}>
              다른 주소로
            </Link>
            <button type="button" onClick={close} className={secondary}>
              나중에
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 break-keep text-ink-soft">이 제품이 회수되면 메일로 알려 드려요. 받을 이메일을 등록할까요?</p>
          <div className="mt-5 flex gap-2">
            <Link href="/my/alerts" autoFocus className="grid h-11 flex-1 place-items-center rounded-xl bg-brand-700 font-bold text-white hover:bg-brand-800">
              이메일 등록하기
            </Link>
            <button type="button" onClick={close} className={secondary}>
              나중에
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

// 내 서랍 제목 아래 노란 배너. 서랍에 제품이 있고 확정 전일 때만 띄운다(부모가 판단)
export function AlertEmailBanner({ me, onConfirmed, show }: { me: Me; onConfirmed: () => void; show: (t: { text: string }) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <section className="mt-4 flex flex-wrap items-center gap-4 rounded-card border border-warn-bg bg-warn-surface p-5">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-tile bg-warn-bg text-warn-fg">
        <BellIcon />
      </span>
      <div className="min-w-0 flex-1 basis-60 break-keep">
        <p className="font-bold text-ink">회수 알림을 받을 이메일을 확인해 주세요</p>
        <p className="mt-0.5 text-sm text-ink-soft">
          {hasVerified(me) && (
            <>
              <b className="break-all text-ink">{me.email}</b>
              {" · "}
            </>
          )}
          확인 전에는 담은 영양제가 회수돼도 메일이 가지 않아요.
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {hasVerified(me) ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await confirm(
                  me,
                  () => {
                    onConfirmed();
                    show({ text: "이 주소로 회수 알림을 보내 드릴게요." });
                  },
                  (text) => show({ text }),
                );
                setBusy(false);
              }}
              className="h-11 rounded-xl bg-brand-700 px-4 font-bold whitespace-nowrap text-white hover:bg-brand-800 disabled:opacity-60"
            >
              이 주소로 받기
            </button>
            <Link href="/my/alerts" className="grid h-11 place-items-center rounded-xl border border-line bg-white px-4 font-bold whitespace-nowrap text-ink-soft hover:bg-surface">
              다른 주소로
            </Link>
          </>
        ) : (
          <Link href="/my/alerts" className="grid h-11 place-items-center rounded-xl bg-brand-700 px-4 font-bold whitespace-nowrap text-white hover:bg-brand-800">
            이메일 등록하기
          </Link>
        )}
      </div>
    </section>
  );
}
