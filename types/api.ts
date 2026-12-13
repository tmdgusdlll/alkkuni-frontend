// 백엔드 응답 DTO를 그대로 옮긴 타입. 원본: ../alkkuni-backend/api/src/main/kotlin/com/alkkuni/api/
// BigDecimal은 JSON 숫자, LocalDate는 "2026-10-19" 문자열로 온다.

// common/ApiResponse.kt: 성공이면 data, 실패면 error 하나만 온다
export type ErrorDetail = { field: string; reason: string };
export type ErrorBody = { code: string; message: string; details?: ErrorDetail[] };
export type ApiResponse<T> = { data: T } | { error: ErrorBody };

// GET /api/me (auth/MeController.kt). 비로그인이면 401 UNAUTHORIZED. 이메일·닉네임은 제공자가 안 줬으면 null
export type Me = {
  id: number;
  nickname: string | null;
  email: string | null;
  // false면 회수 알림을 받을 확인된 주소가 아직 없다. 직접 입력은 PUT /api/me/email → 확인 메일 링크(/email/verify)
  emailVerified: boolean;
  // 회수 알림 받기(PUT /api/me/recall-alert). 꺼져 있거나 emailVerified가 false면 메일이 가지 않는다
  recallAlertEnabled: boolean;
  // 회원이 이 주소를 알림 받을 곳으로 확정했는지. 제공자 주소는 "이 주소로 받기"(confirmAlertEmail)를 눌러야 true가 되고, 그 전엔 메일이 가지 않는다
  alertEmailConfirmed: boolean;
  role: "USER" | "ADMIN";
  // 로그인한 제공자. 제공자마다 따로 가입돼(계정을 합치지 않음) 다른 제공자로 들어오면 서랍이 비어 보여 프로필에 알려 준다
  provider: "KAKAO" | "NAVER" | "GOOGLE" | null;
};

// GET /api/drawer (drawer/DrawerResponse.kt). 로그인 필요, 최근 담은 것부터. 담기·빼기는 PUT·DELETE /api/drawer/items/{productId}
export type DrawerResponse = { items: DrawerItem[]; limit: number };
export type DrawerItem = {
  productId: number;
  name: string;
  brand: BrandRef | null;
  form: string | null;
  imageUrl: string | null;
  // false면 "최근 생산 실적이 없는 제품이에요". 판매 중단이라고 단정하지 않는다
  recentlyProduced: boolean;
  // 식약처 목록에서 빠진 제품. 상세가 404라 링크를 걸지 않는다
  delisted: boolean;
  // 성분표 첫 행. 성분표가 비었으면 null
  mainIngredient: DrawerIngredient | null;
  // 서로 다른 성분 수. 카드는 "외 (이 값 - 1)종"
  ingredientCount: number;
  // mainIngredient 함량이 하루치인지. DAILY·PER_SERVING이 아니면 "표시 기준량"을 붙인다(검색 카드와 같다)
  basisCheck: BasisCheck | null;
  addedAt: string;
};
// dailyAmount가 null이면(계산 못 함, 검수 대기, 오류 의심) 이름만 보여준다
export type DrawerIngredient = { name: string; dailyAmount: number | null; dailyUnit: string | null; displayUnit: string | null };

// core: BasisCheck, ParseStatus
export type BasisCheck = "DAILY" | "PER_SERVING" | "MISMATCH" | "UNVERIFIED" | "UNREADABLE";
export type ParseStatus = "PARSED" | "NO_AMOUNT" | "NEEDS_REVIEW" | "REVIEWED";

// brand/BrandRef.kt: 제품명에서 찾은 브랜드. 대부분(약 88%) 제품은 null이다. 제조사(manufacturer)와 다르다
export type BrandRef = { id: number; name: string };

// 제품 응답 4종(검색·상세·성분별 목록·비교)에 공통으로 붙는 필드
type BrandFields = {
  brand: BrandRef | null;
  // 수출용 제품(제품명 표기로 판정). "수출용" 배지를 단다
  exportOnly: boolean;
};

// GET /api/brands (brand/BrandController.kt). 공개 제품이 있는 브랜드, 국내 제품 수 많은 순
export type BrandItem = {
  id: number;
  name: string;
  // 성분과 상관없는 전체 제품 수. domesticCount가 0이면 수출용만 있는 브랜드다
  domesticCount: number;
  exportCount: number;
};

// category/CategoryRef.kt: 기능성 카테고리. code는 /explore의 category= 값이다
export type CategoryRef = { code: string; label: string };

// GET /api/categories (category/CategoryController.kt). 24개 고정 순서, 제품이 없어도 0으로 온다
export type CategoryItem = CategoryRef & { productCount: number };

// product/ProductSearchResponse.kt
export type ProductSearchSort = "relevance" | "latest" | "amount";

export type MatchedIngredient = { id: number; name: string; displayUnit: string | null };

