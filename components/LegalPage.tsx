import type { ReactNode } from "react";

// 이용약관·개인정보처리방침 공통 틀. 문서 본문이라 글 폭을 좁게(720px) 둔다
export function LegalPage({ title, effectiveDate, children }: { title: string; effectiveDate: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[720px] px-6 py-10">
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">{title}</h1>
      <p className="mt-2 text-sm text-ink-muted">시행일 {effectiveDate}</p>
      <div className="mt-8 space-y-8 leading-relaxed text-ink-soft [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-ink [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_table]:w-full [&_table]:text-sm [&_td]:border [&_td]:border-line [&_td]:p-2 [&_td]:align-top [&_th]:border [&_th]:border-line [&_th]:bg-surface [&_th]:p-2 [&_th]:text-left">
        {children}
      </div>
    </main>
  );
}

// 문의처. 처리방침의 보호책임자·약관 문의가 같이 쓴다
export const CONTACT_EMAIL = "leesh27955@gmail.com";
