"use client";

import { useState } from "react";
import { TAGS, UNKNOWN_TAG } from "@/components/NewsList";
import { companyName } from "@/lib/format";
import type { NewsItem } from "@/types/api";

// 1·2등급은 위해도가 높다. 등급은 원문("1등급" 등)이라 앞 글자로 본다
const isSevere = (grade: string | null) => !!grade && (grade.startsWith("1") || grade.startsWith("2"));
// 검색 비교용: 공백을 없애고 대문자로("비타민D" = "비타민 D", "gnc" = "GNC")
const key = (s: string) => s.replace(/\s+/gu, "").toUpperCase();

// /news 검색(제품명·제조사)과 등급 거르기(2026-12-09 사용자). 받은 한 페이지 안에서만 거른다.
// ponytail: 화면 안 거르기라 한 페이지(50건)를 넘는 소식은 못 찾는다. 소식이 50건을 넘으면 백엔드 검색 조건으로 옮긴다
export function NewsTimeline({ items, totalCount }: { items: NewsItem[]; totalCount: number }) {
  const [q, setQ] = useState("");
  const [onlySevere, setOnlySevere] = useState(false);
  const severeCount = items.filter((n) => isSevere(n.grade)).length;
  // 소식이 한 페이지(50건, 백엔드 상한)를 넘으면 검색·등급 숫자는 이 페이지 기준이라 밝힌다
  const partial = totalCount > items.length;
  const word = key(q);
  // 제조사는 카드에 보이는 이름("(주)OO")과 원문("주식회사 OO") 둘 다로 찾는다
  const matches = (n: NewsItem) =>
    [n.title, n.manufacturer ?? "", n.manufacturer ? companyName(n.manufacturer) : ""].some((s) => key(s).includes(word));
  const shown = items.filter((n) => (!onlySevere || isSevere(n.grade)) && (!word || matches(n)));

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <label className="flex h-11 min-w-0 flex-[1_1_260px] items-center rounded-full border border-line bg-white px-4 focus-within:border-brand-500 sm:max-w-[360px]">
          <span className="sr-only">제품명·제조사로 찾기</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="제품명·제조사로 찾기"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted"
          />
        </label>
        <Chip pressed={!onlySevere} onClick={() => setOnlySevere(false)}>
          전체 {totalCount}
        </Chip>
        <Chip pressed={onlySevere} onClick={() => setOnlySevere(true)}>
          1·2등급 {severeCount}
        </Chip>
        {partial && <span className="text-xs text-ink-muted">검색·등급은 이 페이지 {items.length}건 안에서만 찾아요</span>}
      </div>
      {shown.length === 0 ? <p className="mt-10 text-center text-ink-muted">찾는 소식이 없어요.</p> : <Timeline items={shown} />}
    </>
  );
}

// 탐색 화면 필터 칩과 같은 모양(눌림 = 진한 파랑)
function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="inline-flex h-9 items-center rounded-full border border-line px-3.5 text-sm text-ink-soft tabular-nums aria-pressed:border-brand-700 aria-pressed:bg-brand-700 aria-pressed:font-bold aria-pressed:text-white"
    >
      {children}
    </button>
  );
}

// 월별 타임라인(2026-11-21 시안 A-2). 달 머리글 아래 세로선 + 카드, 사유는 카드 아래 코랄 띠.
// 머리글에 건수를 쓰지 않는다. 한 달이 두 페이지에 걸치면 이 페이지에 보이는 수만 세게 된다
function Timeline({ items }: { items: NewsItem[] }) {
  // 백엔드가 등록일 최신순(날짜 없음은 맨 뒤)으로 주므로 순서대로 묶기만 한다
  const groups: { key: string; items: NewsItem[] }[] = [];
  for (const n of items) {
    const key = n.date?.slice(0, 7) ?? "";
    if (groups.at(-1)?.key !== key) groups.push({ key, items: [] });
    groups.at(-1)!.items.push(n);
  }

  return (
    <div className="mt-2">
      {groups.map((g) => (
        <section key={g.key} className="mt-8">
          <h2 className="text-lg font-extrabold text-ink">{g.key ? `${g.key.slice(0, 4)}년 ${Number(g.key.slice(5))}월` : "날짜 없음"}</h2>
          <ol className="mt-3 ml-1.5 flex flex-col gap-3 border-l-2 border-line pl-7">
            {g.items.map((n) => (
              <TimelineCard key={`${n.type}-${n.id}`} n={n} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function TimelineCard({ n }: { n: NewsItem }) {
  const tag = TAGS[n.type] ?? UNKNOWN_TAG;
  return (
    <li className="relative">
      {/* 세로선 위의 점. 카드 바깥(왼쪽)에 그려서, 코랄 띠 모서리를 자르는 overflow-hidden은 안쪽 상자에만 둔다 */}
      <span aria-hidden="true" className="absolute top-[22px] -left-[37px] size-3 rounded-full border-[3px] border-white bg-recall-fill ring-1 ring-recall-border" />
      <div className="overflow-hidden rounded-tile border border-line bg-white shadow-card">
        <div className="px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${tag.tone}`}>{tag.label}</span>
            {n.grade && <GradeBadge grade={n.grade} />}
            {n.date && <span className="ml-auto text-sm tabular-nums text-ink-muted">{Number(n.date.slice(8))}일</span>}
          </div>
          <p className="mt-2 font-bold break-keep text-ink">{n.title}</p>
          {n.manufacturer && <p className="mt-0.5 text-xs text-ink-muted">제조사 {companyName(n.manufacturer)}</p>}
        </div>
        {n.reason && (
          <p className="flex items-start gap-2 border-t border-recall-border bg-recall-bg px-5 py-2.5 text-sm text-recall-fg">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 size-3.5 shrink-0">
              <path d="M12 3 2 20h20zM12 10v4M12 17h.01" />
            </svg>
            <span>
              회수 사유 <b className="font-bold break-keep text-ink">{n.reason}</b>
            </span>
          </p>
        )}
      </div>
    </li>
  );
}

// 1·2등급은 진한 코랄(위해도가 높음), 그 밖(3등급·자율회수 등 원문)은 노랑
function GradeBadge({ grade }: { grade: string }) {
  const severe = isSevere(grade);
  return (
    <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${severe ? "bg-recall-fg text-white" : "bg-warn-bg text-warn-fg"}`}>{grade}</span>
  );
}
