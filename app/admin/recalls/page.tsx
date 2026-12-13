import type { Metadata } from "next";
import { AdminRecallsView } from "@/components/AdminRecallsView";

// 관리자 화면. 실제 보호는 API 권한(ADMIN)이 하고, 검색 결과에도 나오지 않게 한다
export const metadata: Metadata = {
  title: "회수 검수",
  robots: { index: false, follow: false },
};

// 식약처 회수를 우리 제품과 잇는 검수 화면(백엔드 4단계 ④). 아이패드 가로(1180px) 기준
export default function AdminRecallsPage() {
  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-8">
      <AdminRecallsView />
    </main>
  );
}
