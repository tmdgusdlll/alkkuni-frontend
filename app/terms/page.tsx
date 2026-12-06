import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "이용약관",
  description: "알꾼이 서비스 이용약관",
};

export default function TermsPage() {
  return (
    <LegalPage title="이용약관" effectiveDate="2026.12.07">
      <section>
        <h2>1. 목적</h2>
        <p>이 약관은 알꾼이 운영자(이하 &ldquo;운영자&rdquo;)가 제공하는 알꾼이 서비스의 이용 조건을 정해요.</p>
      </section>

      <section>
        <h2>2. 서비스 내용</h2>
        <ul>
          <li>식품의약품안전처 식품안전나라 공공데이터로 건강기능식품의 성분·함량을 검색하고 비교하는 기능</li>
          <li>회원에게 제공하는 기능(내 서랍, 회수 알림 등). 준비되는 대로 열어요.</li>
        </ul>
        <p className="mt-2">검색과 비교는 로그인 없이 무료로 쓸 수 있어요.</p>
      </section>

      <section>
        <h2>3. 정보의 한계</h2>
        <ul>
          <li>알꾼이는 의학적 진단이나 처방을 대신하지 않아요. 섭취는 의사·약사와 상담해 결정해 주세요.</li>
          <li>성분·함량은 공공데이터 원문을 자동으로 읽어 보여주므로 실제 제품 표시와 다를 수 있어요. 구매 전에 제품 표시를 확인해 주세요.</li>
          <li>운영자는 정보를 정확하게 유지하려고 노력하지만, 공공데이터 자체의 오류나 갱신 지연으로 생긴 손해에는 책임을 지지 않아요. 운영자의 고의나 중대한 과실이 있는 경우는 예외예요.</li>
        </ul>
      </section>

      <section>
        <h2>4. 회원</h2>
        <ul>
          <li>카카오·네이버·Google 계정으로 로그인하면 회원이 돼요. 만 14세 미만은 가입할 수 없어요.</li>
          <li>회원은 언제든 탈퇴를 요청할 수 있어요. 처리 방법은 <Link className="text-brand-700 underline" href="/privacy">개인정보처리방침</Link>을 따라요.</li>
          <li>다른 사람의 계정을 쓰면 안 돼요.</li>
        </ul>
      </section>

      <section>
        <h2>5. 금지 행위</h2>
        <ul>
          <li>서비스 운영을 방해하는 과도한 요청, 자동화 도구로 대량 수집하는 행위</li>
          <li>서비스의 보안 장치를 우회하거나 무력화하는 행위</li>
        </ul>
        <p className="mt-2">이런 행위가 확인되면 이용을 제한할 수 있어요.</p>
      </section>

      <section>
        <h2>6. 제휴 링크</h2>
        <p>
          제품 상세의 &ldquo;네이버 쇼핑에서 보기&rdquo;는 네이버 쇼핑 커넥트 제휴 링크예요. 이 링크로 구매하면 운영자가 수수료를 받을 수 있어요.
          구매와 결제는 네이버에서 이뤄지고, 운영자는 거래 당사자가 아니에요.
        </p>
      </section>

      <section>
        <h2>7. 서비스 변경과 중단</h2>
        <p>운영자는 서비스 내용을 바꾸거나 중단할 수 있어요. 회원에게 영향이 큰 변경은 미리 알려요.</p>
      </section>

      <section>
        <h2>8. 약관 변경</h2>
        <p>약관이 바뀌면 시행 7일 전부터 이 페이지에 알려요. 회원에게 불리한 변경은 30일 전부터 알려요.</p>
      </section>

      <section>
        <h2>9. 문의</h2>
        <p>
          <a className="text-brand-700 underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
      </section>
    </LegalPage>
  );
}
