import type { Metadata } from "next";
import { EmailVerifyView } from "@/components/EmailVerifyView";

// 메일 링크(/email/verify?token=)로 여는 화면. 주소에 확인 토큰이 있어 다른 사이트로 가는 요청에 주소를 싣지 않는다(no-referrer).
// 토큰은 화면이 읽자마자 주소창에서도 지운다(EmailVerifyView)
export const metadata: Metadata = {
  title: "이메일 확인",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function EmailVerifyPage() {
  return (
    <main className="mx-auto w-full max-w-[480px] px-6 py-16">
      <EmailVerifyView />
    </main>
  );
}
