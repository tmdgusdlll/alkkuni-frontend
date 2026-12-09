// 함량 숫자. 백엔드가 μg을 mg으로 바꿔 주므로(0.4μg → 0.0004) 기본값(소수 3자리)이면 0으로 뭉개진다.
// 유산균 CFU는 포장 표기처럼 억 단위로 줄인다(450,000,000,000 → "4,500억", 5천만 → "0.5억", 2026-12-09 사용자).
// 한 표 안에서 형식이 섞이지 않게 100만 이상은 모두 억으로, 소수 둘째 자리까지(1.04억과 1억이 구분됨). 함량 범위 입력도 억 단위다(isEok)
// ponytail: 1조 이상은 "10,000억", 100만 미만은 원래 개수로 나온다. 운영 데이터는 100억~4,500억이라 그대로 둔다
export function formatAmount(n: number, unit?: string | null) {
  if (isEok(unit) && n >= 1e6) return `${(n / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 2 })}억`;
  return n.toLocaleString("ko-KR", { maximumFractionDigits: 6 });
}

// 백엔드는 1일 함량을 비교·정렬하려고 mg으로 준다(비타민 D 10μg → 0.01mg). 성분 표시 단위가 μg이면 질량 단위만 바꿔 보여준다.
// 환산 표기는 이어 붙인다("mg DFE" → "μg DFE"). CFU 같은 단위는 그대로다
export function isMicro(unit: string | null, displayUnit: string | null) {
  return displayUnit === "μg" && unit !== null && /^mg( |$)/u.test(unit);
}

// 1일 함량 표시 값과 단위. 원문 값(amount/basis)은 성분표 그대로라 쓰지 않는다
export function displayAmount(value: number, unit: string | null, displayUnit: string | null) {
  return { value: formatAmount(isMicro(unit, displayUnit) ? value * 1000 : value, unit), unit: displayUnitOf(unit, displayUnit) };
}

export function displayUnitOf(unit: string | null, displayUnit: string | null) {
  return unit !== null && isMicro(unit, displayUnit) ? `μg${unit.slice(2)}` : unit;
}

// 억 단위로 보여 주는 단위(유산균 CFU)
export function isEok(unit: string | null | undefined) {
  return !!unit?.startsWith("CFU");
}

// 화면 단위로 받은 함량 범위 → API 값. 소수 계산으로 값이 바뀌지 않게 지수만 옮긴다(백엔드 BigDecimal이 그대로 읽음).
// μg → mg은 -3("400" → "400e-3"), 억 CFU → CFU는 8("100" → "100e8")
export function shiftExp(s: string, by: number) {
  const [mantissa, exp = "0"] = s.split(/e/iu);
  return `${mantissa}e${Number(exp) + by}`;
}

// "2024-03-05" → "2024.03.05"
export function formatDate(iso: string) {
  return iso.replaceAll("-", ".");
}

// 제조사 법인 표기를 "(주)"로 맞춘다(2026-12-08 사용자). 원문은 "주식회사 OO"·"(주)OO"·"㈜OO"·"OO 주식회사"가 섞여 있다.
// 앞에 붙은 건 "(주)OO", 뒤에 붙은 건 "OO(주)". "농업회사법인" 같은 앞말은 남긴다("농업회사법인 (주)OO").
// 앞뒤 둘 다 있으면 앞만 남긴다. 유한회사 등 다른 법인 표기는 그대로 둔다
const CORP = "(?:주식회사|[(（]\\s*주\\s*[)）]|㈜)";
const CORP_HEAD = new RegExp(`^((?:농업회사법인|영농조합법인)\\s*)?${CORP}\\s*`, "u");
const CORP_TAIL = new RegExp(`\\s*${CORP}$`, "u");
export function companyName(name: string) {
  const s = name.trim();
  // 앞에 있으면 뒤의 법인 표기는 지운다("(주)OO (주)" → "(주)OO")
  if (CORP_HEAD.test(s)) return s.replace(CORP_HEAD, (_, pre: string | undefined) => `${pre ?? ""}(주)`).replace(CORP_TAIL, "");
  return s.replace(CORP_TAIL, "(주)");
}

