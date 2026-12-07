import type { Metadata } from "next";
import { DrawerView } from "@/components/DrawerView";

// 회원마다 다른 화면이라 검색 결과에 나올 이유가 없다
export const metadata: Metadata = {
  title: "내 서랍",
  robots: { index: false, follow: false },
};

// DESIGN.md 8.5, 시안(2026-12-07 사용자 확정): 왼쪽 프로필·메뉴, 오른쪽 상태 카드·담은 영양제.
// 내용은 브라우저에서 받는다(세션 쿠키가 브라우저에만 있다). 틀은 미리 만들어진다
export default function DrawerPage() {
  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-8">
      <DrawerView />
    </main>
  );
}
