import type { MetadataRoute } from "next";
import { getSitemapProductIds } from "@/lib/queries";

const BASE = "https://kuromi.click";

// 검색 엔진에 알릴 주소. 목록 화면과, 제품 상세 중 판매 중으로 보이는 제품만 넣는다(1차, docs/PROGRESS.md "검색 엔진 공개").
// 쿼리가 붙는 화면은 넣지 않는다. /search·/explore?…는 robots.txt로 막고, /concern?…·/news?page=는 canonical로 묶는다.
// 백엔드가 실패하면 500이다. 목록 화면만 든 sitemap을 주는 것보다 검색 엔진이 나중에 다시 받게 두는 편이 낫다
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const ids = await getSitemapProductIds();
  return [
    ...["", "/explore", "/concern", "/brands", "/news"].map((path) => ({ url: `${BASE}${path}` })),
    ...ids.map((id) => ({ url: `${BASE}/products/${id}` })),
  ];
}
