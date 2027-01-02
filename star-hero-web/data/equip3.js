/* 별빛 용사 키우기 v2 — 3부위 장비 개편 (PREVIEW 2026-12-25 · ZIP (10) 방어구·반지 48종 · ⚖️ 정석 밸런스)
   ⚔️ 무기  = ZIP (8) 대검 24종 (6등급 × 4단계 T1→T4 · normal_1(T1) → … → constellation_4(T4))
   🛡️ 방어구 = ZIP (10) 24종 (6등급 × 4단계 T1→T4 · a0_1(T1) → … → a5_4(T4)) · 장착 효과 HP 증가 % · 보유 효과 HP 증가 15% 누적
   💍 반지  = ZIP (10) 24종 (6등급 × 4단계 T1→T4 · r0_1(T1) → … → r5_4(T4)) · 장착 효과 공격력·HP 증폭 % · 보유 효과 증폭 15% 누적
   · 파일 매핑: ZIP(10) t4(plainest) → 게임 T1 · t3 → T2 · t2 → T3 · t1(best) → T4 (무기 ZIP(8) 과 동일한 역매핑)
   · 합성: 같은 아이템 5개 → 체인상 다음 단계 1개 (5/5 → 다음 단계) · 최대 성좌 T4(a5_4 / r5_4)는 MAX
   · 강화: ✨ 별빛 가루 (PREVIEW 2026-12-25 — 골드에서 통일 · CFG.EQUIP_ENHANCE_COST 훅) · +N = 기본 + N×step %
     → 골드(스탯 강화) · 💎 다이아(뽑기) · ✨ 별빛 가루(장비 강화) 3재화 분리 · 수급 주력 = 4번째 던전 '별빛 가루 성소'
   · 강화 상한: 등급별 50단위 (PREVIEW 2026-12-28 — 일반 +50 · 희귀 +100 · 영웅 +150 · 전설 +200 · 신화 +250 · 성좌 +300)
     → maxEnhOf(id, extraCap) 하나로 결정 · 향후 '무기 각성'은 extraCap 만 더하면 된다 (하드코딩 0)
   · 아이콘/스프라이트: data/pack_equip.js (window.V2PackEquip) — data URL 인라인 · 느슨한 PNG 0개 */