export type ProductSearchItem = BrandFields & {
  id: number;
  name: string;
  manufacturer: string | null;
  form: string | null;
  reportedOn: string | null;
  // matchedIngredient의 1일 함량. 성분 검색이 아니거나 계산할 수 없으면 null
  dailyAmount: number | null;
  dailyUnit: string | null;
  basisCheck: BasisCheck | null;
  parseStatus: ParseStatus;
  // dailyAmount가 상한 2배를 넘으면 true(오류 의심). 성분 검색이 아니면 false
  exceedsUpperLimit: boolean;
  // 제품 사진. 없으면 null(대부분)이고 화면은 제형 아이콘
  imageUrl: string | null;
};

export type ProductSearchResponse = {
  totalCount: number;
  // 검색어가 성분 사전과 일치했을 때만 있다. 함량순 정렬과 dailyAmount가 이 성분 기준이다
  matchedIngredient: MatchedIngredient | null;
  // 검색어가 브랜드 표기와 정확히 맞으면 그 브랜드. 그 브랜드 제품이 결과에 더해진다
  matchedBrand: BrandRef | null;
  items: ProductSearchItem[];
};

// GET /api/products/{id} (ProductDetailResponse.kt)
export type RecallListStatus = "LISTED" | "DELISTED";

export type DetailIngredient = {
  // 사전에 없는 성분은 null이고 name은 원문 이름
  ingredientId: number | null;
  name: string;
  rawName: string;
  // 1일 기준값. 기준값이 없거나 사전에 없는 성분은 null
  referenceAmount: number | null;
  referenceUnit: string | null;
  // 화면 표시 단위(백엔드 ingredient.display_unit). "μg"이면 mg 값을 μg으로 바꿔 보여준다(lib/format.ts displayAmount). null이면 받은 단위 그대로
  displayUnit: string | null;
  // 1일 함량(단위 통일). 계산하지 못하면 null이고 화면은 원문 amount/basis를 보여준다
  dailyAmount: number | null;
  dailyUnit: string | null;
  // 기준값 대비 %(소수점 버림). 기준값이 없거나 단위를 비교할 수 없으면 null
  referencePercent: number | null;
  // 판정하지 않으면 null(기준값 없음, 비교 못 하는 단위, 상한 2배 초과)
  meetsReference: boolean | null;
  exceedsUpperLimit: boolean;
  amount: number;
  unit: string;
  basisAmount: number;
  basisUnit: string;
};

export type DetailRecall = {
  productName: string;
  manufacturer: string | null;
  reason: string | null;
  expiryText: string | null;
  // DELISTED: 식약처 목록에서 빠졌지만 회수 사실은 남긴다
  listStatus: RecallListStatus;
};

export type ProductDetailResponse = BrandFields & {
  id: number;
  reportNo: string;
  name: string;
  manufacturer: string | null;
  form: string | null;
  reportedOn: string | null;
  intakeMethod: string | null;
  functionalMaterials: string | null;
  functionality: string | null;
  // 기능성 원문에서 판정한 카테고리. 없으면 빈 목록
  categories: CategoryRef[];
  precautions: string | null;
  basisCheck: BasisCheck | null;
  parseStatus: ParseStatus;
  // 성분표 순서. 같은 성분 행이 여러 개여도 합치지 않는다
  ingredients: DetailIngredient[];
  // 신고번호가 정확히 같은 회수만
  recalls: DetailRecall[];
  imageUrl: string | null;
  // 구매 링크 대표 하나. 없으면 null(대부분)
  purchaseLink: PurchaseLink | null;
};

// SEARCH는 제품 페이지가 아니라 쇼핑몰 검색 결과로 간다
export type PurchaseLink = { store: "NAVER"; type: "DETAIL" | "SEARCH"; url: string };

// GET /api/stats (stats/StatsController.kt). dataDate는 "이 날짜까지 반영"(I0030 커서 - 1일), 첫 적재 전이면 null
export type StatsResponse = { productCount: number; ingredientCount: number; dataDate: string | null };

// GET /api/ingredients (ingredient/IngredientController.kt). 성분 사전 전체가 이름순으로 온다
export type IngredientItem = {
  id: number;
  name: string;
  englishName: string | null;
  // 함량 범위(min·max)의 단위. null이면 단위가 섞이지 않은 성분이다
  defaultUnit: string | null;
  // null이면 기준값이 없어 "기준 충족"(meetsReference)을 켤 수 없다
  referenceAmount: number | null;
  referenceUnit: string | null;
  // 화면 표시 단위(백엔드 ingredient.display_unit). "μg"이면 mg 값을 μg으로 바꿔 보여준다(lib/format.ts displayAmount). null이면 받은 단위 그대로
  displayUnit: string | null;
};

