# 건강고민으로 찾기 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 함량순 정렬에 판매 추정 단계를 넣고(백엔드), 고민 → 원료 → 형태 → 결과 단계별 찾기 `/concern`과 메인·성분 비교 입구를 만든다(프론트).

**Architecture:** 백엔드는 검색(`ProductSearchRepository`, 네이티브 SQL)에 이미 있는 `salesTier`를 함량순에도 쓰고, `/explore`(`ProductExploreRepository`, Kotlin JDSL)에는 같은 규칙을 JDSL로 옮긴다. 프론트는 새 API 없이 기존 `getExplore`·`getCategories`·`getIngredients`로 `/concern`을 서버 렌더링하고, 단계 상태는 URL 쿼리에 둔다.

**Tech Stack:** Kotlin·Spring Boot·Kotlin JDSL·Testcontainers(백엔드), Next.js 16 App Router·Tailwind(프론트, 테스트 프레임워크 없음 → lint·build·브라우저 확인)

**Spec:** `alkkuni-frontend/docs/superpowers/specs/2026-11-30-health-concern-design.md`

## Global Constraints

- 질문은 제품 조건만. "추천", "~에 좋아요", "효과 있는" 금지(DESIGN.md).
- 결과 아래 문구: "식약처 공공데이터에 표시된 기능성·함량으로 고른 목록이에요. 효능을 평가하거나 순위를 매긴 것이 아니에요. 개인 건강 상태에 맞는지는 의사·약사와 상담하세요."
- 판매 추정 단계는 **함량순에만**. 최신순에는 넣지 않는다.
- 건강고민 결과는 `onSale`을 쓰지 않는다(메인 카드만 `onSale`).
- 함량순 정렬 설명: "판매 중으로 보이는 제품부터, 1일 함량 순서로 보여 드려요."
- `/explore?category=` 원료 칸 제목: "'{고민}' 고민에 많이 찾는 성분이에요!", 설명: "원료를 고르면 1일 함량이 많은 순서로 보여 드려요."
- `/concern` 2단계 제목: "원료로 골라 본다면?"
- 형태 단계는 항상 보이고, 0개인 형태는 보이되 누를 수 없다.
- 주석은 한글. `main` 직접 커밋 금지, 커밋·푸시·PR은 사용자 승인 후.

## Review Focus

1. 판매 추정 단계 계산에서 `max(production_year)`가 NULL(생산실적 미수집 환경) → 모든 제품이 0단계, 함량순이 기존과 같아야 한다. (Task 1 테스트)
2. 고민 원료 상수의 사전 이름이 운영 사전에 없음 → 그 원료만 조용히 빠지고 `console.error`로 남는다(메인 `POPULAR`와 같은 처리). (Task 3)
3. `/concern` URL을 손으로 고친 경우(없는 category, 그 고민에 없는 ingredient, 없는 form) → 1단계 또는 해당 단계로 되돌린다, 500이 아니다. (Task 3)
4. 백엔드 응답 실패 → 그 단계에 "불러오지 못했어요" 메시지, 페이지 전체 에러가 아니다. (Task 3)
5. 원료 없는 고민(키 성장) → 2단계에 "원료 상관없이 모두 보기"만. (Task 3)

---

## 파일 구조

| 레포 | 파일 | 역할 |
|---|---|---|
| backend | `core/.../repository/ProductSearchRepository.kt` | AMOUNT 정렬 앞에 `salesTier DESC` |
| backend | `core/.../repository/ProductExploreRepository.kt` | AMOUNT 정렬 앞에 판매 추정 단계(JDSL) |
| backend | `api/src/test/.../ProductSearchApiTest.kt`, `ProductExploreApiTest.kt` | 정렬 테스트 |
| backend | `docs/PLANNING.md` "노출 순서·판매 필터", `docs/PROGRESS.md` | 결정 기록 |
| frontend | `lib/concerns.ts` (새) | 고민 묶음·고민별 원료 사전 이름 상수 |
| frontend | `app/concern/page.tsx` (새) | 4단계 페이지 |
| frontend | `app/page.tsx` | 바로가기 칸 추가 |
| frontend | `app/explore/page.tsx` | 처음 화면 칩 교체, 기능성 화면 원료 칸, 함량순 설명 |
| frontend | `app/search/page.tsx` | 함량순 설명 |
| frontend | `DESIGN.md`, `docs/PROGRESS.md` | 화면 기록 |

