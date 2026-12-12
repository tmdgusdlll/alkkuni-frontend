"use client";

import { useEffect, useState } from "react";
import { AlertEmailDialog, takeAlertPrompt } from "@/components/AlertEmailPrompt";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { drawerWrite, goLogin } from "@/lib/session";
import type { DrawerResponse, Me } from "@/types/api";

// 제품 상세 "서랍에 담기" / "담음"(2026-12-07 시안 ③). 비로그인으로 누르면 로그인 뒤 이 화면으로 돌아온다(자동으로 담지는 않는다).
// 담겼는지는 브라우저에서 서랍 목록으로 본다(세션 쿠키가 브라우저에만 있다). 비로그인은 401이라 "담기"로 둔다
export function DrawerButton({ productId }: { productId: number }) {
  // undefined: 확인 중
  const [saved, setSaved] = useState<boolean | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  // 알림 주소 확정 전 회원이 처음 담았을 때 띄우는 모달(AlertEmailPrompt)
  const [prompt, setPrompt] = useState<Me | null>(null);
  const [toast, show] = useToast();

  useEffect(() => {
    api<DrawerResponse>("/api/drawer")
      .then((res) => setSaved("data" in res && res.data.items.some((i) => i.productId === productId)))
      .catch(() => setSaved(false));
  }, [productId]);

  async function toggle() {
    setBusy(true);
    const status = await drawerWrite(saved ? "DELETE" : "PUT", productId);
    if (status === 204 && !saved) {
      // 담은 뒤 알림 주소 확정 여부를 본다. 못 읽으면 그냥 토스트.
      // 확인이 끝날 때까지 버튼을 막는다. 그 사이 빼면 뺀 뒤에 "담았어요" 모달이 뜬다(PR #45 리뷰)
      const me = await api<Me>("/api/me").catch(() => null);
      setBusy(false);
      setSaved(true);
      if (me && "data" in me && takeAlertPrompt(me.data)) return setPrompt(me.data);
      return show({ text: "서랍에 담았어요.", action: { label: "서랍 보기", href: "/my/drawer" } });
    }
    setBusy(false);
    if (status === 401) return goLogin();
    if (status === 204) {
      setSaved(false);
      return show({ text: "서랍에서 뺐어요." });
    }
    if (status === 409) return show({ text: "서랍은 20개까지 담을 수 있어요.", action: { label: "서랍 정리하기", href: "/my/drawer" } });
    show({ text: "잠시 뒤 다시 시도해 주세요." });
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={busy || saved === undefined}
        className={`flex h-12 shrink-0 items-center gap-1.5 rounded-full border px-4 font-bold disabled:cursor-wait ${
          saved ? "border-recall-fill/40 bg-recall-bg text-recall-fg" : "border-line bg-white text-ink-soft hover:border-brand-500 hover:text-brand-700"
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill={saved ? "var(--color-recall-fill)" : "none"}
          stroke={saved ? "var(--color-recall-fill)" : "currentColor"}
          strokeWidth="2"
          strokeLinejoin="round"
          className="size-5"
        >
          <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
        </svg>
        {saved ? "담음" : "서랍에 담기"}
      </button>
      {prompt && <AlertEmailDialog me={prompt} onClose={() => setPrompt(null)} show={show} />}
      {toast}
    </>
  );
}