// product/ProductCompareResponse.kt CompareAmount: 성분 함량 한 행
export type CompareAmount = {
  // 1일 함량(단위 통일). 계산할 수 없으면 null이고 화면은 원문 값(amount/basis)을 보여준다
  dailyAmount: number | null;
  dailyUnit: string | null;
  // 기준값 대비 %(소수점 버림). 기준값이 없거나 단위를 비교할 수 없으면 null
  referencePercent: number | null;
  // 행마다 따로 판정한다. 판정하지 않으면 null(기준값 없음, 비교 못 하는 단위, 상한 2배 초과)
  meetsReference: boolean | null;
  exceedsUpperLimit: boolean;
  rawName: string;
  amount: number;
  unit: string;
  basisAmount: number;
  basisUnit: string;
};

// GET /api/products/explore (product/ProductExploreResponse.kt)
export type ExploreIngredient = Pick<IngredientItem, "id" | "name" | "defaultUnit" | "referenceAmount" | "referenceUnit" | "displayUnit">;

export type ProductExploreItem = BrandFields & {
  id: number;
  name: string;
  manufacturer: string | null;
  form: string | null;
  reportedOn: string | null;
  basisCheck: BasisCheck | null;
  parseStatus: ParseStatus;
  // 기능성 원료 원문. 카테고리로 찾을 때 어떤 원료 제품인지 보여준다
  functionalMaterials: string | null;
  categories: CategoryRef[];
  // 고른 성분 순서. 카테고리만 골랐으면 빈 목록. 같은 성분 행이 여러 개면 values가 여러 개다(합치지 않음)
  amounts: { ingredientId: number; values: CompareAmount[] }[];
  // 제품 사진. 없으면 null(대부분)이고 화면은 제형 아이콘
  imageUrl: string | null;
};

export type ProductExploreResponse = {
  totalCount: number;
  // 고른 성분(요청 순서). 카테고리만 골랐으면 빈 목록
  ingredients: ExploreIngredient[];
  // 함량순 정렬과 함량 범위가 걸린 성분. 카테고리만 골랐으면 null
  baseIngredientId: number | null;
  items: ProductExploreItem[];
};

// GET /api/products/compare?ids= (product/ProductCompareResponse.kt)
export type CompareProduct = BrandFields & {
  id: number;
  name: string;
  // 위탁생산 제조사. 브랜드가 아니다(한 브랜드 제품의 제조사가 10곳 넘기도 함)
  manufacturer: string | null;
  form: string | null;
  basisCheck: BasisCheck | null;
  parseStatus: ParseStatus;
  // 제품 사진. 없으면 null(대부분)이고 화면은 제형 아이콘
  imageUrl: string | null;
};

export type CompareIngredient = {
  // 사전에 없는 성분은 null이고 name은 원문 이름
  ingredientId: number | null;
  name: string;
  referenceAmount: number | null;
  referenceUnit: string | null;
  // 주 단위. 값의 dailyUnit이 다르면 "다른 단위 표기"
  defaultUnit: string | null;
  // 화면 표시 단위(백엔드 ingredient.display_unit). "μg"이면 mg 값을 μg으로 바꿔 보여준다(lib/format.ts displayAmount). null이면 받은 단위 그대로
  displayUnit: string | null;
  // products와 같은 순서. 제품에 없는 성분은 빈 목록, 같은 성분 행이 여러 개면 합치지 않는다
  values: CompareAmount[][];
};

export type ProductCompareResponse = {
  // 요청한 ids 순서
  products: CompareProduct[];
  // 여러 제품에 든 성분이 먼저 온다
  ingredients: CompareIngredient[];
};

// GET /api/news (news/NewsController.kt). 지금은 건강기능식품 회수만, 등록일 최신순
export type NewsType = "RECALL";
export type NewsItem = {
  type: NewsType;
  id: number;
  // 회수는 제품명
  title: string;
  manufacturer: string | null;
  reason: string | null;
  // 회수 등급 원문(1·2·3등급, 자율회수 등). null이면 숨긴다
  grade: string | null;
  // 식약처 등록일 "2026-11-20". null이면 숨긴다
  date: string | null;
};
export type NewsResponse = { totalCount: number; items: NewsItem[] };

// GET /api/admin/recalls?status= (admin/AdminRecallResponse.kt). ADMIN만, no-store.
// LINKED 탭은 자동 연결(AUTO_MATCHED)과 관리자 확정(CONFIRMED)을 합친다
export type AdminRecallTab = "PENDING_REVIEW" | "NO_MATCH" | "LINKED";
export type AdminProductRef = { id: number; name: string; manufacturer: string | null; reportNo: string | null };
export type AdminRecallItem = {
  id: number;
  productName: string;
  manufacturer: string | null;
  reportNo: string | null;
  reason: string | null;
  expiryText: string | null;
  registeredAt: string | null;
  grade: string | null;
  listStatus: string;
  matchStatus: "PENDING_REVIEW" | "NO_MATCH" | "AUTO_MATCHED" | "CONFIRMED" | null;
  matchedAt: string | null;
  linkedProduct: AdminProductRef | null;
  // 대기(PENDING) 후보만, 유사도 높은 순
  candidates: { id: number; score: number; product: AdminProductRef }[];
};