---

### Task 1: 함량순에 판매 추정 단계 (백엔드, `feat/amount-sales-tier`)

**Files:**
- Modify: `core/src/main/kotlin/com/alkkuni/core/product/repository/ProductSearchRepository.kt` (`ProductSearchSort.AMOUNT` 줄)
- Modify: `core/src/main/kotlin/com/alkkuni/core/product/repository/ProductExploreRepository.kt` (`find`의 `orderBy`)
- Test: `api/src/test/kotlin/com/alkkuni/api/product/ProductSearchApiTest.kt`, `ProductExploreApiTest.kt`
- Docs: `docs/PLANNING.md` "노출 순서·판매 필터", `docs/PROGRESS.md`

**Interfaces:**
- Produces: `/api/products/search?sort=amount`, `/api/products/explore`(sort=amount, 기본) 순서 = 수출용 뒤 → [onSale이면 링크 먼저] → 판매 추정 2/1/0 내림차순 → 기존 함량 정렬 → id desc. 응답 모양 변화 없음.

- [ ] **Step 1: 실패 테스트 — explore**

`ProductExploreApiTest`에 추가. 기존 `setProduction(id, qty)`(production_year=2025) 사용.
```kotlin
@Test
fun `함량순은 판매 추정, 신제품, 나머지 순이고 그 안에서 함량순이다`() {
    val high = product("아연 고함량").also { has(it, "아연", "30") }                       // 실적 없음, 오래된 신고 → 0
    val sale = product("아연 판매").also { has(it, "아연", "8"); setProduction(it, 100) }   // 2
    val fresh = product("아연 신제품", reportedOn = LocalDate.of(2025, 3, 1)).also { has(it, "아연", "10") } // 실적 없음 + 최신 연도 안 신고 → 1
    val noIntake = product("아연 원료형", intakeMethod = "").also { has(it, "아연", "40"); setProduction(it, 900) } // 0
    mvc.get("/api/products/explore") { param("ingredient", "${id("아연")}") }.andExpect {
        jsonPath("$.data.items[*].id") { value(contains(sale.toInt(), fresh.toInt(), noIntake.toInt(), high.toInt())) }
    }
}

@Test
fun `최신순에는 판매 추정 단계를 쓰지 않는다`() // 판매 추정 오래된 제품이 실적 없는 최신 제품 뒤
```
`fresh`가 1단계가 되려면 다른 제품에 `production_year=2025`가 있어야 한다(`sale`이 만든다). 헬퍼 `product`의 `reportedOn` 인자 이름은 파일의 기존 시그니처(530행 근처)를 따른다.

- [ ] **Step 2: 실패 테스트 — search**

`ProductSearchApiTest`에 `함량순은 판매 추정 제품이 함량보다 먼저다` 추가: 아연 30(실적 없음) vs 아연 8(생산 100), `q=아연&sort=amount` → 8이 먼저. 그 파일의 생산실적 설정 헬퍼(425행 테스트가 쓰는 것)를 쓴다.

- [ ] **Step 3: 실패 확인**

Run: `./gradlew :api:test --tests '*ProductExploreApiTest*' --tests '*ProductSearchApiTest*'`
Expected: 새 테스트 3개 FAIL(순서 불일치), 나머지 PASS.

- [ ] **Step 4: 검색 구현**

`ProductSearchSort.AMOUNT -> "$salesTier DESC, ${unitOrder(...)}..."`. 주석: 함량순도 판매 추정 먼저(2026-11-30 사용자 결정, PLANNING "노출 순서·판매 필터").

