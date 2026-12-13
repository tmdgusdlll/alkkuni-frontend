"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { LoadError } from "@/components/LoadError";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { goLogin, memberWrite } from "@/lib/session";
import type { AdminProductRef, AdminRecallItem, AdminRecallTab, Me } from "@/types/api";

const TABS: { key: AdminRecallTab; label: string; help: string }[] = [
  {
    key: "PENDING_REVIEW",
    label: "검수 대기",
    help: "회수 제품과 비슷한 우리 제품 후보예요(유사도 높은 순). 맞는 제품을 [연결]하면 나머지 후보는 사라지고, 후보를 모두 [아님]으로 넘기면 \"후보 없음\"으로 옮겨져요.",
  },
  {
    key: "NO_MATCH",
    label: "후보 없음",
    help: "우리 DB에서 맞는 제품을 찾지 못한 회수예요. 수입 제품이거나 목록에서 빠진 제품일 수 있어요. 할 일은 없어요.",
  },
  {
    key: "LINKED",
    label: "연결됨",
    help: "제품과 연결된 회수예요. 자동은 신고번호가 같아 자동으로, 확정은 관리자가 연결한 것이에요. 잘못 연결됐으면 [연결 해제]하세요.",
  },
];

type Lists = Record<AdminRecallTab, AdminRecallItem[]>;
type Confirm = { title: string; from: string; to: string; note: string; label: string; danger?: boolean; run: () => Promise<void> };

