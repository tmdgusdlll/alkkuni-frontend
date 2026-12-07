"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FormIcon } from "@/components/FormIcon";
import { LoadError } from "@/components/LoadError";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { displayAmount, splitBrandName } from "@/lib/format";
import { drawerWrite, goLogin } from "@/lib/session";
import type { DrawerItem, DrawerResponse, Me } from "@/types/api";

type Loaded = { me: Me; drawer: DrawerResponse };

// 내 서랍 본문. 로그인 정보와 서랍을 브라우저에서 같이 받는다. 비로그인(401)이면 로그인 뒤 이 화면으로 돌아오게 보낸다
export function DrawerView() {
  // undefined: 불러오는 중, null: 오류
  const [data, setData] = useState<Loaded | null | undefined>(undefined);
  const [toast, show] = useToast();

  function load() {
    Promise.all([api<Me>("/api/me"), api<DrawerResponse>("/api/drawer")])
      .then(([me, drawer]) => {
        // 비로그인(/api/me 401)일 때만 로그인으로. 로그인했는데 서랍만 실패하면 오류 화면을 보여준다.
        // 그러지 않으면 /login이 로그인한 사용자를 다시 이 화면으로 보내 둘이 끝없이 오간다(PR #36 리뷰)
        if (!("data" in me)) return goLogin();
        if (!("data" in drawer)) return setData(null);
        setData({ me: me.data, drawer: drawer.data });
      })
      .catch(() => setData(null));
  }

  useEffect(load, []);

  if (data === null)
    return (
      <LoadError
        title="서랍을 불러오지 못했어요"
        retry={() => {
          setData(undefined);
          load();
        }}
      />
    );
  if (data === undefined) return <p className="text-ink-muted">불러오는 중…</p>;

  const { me, drawer } = data;
  const setItems = (update: (items: DrawerItem[]) => DrawerItem[]) =>
    setData((d) => d && { ...d, drawer: { ...d.drawer, items: update(d.drawer.items) } });

  async function remove(item: DrawerItem, index: number) {
    const status = await drawerWrite("DELETE", item.productId);
    if (status === 401) return goLogin();
    if (status !== 204) return show({ text: "빼지 못했어요. 잠시 뒤 다시 시도해 주세요." });
    setItems((items) => items.filter((i) => i.productId !== item.productId));
    // 목록에서 빠진 제품은 다시 담을 수 없어(백엔드 404) 되돌리기를 두지 않는다
    if (item.delisted) return show({ text: "서랍에서 뺐어요." });
    show({
      text: "서랍에서 뺐어요.",
      action: {
        label: "되돌리기",
        onClick: async () => {
          const back = await drawerWrite("PUT", item.productId);
          if (back !== 204) return show({ text: "되돌리지 못했어요." });
          // 화면에서는 원래 자리로. 다시 불러오면 방금 담은 것으로 맨 앞에 온다
          setItems((items) => [...items.slice(0, index), item, ...items.slice(index)]);
        },
      },
    });
  }

  const items = drawer.items;
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[260px_1fr]">
      <Profile me={me} />
      <div className="min-w-0">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">내 서랍</h1>
        {items.length === 0 ? (
          <Empty />
        ) : (
          <>
            <Summary items={items} limit={drawer.limit} />
            <div className="mt-8 flex items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold text-ink">담아둔 영양제</h2>
              <Link
                href="/search"
                className="rounded-full border border-brand-700 px-4 py-2 text-sm font-bold whitespace-nowrap text-brand-700 hover:bg-brand-50"
              >
                + 영양제 추가
              </Link>
            </div>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {items.map((item, i) => (
                <Card key={item.productId} item={item} onRemove={() => remove(item, i)} />
              ))}
              {/* DESIGN.md 7.7 준비 중 카드 */}
              <li className="relative flex items-center gap-4 rounded-card border-2 border-dashed border-brand-200 p-5">
                <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-tile bg-neutral-bg text-neutral-fg">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5">
                    <path d="M5 7h14M5 12h10M5 17h6" />
                  </svg>
                </span>
                <div className="min-w-0 flex-1 break-keep">
                  <p className="font-bold text-ink">내 서랍 성분 합산 보기</p>
                  <p className="text-sm text-ink-muted">담은 영양제 성분을 한 번에 더해 봐요</p>
                </div>
                <span className="shrink-0 rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-bold text-warn-fg">준비 중</span>
              </li>
            </ul>
          </>
        )}
      </div>
      {toast}
    </div>
  );
}

