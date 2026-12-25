import type { MetadataRoute } from "next";

// 검색 색인은 페이지의 noindex로만 조절한다. 여기서 Disallow하면 크롤러가 페이지를 못 읽어 noindex를 보지 못하고,
// 외부 링크로 알려진 URL은 "URL만 있는 결과"로 색인된다(2026-11-18). 아래 Disallow는 모두 크롤링 양을 막는 용도다.
// 배포 헬스 체크(deploy/compose.web.yaml)도 이 경로를 쓰므로 백엔드를 부르지 않는다
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // AI 학습용 수집기는 모두 막는다(2026-12-05 사용자). 2026-11-20 GPTBot이 /explore 조합 URL로 하루 약 13만 건을 불러
      // CloudFront 무료 플랜 요청 허용량을 다 썼고, 검색 엔진에 공개하면 더 몰린다. 검색 유입에는 영향이 없다:
      // Google-Extended·Applebot-Extended는 학습 사용 여부만 정하는 이름이라 Googlebot·Applebot 검색 색인과 별개다.
      // AI 검색·사용자 요청으로 읽는 봇(OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot)은
      // 방문자를 데려오므로 막지 않는다. robots.txt를 지키지 않는 봇은 여기서 못 막는다(Nginx 호출 제한·WAF가 받는다)
      {
        userAgent: [
          "GPTBot",
          "ClaudeBot",
          "anthropic-ai",
          "Google-Extended",
          "Applebot-Extended",
          "CCBot",
          "Bytespider",
          "meta-externalagent",
          "Amazonbot",
          "cohere-ai",
          "Diffbot",
        ],
        disallow: "/",
      },
      // 쿼리가 붙은 /explore(담은 제품·성분·필터)와 /search(검색어)는 조합마다 URL이 생겨 끝이 없고, 검색은 백엔드 비용도 크다.
      // 맨 /explore는 sitemap에 넣는 화면이라 열어 둔다.
      // allow: "/"는 쓰지 않는다. 기본이 허용이고, 첫 일치 규칙을 쓰는 크롤러는 Allow: /에 먼저 걸린다
      { userAgent: "*", disallow: ["/explore?", "/search?"] },
      // Meta AI 검색 수집기. 위 "*" 규칙이 있는데도 /explore?를 약 하루에 3만 8천 건 불러 이름을 직접 적는다(2026-12-25).
      // AI 검색 봇이라 나머지 화면은 열어 둔다. 이래도 지키지 않으면 백엔드 Nginx가 /explore를 403으로 막는다
      { userAgent: "meta-webindexer", disallow: ["/explore?", "/search?"] },
    ],
    sitemap: "https://kuromi.click/sitemap.xml",
  };
}
