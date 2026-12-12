import type { Metadata } from "next";
import { CONTACT_EMAIL, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "개인정보처리방침",
  description: "알꾼이가 어떤 개인정보를 왜 받고, 얼마나 보관하고, 어떻게 지우는지 알려 드려요",
};

// 개인정보 보호법 제30조 처리방침. 항목은 실제 저장하는 것만 적는다(백엔드 Member·SocialAccount·Spring Session, 2026-12-06 기준).
// 저장 항목이나 보관 기간이 바뀌면 이 문서와 시행일을 같이 고친다. 2026-12-12: 회수 알림 이메일 직접 입력·알림 받기 설정을 더함(백엔드 V29)
export default function PrivacyPage() {
  return (
    <LegalPage title="개인정보처리방침" effectiveDate="2026.12.12">
      <p>
        알꾼이(이하 &ldquo;서비스&rdquo;)는 개인정보 보호법에 따라 이용자의 개인정보를 보호하고, 관련 고충을 빠르게 처리하기 위해
        다음과 같이 개인정보처리방침을 둡니다.
      </p>

      <section>
        <h2>1. 처리하는 개인정보와 목적</h2>
        <p>검색·성분 비교 등 대부분의 기능은 로그인 없이 쓸 수 있고, 이때는 회원 정보를 받지 않아요.</p>
        <table className="mt-3">
          <thead>
            <tr>
              <th>구분</th>
              <th>항목</th>
              <th>목적</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>소셜 로그인(필수)</td>
              <td>로그인한 서비스(카카오·네이버·Google)와 그 서비스의 회원 식별값, 이메일 주소, 이메일 인증 여부</td>
              <td>회원 식별, 로그인, 회수 알림 발송</td>
            </tr>
            <tr>
              <td>회수 알림(선택)</td>
              <td>알림 받을 이메일 주소(직접 입력한 경우), 회수 알림 받기 여부, 확인 메일 발송 기록</td>
              <td>서랍에 담은 제품의 회수 알림 발송, 입력한 주소가 본인 것인지 확인, 확인 메일 남용 방지</td>
            </tr>
            <tr>
              <td>소셜 로그인(선택)</td>
              <td>닉네임</td>
              <td>화면 표시</td>
            </tr>
            <tr>
              <td>자동 수집</td>
              <td>로그인 상태 쿠키, 접속 IP, 브라우저 정보, 접속 일시, 요청 주소</td>
              <td>로그인 유지, 부정 이용 방지, 장애 대응</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-3">
          닉네임은 카카오·네이버 동의 화면에서 동의하지 않아도 가입과 이용에 지장이 없어요. Google은 계정 이름을 이메일과 함께 제공해요.
          비밀번호는 받지 않아요.
        </p>
        <p className="mt-2">만 14세 미만은 가입할 수 없어요.</p>
      </section>

      <section>
        <h2>2. 보유 기간</h2>
        <ul>
          <li>회원 정보: 탈퇴하거나 삭제를 요청할 때까지</li>
          <li>로그인 상태(세션): 기본은 3시간 동안 이용이 없거나 로그인 뒤 1일까지, &ldquo;로그인 유지&rdquo;를 고르면 로그인 뒤 7일까지</li>
          <li>접속 기록: 서버 로그에 정해진 용량만큼만 남기고 오래된 것부터 지워요.</li>
          <li>백업: 장애 복구를 위해 데이터베이스를 매일 백업하고 30일 동안 보관한 뒤 지워요. 그래서 삭제한 정보도 약 30일 동안 백업에 남을 수 있어요(보관 기간이 지난 백업이 실제로 지워지기까지 며칠 더 걸릴 수 있어요).</li>
        </ul>
      </section>

      <section>
        <h2>3. 파기 절차와 방법</h2>
        <ol>
          <li>삭제 요청: 아래 이메일로 요청을 받으면 본인인지 확인한 뒤 지체 없이 회원 정보와 그 회원의 로그인 상태(세션)를 지워요.</li>
          <li>자동 파기: 보유 기간이 지난 세션·접속 기록·백업은 시스템이 자동으로 지워요(세션 만료 정리, 로그 용량 순환, 백업 30일 보관 뒤 삭제).</li>
          <li>파기 방법: 전자 파일은 데이터베이스와 저장소에서 지워 복구할 수 없게 해요. 종이 문서로 받는 개인정보는 없어요.</li>
        </ol>
      </section>

      <section>
        <h2>4. 제3자 제공</h2>
        <p>
          이용자의 개인정보를 제3자에게 제공하지 않아요. 법령에 따라 수사기관 등이 요구하는 경우는 예외예요. 제품 상세의 &ldquo;네이버 쇼핑에서
          보기&rdquo;를 누르면 네이버로 이동하는데, 이때 알꾼이 회원 정보는 전달하지 않아요.
        </p>
      </section>

      <section>
        <h2>5. 처리 위탁</h2>
        <table>
          <thead>
            <tr>
              <th>수탁자</th>
              <th>위탁 업무</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Amazon Web Services</td>
              <td>서버 운영과 데이터 보관(서울 리전)</td>
            </tr>
            <tr>
              <td>Amazon Web Services</td>
              <td>콘텐츠 전송과 보안(CloudFront·WAF). 접속 IP와 요청 정보가 이용자와 가까운 AWS 중계 서버를 거치며, 이 서버가 해외에 있을 수 있어요</td>
            </tr>
            <tr>
              <td>Amazon Web Services</td>
              <td>이메일 발송(이메일 확인 메일, 회수 알림. Amazon SES 서울 리전)</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section>
        <h2>6. 쿠키</h2>
        <p>
          로그인 상태를 유지하려고 쿠키(<code>SESSION</code>)와 보안용 쿠키(<code>XSRF-TOKEN</code>)를 써요. 광고·분석용 쿠키는 쓰지 않아요.
          브라우저 설정에서 쿠키를 막을 수 있지만, 그러면 로그인이 필요한 기능을 쓸 수 없어요.
        </p>
      </section>

      <section>
        <h2>7. 이용자의 권리</h2>
        <p>
          이용자는 언제든 자신의 개인정보를 열람·정정·삭제하거나 처리 정지를 요청할 수 있어요. 아래 이메일로 요청하면 본인 확인 뒤 지체 없이
          처리해요. 소셜 서비스의 연결 끊기(카카오·네이버·Google 계정 설정)로도 정보 제공을 멈출 수 있어요.
        </p>
      </section>

      <section>
        <h2>8. 안전성 확보 조치</h2>
        <ul>
          <li>이용자 브라우저와 서비스 사이의 통신은 HTTPS로 암호화해요.</li>
          <li>로그인 쿠키는 스크립트가 읽을 수 없게(HttpOnly) 하고 HTTPS에서만 보내요.</li>
          <li>데이터베이스는 외부에서 직접 접속할 수 없고, 서버 접근 권한을 최소로 둬요.</li>
        </ul>
      </section>

      <section>
        <h2>9. 개인정보 보호책임자</h2>
        <p>
          알꾼이 운영자 · <a className="text-brand-700 underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
        <p className="mt-2">
          개인정보 침해에 대한 신고·상담은 개인정보침해신고센터(privacy.kisa.or.kr, 국번 없이 118), 개인정보분쟁조정위원회(kopico.go.kr,
          1833-6972), 대검찰청(국번 없이 1301), 경찰청(ecrm.police.go.kr, 국번 없이 182)에도 할 수 있어요.
        </p>
      </section>

      <section>
        <h2>10. 변경</h2>
        <p>이 방침이 바뀌면 시행 7일 전부터 이 페이지에 알려요.</p>
      </section>
    </LegalPage>
  );
}