- [ ] **Step 5: explore 구현**

`ProductExploreRepository`에 `salesTier(maxYear: Int?)` JDSL 식을 만든다. 규칙은 `ProductSearchRepository.salesTier`와 같다:
- 섭취방법 NULL 또는 trim 빈 값 → 0
- `productionQty > 0` → 2
- `maxYear != null` 이고 `productionQty IS NULL` 이고 `reportedOn >= maxYear-01-01` → 1
- `maxYear != null` 이고 `productionQty = 0` 이고 `reportedOn >= maxYear-07-01` → 1
- 그 외 0

`maxYear`는 `find` 안에서 함량순일 때만 `SELECT max(production_year) FROM product` 한 번으로 구한다(JDSL 서브쿼리보다 읽기 쉽고 쿼리당 1회). `orderBy`에서 onSale 링크 정렬 다음, `AMOUNT`일 때만 `salesTier(maxYear).desc()`를 `amountOrder` 앞에 둔다. 두 저장소의 규칙이 같다는 것을 양쪽 주석에 서로 가리킨다.

- [ ] **Step 6: 통과 확인**

Run: `./gradlew :api:test --tests '*ProductExploreApiTest*' --tests '*ProductSearchApiTest*'`
Expected: 전부 PASS. 기존 함량순 테스트가 깨지면 픽스처가 모두 0단계인지 확인(생산실적 없는 픽스처는 maxYear NULL → 0).

- [ ] **Step 7: 문서**

PLANNING.md "노출 순서·판매 필터": "판매 추정은 메인 카드·검색 관련도순에만" → "함량순(검색·성분 비교)에도 판매 추정 → 신제품 → 나머지 순서로 쓴다. 숨기지 않고 순서만 바꿔 놓친 제품(재현율 73%)도 아래에 보인다. 최신순에는 쓰지 않는다(2026-11-30)". `ProductExploreService` 38행 근처 `onSale` 주석이 정렬 설명과 맞는지 확인. PROGRESS 작업 로그 2026-11-30에 결정 경위(B → 전체 함량순) 한 단락.

- [ ] **Step 8: 빌드·로컬 확인**

Run: `./gradlew build` → BUILD SUCCESSFUL. 로컬 API로 `/api/products/explore?ingredient=<아연 id>&size=5` 상위가 생산실적 있는 제품인지 본다.

- [ ] **Step 9: 커밋(사용자 승인 후)**

```bash
git checkout -b feat/amount-sales-tier
git add core api docs
git commit -m "feat: 함량순(검색·성분 비교)에 판매 추정 단계를 앞에 둠"
```

---

### Task 2: 고민 상수 (프론트, `feat/health-concern`)

**Files:**
- Create: `lib/concerns.ts`

**Interfaces:**
- Produces:
  - `CONCERN_GROUPS: { label: string; codes: string[] }[]` — 스펙의 8묶음(눈·간 / 혈관·대사 / 소화 / 활력 / 뇌·마음 / 뼈·근육 / 피부·모발·구강 / 성별·성장), 코드는 `FunctionalCategory` enum 이름.
  - `CONCERN_MATERIALS: Record<string, { name: string; label?: string }[]>` — 고민 코드 → 원료. `name`은 성분 사전 이름(정확 일치), `label`은 화면 이름(없으면 `name`).
  - `materialsOf(code: string, dict: IngredientItem[]): { ing: IngredientItem; label: string }[]` — 사전에 없는 이름은 빼고 `console.error`.

- [ ] **Step 1: 사전 이름 확인**

