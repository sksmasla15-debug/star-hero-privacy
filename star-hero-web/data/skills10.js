/* 별빛 용사 키우기 v2 — 통합 스킬 17종 (기존 10종 × 6등급 = 60종 + 신규 7종 고정 등급) 데이터 시트
   · 2026-12-26 PREVIEW: ZIP(20) 신규 6종(태양의 창·월식 참격·유성우·불굴의 보호막·달의 약화·별빛 흡혈) + ZIP(21) 성광 돌진(holy_dash) 추가
       11 sun_spear      태양의 창     [액티브·전설·☀️] CD 9s · 전방 일직선 최대 6마리 관통 + 화상 도트 (0.5s마다 0.15×ATK · 4s)
       12 eclipse_slash  월식 참격     [액티브·전설·🌙] CD 12s · 거대 회전 베기 최대 5마리 + 받는 피해 +15%(Lv1) 3.5s
       13 meteor_shower  유성우       [액티브·신화·⭐] CD 15s · 하늘 폭격 4파동 × 최대 8마리 다단히트 (파동 2.6×)
       14 sun_shield     불굴의 보호막 [버프·영웅·☀️] 24s마다 8s · 최대 HP 26%(Lv1) 보호막 + 받는 피해 −28%(Lv1)
       15 moon_weaken    달의 약화     [특수·영웅·🌙] CD 16s · 적 전체(최대 12마리) 방어력↓ 받는 피해 +25%(Lv1) 8s
       16 star_lifesteal 별빛 흡혈     [패시브·영웅·⭐] 타격 시 최대 HP 0.9%(Lv1) 회복 (0.75s 간격 · 평타·스킬 모두)
       17 holy_dash      성광 돌진     [액티브·전설·⭐] CD 10s · 190px 고속 관통 돌진 + 최대 8마리 관통·강한 넉백 (ZIP(21) 청백 성광 리컬러 8프레임)
     · 신규 7종은 고정 등급(영웅 3 · 전설 4 · 신화 5) — 소환은 등급 확률표를 먼저 굴리고 그 등급 풀(기존 10계열 + 해당 등급 신규)에서 계열을 고른다
     · 중복 획득 = Lv +1 (최대 10) · 신규 7종은 상위 등급이 없어 합성 대상이 아니다 (nextId null)

   ── 기존 10종 × 6등급 (60종) 데이터 시트 (MEGA PREVIEW 2026-12-24)
   · 사용자 ZIP(6) `skills10/icon_*.png` 10개 64×64 픽셀 아이콘을 그대로 매핑 (data/skill10/)
   · 스킬 10종 (역할 4가지 — 액티브 · 버프 · 특수 · 패시브) 을 자유롭게 섞어 6슬롯에 장착한다.
       1 meteor                 유성 일섬     [액티브] 직선 관통 빔 (기존 4계열×6등급 그대로)
       2 crescent               초승달 검파   [액티브] 원거리 관통 파동
       3 judgement              별빛 심판     [액티브] 하늘 낙하 대검 폭격
       4 explosion              성운 폭발     [액티브] 화면 광역 별빛 대폭발
       5 battle_momentum        전장의 기세   [버프]   20s마다 8s 동안 ATK +20 → +100% (황금 오라)
       6 starlight_acceleration 별빛 가속     [버프]   25s마다 8s 동안 SPD +15 → +75% (청록 오라 · 총 SPD 2.5× 상한)
       7 galaxy_rush            은하 쇄도     [액티브] CD 11s · 전방 단일 7/9/11/13/15/20연타(등급별) · 사용자 ZIP(7) 8프레임 투명 RGBA · 막타 2.0× 폭발
       8 constellation_tenacity 성좌의 집념   [패시브] 상시 치명타 공격력 +40 → +220%
       9 time_distortion        시간 왜곡     [특수]   CD 18s · 시계 소용돌이 → 다른 장착 스킬 전체 남은 쿨타임 25 → 60% 즉시 감소
      10 golden_harvest         황금 수확     [패시브] 상시 골드·경험치 +25 → +120%
   · ☀️🌙⭐ 3원소 상성 (PREVIEW 2026-12-25): 태양→달→별→태양 · 유리 ×1.30 · 동일/무속성 ×1.00 · 불리 ×0.85
        태양: 유성 일섬 · 별빛 심판 · 전장의 기세 / 달: 초승달 검파 · 시간 왜곡 · 별빛 가속 / 별: 성운 폭발 · 은하 쇄도 · 성좌의 집념 · 황금 수확
   · 등급 6종: 1 일반 → 2 희귀 → 3 영웅 → 4 전설 → 5 신화 → 6 성좌
   · 중복 1장 획득 = Lv +1 (최대 10) → 액티브 위력 +12%/Lv · 버프·패시브 % 수치 +7%/Lv · 같은 스킬 중복 5장 → 다음 등급 1장 진화 */