// ───────── 🎰 소환 레벨 (2026-12-25 PREVIEW · 2026-12-30 v2.1 리밸런스) — 4풀(무기·방어구·악세서리·스킬) 각자 따로 누적 ─────────
//   · 누적 소환 횟수(NEED)로 Lv.1 → Lv.10 · 레벨이 오를수록 상위 등급 확률이 단계적으로 상승
//   · 🎰 도파민 리밸런스 (2026-12-27 PREVIEW): 소환 단가 ~1/3 인하(1회 4 · 10연차 35 · 30연차 90💎)에 맞춰
//     상위 4등급(영웅·전설·신화·성좌) 확률 ~1/3 — 같은 다이아로 3배 더 뽑고도 성좌 평균 도달 기간은 기존과 비슷,
//     대신 일반·희귀(합성 재료)가 팡팡 쌓이는 황금 밸런스. Lv.5 상위 합 16.00% → 5.33% (정확히 1/3)
//   · 🆕 2026-12-30 v2.1 리밸런스 — 소환 레벨이 무기·방어구·악세서리(반지)·스킬 4풀로 분리되면서
//     한 풀에만 쏟아붓는 횟수가 기존 공용의 약 1/4 이 되므로 NEED 를 정확히 ×0.6 로 완화:
//       구 [0, 210, 550, 1450, 3200, 6400, 11800, 21000, 35000, 55000]
//       신 [0, 126, 330,  870, 1920, 3840,  7080, 12600, 21000, 33000]  (전 구간 ×0.6 · 반올림)
//       현 [0, 126, 330,  870, 1920, 3840,  7080, 12600, 17000, 24000]  (v3.1 P1 — Lv.9·Lv.10 구간만 완만하게 단축)
//     → 풀마다 Lv.5 1,920회 · Lv.10 24,000회. 4풀을 고루 돌릴 때 전체 누적은 구 55,000회보다 크게 잡히지 않으면서
//       한 풀에 몰아줄 때는 구보다 빠르게 레벨이 오른다 (기존 세이브는 4풀 모두 같은 Lv 로 무손실 이관).
//   · 레벨업 확정 보상(GIFT) = 그 레벨에 도달한 소환의 종류(무기/방어구/반지/스킬)로 지급
//   · 장비(무기·방어구·악세서리) 확률표 = RATES (기존 유지) · 스킬 확률표 = SKILL_RATES (2026-12-30 재조정 — 아래 주석)
window.V2Summon = (function () {
  'use strict';
  var MAX_LV = 10;
  // NEED[i] = Lv.(i+1) 에 도달하는 누적 소환 횟수 — 4풀 분리에 맞춰 구 값 ×0.6 (구간 배율 2.62~3.50×)
  // v3.1 P1 — Lv.8 이후 구간 완만하게 단축: Lv.9 21,000→17,000 · Lv.10 33,000→24,000 (Lv.1~8 그대로)
  var NEED = [0, 126, 330, 870, 1920, 3840, 7080, 12600, 17000, 24000];
  // 장비(무기·방어구·악세서리) 레벨별 6등급 확률 (%) — 일반 · 희귀 · 영웅 · 전설 · 신화 · 성좌 (각 행 합 정확히 100.00)
  //   · 상위 4등급 = 구 확률표 ÷ 3 (소수 둘째 자리 반올림) · 일반은 구 값 유지 · 희귀가 나머지(합성 재료) 흡수
  // 🆕 v3.7 — 무기(장비) 소환 확률표 교체 (슬레이어 키우기 참고표 · Lv.1~Lv.10 · 각 행 합계 정확히 100.0000%)
  //   · 열 순서 = 일반 · 희귀(고급) · 영웅(레어) · 전설(영웅) · 신화(전설) · 성좌(신화) — 참고표 6등급을 게임 6등급에 순서대로 대응
  //   · 동일 등급 내 티어 비중은 TIER_RATES [40, 30, 20, 10] 그대로 (T1 40% · T2 30% · T3 20% · T4 10%)
  //   · ⚠️ 스킬 확률표(SKILL_RATES)는 이번 변경 대상이 아니다 — 기존 그대로 유지 (v3.0 대개편 값)
  var RATES = [
    [68.58, 25.5,  5.4,   0.5149, 0.005, 0.0001],   // Lv.1   (126회)   합계 100.0000
    [54.2,  32.8,  11.2,  1.7197, 0.08,  0.0003],   // Lv.2   (330회)   합계 100.0000
    [33.1,  43.5,  18.4,  4.7982, 0.2,   0.0018],   // Lv.3   (870회)   합계 100.0000
    [10.56, 55.84, 23.5,  9.59,   0.5,   0.01],     // Lv.4   (1,920회) 합계 100.0000
    [7.2,   45,    28.5,  18.575, 0.7,   0.025],    // Lv.5   (3,840회) 합계 100.0000
    [5.08,  31.2,  40.05, 22.618, 1.02,  0.032],    // Lv.6   (7,080회) 합계 100.0000
    [4.41,  21,    36.5,  36.5,   1.54,  0.05],     // Lv.7   (12,600회) 합계 100.0000
    [2.68,  18,    29,    48.2,   2.05,  0.07],     // Lv.8   (17,000회) 합계 100.0000
    [0.11,  4.2,   18,    73.57,  4.02,  0.1],      // Lv.9   (17,000회) 합계 100.0000
    [0.01,  0.5,   9.49,  82.85,  7,     0.15]      // Lv.10  (24,000회~ MAX) 합계 100.0000
  ];
  // ── 🆕 v3.0 스킬 전용 등급 확률표 (%) · 일반 · 희귀 · 영웅 · 전설 · 신화 · 성좌 (각 행 합 정확히 100.00)
  //   · 일반·희귀는 넉넉하게, 영웅·전설·신화는 확실히 희귀하게 (상위 등급 곡선 조임)
  //   · 성좌(6)는 모든 소환 Lv.에서 0.00% — 뽑기 제외 · 🔮 스킬 각성(장비 제물) 전용!
  //   · 같은 등급 안 모든 스킬은 100% 균등 추첨 (가중치 0) — 개별 확률 = 등급 확률 ÷ 등급 풀 크기
  //     풀: 일반 10 · 희귀 10 · 영웅 13 · 전설 13 · 신화 11  (data/skills10.js SKILL_RATES 와 100% 동일해야 한다)
  var SKILL_RATES = [
    [70.00, 27.65, 1.90, 0.37, 0.08, 0.00],   // Lv.1   (126회)
    [68.00, 29.25, 2.20, 0.44, 0.11, 0.00],   // Lv.2   (330회)
    [66.00, 30.85, 2.50, 0.52, 0.13, 0.00],   // Lv.3   (870회)
    [64.00, 32.45, 2.80, 0.60, 0.15, 0.00],   // Lv.4   (1,920회)
    [62.00, 34.05, 3.10, 0.68, 0.17, 0.00],   // Lv.5   (3,840회)
    [60.00, 35.60, 3.40, 0.78, 0.22, 0.00],   // Lv.6   (7,080회)
    [58.00, 37.15, 3.70, 0.88, 0.27, 0.00],   // Lv.7   (12,600회)
    [56.00, 38.70, 4.00, 0.98, 0.32, 0.00],   // Lv.8   (17,000회)
    [54.00, 40.20, 4.30, 1.08, 0.42, 0.00],   // Lv.9   (24,000회)
    [52.00, 41.65, 4.60, 1.20, 0.55, 0.00]    // Lv.10  (24,000회~ MAX) ← 스킬 확정 보상은 신화 상한(성좌는 각성 전용)
  ];
  // 무기 단계 T1(약) → T4(강) — 슬레이어 키우기식 40 / 30 / 20 / 10 (%)
  var TIER_RATES = [40, 30, 20, 10];
  // 레벨업 확정 보상 — gr: 장비 등급(0..5) · stage: 무기 단계(1..4) · sk: 스킬 등급(1..6)
  var GIFT = [
    null,                                      // Lv.1 (시작)
    null,
    { gr: 1, stage: 2, sk: 2, label: '희귀 T2', skLabel: '희귀' },     // Lv.2
    { gr: 2, stage: 2, sk: 3, label: '영웅 T2', skLabel: '영웅' },     // Lv.3
    { gr: 3, stage: 2, sk: 4, label: '전설 T2', skLabel: '전설' },     // Lv.4
    { gr: 4, stage: 1, sk: 5, label: '신화 T1', skLabel: '신화' },     // Lv.5
    { gr: 4, stage: 2, sk: 5, label: '신화 T2', skLabel: '신화' },     // Lv.6
    { gr: 4, stage: 3, sk: 5, label: '신화 T3', skLabel: '신화' },     // Lv.7
    { gr: 4, stage: 4, sk: 5, label: '신화 T4', skLabel: '신화' },     // Lv.8  (스킬 보상은 신화 상한 — 성좌는 각성 전용)
    { gr: 5, stage: 2, sk: 5, label: '성좌 T2', skLabel: '신화' },     // Lv.9
    { gr: 5, stage: 3, sk: 5, label: '성좌 T3', skLabel: '신화' }      // Lv.10
  ];
  function clampLv(lv) { lv = parseInt(lv, 10); if (isNaN(lv) || lv < 1) lv = 1; return lv > MAX_LV ? MAX_LV : lv; }
  function levelOf(count) {
    count = Math.max(0, Math.floor(parseInt(count, 10) || 0));
    var lv = 1;
    for (var i = MAX_LV - 1; i >= 1; i--) { if (count >= NEED[i]) { lv = i + 1; break; } }
    return lv;
  }
  function needOf(lv) { return NEED[clampLv(lv) - 1]; }
  function nextNeed(lv) { lv = clampLv(lv); return lv >= MAX_LV ? null : NEED[lv]; }
  // kind: 'skill' → 스킬 전용 확률표 · 그 외(장비 기본) → RATES
  function ratesFor(lv, kind) { return (kind === 'skill' ? SKILL_RATES : RATES)[clampLv(lv) - 1]; }
  function giftFor(lv) { return GIFT[clampLv(lv)] || null; }
  // 등급 추첨 — rand 미지정 시 Math.random · lv 미지정 시 Lv.1
  function rollGrade(rand, lv) {
    var rates = ratesFor(lv == null ? 1 : lv);
    var r = (rand == null ? Math.random() : rand) * 100, acc = 0, g = 0;
    for (var k = 0; k < rates.length; k++) { acc += rates[k]; if (r < acc) { g = k; break; } g = k; }
    return g;
  }
  var AD_FREE_DAILY = 5;   // 📺 ▶ 무료 소환 — 하루 공용 5회 (KST 자정 리셋 · v2.adFreePull)
  return { MAX_LV: MAX_LV, NEED: NEED, RATES: RATES, SKILL_RATES: SKILL_RATES, TIER_RATES: TIER_RATES, GIFT: GIFT, AD_FREE_DAILY: AD_FREE_DAILY,
    clampLv: clampLv, levelOf: levelOf, needOf: needOf, nextNeed: nextNeed, ratesFor: ratesFor, giftFor: giftFor, rollGrade: rollGrade };
})();