// 관리자 회수 검수 본문. 세 탭을 한 번에 불러 건수를 보여 주고, 처리할 때마다 다시 부른다(수십 건이라 페이지 없음).
// 화면 가드(ADMIN 아니면 메인으로)는 편의이고, 실제 보호는 API 권한이다
export function AdminRecallsView() {
  const router = useRouter();
  // undefined: 불러오는 중, null: 오류
  const [lists, setLists] = useState<Lists | null | undefined>(undefined);
  const [tab, setTab] = useState<AdminRecallTab>("PENDING_REVIEW");
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [toast, show] = useToast();

  // 상태는 then 콜백에서만 바꾼다(effect에서 바로 setState하지 않게)
  function load() {
    return fetchLists().then(
      (r) => (r === "login" ? goLogin() : r === "home" ? router.replace("/") : setLists(r)),
      () => setLists(null),
    );
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만 부른다
  useEffect(() => void load(), []);

  // 쓰기 요청 하나. 성공이면 true. 409는 다른 탭·새벽 매칭이 먼저 처리한 것이라 목록을 새로 부른다.
  // 404도 같다: 다른 후보가 연결되면 백엔드가 나머지 대기 후보 행을 지워 그 후보 id가 없어진다(PR #46 리뷰)
  async function write(path: string): Promise<boolean> {
    const { status, code } = await memberWrite("POST", path, undefined);
    if (status === 204) return true;
    if (status === 401) goLogin();
    else if (status === 403) show({ text: "관리자 권한이 없어요." });
    else if (code === "ADMIN_ALREADY_PROCESSED" || status === 409 || status === 404) show({ text: "이미 처리된 회수예요. 목록을 새로 불러왔어요." });
    else show({ text: "처리하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
    return false;
  }

  function accept(r: AdminRecallItem, c: AdminRecallItem["candidates"][number]) {
    setConfirm({
      title: "이 제품으로 연결할까요?",
      from: r.productName,
      to: productLabel(c.product),
      note: "이 제품을 서랍에 담은 회원에게 다음 날 09:00에 회수 알림 메일이 가요.",
      label: "연결",
      run: async () => {
        if (await write(`/api/admin/recall-candidates/${c.id}/accept`)) show({ text: "연결했어요." });
        await load();
      },
    });
  }

  function reject(r: AdminRecallItem, c: AdminRecallItem["candidates"][number]) {
    const last = r.candidates.length === 1;
    setConfirm({
      title: "이 후보는 아닌가요?",
      from: r.productName,
      to: productLabel(c.product),
      note: last ? "마지막 후보라 이 회수는 \"후보 없음\"으로 옮겨져요. 되돌리는 기능은 없어요." : "후보에서 빼면 되돌리는 기능은 없어요.",
      label: "아님",
      run: async () => {
        if (await write(`/api/admin/recall-candidates/${c.id}/reject`)) show({ text: last ? "\"후보 없음\"으로 옮겼어요." : "후보에서 뺐어요." });
        await load();
      },
    });
  }

  // 후보 전부 아님. API가 후보 단위라 하나씩 보내고, 실패하면 거기서 멈춘다(이미 보낸 것은 처리된 채로 남는다)
  function rejectAll(r: AdminRecallItem) {
    setConfirm({
      title: `후보 ${r.candidates.length}개를 모두 아님으로 할까요?`,
      from: r.productName,
      to: "맞는 우리 제품 없음",
      note: "이 회수는 \"후보 없음\"으로 옮겨지고 알림은 가지 않아요. 되돌리는 기능은 없어요.",
      label: "모두 아님",
      danger: true,
      run: async () => {
        let done = 0;
        for (const c of r.candidates) {
          if (!(await write(`/api/admin/recall-candidates/${c.id}/reject`))) break;
          done++;
        }
        if (done === r.candidates.length) show({ text: "\"후보 없음\"으로 옮겼어요." });
        await load();
      },
    });
  }

  function unlink(r: AdminRecallItem) {
    setConfirm({
      title: "연결을 해제할까요?",
      from: r.productName,
      to: r.linkedProduct ? productLabel(r.linkedProduct) : "",
      note: "이미 보낸 메일은 취소되지 않아요. 해제한 짝은 다시 자동 연결되지 않아요.",
      label: "연결 해제",
      danger: true,
      run: async () => {
        if (await write(`/api/admin/recalls/${r.id}/unlink`)) show({ text: "연결을 해제했어요." });
        await load();
      },
    });
  }

  if (lists === null)
    return (
      <LoadError
        title="회수 목록을 불러오지 못했어요"
        retry={() => {
          setLists(undefined);
          load();
        }}
      />
    );
  if (lists === undefined) return <p className="text-ink-muted">불러오는 중…</p>;

  const rows = lists[tab];
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">회수 검수</h1>
        <p className="mt-1 text-sm break-keep text-ink-muted">
          식약처 회수 목록을 우리 제품과 잇습니다. 연결하면 그 제품을 서랍에 담은 회원에게 다음 날 09:00에 알림이 가요.
        </p>
      </div>
      <div role="tablist" className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === tab}
            onClick={() => setTab(t.key)}
            className={`rounded-full border px-4 py-2 text-sm font-bold ${
              t.key === tab ? "border-brand-700 bg-brand-700 text-white" : "border-brand-200 bg-white text-ink-soft hover:border-brand-500"
            }`}
          >
            {t.label}
            <span className="ml-1.5 tabular-nums">{lists[t.key].length}</span>
          </button>
        ))}
      </div>
      <p className="rounded-tile border border-dashed border-brand-200 bg-white px-4 py-3 text-sm break-keep text-ink-muted">
        {TABS.find((t) => t.key === tab)!.help}
      </p>
      {rows.length === 0 ? (
        <div className="rounded-hero border border-line bg-white p-14 text-center text-ink-muted">
          <p className="text-lg font-bold text-ink">{tab === "PENDING_REVIEW" ? "검수할 회수가 없어요" : "해당하는 회수가 없어요"}</p>
          <p className="mt-1">새 회수는 매일 새벽 수집 뒤에 여기 올라와요.</p>
        </div>
      ) : (
        rows.map((r) => (
          <section key={r.id} className="grid overflow-hidden rounded-card border border-line bg-white shadow-card md:grid-cols-[360px_1fr]">
            <RecallBox r={r} />
            {tab === "PENDING_REVIEW" && (
              <div className="px-5 py-4">
                <div className="mb-1 flex items-center justify-between text-sm text-ink-muted">
                  <span>우리 제품 후보 {r.candidates.length}개 · 유사도</span>
                  {r.candidates.length > 1 && (
                    <button type="button" onClick={() => rejectAll(r)} className={danger}>
                      모두 아님
                    </button>
                  )}
                </div>
                {r.candidates.map((c) => (
                  <div key={c.id} className="grid grid-cols-[56px_1fr_auto] items-center gap-4 border-t border-line-soft py-3 first-of-type:border-t-0">
                    <div className="text-center">
                      <b className="block text-lg tabular-nums">{Math.round(c.score * 100)}</b>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-track">
                        <i className="block h-full bg-brand-500" style={{ width: `${c.score * 100}%` }} />
                      </div>
                    </div>
                    <ProductLine p={c.product} recall={r} />
                    <div className="flex gap-2">
                      <button type="button" onClick={() => reject(r, c)} className={secondary}>
                        아님
                      </button>
                      <button type="button" onClick={() => accept(r, c)} className={primary}>
                        연결
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {tab === "LINKED" && r.linkedProduct && (
              <div className="flex items-center justify-between gap-4 p-5">
                <div className="min-w-0">
                  <p className="text-sm text-ink-muted">
                    <span className={`mr-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${r.matchStatus === "CONFIRMED" ? "bg-ok-bg text-ok-fg" : "bg-neutral-bg text-neutral-fg"}`}>
                      {r.matchStatus === "CONFIRMED" ? "확정" : "자동"}
                    </span>
                    {day(r.matchedAt)} 연결
                  </p>
                  <div className="mt-2">
                    <ProductLine p={r.linkedProduct} recall={r} />
                  </div>
                </div>
                <button type="button" onClick={() => unlink(r)} className={danger}>
                  연결 해제
                </button>
              </div>
            )}
            {tab === "NO_MATCH" && <p className="p-5 text-sm text-ink-muted">맞는 우리 제품 후보가 없어요.</p>}
          </section>
        ))
      )}
      {confirm && <ConfirmDialog c={confirm} onClose={() => setConfirm(null)} />}
      {toast}
    </div>
  );
}

// 세 탭을 함께 부른다. 비로그인·권한 없음이면 갈 곳을 돌려준다
async function fetchLists(): Promise<Lists | "login" | "home"> {
  const me = await api<Me>("/api/me");
  if (!("data" in me)) return "login";
  if (me.data.role !== "ADMIN") return "home";
  const res = await Promise.all(TABS.map((t) => api<{ items: AdminRecallItem[] }>(`/api/admin/recalls?status=${t.key}`)));
  // 관리자 세션은 30분 무활동이면 끊긴다. 401·403이면 로그인부터 다시, 다른 4xx는 불러오기 오류로(PR #46 리뷰)
  const lists: Partial<Lists> = {};
  for (const [i, t] of TABS.entries()) {
    const r = res[i];
    if (!("data" in r)) {
      if (r.error.code === "UNAUTHORIZED" || r.error.code === "FORBIDDEN") return "login";
      throw new Error(`관리자 회수 목록 오류: ${r.error.code}`);
    }
    lists[t.key] = r.data.items;
  }
  return lists as Lists;
}

const primary ="min-h-11 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-50";
const secondary = "min-h-11 rounded-xl border border-line bg-white px-3.5 text-sm font-bold text-ink-soft hover:border-brand-500 disabled:opacity-50";
const danger = "min-h-11 rounded-xl border border-recall-border bg-white px-3.5 text-sm font-bold text-recall-fg hover:bg-recall-bg disabled:opacity-50";

function RecallBox({ r }: { r: AdminRecallItem }) {
  const rows: [string, ReactNode][] = [
    ["제조사", r.manufacturer ?? "—"],
    ["신고번호", r.reportNo ?? <span className="rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-bold text-warn-fg">없음</span>],
    ["유통기한", r.expiryText ?? "—"],
    ["등록일", `${day(r.registeredAt)}${r.grade ? ` · ${r.grade}` : ""}`],
  ];
  return (
    <div className="border-recall-border bg-recall-bg p-5 md:border-r">
      <p className="text-xs font-bold text-recall-fg">식약처 회수</p>
      <h2 className="mt-1.5 text-lg leading-snug font-bold break-keep">{r.productName}</h2>
      <dl className="mt-2 text-sm leading-7 text-ink-soft">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[72px_1fr]">
            <dt className="text-ink-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2.5 rounded-xl border border-recall-border bg-white px-3 py-2.5 text-sm font-bold break-keep text-recall-fg">{r.reason ?? "사유 없음"}</p>
    </div>
  );
}

// 제품명(새 탭으로 상세) + 제조사 · 신고번호. 제조사가 회수와 같으면 배지로 짚어 준다
function ProductLine({ p, recall }: { p: AdminProductRef; recall: AdminRecallItem }) {
  const same = !!p.manufacturer && sameMaker(p.manufacturer, recall.manufacturer);
  return (
    <div className="min-w-0">
      <a href={`/products/${p.id}`} target="_blank" rel="noopener" className="font-bold break-keep text-ink hover:text-brand-700 hover:underline">
        {p.name} ↗
      </a>
      <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
        <span>{p.manufacturer ?? "제조사 없음"}</span>
        {same && <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[11px] font-bold text-ok-fg">제조사 같음</span>}
        <span>· {p.reportNo}</span>
      </p>
    </div>
  );
}

// 확인 창. 누른 뒤 요청이 끝날 때까지 버튼을 잠가 두 번 보내지 않게 한다
function ConfirmDialog({ c, onClose }: { c: Confirm; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="admin-confirm-title"
      onClose={onClose}
      onCancel={(e) => busy && e.preventDefault()}
      className="m-auto w-[min(28rem,calc(100%-3rem))] rounded-panel bg-white p-6 text-ink shadow-xl backdrop:bg-ink/40"
    >
      <p id="admin-confirm-title" className="text-lg font-extrabold">
        {c.title}
      </p>
      <p className="mt-2 text-sm leading-6 break-keep text-ink-soft">
        <b className="text-ink">{c.from}</b>
        <br />→ {c.to}
      </p>
      <p className="mt-3 rounded-xl bg-warn-bg px-3 py-2.5 text-sm break-keep text-warn-fg">{c.note}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={() => ref.current?.close()} className={secondary}>
          취소
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await c.run();
            // 다시 불러오기가 실패하면 화면이 LoadError로 바뀌어 dialog가 close 이벤트 없이 사라진다.
            // close 이벤트에 기대지 않고 직접 지워, 다시 시도 뒤 같은 확인 창이 또 뜨지 않게 한다(PR #46 리뷰)
            onClose();
          }}
          className={c.danger ? danger : primary}
        >
          {busy ? "처리 중…" : c.label}
        </button>
      </div>
    </dialog>
  );
}

function productLabel(p: AdminProductRef) {
  return p.manufacturer ? `${p.name} (${p.manufacturer})` : p.name;
}

function day(t: string | null) {
  return t ? t.slice(0, 10) : "—";
}

// (주)·주식회사·공장명 같은 표기 차이를 지우고 비교한다. 판단 보조용이라 대략 맞으면 된다
function sameMaker(a: string, b: string | null) {
  const norm = (s: string) => s.replace(/\(주\)|㈜|주식회사|\(.*?\)|\s/g, "").replace(/(제?\d*공장|지점).*$/, "");
  return !!b && norm(a) !== "" && norm(a) === norm(b);
}