window.V2Skills10 = (function () {
  'use strict';

  const GRADES = [
    { ix: 1, key: 'normal', name: '일반', col: '#c8cede', deep: '#565c74', glow: 'rgba(200,206,222,0.45)' },
    { ix: 2, key: 'rare', name: '희귀', col: '#56b6ff', deep: '#1d4ead', glow: 'rgba(86,182,255,0.55)' },
    { ix: 3, key: 'hero', name: '영웅', col: '#ff9447', deep: '#8a3c10', glow: 'rgba(255,148,71,0.60)' },
    { ix: 4, key: 'legend', name: '전설', col: '#ffd04a', deep: '#8a5400', glow: 'rgba(255,208,74,0.65)' },
    { ix: 5, key: 'myth', name: '신화', col: '#c98bff', deep: '#5a1a9e', glow: 'rgba(201,139,255,0.70)' },
    { ix: 6, key: 'constellation', name: '성좌', col: '#7cf5ff', deep: '#2a5fd6', glow: 'rgba(124,245,255,0.75)' },
  ];

  // 등급별 타격감 — v3.0 등급 차별화: 일반 → 성좌
  //   크기(scale) ×1.00 → ×1.12 → ×1.25 → ×1.38 → ×1.52 → ×1.70
  //   잔광(afterglow): 희귀+ · 외곽 광채(glow 0.30→1.24): 영웅+ · 금빛 스파크(sparkCol): 전설+ · 보랏·황금 플래시: 신화+ · 성좌 오로라(aurora)+브리프 암전·컷인(cutin)
  const FEEL = {
    1: { hitstop: 0.028, punch: 1.4, slam: 0.0, shake: 0.7, flashA: 0.10, skyDim: 0.00, sparks: 4,  rings: 0, scale: 1.00, numKind: 'g1', pop: 2.8, glow: 0.30, afterglow: 0, aurora: 0, cutin: 0, flashCol: '#c8cede', sparkCol: '#e6ebf5' },
    2: { hitstop: 0.040, punch: 2.0, slam: 0.0, shake: 1.2, flashA: 0.16, skyDim: 0.00, sparks: 8,  rings: 0, scale: 1.12, numKind: 'g2', pop: 3.2, glow: 0.46, afterglow: 1, aurora: 0, cutin: 0, flashCol: '#56b6ff', sparkCol: '#bfe4ff' },
    3: { hitstop: 0.054, punch: 2.8, slam: 0.0, shake: 1.9, flashA: 0.24, skyDim: 0.10, sparks: 14, rings: 1, scale: 1.25, numKind: 'g3', pop: 3.7, glow: 0.64, afterglow: 1, aurora: 0, cutin: 0, flashCol: '#ff9447', sparkCol: '#ffc98a' },
    4: { hitstop: 0.070, punch: 3.8, slam: 0.0, shake: 2.8, flashA: 0.32, skyDim: 0.22, sparks: 20, rings: 1, scale: 1.38, numKind: 'g4', pop: 4.3, glow: 0.84, afterglow: 1, aurora: 0, cutin: 0, flashCol: '#ffd04a', sparkCol: '#ffd76a' },
    5: { hitstop: 0.086, punch: 4.4, slam: 5.6, shake: 4.2, flashA: 0.40, skyDim: 0.34, sparks: 28, rings: 2, scale: 1.52, numKind: 'g5', pop: 4.9, glow: 1.02, afterglow: 1, aurora: 0, cutin: 0, flashCol: '#c98bff', sparkCol: '#e0b3ff' },
    6: { hitstop: 0.104, punch: 4.8, slam: 7.6, shake: 5.8, flashA: 0.48, skyDim: 0.48, sparks: 40, rings: 3, scale: 1.70, numKind: 'g6', pop: 5.6, glow: 1.24, afterglow: 1, aurora: 1, cutin: 1, flashCol: '#7cf5ff', sparkCol: '#9ff8ff' },
  };
  // v3.0 등급별 대상 수 보너스 — 일반 0 · 희귀 +1 · 영웅 +2 · 전설 +3 · 신화 +4 · 성좌 +6(사실상 전부)
  const TGT_ADD = [0, 1, 2, 3, 4, 6];
  // v3.0 등급별 피해 배율 — 일반 ×1.00 → 성좌 ×2.02 (등급이 오를 때 대상·타격 수뿐 아니라 한 방도 커진다)
  const GRADE_DMG = [1.00, 1.15, 1.32, 1.52, 1.75, 2.02];
  function _gm(base, caps) {
    const out = []; for (let i = 0; i < 6; i++) out.push(+(base * GRADE_DMG[i]).toFixed(2));
    // caps = 등급별 최대 대상 수 (상한)
    return caps ? out.map(function (v, i) { return Math.min(v, caps); }) : out;
  }

  // 기존 액티브 4계열 밸런스 (skills24.js TUNE 그대로)
  // ══════════ v3.0 등급 차별화 (일반 → 성좌) — 4계열 핵심 액티브 ══════════
  //  · 대상 수: cap = 기본 + TGT_ADD[g-1] (일반 0 · 희귀 +1 · 영웅 +2 · 전설 +3 · 신화 +4 · 성좌 +6)
  //  · 타격/파동: 일반 1 → 전설 +1타(2) → 신화 +1파동(3) → 성좌 +2파동(5)
  //  · 피해 배율: 기본 × GRADE_DMG[g-1] (×1.00 → ×1.15 → ×1.32 → ×1.52 → ×1.75 → ×2.02)
  const TUNE = {
    // v3.1 4코어 액티브 기본 배율 상향 — 별빛 심판 2.6→3.6 기준 비례(×1.375): 유성 2.4→3.3 · 초승달 2.1→2.9 · 성운 2.2→3.0
    meteor:    { cd: [5.0, 5.0, 5.5, 6.0, 6.5, 7.0],   hits: [1, 1, 1, 2, 3, 5], cap: [2, 3, 4, 5, 6, 8],  mult: _gm(3.3, 0), dur: [0.62, 0.62, 0.70, 0.86, 0.96, 1.10], step: [0, 0, 0, 0.18, 0.15, 0.12], stagger: 0.014 },
    crescent:  { cd: [7.0, 7.0, 7.5, 8.0, 8.5, 9.0],   hits: [1, 1, 1, 2, 3, 5], cap: [3, 4, 5, 6, 8, 10], mult: _gm(2.9, 0), dur: [0.85, 0.85, 0.95, 1.15, 1.32, 1.55], step: [0, 0, 0, 0.20, 0.16, 0.13], stagger: 0.0 },
    judgement: { cd: [10.0, 10.0, 10.5, 11.0, 11.5, 12.0], hits: [1, 1, 1, 2, 3, 5], cap: [2, 3, 4, 5, 6, 8],  mult: _gm(3.6, 0), dur: [1.00, 1.00, 1.10, 1.36, 1.55, 1.85], step: [0, 0, 0, 0.22, 0.18, 0.15], stagger: 0.012 },
    explosion: { cd: [12.0, 12.0, 12.5, 13.0, 13.5, 14.0], hits: [1, 1, 1, 2, 3, 5], cap: [4, 5, 6, 7, 8, 10], mult: _gm(3.0, 0), dur: [0.95, 0.95, 1.05, 1.25, 1.45, 1.70], step: [0, 0, 0, 0.24, 0.19, 0.16], stagger: 0.03 },
  };
  // 은하 쇄도 — 전방 단일 다연타 (CD 11s 고정 · 등급별 7→9→11→13→15→20연타 · 막타 2.0× 폭발)
  //  · 사용자 ZIP(7) galaxy_rush: 등급마다 8프레임 투명 210×210 RGBA 애니메이션 + 64×64 전용 아이콘
  //    (data/galaxy/fx_<key>_1..8.webp · data/galaxy/icon_<key>.png) — key 는 아래 GALAXY.keys
  //  · step: 연타 간격(초) — 등급이 오를수록 타수가 늘어도 시전이 길어지지 않게 조금씩 촘촘해진다
  const GALAXY = {
    cd: [11, 11, 11, 11, 11, 11],
    hits: [7, 9, 11, 13, 15, 20],
    mult: [0.72, 0.78, 0.84, 0.90, 0.94, 1.00],
    step: [0.068, 0.062, 0.056, 0.050, 0.046, 0.042],
    dur: [0.91, 1.00, 1.06, 1.10, 1.14, 1.30],
    startT: 0.10, finalMul: 2.0,
    keys: ['normal_7hit', 'rare_9hit', 'hero_11hit', 'legend_13hit', 'myth_15hit', 'constellation_20hit'],
  };
  const GALAXY_ICON = function (gi) { return 'data/galaxy/icon_' + GALAXY.keys[gi] + '.png'; };
  const GALAXY_FX = function (gi) { return 'data/galaxy/fx_' + GALAXY.keys[gi] + '_'; };   // + 1..8 + '.webp'

  // ── 신규 7종 (ZIP(20) 6종 + ZIP(21) holy_dash) — 고정 등급 · 아이콘 96×96 · FX 128×128(성광 돌진 256×128) 6/8프레임 ──
  //  · 수치는 전부 실제 전투에서 쓰는 값 (engine/combat.js buildSkillConfigs · fireWave · skillDamage · enemyStrike)
  //  · arrays: 고정 등급 자리의 값이 기준값(예: 전설=4 · 영웅=3 · 신화=5)이고 다른 칸은 13%/등급 차이
  function _scaled(base, fixed) {
    return [1, 2, 3, 4, 5, 6].map(function (g) { return +(base * (1 + 0.13 * (g - fixed))).toFixed(2); });
  }
  const NEW = {
    sun_spear: {
      fixedGrade: 4, cd: _scaled(9.0, 4), hits: [1, 1, 1, 1, 1, 1], mult: _scaled(4.2, 4), cap: [6, 6, 6, 6, 6, 6], dur: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9], step: [0, 0, 0, 0, 0, 0], stagger: 0.02, startT: 0.18,
      burnTick: 0.5, burnDur: 4.0, burnMult: 0.15,
    },
    eclipse_slash: {
      fixedGrade: 4, cd: _scaled(12.0, 4), hits: [1, 1, 1, 1, 1, 1], mult: _scaled(4.5, 4), cap: [5, 5, 5, 5, 5, 5], dur: [0.98, 0.98, 0.98, 0.98, 0.98, 0.98], step: [0, 0, 0, 0, 0, 0], stagger: 0.02, startT: 0.24,
      vulnPct: [9, 10, 12, 15, 17, 20], vulnDur: 3.5,
    },
    meteor_shower: {
      fixedGrade: 5, cd: _scaled(15.0, 5), hits: [4, 4, 4, 4, 4, 4], mult: _scaled(2.6, 5), cap: [8, 8, 8, 8, 8, 8], dur: [1.95, 1.95, 1.95, 1.95, 1.95, 1.95], step: [0.16, 0.16, 0.16, 0.16, 0.16, 0.16], stagger: 0.025, startT: 0.32,
    },
    holy_dash: {
      fixedGrade: 4, cd: _scaled(10.0, 4), hits: [1, 1, 1, 1, 1, 1], mult: _scaled(3.8, 4), cap: [8, 8, 8, 8, 8, 8], dur: [0.92, 0.92, 0.92, 0.92, 0.92, 0.92], step: [0, 0, 0, 0, 0, 0], stagger: 0.035, startT: 0.10,
      dash: 190, dashStart: 0.06, dashEnd: 0.24, startX: 130,
    },
  };

  // 타격 대상 수 — v3.0: 등급별 cap = 기본 + TGT_ADD (일반 0 · 희귀 +1 · 영웅 +2 · 전설 +3 · 신화 +4 · 성좌 +6) · 폭발 반경도 등급 비례(80 + 6×(등급−1)px, engine/combat.js fireWave)
  //  · 실제 전투 판정: meteor/crescent/judgement/explosion 모두 slice(0, cfg.cap) — judgement 착탄 반경 46 + 5×(등급−1)px
  //  · galaxy_rush = 맨 앞 적 1마리 단일 다연타(타수 7→20) · 신규 7종 고정 등급은 자기 등급 cap 그대로
  const EXPLOSION_TARGETS = TUNE.explosion.cap.slice();
  const JUDGEMENT_RADIUS = function (g) { return 46 + 5 * ((g | 0) - 1); };
  const EXPLOSION_RADIUS = function (g) { return 80 + 6 * ((g | 0) - 1); };
  const FAMILIES = [
    { id: 'meteor', elem: 'sun',                 name: '유성 일섬',     role: 'active',  roleName: '액티브', sub: '직선 관통', area: '직선 관통', desc: '대검을 앞으로 내지르며 혜성 같은 별빛 빔을 직선으로 쏘아 보내요. 앞줄의 적들을 한 번에 꿰뚫고, 쿨타임이 짧아 자주 터뜨리는 주력기예요.',        glyph: '☄️', icon: 'data/skill10/icon_meteor_slash.png',          color: '#ffb347', deep: '#8a3c10', glow: 'rgba(255,196,90,0.65)', fxPrefix: 'data/skill/fx_meteor_beam_', target: { kind: 'max', per: TUNE.meteor.cap, note: '앞줄부터 관통' } },
    { id: 'crescent', elem: 'moon',               name: '초승달 검파',   role: 'active',  roleName: '액티브', sub: '원거리 관통 파동', area: '원거리 관통 파동', desc: '초승달 모양의 별빛 파동을 멀리 날려 보내요. 파동이 지나가는 길의 적을 차례로 베어서, 줄지어 선 잡몹 무리에 특히 강해요.', glyph: '🌙', icon: 'data/skill10/icon_crescent_wave.png',         color: '#56b6ff', deep: '#1d4ead', glow: 'rgba(86,182,255,0.65)', fxPrefix: 'data/skill/fx_crescent_wave_', target: { kind: 'max', per: TUNE.crescent.cap, note: '앞줄부터 관통' } },
    { id: 'judgement', elem: 'sun',              name: '별빛 심판',     role: 'active',  roleName: '액티브', sub: '하늘 낙하 대검 폭격', area: '광역 낙하 폭격', desc: '하늘에서 별빛 대검이 쿵쿵 떨어져 착탄 지점을 내리쳐요. 적들이 몰린 자리를 골라 계속 내리찍어서, 뭉쳐 있을수록 화력이 커져요.', glyph: '⚔️', icon: 'data/skill10/icon_starlight_judgement.png', color: '#ffe27a', deep: '#8a5400', glow: 'rgba(255,226,122,0.65)', fxPrefix: 'data/skill/fx_falling_sword_', target: { kind: 'max', per: TUNE.judgement.cap, note: '착탄 반경 등급 비례' } },
    { id: 'explosion', elem: 'star',              name: '성운 폭발',     role: 'active',  roleName: '액티브', sub: '화면 광역 별빛 대폭발', area: '광역 폭발', desc: '화면 가득 별빛 성운을 터뜨려 넓은 범위의 적을 한꺼번에 쓸어요. 잡몹이 많이 몰렸을 때 탭 한 번으로 싹 정리하는 광역기예요.', glyph: '💥', icon: 'data/skill10/icon_nebula_explosion.png',   color: '#ff7ab8', deep: '#8a1a5c', glow: 'rgba(255,122,184,0.65)', fxPrefix: '', target: { kind: 'max', per: EXPLOSION_TARGETS, note: '폭발 반경 등급 비례' } },
    { id: 'battle_momentum', elem: 'sun',        name: '전장의 기세',   role: 'buff',    roleName: '버프',   sub: '20s마다 8s · ATK↑ · 황금 오라', area: '용사 자신 · 공격력 버프', desc: '용사 주변에 황금빛 오라가 타오르며 공격력이 확 올라요. 20초마다 8초 동안 자동으로 켜져서, 켜진 동안 평타와 스킬 데미지가 한꺼번에 커져요.', glyph: '⚔️', icon: 'data/skill10/icon_battle_momentum.png',    color: '#ffd35c', deep: '#8a5400', glow: 'rgba(255,211,92,0.70)', cycle: 20, dur: 8, stat: 'ATK', values: [20, 32, 48, 66, 84, 100], fam: 'batk', target: { kind: 'self', label: '자기 자신 (버프)', note: '용사 · 공격력 버프' } },
    { id: 'starlight_acceleration', elem: 'moon', name: '별빛 가속',     role: 'buff',    roleName: '버프',   sub: '25s마다 8s · SPD↑ · 청록 오라 (2.5× 상한)', area: '용사 자신 · 공격속도 버프', desc: '청록빛 오라가 휘감기며 공격 속도가 빨라져요. 25초마다 8초 동안 자동으로 켜져서, 켜진 동안에는 평타 3연타가 더 촘촘하게 들어가요.', glyph: '⚡', icon: 'data/skill10/icon_starlight_acceleration.png', color: '#67e8f9', deep: '#0d6b8a', glow: 'rgba(103,232,249,0.70)', cycle: 25, dur: 8, stat: 'SPD', values: [15, 25, 36, 48, 62, 75], fam: 'bspd', target: { kind: 'self', label: '자기 자신 (버프)', note: '용사 · 공격 속도 버프' } },
    { id: 'galaxy_rush', elem: 'star',            name: '은하 쇄도',     role: 'active',  roleName: '액티브', sub: 'CD 11s · 단일 7→20연타 · 막타 2.0× 폭발', area: '단일 대상 집중', desc: '전방의 적 한 명에게 은하수 같은 연속 참격을 쏟아붓고, 마지막 일격은 2.0배 폭발로 마무리해요. 보스처럼 단단한 단일 대상에게 최고의 화력을 퍼붓는 결전기예요.', glyph: '🌌', icon: GALAXY_ICON(0), color: '#a78bfa', deep: '#3a1a9e', glow: 'rgba(167,139,250,0.70)', fxPrefix: '', target: { kind: 'single', per: [1, 1, 1, 1, 1, 1], note: '맨 앞 적 집중' } },
    { id: 'constellation_tenacity', elem: 'star', name: '성좌의 집념',   role: 'passive', roleName: '패시브', sub: '상시 치명타 공격력↑', area: '패시브 · 상시 적용', desc: '별자리의 별이 용사를 지켜보며 치명타 공격력을 끌어올려요. 누를 필요 없이 장착만 해 두면 항상 적용되고, 치명타 확률을 올려 둘수록 빛을 봐요.', glyph: '✨', icon: 'data/skill10/icon_constellation_tenacity.png', color: '#7cf5ff', deep: '#2a5fd6', glow: 'rgba(124,245,255,0.70)', stat: 'CRITDMG', values: [40, 76, 112, 150, 186, 220], target: { kind: 'self', label: '자기 자신 (패시브)', note: '상시 적용' } },
    { id: 'time_distortion', elem: 'moon',        name: '시간 왜곡',     role: 'special', roleName: '특수',   sub: 'CD 18s · 다른 장착 스킬 쿨타임 25→60% 즉시 감소', area: '다른 장착 스킬 · 쿨타임', desc: '모래시계 소용돌이가 맴돌며 다른 스킬들의 남은 쿨타임을 즉시 줄여 줘요. 18초마다 한 번씩, 액티브 스킬이 많은 편성일수록 스킬이 터지는 속도가 눈에 띄게 빨라져요.', glyph: '⏳', icon: 'data/skill10/icon_time_distortion.png',    color: '#8fb6ff', deep: '#2440a8', glow: 'rgba(143,182,255,0.70)', cd: [18, 18, 18, 18, 18, 18], dur: 0.95, values: [25, 32, 39, 46, 53, 60], target: { kind: 'none', label: '타격 없음', note: '다른 장착 스킬 쿨타임 감소' } },
    { id: 'golden_harvest', elem: 'star',         name: '황금 수확',     role: 'passive', roleName: '패시브', sub: '상시 골드·경험치↑', area: '패시브 · 상시 적용', desc: '쓰러뜨린 몬스터가 떨구는 골드와 경험치가 함께 늘어나요. 장착만 해 두면 항상 적용되는 패시브라, 사냥 속도가 아니라 보상이 쏠쏠하게 불어나요.', glyph: '🪙', icon: 'data/skill10/icon_golden_harvest.png',      color: '#ffd04a', deep: '#8a5400', glow: 'rgba(255,208,74,0.70)', stat: 'GOLD', values: [25, 44, 64, 86, 104, 120], target: { kind: 'self', label: '자기 자신 (패시브)', note: '상시 적용' } },
    // ══════════ 신규 7종 (2026-12-26 · ZIP(20) + ZIP(21)) ══════════
    { id: 'sun_spear', fixedGrade: 4, elem: 'sun', name: '태양의 창', role: 'active', roleName: '액티브', sub: '직선 관통 최대 6마리 + 화상 도트', area: '전방 일직선 관통 · 화상',
      desc: '태양의 창이 앞줄을 일직선으로 꿰뚫어 최대 6마리를 한 번에 찌르고, 맞은 적은 4초 동안 화상으로 계속 타요. 줄지어 선 적 무리와 보스 모두에게 고루 박히는 주력 관통기예요.',
      glyph: '☀️', icon: 'data/skill16/icon_sun_spear.png', color: '#ffb347', deep: '#8a3c10', glow: 'rgba(255,179,71,0.70)', fxPrefix: 'data/skill16/fx_sun_spear_', fxFrames: 6, fxKey: 'sun_spear',
      tune: NEW.sun_spear, values: [135, 150, 165, 180, 195, 210], target: { kind: 'max', per: NEW.sun_spear.cap, note: '직선 관통 · 화상 4초' } },
    { id: 'eclipse_slash', fixedGrade: 4, elem: 'moon', name: '월식 참격', role: 'active', roleName: '액티브', sub: '회전 베기 최대 5마리 + 받는 피해 증가', area: '전방 회전 베기 · 약화',
      desc: '검은 달이 휘감기는 거대한 회전 베기로 앞쪽 최대 5마리를 함께 벤 뒤, 3.5초 동안 받는 피해가 커지는 표식을 남겨요. 다음 스킬을 이어 꽂으면 훨씬 아프게 들어가요.',
      glyph: '🌙', icon: 'data/skill16/icon_eclipse_slash.png', color: '#8fb6ff', deep: '#2440a8', glow: 'rgba(143,182,255,0.70)', fxPrefix: 'data/skill16/fx_eclipse_slash_', fxFrames: 6, fxKey: 'eclipse_slash',
      tune: NEW.eclipse_slash, values: NEW.eclipse_slash.vulnPct, target: { kind: 'max', per: NEW.eclipse_slash.cap, note: '앞쪽 5마리 · 받는 피해 증가 3.5초' } },
    { id: 'meteor_shower', fixedGrade: 5, elem: 'star', name: '유성우', role: 'active', roleName: '액티브', sub: '하늘 폭격 4파동 · 최대 8마리 다단히트', area: '광역 하늘 폭격',
      desc: '하늘에서 별빛 유성 4차례가 쏟아져 화면 위 최대 8마리를 거듭 때려요. 잡몹이 빽빽할 때도, 육중한 보스에게도 파동이 전부 꽂히는 신화 등급 광역기예요.',
      glyph: '☄️', icon: 'data/skill16/icon_meteor_shower.png', color: '#ff9a4a', deep: '#8a2c10', glow: 'rgba(255,154,74,0.70)', fxPrefix: 'data/skill16/fx_meteor_shower_', fxFrames: 6, fxKey: 'meteor_shower',
      tune: NEW.meteor_shower, target: { kind: 'max', per: NEW.meteor_shower.cap, note: '화면 위 최대 8마리 · 4파동' } },
    { id: 'sun_shield', fixedGrade: 3, elem: 'sun', name: '불굴의 보호막', role: 'buff', roleName: '버프', sub: '24s마다 8s · 최대 HP 비례 보호막 + 받는 피해 감소', area: '용사 자신 · 보호막 버프',
      desc: '해 모양의 황금 돔이 용사를 감싸 최대 HP에 비례하는 보호막을 씌우고, 켜져 있는 동안 받는 피해를 줄여요. 보스의 브레스·내려찍기 한 방을 버텨 내는 안전장치예요.',
      glyph: '🛡️', icon: 'data/skill16/icon_sun_shield.png', color: '#ffd35c', deep: '#8a5400', glow: 'rgba(255,211,92,0.70)', fxPrefix: 'data/skill16/fx_sun_shield_', fxFrames: 6, fxKey: 'sun_shield',
      cycle: 24, dur: 8, stat: 'SHIELD', fam: 'shield', values: [14, 20, 26, 33, 41, 50], drValues: [16, 22, 28, 35, 42, 50], target: { kind: 'self', label: '자기 자신 (보호막)', note: '용사 · 보호막 + 피해 감소' } },
    { id: 'moon_weaken', fixedGrade: 3, elem: 'moon', name: '달의 약화', role: 'special', roleName: '특수', sub: 'CD 16s · 적 방어력↓ · 받는 피해 +25%', area: '적 전체(최대 12마리) · 약화',
      desc: '보랏빛 초승달이 적들을 휩쓸며 방어력을 낮춰요. 16초마다 한 번, 화면 위 적 모두가 8초 동안 더 아프게 맞아서 80스테이지 이상 보스와 성소 레이드에서 빛을 발해요.',
      glyph: '🌙', icon: 'data/skill16/icon_moon_weaken.png', color: '#a78bfa', deep: '#3a1a9e', glow: 'rgba(167,139,250,0.70)', fxPrefix: 'data/skill16/fx_moon_weaken_', fxFrames: 6, fxKey: 'moon_weaken',
      cd: [16, 16, 16, 16, 16, 16], dur: 0.95, weakenDur: 8, values: [15, 20, 25, 31, 37, 44], target: { kind: 'all', label: '적 전체 (최대 12마리)', note: '방어력↓ · 받는 피해 증가 8초' } },
    { id: 'star_lifesteal', fixedGrade: 3, elem: 'star', name: '별빛 흡혈', role: 'passive', roleName: '패시브', sub: '타격 시 최대 HP 소량 회복', area: '패시브 · 타격 시 회복',
      desc: '별과 하트가 터질 때마다 잃은 체력을 조금씩 되돌려 받아요. 평타와 스킬이 적중할 때마다(0.75초 간격) 최대 HP에 비례해 회복해서 긴 보스전을 버티는 힘이 돼요.',
      glyph: '💖', icon: 'data/skill16/icon_star_lifesteal.png', color: '#67e8f9', deep: '#0d6b8a', glow: 'rgba(103,232,249,0.70)', stat: 'LIFESTEAL', values: [0.5, 0.7, 0.9, 1.15, 1.4, 1.7], leechIcd: 0.75, target: { kind: 'self', label: '자기 자신 (패시브)', note: '타격 시 HP 회복 · 0.75초 간격' } },
    { id: 'holy_dash', fixedGrade: 4, elem: 'star', name: '성광 돌진', role: 'active', roleName: '액티브', sub: 'CD 10s · 190px 관통 돌진 · 최대 8마리 넉백', area: '전방 고속 돌진 관통',
      desc: '청백 성광을 두르고 화면 오른쪽까지 190px을 단숨에 꿰뚫고 지나가며, 길 위의 적 최대 8마리를 강하게 밀쳐 내요. 잔상까지 남는 쾌감 돌진기예요.',
      glyph: '💫', icon: 'data/skill16/icon_holy_dash.png', color: '#67e8f9', deep: '#0c4a6e', glow: 'rgba(103,232,249,0.75)', fxPrefix: 'data/skill16/fx_holy_dash_', fxFrames: 8, fxKey: 'holy_dash',
      tune: NEW.holy_dash, target: { kind: 'max', per: NEW.holy_dash.cap, note: '돌진 경로 관통 · 강한 넉백' } },
  ];

  // 🆕 v3.8 — 신규 27종(data/skills27.js · HIT 7 / CD 8 / MYTHIC_CD 4 / BUFF_CD 4 / PASSIVE 4)을 같은 FAMILIES 풀에 합친다
  //   · 기존 17종(위 배열)은 이름·아이콘·6등급·연출·밸런스·세이브 ID 100% 그대로 — 뒤에 27계열만 덧붙인다
  //   · 신규 27종은 전부 고정 등급(fixedGrade: 영웅 3 · 전설 4 · 신화 5) → BY_GRADE[2/3/4] 풀에 자동 편입 · SKILL_RATES 수치는 무변경
  //   · elem 은 내부 상성(sun/moon/star)으로 매핑(fire→sun · frost→moon · bolt→star · star→star) · elemKey/elemName 은 UI 배지용(화염/서리/번개/별빛)
  if (window.V2Skills27 && window.V2Skills27.families) {
    const _s27f = window.V2Skills27.families();
    for (let _i = 0; _i < _s27f.length; _i++) FAMILIES.push(_s27f[_i]);
  }

  // (v3.8) 풀 크기 — 일반 10 · 희귀 10 · 영웅 24 · 전설 25 · 신화 15 · 성좌 10 (개별 확률 = 등급 확률 ÷ 풀 크기 · individualRates 자동)
  // 등급별 계열 풀 — 기존 10계열은 1~6 전 등급, 신규 7종 + v3.8 신규 27종은 고정 등급(영웅 3 · 전설 4 · 신화 5)에만 등장
  const BY_GRADE = [[], [], [], [], [], []];
  FAMILIES.forEach(function (f) {
    if (f.fixedGrade) BY_GRADE[f.fixedGrade - 1].push(f);
    else for (let g = 0; g < 6; g++) BY_GRADE[g].push(f);
  });
  function familiesForGrade(gi) { return (BY_GRADE[Math.max(0, Math.min(5, (gi | 0) - 1))] || []).slice(); }

  // ── 스킬 소환 등급 확률표 (2026-12-30 v2.1 분리 → v3.0 대개편으로 현 표 확정) ──
  //   · 스킬 전용 표 = V2Summon.SKILL_RATES (data/equip3.js) — 장비(무기·방어구·악세서리) 확률표 V2Summon.RATES 와 별도
  //   · v3.0 대개편: 일반·희귀는 넉넉하게 · 영웅·전설·신화는 희귀하게 조인 곡선 · 성좌는 모든 Lv. 0.00%(뽑기 제외 · 각성 전용)
  //   · 같은 등급 안의 모든 스킬은 100% 균등 추첨 (가중치 없음) — 개별 확률 = 등급 확률 ÷ 그 등급 계열 풀 크기
  //     풀: 일반 10 · 희귀 10 · 영웅 24 · 전설 25 · 신화 15 (v3.8 · BY_GRADE 실배열이 단일 진실 원천 · 성좌 10종은 뽑기 제외)
  //   · 폴백 상수(창 없을 때) = SKILL_RATES 사본 — 창이 있으면 항상 window.V2Summon.ratesFor(lv, 'skill') 를 쓴다
  // 🆕 v3.0 스킬 소환 등급 확률표 — 일반·희귀 넉넉 · 영웅·전설·신화 확실히 희귀 · 성좌 0%(뽑기 제외 · 장비 각성 전용)
  //   Lv.1 70.00/27.65/1.90/0.37/0.08/0 · Lv.5 62.00/34.05/3.10/0.68/0.17/0 · Lv.10 52.00/41.65/4.60/1.20/0.55/0 (각 행 합 100.00)
  //   · 같은 등급 안 모든 스킬 100% 균등 · 개별 확률 = 등급 확률 ÷ 그 등급 풀 크기
  //   · 성좌(6)는 어떤 소환 레벨에서도 0.00% — 오직 🔮 스킬 각성(장비 제물)으로만 획득
  const SKILL_RATES = [
    [70.00, 27.65, 1.90, 0.37, 0.08, 0.00], [68.00, 29.25, 2.20, 0.44, 0.11, 0.00], [66.00, 30.85, 2.50, 0.52, 0.13, 0.00], [64.00, 32.45, 2.80, 0.60, 0.15, 0.00], [62.00, 34.05, 3.10, 0.68, 0.17, 0.00],
    [60.00, 35.60, 3.40, 0.78, 0.22, 0.00], [58.00, 37.15, 3.70, 0.88, 0.27, 0.00], [56.00, 38.70, 4.00, 0.98, 0.32, 0.00], [54.00, 40.20, 4.30, 1.08, 0.42, 0.00], [52.00, 41.65, 4.60, 1.20, 0.55, 0.00]
  ];
  const RATES = SKILL_RATES[4].slice();   // (하위 호환) Lv.5 기준 스킬 확률표
  function ratesFor(lv) {
    if (window.V2Summon && window.V2Summon.ratesFor) return window.V2Summon.ratesFor(lv, 'skill');
    const i = Math.max(0, Math.min(9, ((lv | 0) || 1) - 1)); return SKILL_RATES[i];
  }
  // 등급별 개별 확률(%) — 등급 확률 ÷ 그 등급 계열 풀 크기 (100% 균등). 확률표 모달·검증이 이 함수 하나를 쓴다
  function individualRates(lv) {
    const rt = ratesFor(lv == null ? 1 : lv);
    return rt.map(function (v, gi) { const n = (BY_GRADE[gi] || []).length || 1; return v / n; });
  }
  // 💎 소환 단가 ~1/3 인하 — 1회 4 · 5연차 20 · 10연차 35 · 30연차 90 (1회 기준 25% 할인, 3.0💎/회)
  const COST_ONE = 400, COST_FIVE = 2000, COST_TEN = 3500, COST_THIRTY = 9000;   // v3.7 다이아 ×100 (스킬 확률표 SKILL_RATES 는 무변경)
  const MERGE_NEED = 5;
  const MERGE_MAX_GRADE = 5;                      // v3.0: 1→2 … 4→5 랜덤 합성 가능 · 5 신화 → 6 성좌 는 각성 전용 (합성 차단)
  const ENH_COST = [1, 2, 3, 5, 7, 10, 14, 19, 25];   // v3.0 강화(Lv.n→n+1) 필요 같은 스킬 중복 카드 수 · 합계 86장 (Lv.1→10)
  const LV_STEP = 0.12, LV_MAX = 10;             // 스킬 밸런스 조정: 액티브 Lv당 +12% (Lv.10 = ×2.08)
  const LV_STEP_PCT = 0.07;                      // 버프·패시브·특수 % 수치 전용 Lv당 +7% (Lv.10 = ×1.63)
  const WAVE_FALLOFF = [1, 0.6, 0.4, 0.3, 0.25]; // 코어 4종 파동 감쇠 (1파동 100% → 5파동 25%)
  const DEBUFF_CAP = 60;                         // 받는 피해 증가(월식+달의 약화) 합산 상한 %
  const SHIELD_DR_CAP = 50;                      // 불굴의 보호막 받는 피해 감소 상한 %
  const TIME_CUT_CAP = 60;                       // 시간 왜곡 쿨타임 감소 상한 %
  const LEECH_PER_SEC_CAP = 1.5;                 // 별빛 흡혈 초당 회복 상한 (최대 HP %/초)
  const SPD_CAP = 2.5;                            // 별빛 가속 포함 총 공격속도 하드 상한

  const LIST = [];
  const BY_ID = {};
  const FAM_BY_ID = {};
  FAMILIES.forEach(function (fam, fi) {
    fam.ix = fi + 1;
    FAM_BY_ID[fam.id] = fam;
    const _glist = fam.fixedGrade ? [fam.fixedGrade - 1] : [0, 1, 2, 3, 4, 5];
    for (let _k = 0; _k < _glist.length; _k++) {
      const gi = _glist[_k];
      const g = GRADES[gi];
      const it = {
        id: fam.id + '_' + g.ix, family: fam.id, elem: fam.elem, familyName: fam.name, role: fam.role, roleName: fam.roleName, sub: fam.sub, area: fam.area || fam.sub, desc: fam.desc || '', glyph: fam.glyph,
        grade: g.ix, gradeName: g.name, gradeKey: g.key, name: fam.name, fullName: fam.name + ' · ' + g.name,
        icon: fam.icon, color: fam.color, deep: fam.deep, glow: fam.glow, fxPrefix: fam.fxPrefix || '', feel: FEEL[g.ix],
        targetKind: fam.target ? fam.target.kind : '', targetNote: fam.target ? (fam.target.note || '') : '', targetLabel: fam.target ? (fam.target.label || '') : '',
        maxTargets: fam.target && fam.target.per ? fam.target.per[gi] : (fam.target && fam.target.kind === 'single' ? 1 : 0),
      };
      it.fixedGrade = fam.fixedGrade || 0; it.fxKey = fam.fxKey || ''; it.fxFrames = fam.fxFrames || 0;
      // 🆕 v3.8 신규 27종 — HIT/CD/MYTHIC_CD/BUFF_CD/PASSIVE 구분 · elemKey(화염/서리/번개/별빛) · s27fx(시트 재생·배치)
      it.s27 = fam.s27 || 0; it.trigger = fam.trigger || ''; it.hitNeed = fam.hitNeed || 0; it.s27fx = fam.s27fx || null;
      it.elemKey = fam.elemKey || ''; it.elemName = fam.elemName || '';
      if (fam.v2) it.v2 = fam.v2[gi];
      if (fam.tune) {
        const T = fam.tune, ti = gi;
        it.cd = T.cd[ti]; it.hits = T.hits[ti]; it.mult = T.mult[ti]; it.cap = T.cap[ti]; it.dur = T.dur[ti]; it.step = T.step[ti]; it.stagger = T.stagger; it.startT = T.startT;
        if (fam.id === 'holy_dash') { it.dash = T.dash; it.dashStart = T.dashStart; it.dashEnd = T.dashEnd; it.startX = T.startX; }
        if (fam.id === 'sun_spear') { it.burnTick = T.burnTick; it.burnDur = T.burnDur; it.burnMult = T.burnMult; }
        if (fam.id === 'eclipse_slash') { it.vulnPct = T.vulnPct[ti]; it.vulnDur = T.vulnDur; it.value = T.vulnPct[ti]; }
      }
      if (fam.id === 'moon_weaken') { it.cd = fam.cd[gi]; it.hits = 1; it.mult = 0; it.cap = 0; it.dur = fam.dur; it.step = 0; it.stagger = 0; it.startT = 0.16; it.weakenDur = fam.weakenDur; it.value = fam.values[gi]; }
      if (fam.id === 'star_lifesteal') { it.leechIcd = fam.leechIcd; }
      if (fam.id === 'sun_shield') { it.dr = fam.drValues[gi]; it.shieldPct = fam.values[gi]; }
      if (fam.role === 'active' || fam.role === 'special') {
        if (fam.tune || fam.id === 'moon_weaken') {
          // 신규 7종 — 위에서 이미 채움
        } else if (fam.id === 'galaxy_rush') {
          it.icon = GALAXY_ICON(gi); it.fxKey = GALAXY.keys[gi]; it.fxPrefix = GALAXY_FX(gi);
          it.cd = GALAXY.cd[gi]; it.hits = GALAXY.hits[gi]; it.mult = GALAXY.mult[gi]; it.cap = 1;
          it.dur = GALAXY.dur[gi]; it.step = GALAXY.step[gi]; it.stagger = 0; it.startT = GALAXY.startT; it.finalMul = GALAXY.finalMul;
        } else if (fam.id === 'time_distortion') {
          it.cd = fam.cd[gi]; it.hits = 1; it.mult = 0; it.cap = 0; it.dur = fam.dur; it.step = 0; it.stagger = 0; it.startT = 0.18;
        } else {
          const T = TUNE[fam.id];
          it.cd = T.cd[gi]; it.hits = T.hits[gi]; it.mult = T.mult[gi]; it.cap = T.cap[gi]; it.dur = T.dur[gi]; it.step = T.step[gi]; it.stagger = T.stagger;
        }
      }
      if (fam.role === 'buff') { it.cycle = fam.cycle; it.dur = fam.dur; it.stat = fam.stat; it.value = fam.values[gi]; it.fam = fam.fam; if (fam.drValues) it.dr = fam.drValues[gi]; }
      if (fam.role === 'passive') { it.stat = fam.stat; it.value = fam.values[gi]; }
      if (fam.role === 'special') { it.value = fam.values[gi]; }
      LIST.push(it);
      BY_ID[it.id] = it;
    }
  });

  // 타격 대상 수 표기 (실제 전투 판정과 100% 일치) — '최대 N마리' / '단일 1마리' / '자기 자신 (버프)' / '없음 (쿨타임 감소)'
  function targetText(it) {
    if (!it) return '';
    if (it.targetKind === 'max') return '최대 ' + it.maxTargets + '마리';
    if (it.targetKind === 'single') return '단일 1마리';
    return it.targetLabel || '';
  }
  function byId(id) { return BY_ID[id] || null; }
  function familyOf(id) { return String(id || '').split('_')[0] && BY_ID[id] ? BY_ID[id].family : String(id || '').split('_undefined')[0]; }
  function familyInfo(fid) { return FAM_BY_ID[fid] || null; }
  function gradeOf(id) { const it = BY_ID[id]; return it ? it.grade : 0; }
  function gradeInfo(ix) { return GRADES[Math.max(0, Math.min(GRADES.length - 1, (ix | 0) - 1))]; }
  function nextId(id) { const it = BY_ID[id]; if (!it || it.grade >= 6) return null; const nid = it.family + '_' + (it.grade + 1); return BY_ID[nid] ? nid : null; }
  function lvMul(lv) { return 1 + LV_STEP * Math.max(0, Math.min(LV_MAX, (lv | 0) || 1) - 1); }
  function pctMul(lv) { return 1 + LV_STEP_PCT * Math.max(0, Math.min(LV_MAX, (lv | 0) || 1) - 1); }
  function waveFalloffSum(hits) { let s = 0; for (let i = 0; i < Math.max(0, hits | 0); i++) s += WAVE_FALLOFF[Math.min(i, WAVE_FALLOFF.length - 1)]; return +s.toFixed(2); }
  function totalMult(id, lv) { const it = BY_ID[id]; return it && it.mult != null ? +(it.mult * lvMul(lv)).toFixed(3) : 0; }
  // 버프·패시브·특수 수치 (%) — 등급 값 × % 전용 Lv 배율 (Lv.1 이면 표 값 그대로)
  function pct(id, lv) { const it = BY_ID[id]; return it && it.value != null ? +(it.value * pctMul(lv)).toFixed(1) : 0; }
  function pctText(v) { return (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, ''); }
  // 계열별 보유 최고 등급 id
  function bestOwned(owned, fam) {
    let best = null, bg = 0;
    for (let g = 6; g >= 1; g--) { const id = fam + '_' + g; if ((owned[id] | 0) > 0) { best = id; break; } }
    return best;
  }
  // v3.0: 확률 0인 등급(성좌)은 절대 나오지 않는다 — 0% 칸을 건너뛰고 마지막 유효 등급을 보장
  function roll(rand, lv) {
    const r1 = rand == null ? Math.random() : rand;
    const RT = ratesFor(lv == null ? 1 : lv);
    let acc = 0, gi = 0, last = 0;
    const p0 = r1 * 100;
    for (let k = 0; k < RT.length; k++) {
      if (!(RT[k] > 0)) continue;
      last = k; acc += RT[k];
      if (p0 < acc) { gi = k; break; }
      gi = k;
    }
    if (!(RT[gi] > 0)) gi = last;
    const r2 = rand == null ? Math.random() : (r1 * 7.13 + 0.37) % 1;
    const pool = BY_GRADE[gi] || FAMILIES;
    const fam = pool[Math.floor(r2 * pool.length) % pool.length];
    return fam.id + '_' + (gi + 1);
  }
  // v3.0 합성 = 상위 등급 랜덤 — 같은 스킬 중복 5장 → 다음 등급 전체 풀에서 100% 균등 무작위 1장 (계열 고정 아님)
  function canMergeGrade(g) { return (g | 0) >= 1 && (g | 0) < MERGE_MAX_GRADE; }
  function mergePool(grade) {
    const gi = (grade | 0) - 1; const pool = BY_GRADE[gi] || [];
    return pool.map(function (f) { return f.id + '_' + grade; }).filter(function (id) { return !!BY_ID[id]; });
  }
  function randomMergeTarget(grade, rand) {
    const pool = mergePool(grade); if (!pool.length) return null;
    const r = rand == null ? Math.random() : rand;
    return pool[Math.floor(r * pool.length) % pool.length];
  }
  // v3.0 강화 = 같은 스킬 중복 카드 소모 레벨업 — lv → lv+1 에 필요한 카드 수 (최고 레벨이면 null)
  function enhNeed(lv) { const i = ((lv | 0) || 1) - 1; return (i >= 0 && i < ENH_COST.length) ? ENH_COST[i] : null; }

  // ── 🔄 일괄 합성 미리보기/계획 (v3.0 랜덤 상위 등급) — owns 사본에서 합성 계획을 만든다 ──
  //   · 규칙: 일반~전설(1~4등급) 스킬 중복 5장 → 다음 등급 전체 풀에서 무작위 1장 (신규 고정 등급 포함) · 신화(5)→성좌(6) 는 절대 합성하지 않는다(각성 전용)
  //   · 순서: 낮은 등급부터 연쇄 합성(만들어 낸 상위 등급이 5장 모이면 계속) · 목표는 실제 합성과 같은 randomMergeTarget
  function bulkMergePlan(owned, limit) {
    const cp = {}; for (const k in (owned || {})) cp[k] = owned[k] | 0;
    const out = [];
    for (let g = 1; g < MERGE_MAX_GRADE; g++) {
      const ids = mergePool(g);
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        while ((cp[id] | 0) >= MERGE_NEED) {
          cp[id] = (cp[id] | 0) - MERGE_NEED; if (cp[id] <= 0) delete cp[id];
          const tid = randomMergeTarget(g + 1); if (!tid) break;
          cp[tid] = (cp[tid] | 0) + 1;
          out.push({ from: id, grade: g, to: tid });
          if (limit && out.length >= limit) return out;
        }
      }
    }
    return out;
  }
  // 첫 실행 / 기존 세이브 기본값 — 10종 전부 1 일반 보유 (자유 6슬롯 편성), 프리셋 3개
  const DEFAULT_OWNED = {};
  const DEFAULT_LV = {};
  // 기본 지급은 기존 10계열 1 일반만 — 신규 7종은 미보유(소환 획득) 로 시작하고 기존 세이브에도 새로 지급하지 않는다
  FAMILIES.forEach(function (f) { if (f.fixedGrade) return; DEFAULT_OWNED[f.id + '_1'] = 1; DEFAULT_LV[f.id + '_1'] = 1; });
  // 🆕 v3.7.2 — 장착 퀵슬롯 6 → 8칸 (퀵슬롯만 확장 · 스킬 17종/HIT·CD 변경 0) · 기본 프리셋도 8칸(뒤 2칸은 빈 슬롯)
  const SLOT_MAX = 8;
  const DEFAULT_PRESETS = [
    ['meteor', 'crescent', 'judgement', 'explosion', 'battle_momentum', 'starlight_acceleration', null, null],   // ① 기본 = 기존 4액티브 + 전장의 기세 + 별빛 가속
    ['meteor', 'galaxy_rush', 'time_distortion', 'constellation_tenacity', 'battle_momentum', 'explosion', null, null],   // ② 쇄도 · 왜곡
    ['galaxy_rush', 'golden_harvest', 'starlight_acceleration', 'constellation_tenacity', 'time_distortion', 'crescent', null, null],   // ③ 수확 · 가속
  ];
  const ROLE_ORDER = ['active', 'buff', 'special', 'passive'];

  return {
    GRADES: GRADES, FEEL: FEEL, TUNE: TUNE, GALAXY: GALAXY, FAMILIES: FAMILIES, LIST: LIST, NEW: NEW, BY_GRADE: BY_GRADE, familiesForGrade: familiesForGrade, DEFAULT_FAMILIES: FAMILIES.filter(function (f) { return !f.fixedGrade; }), JUDGEMENT_RADIUS: JUDGEMENT_RADIUS, EXPLOSION_RADIUS: EXPLOSION_RADIUS,
    RATES: RATES, SKILL_RATES: SKILL_RATES, ratesFor: ratesFor, individualRates: individualRates, bulkMergePlan: bulkMergePlan, COST_ONE: COST_ONE, COST_FIVE: COST_FIVE, COST_TEN: COST_TEN, COST_THIRTY: COST_THIRTY, MERGE_NEED: MERGE_NEED, MERGE_MAX_GRADE: MERGE_MAX_GRADE, ENH_COST: ENH_COST, enhNeed: enhNeed, canMergeGrade: canMergeGrade, mergePool: mergePool, randomMergeTarget: randomMergeTarget, TGT_ADD: TGT_ADD, GRADE_DMG: GRADE_DMG, LV_STEP: LV_STEP, LV_STEP_PCT: LV_STEP_PCT, LV_MAX: LV_MAX, SPD_CAP: SPD_CAP,
    WAVE_FALLOFF: WAVE_FALLOFF, DEBUFF_CAP: DEBUFF_CAP, SHIELD_DR_CAP: SHIELD_DR_CAP, TIME_CUT_CAP: TIME_CUT_CAP, LEECH_PER_SEC_CAP: LEECH_PER_SEC_CAP,
    DEFAULT_OWNED: DEFAULT_OWNED, DEFAULT_LV: DEFAULT_LV, DEFAULT_PRESETS: DEFAULT_PRESETS, SLOT_MAX: SLOT_MAX, ROLE_ORDER: ROLE_ORDER,
    byId: byId, familyOf: familyOf, familyInfo: familyInfo, gradeOf: gradeOf, gradeInfo: gradeInfo, nextId: nextId, targetText: targetText,
    lvMul: lvMul, pctMul: pctMul, waveFalloffSum: waveFalloffSum, totalMult: totalMult, pct: pct, pctText: pctText, bestOwned: bestOwned, roll: roll,
  };
})();