window.V2Equip3 = (function () {
  'use strict';
  var PE = (window.V2PackEquip || { W: {}, A: {}, R: {} });

  // 등급 6종 — 통합 스킬 10종과 같은 팔레트 (일반 → 희귀 → 영웅 → 전설 → 신화 → 성좌)
  var GRADES = [
    { ix: 0, key: 'normal',        name: '일반', col: '#c8cede', deep: '#565c74', glow: 'rgba(200,206,222,0.45)' },
    { ix: 1, key: 'rare',          name: '희귀', col: '#56b6ff', deep: '#1d4ead', glow: 'rgba(86,182,255,0.55)' },
    { ix: 2, key: 'hero',          name: '영웅', col: '#ff9447', deep: '#8a3c10', glow: 'rgba(255,148,71,0.60)' },
    { ix: 3, key: 'legend',        name: '전설', col: '#ffd04a', deep: '#8a5400', glow: 'rgba(255,208,74,0.65)' },
    { ix: 4, key: 'myth',          name: '신화', col: '#c98bff', deep: '#5a1a9e', glow: 'rgba(201,139,255,0.70)' },
    { ix: 5, key: 'constellation', name: '성좌', col: '#7cf5ff', deep: '#2a5fd6', glow: 'rgba(124,245,255,0.75)' },
  ];

  var CATS = [
    { id: 'weapon', name: '무기',   glyph: '⚔️', statName: '공격력 증가',     short: 'ATK',  statKey: 'atk' },
    { id: 'armor',  name: '방어구', glyph: '🛡️', statName: 'HP 증가',         short: 'HP',   statKey: 'hp' },
    { id: 'ring',   name: '반지',   glyph: '💍', statName: '공격력·HP 증폭',  short: '증폭', statKey: 'amp' },
  ];
  var CAT_BY = {}; CATS.forEach(function (c) { CAT_BY[c.id] = c; });

  // ⚖️ 정석 밸런스 (PREVIEW 2026-12-25): 보유 효과 = 장착 효과의 정확히 15% — 30% → 15% (24종 풀 보유 합이 구 6종의 약 2.0~2.5배로 건강하게)
  //   · UI 라벨('보유 효과 15% 누적')도 이 상수에서 자동 표시(app.js paintEquipDetail) — 숫자 하드코딩 0
  var OWNED_RATE = 0.15;
  var MERGE_NEED = 5;       // 같은 아이템 5개 → 다음 단계 1개
  // ✨ 강화 상한 (PREVIEW 2026-12-28) — 등급별 50단위: 일반 +50 · 희귀 +100 · 영웅 +150 · 전설 +200 · 신화 +250 · 성좌 +300
  //   · 실제 상한은 항상 maxEnhOf(id, extraCap) 로만 구한다 (각성 = extraCap · 표시·차단 모두 이 함수 하나)
  var MAX_ENH_BY_GRADE = [50, 100, 150, 200, 250, 300];   // index = grade(0 일반 … 5 성좌)
  // 전체 최댓값(하위 호환) — clampEnh 의 안전 상한. 기존 +100 시절 값(최대 100)은 물론 어떤 저장값도 이 안에서 그대로 보존된다.
  //   · 무기 각성으로 300을 넘기게 되면 이 상수 하나만 올리면 된다.
  var MAX_ENH = 300;
  var ENH_GROW = 1.16;      // ✨ 별빛 가루 강화 비용 배율 (+1~+50 그대로)
  var ENH_TAIL_FROM = 50;   // (하위 호환 표기) +51~+100 은 여기서부터 완만한 이어붙임
  var ENH_TAIL = 1.08;      // (하위 호환 표기) +51~+100 비용 배율 — +50→+51 부터 매 레벨 ×1.08
  // ✨ 별빛 가루 강화 비용 (등급별 +0 → +1): 일반 30 · 희귀 45 · 영웅 70 · 전설 105 · 신화 150 · 성좌 220 × 1.16^lv
  //   · +10 ≈ ×4.41 · +20 ≈ ×19.46 · +30 ≈ ×85.85 · +50 ≈ ×1,670 — 성소 1회(수백~1,000+)와 맞물려 초반엔 잘 오르고 후반엔 더 도는 템포
  //   · +51~+100 은 cost0 × 1.16^50 × 1.08^(enh−50) — +50→+51 은 1.16^50 그대로 이어지고 그 뒤로는 매 레벨 +8%
  //     (72종 전부 +50 = 77.6M ✨ · +100 = 7.14B ✨ — 150층 이후 가루가 남지 않고 쓸 곳이 있게)
  //   · +101 부터는 1.08 을 그대로 쓰면 1.08^250 ≈ 2.3e8 로 폭주하므로 구간마다 배율을 감쇠시켜 이어 붙인다 (ENH_BANDS)
  //     — 성소 일일 수급(하루 무료 열쇠 2개 × 1회 보상) 실측에 맞춰, 어느 등급도 하루 만에 풀강되지 않고 며칠~수 주 꾸준히 도는 템포
  //     (1회 실측: 60층 30.5K · 100층 1.38M · 150층 27.0M · 200층 244M · 250층 2.20B ✨/회)
  //       일반 +50 313K · 희귀 +100 43.6M · 영웅 +150 0.53B · 전설 +200 2.57B · 신화 +250 9.5B · 성좌 +300 31.0B ✨ (누적)
  var COST0 = [30, 45, 70, 105, 150, 220];   // 등급별 +0 → +1 강화 비용 (✨ 별빛 가루)
  // 구간별 비용 배율 — { from: 이 레벨을 넘어설 때부터, mul: 매 레벨 배율 } · 마지막 구간은 MAX_ENH 까지
  var ENH_BANDS = [
    { from: 0,   mul: 1.16  },   // +1~+50   (기존 유지)
    { from: 50,  mul: 1.08  },   // +51~+100 (기존 유지)
    { from: 100, mul: 1.020 },   // +101~+150
    { from: 150, mul: 1.018 },   // +151~+200
    { from: 200, mul: 1.016 },   // +201~+250
    { from: 250, mul: 1.012 },   // +251~+300
  ];

  // 무기 24종 — 단계 라벨은 왼쪽(약함)부터 T1 → T2 → T3 → T4 (T4 = 최고 단계)
  //  ★ 원본 ZIP(8) 파일 번호는 강→약 역순이다 — 사용자 시트(preview.png) 왼→오 = _4 → _3 → _2 → _1 이 약→강
  //    (예: normal_4 = 낡은 철 rusty … normal_1 = 별빛 견습 shiny) → stage st 는 파일 (5 - st) 의 이미지를 쓴다
  var SUB_LABEL = [null, 'T1', 'T2', 'T3', 'T4'];   // index = stage(1..4)
  var W_NAMES = {
    normal:        ['낡은 철 대검', '강철 대검', '단단한 강철 대검', '별빛 견습 대검'],
    rare:          ['푸른 별결정 대검', '서리 별결정 대검', '청람 별결정 대검', '성운 날개 대검'],
    hero:          ['은빛 수호 대검', '백은 성기사 대검', '천상의 성검', '황금 성검 아스트라'],
    legend:        ['태양 성휘 대검', '황혼 성휘 대검', '찬란한 성광검', '성역의 황금 성검'],
    myth:          ['홍염 별빛 대검', '용암 파쇄검', '핏빛 성운검', '멸계 홍염 대검'],
    constellation: ['은하 성좌검 코스모스', '성운 성좌검 네뷸라', '천상 성좌검 아스트랄', '우주 성좌검 제네시스'],
  };
  // ⚖️ 정석 무기 24칸 기본 공격력 % — 등급 내 T1→T4 ≈ ×1.50 · 등급 점프(전 등급 T4→다음 등급 T1) ≈ ×1.22 (일반 T1 12% → 성좌 T4 368%)
  //   → 24종 합 2,613 · 보유 15% 합 392.2% = 구 6종(199.5%)의 ×1.97
  //   12→14→16→18 | 22→25→29→33 | 40→46→52→60 | 73→84→96→110 | 134→154→176→201 | 245→282→323→368
  var W_BASE = [12, 14, 16, 18,  22, 25, 29, 33,  40, 46, 52, 60,  73, 84, 96, 110,  134, 154, 176, 201,  245, 282, 323, 368];
  // 방어구 24종 이름 — 등급별 [T1, T2, T3, T4] (T1 = 기존 a0..a5 이름 그대로 → 기존 세이브 이관 시 이름도 유지)
  var A_NAMES = [
    ['낡은 천 갑옷', '기운 천 갑옷', '누비 천 갑옷', '가죽 덧댄 천 갑옷'],
    ['강철 견습 갑옷', '청람 강철 갑옷', '푸른 성채 갑옷', '청익 강철 갑옷'],
    ['은빛 성기사 갑주', '백은 성기사 갑주', '천상의 성역 갑주', '황금 성역 갑주'],
    ['황금 성장 갑주', '성광의 갑주', '찬란한 성휘 갑주', '성역의 황금 갑주'],
    ['홍염 마룡 갑주', '용암 파쇄 갑주', '핏빛 성운 갑주', '멸계 홍염 갑주'],
    ['은하 성좌 갑주', '성운 성좌 갑주', '천상 성좌 갑주', '우주 성좌 갑주'],
  ];
  // ⚖️ 정석 방어구 24칸 HP 증가 % — 등급 T1 은 구 6종 값(10/25/50/100/180/300) 그대로(이관 손실 0) · 등급 내 T1→T4 ≈ ×1.5 · 등급 점프 ≥ ×1.20 (성좌 T4 = 450 유지)
  //   → 10→12→14→15 | 25→29→33→38 | 50→57→66→75 | 100→114→130→148 | 180→200→222→250 | 300→343→393→450
  //   24종 합 3,254 · 보유 15% 합 488.4% = 구 6종(199.5%)의 ×2.45
  var A_BASE = [
    10, 12, 14, 15,
    25, 29, 33, 38,
    50, 57, 66, 75,
    100, 114, 130, 148,
    180, 200, 222, 250,
    300, 343, 393, 450,
  ];
  // 반지 24종 이름 — 등급별 [T1, T2, T3, T4] (T1 = 기존 r0..r5 이름 그대로)
  var R_NAMES = [
    ['낡은 구리 반지', '담금질 구리 반지', '수정 박은 구리 반지', '별석 구리 반지'],
    ['푸른 수정 반지', '서리 수정 반지', '청람 수정 반지', '성운 수정 반지'],
    ['성운 문장 반지', '백은 문장 반지', '천상의 문장 반지', '황금 문장 반지'],
    ['황금 성휘 반지', '황혼 성휘 반지', '찬란한 성광 반지', '성역의 황금 반지'],
    ['홍염 성광 반지', '용암 파쇄 반지', '핏빛 성운 반지', '멸계 홍염 반지'],
    ['은하 성좌 반지', '성운 성좌 반지', '천상 성좌 반지', '우주 성좌 반지'],
  ];
  // ⚖️ 정석 반지 24칸 공격력·HP 증폭 % — 등급 T1 은 구 6종 값(5/8/13/21/34/55) 그대로(이관 손실 0) · 등급 내 T1→T4 ≈ ×1.3 · 등급 점프 ≥ ×1.20 (성좌 T4 = 82.5 유지)
  //   → 5→5.5→6→6.5 | 8→8.8→9.7→10.6 | 13→14.4→15.9→17.4 | 21→23.3→25.7→28.2 | 34→37.7→41.6→45.8 | 55→63→72.1→82.5
  //   24종 합 650.7 · 보유 15% 합 98.0% = 구 6종(40.8%)의 ×2.40
  var R_BASE = [
    5, 5.5, 6, 6.5,
    8, 8.8, 9.7, 10.6,
    13, 14.4, 15.9, 17.4,
    21, 23.3, 25.7, 28.2,
    34, 37.7, 41.6, 45.8,
    55, 63, 72.1, 82.5,
  ];

  var ITEMS = { weapon: [], armor: [], ring: [] };
  var BY = {};

  function addItem(o) {
    var g = GRADES[o.grade];
    o.gradeName = g.name; o.col = g.col; o.deep = g.deep; o.glow = g.glow;
    o.statName = CAT_BY[o.cat].statName;
    o.statShort = CAT_BY[o.cat].short;
    o.step = Math.max(1, Math.round(o.base * 0.05));
    o.cost0 = COST0[o.grade];
    o.full = g.name + ' ' + o.sub + ' · ' + o.name;
    ITEMS[o.cat].push(o);
    BY[o.id] = o;
    return o;
  }
  (function build() {
    var gi, g, st, srcSt, idx;
    for (gi = 0; gi < GRADES.length; gi++) {
      g = GRADES[gi];
      for (st = 1; st <= 4; st++) {
        idx = gi * 4 + (st - 1);
        // 표시 그래픽만 반대 매핑: stage 1(T1) ← 파일 _4(약) … stage 4(T4) ← 파일 _1(강)
        //  id · 체인(_1→_2→_3→_4) · 성능(W_BASE[idx]) · 세이브 키는 그대로
        srcSt = 5 - st;
        addItem({ id: g.key + '_' + st, cat: 'weapon', grade: gi, stage: st, sub: SUB_LABEL[st], chainIdx: idx,
                  name: W_NAMES[g.key][st - 1], base: W_BASE[idx], img: (PE.W[g.key + '_' + srcSt] || {}).img || '',
                  geo: (PE.W[g.key + '_' + srcSt] || {}).geo || null });
        // 방어구 · 반지 — ZIP (10) 24종 (a{등급}_{단계} / r{등급}_{단계}) · 파일 t{5-stage} 역매핑
        var aid = 'a' + gi + '_' + st, rid = 'r' + gi + '_' + st;
        addItem({ id: aid, cat: 'armor', grade: gi, stage: st, sub: SUB_LABEL[st], chainIdx: idx,
                  name: A_NAMES[gi][st - 1], base: A_BASE[idx], img: ((PE.A || {})[aid] || {}).img || '', geo: null });
        addItem({ id: rid, cat: 'ring', grade: gi, stage: st, sub: SUB_LABEL[st], chainIdx: idx,
                  name: R_NAMES[gi][st - 1], base: R_BASE[idx], img: ((PE.R || {})[rid] || {}).img || '', geo: null });
      }
    }
  })();

  // 구 세이브(v2.weapons: w0_1..w5_1) → 새 24종 체인 첫 단계로 이관
  var LEGACY_W = { w0_1: 'normal_1', w1_1: 'rare_1', w2_1: 'hero_1', w3_1: 'legend_1', w4_1: 'myth_1', w5_1: 'constellation_1' };
  // 구 세이브(v2.equip3: a0..a5 · r0..r5) → 새 24종 체인 T1 (a0_1..a5_1 · r0_1..r5_1) 로 이관 — 값(HP%/증폭%) 은 T1 이 기존 값과 동일
  var LEGACY_AR = { a0: 'a0_1', a1: 'a1_1', a2: 'a2_1', a3: 'a3_1', a4: 'a4_1', a5: 'a5_1',
                    r0: 'r0_1', r1: 'r1_1', r2: 'r2_1', r3: 'r3_1', r4: 'r4_1', r5: 'r5_1' };

  function byId(id) { return BY[id] || null; }
  function catInfo(cat) { return CAT_BY[cat] || null; }
  function gradeInfo(ix) { return GRADES[Math.max(0, Math.min(GRADES.length - 1, ix | 0))]; }
  function list(cat) { return ITEMS[cat] || []; }
  function firstId(cat) { return ITEMS[cat][0].id; }
  function nextId(id) { var it = BY[id]; if (!it) return null; var arr = ITEMS[it.cat]; return arr[it.chainIdx + 1] ? arr[it.chainIdx + 1].id : null; }
  function prevId(id) { var it = BY[id]; if (!it) return null; var arr = ITEMS[it.cat]; return arr[it.chainIdx - 1] ? arr[it.chainIdx - 1].id : null; }
  function geo(id) { var it = BY[id]; return it ? it.geo : null; }
  function itemInfo(id) {
    var it = BY[id]; if (!it) return null;
    return { id: it.id, cat: it.cat, grade: it.grade, gradeName: it.gradeName, stage: it.stage, sub: it.sub, name: it.name, full: it.full,
      base: it.base, step: it.step, cost0: it.cost0, chainIdx: it.chainIdx, statName: it.statName, statShort: it.statShort, maxEnh: maxEnhOf(id),
      col: it.col, deep: it.deep, glow: it.glow, nextId: nextId(id), hasImg: !!it.img, geo: it.geo ? Object.assign({}, it.geo) : null };
  }

  // ✨ 등급별 최대 강화 — 일반 +50 … 성좌 +300 · extraCap = 향후 '무기 각성' 보너스 (지금은 0)
  //   · MAX_ENH(전체 최대 300) 를 넘지 않게 자른다 — 강화 저장값(clampEnh) 과 상한이 어긋나 가루만 날리는 일이 없다.
  //     각성으로 300을 넘기게 되면 MAX_ENH 하나만 올리면 각성 보너스가 그대로 살아난다.
  function maxEnhOfGrade(grade, extraCap) {
    var g = parseInt(grade, 10); if (isNaN(g) || g < 0) g = 0; if (g >= MAX_ENH_BY_GRADE.length) g = MAX_ENH_BY_GRADE.length - 1;
    return Math.min(MAX_ENH, MAX_ENH_BY_GRADE[g] + (extraCap | 0));
  }
  function maxEnhOf(id, extraCap) { var it = BY[id]; return maxEnhOfGrade(it ? it.grade : 0, extraCap); }

  // 장착 효과 (%): 기본 + 강화레벨 × step
  //  · clampEnh 는 전체 최댓값(MAX_ENH)에서만 자른다 — 등급 상한이 내려가도(예: 일반 +100 → +50) 기존 강화 수치는 그대로 보존되고,
  //    '더 강화하기'만 maxEnhOf 에서 막힌다 (기존 세이브 손실 0)
  function clampEnh(id, enh) { var e = parseInt(enh, 10); if (isNaN(e) || e < 0) e = 0; return Math.min(MAX_ENH, e); }
  function equipEffect(id, enh) { var it = BY[id]; if (!it) return 0; return it.base + clampEnh(id, enh) * it.step; }
  function round1(v) { return Math.round(v * 10) / 10; }
  // 보유 효과 (%): 장착 효과의 정확히 OWNED_RATE(15%) (소수 1자리)
  function ownedEffect(id, enh) { return round1(equipEffect(id, enh) * OWNED_RATE); }
  // 강화 비용 배율 — +N 에 걸린 구간 배율을 전부 곱한다 (ENH_BANDS 단일 진실 원천)
  //   · +1~+50 1.16^N · +51~+100 ×1.08 · +101~+150 ×1.020 · +151~+200 ×1.018 · +201~+250 ×1.016 · +251~+300 ×1.012
  function enhCostMul(enh) {
    var e = clampEnh(null, enh), m = 1;
    for (var i = 0; i < ENH_BANDS.length; i++) {
      var b = ENH_BANDS[i], next = (ENH_BANDS[i + 1] ? ENH_BANDS[i + 1].from : MAX_ENH);
      if (e <= b.from) break;
      m *= Math.pow(b.mul, Math.min(e, next) - b.from);
    }
    return m;
  }
  // 강화 비용 (✨ 별빛 가루): cost0 × enhCostMul(enh) — engine/combat.js 도 이 함수를 그대로 호출한다 (오차 0 · 단일 진실 원천)
  function enhanceCost(id, enh) {
    var it = BY[id]; if (!it) return 0;
    return Math.round(it.cost0 * enhCostMul(enh));
  }
  function costIsDust() { return true; }
  function costIsGold() { return false; }   // 골드는 이제 '강화' 탭(스탯 강화) 전용

  // 표시 문자열 — 소수 1자리, 정수면 정수로 ('265' · '79.5')
  function numStr(v) { var r = Math.round(v * 10) / 10; return (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : r.toFixed(1); }
  function pctText(v) { return numStr(v) + '%'; }

  // 등급 추첨 — 소환 Lv.별 확률표(V2Summon) · rand/lv 미지정 시 Math.random / Lv.1
  function rollTier(rand, lv) {
    var SM = window.V2Summon;
    if (SM) return SM.rollGrade(rand == null ? Math.random() : rand, lv == null ? 1 : lv);
    return 0;
  }
  // 같은 등급 안에서 아이템 선택 — 무기·방어구·반지 모두 T1→T4 단계 40/30/20/10 가중 (같은 등급 4종 중 추첨)
  function pickOfGrade(cat, tier, rand) {
    var pool = ITEMS[cat] || [];
    var cand = pool.filter(function (x) { return x.grade === tier; });
    if (!cand.length) cand = [pool[0]];
    if (cand.length === 1) return cand[0];
    var TR = (window.V2Summon && window.V2Summon.TIER_RATES) || [40, 30, 20, 10];
    var r = (rand == null ? Math.random() : rand) * 100, acc = 0, k = 0;
    for (k = 0; k < cand.length; k++) { acc += (TR[k] || 0); if (r < acc) break; }
    if (k >= cand.length) k = cand.length - 1;
    return cand[k];
  }

  var ALL = Object.keys(BY);
  return {
    GRADES: GRADES, CATS: CATS, ITEMS: ITEMS, BY: BY, OWNED_RATE: OWNED_RATE, MERGE_NEED: MERGE_NEED, MAX_ENH: MAX_ENH,
    MAX_ENH_BY_GRADE: MAX_ENH_BY_GRADE, ENH_BANDS: ENH_BANDS, maxEnhOf: maxEnhOf, maxEnhOfGrade: maxEnhOfGrade, enhCostMul: enhCostMul,
    ENH_GROW: ENH_GROW, ENH_TAIL: ENH_TAIL, ENH_TAIL_FROM: ENH_TAIL_FROM, COST0: COST0, COST_CURRENCY: 'dust', COST_NAME: '별빛 가루', LEGACY_W: LEGACY_W, LEGACY_AR: LEGACY_AR, ALL: ALL,
    RATES: [7.2, 45, 28.5, 18.575, 0.7, 0.025], COST_ONE: 400, COST_FIVE: 2000, COST_TEN: 3500, COST_THIRTY: 9000,
    ratesFor: function (lv) { return window.V2Summon ? window.V2Summon.ratesFor(lv) : [50, 44.67, 4.5, 0.73, 0.09, 0.01]; }, pickOfGrade: pickOfGrade,
    DEFAULT_EQ: { weapon: 'normal_1', armor: 'a0_1', ring: 'r0_1' },
    byId: byId, catInfo: catInfo, gradeInfo: gradeInfo, list: list, firstId: firstId, nextId: nextId, prevId: prevId,
    geo: geo, clampEnh: clampEnh, equipEffect: equipEffect, ownedEffect: ownedEffect, enhanceCost: enhanceCost,
    itemInfo: itemInfo,
    costIsDust: costIsDust, costIsGold: costIsGold, numStr: numStr, pctText: pctText, rollTier: rollTier,
  };
})();
