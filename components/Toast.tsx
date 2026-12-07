"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type ToastMessage = { text: string; action?: { label: string; href?: string; onClick?: () => void } };

// 화면 아래 가운데 알약 안내. 잠깐 보였다가 사라진다(되돌리기처럼 누를 것이 있으면 5초).
// 스크린 리더는 이미 있던 라이브 영역의 내용이 바뀔 때만 확실히 읽어, role="status" 상자는 늘 두고 안쪽만 바꾼다
export function useToast() {
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 5000 : 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const node = (
    // 상자도 fixed라 놓인 자리의 flex·grid 칸을 차지하지 않는다(PR #36 리뷰)
    <div role="status" className="fixed bottom-6 left-1/2 z-50 w-max max-w-[calc(100%-3rem)] -translate-x-1/2">
      {toast && (
        <p
          key={toast.id}
          className="flex items-center gap-4 rounded-full bg-ink px-5 py-3 text-sm font-bold whitespace-nowrap text-white shadow-lg transition duration-200 ease-out starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none"
        >
          <span className="truncate">{toast.text}</span>
          {toast.action &&
            (toast.action.href ? (
              <Link href={toast.action.href} className="text-brand-200 underline hover:text-white">
                {toast.action.label}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setToast(null);
                  toast.action?.onClick?.();
                }}
                className="text-brand-200 underline hover:text-white"
              >
                {toast.action.label}
              </button>
            ))}
        </p>
      )}
    </div>
  );

  return [node, (m: ToastMessage) => setToast({ ...m, id: Date.now() })] as const;
}