const PROVIDER = {
  KAKAO: { label: "카카오", mark: "K", tone: "bg-[#FEE500] text-black/85" },
  NAVER: { label: "네이버", mark: "N", tone: "bg-[#03C75A] text-white" },
  GOOGLE: { label: "Google", mark: "G", tone: "border border-line bg-white text-ink" },
};

// 왼쪽 프로필·메뉴. 계정 관리는 헤더 아바타 메뉴에 있다(2026-12-07 사용자)
function Profile({ me }: { me: Me }) {
  const name = me.nickname ?? "회원";
  const provider = me.provider && PROVIDER[me.provider];
  return (
    <aside className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-card bg-surface p-5">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-lime-bg text-lg font-bold text-lime-fg">
          {[...name][0]}
        </span>
        <div className="min-w-0">
          <p className="truncate font-bold text-ink">{name}</p>
          {/* 제공자별로 따로 가입돼 다른 제공자로 들어오면 서랍이 비어 보여 알려 준다 */}
          {provider && (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-muted">
              <span aria-hidden="true" className={`grid size-4 place-items-center rounded-full text-[10px] font-extrabold ${provider.tone}`}>
                {provider.mark}
              </span>
              {provider.label} 로그인
            </p>
          )}
        </div>
      </div>
      <nav aria-label="마이페이지" className="flex flex-col gap-1 text-[15px]">
        <span aria-current="page" className="rounded-xl bg-brand-50 px-4 py-3 font-bold text-brand-700">
          내 서랍
        </span>
        <span className="flex items-center gap-2 px-4 py-3 text-ink-muted">
          알림 설정
          <span className="ml-auto rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-bold text-warn-fg">준비 중</span>
        </span>
      </nav>
    </aside>
  );
}

// 상태 카드. 회수 숫자는 회수 알림(백엔드 4단계) 때 더한다. 지금은 아는 숫자만
function Summary({ items, limit }: { items: DrawerItem[]; limit: number }) {
  const notProduced = items.filter((i) => !i.recentlyProduced && !i.delisted).length;
  const delisted = items.filter((i) => i.delisted).length;
  return (
    <div className="mt-5 flex flex-wrap items-center gap-4 rounded-panel border border-brand-200 bg-brand-50 p-5">
      <p className="min-w-48 flex-1 font-extrabold break-keep text-brand-800">담아 둔 영양제를 한곳에서 확인해요</p>
      <dl className="grid w-full grid-cols-3 gap-2 sm:w-auto">
        <Stat label="담은 영양제" value={items.length} unit={` / ${limit}개`} />
        <Stat label="최근 생산 없음" value={notProduced} unit="개" tone="text-neutral-fg" />
        <Stat label="목록에서 빠짐" value={delisted} unit="개" tone="text-warn-fg" />
      </dl>
    </div>
  );
}

function Stat({ label, value, unit, tone = "text-ink" }: { label: string; value: number; unit: string; tone?: string }) {
  return (
    // 폰(360px)에서는 칸이 좁아 라벨을 낱말 단위로 줄바꿈한다(PR #36 리뷰)
    <div className="rounded-tile bg-white px-3 py-3 sm:w-32 sm:px-4">
      <dt className="text-xs break-keep text-ink-muted">{label}</dt>
      <dd className={`text-2xl font-extrabold tabular-nums ${tone}`}>
        {value}
        <small className="text-xs font-medium text-ink-muted">{unit}</small>
      </dd>
    </div>
  );
}