Run: `curl -s https://kuromi.click/api/ingredients | python3 -c "import json,sys;print('\n'.join(i['name'] for i in json.load(sys.stdin)['data']))" > /tmp/names.txt`
스펙 표의 괄호 안 이름(실리마린, 코로솔산, 총 모나콜린 K, 카테킨, 진세노사이드 Rg1, Rb1 및 Rg3의 합, 플라보놀 배당체, HCA, 프로바이오틱스 수, 글라브리딘, 로사빈, 포스파티딜세린, 엠에스엠(MSM), AKBA와 KBA의 합, 옥타코사놀, 감마리놀렌산, 소포리코사이드, 대두이소플라본 비배당체, 로르산 등)을 `grep -F`로 하나씩 찾아 정확한 사전 이름을 상수에 쓴다. 사전에 없는 원료(예: 베타글루칸, 크레아틴, 히알루론산, 비오틴이 없을 수 있음)는 상수에서 빼고 PR 본문에 적는다.

- [ ] **Step 2: 작성** — 스펙 표 순서대로. 키 성장은 빈 배열.

- [ ] **Step 3: lint** — Run: `npm run lint` → 새 경고 0(기존 93개 그대로).

---

### Task 3: `/concern` 페이지 (프론트)

**Files:**
- Create: `app/concern/page.tsx`

**Interfaces:**
- Consumes: Task 2 상수, `getCategories`·`getIngredients`·`getExplore`(`lib/queries.ts`), `FormIcon`, `AmountCell`·`barMaxOf`, `BrandLabel`, `BasisBadge`, 에러 메시지 패턴(`Message`는 `app/page.tsx` 안 함수라 같은 모양으로 둔다).
- Produces: `/concern?category=&ingredient=&form=&step=result` URL 규약. 링크: 메인 바로가기·`/explore` 처음 화면이 `/concern`으로 온다.

단계 판정(서버 컴포넌트, 클라이언트 코드 없음):
- category 없음/모름 → 1단계
- category 있고 ingredient 없음 → 2단계
- ingredient 있음(그 고민 원료 목록에 없으면 2단계로) 이고 `step=result` 아님 → 3단계
- `step=result` → 4단계. `form`이 형태 목록에 없으면 무시.

- [ ] **Step 1: 1단계** — `CONCERN_GROUPS`를 묶음 제목 + 칩(고민 이름, `/api/categories`의 제품 수). 칩 링크 `/concern?category=CODE`. 카테고리 목록 실패 시 메시지.
- [ ] **Step 2: 2단계** — 제목 "원료로 골라 본다면?". `materialsOf`의 원료마다 `getExplore("category=..&ingredient=..&size=1")`의 `totalCount`, 링크 `/concern?category=..&ingredient=..`. 맨 아래 점선 칸 "원료 상관없이 모두 보기" → `/explore?category=..`(최신 신고순 안내). 원료가 0개면 이 칸만. "← 고민 다시 고르기".
- [ ] **Step 3: 3단계** — 형태 `["정","캡슐","젤리","분말","액상"]`마다 `form=` 개수(`size=1`), "상관없음"(전체). 0개는 `aria-disabled` 회색 `span`, 나머지는 GET 폼 라디오(기존 `/explore` 필터 칩과 같은 `sr-only` 라디오 패턴) + "결과 보기" 버튼(`step=result` hidden). "← 원료 다시 고르기".
- [ ] **Step 4: 4단계** — 조건 칩(고민·원료·형태) + "조건 바꾸기"(`/concern`). 제목 "조건에 맞는 제품 N개", 정렬 설명(Global Constraints 문구). `getExplore("category=..&ingredient=..[&form=..]&size=5")` 상위 5개를 메인 카드 `TopProducts`와 같은 줄 모양(사진·브랜드·이름 링크·배지·`AmountCell`, 순번 없음). "전체 N개를 성분 비교에서 보기 →" → `/explore?category=..&ingredient=..[&form=..]`. 맨 아래 면책 문구.
- [ ] **Step 5: 메타** — `metadata` 제목 "건강고민으로 찾기", 다른 페이지와 같은 `noindex` 처리(`app/layout.tsx` 방식 확인 후 따름). 빵부스러기 "홈 › 건강고민으로 찾기".
- [ ] **Step 6: 확인** — `npm run dev`(로컬 백엔드 또는 운영 API), 브라우저로:
  - `/concern` → 눈 → 루테인 → 캡슐 → 결과 5개, "전체 N개" 링크의 N이 `/explore` 화면 개수와 같다
  - `/concern?category=GROWTH` → "모두 보기"만
  - `/concern?category=XXX`, `?category=EYE&ingredient=99999`, `&form=알약` → 500 없이 해당 단계
  - 390px·1280px 스크린샷
