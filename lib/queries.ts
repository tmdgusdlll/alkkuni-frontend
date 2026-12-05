import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { api } from "@/lib/api";
import type { BrandItem, CategoryItem, IngredientItem, NewsResponse, ProductExploreResponse, ProductSearchResponse, StatsResponse } from "@/types/api";

// 성분 사전(215개)은 Flyway로만 바뀌어 서버 메모리에 캐시한다. 조건이 바뀔 때마다 앞에 왕복이 붙지 않게
export async function getIngredients() {
  "use cache";
  cacheLife("hours");
  const res = await api<IngredientItem[]>("/api/ingredients");
  // 입력 없이 부르는 API라 4xx가 오면 사용자가 고칠 수 없다. error.tsx로 보낸다(던지면 캐시에 남지 않음)
  if ("error" in res) throw new Error(`성분 목록을 불러오지 못했습니다: ${res.error.code}`);
  return res.data;
}

// 브랜드 사전(200개 안팎)도 Flyway로만 바뀌어 성분 사전과 같이 캐시한다.
// 던지면 캐시에 남지 않는다. /explore는 실패를 받아 브랜드 필터만 숨긴다(orNull, 카테고리도 같음)
export async function getBrands() {
  "use cache";
  cacheLife("hours");
  const res = await api<BrandItem[]>("/api/brands");
  if ("error" in res) throw new Error(`브랜드 목록을 불러오지 못했습니다: ${res.error.code}`);
  return res.data;
}

// 기능성 카테고리 24개. 판정 규칙이 배포로만 바뀌고 제품 수는 하루 한 번 바뀐다
export async function getCategories() {
  "use cache";
  cacheLife("hours");
  const res = await api<CategoryItem[]>("/api/categories");
  if ("error" in res) throw new Error(`카테고리 목록을 불러오지 못했습니다: ${res.error.code}`);
  return res.data;
}

// 성분별 목록. /explore는 담기·빼기 때 페이지 전체를 서버에서 다시 그려 목록 조건이 같아도 다시 부르게 되므로,
// 같은 조건은 몇 분간 서버 캐시를 쓴다(데이터는 하루 한 번 바뀜). 메인 카드도 같은 쿼리로 불러 캐시를 나눠 쓴다.
// 4xx 응답도 캐시되지만 같은 입력이면 같은 답이다. 5xx·타임아웃은 던져서 캐시에 남지 않는다
export async function getExplore(query: string) {
  "use cache";
  cacheLife("minutes");
  return api<ProductExploreResponse>(`/api/products/explore?${query}`);
}

// 제품 검색(/search 결과, /explore 표 위 검색). 같은 검색어·정렬·페이지는 1시간 서버 캐시를 써 백엔드 검색 쿼리를 다시 돌리지 않는다.
// 부하 테스트에서 페이지 요청의 40%가 검색인데 매번 DB까지 갔다(백엔드 PROGRESS 2026-12-05).
// "minutes"는 60초라(운영의 기본 캐시는 revalidate가 지나면 없는 것으로 본다) 방문이 적을 땐 거의 걸리지 않아 "hours"로 둔다.
// 대신 새벽 수집·구매 링크 수정이 캐시에 있던 검색에는 최대 1시간 늦게 보인다(상세 화면은 캐시가 없어 바로 보인다).
// 검색어는 사용자가 넣는 값이라 키가 계속 늘지만 기본 캐시가 크기 상한(cacheMaxMemorySize 50MB)을 넘으면 오래 안 쓴 것부터 버린다.
// 4xx 응답도 캐시되지만 같은 입력이면 같은 답이다. 5xx·타임아웃은 던져서 캐시에 남지 않는다
export async function getSearch(query: string) {
  "use cache";
  cacheLife("hours");
  return api<ProductSearchResponse>(`/api/products?${query}`);
}

// 메인 "공식 데이터"·푸터 기준일. 하루 한 번(새벽 수집) 바뀐다. api의 Cache-Control은 서버 호출에 효과가 없어,
// 감싸지 않으면 모든 화면 요청(푸터)마다 백엔드 COUNT가 돈다.
// 성공은 1시간 캐시라 새벽 수집 뒤 기준일이 최대 1시간 남짓 전날로 보인다(기준일이 하루 단위라 받아들인다).
// 실패도 null로 1분 남짓 캐시한다. 던지면 캐시에 남지 않아, 백엔드가 멈춘 동안 모든 화면 요청이 10초씩 다시 부른다
async function getStats(): Promise<StatsResponse | null> {
  "use cache";
  try {
    const res = await api<StatsResponse>("/api/stats");
    if ("error" in res) throw new Error(`통계 API 오류: ${res.error.code}`);
    cacheLife("hours");
    return res.data;
  } catch (e) {
    console.error("통계를 불러오지 못했습니다. 숫자 칸·푸터 기준일을 숨긴다", e);
    cacheLife("minutes");
    return null;
  }
}

// 실패하면 null. 숫자 칸·기준일만 숨기고 화면은 그대로 둔다
export async function getStatsOrNull() {
  // 요청 때 부른다. 빌드 때(prerender) 백엔드를 부르면 백엔드 없는 CI에서 빌드가 깨진다
  await connection();
  return getStats();
}

// sitemap.xml에 넣을 제품 id(판매 추정 제품, 1만여 개). 새벽 수집·배치 때만 바뀌어 시간 단위로 캐시한다.
// 던지면 캐시에 남지 않는다(sitemap은 가끔 불려 다시 불러도 부담이 없다)
async function getSitemapIds() {
  "use cache";
  cacheLife("hours");
  const res = await api<number[]>("/api/products/sitemap");
  if ("error" in res) throw new Error(`sitemap 제품 목록을 불러오지 못했습니다: ${res.error.code}`);
  return res.data;
}

export async function getSitemapProductIds() {
  // 요청 때 부른다(getStatsOrNull과 같은 이유)
  await connection();
  return getSitemapIds();
}

// 소식 목록(메인 4건·/news). 새벽 수집 때만 바뀌어 몇 분 캐시한다(메인 요청마다 백엔드를 부르지 않게).
// 범위 밖 page는 빈 목록(200)으로 온다. 4xx는 파라미터 검증 실패(page>500 등)라 화면이 문구를 보여준다. 5xx·타임아웃은 던져서 캐시에 남지 않는다
export async function getNews(page: number, size: number) {
  "use cache";
  cacheLife("minutes");
  return api<NewsResponse>(`/api/news?${new URLSearchParams({ page: String(page), size: String(size) })}`);
}
