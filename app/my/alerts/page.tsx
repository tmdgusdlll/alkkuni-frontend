import type { Metadata } from "next";
import { AlertSettingsView } from "@/components/AlertSettingsView";

// 회원마다 다른 화면이라 검색 결과에 나올 이유가 없다
export const metadata: Metadata = {
  title: "알림 설정",
  robots: { index: false, follow: false },
};

// 회수 알림 받을 이메일과 알림 켜기·끄기(백엔드 4단계 ②). 내 서랍과 같은 왼쪽 프로필·메뉴
export default function AlertsPage() {
  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-8">
      <AlertSettingsView />
    </main>
  );
}