function Card({ item, onRemove }: { item: DrawerItem; onRemove: () => void }) {
  const { brand, name } = splitBrandName(item.brand?.name ?? null, item.name);
  return (
    <li
      className={`relative flex gap-4 rounded-card border border-line p-5 ${
        item.delisted ? "border-dashed bg-surface" : "bg-white shadow-card hover:border-brand-200"
      }`}
    >
      <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-tile bg-brand-50">
        <FormIcon form={item.form} imageUrl={item.imageUrl} size={48} />
      </span>
      <div className="min-w-0 flex-1 pr-8">
        {brand && <p className="truncate text-xs font-bold text-ink-soft">{brand}</p>}
        {item.delisted ? (
          // 상세 API가 404라 링크를 걸지 않는다
          <p className="font-bold break-keep text-ink-soft">{name}</p>
        ) : (
          // 카드 전체를 누를 수 있게 링크 영역을 카드에 펼친다(빼기 버튼은 그 위에 따로 놓인다)
          <Link href={`/products/${item.productId}`} className="font-bold break-keep text-ink after:absolute after:inset-0 hover:text-brand-700">
            {name}
          </Link>
        )}
        <IngredientLine item={item} />
        {item.delisted ? (
          <p className="mt-2 inline-block rounded-full bg-warn-bg px-2.5 py-1 text-xs font-bold text-warn-fg">식약처 목록에서 빠진 제품이에요</p>
        ) : (
          !item.recentlyProduced && (
            <p className="mt-2 inline-block rounded-full bg-neutral-bg px-2.5 py-1 text-xs font-bold text-neutral-fg">최근 생산 실적이 없는 제품이에요</p>
          )
        )}
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${item.name} 서랍에서 빼기`}
        className="absolute top-4 right-4 z-10 grid size-9 place-items-center rounded-full hover:bg-recall-bg"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="var(--color-recall-fill)" className="size-5">
          <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
        </svg>
      </button>
    </li>
  );
}

// 카드 둘째 줄 "비타민 C 1,000mg 외 2종". 함량이 없으면(계산 못 함·검수 대기·오류 의심) 이름만,
// 하루치인지 확인 못 한 함량에는 검색 카드처럼 "표시 기준량"을 붙인다
function IngredientLine({ item }: { item: DrawerItem }) {
  const g = item.mainIngredient;
  if (!g) return null;
  const amount = g.dailyAmount === null ? null : displayAmount(g.dailyAmount, g.dailyUnit, g.displayUnit);
  const daily = item.basisCheck === "DAILY" || item.basisCheck === "PER_SERVING";
  return (
    <p className="mt-0.5 text-sm break-keep text-ink-soft">
      {g.name}
      {amount && (
        <>
          {" "}
          <b className="tabular-nums">
            {amount.value}
            {amount.unit}
          </b>
        </>
      )}
      {item.ingredientCount > 1 && ` 외 ${item.ingredientCount - 1}종`}
      {amount && !daily && <span className="ml-1.5 text-xs text-ink-muted">표시 기준량</span>}
    </p>
  );
}

function Empty() {
  return (
    <div className="mt-6 flex flex-col items-center rounded-hero bg-surface px-6 py-14 text-center">
      <span aria-hidden="true" className="grid size-20 place-items-center rounded-3xl bg-white text-brand-500">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-10">
          <rect x="4" y="5" width="16" height="14" rx="2" />
          <path d="M4 12h16M10 15.5h4" />
        </svg>
      </span>
      <p className="mt-5 text-lg font-extrabold text-ink">아직 담은 영양제가 없어요</p>
      <p className="mt-1 break-keep text-ink-muted">제품 상세에서 ‘서랍에 담기’를 누르면 여기에 모여요.</p>
      <Link href="/search" className="mt-6 rounded-full bg-brand-700 px-6 py-3 font-bold text-white hover:bg-brand-800 hover:text-white">
        영양제 검색하기
      </Link>
    </div>
  );
}
