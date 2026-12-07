import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";

// 백엔드 주소. 로컬은 Spring Boot 기본 포트, 다른 곳을 볼 때만 API_URL로 바꾼다
const apiUrl = process.env.API_URL ?? "http://localhost:8080";

// 콘텐츠 보안 정책(2026-12-07 사용자 결정 A). nonce를 쓰면 모든 화면을 요청마다 새로 그려야 해 미리 만든 틀(PPR)과
// 앞으로의 페이지 CDN 캐시를 잃는다. 그래서 인라인 스크립트는 허용하고(Next가 화면에 넣는 스크립트), 외부 스크립트·
// 다른 사이트 안에 띄우기·<base> 바꿔치기·다른 사이트로 폼 보내기를 막는다. 화면에 스크립트를 직접 넣는 XSS는 React의
// 자동 이스케이프가 막는다(dangerouslySetInnerHTML은 메인의 고정 JSON-LD뿐).
// 사용자가 쓴 HTML을 그대로 보여주는 기능이 생기면 nonce를 다시 검토한다
const isDev = process.env.NODE_ENV === "development";
const csp = [
  "default-src 'self'",
  // 개발 서버의 React는 eval로 디버그 정보를 만든다
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  // Tailwind 외에 style={{ width }}(함량 막대 등) 인라인 스타일을 쓴다
  "style-src 'self' 'unsafe-inline'",
  // 제품 사진은 여러 쇼핑몰 CDN에서 온다(ProductPhoto)
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // CloudFront X-Frame-Options SAMEORIGIN과 같은 범위
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // 운영 이미지(Dockerfile)는 node_modules 없이 .next/standalone의 server.js만 띄운다
  output: "standalone",
  // 브라우저는 같은 출처(/api)로만 부르고 Next가 백엔드로 넘긴다. 운영은 Nginx가 /api를 먼저 가져가므로 이 설정을 거치지 않는다
  async rewrites() {
    // 소셜 로그인 시작(/oauth2/authorization/*)도 api로. 콜백(/login/oauth2/code/*)은 백엔드가 제공자에 등록한 주소(로컬 localhost:8080)로 바로 온다
    return [
      { source: "/api/:path*", destination: `${apiUrl}/api/:path*` },
      { source: "/oauth2/authorization/:path*", destination: `${apiUrl}/oauth2/authorization/:path*` },
    ];
  },
  // 로그인 실패는 백엔드가 메인(/?loginError=1)으로 보낸다. 안내는 로그인 화면이 하므로 서버에서 넘긴다
  // (클라이언트에서 넘기면 메인이 다 그려지기 전에 주소가 바뀌어 메뉴 활성 표시가 어긋났다)
  async redirects() {
    return [{ source: "/", has: [{ type: "query", key: "loginError" }], destination: "/login?loginError=1", permanent: false }];
  },
  // 처음에는 막지 않고 위반만 브라우저 콘솔에 남긴다(Report-Only). 운영에서 깨지는 곳이 없으면 Content-Security-Policy로 바꾼다.
  // 운영의 /api는 Nginx가 먼저 가져가 이 헤더가 붙지 않는다(JSON 응답이라 필요 없음)
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "Content-Security-Policy-Report-Only", value: csp }] }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  // 요청 때 만드는 메타데이터(제품 상세 generateMetadata)는 기본으로 <head> 뒤에 스트리밍된다. <head>만 읽는 크롤러에는
  // 공유 카드 태그가 없어 보이므로 Next 기본 목록에 카카오톡 미리보기·다음 검색을 더한다(이 설정은 기본 목록을 대체함).
  // 기본 정규식을 내부 경로에서 가져와 Next 업그레이드 때 목록이 같이 갱신된다. 경로가 바뀌면 빌드가 실패해 바로 드러난다
  htmlLimitedBots: new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|kakaotalk-scrap|Daumoa`, HTML_LIMITED_BOT_UA_RE.flags),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