- [ ] **Step 7: lint·build** — `npm run lint`(새 경고 0), `npm run build` 성공.

---

### Task 4: 입구와 문구 (프론트)

**Files:**
- Modify: `app/page.tsx` (`SHORTCUTS`)
- Modify: `app/explore/page.tsx` (`Start` 기능성 칩 블록, 제목 아래 설명, 결과 위 기능성 화면)
- Modify: `app/search/page.tsx` (함량순 설명)
- Modify: `DESIGN.md`, `docs/PROGRESS.md`

- [ ] **Step 1: 메인 바로가기** — `SHORTCUTS` "성분 비교하기" 다음에 `{ title: "건강고민으로 찾기", desc: "고민 → 원료 → 형태", href: "/concern", tone: "bg-brand-100 text-brand-700", icon: <하트 또는 돋보기 선 아이콘 path> }`. 5칸이 `auto-fit minmax(230px)` 격자에서 넓은 화면 한 줄에 안 들어가면 `minmax`를 줄인다(1280px에서 확인).
- [ ] **Step 2: `/explore` 처음 화면** — `Start`의 "성분을 모르면 기능성으로 찾아요" 블록을 흰 카드 한 줄로 교체: 제목 "성분을 모르겠다면 고민부터 골라 보세요", 설명 "고민 → 원료 → 형태 세 단계로 좁혀 보여 드려요", 링크 "건강고민으로 찾기 →" `/concern`. `categories` 인자가 더 안 쓰이면 `Start`에서 빼고 호출부도 정리.
- [ ] **Step 3: `/explore?category=`(성분 없음)** — 필터 패널과 목록 사이에 원료 칸: 제목·설명은 Global Constraints 문구, `materialsOf(category)` 원료마다 제품 수(`size=1`)와 링크 `exploreHref({ ...params, ingredients: [id], page: 0 })`. 원료가 0개면 칸을 숨긴다.
- [ ] **Step 4: 정렬 설명** — `/explore` 제목 아래 "1일 함량 순서로 보여줘요"가 나오는 두 문장과 검색 함량순 설명을 "판매 중으로 보이는 제품부터, 1일 함량 순서로 보여 드려요"에 맞게 고친다. 최신순 설명은 그대로. 사이드 "이렇게 비교해요" 안내에 "함량순은 최근 생산실적이 있는 국내 제품을 먼저 보여 줘요. 추정이라 빠지는 제품이 있어요." 한 줄.
- [ ] **Step 5: 문서** — DESIGN.md에 `/concern` 화면·문구 규칙, PROGRESS에 건강고민 항목 체크와 작업 로그.
- [ ] **Step 6: 확인** — 메인 1280·390 스크린샷, `/explore` 처음 화면, `/explore?category=EYE`(원료 칸 3개), `/explore?category=GROWTH`(칸 없음), `npm run lint`·`npm run build`.
- [ ] **Step 7: 커밋(사용자 승인 후)**

```bash
git checkout -b feat/health-concern
git add lib/concerns.ts app docs DESIGN.md
git commit -m "feat: 건강고민으로 찾기(/concern)와 메인·성분 비교 입구"
```

---

## 순서와 배포

1. Task 1 → 백엔드 PR → `/code-review` → 머지·배포.
2. Task 2~4 → 프론트 PR(한 PR) → `/code-review` → 머지·배포. 백엔드가 먼저 배포돼야 결과 순서가 스펙대로다(프론트가 먼저 나가도 깨지지 않고 순서만 예전).
3. 배포 뒤 운영에서 `/concern` 눈·관절·장 결과 상위가 판매 추정 제품인지 확인하고 PROGRESS에 적는다.
