import type { IngredientItem } from "@/types/api";

// 건강고민으로 찾기(/concern)와 /explore 기능성 화면이 같이 쓰는 고민 목록(docs/superpowers/specs/2026-11-30-health-concern-design.md).
// 코드는 백엔드 FunctionalCategory enum 이름이다. 라벨·제품 수는 /api/categories에서 받는다.
export const CONCERN_GROUPS: { label: string; codes: string[] }[] = [
  { label: "눈·간", codes: ["EYE", "LIVER"] },
  { label: "혈관·대사", codes: ["BLOOD_SUGAR", "BLOOD_PRESSURE", "CHOLESTEROL", "TRIGLYCERIDE", "CIRCULATION", "BODY_FAT"] },
  { label: "소화", codes: ["GUT", "STOMACH"] },
  { label: "활력", codes: ["IMMUNE", "FATIGUE", "ANTIOXIDANT"] },
  { label: "뇌·마음", codes: ["MEMORY", "RELAX_SLEEP"] },
  { label: "뼈·근육", codes: ["BONE", "JOINT", "MUSCLE"] },
  { label: "피부·모발·구강", codes: ["SKIN", "HAIR", "ORAL"] },
  { label: "성별·성장", codes: ["MEN", "WOMEN", "GROWTH"] },
];

// 고민별 대표 원료. name은 성분 사전 이름(정확 일치), label은 화면 이름(사전 이름이 낯선 것만).
// 로컬 DB에서 "그 고민 제품에 든 수"와 "전체 대비 2배 이상 많이 든 성분"으로 뽑고 영양소 부원료(비타민 E·B군 등)를 뺐다(2026-11-30).
// 성분 id는 환경마다 다를 수 있어 이름으로 찾는다(메인 인기 성분과 같은 방식)
const RED_GINSENG = { name: "진세노사이드 Rg1, Rb1 및 Rg3의 합", label: "홍삼" };
const OMEGA3 = { name: "EPA와 DHA의 합", label: "오메가3" };
const GINKGO = { name: "플라보놀 배당체", label: "은행잎" };
const CATECHIN = { name: "카테킨", label: "녹차(카테킨)" };

export const CONCERN_MATERIALS: Record<string, { name: string; label?: string }[]> = {
  EYE: [{ name: "루테인" }, OMEGA3, { name: "아스타잔틴" }],
  LIVER: [{ name: "실리마린", label: "밀크씨슬(실리마린)" }],
  BLOOD_SUGAR: [{ name: "코로솔산", label: "바나바잎(코로솔산)" }, { name: "식이섬유" }, { name: "크롬" }],
  BLOOD_PRESSURE: [{ name: "코엔자임Q10" }],
  CHOLESTEROL: [CATECHIN, { name: "총 모나콜린 K", label: "홍국(모나콜린 K)" }, { name: "식이섬유" }],
  TRIGLYCERIDE: [OMEGA3],
  CIRCULATION: [RED_GINSENG, OMEGA3, GINKGO],
  BODY_FAT: [{ name: "총 HCA (하이드록시시트르산)", label: "가르시니아(HCA)" }, CATECHIN],
  GUT: [{ name: "프로바이오틱스 수", label: "프로바이오틱스" }, { name: "식이섬유" }, { name: "프락토올리고당" }],
  STOMACH: [{ name: "글라브리딘", label: "감초(글라브리딘)" }],
  IMMUNE: [RED_GINSENG, { name: "베타글루칸" }],
  FATIGUE: [RED_GINSENG, { name: "로사빈", label: "홍경천(로사빈)" }],
  ANTIOXIDANT: [RED_GINSENG, { name: "코엔자임Q10" }, CATECHIN],
  MEMORY: [RED_GINSENG, GINKGO, { name: "포스파티딜세린" }],
  RELAX_SLEEP: [{ name: "L-테아닌" }, { name: "마그네슘" }],
  BONE: [{ name: "칼슘" }, { name: "비타민 D" }],
  JOINT: [
    { name: "엠에스엠(MSM)", label: "MSM" },
    { name: "N-아세틸글루코사민" },
    { name: "뮤코다당·단백" },
    { name: "AKBA와 KBA의 합", label: "보스웰리아(AKBA·KBA)" },
  ],
  MUSCLE: [{ name: "옥타코사놀" }, { name: "크레아틴 모노하이드레이트", label: "크레아틴" }],
  SKIN: [{ name: "히알루론산" }, { name: "감마리놀렌산" }],
  HAIR: [{ name: "비오틴" }],
  ORAL: [{ name: "총 플라보노이드", label: "프로폴리스(총 플라보노이드)" }],
  MEN: [{ name: "로르산", label: "쏘팔메토(로르산)" }, { name: "아연" }],
  WOMEN: [
    { name: "감마리놀렌산" },
    { name: "소포리코사이드", label: "회화나무(소포리코사이드)" },
    { name: "대두이소플라본 비배당체", label: "대두이소플라본" },
  ],
  // 사전에 맞는 원료가 없어 "원료 상관없이 모두 보기"만 둔다
  GROWTH: [],
};

// 단계별 찾기 3단계 형태. 제품 수가 많은 완제품 형태만(그 밖은 성분 비교 필터에서)
export const CONCERN_FORMS = ["정", "캡슐", "젤리", "분말", "액상"];

// 고민의 원료를 사전 항목으로 바꾼다. 사전 이름이 바뀌면 그 원료가 조용히 빠지므로 알아챌 수 있게 로그를 남긴다
export function materialsOf(code: string, dict: IngredientItem[]): { ing: IngredientItem; label: string }[] {
  const materials = CONCERN_MATERIALS[code] ?? [];
  const found = materials.flatMap((m) => dict.filter((i) => i.name === m.name).map((ing) => ({ ing, label: m.label ?? m.name })));
  const missing = materials.filter((m) => !dict.some((i) => i.name === m.name)).map((m) => m.name);
  if (missing.length > 0) console.error(`건강고민 원료: 사전에 없는 이름(${code})`, missing);
  return found;
}