// 제품 부가정보 한 줄: "제조사 OO · 정 · 2026.10.23 신고". 제조사는 위탁생산 회사라 브랜드처럼 보이지 않게 "제조사"를 붙인다(DESIGN.md 9)

export function productMeta(p: { manufacturer: string | null; form: string | null; reportedOn?: string | null }) {
  return [p.manufacturer && `제조사 ${companyName(p.manufacturer)}`, p.form, p.reportedOn && `${formatDate(p.reportedOn)} 신고`]
    .filter(Boolean)
    .join(" · ");
}

// 카드 위 브랜드·아래 이름으로 나눈다(백엔드 PLANNING.md "검색 결과 표시" 1). 이름 앞의 브랜드 표기는
// BrandName.nameKey와 같은 규칙(앞 괄호·공백·대소문자 무시)으로 떼고, 브랜드로 시작하지 않으면("ATOMY …") 이름을 그대로 둔다
export function splitBrandName(brand: string | null, name: string): { brand: string | null; name: string } {
  if (!brand) return { brand: null, name };
  // 브랜드가 회사 정식명("광동제약")이어도 제품명은 줄임말("광동 관절팩트")이 많아, 전체가 안 맞으면 꼬리를 뗀 앞부분으로 맞춘다.
  // 전체부터 보는 건 "일양약품아연"이 "약품아연"으로 남지 않게 하려는 것이다. 브랜드가 꼬리뿐이면("제약") 그대로 둔다
  const full = brand.replace(/\s+/gu, "").toUpperCase();
  const i = prefixEnd(name, full) ?? prefixEnd(name, full.replace(/(?<=.)(약품|제약|식품)$/u, ""));
  if (i === null) return { brand, name };
  // "일양약품 아연365"(브랜드 "일양약품", 사전 별칭 "일양"·"일양약품")처럼 회사명 꼬리도 브랜드 표기라 같이 뗀다
  // ponytail: 로컬 브랜드 제품 5,429개 중 띄어쓰기 없이 붙은 315개를 보고 정한 꼬리(2026-11-23). 사전 별칭이 늘면 다시 본다
  // 꼬리는 단어가 끝날 때만("일양 제약회사…"는 그대로), 닫는 괄호·쌍점보다 먼저 지운다("[일양약품] 아연365", "오직:프로바이오틱스")
  const rest = name
    .slice(i)
    .replace(/^(약품|제약|식품)(?=[\s\])>】:]|$)/u, "")
    .replace(/^\s*[\])>】:]?\s*/u, "");
  // 이름이 브랜드뿐이면 뗄 게 없다
  return { brand, name: rest || name };
}

// 제품명이 key로 시작하면(앞 괄호·공백·대소문자 무시) key가 끝난 위치, 아니면 null
function prefixEnd(name: string, key: string): number | null {
  let i = name.match(/^\s*[[(<【]?\s*/u)?.[0].length ?? 0;
  let k = 0;
  while (i < name.length && k < key.length) {
    if (/\s/u.test(name[i])) i++;
    else if (name[i].toUpperCase() === key[k]) {
      i++;
      k++;
    } else break;
  }
  return k < key.length ? null : i;
}

// 기능성 원문에서 한 줄에 붙은 원 번호("…필요②정상적인…") 앞에서만 줄을 바꾼다. 글자는 바꾸지 않는다.
// 이미 줄 첫머리에 있는 번호, 여는 괄호·물결 뒤 번호("(①)", "①~③"), 원문의 빈 줄(성분별 묶음)은 그대로 둔다.
// 문장 속 번호("①과 ②의")도 나뉘지만 기능성 원문에는 드물다. ㉑ 이상은 대상이 아니다
export function breakNumbered(text: string) {
  return text.replace(/(?<=[^\s(（~～])[ \t]*(?=[①-⑳])/gu, "\n");
}
