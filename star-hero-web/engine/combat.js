/* 별빛 용사 키우기 v2 — 전투·성장 시뮬레이션
   그리기(DOM/캔버스) 없이 상태와 이벤트만 다룬다.
   - 상태: 골드·처치·스테이지·강화 레벨, 영웅/몬스터의 자리·포즈·검 각도
   - 이벤트: hit / kill / swing / land / stageUp — 렌더러와 사운드가 받아서 연출한다.
   - Step 1e 흐름: 행군(제자리 질주·걷기 + 배경 스크롤) → 몬스터 근접 시 0.12s 감속 정지
     → 오른손 세로 내려베기(attack) → 처치 여운이 끝나면 다시 행군.
     걸음새: 순항(scrollV>45) run_1→run_2→run_3→run_2 · 가속/감속(≤45) walk_1→walk_2→walk_3→walk_2
     영웅은 왼쪽 자리(HOME_X)에 고정 — 뒤로 물러나지 않는다.
     Step 1f: 검은 질주·걷기 어느 프레임에서도 앞쪽 아래(오른손 앞, 112°~121°)만 향한다.
     Step 1h: 행군(질주·걷기) 내내 검 각도를 116° 하나로 못 박고(h.angle = 116 즉시), 각도 스프링
     (ANG_TAU)을 없앤다. 프레임이 바뀌어도 칼날이 흔들리지 않는 '오른손에 볼트로 고정된 강철'
     — 공격만 빠른 치켜들기 → 짧은 예비 → 가속 내려베기 → 풀밭에 단단히 박힘 → 곧게 복귀.
     Step 1i: 팔각도 = 칼각도. 공격 두 프레임(windup·follow)은 칼을 그 프레임 오른팔뚝의 실제 축 각도
     (남 9°·117° / 여 37°·130°)에 '딱' 맞물려 멈춘다. 내려베기 0.09s 동안만 팔과 칼이 함께 쓸어내리고
     굵은 금빛 초승달 궤적이 그 사이를 잇는다.
     Step 1i-b: 팔각도 = 칼각도 — 18포즈 전부 예외 없음. idle·walk_*·run_* 도 116° 같은 임의 각이 아니라
     그 프레임 오른팔뚝의 실측 축(남 185.2~231.3° / 여 185.7~231.0°)을 그대로 쓴다. 칼끝이 발바닥(y=190)
     아래로 내려가도 렌더러가 풀밭·영웅 몸 '맨 앞'에 칼을 그리므로 풀밭 위에 그대로 얹혀 보인다
     (renderer.render: drawBackground[하늘·언덕·전나무·안개·풀밭·풀디테일] → drawDynamicSky → drawMonster →
      drawHero[몸통 → 궤적 → 검 → 손 패치] → drawFx → drawNums). 손목은 어느 포즈에서도 꺾이지 않는다.
     ★ 2026-12-24 걷기 검 자세 (스케치 5842): 걷기(walk)만 검을 대각 앞위(↗ +36° ±0.9° 잔물결)로 든다.
     질주(run)는 기존 CARRY(225.5°/224.5° + 팔뚝 15%) 그대로. 걷기↔질주가 바뀔 때만 잇고(걷기 진입 0.10s ease-out · 질주 진입 0.12s smoothstep — 최단각),
     걷기→평타 진입은 enterAng(걷기 각도 36°) → attack1 코일 22° → 명중 118° 로 이어진다.

   ───────────────────────────────────────────────────────────────────────────
   ★★ v2 영구 설계 원칙 (사용자 규칙, 2026-12-22) ★★
     "그냥 모든공격은 오른손에서 시작이야 왼손은 x 야"
   - 영웅의 모든 공격은 예외 없이 **오른손(화면 앞쪽 손)** 에서 시작하고 오른손으로만
     집행한다. 왼손으로 하는 무기 공격은 절대 넣지 않는다.
   - 검(무기)은 매 프레임 오른손 주먹 픽셀(HERO.grip[gender][frame])에 0.0px 오차로
     고정된다. 프레임이 windup → follow 로 바뀌어도 같은 오른손 그립 표만 따라가며,
     손을 바꾸지 않는다.
   - 앞으로 v2 에 추가되는 직업·무기·스킬·공격 클래스도 모두 이 원칙을 따른다.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  // ══════════════════ ☀️🌙⭐ 3원소 상성 (PREVIEW 2026-12-25) ══════════════════
  //  · 태양 → 달 → 별 → 태양 (유리) · 유리 ×1.30 (+30%) · 동일/무속성 ×1.00 · 불리 ×0.85 (−15%)
  //  · 공격측 원소 = 스킬 원소 (data/skills10.js FAMILIES[].elem) · 평타 = 무속성(×1.00)
  //  · 방어측 원소 = 몬스터 def.elem (보스 4종: 슬라임 킹 ☀️ · 늑대 왕 🌙 · 해골 기사 ⭐ · 드래곤 ☀️ / 성소 골렘 3종)
  //  · 일반 몬스터는 무속성 → 스킬 상성은 보스·승급 보스·보스 러시·별빛 가루 성소 골렘에서만 터진다
  const ELEM = {
    ORDER: ['sun', 'moon', 'star'],
    ADV: { sun: 'moon', moon: 'star', star: 'sun' },   // 내가 이기는 상대
    DIS: { sun: 'star', moon: 'sun', star: 'moon' },   // 나에게 이기는 상대
    NAME: { sun: '태양', moon: '달', star: '별' },
    GLYPH: { sun: '☀️', moon: '🌙', star: '⭐' },
    MUL_ADV: 1.30, MUL_SAME: 1.00, MUL_DIS: 0.85,
    mult: function (atk, def) {
      if (!atk || !def || !ELEM.NAME[atk] || !ELEM.NAME[def]) return ELEM.MUL_SAME;
      if (ELEM.ADV[atk] === def) return ELEM.MUL_ADV;
      if (ELEM.ADV[def] === atk) return ELEM.MUL_DIS;
      return ELEM.MUL_SAME;
    },
  };

  const CFG = {
    // ── Step 1d: 좌측 고정 전진 + 패럴랙스 스크롤 (화면 px/초) ──
    // 영웅은 왼쪽 자리(HOME_X)에 고정된 채 제자리 걷기(walk_1↔walk_2)로 행군하고,
    // 배경이 오른쪽→왼쪽으로 흐른다(렌더러: 먼 언덕 0.18× · 전나무 0.42× · 풀밭 1.0×).
    // 절대 뒤로 물러나지 않는다 — 영웅은 늘 오른쪽(전방)을 향한다.
    CRUISE: 132,       // 행군 스크롤 속도 (1.0× 레이어 기준) — 84 → 132 (2026-12-23 걷기 '쫄쫄쫄' 해결 · 보폭/속도 UP)
    GAME_SPEED: 1,     // (문서용) 게임 배속 배율 — 2026-12-25 ⚡ 1× ↔ 2× 모드: app.js 고정 스텝 누적기(simAdvance)가
                       //   실시간 dt × 배속 → 1/60 틱을 한 번/두 번 돌린다. combat.update(dt) 는 언제나 1/60 고정 틱이고
                       //   (dt 를 2배로 넘기지 않는다 → 비트·히트박스 건너뜀 없음 · 1× === 2× 이벤트 동일).
                       //   감속 정지·이벤트 크로싱은 dt 배율과 무관하게 안전(dt=2/60·0.12에서도 GAP 스냅).
    SCROLL_ACCEL: 0.26,// 정지 → 순항 가속 시간 (초) — 처치 여운이 끝나면 부드럽게 다시 빨라진다
    SCROLL_DECEL: 0.12,// 순항 → 정지 감속 시간 (초) — 근접 교전 시 0.12s 안에 깔끔히 멈춘다
    MON_WALK: 70,      // 몬스터가 영웅 쪽으로 걸어오는 속도 (지면 기준)
    GAP: 34,           // 영웅 기준점↔몬스터 기준점 공격 거리 (112 × 0.3)
    HOME_X: 122,       // 영웅 고정 자리 (필드 왼쪽 기준, 390 화면에서 왼쪽 균형)
    SPAWN_PAD: 14,     // 몬스터 등장 위치 (필드 오른쪽 바깥)

    // 공격 리듬 — u: 한 번 휘두르는 주기 안의 정규화 시간 0..1
    //  ① 들어올리기(RAISE) → ② 꼭대기 예비동작(HOLD) → ③ 내려베기(HOLD..STRIKE)
    //  → ④ 여운 정리(SETTLE) → ⑤ idle 복귀
    CYCLE: 0.58,       // 속도 1.00x 일 때 한 주기 (초)
    RAISE: 0.31,       // u: 치켜든 자세(windup)를 유지하는 예비동작 구간 끝 — 0.18s, 팔·칼이 함께 꼿꼿이 선다
    HOLD: 0.395,       // u: 꼭대기에서 한 박자 머무는 예비동작 끝 — 0.05s 짧고 팽팽하게
    STRIKE: 0.55,      // u: 내려베기 끝 — 0.09s 만에 팔과 칼이 함께 쓸어내려 follow 자세에 닿는다
    SETTLE: 0.72,      // u: 내민 팔(follow)을 팔뚝 각도 그대로 버티다 idle 로 돌아갈 준비
    HIT_K: 0.55,       // HOLD..STRIKE 안에서 명중 지점(각도 A_IMPACT)의 비율 — 0.05s 가속 뒤 명중
    HITSTOP: 0.05,     // 명중 순간 멈칫 (초)
    RESPAWN: 0.30,     // 몬스터 죽은 뒤 다음 등장까지 (초)
    DEATH_T: 0.34,     // 몬스터 사라지는 연출 길이 (초)
    // 🐉☠️ ZIP(27) 보스 13종 사망 모션 — death_1..6 [200,260,300,240,380,1000]ms 재생(합 2.38s) 뒤 페이드아웃 0.30s (프레임·타이밍 값은 monsters.js def.death)
    BOSS_DEATH_FADE: 0.30,
    TRAIL_FADE: 0.16,  // 내려치기 궤적이 사그라드는 시간 (초)

    // 검 각도 (도) — 0 = 칼끝이 위, 시계 방향(+). 칼자루(그립)가 중심.
    // ── Step 1i-b: 팔각도 = 칼각도 — 18포즈 전부 (forearm-locked blade, 예외 없음) ──
    //  각도 = atan2(grip.x - elbow.x, -(grip.y - elbow.y)). 18포즈 실측표: tmp_v2s1i/forearm_angles.json
    //  (팔꿈치 → 주먹 중심 HERO.grip). 그 값을 반올림 없이 그대로 칼 각도로 쓴다.
    //  · 행군·idle 7포즈도 예외가 아니다 — 116° 휴대 각(Step 1h~1i)을 버리고 그 프레임 팔뚝 축 그대로.
    //      male   : idle 185.2 · walk_1 211.4 · walk_2 204.2 · walk_3 209.1 · run_1 231.3 · run_2 225.0 · run_3 220.4
    //      female : idle 185.7 · walk_1 200.6 · walk_2 218.7 · walk_3 225.0 · run_1 231.0 · run_2 229.9 · run_3 213.7
    //    칼끝(y = grip.y + 75.6·cos(θ))은 발바닥 y=190 아래로 5~30px 내려가지만, 렌더러가 칼을 풀밭·영웅 몸보다
    //    '나중에(앞에)' 그리므로 풀밭 위에 칼이 얹혀 보인다 — 사용자 2026-12-23 07:42 "바닥보다 검이앞에있으면 되잖아".
    //  · 공격 두 프레임(팔이 실제로 움직이는 프레임):
    //      male   : windup 9°  (팔뚝 8.9°  — 거의 수직으로 선 팔)  · follow 117° (팔뚝 116.6° — 앞아래 27°)
    //      female : windup 37° (팔뚝 36.9° — 대각선 위로 든 팔)   · follow 130° (팔뚝 130.2° — 앞아래 40°)
    //    내려베기(STRIKE) 0.09s 동안만 windup 팔뚝 각도 → 92°(명중) → follow 팔뚝 각도로 '팔과 함께' 쓸고 내려오며,
    //    그 사이 궤적은 굵은 금빛 초승달(drawTrail)이 잇는다. 자세가 바뀌는 순간(swap)에도 칼은 늘 그 팔에 붙어 있다.
    A_IDLE_BY_G: { male: 185.2, female: 185.7 },   // idle 프레임 팔뚝 축 (u ≥ SETTLE 복귀 자세)
    A_WALK_BY_G: {                                  // 걷기 팔뚝 축 — 남 8프레임(walk_1~8) · 여 3프레임(walk_1~3)
      male:   { walk_1: 211.4, walk_2: 208.0, walk_3: 204.2, walk_4: 206.0, walk_5: 209.1, walk_6: 206.5, walk_7: 204.2, walk_8: 206.0 },
      female: { walk_1: 200.6, walk_2: 218.7, walk_3: 225.0, walk_4: 206.0, walk_5: 209.1, walk_6: 206.5, walk_7: 204.2, walk_8: 206.0 },
    },
    A_RUN_BY_G: {                                   // 질주 팔뚝 축 — 남 8프레임(run_1~8) · 여 8프레임(run_1~8 · v3.2 hero-motion 8F)
      male:   { run_1: 231.3, run_2: 228.0, run_3: 225.0, run_4: 222.5, run_5: 220.4, run_6: 223.0, run_7: 225.0, run_8: 228.0 },
      female: { run_1: 231.0, run_2: 229.9, run_3: 213.7, run_4: 222.5, run_5: 220.4, run_6: 223.0, run_7: 225.0, run_8: 228.0 },
    },
    A_IMPACT: 92,      // ③ 명중: 칼이 몸 앞을 가로질러 몬스터에 닿는 각도 (가속 구간 끝 — 스윕 중간값, 포즈 각 아님)
    // 공격 팔뚝 각도 — 성별마다 스프라이트 팔 높이가 달라 따로 잰다.
    //   windup: 치켜든 오른팔뚝 축 / follow: 내민 오른팔뚝 축 / swap: 이 각도를 넘을 때 windup → follow 프레임
    ARM: {
      male:   { windup: 9,  follow: 117, swap: 57 },
      female: { windup: 37, follow: 130, swap: 78 },
    },

    // ── 2타 좌베기(횡베기) 콤보 — 8프레임(ls1~ls7 + idle) · 오른손(앞손) 고정 · 각도 보간 없음 ──
    //  1타 내려베기(위 CYCLE)가 끝나는 순간 앞몹이 살아 있으면 같은 리듬(CYCLE2)으로 2타 좌베기가 이어진다.
    //  비트: ls1 ready → ls2 windup(뒤로 당김) → ls3 swing_start → ls4 swing_mid(수평 돌파)
    //        → ls5 swing_hit(92° 명중) → ls6 follow_through → ls7 recover → idle
    CYCLE2: 0.58,      // 2타 좌베기 한 주기 (1타 CYCLE 과 같은 리듬)
    LS_SWING_U: 0.32,  // 휘두르기 시작 u (ls2 windup → ls3 swing_start 경계) — swing 사운드
    LS_HIT_U: 0.50,    // 2타 명중 u — ls5_swing_hit(수평 92°) 프레임이 뜨는 순간
    LS: {
      // u 구간 종료값 · 프레임 이름 (ls1..ls7 = 좌베기 전용 스프라이트, idle = 기존 대기)
      beats: [
        { u: 0.14, frame: 'ls1', name: 'ready' },
        { u: 0.32, frame: 'ls2', name: 'windup' },
        { u: 0.42, frame: 'ls3', name: 'swing_start' },
        { u: 0.50, frame: 'ls4', name: 'swing_mid' },
        { u: 0.60, frame: 'ls5', name: 'swing_hit' },
        { u: 0.73, frame: 'ls6', name: 'follow_through' },
        { u: 0.87, frame: 'ls7', name: 'recover' },
        { u: 1.00, frame: 'idle', name: 'idle' },
      ],
      // 프레임별 황금 성검 각도 (0=위, 시계방향+) — 팔뚝 방향에 맞춘 8비트
      angle: {
        male:   [165, 285, 350, 35, 92, 130, 165, 185.2],
        female: [165, 285, 350, 35, 92, 130, 165, 185.7],
      },
    },

    // ── Step 1e: 달리기/걷기 걸음새 ──
    //  남캐: 8프레임 walk_1~8 · run_1~8 (2026-12-23 통합) — 한 주기 0.64s(걷기) / 0.44s(질주)
    //  여캐: 기존 3포즈 1→2→3→2 4박자 (walk_1~3 · run_1~3)
    RUN_V: 45,         // 스크롤 속도가 이 값 초과 = 질주(run_*), 이하 = 걷기(walk_*) — 순항 132 · 감속 0.12s
    RUN_SEQ: ['run_1', 'run_2', 'run_3', 'run_2'],      // (여) 질주 4박자
    WALK_SEQ: ['walk_1', 'walk_2', 'walk_3', 'walk_2'], // (여) 걷기 4박자
    RUN_SEQ_M: ['run_1', 'run_2', 'run_3', 'run_4', 'run_5', 'run_6', 'run_7', 'run_8'],   // (남) 질주 8프레임
    WALK_SEQ_M: ['walk_1', 'walk_2', 'walk_3', 'walk_4', 'walk_5', 'walk_6', 'walk_7', 'walk_8'], // (남) 걷기 8프레임
    RUN_BEAT: 9.09,    // (여) 질주 박자(박/초) → 4박 = 0.44s 한 주기 (스크롤 132px/s · 보폭 ≈ 58px)
    WALK_BEAT: 6.25,   // (여) 걷기 박자(박/초) → 4박 = 0.64s — 남캐 8프레임과 같은 한 주기(0.64s)의 여유로운 행군
    RUN_BEAT_M: 8 / 0.44,   // (남) 8프레임 = 0.44s 한 주기 (≈18.18 박/초) — 질주는 걷기보다 또렷하게 빠르다
    WALK_BEAT_M: 8 / 0.64,  // (남) 8프레임 = 0.64s 한 주기 (≈12.5 박/초) — 22.22(0.36s) → 12.5(0.64s): 쫄쫄쫄 해결, 질주(18.18)보다 느린 자연스러운 걸음
    // 행군 각도는 위 A_RUN_BY_G / A_WALK_BY_G — 프레임마다 그 포즈의 팔뚝 축을 그대로 쓴다(Step 1i-b).
    //  스프링 지연(ANG_TAU)은 없다 — 주먹이 뛰는 만큼 칼날도 같은 프레임 팔뚝을 따라 0° 오차로 돈다.

    // ── Step 2b (프리뷰): 한 스테이지 = 한 종 100마리 · 10의 배수 스테이지는 보스 1마리 ──
    //  일반 스테이지(stage % 10 !== 0): 같은 몬스터 종을 100마리 처치 → 다음 스테이지(다음 종)
    //   1 슬라임 → 2 버섯 요정 → 3 박쥐 → 4 고블린 → 5 늑대 → 6 독거미 → 7 멧돼지 → 8 해골 병사
    //   → 9 얼음 정령 → (10 보스) → 11 불꽃 정령 → 12 버섯 대왕 → 13 돌 골렘 → 14 슬라임 … (12종 순환)
    //  배치 리듬: 22마리가 가로 일렬 → 전멸 → BATCH_PAUSE 호흡 → 다음 22마리 일렬 …
    //   = 22 + 22 + 22 + 22 + 12 = 100 (마지막 5번째 배치는 남은 12마리)
    //  스테이지 클리어: 100번째 처치 → 중앙 리본 '스테이지 클리어' (CLEAR_T 1.5s, 보상 로직 없음) → 다음 스테이지
    //  보스 스테이지(stage % 10 === 0): 보스 1마리만 (need = 1) — 그대로
    //  10 슬라임 킹 → 20 늑대 왕 → 30 해골 기사 → 40 드래곤 → 50 슬라임 킹 … (4종 순환)
    // ── 🚀🌌 STAGE 1~200 쾌속 성장 곡선 (PREVIEW 2026-12-28) — 스테이지별 필요 킬 수 ──
    //  · 구: 전 층 100마리 고정 → 신: 층 구간별 가변
    //      1~50층 20마리 · 51~100층 35마리 · 101~150층 50마리 · 151~200층 70마리 · 201층~ 100마리(본격 파밍)
    //  · 보스 스테이지(10의 배수)는 기존 그대로 1마리 (stageNeed = 1)
    //  · 한 스테이지 총 골드·EXP·드랍 기대량은 그대로: 처치당 보상 × paceRewardMul( = 100 / N )
    //    (1~50층 처치 골드 ×5 · 51~100층 ×2.857 · 101~150층 ×2 · 151~200층 ×1.428 · 201+ ×1 · 보스층 ×1)
    PACE_BANDS: [[1, 50, 20], [51, 100, 35], [101, 150, 50], [151, 200, 70], [201, 0, 100]],
    STAGE_NEED: 100,   // (구) 전 층 고정 100 — 201+ 구간의 필요 킬 수 = 100 그대로 (하위 호환 폴백)
    LINE_MAX: 22,      // 한 배치 = 가로 일렬 최대 22마리 (동시에 줄 서는 수)
    BATCH_PAUSE: 1.4,  // 한 배치 전멸 → 다음 배치 등장까지 호흡 (초) — 영웅이 풀밭을 달리며 달린다
    CLEAR_T: 1.8,      // 스테이지 클리어 연출(상자 흔들림 0.35s → 팡! 오픈 → 보상 배지) 유지 (초) — 탭하면 skipClear 로 즉시 진행
    BOSS_EVERY: 10,    // 10의 배수 스테이지마다 보스 스테이지 (처치 수 1)

    // ── 별빛 다이아(💎 유료 재화) F2P 드립 — 스테이지 클리어 보상 (상업 밸런스 2026-12-23) ──
    //  · 일반 스테이지 clear(+10) · 보스 스테이지(10의 배수) clear(+50)
    //  · 소환은 다이아만 소모 (1회 100 / 5연차 450) · 골드는 강화 전용
    GEM_CLEAR: 1000,
    GEM_BOSS: 5000,

    // ── 3부위 장비 (PREVIEW 2026-12-24) — ✨ 별빛 가루 통일 (PREVIEW 2026-12-25) ──
    //  · +N 장착 효과 = 기본 + N × step (step 은 등급별 기본의 5%) · 보유 효과 = 장착 효과의 정확히 15% 누적 (OWNED_RATE 0.15)
    //  · 강화 비용 = cost0[등급] × grow^N (✨ 별빛 가루 — 골드 아님) · **등급별 상한 50단위** (2026-12-28 — 일반 +50 · 희귀 +100 · 영웅 +150 · 전설 +200 · 신화 +250 · 성좌 +300)
    //    · +1~+50 은 기존 그대로 cost0 × 1.16^N (기존 +50 장비 손실 0)
    //    · +51~+100 은 완만하게 이어붙임 — cost0 × 1.16^50 × 1.08^(N−50) (tailFrom 50 · tailGrow 1.08)
    //    · +101~+300 은 구간마다 배율을 감쇠 (1.020 / 1.018 / 1.016 / 1.012 · bands) — 1.08^250 ≈ 2.3e8 폭주 방지
    //    일반 30 · 희귀 45 · 영웅 70 · 전설 105 · 신화 150 · 성좌 220 → 수급 주력 = 4번째 던전 '별빛 가루 성소'
    //  · 실제 계산·상한의 단일 진실 원천은 data/equip3.js (E3.enhanceCost · E3.maxEnhOf) — 이 객체는 표기·검증용 사본
    EQUIP_ENHANCE_COST: { currency: 'dust', grow: 1.16, cost0: [30, 45, 70, 105, 150, 220], maxEnh: 300, maxEnhByGrade: [50, 100, 150, 200, 250, 300],
      tailFrom: 50, tailGrow: 1.08, bands: [{ from: 0, mul: 1.16 }, { from: 50, mul: 1.08 }, { from: 100, mul: 1.020 }, { from: 150, mul: 1.018 }, { from: 200, mul: 1.016 }, { from: 250, mul: 1.012 }] },
    // 🌌 성운의 일격 = 치명타 위 추가 배수 (2026-12-26 C1 수정) — 항상 치명타보다 최소 +15%
    //   nebulaMult = critMult × NEBULA_MIN_MUL + 0.10×lvNebulaDmg×criMul (× 성좌의 집념) — 아래 stats() 참조
    NEBULA_MIN_MUL: 1.15,
    // 영웅 기본 HP — Lv.1 100 · 레벨당 +25 (방어구 HP% × 반지 증폭% 가 곱해져 maxHp)
    HP_BASE: 100, HP_PER_LV: 25,

    // ── Step 2: 16종 몬스터 (일반 12종 · 보스 4종, data/monsters.js) ──
    GAP_HALF: 16,      // 기본 공격 거리(CFG.GAP)를 쓰는 몬스터 반폭 기준(px) — 이보다 넓은 보스는 반폭만큼 더 멀리서 맞는다
    BOSS_HP_MUL: 2.8,  // (참고용 구값) 보스 체력은 아래 bossHpMul(stage)=8+200/stage 로 계산한다
    BOSS_GOLD_MUL: 8,  // 보스 처치 골드 = 일반 처치 × 8 (10·20·30·40 보스 보상)
    BOSS_EXP_SHARE: 0.4,   // 🆕 v3.7 — 보스 처치 EXP = 일반 스테이지 총량의 40% (보고서 9: 8% → 30~50%)
    BOSS_WALK: 0.58,   // 보스 걸음 배율 (70px/s → 40.6px/s): 묵직하게 걸어온다
    BOSS_ATK_TEMPO: 0.85,   // ⚡ v3.2.6 — 보스 공격 템포 배율: 공격 간격(atkGap) + 공격 모션(durs.attack) ×0.85 = 15% 단축 (신규 세이브 보스 러시 생존 결과가 기존과 같은 0.85 로 확정 — 0.80 은 초반 1킬 감소)
    // ── ⏱ 스테이지 보스 30.0초 제한 (PREVIEW 2026-12-27) — WARNING 등장·걸어오기(approach) 중에는 정지, 교전 시작부터 감소
    //   · 0.0초 도달 → '보스 시간 초과!' → 그전 일반 파밍 스테이지(S.stage−1)로 복귀 + [보스 도전] 재도전 버튼 (승급·던전·성소 타이머와 무관)
    BOSS_TIME_LIMIT: 30.0,
    // ── 🎬🔥 ZIP(30) 보스 7종 등장 연출 (PREVIEW 2026-12-28) — WARNING! + entrance_1..8 약 3.0초 + 탭 스킵 ──
    //   · 프레임 타이밍은 data/monsters.js def.entrance.durs(ms) [240,240,260,260,280,320,320,1080] = 3.0s
    //   · 컷신 카메라: 창(WARNING 아래 ~ #shop 위)에 전신이 들어오도록 zoom 1.45 를 H/W 창에 맞게 자동 클램프(renderer)
    //   · idx 4 = 기 모음(충전) · idx 5 = 폭발/브레스/내려찍기(강한 흔들림) · idx 7 = 위협 포즈(포효)
    //   · 초반 guard(0.35s) 뒤 화면 탭 → 즉시 종료(스킵) 후 전투 시작 · 1× === 2× (고정 틱 누적만)
    BOSS_INTRO: { zoom: 1.45, zoomIn: 0.30, zoomOut: 0.45, guard: 0.35, dur: 3.0,
      durs: [0.24, 0.24, 0.26, 0.26, 0.28, 0.32, 0.32, 1.08], charge: 4, burst: 5, roar: 7,
      shakeCharge: 2.2, shakeBurst: 5.6, shakeRoar: 2.8, flashBurst: 0.16, flashRoar: 0.12 },
    // ── 🎰 사냥 몬스터 장비 드랍 (PREVIEW 2026-12-27) — 일반 처치 3.0% · 스테이지 보스 처치 30% (3부위 중 1개)
    //   · 등급 분포 일반 78% · 희귀 18% · 영웅 4% (전설 이상 절대 없음) · 단계 T1~T2 위주 (T1 60 · T2 32 · T3 8 · T4 0%)
    //   · 드랍 장비는 실제 인벤토리(v2.weapons / v2.equip3) 보유 수량에 +1 지급 → 저장 후 새로고침 유지
    FIELD_DROP: { normal: 0.015, boss: 0.30, grades: [0.82, 0.18, 0.00], gradesBoss: [0.62, 0.30, 0.08], tiers: [60, 32, 8, 0], cats: ['weapon', 'armor', 'ring'] },   // v3.1 P1 - normal drop halved, normal/rare only; epic moved to boss drop
    // ── 💀 영웅 사망 (PREVIEW 2026-12-27) — ZIP(23) 6프레임 쓰러짐 [220,220,300,300,260ms] + 짧은 정지(0.45s) = 1.75s
    //   · 부활 카운트다운 × → 연출 직후 즉시 Math.max(1, S.stage − 1) 일반 사냥으로 풀피 복귀 (보스층이면 [보스 도전] 노출)
    //   · ⚔️🛡️ 2026-12-28 생존 난이도(정석 밸런스): 일일 던전 3종(황금 금고·별빛 광산·보스 러시) + 승급 시험도 HP 0 사망 허용
    //       · 던전 = 즉시 종료(실패·쓰러짐) · 그때까지 쌓은 보상은 기존 timeout 정산 그대로 지급 · 열쇠 추가 차감 0
    //       · 승급 시험 = 시험 실패 → 기존 스테이지 풀피 복귀 · 티어·재화 변동 0
    //       · 별빛 가루 성소(dust)만 기존대로 불사 (HP 하한 1 · 60초 완주)
    HERO_DEATH: { frameDur: [0.22, 0.22, 0.30, 0.30, 0.26], hold: 0.45, dur: 1.75, feetY: 189 },
    // ── ⚔️🛡️ 생존 난이도(정석 밸런스) (PREVIEW 2026-12-28) — 적 한 방 피해 · 자연 회복 튜닝 ──
    //   · 보스 = 최대HP × bossFrac(25%) · 일반몹 = 최대HP × mobFrac(6.5%) → 방어구 배수 mult^armorExp 로 완화
    //   · mult = HP·증폭 배수(stats.hpMult = (1+방어구 HP%)×(1+반지 증폭%)) — '방어구 배수' 그대로 (승급 배수 ×10 등은 분모에서 제외)
    //       · 승급 배수를 포함하면 실저장(유성 ×10) 무장비도 mult 28× → 보스 8.6% 밖에 안 돼서 누적 피해가 무의미해진다
    //       · 승급은 공격력·최대 HP 양쪽을 같이 올리는 성장 보상이므로 피해% 완화에는 넣지 않는다 (장비 투자만 피해%가 줄어든다)
    //   · armorExp 0.45 (v2.8 · 구 0.32) = 방어구 체감 강화 — 무장비 1.07× → 최대HP 8.39× → 풀세팅 149×
    //       · v2.7 감사: armorExp 0.32 에서 표준 빌드 보스 4.3~7.9방 사망(실효 제한 12~20초) → 0.45 로 1방 비중을 낮춤
    //       · 표준 빌드 보스 1방/최대HP: 30층 22.7%(4.4방) · 50층 21.1%(4.7방) · 100층 16.6%(6.0방) · 200층 10.8%(9.3방) · 260층 9.6%(10.4방)
    //   · 자연 회복 regenPerSec = 0.8% / 초 (구 2.2% — HP 관리가 의미를 갖는다)
    //   · 전부 고정 상수 · Math.random 미사용 → 1× === 2× 결정성 유지
    SURVIVAL: { bossFrac: 0.25, mobFrac: 0.065, armorExp: 0.45, regenPerSec: 0.008, immortalKinds: ['dust'],
      // 🍼🌱 2026-12-28 사용자 확정 추가 튜닝 — 메인 스테이지 1~15층 초반 완화 (신규 Lv.1 계정이 30초대에 죽는 급상승 방지)
      //   · 적 대미지 계수: 1층 0.45 → 16층 1.0 으로 선형 램프업 (16층 이상 1.0 · 던전·승급은 항상 1.0)
      //   · 🛡️ v2.8: 1~15층 보스는 보스피해 배율 추가 완화 — 1층 0.55 → 16층 1.0 선형 (10층 0.82 → 1방 15.5% · 6.4방)
      //   · 자연 회복: 1~15층 1.6%/초 유지 → 16층부터 0.8%/초
      early: { toStage: 15, rampToStage: 16, dmgMin: 0.45, bossMulMin: 0.55, regenPerSec: 0.016 } },
    // ── 🤕💨 ZIP(26) 영웅 강한 피격 모션 4F + 뒤로 넉백 (PREVIEW 2026-12-28, 사용자 피드백 반영) ──
    //   · 2단계 피격 반응: 가벼운 피격(일반몹 평타 · 한 방 < 12% · 보호막 완전 흡수) = 모션✗·넉백 0~3px(기존 흰 번쩍·HP바 깜빡임·효과음만)
    //   · 강한 피격(보스·중간보스 강타 OR 한 방 ≥ 최대HP 12% · 보호막 완전 흡수 제외) = hurt_1(200ms) → hurt_2(350ms) + 뒤로 넉백(보스 −22px · 일반 −18px) · 반복 넉백 방지 쿨 1.1s
    //   · HP 0 사망(ZIP(23) 6F)이 항상 최우선 · 피해·피격 로직은 고정 상수·게임 틱 → 1× === 2× 결정성 유지
    HERO_HURT: { frames: ['hurt_1', 'hurt_2'], frameDur: [0.20, 0.35], dur: 0.55, cd: 1.1,
                 strongPct: 0.12, knockBoss: 22, knockHeavy: 18, knockLightBoss: 2.4, knockLight: 1.2, feetY: 189 },
    // ── 🪄 ZIP(32) 스킬 시전 4F (cast_1..4 · 250/250/300/600ms · 빈손 · 210×195 · 발 y=189 · 2026-12-30) ──
    //   · 버프(전장의 기세·별빛 가속) · 광역(성운 폭발 · 별빛 심판 · 유성우 · 달의 약화) · 마법(시간 왜곡) 시전 시 재생
    //   · 스킬 지속시간이 1.40s 보다 짧으면 4프레임 비율을 유지한 채 압축(ts = dur/1.40) · 기본 평타/스킬 종료/사망 시 즉시 해제
    HERO_CAST: { frames: ['cast_1', 'cast_2', 'cast_3', 'cast_4'], frameDur: [0.25, 0.25, 0.30, 0.60], dur: 1.40, feetY: 189,
                 families: ['explosion', 'meteor_shower', 'time', 'moon_weaken', 'sun_shield'],   // v3.0: 별빛 심판은 빈손 시전 대신 attack3 '대검을 위로 치켜든' 자세를 쓴다 (손그림 스토리보드)
                 buffFams: ['batk', 'bspd'] },

    // ── v6 슬레이어 키우기식 베기 3연타 (2026-12-23 15:56 · tmp_v2_new_basic) ──
    //  ① ＼ 대각 내려베기 attack1 → ② ／ 대각 올려베기 attack3 → ③ — 발도 가로 일섬 + 앞찌르기 thrust
    //  · 몸은 고정(행군 눈 위치 ≤0.55px)된 채, 몬스터 몸통을 가로지르는 날카로운 흰·연금빛 '베기 선'이
    //    ＼ → ／ → — 순서로 스쳐 지나간다(슬레이어 키우기식). 검기 아크는 renderer 의 절차적 초승달 밴드 SLASH.
    //  · 1콤보 62.5틱 = 1.250초(2콤보 125틱 = 2.50초) — 비트마다 hold(뜸)로 포즈를 고정해 보여 주고
    //    비트 꼬리 구간에서만 다음 각도로 짧게 스윙한다(손목 비틀림 0 · 그립은 항상 그 프레임 HERO.grip 0.0px).
    //  · 히트스톱은 전역 시간 정지가 아니라 '명중 프레임을 더 오래 유지하는 시간'이라 dt 배율(2× = dt*2)에서도
    //    비트 루프가 건너뜀 없이 정확히 소화한다.
    //  · 3타는 새 커스텀 2포즈(남캐 thrust_coil → thrust_lunge) + 가로 발도 일섬(초승달 밴드 + 관통 니들).
    //    여캐는 새 아트 없이 같은 키 포즈로 3연타(3타는 attack1 내려찍기 피니시 — 65ms 히트스톱·3px 펀치 유지).
    V3: {
      TICK: 0.02,                                  // 50fps 한 틱 (초)
      // [타][비트] = { seq, f, tx(기본 틱), hold(뜸 틱 — 기본 틱 안, 이 동안 그 포즈 각도 고정), hit(명중 비트) }
      BEATS: {
        // ★ 2026-12-24 묵직한 대검 리워크 — '지휘봉처럼 나풀거림' 제거
        //   비트 = [코일: 뒤로 당겨 팽팽하게 버팀 ~0.08s] → [채찍 스냅: 꼬리 1틱(20ms)에 가속해 1~2프레임 만에 명중] → [명중 프레임 + 히트스톱]
        //          → [끝점 정지: 무게가 실린 검을 0.13s 버팀] → [스프링 복귀 0.08s].
        //   role = coil(예비 코일) · pre(스냅 중간 1프레임) · hit(명중) · follow(끝점 정지) · recover(복귀) · ease = 꼬리 보간 지수(2.2 = 가속 채찍)
        male: [
          [ // ① ＼ 대각 내려찍기 — v3.2 hero-motion attack 8F(atk) HIP: 코일 atk_2(22°) → 명중 atk_5(104°) → 끝점 atk_6(132°) → 복귀 atk_8(165°)
            { seq: 'atk', f: 2, tx: 5, hold: 4, role: 'coil', ease: 2.2 },
            { seq: 'atk', f: 5, tx: 1, hit: true, role: 'hit' },
            { seq: 'atk', f: 6, tx: 6.5, hold: 6.5, role: 'follow' },
            { seq: 'atk', f: 8, tx: 4, hold: 3, role: 'recover', ease: 2.0 },
          ],
          [ // ② J자 아래베기 attack3 — 0.382s · 한 번의 연속 상승 스윕: 코일 150° 0.08s → 98° 채찍 1프레임 → 명중 52°★·52ms → 그 자리(사용자 스케치 자세) 0.13s → 90°(3타 수평 코일)로 0.08s
            //   (2026-12-24) 중간 정지 뒤 8° 로 한 번 더 올라가던 끝점 비트 삭제 · 코일 5→4틱 · 복귀는 52° 유지 후 꼬리에서 90° 로만 내려온다
            { seq: 'attack3', f: 1, tx: 4, hold: 3, role: 'coil', ease: 2.2 },
            { seq: 'attack3', f: 2, tx: 1, hold: 0, role: 'pre', ease: 1.6 },
            { seq: 'attack3', f: 4, tx: 1, hit: true, role: 'hit' },
            { seq: 'attack3', f: 4, tx: 6.5, hold: 6.5, role: 'follow' },
            { seq: 'attack3', f: 4, tx: 4, hold: 2, role: 'recover', ease: 2.0 },
          ],
          [ // ③ 발도 가로 일섬 + 앞찌르기 thrust — 0.408s · 코일 0.08s → 명중 90°·78ms → 찌른 자세 0.13s → 복귀
            { seq: 'thrust', f: 'coil', tx: 5, hold: 4, role: 'coil', ease: 2.2 },
            { seq: 'thrust', f: 'lunge', tx: 1, hit: true, role: 'hit' },
            { seq: 'thrust', f: 'lunge', tx: 6.5, hold: 6.5, role: 'follow' },
            { seq: 'attack1', f: 8, tx: 4, hold: 3, role: 'recover', ease: 2.0 },
          ],
        ],
        female: [
          [ // ① ＼ 내려찍기 — v3.2 hero-motion attack 8F(atk) · 여캐도 같은 atk 포즈
            { seq: 'atk', f: 2, tx: 5, hold: 4, role: 'coil', ease: 2.2 },
            { seq: 'atk', f: 5, tx: 1, hit: true, role: 'hit' },
            { seq: 'atk', f: 6, tx: 6.5, hold: 6.5, role: 'follow' },
            { seq: 'atk', f: 8, tx: 4, hold: 3, role: 'recover', ease: 2.0 },
          ],
          [ // ② J자 아래베기 attack3 — 여캐 attack3_2 없음 → 1(150°) 코일 → 3(90°) 채찍 → 4★(52°) 명중 → 4(52°) 끝점 유지 → 4 복귀(90° 로)
            { seq: 'attack3', f: 1, tx: 4, hold: 3, role: 'coil', ease: 2.2 },
            { seq: 'attack3', f: 3, tx: 1, hold: 0, role: 'pre', ease: 1.6 },
            { seq: 'attack3', f: 4, tx: 1, hit: true, role: 'hit' },
            { seq: 'attack3', f: 4, tx: 6.5, hold: 6.5, role: 'follow' },
            { seq: 'attack3', f: 4, tx: 4, hold: 2, role: 'recover', ease: 2.0 },
          ],
          [ // ③ 여캐 피니시 — 내려찍기(attack1 키 포즈) 78ms 히트스톱 + 3px 펀치 + 가로 발도 일섬
            { seq: 'attack1', f: 2, tx: 5, hold: 4, role: 'coil', ease: 2.2 },
            { seq: 'attack1', f: 3, tx: 1, hit: true, role: 'hit' },
            { seq: 'attack1', f: 7, tx: 6.5, hold: 6.5, role: 'follow' },
            { seq: 'attack1', f: 8, tx: 4, hold: 3, role: 'recover', ease: 2.0 },
          ],
        ],
      },
      HITSTOP_K: { 1: 2.6, 2: 2.6, 3: 4.25 },                   // 타(1/2/3타)별 히트스톱 틱(20ms) — 52 / 52 / 85 ms (JUICE MAX: 3타 78→85ms)
      // 🛠️ v3.2.7 (#1) — 평타 판정 사거리 = 실제로 그려지는 검끝의 도달 거리 (hero.x → 검끝 x · 히트 프레임 + HIT 런지 + 지면 클램프 반영)
      //   · 렌더러 실측(기준 무기 legend_1 · 검 길이 SWORD_REF_LEN)에서 0.5px 안전 여유를 뺀 값
      //   · 다른 무기는 검 길이 차이만큼 (L − L_ref) × sin(각도) 로 늘고 준다 (장비 검 geo rot = 0)
      //   · ATTACK_ANGLE = 각 타격의 명중 프레임 팔뚝 각도(0=위·시계방향+) — CFG.V3.ANGLE 의 히트 비트 값과 같다
      SWORD_REF_LEN: 41.4042,    // 기준 무기 legend_1 검 길이 (gripY 144.77 × scale 0.286) — 렌더러 실측 때 장착 무기
      ATTACK_REACH: {            // [성별][타] hero.x → 검끝 x (실측 64.10 / 59.70 / 70.99 · 여 59.12 / 52.18 / 53.08 에서 −0.5px 안전 여유)
        male:   { 1: 63.6, 2: 59.2, 3: 70.5 },
        female: { 1: 58.6, 2: 51.7, 3: 52.6 }
      },
      ATTACK_ANGLE: { male: { 1: 104, 2: 52, 3: 90 }, female: { 1: 104, 2: 52, 3: 118 } },   // 명중 프레임 팔뚝 각도 (여 3타는 지면 클램프로 106.3° 로 그려짐)
      // ── 묵직한 대검 — 몸의 무게 이동(코일 → 앞으로 런지 → 스프링 복귀) & 기울기·스쿼시 ──
      //  · 렌더러가 발바닥 피벗으로 몸통·검·손 패치에 같은 아핀 변환을 건다(그립 0.000px 유지 · 그림자만 땅에 고정).
      //  · x = 앞으로(+)/뒤로(−) 런지 px · lean = 발바닥 피벗 기울기(도, +앞) · sx/sy = 스쿼시/스트레치 배율
      HEAVY: {
        NEUTRAL: { x: 0, lean: 0, sx: 1, sy: 1 },
        COIL:    { x: -2.8, lean: -2.0, sx: 1.022, sy: 0.970 },   // 뒤로 당겨 웅크린 코일 — 뒤 -2.8px · 뒤기울기 -2° · 살짝 납작
        LAUNCH:  { x: 1.2, lean: 1.0, sx: 0.996, sy: 1.000 },     // 채찍 스냅 직전 몸이 앞으로 출발
        HIT: {
          1: { x: 5.2, lean: 3.0, sx: 0.982, sy: 1.024 },          // 내려찍기 — +5.2px 런지 · 앞기울기 3° · 늘어남
          2: { x: 4.8, lean: 2.6, sx: 0.986, sy: 1.018 },          // 올려베기 — +4.8px
          3: { x: 6.2, lean: 3.6, sx: 0.978, sy: 1.028 },          // 발도 앞찌르기 피니시 — +6.2px
        },
        FOLLOW: {
          1: { x: 4.4, lean: 2.6, sx: 0.990, sy: 1.012 },
          2: { x: 4.0, lean: 2.2, sx: 0.993, sy: 1.008 },
          3: { x: 5.2, lean: 3.0, sx: 0.986, sy: 1.016 },
        },
        COIL_IN: 0.05,          // 0.05s 동안 빠르게 뒤로 당겨 코일 자세로 (나머지 0.03s 는 팽팽하게 버팀)
        SHAKE3: 1.4,            // 3타 랜덤 버즈 (px) — JUICE MAX: 방향성 리코일 4.2px 가 주역, 랜덤은 보조
      },
      // ── 행군(걷기·질주) 중 검을 쥔 자세 — 프레임마다 팔뚝 각도가 7~11°씩 흔들리면 '지휘봉처럼 나풀거린다'.
      //    무거운 대검은 손에 묵직하게 내려 꽂혀 거의 흔들리지 않는다: 고정 휴대 각 + 그 프레임 팔뚝 축 15%만 반영.
      CARRY: { male: { walk: 207.5, run: 225.5 }, female: { walk: 210.5, run: 224.5 } },
      CARRY_BLEND: 0.85,
      // ── 2026-12-24 걷기 검 자세 (사용자 스케치 5842) — 걷기(walk)만 ↗ 대각 앞위로 든다 ──
      //  · 걷기: 0=위, 시계방향 +36° (검끝이 영웅 앞 위쪽 ↗). 스케치 5842 날 중심선 실측 ≈31~33°(손그림) · 계획 밴드 32~42° 안의 36°.
      //  · 질주(run): 위 CARRY 그대로 — 뛸 때는 바꾸지 않는다(사용자 2026-12-24 14:26 "뛸때는 그대로두면될거같아").
      //  · 걷기 각도 = WALK_CARRY + 보폭당 ±WALK_BOB(0.9°) 잔물결만 — 나풀거림 없이 묵직하게.
      //  · 걸음새가 바뀌는 순간에만 잇는다: 걷기로 들어올 때(감속→교전)는 0.10s ease-out(2차) 으로 검을 재빨리
      //    앞위로 들어올려(교전 3프레임 뒤 attack1 코일 22° 와 자연스럽게 만남), 질주로 나갈 때(가속)는
      //    0.12s smoothstep 으로 묵직하게 어깨 뒤로 넘긴다.
      //  · 걷기→공격 진입은 beginAttack 의 enterAng(=걷기 각도 36°) → attack1 코일 22° → 명중 118° 로 자연스럽게 잇는다.
      WALK_CARRY: { male: 36, female: 36 },
      WALK_BOB: 0.9,
      BLEND_TO_WALK: 0.10,
      BLEND_TO_RUN: 0.12,
      ENTER_RAISE: 0.02,                                         // 콤보 진입(행군→1타) 때 행군 각도→코일 각도로 1프레임에 끌어올림 (긴 코일 정지를 먹지 않게 0.04→0.02)
      ANG_EASE: true,                                            // 비트 안 칼 각도 최단각 선형 보간 (뜸 뒤 꼬리 구간에서만)
      ANGLE: {                                     // 0=위, 시계방향+ (양 성별 동일) — 스킬 포즈도 이 표를 그대로 쓴다
        male: {
          attack3: { 1: 150, 2: 98, 3: 90, 4: 52, 5: 28, 6: 8, 7: 20, 8: 70 },
          attack1: { 1: 0, 2: 22, 3: 118, 4: 132, 5: 120, 6: 132, 7: 118, 8: 16 },
          attack2: { 1: 320, 2: 292, 3: 10, 4: 86, 5: 86, 6: 96, 7: 140, 8: 155 },
          atk: { 1: 185, 2: 22, 3: 4, 4: 34, 5: 104, 6: 132, 7: 150, 8: 165 },   // 🎞️ v3.2 hero-motion attack 8F — 코일→명중→끝점→복귀
          thrust:  { coil: 90, lunge: 90 },        // 코일·돌진 모두 검날 수평(90°) — 팔이 뒤로 당겨졌다 ⇢ 수평으로 찔러 뻗는다
        },
        female: {
          attack3: { 1: 150, 2: 98, 3: 90, 4: 52, 5: 28, 6: 8, 7: 20, 8: 70 },
          attack1: { 1: 0, 2: 22, 3: 118, 4: 132, 5: 120, 6: 132, 7: 118, 8: 16 },
          attack2: { 1: 320, 2: 292, 3: 10, 4: 86, 5: 86, 6: 96, 7: 140, 8: 155 },
          atk: { 1: 185, 2: 22, 3: 4, 4: 34, 5: 104, 6: 132, 7: 150, 8: 165 },
          thrust:  { coil: 90, lunge: 90 },
        },
      },
      FX_FOR: { attack1: null, attack2: null, attack3: null, thrust: null },   // 0.65× 스프라이트 아크 폐지 → 전부 renderer 절차적 SLASH
      // ── v6 슬레이어식 베기 아크 (renderer.drawV3World · lighter 합성) ──
      //  p0/p1: 시작/끝 팁 (명중 몬스터 x 기준 dx, groundY 기준 dy) · bow: 현(chord)에서 수직 부풂 px (+면 (dy,-dx) 방향)
      //  w: 최대 밴드 두께(CSS px) · ticks/lenF/wF/alpha: 20ms 틱별 수명·길이·두께·알파 (앞 끝에서 뒤 끝으로 자라남)
      //  resid: 잔여 절단선 — 밴드가 사라진 뒤에도 남는 얇은 화이트핫 컷 라인 (ticks/lenF/fade/w)
      SLASH: {
        // ── v8 사용자 스토리보드 3연타 (2026-12-24 09:06 · 5827·5828 그림 그대로) ──
        //  공통 스타일: source-over · 바깥 순백 #FFFFFF 레이저 엣지 + #DDF2FF 안쪽 반투명 페이드 + rgba(120,175,235,0.45) 차가운 테두리
        //  shapes: 타원 호(cx·cy·rx·ry·a0→a1) 또는 pts(캣멀롬 스플라인 · [x,y]…) · w=최대 두께 · skew/pow=양 끝 뾰족 테이퍼
        //  ① 위베기 — 머리 위 왼쪽에서 시작해 오른쪽으로 호를 그리고 아래로 뾰족하게 내려꽂는 초승달 (⌒↘)
        1: { style: 'overhead', ticks: 7, sparks: 4,
          shapes: [
            { cx: 4, cy: -46, rx: 45, ry: 46, rot: 0, a0: -170, a1: 74, w: 31, skew: 1.26, pow: 0.90, N: 40,
              alpha: [1.0, 0.97, 0.88, 0.72, 0.52, 0.32, 0.13],
              lenF:  [0.64, 0.88, 1.0, 1.0, 1.0, 0.98, 0.94],
              wF:    [0.84, 1.0, 0.96, 0.84, 0.68, 0.48, 0.28] },
          ],
          sparkPts: [[-34, -70], [-10, -90], [18, -86], [40, -62], [30, -24]] },
        //  ② 아래베기 — 발뒤꿈치 뒤 훅(왼끝 ↑) → 발밑을 지나 앞으로 J자로 올라가 검끝 옆 뾰족한 끝 (J)
        2: { style: 'jswoosh', ticks: 7, sparks: 4,
          shapes: [
            { pts: [[-58, -13], [-55, -4], [-44, 1], [-24, 3], [0, 3], [24, -1], [42, -13], [53, -32], [58, -54], [56, -76], [50, -95]],
              w: 25, skew: 1.12, pow: 0.80, N: 48,
              alpha: [1.0, 0.97, 0.88, 0.72, 0.52, 0.32, 0.13],
              lenF:  [0.62, 0.88, 1.0, 1.0, 1.0, 0.98, 0.95],
              wF:    [0.84, 1.0, 0.96, 0.84, 0.68, 0.48, 0.28] },
          ],
          sparkPts: [[-50, -8], [-22, 1], [10, 1], [38, -16], [55, -46], [52, -88]] },
        //  ③ 찌르기 — 굵은 수평 화살촉 관통 + 갈라진 swept-back 윈드칼라 깃 + 너덜너덜 속도 꼬리 (⟶)
        3: { style: 'arrow', ticks: 6, sparks: 5,
          arrow: { y: -30, x0: 14, tip: 108, headLen: 38, headHalf: 19, shaftHalf: 4.6,
                   lenF: [0.62, 0.88, 1.0, 1.0, 0.98, 0.94], wF: [0.82, 1.0, 0.94, 0.78, 0.60, 0.40],
                   alpha: [1.0, 0.98, 0.90, 0.74, 0.50, 0.24] },
          sparkPts: [[100, -32], [72, -51], [72, -11], [54, -42], [54, -20]] },
      },
      KNOCK: { 1: 3.0, 2: 3.5, 3: 4.5 },           // 타격 순간 몬스터 밀림(px) — 타마다 커지는 손맛
      SPRING: { k: 900, c: 26 },                   // 넉백 스프링 — 서브스텝으로 dt 배율과 무관하게 안정
      SPRING_H: 0.004,                             // 스프링 서브스텝 최대 (초)
      PUNCH: [3, 1.3, 0.45],                       // 3타 앞찌르기 피니시 카메라 펀치 CSS px — 20ms 틱마다 3 → 1.3 → 0.45 → 0
      PUNCH_TICK: 0.02,
      FLASH: 0.0307,                               // 피격 플래시 (renderer: flash/0.09*0.82 ≈ 0.28 알파)
      HURT: { 1: 0.10, 2: 0.10, 3: 0.17 },
      // 타격 방향(스파크·잔선 방향) · 고스트 블레이드 각도
      //  · attack3(올려베기): blade 52° · prev 150° (좌하 150° → 우상 52° 로 쓸어올림) · dir = 좌하→우상 (0.845, -0.535)
      //  · thrust: 관통이라 수평(+x) — 고스트는 각도 fan 대신 뒤쪽 x 오프셋(ghostDx)으로 가로 잔상
      GEO: {
        'male:attack3':   { blade: 52,  prev: 150, dir: [0.845, -0.535] },
        'male:attack1':   { blade: 118, prev: 22,  dir: [0.2067, 0.9784] },
        'male:atk':       { blade: 104, prev: 22,  dir: [0.2067, 0.9784] },   // 🎞️ v3.2 hero-motion attack 8F
        'male:attack2':   { blade: 86,  prev: 10,  dir: [0.8265, 0.5629] },
        'male:thrust':    { blade: 90,  prev: 97,  dir: [1, 0], ghostDx: [-3, -8] },
        'female:attack3': { blade: 52,  prev: 150, dir: [0.845, -0.535] },
        'female:attack1': { blade: 118, prev: 22,  dir: [0.1877, 0.9822] },
        'female:atk':     { blade: 104, prev: 22,  dir: [0.1877, 0.9822] },
        'female:attack2': { blade: 86,  prev: 10,  dir: [0.8033, 0.5956] },
        'female:thrust':  { blade: 90,  prev: 97,  dir: [1, 0], ghostDx: [-3, -8] },
      },
      GHOSTS: [[0.10, 0.56], [0.22, 0.30]],        // [보간 비율, 알파] — (prev→blade) 사이 각도 — 검날 바로 뒤에 바짝 붙은 선명한 2장 잔상
      GHOST_TICKS: 2,                              // 스냅 프레임 직후 2틱(40ms) — 짧고 크리스프한 잔상 (나풀거림 없이 한 번에 지나감)
      GHOST_FADE: [1.0, 0.50],
      NO_GHOST: { 2: true },                       // 2타 J자 아래베기 — 명중 순간 잔상 검 2장을 뺀다(실제 검 1자루 + J 초승달 1장만 · '두 번'처럼 보이던 겹 칼 제거)
      // ── JUICE MAX (2026-12-24) — 전역 타격감 레이어 ──
      //  · 마이크로 카메라 줌 펀치 (camZoom 1.00 → 1.0xx → 1.00 · 지수 감쇠)
      //  · 방향성 리코일 (공격 방향으로 튀었다가 코사인 감쇠 · 1타 ↓ 2타 ↘ 3타 → · 심판 ↓ · 유성 →)
      //  · 크리스프 2프레임 히트 플래시 실루엣 · 탄성 몬스터 리코일(스쿼시-스트레치)
      //  · 확장 픽셀 충격파 고리 · 방사형 스타버스트 · 지면 먼지/돌 파편 (전부 renderer source-over 크리스프 픽셀)
      JUICE: {
        ZOOM_TAU: 0.085,                                      // 줌 펀치 지수 감쇠 시간상수(초)
        ZOOM_A: { 1: 0.010, 2: 0.014, 3: 0.032 },             // 평타 1/2/3타 줌 펀치 (1.010 / 1.014 / 1.032)
        KICK_DUR: 0.24,                                       // 방향성 리코일 지속(초)
        KICK_BASIC: { 1: 1.8, 2: 2.4, 3: 4.2 },               // 평타 방향성 셰이크 px (3타 = 수평 찌르기 4.2px)
        KNOCK_ADD: 6,                                         // 평타 넉백 +6px (1타 9.0 · 2타 9.5 · 3타 10.5)
        RECOIL: { 1: 0.11, 2: 0.13, 3: 0.19 },                // 탄성 몬스터 리코일 (sx +, sy − 스쿼시-스트레치)
        RECOIL_SK: 0.16,                                      // 스킬 명중 리코일
        FLASH_T: 0.036,                                       // 히트 플래시 실루엣 지속 (≈2프레임 @60fps)
        FLASH_A: 0.55,                                        // 히트 플래시 실루엣 알파 (기본·3타·막타)
        FLASH_A_SK: 0.30,                                     // 스킬 명중 흰 플래시 (색 실루엣 섬광 skFlashes 와 겹쳐도 과노출 없게)
        FLASH_A_GAL: 0.30,                                    // 은하 쇄도 일반 타격 (20연타 보스 보호)
        FLASH_A_FIN: 0.22,                                    // 은하 쇄도 막타 — 은은한 림 플래시(0.22α) · 화이트아웃 방지
        GSHAKE: { meteor: 5.0, crescent: 3.2, judgement: 7.5, explosion: 5.5, galaxyFinKick: 6.5 },
        GZOOM: { meteor: 0.035, crescent: 0.026, judgement: 0.045, explosion: 0.038, galaxyFinZoom: 0.055 },
        GAL_HIT_ZOOM: 0.006, GAL_HIT_ZOOM_STEP: 0.0022,       // 은하 쇄도 타격마다 작은 줌 숨결 (1→6등급)
        GAL_HIT_SHAKE: 0.55, GAL_HIT_SHAKE_STEP: 0.28,        // 은하 쇄도 타격마다 마이크로 셰이크 (등급 비례)
      },
      // 3타 관통 니들 버스트 (renderer.drawV3World) — CSS px · 6틱(120ms) · 몬스터 몸을 가로지르는 넓은 라인
      //  cx = 몬스터 중심 기준 니들 중심 x 오프셋 · len = 최대 길이 · lenF/wF = 틱별 길이·두께 배율
      THRUST_FLASH: { len: 170, cx: 35, w: 3.0, ticks: 0,   // v7: 관통 니들 폐지(0틱) — 3타는 270° 순백 초승달이 대신한다 alpha: [1.0, 0.95, 0.72, 0.48, 0.26, 0.10],
                      lenF: [0.60, 0.90, 1.0, 1.04, 1.06, 1.08], wF: [1.0, 1.0, 0.78, 0.56, 0.36, 0.20], lineY: 26 },
    },

    // ── 스킬 4계열 × 6등급 (24종) — 로스터·수치는 data/skills24.js (V2Skills24) ──
    //  전투 파동/포즈 일정은 아래 buildSkillConfigs() 가 계열×등급으로 생성해 CFG.SKILLS 에 채운다.
    SKILLS: {},
  };
  if (window.V2M) {
    if (window.V2M.normalsPerStage) CFG.STAGE_NEED = window.V2M.normalsPerStage;
    if (window.V2M.bossEvery) CFG.BOSS_EVERY = window.V2M.bossEvery;
  }

  // ══════════════════ 스킬 4계열 × 6등급 (24종) — 전투 설정 빌더 ══════════════════
  //  · 계열: meteor 유성 일섬(직선 관통) · crescent 초승달 검파(원거리 관통 파동)
  //          judgement 별빛 심판(하늘 낙하 대검 폭격) · explosion 성운 폭발(화면 광역 별빛 대폭발)
  //  · 등급 1 일반 → 6 성좌: 아이콘·모션·연출·타격감(hitstop·punch·slam·skyDim·sparks·rings)이
  //    data/skills24.js FEEL 표대로 한 단계씩 커진다. 여기서는 그 표를 전투 cfg 로 펼치기만 한다.
  // ── 통합 스킬 10종 × 6등급 (V2Skills10) — 시전 가능 계열(액티브·특수) 순서 · 버프 2계열 매핑 ──
  const S10 = window.V2Skills10;
  const S27 = window.V2Skills27 || null;   // 🆕 v3.8 — 신규 27종(HIT/CD/MYTHIC_CD/BUFF_CD/PASSIVE) 메타
  const SKILL_FAM_ORDER = S10 ? S10.FAMILIES.filter(function (f) { return f.role === 'active' || f.role === 'special'; }).map(function (f) { return f.id; }) : ['meteor', 'crescent', 'judgement', 'explosion', 'galaxy_rush', 'time_distortion'];
  const PB_FAM_ORDER = ['batk', 'bspd', 'shield'];
  const PB_FAMILY = { batk: 'battle_momentum', bspd: 'starlight_acceleration', shield: 'sun_shield' };
  const S10_CFGFAM = { galaxy_rush: 'galaxy', time_distortion: 'time' };
  const SKILL_ALIAS = { meteor: 'meteor_1', crescent: 'crescent_1', starfall: 'judgement_1' };
  const WAVE_OFFSET = 40, SWORD_FALL = 0.16, SPLASH_R = 46;
  const CAST_LEAD = 0.15;   // v3.1 - skill cast pre-animation (sword raise) before the FX fires
  const CAST_TAIL_CAP = 0.25;   // v3.3 — 쿨타임 후딜 캡: 마지막 타격이 들어간 뒤 시전 잠금은 최대 이만큼(초)만 남긴다 (연출은 그대로 · 평타·다음 시전만 앞당김)

  function buildSkillConfigs() {
    const out = {};
    const D = window.V2Skills10;
    if (!D) return out;
    const KNOCK = [2.4, 3.2, 4.0, 5.0, 6.2, 7.8];
    const UP = [0, 0, 1.8, 2.4, 3.2, 4.2];
    const DASH = [26, 34, 42, 50, 58, 66];
    D.LIST.forEach(function (it) {
      if (it.role !== 'active' && it.role !== 'special') return;      // 버프·패시브는 시전 타임라인 없음
      const gi = it.grade - 1;
      // 🆕 v3.8 — 신규 27종은 전부 공용 's27' 연출·판정 패밀리로(rosterFamily = 실제 계열 id)
      const fam = it.s27 ? 's27' : (S10_CFGFAM[it.family] || it.family);
      const cfg = {
        id: it.id, family: fam, rosterFamily: it.family, role: it.role, grade: it.grade, glyph: it.glyph, elem: it.elem || null,
        name: it.name, fullName: it.fullName,
        cd: it.cd, mult: it.mult, hits: it.hits, cap: it.cap, dur: it.dur, step: it.step, stagger: it.stagger,
        feel: it.feel, knock: KNOCK[gi],
        up: (fam === 'judgement' || fam === 'explosion' || fam === 'galaxy') ? UP[gi] : 0,
        punchSeq: [it.feel.punch, +(it.feel.punch * 0.55).toFixed(2), +(it.feel.punch * 0.2).toFixed(2)],
        // v3.0 등급 차별화: 착탄 반경(별빛 심판 46 + 5×gi · 성운 폭발 80 + 6×gi) · 크기 계수(feel.scale ×1.00→×1.70)
        splash: SPLASH_R + 5 * gi, radius: 80 + 6 * gi, scale: it.feel.scale, gradeGlow: it.feel.glow, gradeFlash: it.feel.flashCol || '#ffffff', gradeSpark: it.feel.sparkCol || '#ffffff',
        swordFall: SWORD_FALL, waveOffset: WAVE_OFFSET, waveSpeed: 720 + it.grade * 18,
        // 신규 7종 (2026-12-26)
        fxKey: it.fxKey || null, fxPrefix: it.fxPrefix || '', fxFrames: it.fxFrames || 0,
        burnTick: it.burnTick || 0, burnDur: it.burnDur || 0, burnMult: it.burnMult || 0,
        vulnPct: it.vulnPct || 0, vulnDur: it.vulnDur || 0, weakenDur: it.weakenDur || 0,
        dashDist: it.dash || 0, dashStart: it.dashStart || 0, dashEnd: it.dashEnd || 0,
        // 🆕 v3.8 신규 27종 — 발동 방식·평타 누적 횟수·시트 메타
        s27: !!it.s27, trigger: it.trigger || '', hitNeed: it.hitNeed || 0, s27fx: it.s27fx || null, s27stat: it.stat || '',
        s27kind: it.s27 ? (it.target ? it.target.kind : '') : '',
      };
      if (fam === 'meteor') {
        // ① 대시 후 직선 관통 빔 — 8F 아트(fx_meteor_beam)의 완성 프레임(4)이 명중 순간에 온다
        cfg.hitT = 0.17; cfg.dash = DASH[gi]; cfg.dashStart = 0.04; cfg.dashEnd = cfg.hitT - 0.02;
        cfg.startT = cfg.hitT; cfg.feelAt = cfg.hitT;
        cfg.poses = [
          { t: 0.00, seq: 'attack2', f: 1 }, { t: 0.06, seq: 'attack2', f: 2 }, { t: 0.11, seq: 'attack2', f: 3 },
          { t: cfg.hitT, seq: 'attack2', f: 4 }, { t: cfg.dur * 0.55, seq: 'attack2', f: 6 },
          { t: cfg.dur * 0.75, seq: 'attack2', f: 7 }, { t: cfg.dur * 0.90, seq: 'attack2', f: 8 },
        ];
      } else if (fam === 'crescent') {
        // ② 초승달 파동 — 8F 아트(fx_crescent_wave)가 발사점에서 오른쪽으로 날아간다
        cfg.launchT = 0.26; cfg.startT = cfg.launchT; cfg.feelAt = cfg.launchT + 0.03;
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.20, seq: 'attack1', f: 2 }, { t: cfg.launchT, seq: 'attack1', f: 3 },
          { t: cfg.dur * 0.42, seq: 'attack1', f: 4 }, { t: cfg.dur * 0.58, seq: 'attack1', f: 6 },
          { t: cfg.dur * 0.74, seq: 'attack1', f: 7 }, { t: cfg.dur * 0.88, seq: 'attack1', f: 8 },
        ];
      } else if (fam === 'judgement') {
        // ③ 하늘 낙하 대검 — 8F 아트(fx_falling_sword) 0.16s 낙하 뒤 착탄
        cfg.firstLaunch = 0.24; cfg.startT = cfg.firstLaunch; cfg.feelAt = cfg.firstLaunch + SWORD_FALL;
        // v3.0 연출: 영웅이 대검을 하늘 위로 높이 치켜드는 자세(attack3) — 손그림 스토리보드의 '검을 위로 든 영웅'
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.12, seq: 'attack3', f: 1 }, { t: 0.22, seq: 'attack3', f: 3 },
          { t: 0.30, seq: 'attack3', f: 4 }, { t: cfg.dur * 0.58, seq: 'attack3', f: 6 },
          { t: cfg.dur * 0.80, seq: 'attack3', f: 7 }, { t: cfg.dur * 0.94, frame: 'idle' },
        ];
      } else if (fam === 'galaxy') {
        // ⑦ 은하 쇄도 — 전방 단일 다연타 (등급별 7→9→11→13→15→20타 · 사용자 8F 투명 아트 · 막타 2.0× 폭발)
        cfg.startT = it.startT; cfg.feelAt = it.startT; cfg.finalMul = it.finalMul;
        cfg.fxKey = it.fxKey || null;
        // 보스처럼 앞 적이 멀리 있으면(영웅 122 · 보스 195.7) 제자리 스윙이 허공을 베지 않도록 소폭 전진 대시 20~28px
        //   — 타격 내내 앞에 나가 있다가 마지막 타 직후 스프링으로 제자리 복귀 (endSkill 전에 다 돌아옴)
        cfg.dash = [20, 22, 23, 25, 26, 28][gi];
        cfg.dashStart = 0.03;
        cfg.dashEnd = Math.max(0.30, (it.startT + (it.hits - 1) * (it.step || 0)) - 0.04);
        const DG = cfg.dur;
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.04, seq: 'attack2', f: 2 }, { t: 0.10, seq: 'attack2', f: 3 },
          { t: DG * 0.20, seq: 'attack2', f: 4 }, { t: DG * 0.42, seq: 'attack2', f: 5 }, { t: DG * 0.62, seq: 'attack2', f: 6 },
          { t: DG * 0.82, seq: 'attack2', f: 7 }, { t: DG * 0.94, frame: 'idle' },
        ];
      } else if (fam === 'sun_spear') {
        // ⑪ 태양의 창 — 대시 후 직선 관통 (6F 아트: 1 점화 → 3~4 창 → 5 폭발 → 6 잔불)
        cfg.hitT = it.startT; cfg.startT = cfg.hitT; cfg.feelAt = cfg.hitT;
        cfg.dash = 30; cfg.dashStart = 0.03; cfg.dashEnd = 0.14;
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.05, seq: 'attack2', f: 1 }, { t: 0.10, seq: 'attack2', f: 2 },
          { t: cfg.hitT, seq: 'attack2', f: 4 }, { t: cfg.dur * 0.55, seq: 'attack2', f: 5 },
          { t: cfg.dur * 0.78, seq: 'attack2', f: 6 }, { t: cfg.dur * 0.92, frame: 'idle' },
        ];
      } else if (fam === 'eclipse_slash') {
        // ⑫ 월식 참격 — 거대 회전 베기 (attack3_4 높이 든 자세에서 검은 달이 회전)
        cfg.startT = it.startT; cfg.feelAt = it.startT;
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.10, seq: 'attack3', f: 1 }, { t: 0.17, seq: 'attack3', f: 3 },
          { t: cfg.startT, seq: 'attack3', f: 4 }, { t: cfg.dur * 0.55, seq: 'attack3', f: 6 },
          { t: cfg.dur * 0.78, seq: 'attack3', f: 7 }, { t: cfg.dur * 0.93, frame: 'idle' },
        ];
      } else if (fam === 'meteor_shower') {
        // ⑬ 유성우 — 하늘 폭격 4파동 (대검을 높이 들고 0.32s 부터 파동)
        cfg.firstLaunch = it.startT; cfg.startT = it.startT; cfg.feelAt = it.startT;
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.14, seq: 'attack3', f: 1 }, { t: 0.22, seq: 'attack3', f: 3 },
          { t: cfg.startT, seq: 'attack3', f: 4 }, { t: cfg.dur * 0.55, seq: 'attack3', f: 6 },
          { t: cfg.dur * 0.80, seq: 'attack3', f: 7 }, { t: cfg.dur * 0.94, frame: 'idle' },
        ];
      } else if (fam === 'holy_dash') {
        // ⑰ 성광 돌진 — 170px 고속 관통 대시 (h.dashX 는 updateSkill 의 cfg.dash 공통 블록이 제어)
        cfg.startT = it.startT; cfg.feelAt = it.startT;
        cfg.dash = it.dash; cfg.dashStart = it.dashStart; cfg.dashEnd = it.dashEnd;
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.04, seq: 'attack2', f: 2 }, { t: 0.09, seq: 'attack2', f: 3 },
          { t: 0.16, seq: 'attack2', f: 4 }, { t: cfg.dur * 0.45, seq: 'attack2', f: 5 }, { t: cfg.dur * 0.68, seq: 'attack2', f: 6 },
          { t: cfg.dur * 0.84, seq: 'attack2', f: 7 }, { t: cfg.dur * 0.94, frame: 'idle' },
        ];
      } else if (fam === 's27') {
        // 🆕 v3.8 신규 27종 액티브(HIT·CD·MYTHIC_CD) — 평타 자세(attack2)로 시전, 타격 시각은 tune.startT
        //   · 연출은 engine/renderer.js 의 drawS27Fx 가 pixelfx 2레이어 시트로 그린다 (cfg.s27fx)
        cfg.startT = it.startT; cfg.feelAt = it.startT;
        cfg.timeline = cfg.dur;
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.07, seq: 'attack2', f: 2 }, { t: Math.max(0.12, Math.min(0.24, cfg.startT)), seq: 'attack2', f: 4 },
          { t: cfg.startT, seq: 'attack2', f: 5 }, { t: cfg.dur * 0.62, seq: 'attack2', f: 6 },
          { t: cfg.dur * 0.86, seq: 'attack2', f: 7 }, { t: cfg.dur * 0.96, frame: 'idle' },
        ];
      } else if (fam === 'moon_weaken') {
        // ⑮ 달의 약화 — 데미지 없음 · castSkill 에서 즉시 적 전체 약화 적용 (시간 왜곡과 같은 타임라인)
        cfg.startT = 0.18; cfg.feelAt = 0.18; cfg.pct = it.value; cfg.noDamage = true; cfg.weakenPct = it.value; cfg.weakenDur = it.weakenDur;
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.08, seq: 'attack3', f: 1 }, { t: 0.14, seq: 'attack3', f: 3 },
          { t: 0.20, seq: 'attack3', f: 4 }, { t: cfg.dur * 0.55, seq: 'attack3', f: 6 },
          { t: cfg.dur * 0.78, seq: 'attack3', f: 7 }, { t: cfg.dur * 0.94, frame: 'idle' },
        ];
      } else if (fam === 'explosion') {
        // ④ 성운 폭발 — 대검을 높이 치켜든 자세(attack3_4)에서 별빛이 터진다 (여캐에 없는 attack3_2 는 쓰지 않는다)
        cfg.t0 = 0.24; cfg.startT = cfg.t0; cfg.feelAt = cfg.t0;
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.12, seq: 'attack3', f: 1 }, { t: 0.17, seq: 'attack3', f: 3 },
          { t: cfg.t0, seq: 'attack3', f: 4 }, { t: cfg.dur * 0.52, seq: 'attack3', f: 6 },
          { t: cfg.dur * 0.74, seq: 'attack3', f: 7 }, { t: cfg.dur * 0.90, frame: 'idle' },
        ];
      } else {
        // ⑨ 시간 왜곡 — 대검을 높이 치켜든 자세에서 시계 소용돌이가 영웅을 감싼다 (데미지 없음 · 쿨타임 감소)
        cfg.startT = 0.18; cfg.feelAt = 0.18; cfg.pct = it.value; cfg.cutFrac = it.value; cfg.noDamage = true;
        cfg.poses = [
          { t: 0.00, frame: 'windup' }, { t: 0.08, seq: 'attack3', f: 1 }, { t: 0.14, seq: 'attack3', f: 3 },
          { t: 0.20, seq: 'attack3', f: 4 }, { t: cfg.dur * 0.55, seq: 'attack3', f: 6 },
          { t: cfg.dur * 0.78, seq: 'attack3', f: 7 }, { t: cfg.dur * 0.94, frame: 'idle' },
        ];
      }
      out[it.id] = cfg;
    });
    return out;
  }
  Object.assign(CFG.SKILLS, buildSkillConfigs());

  // ── 통합 스킬 10종 × 6등급 상태 — 새 키 4개만 사용: v2.s10Owned · v2.s10Lv · v2.s10Presets · v2.s10ActivePreset ──
  //  · owned: { 'meteor_1': 3, ... } (중복 수) · lv: { id: 1..10 } (중복 획득 = Lv +1, 최대 10)
  //  · presets: [ [id|null × 8] × 3 ] · activePreset: 0..2 · slots: 지금 장착 중인 8칸(프리셋과 동기화) — 🆕 v3.7.2 6→8칸
  //  · 기존 세이브(v2.skillsOwned/skillsEquip/skillsLv)는 읽기만 해서 이관하고 원본 키는 그대로 보존한다.
  function initS10(saved) {
    const D = window.V2Skills10;
    const owned = {}, lv = {};
    const SLOT_N = (D && D.SLOT_MAX) || 8;   // 🆕 v3.7.2 — 장착 퀵슬롯 8칸
    if (!D) return { owned: owned, lv: lv, presets: [0, 1, 2].map(function () { return [null, null, null, null, null, null, null, null]; }), activePreset: 0, slots: [null, null, null, null, null, null, null, null] };
    const so = saved && saved.s10Owned;
    if (so && typeof so === 'object') {
      for (const id in so) { const n = parseInt(so[id], 10); if (D.byId(id) && n > 0) owned[id] = Math.min(9999, n); }
    }
    const legacy = (saved && saved.skillsOwned && typeof saved.skillsOwned === 'object') ? saved.skillsOwned : null;
    if (legacy) {
      for (const id in legacy) { const n = parseInt(legacy[id], 10); if (D.byId(id) && n > 0 && !((owned[id] | 0) > 0)) owned[id] = Math.min(9999, n); }
    }
    const raw = saved && saved.s10Presets;
    const anyPreset = Array.isArray(raw) && raw.some(function (a) { return Array.isArray(a) && a.some(function (x) { return typeof x === 'string' && D.byId(x); }); });
    const anyEquip = !!(saved && saved.skillsEquip && typeof saved.skillsEquip === 'object' && Object.keys(saved.skillsEquip).length > 0);
    // 🆕 v3.7.2 — 신규 유저(스킬 저장 이력이 전혀 없는 빈 세이브)는 기본 스킬 지급 0 · 빈 도크 6칸으로 시작
    //   → 초보자 가이드 [스킬 소환 1회] 단계에서 첫 스킬을 뽑으며 해금한다 (평타만으로 1~3스테이지 사냥)
    //   · 기존 세이브(스킬 이력·장착·프리셋이 하나라도 있으면)는 아래 기존 지급 규칙 그대로 → 소급 잠금 0 · 보유/장착 100% 보존
    const newbie = !legacy && !anyPreset && !anyEquip && Object.keys(owned).length === 0;
    if (!newbie) {
      // 비어 있는 계열은 1 일반 지급 — 기존 10계열만 (신규 7종은 미보유로 시작 · 소환으로 획득 · 기존 세이브 100% 보존)
      D.FAMILIES.forEach(function (f) { if (f.fixedGrade) return; if (!D.bestOwned(owned, f.id)) owned[f.id + '_1'] = Math.max(1, owned[f.id + '_1'] | 0); });
    }
    const sl = (saved && saved.s10Lv && typeof saved.s10Lv === 'object') ? saved.s10Lv : null;
    const legacyLv = (!sl && saved && saved.skillsLv && typeof saved.skillsLv === 'object') ? saved.skillsLv : null;
    const lvSrc = sl || legacyLv;
    for (const id in owned) { const v = lvSrc ? parseInt(lvSrc[id], 10) : 1; lv[id] = Math.max(1, Math.min(D.LV_MAX, isNaN(v) ? 1 : v)); }
    let presets;
    if (Array.isArray(raw)) {
      presets = [0, 1, 2].map(function (pi) {
        const a = Array.isArray(raw[pi]) ? raw[pi] : [];
        const out = [];
        for (let k = 0; k < SLOT_N; k++) { const id = a[k]; out.push((typeof id === 'string' && D.byId(id) && (owned[id] | 0) > 0) ? id : null); }
        return out;
      });
    } else if (newbie) {
      presets = [0, 1, 2].map(function () { return new Array(SLOT_N).fill(null); });   // 🆕 v3.7.2 신규 유저 = 빈 도크 (자동 장착 0)
    } else {
      const se = (saved && saved.skillsEquip && typeof saved.skillsEquip === 'object') ? saved.skillsEquip : null;
      presets = D.DEFAULT_PRESETS.map(function (arr, pi) {
        const out = arr.slice(0, SLOT_N).map(function (fam) {
          if (!fam) return null;
          if (pi === 0 && se && typeof se[fam] === 'string' && D.byId(se[fam]) && (owned[se[fam]] | 0) > 0) return se[fam];
          return D.bestOwned(owned, fam);
        });
        while (out.length < SLOT_N) out.push(null);   // 🆕 v3.7.2 — 기존 6칸 프리셋에 빈 7·8번 슬롯 추가
        return out;
      });
    }
    let ap = parseInt(saved && saved.s10ActivePreset, 10);
    if (!(ap >= 0 && ap <= 2)) ap = 0;
    if (!Array.isArray(presets[ap])) presets[ap] = new Array(SLOT_N).fill(null);
    const slots = presets[ap].slice(0, SLOT_N); while (slots.length < SLOT_N) slots.push(null);   // 기존 6칸 세이브 → 8칸으로 안전 확장
    return { owned: owned, lv: lv, presets: presets, activePreset: ap, slots: slots };
  }

  // 강화 항목 — 비용은 레벨마다 base * grow^lv (내림)
  //  · 강화 UI(2026-12-23, 슬레이어 키우기식 5행):
  //      ① 공격력(v2.lvAtk) ② 치명타 공격력(v2.lvCritDmg, 기본 190% · +10%p/레벨)
  //      ③ 치명타 확률(v2.lvCrit, 0.1%×lv → Lv.1000 에서 100.0% MAX · 2026-12-25 사용자 요청)
  //      ④ 성운의 일격(v2.lvNebulaDmg, 치확 100%(Lv.1000) 해금 · 치명타 위 추가 배수 — 기본 치명×1.15 + 0.10×criMul/레벨 · 2026-12-26 C1)
  //      ⑤ 성운의 일격 확률(v2.lvNebula, 치확 100% 해금 · 0.1%×lv → Lv.1000 에서 100.0% MAX · 2026-12-25 사용자 요청)
  //  · 공격 속도(spd)는 UI에서 제외 — v2.lvSpd 키/값은 저장 호환용으로만 남기고 stats.spd 는 1.00× 고정
  //  · 치명타 확률은 1000레벨이라 지수(base×grow^lv) 곡선을 쓰지 않는다 — critCost() 지수×2차지수 곡선(총 999,967,802,876 골드 ≈ 1조 · 2026-12-30 v2.2)
  //  · 성운의 일격 확률도 1000레벨 — nebulaCost() 지수×2차지수 곡선(총 10,000,207,141,416,912 골드 ≈ 1경 · 치확 Lv.1000 총합의 약 10,000배)
  const CRIT_MAX_LV = 5000;    // 🆕 v3.7 강화 5배 세분화 — 0.02%×lv → Lv.5000 = 100.0%
  const NEBULA_MAX_LV = 5000;  // 🆕 v3.7 — 0.02%×lv → Lv.5000 = 100.0%
  // 🌌 성운의 일격 최소 배수 — 치명타 공격력 대비 (1.15 = 치명타 위 +15%). 2026-12-26 C1 '성운 함정' 제거
  const NEBULA_MIN_MUL = CFG.NEBULA_MIN_MUL;   // 1.15
  // ⚖️🔥 2026-12-30 v2.1 리밸런스 ("뽕맛 적당히") — 강화비 성장률 완화 + 레벨당 공격력 성장 곡선 + 골드 ×3
  //  · grow: 공격력 1.40→1.22 · 치명타 공격력 1.42→1.22 · 공격 속도 1.44→1.24 · 성운의 일격 1.32→1.22
  //    (치명타 확률/성운 확률은 critCost()/nebulaCost() 전용 곡선 그대로 — grow 미사용)
  //  · 공격력 기본값 = 10 + 4×Lv + 0.08×Lv² + 2×(영웅레벨−1) — 레벨이 오를수록 레벨당 증가폭도 커진다
  //    (Lv.10 +5.7 · Lv.50 +12.1 · Lv.100 +20.1 · Lv.200 +36.1 / 구: 항상 +4)
  // 🆕 v3.7 강화 5배 세분화 (보고서 8) — 레벨 상한 ×5 · 단계당 상승량 1/5 · 같은 전투력까지 총비용 ×10
  //   · 비용: base' = base × 10 / Σ_{m=0..4} grow^{m/5} ≈ base × 1.844 · grow' = grow^{1/5} (r=1.22 → 1.04055)
  //   · 5단계 합 = 기존 1단계 비용 × 10 (정확) — 공격력 Lv.35 → Lv.175 의 누적 비용이 기존 ×10 (보고서 예: 28,702 → 287,019)
  const ENH_DIV = 5;
  const ENH_BASE_MUL = 1.844;
  function growPerStep(r) { return Math.pow(r, 1 / ENH_DIV); }
  const UPGRADES = [
    { key: 'atk',       name: '공격력',        base: 6 * ENH_BASE_MUL,   grow: growPerStep(1.22), maxLv: null },
    { key: 'hp',        name: '최대 체력',      base: 24 * ENH_BASE_MUL,  grow: growPerStep(1.22), maxLv: null },   // 🫀 +5%×Lv(기존) → ×1.05^(1/5)/단계 = +0.98%/단계 · v2.lvHp
    { key: 'spd',       name: '공격 속도',      base: 8 * ENH_BASE_MUL,   grow: growPerStep(1.24), maxLv: null },   // UI 제외(저장 호환용)
    { key: 'critDmg',   name: '치명타 공격력',  base: 30 * ENH_BASE_MUL,  grow: growPerStep(1.22), maxLv: null },
    { key: 'crit',      name: '치명타 확률',    base: 10,  grow: 1.50, maxLv: CRIT_MAX_LV },
    { key: 'nebulaDmg', name: '성운의 일격',    base: 800 * ENH_BASE_MUL, grow: growPerStep(1.22), maxLv: null, needCritMax: true },
    { key: 'nebula',    name: '성운의 일격 확률', base: 20000, grow: 1.005, maxLv: NEBULA_MAX_LV, needCritMax: true },   // 비용은 nebulaCost()
  ];
  // 🔥 공격력 기본값 곡선 계수 — 기본 10 + 4×Lv + 0.08×Lv² (Lv = 강화 레벨; v3.7 ×5 세분화 → 0.8·0.0032)
  const ATK_LV_LIN = 4 / ENH_DIV, ATK_LV_QUAD = 0.08 / (ENH_DIV * ENH_DIV);
  const UP_BY_KEY = {};
  UPGRADES.forEach(function (u) { UP_BY_KEY[u.key] = u; });

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { const p = 1 - t; return 1 - p * p * p; }
  // 최단각 보간 — 도(degree) 단위 각도를 -180..180 차이로 접어 a→b 사이를 잇는다 (320→10 같은 360° 넘김도 짧은 쪽으로)
  function lerpAngle(a, b, t) {
    let d = ((b - a) % 360 + 540) % 360 - 180;
    return a + d * t;
  }

  // ── 2026-12-24 걷기 검 자세 (스케치 5842) ──
  //  걷기 휴대 각 기준값 (0=위, 시계방향 +): 남·여 모두 +36° (↗).
  function walkCarryBase(gk) {
    const t = CFG.V3.WALK_CARRY || {};
    return t[gk] != null ? t[gk] : 36;
  }
  //  걷기 휴대 각 = 기준 + 보폭 한 주기당 두 번(좌·우 디딤)의 ±WALK_BOB 잔물결 — 항상 35.1°~36.9°.
  function walkCarryAngle(gk, walkT, beat, seqLen) {
    const amp = CFG.V3.WALK_BOB != null ? CFG.V3.WALK_BOB : 0;
    const cyc = seqLen > 0 ? (walkT * beat) / seqLen : 0;
    return walkCarryBase(gk) + amp * Math.sin(cyc * Math.PI * 4);
  }

  // 치명타 확률 — 0.1% × lvCrit (Lv.0 = 0.0% … Lv.1000 = 100.0%). 소수 첫째 자리까지 정확히 떨어지게 lv/1000 그대로.
  //   · 구 세이브(v2.lvCrit 0..24)는 그대로 읽고 24 이하로 남는다(24 → 2.4%) — 진행이 사라지거나 튀지 않는다.
  function critRate(lvCrit) { return Math.min(1, Math.max(0, (lvCrit | 0) / CRIT_MAX_LV)); }
  function critAtMax(lvCrit) { return (lvCrit | 0) >= CRIT_MAX_LV; }
  // 치명타 확률 강화 비용 — 120 × 1.008^lv × 1.0000113822^(lv²)  (2026-12-30 v2.2 상향 · 초반 완만 → 중후반 가파름)
  //   Lv.0→1 120 · Lv.50 184 · Lv.100 298 · Lv.300 3,649 · Lv.500 110,981 · Lv.700 8,389,209 · Lv.999→1000 29,482,878,953
  //   합계 999,967,802,876 골드 (≈ 1조 · 구 2차 곡선 4,117,092골드의 약 242,882배) · Lv.0→100 19,128 · Lv.0→500 6,112,486
  // 🆕 v3.7 — 5배 세분화: 기존 곡선의 L티어를 5단계로 나눠 같은 전투력까지 총비용이 정확히 ×10 이 되게 한다
  //   · cost'(5L+m) = 10 × oldCost(L) × g^{m/5} / Σ_{k=0..4} g^{k/5},  g = oldCost(L+1)/oldCost(L)
  //   · 5단계 합 = 10 × oldCost(L) (정확) · 단계별 증가는 연속(계단 없음)
  function tierWeights(g) {
    const w = [], r = Math.pow(g, 1 / ENH_DIV); let s = 0;
    for (let k = 0; k < ENH_DIV; k++) { const v = Math.pow(r, k); w.push(v); s += v; }
    for (let k = 0; k < ENH_DIV; k++) w[k] /= s;
    return w;
  }
  function critOldCostCont(L) { return 120 * Math.pow(1.008, L) * Math.pow(1.0000113822, L * L); }
  function critCost(lv) {
    const l = Math.max(0, Math.min(CRIT_MAX_LV - 1, lv | 0));
    const L = Math.floor(l / ENH_DIV), m = l % ENH_DIV;
    const g = critOldCostCont(L + 1) / critOldCostCont(L);
    const w = tierWeights(g);
    return Math.round(10 * critOldCostCont(L) * w[m]);
  }
  // 성운의 일격 확률 — 0.1% × lvNebula (Lv.0 = 0.0% … Lv.1000 = 100.0%). 치확과 같은 1000눈금, 소수 첫째 자리까지 정확히 떨어진다.
  function nebulaRate(lvNebula) { return Math.min(1, Math.max(0, (lvNebula | 0) / NEBULA_MAX_LV)); }
  function nebulaAtMax(lvNebula) { return (lvNebula | 0) >= NEBULA_MAX_LV; }
  // 성운의 일격 확률 강화 비용 — 1e11 × 1.005^lv × 1.0000016925^(lv²)  (2026-12-30 v2.2 상향 · 해금 직후부터 묵직 · 치확보다 훨씬 긴 엔드 곡선)
  //   Lv.0→1 100,000,000,000 (1,000억) · Lv.50 128,866,696,287 · Lv.100 167,477,551,731 · Lv.300 519,962,924,704 · Lv.500 1,848,381,339,432
  //   Lv.700 7,523,400,748,127 · Lv.999→1000 78,971,271,904,149 (약 78.97조)
  //   합계 10,000,207,141,416,912 골드 (≈ 1경 · 구 178,369,914,682골드의 약 56,064배 · 치확 Lv.1000 총합의 약 10,000배)
  //   Lv.0→100 13,014,789,117,569 (13.0조) · Lv.0→500 280,910,558,083,219 (280.9조) · Lv.0→900 4,604,063,819,231,669 (4.6경)
  function nebulaOldCostCont(L) { return 1e11 * Math.pow(1.005, L) * Math.pow(1.0000016925, L * L); }
  function nebulaCost(lv) {
    const l = Math.max(0, Math.min(NEBULA_MAX_LV - 1, lv | 0));
    const L = Math.floor(l / ENH_DIV), m = l % ENH_DIV;
    const g = nebulaOldCostCont(L + 1) / nebulaOldCostCont(L);
    const w = tierWeights(g);
    return Math.round(10 * nebulaOldCostCont(L) * w[m]);
  }
  // stats(lv, atkPct, mods) — mods: { heroLv, stStr, stCrit, stGold, hpPct, ampPct }
  //  · atkPct  = 무기 총 ATK% (장착 무기 장착효과 + 보유 무기 15% 누적)
  //  · ampPct  = 반지 총 증폭% (장착 반지 장착효과 + 보유 반지 15% 누적) — ATK·HP 에 동시에 곱해진다
  //  · hpPct   = 방어구 총 HP% (장착 방어구 장착효과 + 보유 방어구 15% 누적)
  //  · atkMult = (1 + atkPct/100) × (1 + ampPct/100) · maxHp = round(baseHp(Lv) × (1 + hpPct/100) × (1 + ampPct/100))
  // 🆕 v3.7 레벨 곡선 — 지수 → 2차 곡선 (보고서 9): 다음 레벨 필요 EXP = 20×Lv² + 300×Lv (Lv.1~1000)
  //   · Lv.1000 이후 EXP 는 '별빛 숙련도' 로 전환 (MASTERY_NEED = Lv.999→1000 필요 EXP 와 동일)
  //   · 레벨 배율 = 1 + 0.002×(Lv−1) — ATK·HP 공통 (기존 레벨당 ATK+2 · HP+25 를 대체)
  //   · SP 체감 곡선: 유효 포인트 = 1~100 100% / 101~300 50% / 301~700 25% / 701+ 12.5%
  const MAX_LEVEL = 1000;
  const MASTERY_NEED = 20 * 999 * 999 + 300 * 999;   // 20,259,720
  const MASTERY_BONUS = 0.001;                        // 숙련도 1당 ATK·HP +0.1%
  function effSP(pts) {
    const p = Math.max(0, pts | 0);
    if (p <= 100) return p;
    if (p <= 300) return 100 + (p - 100) * 0.5;
    if (p <= 700) return 200 + (p - 300) * 0.25;
    return 300 + (p - 700) * 0.125;
  }
  function baseHpByLv(heroLv) { const m = 1 + 0.002 * (Math.max(1, (heroLv | 0) || 1) - 1); return Math.round(CFG.HP_BASE * m); }
  function round1(v) { return Math.round(v * 10) / 10; }
  function stats(lv, atkPct, mods) {
    const pct = atkPct || 0;
    const m = mods || {};
    const heroLv = Math.max(1, (m.heroLv | 0) || 1);
    const effStr = effSP(Math.max(0, m.stStr | 0));
    const effCri = effSP(Math.max(0, m.stCrit | 0));
    const effGold = effSP(Math.max(0, m.stGold | 0));
    const critUp = critRate(lv.crit | 0);
    const critSp = Math.min(0.10, 0.0002 * effCri);   // 치명 SP: 치명타 확률 +0.02%×유효 (최대 +10%)
    const cr = Math.min(1, critUp + critSp);
    const unlocked = critUp >= 1;                       // 성운 해금은 치명타 확률 강화 Lv.MAX 기준 (기존 규칙)
    const criMul = 1 + 0.015 * effCri;                  // 치명 SP: 치명타 피해 +1.5%×유효
    const amp = Math.max(0, +m.ampPct || 0);
    const hpP = Math.max(0, +m.hpPct || 0);
    const hpL = Math.max(0, lv.hp | 0);
    const hpU = 1 + 0.01 * hpL;                         // 🫀 최대 체력 강화 — 기존 +5%/Lv(선형)를 5배 세분화: 단계당 +1%/단계 (Lv ×5 → 같은 배율 1+0.05×L)
    const wMul = 1 + pct / 100;
    const rMul = 1 + amp / 100;
    const hMul = 1 + hpP / 100;
    const alv = Math.max(0, lv.atk | 0);
    const lvMul = 1 + 0.002 * (heroLv - 1);             // 🆕 v3.7 레벨 배율 (ATK·HP 공통, Lv.1000 ×2.998)
    const mastery = Math.max(0, m.mastery | 0);
    const masteryMul = 1 + MASTERY_BONUS * mastery;     // Lv.1000 이후 별빛 숙련도 — ATK·HP +0.1%/숙련도
    const baseAtk = Math.round((10 + ATK_LV_LIN * alv + ATK_LV_QUAD * alv * alv) * lvMul);
    const baseHp = baseHpByLv(heroLv);
    const critMult = Math.round((1.9 + 0.02 * (lv.critDmg | 0)) * criMul * 100) / 100;
    return {
      // 기본 공격력 = (10 + 0.8×공강 + 0.0032×공강²) × 레벨 배율 × (1 + 무기 ATK%) × (1 + 반지 증폭%) × (1 + 1.0%×STR 유효) × 숙련도
      atk: Math.round(Math.round(baseAtk * wMul * rMul) * (1 + 0.01 * effStr) * masteryMul),
      // 영웅 최대 HP = 기본 HP(Lv) × (1 + 방어구 HP%) × (1 + 반지 증폭%) × 최대체력 강화(5배 세분화) × 숙련도
      maxHp: Math.round(baseHp * hMul * rMul * hpU * masteryMul),
      baseHp: baseHp,
      baseAtk: baseAtk,
      atkMult: Math.round(wMul * rMul * 1000) / 1000,
      hpMult: Math.round(hMul * rMul * hpU * 1000) / 1000,
      hpLv: hpL, hpUpMult: Math.round(hpU * 1000) / 1000, hpBonusPct: hpL * 1,
      atkPct: Math.round(pct * 10) / 10,
      hpPct: Math.round(hpP * 10) / 10,
      ampPct: Math.round(amp * 10) / 10,
      spd: 1,   // 공격 속도는 강화 UI에서 제외(2026-12-23) — 애니메이션을 항상 1.00× 로 고정. v2.lvSpd 는 저장만 유지
      crit: cr,
      critUp: critUp, critSp: Math.round(critSp * 10000) / 10000,
      // 치명타 공격력 — 기본 190% (1.9×) · +2%p/단계 (v2.lvCritDmg · 5배 세분화 = 기존 +10%/Lv 동률) × CRI(치명 SP +1.5%×유효)
      critMult: critMult,
      // 🌌 성운의 일격 확률 — 치확 100% 달성 시에만 열리고, 치명타가 터질 때마다 이 확률로 '성운의 일격'
      nebula: unlocked ? nebulaRate(lv.nebula | 0) : 0,
      // 성운의 일격 배율 — nebulaMult = critMult × 1.15 + 0.02×lvNebulaDmg×criMul (5배 세분화 = 기존 +0.10/레벨 동률)
      nebulaMult: Math.round((critMult * NEBULA_MIN_MUL + 0.02 * (lv.nebulaDmg | 0) * criMul) * 100) / 100,
      nebulaUnlocked: unlocked,
      critMaxed: unlocked,
      goldPct: Math.round(effGold * 10) / 10,
      expSpPct: Math.round(Math.min(50, 0.25 * effGold) * 100) / 100,
      spEff: { str: effStr, crit: effCri, gold: effGold },
      lvMul: lvMul, mastery: mastery, masteryMul: masteryMul,
      heroLv: heroLv,
    };
  }
  function upgradeCost(key, lv) {
    if (key === 'crit') return critCost(lv);
    if (key === 'nebula') return nebulaCost(lv);
    const u = UP_BY_KEY[key];
    // v3.1 P1 early(Lv.1~42) 비용 상승 곡선 — 5배 세분화: 기존 Lv.42 = 새 Lv.210 (l/5)
    const early = (key === 'spd') ? 1 : 1 + 0.55 * Math.max(0, 1 - (lv | 0) / (42 * ENH_DIV));
    return Math.round(u.base * Math.pow(u.grow, lv) * early);
  }
  // ── 1~100 스테이지 · 보스 밸런스 곡선 (2026-12-25 HP 곡선 리밸런스 PREVIEW) ──
  //  · 구(2차식 18×s²)는 40층 ×1.051/층 · 50층 ×1.040 · 60층 ×1.034 로 증가율이 급감해,
  //    13층부터 골드(×1.16 + 사다리)가 HP 성장을 추월하고 후반 스테이지가 오히려 더 쉬워졌다.
  //  · 신: 1~15층은 기존 18×s² 그대로(현재 유저 18~25층 체감 변화 0) → 15층 4,050,
  //        16층부터 지수형 18×15² × 1.13^(s−15)  (15층 4,050 · 20층 7,462 · 30층 25,260 · 40층 85,790 ·
  //        50층 291,300 · 60층 989,000 · 100층 132,082,719). 15→16층 4,050→4,576 로 이어져 계단 없음.
  //        16층~ 층당 ×1.13 — 실측 플레이어 DPS 성장(×1.07~1.20/층 · 10년대 평균 ×1.13)에 맞춘 곡선.
  //        (골드 ×1.16+사다리보다 문자 그대로 빠르게 ×1.20/층으로 올리면 보스 TTK 30층 96초 · 60층 475초로 폭발)
  //  · 보스 HP = 일반 HP × (8 + 200/stage)  → 10층 ×28 · 20층 ×18 · 30층 ×14.67 · 40층 ×13 · 50층 ×12 · 60층 ×11.33
  //      (구 8 + 240/stage 에서 상수만 240→200 — 전 구간 보스 TTK 실측을 10~25초 밴드에 맞춘 조정)
  //  · 처치 골드 = round(5 × 1.16^(s-1)) × 사다리 · 처치 EXP = round(15 × 1.09^(s-1)) — 그대로
  //  ── A+B안 후반 곡선 (2026-12-26) ──
  //  · 1~114층은 기존 리듬 그대로 (1~15층 18s² · 16층~ ×1.13) — 115층 8.23e8 도 기존값 그대로
  //  · 115층~(115층에서 이어서) 성장률을 ×1.13 → ×1.095 (r1) 로 완화 — 116층부터 ×1.095
  //      (115층 8.23e8 · 150층 1.97e10 · 200층 1.84e12 · 260층 4.27e14 — 구 ×1.13 은 260층 4.09e16)
  //  · 계단 없음: 115→116 은 ×1.095 · 시뮬로 200·260층 도달 가능 + 구간이 싱겁지 않게 최적값 1.095
  //  ── 🚀🌌 STAGE 1~200 쾌속 곡선 (PREVIEW 2026-12-28) ──
  //  · 1~15층: 5×s² (구 18×s²) — 초반 폭발적 속도감 + 10층 보스(403,200→112,000)도 표준 빌드로 30초 안(≈22초)에
  //  · 16~200층: 1,125 × 1.0914^(s−15)  (15층 1,125 · 50층 2.4e4 · 100층 1.9e6 · 150층 1.5e8 · 200층 1.20e10)
  //      구 A+B안(16~115 ×1.13 · 116~ ×1.095 → 200층 1.84e12) 대비 200층 ×1/154 — 표준 유저가 1~2방으로 쓸어담는 완만한 곡선
  //  · 201층~: 점진적 벽 — 200층 값에서 이어서 ×1.085^(d) × exp(0.000353·d(d−1)/2) · d = s−200
  //      d=1(201층) 이면 지수항 0 → 그냥 ×1.085 (계단 없음). 210층 3.0e10 · 220층 7.2e10 · 240층 4.5e11 · 260층 2.62e13
  //      → 200층 이후부터 층마다 가속(점진적) — 표준 빌드로 220층쯤부터 체감 벽, 250층~ 승급·장비 강화(+100~+300) 필요
  //  · 보스 HP = 일반 HP × (8 + 200/stage) × bossHpBoost — 기존 규칙 그대로
  // ── 🔥 2026-12-30 v2.1 리밸런스 — 몬스터 HP 곡선 재조정 (골드 ×3 · 강화비 grow 1.22 · 공격력 0.08×Lv² 성장에 맞춤) ──
  //  · 목표: 숫자(공격력·몬스터 HP)는 폭발적으로 오르지만 표준 빌드 기준 보스·몹 TTK 는 기존과 같은 
  //    "허무하게 뚫리지 않는" 밴드 유지 — Node 시뮬(sim/balance.js · sim/verify_balance.js) 1~260층 전 구간으로 맞춤
  //  · 1~15층: 10×s² + 0.6×s³ (구 5×s²) — 15층 4,275 (구 1,125 ×3.8)
  //  · 16~100층: 4,275 × 1.0975^(s−15) (100층 1.167e7 · 구 1.90e6 ×6.13)
  //  · 101~200층: ×1.0953^(s−100) (200층 1.05e11 · 구 1.20e10 ×8.78)
  //  · 201층~: ×1.088^d × exp(0.000353·d(d−1)/2) · d=s−200 (구 1.085 · 점진 가속 그대로 · 260층 ×10.3 → v2.8 1.079/0.00025 로 완화)
  //  · 보스 HP = 일반 HP × (8 + 200/s) × bossHpBoost — 공식 그대로 (HP 가 같이 오르므로 보스 TTK 도 같은 비율)
  // ── 🛠️ 2026-12-30 v2.8 감사 핫픽스 — 201~260층 HP 계수 완화 (치명 1: STAGE 260 보스 30초 불가 해결) ──
  //  · v2.7 감사 실측: 260층 보스 HP 2.70e14 — 표준 빌드(A=16.59) + 실저장급 스킬(g4~5·Lv10)도 30초에 79%만 까임(시간 초과) · 기본 스킬 유저 230층 22초로 아슬
  //  · r3 1.088→1.079 · a3 0.000353→0.00025 → d=60(260층) 배수 ×0.517 (2.70e14 → 1.39e14) · d=30(230층) ×0.745 (1.36e13 → 1.01e13)
  //      · 260층 결과: 실저장급 ~16~19초 통과 · 기본 스킬 230층 ~16초 안정 통과 (260층은 중상위 스킬 필요 — 의도된 최종 관문)
  //      · 1~200층은 계수 자체가 그대로라 쾌속 성장 체감 벤치 0 (200층 이하 HP 완전 동일 · 201층부터 연속 ×1.079, 계단 없음)
  const HP_CURVE = { quad: 10, cubic: 0.6, s0: 15, r: 1.0975, s1: 100, r2: 1.0953, s2: 200, r3: 1.079, a3: 0.00025, bossAdd: 200, bossMin: 8 };
  function monsterMaxHp(stage) {
    const s = Math.max(1, stage | 0 || 1);
    if (s <= HP_CURVE.s0) return Math.round(HP_CURVE.quad * s * s + HP_CURVE.cubic * s * s * s);
    const h0 = HP_CURVE.quad * HP_CURVE.s0 * HP_CURVE.s0 + HP_CURVE.cubic * HP_CURVE.s0 * HP_CURVE.s0 * HP_CURVE.s0;   // 15층 4,275
    if (s <= HP_CURVE.s1) return Math.round(h0 * Math.pow(HP_CURVE.r, s - HP_CURVE.s0));
    const h1 = h0 * Math.pow(HP_CURVE.r, HP_CURVE.s1 - HP_CURVE.s0);   // 100층 1.167e7
    if (s <= HP_CURVE.s2) return Math.round(h1 * Math.pow(HP_CURVE.r2, s - HP_CURVE.s1));
    const h2 = h1 * Math.pow(HP_CURVE.r2, HP_CURVE.s2 - HP_CURVE.s1);   // 200층 1.05e11
    const d = s - HP_CURVE.s2;
    return Math.round(h2 * Math.pow(HP_CURVE.r3, d) * Math.exp(HP_CURVE.a3 * d * (d - 1) / 2));
  }
  function bossHpMul(stage) {
    const s = Math.max(10, stage | 0 || 10);
    return HP_CURVE.bossMin + HP_CURVE.bossAdd / s;
  }
  // ── 🐉✨ 보스 체력 6~8× 레이드감 (PREVIEW 2026-12-26) ──
  //  · 일반 스테이지(10의 배수) 보스 HP = 기존 bossMaxHp 공식 × bossHpBoost(stage)
  //      · 10~60층 ×8 · 61~79층 ×8→×5 완만 감쇠(70층 ×6.5) · 80~100층 ×5 · 110층~ ×1 (변경 0)
  //      · 116층+ A+B안 후반 곡선과 승급 8·9티어(성운 2.15 · 은하 0.08)는 그대로 보호 — 110층부터 배율 1
  //      · 80층 성좌 수호룡 · 실저장(Lv.72 · ATK 86,080 · 성운 ×85.88) 실측: 전투 3.85초 → 16.65초 (격파까지 18.3초) · 보스 공격 4회
  //      · 일반몹(monsterMaxHp) · 성소 96F 골렘(avgHit 게이지) · 던전 4종(avgHit × hits) = 변경 0 · 상수만 곱하므로 1× === 2× 유지
  //  · 승급 시험 보스 HP = 기준 스테이지 보스(bossMaxHp = 위 배율 포함) × hpMul — 1~5티어 hpMul 재조정(기준 층 기준 12~22초), 6~9티어 그대로
  const BOSS_HP_BOOST = { full: 8, mid: 5, fullTo: 60, midFrom: 80, midTo: 100 };
  // web-fix: 첫 보스 벽 완화 — 초반 보스 배율 램프 (10층 ×2.5 → 20층 ×4 → 30층 ×5.5 → 40층 ×7 → 50층~ ×8)
  //  · 10층 보스 HP 358,400 → 112,000. 승급 시험 HP는 promoBossHp에서 기존 배율로 보정해 불변.
  const BOSS_EARLY_BOOST = { 10: 2.5, 20: 4, 30: 5.5, 40: 7 };
  function legacyBossHpBoost(stage) {
    const s = Math.max(10, stage | 0 || 10);
    if (s <= BOSS_HP_BOOST.fullTo) return BOSS_HP_BOOST.full;
    if (s < BOSS_HP_BOOST.midFrom) {
      const k = (s - BOSS_HP_BOOST.fullTo) / (BOSS_HP_BOOST.midFrom - BOSS_HP_BOOST.fullTo);
      return Math.round((BOSS_HP_BOOST.full + (BOSS_HP_BOOST.mid - BOSS_HP_BOOST.full) * k) * 1000) / 1000;
    }
    if (s <= BOSS_HP_BOOST.midTo) return BOSS_HP_BOOST.mid;
    return 1;
  }
  function bossHpBoost(stage) {
    const s = Math.max(10, stage | 0 || 10);
    if (BOSS_EARLY_BOOST[s] != null) return BOSS_EARLY_BOOST[s];
    if (s <= BOSS_HP_BOOST.fullTo) return BOSS_HP_BOOST.full;
    if (s < BOSS_HP_BOOST.midFrom) {
      const k = (s - BOSS_HP_BOOST.fullTo) / (BOSS_HP_BOOST.midFrom - BOSS_HP_BOOST.fullTo);
      return Math.round((BOSS_HP_BOOST.full + (BOSS_HP_BOOST.mid - BOSS_HP_BOOST.full) * k) * 1000) / 1000;
    }
    if (s <= BOSS_HP_BOOST.midTo) return BOSS_HP_BOOST.mid;
    return 1;
  }
  function bossMaxHp(stage) {
    const s = Math.max(10, stage | 0 || 10);
    return Math.round(monsterMaxHp(s) * bossHpMul(s) * bossHpBoost(s));
  }

  // ══════════════════ 👑✨ 승급(전직) 10티어 (PREVIEW 2026-12-25) ══════════════════
  //  · 별먼지 → 새벽별 → 반짝임 → 혜성 → 유성 → 월광 → 일식 → 오로라 → 성운 → 은하
  //  · 11~20티어 확장: PROMO.tiers 배열에 { name, mul, stage, gems, hpMul } 한 줄만 추가하면 끝
  //  · [승급 도전] = 제한 30초 승급 시험 보스 1:1 (던전 스냅샷/복원 · updateAction · 스킬 · AUTO · ⚡2× 그대로 재사용)
  //  · 실패/포기 소모 0 · 성공 시에만 S.promoTier 상승 + gems 1회 지급 + 영구 ATK·HP 배수 즉시 적용(curStats)
  //  · promo-open: 도전 조건에서 스테이지 해금 제거 — 다음 티어는 스테이지와 무관하게 언제든 도전 가능.
  //      tiers[].stage 는 해금 조건이 아니라 시험 보스 HP·테마를 정하는 기준 스테이지로만 남는다 (HP/배율/보상 불변).
  //      대신 권장 전투력(promoRecommendedCp)을 표시하고, 권장 미만이어도 도전은 막지 않는다 (보스 난이도가 자연 조절).
  //  · 보스 HP = 그 기준 스테이지 보스(bossMaxHp(stage)) × hpMul — 기준 스테이지 일반 보스보다 살짝 빡세게
  //  · 🛠️ 2026-12-30 v2.8 감사 핫픽스 — 승급 1~9티어 hpMul 전면 재산정 (치명 2 + 높음 4: v2.1 이후 monsterMaxHp ×3.8~10.3 에 그대로 남아 있던 구 hpMul)
  //      · 기준: 해금 스테이지 표준 빌드(A=16.59) · 30초 시험 타이머 · 틱 시뮬 실측
  //      · v2.7 실측(문제): 실저장급 스킬로 1~7 9~28초(기본 스킬은 2·3티어 사망 · 4~7 초과) · 8 성운 4%만 · 9 은하 4.4%만 (둘 다 시간 초과 = 승급 불가)
  //      · v2.8 목표: 실저장급 스킬 1~9 전부 통과 · 기본 스킬(g1/Lv1)도 1~7 사망·시간초과 없이 30초 안 통과 · 8·9 는 중상위 스킬·장비 성장 후 통과
  //      · 1~7 은 기본 스킬 여유를 기준으로 잡았 — 실저장급 스킬 DPS 가 2.4~5.4× 높아 같은 HP 에서는 8~11초대(전체 t)에 끝난다
  //      · 8 성운: bossMaxHp(200) 9.39e11 × 6.2 = 5.82e12 (실저장급 18.3초 전체 = 전투 ~14.5초 · 최대 스킬 6.1초)
  //      · 9 은하: bossMaxHp(260) 1.365e14 × 0.45 = 6.14e13 (실저장급 17.6초 전체 = 전투 ~13.8초 · 최대 스킬 6.1초)
  const PROMO = {
    dur: 30, label: '승급 시험',
    tiers: [
      { name: '별먼지', mul: 1.0,  stage: 0,   gems: 0,    hpMul: 0 },      // 1 · 기본 시작
      { name: '새벽별', mul: 2.0,  stage: 15,  gems: 10000,  hpMul: 1.6 },    // 2 · 시험 HP 1.17e6 · 기본 21.6~28.0초 · 실저장급 7.9~9.3초
      { name: '반짝임', mul: 3.5,  stage: 25,  gems: 15000,  hpMul: 4.1 },    // 3 · 시험 HP 5.69e6 · 기본 25.1~28.7초 · 실저장급 9.0~10.9초
      { name: '혜성',   mul: 6.0,  stage: 40,  gems: 20000,  hpMul: 6.3 },    // 4 · 시험 HP 2.87e7 · 기본 23.6~26.3초 · 실저장급 7.9~10.6초
      { name: '유성',   mul: 10,   stage: 60,  gems: 30000,  hpMul: 14.5 },   // 5 · 시험 HP 7.56e7 · 기본 25.5~26.7초 · 실저장급 9.3초
      { name: '월광',   mul: 18,   stage: 85,  gems: 40000,  hpMul: 16.3 },   // 6 · 시험 HP 4.34e8 · 기본 26.3~26.7초 · 실저장급 9.2~9.4초
      { name: '일식',   mul: 30,   stage: 115, gems: 50000,  hpMul: 24.1 },   // 7 · 시험 HP 1.66e9 · 기본 26.7초 · 실저장급 9.2~9.3초
      { name: '오로라', mul: 50,   stage: 150, gems: 70000,  hpMul: 23.8 },   // 8 · 시험 HP 3.35e10 · 기본 25.5~26.7초 · 실저장급 9.2~9.4초
      { name: '성운',   mul: 80,   stage: 200, gems: 90000,  hpMul: 6.2 },    // 9 · 시험 HP 5.82e12 · 실저장급 18.3초 전체(전투 ~14.5초) · 최대 스킬 6.1초
      { name: '은하',   mul: 130,  stage: 260, gems: 120000, hpMul: 0.45 },   // 10 · 시험 HP 6.14e13 · 실저장급 17.6초 전체(전투 ~13.8초) · 최대 스킬 6.1초
      // 11 ~ 20 티어 확장 예 (줄만 추가): 초신성 · 성좌 · 별빛 군주 · 창세 …
      // { name: '초신성', mul: 200, stage: 330, gems: 1500, hpMul: 0.05 },
    ],
    bossOrder: ['forest_ent', 'frost_dragon', 'lava_giant', 'constellation_dragon'],
  };
  function promoBossId(tier) {
    const t = PROMO.tiers[tier | 0];
    if (!t || !t.stage) return null;
    // 🐉✨ 4테마 — 해금 스테이지가 속한 테마의 대표 보스 (15층 설원→서리 드래곤 · 25층 화산→용암 거인 · 40층 신전→성좌 수호룡 …)
    const tb = themeBossOf(t.stage);
    if (tb) return tb;
    const arr = (window.V2M && window.V2M.bossOrder && window.V2M.bossOrder.length) ? window.V2M.bossOrder : PROMO.bossOrder;
    const k = Math.floor(t.stage / CFG.BOSS_EVERY) - 1;   // 구 규칙 폴백
    return arr[((k % arr.length) + arr.length) % arr.length];
  }
  function promoBossHp(tier) {
    const t = PROMO.tiers[tier | 0];
    if (!t || !t.stage) return 0;
    // web-fix: 초반 보스 완화(bossHpBoost 램프)가 승급 시험 난이도를 바꾸지 않게 기존 배율로 환산
    const keep = legacyBossHpBoost(t.stage) / bossHpBoost(t.stage);
    return Math.max(1, Math.round(bossMaxHp(t.stage) * keep * (t.hpMul || 1)));
  }
  // web-fix: 권장전투력 단일 산식 — CP 정의와 같은 곳에서 계산 (HUD·보스 힌트·다음 성장 카드 공용)
  //  · CP = ATK × 기대배율(치명·성운) × 공속 + 최대 HP × 0.5  (기존 heroCpNow 식을 combat으로 이동)
  //  · 권장 CP = 보스 HP ÷ 제한시간 × REC_CP_K — v3.2.7 실측 보정 계수 0.45 를 단일 계수로 유지 (web-fix 원안 1.15 는 v3.2.7 에서 이미 과대 판정 → 0.45 로 합침)
  //  · 예상 처치 시간 = 보스 HP ÷ 내 DPS((CP − HP분) × EXPECT_DPS_PER_CP) — 30초 초과면 벽이라는 뜻
  const REC_CP_K = 0.45;             // v3.2.7 BOSS_REC_CP_K 와 같은 값 (app.js 가 이 값을 읽어 간다)
  const EXPECT_DPS_PER_CP = 3.3;     // v3.2.7 실측 DPS/CP ≈ 3.3 (실세이브 STAGE 140 보스 5.25초 클리어) — 권장 CP 에서 예상 ~20초
  function cpFromStats(st) {
    if (!st) return 0;
    const critAdd = (st.crit || 0) * Math.max(0, (st.critMult || 1) - 1);
    const nebAdd = st.nebulaUnlocked ? (st.nebula || 0) * Math.max(0, (st.nebulaMult || 0) - (st.critMult || 1)) : 0;
    return Math.round((st.atk || 0) * (1 + critAdd + nebAdd) * (st.spd || 1) + (st.maxHp || 0) * 0.5);
  }
  function recommendedCp(bossHp, timeLimit) {
    const t = timeLimit > 0 ? timeLimit : CFG.BOSS_TIME_LIMIT;
    return Math.round(Math.max(0, bossHp || 0) / t * REC_CP_K);
  }
  function expectedClearSec(bossHp, st) {
    const dps = Math.max(1, cpFromStats(st) - ((st && st.maxHp) || 0) * 0.5) * EXPECT_DPS_PER_CP; // 스킬 딜 포함 추정 계수 (v3.2.7 실측)
    return Math.max(0, bossHp || 0) / dps;
  }
  // promo-open: 승급 시험 권장 전투력 — 시험 보스 HP 기준, recommendedCp 산식 그대로 (보스 HP ÷ 제한 30초 × REC_CP_K 0.45)
  //  · 표시·경고 전용. 도전 가능 여부를 가르지 않는다.
  function promoRecommendedCp(tier) {
    return recommendedCp(promoBossHp(tier), PROMO.dur);
  }
  // ── 스테이지별 골드 (2026-12-25 리밸런스 · 치명타 확률 Lv.1000 곡선에 맞춤) ──
  //  · 처치 골드 = round(5 × 1.16^(stage-1))  (구 1.09 → 1.16: 스테이지마다 +16% · 보스는 ×8 그대로)
  //  · 스테이지 클리어 골드 = 처치 골드 × 30 (일반 100마리 = 처치 골드 ×100 에 더해지는 명시적 클리어 보상)
  //  · 스테이지 골드 영구 배수 (2026-12-25 · 슬레이어 키우기식 Stage Gold ×N 사다리): 10층마다 +0.2×
  //     1~9층 ×1.0 · 10층 ×1.2 · 20층 ×1.4 · 30층 ×1.6 · 40층 ×1.8 · 50층 ×2.0 · 60층 ×2.2 … (처치·클리어 골드 모두)
  //     1층 5/150 · 10층 23/690 · 20층 118/3,540 · 30층 592/17,760 · 40층 2,938/88,140 (보스 40층 = 23,504 + 88,140)
  function stageGoldMultTenths(stage) { const s = Math.max(1, stage | 0 || 1); return 10 + 2 * Math.floor(s / 10); }
  function stageGoldMult(stage) { return stageGoldMultTenths(stage) / 10; }
  //   · 🔥 2026-12-30 v2.1: 골드 수급 ×3 — 기존 처치 골드(반올림 끝난 정수)를 그대로 3배 (모든 층에서 정확히 ×3)
  //     · clearGold(×30) · 보스 곱(×8) · 던전·방치·던전 일일골드(골드 골드배율)가 전부 이 값에서 파생 → 같이 ×3
  function killGold(stage) {
    const s = Math.max(1, stage | 0 || 1);
    return 30 * Math.round(Math.round(5 * Math.pow(1.16, s - 1)) * stageGoldMultTenths(s) / 10);   // 🆕 v3.7 골드 수급 ×10 (3 → 30)
  }
  function clearGold(stage) {
    const s = Math.max(1, stage | 0 || 1);
    return Math.round(killGold(s) * 30);
  }
  // ── Lv / EXP / SP (2026-12-23) ──
  //  · 처치 EXP: round(15 × 1.09^(stage-1)) · 보스 8배
  //  · 레벨 업: 필요 EXP = 500 × 1.16^(lv-1) · 레벨 1당 기본 공격력 +2 · SP +3 (v3.2.2 — 스테이지 처치 EXP 총량과 맞춰 곡선 교정)
  //  · 성장 SP: 근력(STR) +2% 최종 ATK / 치명(CRI) +5% 치명·성운 배율 / 행운(LUK) +4% 골드
  function expNeed(level) {
    const lv = Math.max(1, level | 0);
    if (lv >= MAX_LEVEL) return MASTERY_NEED;          // 🆕 v3.7 — Lv.1000 이후 = 별빛 숙련도 게이지
    return 20 * lv * lv + 300 * lv;                    // 🆕 v3.7 2차 곡선 (보고서 9)
  }
  function expNeedLegacyV36(level) { return Math.round(500 * Math.pow(1.16, Math.max(1, level | 0) - 1)); }
  // 🛠️ v3.2.4 — 일괄 레벨업 '예정 계산'(순수 함수): 실제 levelUpMax 와 똑같은 while 루프로 expNeed(lv) 를 단계별로 차감한다.
  //   · HUD 미리보기 'Lv.X → Lv.Y 가능!' 와 [일괄] 클릭 결과가 항상 100% 일치 (단일 레벨 비용 나눗셈·반올림·부동소수점 오차 0)
  function levelUpMaxPlan(level, exp, cap) {
    let lv = Math.max(1, level | 0), e = Math.max(0, +exp || 0), count = 0, mastery = 0;
    const lim = cap == null ? 100000 : (cap | 0);
    while (count < lim && lv < MAX_LEVEL && e >= expNeed(lv)) { e -= expNeed(lv); lv += 1; count++; }
    if (lv >= MAX_LEVEL) { const q = Math.floor(e / MASTERY_NEED); if (q > 0) { mastery = q; e -= q * MASTERY_NEED; } }
    return { count: count, level: lv, exp: e, need: expNeed(lv), sp: 3 * count, mastery: mastery };
  }
  // 🆕 v3.7 스테이지 EXP — 보고서 9: 적정 레벨 앵커 보간 · 분당 EXP = expNeed(L)/(1+2×(L/30)^1.4) · 처치당 = 분당/60
  const ADJ_LV = [[1, 3], [10, 28], [15, 45], [25, 75], [40, 120], [60, 180], [85, 260], [115, 360], [150, 480], [200, 610], [260, 750], [320, 880], [400, 1000]];
  function adjLevelOfStage(stage) {
    const s = Math.max(1, stage | 0 || 1), A = ADJ_LV;
    if (s <= A[0][0]) return A[0][1];
    for (let i = 1; i < A.length; i++) {
      if (s <= A[i][0]) {
        const a = A[i - 1], b = A[i];
        return Math.min(MAX_LEVEL, a[1] + (b[1] - a[1]) * ((s - a[0]) / (b[0] - a[0])));
      }
    }
    return MAX_LEVEL;
  }
  function expPerMinAtLv(L) {
    const l = Math.max(1, Math.min(MAX_LEVEL, +L || 1));
    return (20 * l * l + 300 * l) / (1 + 2 * Math.pow(l / 30, 1.4));
  }
  function expPerMinAtStage(stage) { return expPerMinAtLv(adjLevelOfStage(stage)); }
  function killExp(stage) {
    return Math.max(1, Math.round(expPerMinAtStage(stage) / 60));   // 처치당 EXP (60킬/분 기준)
  }

  // ── 스테이지 구성 (Step 2 라이브) ──
  //  일반 스테이지 = 한 종 22마리 연속, 보스 스테이지(10의 배수) = 보스 1마리.
  //  체력·골드는 기존처럼 stage 가 커질수록 오른다 (monsterMaxHp / killGold).
  const NORMAL_FALLBACK = ['slime', 'mushroom', 'bat', 'goblin', 'wolf', 'spider', 'boar', 'skeleton', 'ice_spirit', 'fire_spirit', 'mushroom_king', 'stone_golem'];
  const BOSS_FALLBACK = ['forest_ent', 'frost_dragon', 'lava_giant', 'constellation_dragon'];

  // ══════════════════ 🐉✨ 4테마 대표 보스 · 일반몹 (PREVIEW 2026-12-26 · ZIP17 보스 64F + ZIP18 일반몹 64F) ══════════════════
  //  · 테마 4종: 0 숲(forest) · 1 설원(snow) · 2 화산(volcano) · 3 신전(temple) — 10층마다 순환 (renderer themeIndexForStage 와 같은 식)
  //  · 일반 10층 보스 / 보스 러시 / 승급 시험 보스 = 해당 테마 대표 보스 (walk 8F + attack 8F)
  //  · 각 테마 일반 스테이지 = 해당 테마 일반몹 2종이 한 줄에 섞여 스폰 (walk 4F + 근접 시 주기적 attack 4F)
  //  · 공격 모션의 impact 프레임에서 영웅 피격(플래시·미세 넉백·HP 감소) + 테마별 VFX·화면 진동·효과음
  const THEME_KEYS = ['forest', 'snow', 'volcano', 'temple'];
  const THEME_BY_THEME = { forest: 0, snow: 1, volcano: 2, temple: 3 };
  function themeIndexOf(stage) { const s = Math.max(1, stage | 0 || 1); return Math.floor((s - 1) / 10) % 4; }
  function themeKeyOf(stage) { return THEME_KEYS[themeIndexOf(stage)] || 'forest'; }
  function themeMobsOf(stage) {
    const M = window.V2M || {};
    const arr = (M.themeMobs && M.themeMobs[themeKeyOf(stage)]) || null;
    if (!arr || !arr.length) return null;
    const ok = [];
    for (let i = 0; i < arr.length; i++) if (M.monsters && M.monsters[arr[i]]) ok.push(arr[i]);
    return ok.length ? ok : null;
  }
  // 테마 대표 보스 id — 안전하게 MONSTERS 에 실제로 있는 anim 몬스터일 때만 사용
  function themeBossOf(stage) {
    const M = window.V2M || {};
    const key = themeKeyOf(stage);
    const bid = (M.themeBoss && M.themeBoss[key]) || null;
    if (bid && M.monsters && M.monsters[bid] && M.monsters[bid].anim) return bid;
    return null;
  }
  function themeGlyphOf(stageOrKey) {
    const M = window.V2M || {};
    const key = THEME_BY_THEME[stageOrKey] != null ? stageOrKey : themeKeyOf(stageOrKey);
    return (M.themeGlyph && M.themeGlyph[key]) || '⚠️';
  }
  // walk 8F/4F + attack 8F/4F 모션을 가진 몬스터인지 (96F 골렘·ZIP17 보스·ZIP18 일반몹)
  function hasMotion(def) { return !!(def && def.anim && def.durs && def.anim.walk && def.anim.attack); }
  // 🚶✨ ZIP(31) — 보스 대기 숨쉬기 4F(anim.idle) 보유 여부 · 프레임당 시간(초 · 기본 0.21s · 4F 한 바퀴 0.84s)
  function hasIdle(def) { return !!(def && def.anim && def.anim.idle && def.anim.idle.length); }
  function idleDurOf(def) { return (def && def.durs && def.durs.idle) || 0.21; }
  // 🎬🔥 ZIP(30) 보스 등장 연출 — def.entrance 8F 보유 여부 · durs(ms) → 초 배열과 총합(3.0s)
  function hasEntrance(def) { return !!(def && def.entrance && def.entrance.src && def.entrance.src.length); }
  function introDursOf(def) {
    const E = CFG.BOSS_INTRO;
    const ms = def && def.entrance && def.entrance.durs;
    const arr = (ms && ms.length) ? ms.map(function (v) { return v / 1000; }) : E.durs.slice();
    let sum = 0; for (let i = 0; i < arr.length; i++) sum += arr[i];
    return { arr: arr, total: sum };
  }
  // 등장 연출 중 면역 — 연출 동안 영웅이 먼저 때리거나(이어 가던 스킬·화상 포함) 보스가 먼저 체력을 깎지 않는다
  function introImmune(m) { return !!(m && m.boss && (m.ap && m.ap.on)); }
  function initMotion(m) {
    const def = m && m.def;
    if (!hasMotion(def)) { m.moMode = null; return; }
    m.moMode = 'walk'; m.moT = 0; m.moIdx = 0; m.moAtkT = 0; m.moWait = 0; m.moAtkIdx = -1; m.moStruck = 0;
  }

  function isBossStage(stage) {
    const s = Math.max(1, stage | 0 || 1);
    return s % CFG.BOSS_EVERY === 0;
  }
  // 🚀🌌 일반 스테이지 필요 킬 수 — 층 구간별 가변 (CFG.PACE_BANDS): 1~50 20 · 51~100 35 · 101~150 50 · 151~200 70 · 201+ 100
  function normalsForStage(stage) {
    const s = Math.max(1, stage | 0 || 1);
    const B = CFG.PACE_BANDS || [];
    for (let i = 0; i < B.length; i++) { const b = B[i]; if (s >= b[0] && (b[1] <= 0 || s <= b[1])) return b[2]; }
    return CFG.STAGE_NEED || 100;
  }
  // 처치당 보상(골드·EXP·드랍 확률) 배수 = 100 / N — 줄어든 킬 수만큼 한 마리 값을 올려 스테이지 총량을 구과 정확히 같게 (보스층은 1)
  function paceRewardMul(stage) {
    if (isBossStage(stage)) return 1;
    return 100 / normalsForStage(stage);
  }
  // 이 스테이지에서 처치해야 하는 몬스터 수 — 일반 normalsForStage(stage), 보스 1
  function stageNeed(stage) {
    return isBossStage(stage) ? 1 : normalsForStage(stage);
  }
  // 가로 일렬 간격 — 몬스터 몸통 폭에 비례하되 작은 몹은 23~28px 로 촘촘하게
  //  (슬라임 28.8px → 26 · 버섯 27.6 → 25 · 박쥐 24.8 → 23 · 늑대 34.8 → 32 · 골렘 40 → 36)
  //  390 화면: 앞몹 x≈156 부터 390 까지 9~10마리가 줄 서고, 나머지 12~13마리는 화면 오른쪽 밖에서 줄지어 들어온다.
  function spacingFor(def, scale) {
    const cw = (def.bbox[2] - def.bbox[0] + 1) * scale;
    return Math.round(clamp(cw * 0.88 + 1, 23, 36));
  }
  // 일반 스테이지 순번(0부터) — 보스 스테이지를 건너뛰고 센다: 1..9 → 0..8 · 11..19 → 9..17 · 21..29 → 18..26 …
  function normalStageIndex(stage) {
    const s = Math.max(1, stage | 0 || 1);
    return (s - 1) - Math.floor((s - 1) / CFG.BOSS_EVERY);
  }
  // 스테이지 → 몬스터 종 정보
  //   일반: normalOrder 12종을 순서대로 순환 (14 스테이지부터 다시 슬라임 …)
  //   보스: bossOrder 4종을 순서대로 순환 (10 슬라임 킹 → 20 늑대 왕 → 30 해골 기사 → 40 드래곤 → 50 슬라임 킹 …)
  function stageInfo(stage) {
    const s = Math.max(1, stage | 0 || 1);
    const M = window.V2M || {};
    const boss = isBossStage(s);
    let id;
    let cycle;
    let orderIndex;
    let themeMobs = null;
    if (boss) {
      // 🐉✨ 4테마 대표 보스 (10 숲→고대 엔트 · 20 설원→서리 드래곤 · 30 화산→용암 거인 · 40 신전→성좌 수호룡 …)
      const arr = (M.bossOrder && M.bossOrder.length) ? M.bossOrder : BOSS_FALLBACK;
      const tb = themeBossOf(s);
      if (tb) {
        orderIndex = arr.indexOf(tb); if (orderIndex < 0) orderIndex = themeIndexOf(s);
        id = tb;
      } else {
        const k = Math.floor(s / CFG.BOSS_EVERY) - 1;         // 10 → 0 · 20 → 1 · 30 → 2 · 40 → 3 …
        orderIndex = ((k % arr.length) + arr.length) % arr.length;
        id = arr[orderIndex];
      }
      cycle = Math.floor((Math.floor(s / CFG.BOSS_EVERY) - 1) / arr.length);
    } else {
      // 각 테마 일반 스테이지 — 해당 테마 일반몹 2종이 섞여 스폰 (대표 id = 첫 번째 종)
      themeMobs = themeMobsOf(s);
      if (themeMobs) {
        id = themeMobs[0];
        orderIndex = themeIndexOf(s);
        cycle = Math.floor(normalStageIndex(s) / themeMobs.length);
      } else {
        const arr = (M.normalOrder && M.normalOrder.length) ? M.normalOrder : NORMAL_FALLBACK;
        const n = normalStageIndex(s);
        orderIndex = ((n % arr.length) + arr.length) % arr.length;
        cycle = Math.floor(n / arr.length);
        id = arr[orderIndex];
      }
    }
    const def = (M.monsters && M.monsters[id]) || null;
    const scale = (M.stageScales && M.stageScales[id]) || 0.28;
    let name = def ? def.name : '';
    if (themeMobs) {
      const nm = [];
      for (let i = 0; i < themeMobs.length; i++) { const d = M.monsters[themeMobs[i]]; if (d) nm.push(d.name); }
      if (nm.length) name = nm.join(' · ');
    }
    return {
      stage: s, boss: boss, id: id, ids: themeMobs || null, name: name,
      theme: themeKeyOf(s), themeIndex: themeIndexOf(s),
      scale: scale, need: stageNeed(s),
      cycle: cycle, orderIndex: orderIndex,
    };
  }
  // 스테이지의 몬스터 — 일반: 테마 2종 섞임(ids) · 보스: 테마 대표 보스 1마리 — k 는 호환용으로 받는다
  function waveEntry(stage, k) {
    const info = stageInfo(stage);
    if (!info.id) return null;
    const out = { id: info.id, scale: info.scale, boss: info.boss, theme: info.theme };
    if (!info.boss && info.ids && info.ids.length) {
      const M = window.V2M || {};
      out.ids = info.ids.slice();
      out.scales = info.ids.map(function (id) { return (M.stageScales && M.stageScales[id]) || info.scale; });
    }
    return out;
  }
  // 몬스터 반폭만큼 더 멀리서 교전 — 거대 보스가 영웅을 삼키지 않는다
  function engageGapFor(def, scale) {
    const cw = (def.bbox[2] - def.bbox[0] + 1) * scale;
    return CFG.GAP + Math.max(0, cw / 2 - CFG.GAP_HALF);
  }
  // 🐉☠️ 사망 모션 타이밍 — def.death.durs(ms 배열) → { total: 6프레임 합(초), fade: 페이드아웃(초), frames }
  function deathMetaOf(m) {
    const d = m && m.def && m.def.death;
    if (!d || !d.durs || !d.durs.length) return null;
    let sum = 0;
    for (let i = 0; i < d.durs.length; i++) sum += d.durs[i] / 1000;
    const fade = d.fadeMs != null ? d.fadeMs / 1000 : (CFG.BOSS_DEATH_FADE || 0.3);
    return { total: sum, fade: fade, frames: d.durs.length, durs: d.durs };
  }
  // 🐉📐 보스 자동 클램프(fitBossScale)는 create() 안 — S.field(화면 폭·지면·상단 UI 하단)를 읽는다

  function create(saved) {
    saved = saved || {};
    const lv = { atk: saved.lvAtk | 0, hp: Math.max(0, saved.lvHp | 0), spd: saved.lvSpd | 0, critDmg: saved.lvCritDmg | 0, crit: Math.max(0, Math.min(CRIT_MAX_LV, saved.lvCrit | 0)), nebulaDmg: saved.lvNebulaDmg | 0, nebula: Math.max(0, Math.min(NEBULA_MAX_LV, saved.lvNebula | 0)) };
    const stage0 = Math.max(1, saved.stage | 0 || 1);
    // 🛠️ v3.2.7 (#9) — 보스 실패 후 같은 스테이지 파밍 고정(bossGate)을 세이브(v2.bossGate)에서 복원한다.
    //   · 재접속해도 마릿수를 다 채워도 자동으로 보스에 들어가지 않고 같은 스테이지를 반복하며, [보스 도전] 으로만 재도전
    //   · 유효 조건: 보스층(10의 배수) · from = stage−1 · 세이브의 현재 스테이지 stage0 가 그 파밍층일 때만 (다른 층 세이브의 옛 게이트는 무시)
    const gateInit0 = (function () {
      const g = saved && saved.bossGate;
      if (!g || typeof g !== 'object') return null;
      const gs = g.stage | 0, gf = g.from | 0;
      if (!(gs >= 10) || !isBossStage(gs)) return null;
      if (gf !== gs - 1) return null;
      if (stage0 !== gf) return null;
      return { stage: gs, from: gf };
    })();
    // ── 3부위 장비 초기 상태 — 기존 세이브(v2.weapons · v2.eqWeapon) 를 그대로 살리며 새 24종 체인으로 이관 ──
    //   · 옛 무기 w0_1..w5_1 → normal_1 · rare_1 · hero_1 · legend_1 · myth_1 · constellation_1 (보유 수량 유지)
    //   · 옛 방어구 a0..a5 → a0_1..a5_1 · 반지 r0..r5 → r0_1..r5_1 (ZIP (10) 24종 체인의 T1 · 보유 수량·강화 +N·장착 유지 · T1 기본값은 기존과 동일)
    //   · 방어구·반지: 첫 실행이면 a0_1 · r0_1 (일반 T1) 1개씩 지급 — 3부위가 바로 보인다
    const E3 = window.V2Equip3;
    const EQ0 = (saved && saved.equip3 && typeof saved.equip3 === 'object') ? saved.equip3 : {};
    const initEq = (function () {
      const W_LEG = (E3 && E3.LEGACY_W) || {};
      const AR_LEG = (E3 && E3.LEGACY_AR) || {};
      const weapons = {};
      const raw = (saved && saved.weapons && typeof saved.weapons === 'object') ? saved.weapons : {};
      for (const id in raw) {
        const n = parseInt(raw[id], 10); if (!(n > 0)) continue;
        const nid = W_LEG[id] || id;
        if (E3 && !E3.byId(nid)) continue;
        if (E3 && E3.byId(nid) && E3.byId(nid).cat !== 'weapon') continue;
        weapons[nid] = Math.min(9999, (weapons[nid] | 0) + n);
      }
      if (!Object.keys(weapons).length) weapons[(E3 && E3.DEFAULT_EQ.weapon) || 'normal_1'] = 1;
      let weapon = W_LEG[saved.weapon] || saved.weapon || null;
      if (!weapon || !(weapons[weapon] | 0)) weapon = null;
      if (!weapon) {
        weapon = weapons.normal_1 ? 'normal_1' : null;
        for (const id in weapons) {
          if (!weapon) { weapon = id; continue; }
          const a = E3 ? E3.equipEffect(id, 0) : 0, b = E3 ? E3.equipEffect(weapon, 0) : 0;
          if (a > b) weapon = id;
        }
      }
      const enh = {};
      if (EQ0.enh && typeof EQ0.enh === 'object') {
        for (const id in EQ0.enh) {
          const nid = AR_LEG[id] || id;              // 옛 a0..a5 / r0..r5 강화 +N → 새 _1 체인으로 이관
          if (!E3 || !E3.byId(nid)) continue;
          const e = E3.clampEnh(nid, EQ0.enh[id]); if (e > (enh[nid] | 0)) enh[nid] = e;   // 같은 id 로 겹쳐도 최대값 1개 (재이관 중복 없음)
        }
      }
      const armorOwned = {}, ringOwned = {};
      ['armor', 'ring'].forEach(function (cat) {
        const src = (cat === 'armor' ? EQ0.armorOwned : EQ0.ringOwned);
        const dst = cat === 'armor' ? armorOwned : ringOwned;
        if (src && typeof src === 'object') {
          for (const id in src) {
            const n = parseInt(src[id], 10); if (!(n > 0)) continue;
            const nid = AR_LEG[id] || id;            // 옛 a0..a5 / r0..r5 → a0_1..a5_1 / r0_1..r5_1
            const it = E3 && E3.byId(nid); if (!it || it.cat !== cat) continue;
            dst[nid] = Math.min(9999, (dst[nid] | 0) + n);
          }
        }
        if (!Object.keys(dst).length) dst[E3 ? E3.DEFAULT_EQ[cat] : (cat === 'armor' ? 'a0_1' : 'r0_1')] = 1;
      });
      let armor = AR_LEG[EQ0.armor] || EQ0.armor, ring = AR_LEG[EQ0.ring] || EQ0.ring;
      const pick = function (cat, own, cur) {
        if (cur && (own[cur] | 0) > 0) return cur;
        const def = E3 ? E3.DEFAULT_EQ[cat] : null;
        if (def && (own[def] | 0) > 0) return def;
        for (const id in own) return id;
        return null;
      };
      armor = pick('armor', armorOwned, armor); ring = pick('ring', ringOwned, ring);
      return { weapons: weapons, weapon: weapon, enh: enh, armorOwned: armorOwned, armor: armor, ringOwned: ringOwned, ring: ring };
    })();
    const S = {
      time: 0,
      // 💰 대형 세이브(int32 2.1억 돌파 — 실사용자 v2.gold 27.75억) 오버플로 방지: `| 0` 대신 Math.floor(+n || 0)
      gold: Math.max(0, Math.floor(+saved.gold || 0)),
      gems: Math.max(0, Math.floor(+saved.gems || 0)),   // 💎 별빛 다이아 — 무기 소환 전용 유료 재화 (v2.gems)
      // v3.1 P0 — 최초 클리어 다이아 지급을 마친 최고 층. 구세이브는 이미 도달한 층(현재 stage−1) 이하를 클리어 완료로 안전 초기화
      clearHi: Math.max(readClearHi(), Math.max(0, (Math.max(1, Math.floor(+saved.stage || 1) | 0)) - 1)),
      dust: Math.max(0, Math.floor(+saved.dust || 0)),   // ✨ 별빛 가루 — 장비 72종 강화 전용 재화 (v2.dust · 첫 부팅 500 은 app.js 가 1회 지급)
      // 📜 광고 버프 스크롤 (PREVIEW 2026-12-27 · v2.adScrolls) — { gold, exp, dust: 만료 시각 ms } · 0 = 비활성
      //   · 순수 파밍 보너스 전용 — ATK·HP·치확·치피·성운·공속·스킬 계수 등 전투 스펙에는 절대 쓰지 않는다
      adScrolls: {
        gold: Math.max(0, Math.floor(+((saved.adScrolls || {}).gold) || 0)),
        exp: Math.max(0, Math.floor(+((saved.adScrolls || {}).exp) || 0)),
        dust: Math.max(0, Math.floor(+((saved.adScrolls || {}).dust) || 0)),
      },
      level: Math.max(1, saved.lv | 0 || 1),   // 영웅 레벨 (v2.lv)
      exp: Math.max(0, Math.floor(+saved.exp || 0)),          // 경험치 (v2.exp)
      sp: Math.max(0, saved.sp | 0),            // 성장 스탯포인트 (v2.sp) — LEVEL UP! 마다 +3
      st: { str: Math.max(0, saved.stStr | 0), crit: Math.max(0, saved.stCrit | 0), gold: Math.max(0, saved.stGold | 0) },
      mastery: Math.max(0, saved.mastery | 0),   // 🆕 v3.7 Lv.1000 이후 별빛 숙련도 (v2.mastery)
      kills: Math.max(0, Math.floor(+saved.kills || 0)),
      stage: stage0,
      stageKills: Math.max(0, Math.min(stageNeed(stage0) - 1, Math.floor(+saved.stageKills || 0))),
      lv: lv,
      gender: saved.gender === 'female' ? 'female' : 'male',
      promoTier: Math.max(0, Math.min(PROMO.tiers.length - 1, saved.promoTier | 0)),   // 👑 승급(전직) 티어 0~9 (0=별먼지 · v2.promoTier)
      promo: null,   // 👑 진행 중인 승급 시험 런타임 (null = 없음)
      // ── 3부위 장비 (드로어) — 보유 수량 맵 · 장착 id · 강화 +N 맵 (+ 무기 S.weapons/S.weapon 은 기존 저장 키 그대로) ──
      weapons: initEq.weapons,
      weapon: initEq.weapon,
      enh: initEq.enh,                  // { itemId: +N } — 72종 공통 강화 레벨
      armorOwned: initEq.armorOwned, armor: initEq.armor,
      ringOwned: initEq.ringOwned, ring: initEq.ring,
      // 🔒 장비 잠금 (v3.0 스킬 각성 제물 보호) — { itemId: 1 } · 장착 장비와 함께 각성 제물 선택에서 항상 제외
      lock: (function () { const o = {}; const L = EQ0.lock; if (L && typeof L === 'object') for (const id in L) { if (L[id] && E3 && E3.byId(id)) o[id] = 1; } return o; })(),
      field: { left: 0, w: 390, groundY: 461, vw: 390, vh: 844, uiBottom: 160 },
      hero: {
        x: CFG.HOME_X, state: 'march', frame: 'walk_1',
        angle: walkCarryBase(saved.gender === 'female' ? 'female' : 'male'),
        angFrom: null, angT: 0, angDur: 0, angOut: false,   // 걷기↔질주 전환 각도 이어주기 (BLEND_TO_WALK · BLEND_TO_RUN)
        u: 0, atkT: 0, walkT: 0, hitDone: false, trail: null, holdU: null, gait: null, combo: 0, lsBeat: 0, lsName: null,
        seq: null, f: 0, hitNo: 0, beats: null, beatIdx: 0, beatT: 0,
        dashX: 0, dashV: 0, skillId: null,   // 스킬 대시 오프셋(스프링 복귀) · 시전 중 스킬 id
        enterAng: null,                    // v6: 콤보 첫 비트 진입 시 직전(행군) 각도에서 끌어올리기
        lungeX: 0, lean: 0, sx: 1, sy: 1,  // 묵직한 대검: 몸의 무게 이동(런지 px) · 기울기(도) · 스쿼시/스트레치 (렌더러가 발바닥 피벗으로 적용)
      },
      // ── 통합 스킬 10종×6등급 상태 (자유 6슬롯 + 프리셋 3개) ──
      skills: initS10(saved),                        // { owned, lv, presets[3][8], activePreset, slots[8] } — v2.s10* 4키 (v3.7.2 8칸)
      pb: {},                                        // 버프 런타임 (batk 전장의 기세 · bspd 별빛 가속) — 슬롯에 장착된 동안만 발동
      cd: null,                                      // 남은 쿨타임 (초) — 60종 id 별 (아래에서 채움)
      auto: false,                                   // AUTO 토글 — 장착 6슬롯 중 시전 가능한 스킬을 순서대로 자동 시전
      skill: null,                                   // 진행 중인 스킬 런타임 { id, t, ... }
      evQ: [],                                       // update 밖(탭)에서 시작된 스킬의 이벤트 큐
      punchSeq: null,                                // 스킬 카메라 펀치 시퀀스 (없으면 V3.PUNCH)
      scrollX: 0,        // 누적 스크롤 거리 (px) — 렌더러가 레이어마다 배율을 곱해 쓴다
      scrollV: 0,        // 현재 스크롤 속도 (px/s)
      braking: false,    // 근접 교전 감속 중 — GAP 에 닿을 때까지 다시 가속하지 않는다
      // ── Step 2b: 가로 일렬 배치 ──
      monsters: [],      // 살아 있는 줄 (앞[0] → 뒤[last]) · 최대 LINE_MAX(22)마리
      dying: [],         // 처치되어 사라지는 연출 중인 몬스터 (줄에서 빠져나와 따로 페이드)
      monster: null,     // 호환 별칭 = monsters[0] (보스 HUD·검증 훅이 읽는다)
      spawned: 0,        // 이번 스테이지에서 지금까지 등장시킨 수 (배치 22·22·22·22·12 = 100)
      pauseT: CFG.RESPAWN, // 배치 사이 호흡 카운트다운 (초) — 0 이 되면 다음 배치 출현
      phase: 'battle',   // 'battle' | 'clear' (100마리 클리어 리본 연출 중)
      clearT: 0,         // 클리어 리본 경과 (초)
      hitstop: 0,
      shake: 0,
      hitFlash: 0,
      punch: 0,          // 3타 피니시 카메라 펀치 (CSS px) — renderer 가 장면을 오른쪽으로 민다
      punchT: 0,
      punchOn: false,
      slamY: 0,          // 별빛 심판 수직 카메라 슬램 (CSS px · +면 아래로) — 스프링으로 0 복귀
      slamV: 0,
      // ── JUICE MAX — 마이크로 카메라 줌 펀치 · 방향성 리코일 (1×/2× 모두 age 기반으로 결정적) ──
      camZoom: 1, camZoomPeak: 0, camZoomAge: 0, camZoomTau: 0.085,
      kickAmp: 0, kickDx: 1, kickDy: 0, kickAge: 0, kickDur: 0.24,
      // 🐉✨ 4테마 보스·일반몹 공격 → 영웅 피격 HP (PREVIEW 2026-12-26)
      //  · 영웅 HP = curStats().maxHp (Lv 기본 HP × 방어구 HP% × 반지 증폭%) — HP 하한 1(쓰러짐·리셋 없음) + 항상 회복
      //  · 적 타격은 절대값(영웅 Lv 기본 HP 기준) → 방어구 HP 스탯이 오를수록 한 방에 깎이는 비율이 줄어든다
      heroHp: 0, heroMaxHp: 0, heroHurtT: 0, heroHitT: -99, heroInvulnT: 0, heroHkx: 0, heroHkv: 0,
      heroHitCount: 0, heroLastDmg: 0, heroLastBoss: false,
      // 🤕 ZIP(26) 강한 피격 모션 { on, t, dur, kind } · 반복 넉백 방지 쿨 — 가벼운 피격은 null 유지
      heroHurtAnim: null, heroHurtCd: 0, heroHkSoft: false, heroCastAnim: null,   // heroHkSoft: 강한 피격 넉백은 무른 스프링(k140·c20 ≈ 0.25s 복귀)으로 더 묵직하게
      // 💀 영웅 사망 연출 { on, t, dur, stage, boss } — 1.75s ZIP(23) 6프레임 뒤 그전 스테이지 풀피 복귀
      dead: null,
      // ⏱ 보스 시간 초과·사망 후 파밍 고정 { stage: 보스층, from: 파밍층 } — [보스 도전] 으로만 재도전
      // 🛠️ v3.2.7 (#9) — 세이브(v2.bossGate)에서 복원한 값은 create() 끝 resetBattle() 뒤에 다시 꽂는다(아래 gateInit0)
      bossGate: null,
      // ☀️🌙⭐ 신규 7종 상태 — 보호막(불굴의 보호막) · 흡혈 쿨(별빛 흡혈) · 화상/약화는 몬스터별 m.burn/m.vuln/m.weaken
      shieldHp: 0, shieldMax: 0, shieldDR: 0, shieldBroken: false, shieldAbsorbed: 0,
      leechCd: 0, leechCount: 0, leechTotal: 0,
    };

    // 🆕 v3.8 신규 27종 런타임 — HIT 누적(charge/ready) · BUFF_CD 활성 상태(buffs) · 불사조 부활 쿨 · 패시브 펄스 타이머
    S.s27 = { charge: {}, ready: [], hitTotal: 0, hitCast: 0, buffs: {}, pulse: {}, reviveCd: 0, revives: 0 };

    // 24종 쿨타임 표 — 모든 스킬 id 를 0 으로 초기화
    S.cd = {};
    if (window.V2Skills10) window.V2Skills10.LIST.forEach(function (it) { S.cd[it.id] = 0; });
    initPbRuntime(false);

    function syncFront() { S.monster = S.monsters[0] || null; }

    // ── 3부위 장비 합계 (PREVIEW 2026-12-24) ──
    //   장착 효과 = 기본 + 강화레벨 × step · 보유 효과 = 장착 효과의 정확히 15% (E3.OWNED_RATE — 모든 보유 장비 누적)
    //   atkPct = 장착 무기 + 보유 무기 15% · hpPct = 장착 방어구 + 보유 방어구 15% · ampPct = 장착 반지 + 보유 반지 15%
    function equipTotals() {
      const E = window.V2Equip3;
      const out = { weaponEquip: 0, weaponOwned: 0, weapon: 0, armorEquip: 0, armorOwned: 0, armor: 0, ringEquip: 0, ringOwned: 0, ring: 0 };
      if (!E) return out;
      const enh = function (id) { return S.enh[id] | 0; };
      out.weaponEquip = E.equipEffect(S.weapon, enh(S.weapon));
      out.armorEquip = E.equipEffect(S.armor, enh(S.armor));
      out.ringEquip = E.equipEffect(S.ring, enh(S.ring));
      let wo = 0, ao = 0, ro = 0;
      for (const id in S.weapons) if ((S.weapons[id] | 0) > 0 && E.byId(id)) wo += E.ownedEffect(id, enh(id));
      for (const id in S.armorOwned) if ((S.armorOwned[id] | 0) > 0 && E.byId(id)) ao += E.ownedEffect(id, enh(id));
      for (const id in S.ringOwned) if ((S.ringOwned[id] | 0) > 0 && E.byId(id)) ro += E.ownedEffect(id, enh(id));
      out.weaponOwned = round1(wo); out.armorOwned = round1(ao); out.ringOwned = round1(ro);
      out.weapon = round1(out.weaponEquip + out.weaponOwned);
      out.armor = round1(out.armorEquip + out.armorOwned);
      out.ring = round1(out.ringEquip + out.ringOwned);
      return out;
    }
    // 현재 장착 무기의 총 공격력 % 보너스 (장착 무기 장착효과 + 보유 무기 15% 누적)
    function weaponPct() { return equipTotals().weapon; }
    function curMods() {
      const t = equipTotals();
      return { heroLv: S.level, stStr: S.st.str, stCrit: S.st.crit, stGold: S.st.gold, hpPct: t.armor, ampPct: t.ring, mastery: S.mastery | 0 };
    }
    function promoMul(tier) { const t = PROMO.tiers[tier == null ? S.promoTier : (tier | 0)]; return t ? t.mul : 1; }
    // 👑 영구 승급 배수 — 공격력·최대 HP 에 같은 배수(×1.0~×130)를 적용. 모든 피해·HP 표시가 curStats 를 타므로 즉시 반영된다
    function applyPromo(st) {
      const m = promoMul();
      if (m !== 1) { st.atk = Math.max(1, Math.round(st.atk * m)); st.maxHp = Math.max(1, Math.round(st.maxHp * m)); }
      st.promoMul = m; st.promoTier = S.promoTier; st.promoName = PROMO.tiers[S.promoTier].name;
      return st;
    }
    function curStats() { return applyPromo(stats(S.lv, equipTotals().weapon, curMods())); }
    // 강화 미리보기용 — 현재 stats() 와 '완전히 같은 공식'(장비 + 스킬 패시브·버프 적용)으로 레벨 배열만 바꿔 계산
    //   · 치명타 공격력 미리보기에 성좌의 집념(critMult 배율)이 빠져 "364% → 270%" 로 보이던 버그 수정
    //   · 공격력 미리보기에는 전장의 기세(현재 버프 배율)가 빠져 있었던 것도 같이 통일
    function statsWithLv(lvOverride) { return applyS10Stats(applyPromo(stats(lvOverride, equipTotals().weapon, curMods()))); }

    // ── 통합 스킬 10종 — 장착 6슬롯 효과 (버프 오라 · 상시 패시브 · 공속 2.5× 상한) ──
    function equippedSkillId(family) {
      for (let i = 0; i < S.skills.slots.length; i++) {
        const id = S.skills.slots[i];
        if (id && String(id).slice(0, id.lastIndexOf('_')) === family) return id;
      }
      return null;
    }
    function equippedPct(family) {
      const D = window.V2Skills10, id = equippedSkillId(family);
      if (!D || !id) return 0;
      return D.pct(id, S.skills.lv[id] || 1);
    }
    function initPbRuntime(keepTime) {
      const D = window.V2Skills10;
      PB_FAM_ORDER.forEach(function (fam) {
        const id = D ? equippedSkillId(PB_FAMILY[fam]) : null;
        const it = (D && id) ? D.byId(id) : null;
        const prev = S.pb[fam];
        const pb = prev || { acc: 0, active: true, onT: 0 };
        const prevId = pb.id || null;
        if (!it) { pb.id = null; pb.grade = 0; pb.pct = 0; pb.dr = 0; pb.cycle = 0; pb.dur = 0; pb.active = false; pb.onT = 0; pb.left = 0; pb.granted = false; }
        else {
          pb.id = id; pb.grade = it.grade;
          pb.pct = D.pct(id, S.skills.lv[id] || 1);
          if (fam === 'shield') pb.dr = Math.min(D.SHIELD_DR_CAP || 50, +(it.dr * D.pctMul(S.skills.lv[id] || 1)).toFixed(1));
          pb.cycle = it.cycle; pb.dur = it.dur;
          if (!keepTime) { pb.acc = 0; pb.onT = 0; pb.active = true; }
          if (pb.active) { pb.onT = Math.min(pb.onT, pb.dur); pb.left = Math.max(0, pb.dur - pb.onT); }
          else pb.left = 0;
          if (prevId !== id || !keepTime) pb.granted = false;   // 보호막 재지급 트리거
        }
        S.pb[fam] = pb;
      });
      if (!keepTime) { S.shieldHp = 0; S.shieldMax = 0; S.shieldDR = 0; S.shieldBroken = false; }
      initS27Runtime(keepTime);   // 🆕 v3.8 — 장착 변경 시 HIT 누적칸·BUFF_CD 버프·패시브 펄스 타이머 동기화
    }
    // 🆕 v3.8 신규 27종 런타임 동기화 — 장착 슬롯 기준
    //   · HIT: 장착된 HIT 스킬마다 평타 적중 카운트 charge[id] (0..hitNeed) · ready 큐에 들어가면 다음 빈 틈에 자동 시전
    //   · BUFF_CD: 기존 버프 3종(S.pb)과 같은 주기(cycle) / 지속(dur) 구조를 id 별로 따로 관리(S.s27.buffs)
    //   · PASSIVE: 펄스 타이머(S.s27.pulse[id]) — 일정 간격마다 영웅 위에 시트를 살짝 띄워요(연출 전용)
    function initS27Runtime(keepTime) {
      const D = window.V2Skills10, rt = S.s27;
      if (!rt || !D) return;
      const eq = {};
      for (let i = 0; i < S.skills.slots.length; i++) { const id = S.skills.slots[i]; if (id && (S.skills.owned[id] | 0) > 0) eq[id] = true; }
      for (const id in rt.buffs) if (!eq[id]) delete rt.buffs[id];
      for (const id in rt.charge) if (!eq[id]) { delete rt.charge[id]; }
      for (const id in rt.pulse) if (!eq[id]) delete rt.pulse[id];
      rt.ready = rt.ready.filter(function (id) { return !!eq[id]; });
      for (const id in eq) {
        const it = D.byId(id);
        if (!it || !it.s27) continue;
        const lv = Math.max(1, Math.min(D.LV_MAX, (S.skills.lv[id] | 0) || 1));
        if (it.trigger === 'HIT') { if (!(id in rt.charge)) rt.charge[id] = 0; }
        else if (it.trigger === 'BUFF_CD') {
          let bt = rt.buffs[id];
          if (!bt) bt = rt.buffs[id] = { acc: 0, active: true, onT: 0, left: it.dur, granted: true };
          bt.id = id; bt.grade = it.grade; bt.cycle = it.cycle; bt.dur = it.dur; bt.pct = D.pct(id, lv);
          bt.v2 = it.v2 != null ? +(it.v2 * D.pctMul(lv)).toFixed(1) : 0; bt.stat = it.stat;
          if (!keepTime) { bt.acc = 0; bt.onT = 0; bt.active = true; bt.left = it.dur; }
        } else if (it.trigger === 'PASSIVE') {
          if (!(id in rt.pulse)) rt.pulse[id] = 1.5;   // 장착 직후 1.5s 뒤 첫 펄스
        }
      }
    }
    // 🆕 v3.8 — BUFF_CD 주기 버프 + 패시브 펄스 타이머 진행 (updatePassives 끝에서 호출 · dt 누적만 사용)
    function updateS27Buffs(dt, ev) {
      if (!(dt > 0)) return;
      const rt = S.s27, D = window.V2Skills10;
      if (!rt || !D) return;
      if (rt.reviveCd > 0) rt.reviveCd = Math.max(0, rt.reviveCd - dt);
      for (const id in rt.buffs) {
        const bt = rt.buffs[id];
        bt.acc += dt;
        if (bt.active) {
          bt.onT += dt;
          if (bt.onT >= bt.dur) { bt.active = false; bt.onT = bt.dur; bt.left = 0; ev.push({ type: 's27BuffOff', id: id }); }
          else bt.left = bt.dur - bt.onT;
        }
        let guard = 0;
        while (bt.acc >= bt.cycle && guard++ < 8) {
          bt.acc -= bt.cycle; bt.active = true; bt.onT = 0; bt.left = bt.dur;
          ev.push({ type: 's27BuffOn', id: id, grade: bt.grade, pct: bt.pct, v2: bt.v2, dur: bt.dur, cycle: bt.cycle });
        }
      }
      for (const id in rt.pulse) {
        const it = D.byId(id); if (!it) continue;
        rt.pulse[id] += dt;
        const every = (it.s27fx && it.s27fx.pulse) || 10;
        if (rt.pulse[id] >= every) { rt.pulse[id] = 0; ev.push({ type: 's27Pulse', id: id, x: S.hero.x, alpha: (it.s27fx && it.s27fx.alpha) || 1 }); }
      }
    }
    // 🆕 v3.8 — 신규 27종 버프·패시브 계수 (활성 BUFF_CD + 장착 PASSIVE) — applyS10Stats 가 매 틱 호출
    function s27Mods() {
      const D = window.V2Skills10;
      const out = { atk: 0, spd: 0, critP: 0, dr: 0, critDmg: 0, skill: 0, regen: 0, gold: 0, revive: 0, phoenix: null };
      if (!D || !S27 || !S.s27) return out;
      const lvOf = function (id) { return Math.max(1, Math.min(D.LV_MAX, (S.skills.lv[id] | 0) || 1)); };
      for (const id in S.s27.buffs) {
        const bt = S.s27.buffs[id]; if (!bt.active) continue;
        const it = D.byId(id); if (!it) continue;
        const v = D.pct(id, lvOf(id));
        const v2 = it.v2 != null ? +(it.v2 * D.pctMul(lvOf(id))).toFixed(1) : 0;
        if (it.stat === 'ATK') out.atk += v;
        else if (it.stat === 'DR') out.dr += v;
        else if (it.stat === 'SPD') out.spd += v;
        else if (it.stat === 'ATKCRIT') { out.atk += v; out.critDmg += v2; }
      }
      for (let i = 0; i < S.skills.slots.length; i++) {
        const id = S.skills.slots[i]; if (!id) continue;
        const it = D.byId(id); if (!it || !it.s27 || it.trigger !== 'PASSIVE') continue;
        const v = D.pct(id, lvOf(id));
        const v2 = it.v2 != null ? +(it.v2 * D.pctMul(lvOf(id))).toFixed(1) : 0;
        if (it.stat === 'CRITDR') { out.critP += v; out.dr += v2; }
        else if (it.stat === 'SPD') out.spd += v;
        else if (it.stat === 'SKILLDMG') out.skill += v;
        else if (it.stat === 'PHOENIX') { out.regen += v; out.revive = Math.max(out.revive, v2); out.phoenix = id; }
      }
      return out;
    }
    function buffAtkMul() { const pb = S.pb.batk; return (pb && pb.active && pb.pct > 0) ? 1 + pb.pct / 100 : 1; }
    function buffSpdMul() { const pb = S.pb.bspd; return (pb && pb.active && pb.pct > 0) ? 1 + pb.pct / 100 : 1; }
    // 전장의 기세(공격력) · 별빛 가속(공속, 하드 상한 2.5×) · 성좌의 집념(치명타 공격력) · 황금 수확(골드·경험치)
    function applyS10Stats(st) {
      const D = window.V2Skills10;
      const am = buffAtkMul(); if (am !== 1) st.atk = Math.max(1, Math.round(st.atk * am));
      const sm = buffSpdMul();
      st.spd = Math.min(D ? D.SPD_CAP : 2.5, sm);
      const cp = equippedPct('constellation_tenacity');
      if (cp > 0) {
        // 성좌의 집념 = '치명타 공격력 +X%' — 치명타 배율과 성운 배율(치명 위 추가 배수) 양쪽에 똑같이 곱한다 (2026-12-26 C1)
        const tc = 1 + cp / 100;
        st.critMult = Math.round(st.critMult * tc * 100) / 100;
        st.nebulaMult = Math.round(st.nebulaMult * tc * 100) / 100;
      }
      const gp = equippedPct('golden_harvest');
      // 🆕 v3.7 — 행운 SP: 골드 +1.0%×유효 · EXP +0.25%×유효(최대 +50%) · 황금 수확 합산
      st.goldPct = Math.round((effSP(S.st.gold | 0) + gp) * 10) / 10;
      st.expPct = Math.round((Math.min(50, 0.25 * effSP(S.st.gold | 0)) + gp) * 10) / 10;
      st.buffAtk = am; st.buffSpd = sm; st.critDmgPct = cp; st.harvestPct = gp; st.spdCap = D ? D.SPD_CAP : 2.5;
      // 🆕 v3.8 — 신규 27종 BUFF_CD·PASSIVE 실반영: ATK↑(sun_wrath·dark_pact) · SPD↑(storm_blessing·thunder_step) · 치확↑(winter_heart)
      //   · 받는 피해 ↓(moon_veil·winter_heart → st.dr27 · enemyStrike) · 치피↑(dark_pact) · 스킬 피해↑(celestial_resonance · skillDamage)
      //   · HP 재생·부활(phoenix_wing → heroVitals·update) · 골드↑(해당 없음 · 0)
      const m27 = (S27 && S.s27) ? s27Mods() : null;
      if (m27) {
        if (m27.atk) st.atk = Math.max(1, Math.round(st.atk * (1 + m27.atk / 100)));
        if (m27.spd) st.spd = Math.min(D ? D.SPD_CAP : 2.5, st.spd * (1 + m27.spd / 100));
        if (m27.critP) st.crit = Math.min(1, st.crit + m27.critP / 100);
        if (m27.critDmg) { const tc27 = 1 + m27.critDmg / 100; st.critMult = Math.round(st.critMult * tc27 * 100) / 100; st.nebulaMult = Math.round(st.nebulaMult * tc27 * 100) / 100; }
        st.dr27 = Math.min(60, +(m27.dr || 0).toFixed(1));
        st.skillDmgPct = +(m27.skill || 0).toFixed(1);
        st.regen27 = (m27.regen || 0) / 100;
        st.revivePct = m27.revive || 0;
        st.s27 = m27;
      } else { st.dr27 = 0; st.skillDmgPct = 0; st.regen27 = 0; st.revivePct = 0; }
      return st;
    }
    function updatePassives(dt, ev, st) {
      if (!(dt > 0)) return;
      for (let i = 0; i < PB_FAM_ORDER.length; i++) {
        const fam = PB_FAM_ORDER[i], pb = S.pb[fam];
        if (!pb || !pb.id || !(pb.cycle > 0)) continue;
        pb.acc += dt;
        if (pb.active) {
          pb.onT += dt;
          if (pb.onT >= pb.dur) { pb.active = false; pb.onT = pb.dur; pb.left = 0; ev.push({ type: 'buffOff', fam: fam, id: pb.id }); }
          else pb.left = pb.dur - pb.onT;
        }
        let guard = 0;
        while (pb.acc >= pb.cycle && guard++ < 8) {
          pb.acc -= pb.cycle;
          pb.active = true; pb.onT = 0; pb.left = pb.dur;
          // 🪄 버프(전장의 기세·별빛 가속) 발동 순간 — 행군 중이고 다른 시전/사망이 아니면 시전 4F 재생
          if ((fam === 'batk' || fam === 'bspd') && S.hero && S.hero.state === 'march' && !S.skill && !(S.dead && S.dead.on) && !(S.heroCastAnim && S.heroCastAnim.on)) startHeroCast(fam, CFG.HERO_CAST.dur);
          ev.push({ type: 'buffOn', fam: fam, id: pb.id, grade: pb.grade, pct: pb.pct, dur: pb.dur, cycle: pb.cycle, retrigger: true });
        }
      }
      // ⑭ 불굴의 보호막 — 활성 동안 최대 HP × shield% 보호막 지급 · 받는 피해 감소(dr) / 꺼지거나 깨지면 해제
      const pbs = S.pb.shield;
      if (pbs) {
        const want = !!(pbs.id && pbs.active && pbs.pct > 0);
        if (want) {
          const mx = Math.max(1, Math.round(st && st.maxHp ? st.maxHp : 100));
          const sm = Math.max(1, Math.round(mx * pbs.pct / 100));
          if (!pbs.granted) {
            pbs.granted = true; pbs.grantedMax = sm;
            S.shieldMax = sm; S.shieldHp = sm; S.shieldDR = pbs.dr || 0; S.shieldBroken = false;
            ev.push({ type: 'shieldOn', id: pbs.id, hp: sm, maxHp: mx, pct: pbs.pct, dr: pbs.dr || 0, dur: pbs.dur });
          } else {
            // 최대 HP 가 바뀌면(레벨업·장비) 비율 유지로 보호막 재계산
            if (sm !== pbs.grantedMax) {
              const ratio = S.shieldMax > 0 ? Math.max(0, Math.min(1, S.shieldHp / S.shieldMax)) : 1;
              S.shieldMax = sm; S.shieldHp = Math.round(sm * ratio); pbs.grantedMax = sm;
            }
            S.shieldDR = pbs.dr || 0;
          }
        } else if (pbs.granted) {
          const broken = !!S.shieldBroken || (S.shieldHp || 0) <= 0.5;
          const had = S.shieldMax || 0;
          pbs.granted = false;
          S.shieldHp = 0; S.shieldMax = 0; S.shieldDR = 0;
          ev.push({ type: 'shieldOff', id: pbs.id, broken: broken, had: had });
          S.shieldBroken = false;
        }
      } else if (S.shieldHp > 0) { S.shieldHp = 0; S.shieldMax = 0; S.shieldDR = 0; }
      updateS27Buffs(dt, ev);   // 🆕 v3.8 — 신규 27종 BUFF_CD 주기 버프·불사조 부활 쿨·패시브 펄스
    }

    // ── 신규 7종 몬스터 상태 — 화상(burn) · 받는 피해 증가(vuln) · 약화(weaken) ──
    //  · 전부 게임 틱(dt) 누적 + 적용 시점 확정 수치 → 1× === 2× 결정성 유지 (Math.random 미사용)
    function tickBurn(m, st, ev) {
      const b = m.burn; if (!b || !(m.hp > 0)) return;
      if (introImmune(m)) return;                      // 🎬🔥 등장 연출 중에는 화상 피해도 들어가지 않는다
      const dmg = b.perTick;
      m.hp = Math.max(0, m.hp - dmg);
      trackDustDamage(dmg);
      m.flash = 0.06; m.flashA = 0.20; m.hurtT = 0.08; m.crit = false;
      const D = window.V2Skills10, it = D ? D.byId(b.id) : null;
      b.wave = (b.wave || 0) + 1;
      ev.push({ type: 'skillHit', id: b.id, family: 'sun_spear', grade: it ? it.grade : 4, dot: true,
        dmg: dmg, crit: false, nebula: false, elem: 'sun', defElem: (m.elem || (m.def && m.def.elem) || null), elemMul: 1, weak: false, resist: false,
        debuff: 0, vuln: 0, weaken: 0, x: m.x, m: m, idx: 0, j: 0, first: false, wave: b.wave, fin: false, numKind: 'g4' });
      if (m.hp <= 0) killMonster(ev, m, { crit: false, nebula: false, skill: b.id, dot: true });
    }
    function updateStatuses(dt, st, ev) {
      if (!(dt > 0)) return;
      if (S.leechCd > 0) S.leechCd = Math.max(0, S.leechCd - dt);   // ⑯ 별빛 흡혈 발동 간격(0.75s) 진행
      for (let i = S.monsters.length - 1; i >= 0; i--) {
        const m = S.monsters[i]; if (!m) continue;
        if (m.vuln && m.vuln.left > 0) { m.vuln.left = Math.round((m.vuln.left - dt) * 10000) / 10000; if (m.vuln.left <= 0) { ev.push({ type: 'debuffEnd', id: m.vuln.id, debuff: 'vuln', x: m.x }); m.vuln = null; } }
        if (m.weaken && m.weaken.left > 0) { m.weaken.left = Math.round((m.weaken.left - dt) * 10000) / 10000; if (m.weaken.left <= 0) { ev.push({ type: 'debuffEnd', id: m.weaken.id, debuff: 'weaken', x: m.x }); m.weaken = null; } }
        if (m.burn && m.burn.left > 0) {
          m.burn.left = Math.round((m.burn.left - dt) * 10000) / 10000; m.burn.tickT -= dt;
          let guard = 0;
          while (m.burn && m.burn.tickT <= 1e-9 && guard++ < 6 && m.hp > 0) { m.burn.tickT += m.burn.tick; tickBurn(m, st, ev); if (!(m.hp > 0)) break; }
          if (m.burn && m.hp > 0 && m.burn.left <= 0) { ev.push({ type: 'debuffEnd', id: m.burn.id, debuff: 'burn', x: m.x }); m.burn = null; }
        }
      }
    }
    // ⑯ 별빛 흡혈 — 아무 타격(평타·스킬)이나 적중하면 0.75s 간격으로 최대 HP × pct% 회복
    function tryLifesteal(st, ev, m) {
      const D = window.V2Skills10;
      if (!D) return 0;
      const id = equippedSkillId('star_lifesteal');
      if (!id) return 0;
      if (S.leechCd > 0) return 0;
      const it = D.byId(id);
      const pct = D.pct(id, S.skills.lv[id] || 1);
      const mx = Math.max(1, S.heroMaxHp || (st && st.maxHp) || 100);
      const before = S.heroHp || mx;
      const icd = (it && it.leechIcd) || 0.75;
      const capHeal = Math.max(1, Math.round(mx * (D.LEECH_PER_SEC_CAP || 1.5) / 100 * icd));   // 초당 회복 상한 1.5%/초
      const heal = Math.min(capHeal, Math.max(1, Math.round(mx * pct / 100)));
      const after = Math.min(mx, before + heal);
      const gain = Math.max(0, Math.round((after - before) * 10) / 10);
      S.heroHp = after;
      S.leechCd = icd;
      S.leechCount = (S.leechCount || 0) + 1;
      S.leechTotal = Math.round(((S.leechTotal || 0) + gain) * 10) / 10;
      ev.push({ type: 'lifesteal', id: id, heal: heal, gain: gain, pct: pct, hp: Math.round(S.heroHp * 10) / 10, maxHp: mx, x: S.hero.x });
      return gain;
    }
    // 처치 골드 — 행운(LUK) +4%/pt · 황금 수확 +25~120%
    function goldGain(stage, boss) {
      // 🚀🌌 쾌속 곡선: 처치당 골드 × paceRewardMul(stage) — 스테이지 총량은 100마리 시절과 동일
      const base = killGold(stage) * (boss ? CFG.BOSS_GOLD_MUL : 1) * paceRewardMul(stage);
      const hp = equippedPct('golden_harvest');
      // 🆕 v3.7 — 행운 SP: 골드 +1.0%×유효 포인트 (보고서 9)
      return Math.round(base * (1 + 0.01 * effSP(S.st.gold | 0)) * (1 + hp / 100));
    }
    function expGain(stage, boss) {
      // 🆕 v3.7 — 일반 처치 = killExp(분당 EXP÷60) · 보스 = 일반 스테이지 총량의 BOSS_EXP_SHARE(40%) (보고서 9: 8% → 30~50%)
      if (boss) return Math.max(1, Math.round(killExp(stage) * normalsForStage(stage) * (CFG.BOSS_EXP_SHARE == null ? 0.4 : CFG.BOSS_EXP_SHARE)));
      return killExp(stage);
    }
    // 🆕 v3.7 EXP 부스트 — 황금 수확 + 스크롤 합산 상한 +100% · 행운 SP EXP +0.25%×유효(최대 +50%)
    function expMul(withScroll) {
      const hp = equippedPct('golden_harvest');
      const sc = (withScroll && adScrollMul('exp') > 1) ? 100 : 0;
      const boost = Math.min(100, hp + sc);
      const luck = Math.min(50, 0.25 * effSP(S.st.gold | 0));
      return 1 + (boost + luck) / 100;
    }
    // ── 📜 광고 버프 스크롤 (PREVIEW 2026-12-27) — 순수 파밍 보너스 (전투 스펙 영향 0) ──
    //   · S.adScrolls = { gold, exp, dust: 만료 시각 ms } · 남은 시간 > 0 이면 해당 재화 획득 ×2.0
    //   · 남은 시간은 expiryMs − Date.now() 실시간 계산 (새로고침·재접속에도 정확히 유지/차감)
    //   · 아래 adScrollMul 은 '실제 획득 지점'(처치·클리어·던전 정산·성소 정산)에만 곱한다
    //     → goldGain / expGain 자체는 그대로라 방치·오프라인 보상(offlineRates)은 미적용
    const AD_SCROLL = { DUR_MS: 20 * 60 * 1000, MAX_MS: 60 * 60 * 1000, MUL: 2.0 };
    function adScrollMul(kind) {
      const a = S.adScrolls;
      if (!a) return 1;
      const expMs = +a[kind] || 0;
      return expMs > Date.now() ? AD_SCROLL.MUL : 1;
    }
    function adScrollRemain(kind, nowMs) {
      const expMs = +((S.adScrolls || {})[kind] || 0);
      return Math.max(0, Math.floor((expMs - (nowMs == null ? Date.now() : nowMs)) / 1000));
    }
    // ── LEVEL UP! (exp >= expNeed) — 레벨 +1 · SP +3 · 기본 공격력 +2 (stats) ──
    function levelUp() {
      if (S.level >= MAX_LEVEL) {
        // 🆕 v3.7 — Lv.1000 이후 별빛 숙련도 전환 (Lv.999→1000 필요 EXP = 20,259,720 마다 숙련도 +1)
        const needM = MASTERY_NEED;
        if (S.exp < needM) return { ok: false, reason: 'exp', level: S.level, exp: S.exp, need: needM, sp: S.sp, mastery: S.mastery | 0 };
        const q = Math.floor(S.exp / needM);
        S.exp -= q * needM; S.mastery = (S.mastery | 0) + q;
        return { ok: true, level: S.level, exp: S.exp, need: needM, sp: S.sp, gained: 0, mastery: S.mastery, masteryGain: q };
      }
      const need = expNeed(S.level);
      if (S.exp < need) return { ok: false, reason: 'exp', level: S.level, exp: S.exp, need: need, sp: S.sp };
      S.exp -= need;
      S.level += 1;
      S.sp += 3;
      return { ok: true, level: S.level, exp: S.exp, need: expNeed(S.level), sp: S.sp, gained: 3, mastery: S.mastery | 0 };
    }
    // 🛠️ v3.2 — 일괄 레벨업: 쌓인 경험치로 가능한 만큼 한 번에 레벨업 (1클릭 1레벨 적체 해소)
    // 🛠️ v3.2.4 — 계산을 levelUpMaxPlan 한 곳으로 통일 (HUD 미리보기와 100% 동일한 단계별 차감 루프)
    function levelUpMax() {
      const p = levelUpMaxPlan(S.level, S.exp);
      if (p.count <= 0 && !(p.mastery > 0)) return { ok: false, reason: 'exp', count: 0, level: S.level, exp: S.exp, need: expNeed(S.level), sp: S.sp };
      S.level = p.level; S.exp = p.exp; S.sp += 3 * p.count; S.mastery = (S.mastery | 0) + (p.mastery | 0);
      return { ok: true, count: p.count, level: S.level, exp: S.exp, need: expNeed(S.level), sp: S.sp, gained: 3 * p.count, mastery: S.mastery, masteryGain: p.mastery | 0 };
    }
    const SP_KEYS = { stStr: 'str', stCrit: 'crit', stGold: 'gold' };
    function spendSP(key) {
      const k = SP_KEYS[key];
      if (!k) return { ok: false, reason: 'key' };
      if (S.sp < 1) return { ok: false, reason: 'sp', sp: S.sp };
      S.sp -= 1; S.st[k] = (S.st[k] | 0) + 1;
      return { ok: true, key: key, sp: S.sp, val: S.st[k] };
    }
    function resetSP() {
      const refund = (S.st.str | 0) + (S.st.crit | 0) + (S.st.gold | 0);
      if (refund <= 0) return { ok: false, reason: 'none', refund: 0, sp: S.sp };
      S.sp += refund; S.st.str = 0; S.st.crit = 0; S.st.gold = 0;
      return { ok: true, refund: refund, sp: S.sp };
    }

    // ══════════════════ 3부위 장비 (PREVIEW 2026-12-24) — 무기 · 방어구 · 반지 ══════════════════
    //  · 보유 맵/장착 id: 무기 = S.weapons / S.weapon (기존 키) · 방어구 = S.armorOwned / S.armor · 반지 = S.ringOwned / S.ring
    //  · 강화 +N = S.enh[id] (72종 공통) · 재화 = ✨ 별빛 가루 S.dust (CFG.EQUIP_ENHANCE_COST.currency = 'dust') — 골드 변화 0
    function ownedMapOf(cat) { return cat === 'armor' ? S.armorOwned : cat === 'ring' ? S.ringOwned : S.weapons; }
    function equipKeyOf(cat) { return cat === 'armor' ? 'armor' : cat === 'ring' ? 'ring' : 'weapon'; }
    function equipEnhanceCost(id, enh) {
      const E = window.V2Equip3;
      if (!E || !E.byId(id) || !E.enhanceCost) return 0;
      // 비용 곡선의 단일 진실 원천 = data/equip3.js enhanceCost (구간 배율 ENH_BANDS) — 여기서 다시 계산하지 않는다 (오차 0)
      return E.enhanceCost(id, enh);
    }
    // ✨ 등급별 강화 상한 — 장비 상세·토스트·차단이 전부 이 함수 하나를 쓴다 (무기 각성은 extraCap 만 더하면 된다)
    function equipMaxEnh(id, extraCap) {
      const E = window.V2Equip3;
      if (!E || !E.maxEnhOf) return 0;
      return E.maxEnhOf(id, extraCap);
    }

    // 장착 — 보유(n>0)한 장비만 · 무기/방어구/반지 각 1슬롯 (이전 장비는 해제되지만 '보유 효과 15%'는 그대로 남는다)
    function equipItem(id) {
      const E = window.V2Equip3;
      const it = E && E.byId(id);
      if (!it) return { ok: false, reason: 'unknown' };
      const own = ownedMapOf(it.cat), key = equipKeyOf(it.cat);
      if (!((own[id] | 0) > 0)) return { ok: false, reason: 'locked', id: id, cat: it.cat };
      if (S[key] === id) return { ok: false, reason: 'same', id: id, cat: it.cat };
      S[key] = id;
      const t = equipTotals();
      return { ok: true, id: id, cat: it.cat, equip: E.equipEffect(id, S.enh[id] | 0), owned: E.ownedEffect(id, S.enh[id] | 0),
               atkPct: t.weapon, hpPct: t.armor, ampPct: t.ring };
    }
    function equipWeapon(id) {
      const it = window.V2Equip3 && window.V2Equip3.byId(id);
      if (!it || it.cat !== 'weapon') return { ok: false, reason: 'unknown' };
      return equipItem(id);
    }

    // 강화 (+1) — ✨ 별빛 가루 소모 · 장착 효과 = 기본 + N×step (보유 효과 15% 도 함께 오른다) · 골드 변화 0
    function enhanceItem(id) {
      const E = window.V2Equip3;
      const it = E && E.byId(id);
      if (!it) return { ok: false, reason: 'unknown' };
      const own = ownedMapOf(it.cat);
      if (!((own[id] | 0) > 0)) return { ok: false, reason: 'locked', id: id };
      const enh = E.clampEnh(id, S.enh[id] | 0);
      const maxEnh = equipMaxEnh(id);
      if (enh >= maxEnh) return { ok: false, reason: 'max', id: id, enh: enh, maxEnh: maxEnh };
      const cost = equipEnhanceCost(id, enh);
      if (S.dust < cost) return { ok: false, reason: 'dust', id: id, cost: cost, dust: S.dust, enh: enh };
      S.dust -= cost;
      S.enh[id] = enh + 1;
      const t = equipTotals();
      return { ok: true, id: id, cat: it.cat, enh: enh + 1, cost: cost, dust: S.dust, gold: S.gold,
               equip: E.equipEffect(id, enh + 1), owned: E.ownedEffect(id, enh + 1),
               atkPct: t.weapon, hpPct: t.armor, ampPct: t.ring };
    }

    // 합성 — 같은 장비 5개 → 체인상 다음 단계 1개 (normal_1 → normal_2 → … → constellation_4)
    function synthItem(id) {
      const E = window.V2Equip3;
      const it = E && E.byId(id);
      if (!it) return { ok: false, reason: 'unknown' };
      const own = ownedMapOf(it.cat);
      const n = own[id] | 0;
      if (n < E.MERGE_NEED) return { ok: false, reason: 'count', id: id, need: E.MERGE_NEED, have: n };
      const nid = E.nextId(id);
      if (!nid) return { ok: false, reason: 'max', id: id };
      own[id] = n - E.MERGE_NEED; if (own[id] <= 0) delete own[id];
      const isNew = !((own[nid] | 0) > 0);
      own[nid] = (own[nid] | 0) + 1;
      // 장착 중인 장비를 합성해 보유가 0이 되면 새로 얻은 다음 단계를 그대로 장착한다 (빈 슬롯 방지)
      const key = equipKeyOf(it.cat);
      let equipped = false;
      if (S[key] === id && !((own[id] | 0) > 0)) { S[key] = nid; equipped = true; }
      const t = equipTotals();
      return { ok: true, from: id, to: nid, cat: it.cat, count: own[nid], isNew: isNew, tier: E.byId(nid).grade, equipped: equipped,
               equip: E.equipEffect(nid, S.enh[nid] | 0), atkPct: t.weapon, hpPct: t.armor, ampPct: t.ring };
    }

    // 일괄 합성 — 해당 부위의 5개 이상 모인 장비를 낮은 단계부터 전부 합성 (새로 생긴 상위 단계도 이어서)
    function synthAll(cat) {
      const E = window.V2Equip3;
      if (!E || !E.catInfo(cat)) return { ok: false, reason: 'cat' };
      const own = ownedMapOf(cat), arr = E.list(cat), results = [];
      let guard = 0, changed = true;
      while (changed && guard++ < 200) {
        changed = false;
        for (let i = 0; i < arr.length; i++) {
          const it = arr[i];
          while ((own[it.id] | 0) >= E.MERGE_NEED) {
            const nid = E.nextId(it.id);
            if (!nid) break;
            own[it.id] = (own[it.id] | 0) - E.MERGE_NEED; if (own[it.id] <= 0) delete own[it.id];
            const isNew = !((own[nid] | 0) > 0);
            own[nid] = (own[nid] | 0) + 1;
            results.push({ from: it.id, to: nid, tier: E.byId(nid).grade, isNew: isNew, count: own[nid] });
            changed = true;
          }
        }
      }
      // 일괄 합성 뒤: 장착 중이었던 장비가 보유 0이 됐으면 남은 것 중 가장 센 장비(또는 마지막 합성 결과)로 자동 장착
      const key = equipKeyOf(cat);
      let reEquipped = null;
      if (!((own[S[key]] | 0) > 0)) {
        let best = null;
        for (const id in own) {
          if ((own[id] | 0) <= 0) continue;
          const x = E.byId(id); if (!x || x.cat !== cat) continue;
          if (!best || E.equipEffect(id, S.enh[id] | 0) > E.equipEffect(best, S.enh[best] | 0)) best = id;
        }
        if (!best && results.length) best = results[results.length - 1].to;
        if (best) { S[key] = best; reEquipped = best; }
      }
      const t = equipTotals();
      return { ok: true, cat: cat, count: results.length, results: results, reEquipped: reEquipped, atkPct: t.weapon, hpPct: t.armor, ampPct: t.ring };
    }

    // 소환 — 💎 별빛 다이아 소모(2026-12-27 도파민 리밸런스: 1회 4 · 10연차 35 · 30연차 90) · 소환 Lv.(lv) 확률표로 뽑아 해당 부위 보유 수량에 누적
    //  · 무기·방어구·반지 모두 같은 등급 안에서 T1→T4 40/30/20/10 가중 (24종 체인)
    //  · 골드(gold)는 절대 건드리지 않는다 (골드 = 강화 전용, 다이아 = 소환 전용)
    function summonArity(n) { return n >= 30 ? 30 : n >= 10 ? 10 : n >= 5 ? 5 : 1; }
    function summonCost(E, D, cnt) {
      if (cnt === 30) return E.COST_THIRTY;
      if (cnt === 10) return E.COST_TEN;
      if (cnt === 5) return E.COST_FIVE;
      return E.COST_ONE;
    }
    //  · opts.free = true → 📺 ▶ 무료 소환 (0💎 · 다이아 차감/부족 검사 없이 1회) — 하루 5회 제한은 app.js v2.adFreePull 이 관리
    function summonEquip(cat, n, lv, opts) {
      const E = window.V2Equip3;
      if (!E || !E.catInfo(cat)) return { ok: false, reason: 'noweap' };
      const cnt = summonArity(n);
      const free = !!(opts && opts.free);
      const cost = free ? 0 : summonCost(E, null, cnt);
      if (!free && S.gems < cost) return { ok: false, reason: 'gems', cost: cost, gems: S.gems };
      if (!free) S.gems -= cost;
      const own = ownedMapOf(cat), pool = E.list(cat), results = [];
      for (let i = 0; i < cnt; i++) {
        const tier = E.rollTier(null, lv == null ? 1 : lv);
        let cand = pool.filter(function (x) { return x.grade === tier; });
        if (!cand.length) cand = [pool[0]];
        const pick = E.pickOfGrade ? E.pickOfGrade(cat, tier) : cand[Math.floor(Math.random() * cand.length) % cand.length];
        const id = pick.id;
        const isNew = !((own[id] | 0) > 0);
        own[id] = Math.min(9999, (own[id] | 0) + 1);
        results.push({ id: id, tier: E.byId(id).grade, cat: cat, isNew: isNew });
      }
      return { ok: true, cat: cat, count: cnt, cost: cost, gems: S.gems, results: results, free: free };
    }
    function summonWeapons(n) { return summonEquip('weapon', n); }

    // 스테이지 클리어 보상 — 일반 +10 💎 · 보스(10의 배수) +50 💎 (F2P 드립)
    function gemClearReward(stage) {
      return isBossStage(stage) ? CFG.GEM_BOSS : CFG.GEM_CLEAR;
    }
    // v3.1 P0 - stage clear gems paid only on FIRST clear (key v2.clearHi = highest stage already rewarded); old saves migrate as cleared up to reached stage
    function readClearHi() { try { const n = parseInt(localStorage.getItem('v2.clearHi'), 10); return Number.isFinite(n) && n > 0 ? n : 0; } catch (e) { return 0; } }
    function writeClearHi(v) { try { localStorage.setItem('v2.clearHi', String(v | 0)); } catch (e) { /* noop */ } }

    // 최강 자동 장착 — 해당 부위에서 보유 중 '장착 효과'가 가장 높은 장비로 (동률이면 높은 등급)
    function autoEquipBest(cat) {
      const E = window.V2Equip3;
      if (!E) return { ok: false, reason: 'noweap' };
      const c = cat && E.catInfo(cat) ? cat : 'weapon';
      const own = ownedMapOf(c), key = equipKeyOf(c);
      let best = null, bp = -1, bg = -1;
      for (const id in own) {
        if ((own[id] | 0) <= 0) continue;
        const it = E.byId(id); if (!it || it.cat !== c) continue;
        const p = E.equipEffect(id, S.enh[id] | 0);
        if (p > bp || (p === bp && it.grade > bg)) { bp = p; bg = it.grade; best = id; }
      }
      if (!best) return { ok: false, reason: 'none', cat: c };
      if (S[key] === best) return { ok: false, reason: 'same', id: best, cat: c };
      S[key] = best;
      return { ok: true, id: best, cat: c, equip: bp };
    }

    function setField(left, w, opts) {
      const d = left - S.field.left;
      S.field.left = left; S.field.w = w;
      if (opts) {
        if (opts.groundY != null) S.field.groundY = opts.groundY;
        if (opts.vw != null) S.field.vw = opts.vw;
        if (opts.vh != null) S.field.vh = opts.vh;
        if (opts.uiBottom != null) S.field.uiBottom = opts.uiBottom;
      }
      S.hero.x += d;
      for (const m of S.monsters) m.x += d;
      for (const m of S.dying) m.x += d;
    }

    // 🐉📐 보스 자동 클램프 — 작은 폰(360px 등)에서도 내용 잘림 0 · 상단 BOSS HP바/WARNING 띠 가림 0
    //   · 가로: 내용 오른쪽 끝(heroX+GAP+max(0,cw/2−GAP_HALF)+(bbox[2]+1−anchorX)·s) ≤ 화면폭 − 4
    //   · 세로: 내용 상단(groundY − (footY−bbox[1])·s) ≥ 상단 UI 하단 + 4
    //   · 배치 값(S.field · DOM 레이아웃)만 사용 — 난수 0 → 1× === 2×
    // 🐉🔧 1.0.1 — 4테마 대표 보스 '피격 리코일 스트레치' 보정 (id 로만 적용 · 골렘은 dustFitDef 상단 −4 별도 경로)
    //   · bh(footY−bbox[1])는 정지 프레임 기준 — JUICE MAX 피격 리코일(sqx<0)이 발바닥 피벗으로 몸을 세로로 늘려
    //     실제 내용 최상단이 최대 1+0.86×0.0338 = 1.0291배까지 올라간다 (sqx 음의 피크 = 0.19×e^(−π·0.48/√(1−0.48²)))
    //   · 실측 900틱(378×608·360×640·390×844): effTop forest 12.76 · frost 13.32 · lava −0.01 · constellation 9.72
    //     = (footY−bbox[1])×1.029 와 일치 → bh 를 ×1.03 으로 잡아 0px (WARNING 띠·BOSS HP 바 실측 하단 151 기준)
    const FIT_RECOIL_IDS = { forest_ent: 1, frost_dragon: 1, lava_giant: 1, constellation_dragon: 1 };
    const FIT_RECOIL_MUL = 1.03;
    function fitBossScale(def, target, id) {
      if (!def || !def.bbox) return target;
      const F = S.field;
      const bw = def.bbox[2] - def.bbox[0] + 1;
      const recoil = !!(id && FIT_RECOIL_IDS[id] && def.bbox[1] >= 0);
      const bh = def.footY - (recoil ? (def.footY - (def.footY - def.bbox[1]) * FIT_RECOIL_MUL) : def.bbox[1]);
      const heroX = F.left + CFG.HOME_X;
      const scrW = F.vw != null ? F.vw : (F.w + 2 * F.left);
      const groundY = F.groundY != null ? F.groundY : 461;
      let uiBottom = F.uiBottom != null ? F.uiBottom : 160;
      try {
        if (typeof document !== 'undefined') {
          const bh0 = document.getElementById('bossHud'), gw0 = document.getElementById('golemWarn'), dh0 = document.getElementById('dungeonHud');
          const bd0 = document.body;
          // ✨ 2026-12-29 성소 통합 슬림 HUD — 성소 전투 중에는 골렘 정보·HP 바가 #dungeonHud 한 장에 합쳐지고 #bossHud 는 숨김
          //   → 상단 한계는 경고 띠(숨김과 무관하게 자리 차지)가 아니라 통합 카드(#dungeonHud)의 레이아웃 하단
          const dustSlim = !!(bd0 && bd0.classList && bd0.classList.contains('in-dungeon') && bd0.dataset && bd0.dataset.dungeon === 'dust');
          const m0 = dustSlim
            ? (dh0 ? dh0.offsetTop + dh0.offsetHeight : 0)
            : Math.max(bh0 ? bh0.offsetTop + bh0.offsetHeight : 0, gw0 ? gw0.offsetTop + gw0.offsetHeight : 0);
          if (m0 > 0) uiBottom = m0;
        }
      } catch (e) { /* noop */ }
      const topLimit = uiBottom + 4;
      let out = target;
      if (bw > 0) {
        const rightAt = function (s) {
          const cw = bw * s;
          return heroX + CFG.GAP + Math.max(0, cw / 2 - CFG.GAP_HALF) + (def.bbox[2] + 1 - def.anchorX) * s;
        };
        const lim = scrW - 4;
        if (rightAt(out) > lim) {
          let lo = 0.15, hi = out;
          for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (rightAt(mid) <= lim) lo = mid; else hi = mid; }
          out = lo;
        }
      }
      const availH = groundY - topLimit;
      if (bh > 0 && availH > 0) out = Math.min(out, availH / bh);
      return Math.max(0.15, Math.floor(out * 1000) / 1000);
    }
    // 이번 스테이지에서 아직 등장시키지 않은 마릿수에서 한 배치를 만든다.
    //  일반: n = min(LINE_MAX 22, 100 - spawned) → 22 · 22 · 22 · 22 · 12
    //  보스: n = 1 (그대로 거대 보스 한 마리)
    //  등장 위치: 앞몹이 화면 오른쪽 바깥(startX), 뒤몹은 i*spacing 만큼 더 오른쪽 → 줄지어 걸어 들어온다.
    function makeBatch(startFrontX, count) {
      const ent = waveEntry(S.stage, S.stageKills);
      const MM = window.V2M || {};
      const def = ent && MM.monsters && MM.monsters[ent.id];
      if (!def) { S.pauseT = 1; return null; }
      const need = stageNeed(S.stage);
      const left = Math.max(0, need - S.spawned);
      if (left <= 0) return null;
      const isBoss = !!ent.boss;
      const n = isBoss ? 1 : Math.min(CFG.LINE_MAX, left, count != null ? count : CFG.LINE_MAX);
      // 🐉📐 보스(4테마 대표)는 화면 폭·상단 UI 높이에 맞춰 자동 클램프 (stageScales 확정값은 상한)
      const scale = isBoss ? fitBossScale(def, ent.scale, ent.id) : ent.scale;
      const hp = Math.max(1, isBoss ? bossMaxHp(S.stage) : monsterMaxHp(S.stage));
      const cw = (def.bbox[2] - def.bbox[0] + 1) * scale;
      const halfW = cw / 2;
      const extra = Math.max(0, halfW - CFG.GAP_HALF);
      const gap = engageGapFor(def, scale);
      const spacing = isBoss ? 0 : spacingFor(def, scale);
      const startX = S.field.left + S.field.w + CFG.SPAWN_PAD + extra;
      const fx = startFrontX != null ? startFrontX : startX;
      // 🐉✨ 테마 일반몹 2종 섞임 — ent.ids 가 있으면 한 줄에 번갈아 배치 (간격은 각 종 몸통 폭 기준)
      const ids = (!isBoss && ent.ids && ent.ids.length > 1) ? ent.ids : null;
      const arr = [];
      let xcur = fx;
      for (let i = 0; i < n; i++) {
        const id = ids ? ids[i % ids.length] : ent.id;
        const mdef = (MM.monsters && MM.monsters[id]) || def;
        const mscale = isBoss ? scale : ((MM.stageScales && MM.stageScales[id]) || scale);
        const mgap = engageGapFor(mdef, mscale);
        const msp = isBoss ? 0 : spacingFor(mdef, mscale);
        const m = {
          id: id, def: mdef, name: mdef.name, boss: isBoss, scale: mscale, elem: mdef.elem || null, theme: mdef.theme || (isBoss ? themeKeyOf(S.stage) : null),
          x: xcur,
          hp: hp, maxHp: hp,
          state: 'walk', walkT: -i * 0.055, idleT: -i * 0.22, dyingT: 0, flash: 0, flashA: 0.55, hurtT: 0, crit: false,
          kx: 0, kv: 0,   // v3 넉백 스프링 (밀림 px · 속도)
          ky: 0, kvy: 0,  // 스킬 수직 넉백 스프링 (떠오름 px · 속도 · +면 위로)
          sqx: 0, sqvx: 0, // JUICE MAX 탄성 스쿼시-스트레치 리코일 (sx = 1+sqx · sy = 1−0.86·sqx)
          engageGap: i === 0 ? mgap : gap, speed: isBoss ? CFG.BOSS_WALK : 1, spacing: msp,
        };
        xcur += msp;
        if (hasMotion(mdef)) initMotion(m);
        arr.push(m);
      }
      // 🐉✨ 메인 스테이지 보스 등장 — 짧은 걸어오기(approach 1.35s): 화면 안 먼 자리(x0)에서 전투 자리(x1)까지 8F 걷기
      //   · 스폰과 동시에 WARNING! 경고 띠(bossIn) → 도착(bossArrive) 때 해제 + 영웅 교전 시작 (기존 walk 물리 대신 스크립트 이동)
      // ⏱ 메인 스테이지 보스는 30.0초 제한 타이머를 달고 등장 — approach(걸어오기) 동안에는 감소하지 않는다
      if (isBoss && startFrontX == null) {
        const bm = arr[0];
        bm.bossTimed = true; bm.bossT = CFG.BOSS_TIME_LIMIT; bm.bossTTotal = CFG.BOSS_TIME_LIMIT;
        if (hasMotion(def)) {
          const x1 = S.hero.x + gap;
          if (hasEntrance(def)) {
            // 🎬🔥 ZIP(30) 테마 보스 등장 연출 — 전투 자리(x1)에서 WARNING! + entrance_1..8 약 3.0초 (탭 스킵 · 30.0초 타이머는 연출 종료 후)
            bm.x = x1;
            bm.ap = { on: true, t: 0, dur: introDursOf(def).total, x0: x1, x1: x1, intro: true, idx: -1, step: 0 };
            bm.state = 'walk'; bm.moMode = 'enter'; bm.moT = 0; bm.moIdx = 0;
          } else {
            const dw = Math.round(def.w * scale);
            const xMax = S.field.left + S.field.w - (-def.anchorX * scale + dw) - 2;   // 스프라이트 오른쪽잘림 0 최대 x
            const x0 = Math.max(x1, Math.min(xMax, x1 + 168));                           // 화면 안 먼 자리 (xMax 밖으로 밀리지 않게 · 최소 x1)
            bm.x = x0;
            bm.ap = { on: true, t: 0, dur: 1.35, x0: x0, x1: x1, step: 0 };
            bm.state = 'walk'; bm.moMode = 'walk'; bm.moT = 0; bm.moIdx = 0;
          }
        }
      }
      for (const m of arr) S.monsters.push(m);
      S.spawned += n;
      if (isBoss) S.shake = Math.max(S.shake, 3.5);
      syncFront();
      return arr;
    }

    // 화면 오른쪽 바깥에서 현재 배치를 줄지어 등장시킨다
    function spawnBatch() { return makeBatch(null); }

    // 저장된 스테이지 중간(kills>0)에서 이어할 때: 지금 배치의 남은 몹들을 이미 영웅 앞에 줄 세워 둔다
    function seedMidStage() {
      const need = stageNeed(S.stage);
      const k = S.stageKills;
      if (k <= 0 || isBossStage(S.stage)) return;
      const B = CFG.LINE_MAX;
      const batchIdx = Math.floor(k / B);
      const spawned = Math.min(need, (batchIdx + 1) * B);   // 지금 배치까지 등장 완료로 본다
      const remain = spawned - k;
      if (remain <= 0) return;
      S.spawned = k;                                         // 이미 처치한 k 마리까지는 등장했던 것으로 본다
      const ent = waveEntry(S.stage, k);
      const def = ent && window.V2M && window.V2M.monsters && window.V2M.monsters[ent.id];
      if (!def) return;
      const gap = engageGapFor(def, ent.scale);
      const frontX = S.hero.x + gap;
      const arr = makeBatch(frontX, remain);
      if (!arr) return;
      for (const m of arr) { m.state = 'idle'; }          // 이미 영웅 앞에 도착해 줄 서 있음
      S.pauseT = 0;
      syncFront();
    }

    // ══════════════════ 🏰 일일 던전 4종 (PREVIEW 2026-12-25) ══════════════════
    //  · ① 황금 금고(gold · 30s) — 몰려오는 황금 웨이브 처치 수 × 스테이지 골드 (대량 골드)
    //  · ② 별빛 광산(gem · 30s) — 광물 보스 격파 단계별 💎 (1단계 30 + 단계당 +10 · 최대 10단계)
    //  · ③ 보스 러시(boss · 45s) — 1~N연속 보스 격파 (골드 + 💎 + 대량 EXP · 최고 기록 Lv)
    //  · ④ 별빛 가루 성소(dust · 45s) — ✨ PREVIEW 2026-12-25 · 죽지 않는 초고체력 보스 오래치기 (무한 구간 게이지 ×1, ×2, ×3 …)
    //      구간을 깰 때마다 다음 게이지가 꽉 차고(PHASE UP!) — 보상 = 기본 + 구간 돌파 보너스 + 누적 딜 비례 (STAGE 보정 단위 U)
    //      열쇠는 시간 종료 시에만 1 차감 · [나가기] 포기 시 열쇠·재화 소모 0 + 메인 100% 복원
    //  · 기존 몬스터·배경 테마·스킬·사운드 엔진을 그대로 재사용 (새 이미지 0장)
    //  · 던전은 S.dungeon 하나로만 굴러간다 — S.stage · S.stageKills · S.kills · S.gold/S.gems/S.exp 는
    //    끝날 때 보상 정산 1회를 빼고 건드리지 않는다. 메인 몬스터 줄·영웅·스킬 쿨은 스냅샷으로 통째 복원.
    //  · 제한시간은 게임 시간(고정 1/60 틱) → ⚡1×·2× 어느 쪽이든 같은 틱 수면 결과가 같다(1× === 2×).
    //  · 난이도(몬스터·보스 HP)는 입장 시점의 내 평균 한 방(치명타·성운 기대값)에 비례 → 어느 스테이지에서도 동일한 체감.
    const DGN = {
      order: ['gold', 'gem', 'boss', 'dust'],
      gold: { dur: 30, batch: 12, pause: 0.45, hpMul: 0.55, goldMul: 3, mobs: ['slime', 'mushroom', 'goblin', 'mushroom_king', 'skeleton', 'stone_golem'] },
      gem:  { dur: 30, timeBonus: 6, maxLeft: 45, pause: 0.35, hits: [10, 22, 38, 62, 92, 130, 176, 230, 294, 368], bosses: ['slime_king', 'wolf_king', 'skeleton_knight', 'dragon'], base: 1600, step: 400, maxStages: 10, goldMul: 0.5 },   // v3.7 다이아 ×100 (16/4 → 1,600/400)   // v3.1 P0: stage 10 = 52 gem (old 120)   // ⏱ v3.2.6 — 단계 보스 격파마다 남은 시간 +6초 (최대 45초로 클램프)
      boss: { dur: 45, timeBonus: 8, maxLeft: 60, pause: 0.35, hits: [8, 18, 32, 52, 78, 110, 150, 198, 255, 320], bosses: ['lava_giant'], maxLv: 20, gemBase: 400, gemStep: 160, goldMul: 1.5, expPct: 0.05 },   // v3.7 다이아 ×100 (4/1.6 → 400/160)   // v3.1 P0: Lv.10 112 gem, Lv.20 384 gem (old 325 / 1,150)   // 🐉✨ 보스 러시 = 화산 테마 대표 보스 '용암 거인' (walk 8F + attack 8F)
      // ✨ 별빛 가루 성소 — 죽지 않는 보스 '별빛 가루 수호자' (드래곤 스프라이트) · 무한 구간 게이지
      //   · hits[k-1] = 구간 ×k 게이지 = 내 평균 한 방 × hits[k-1] (k>20 이면 hitGrow 배씩 · 후반엔 자연히 한 구간이 길어진다)
      //   · 보상 단위 U = round(unit0 × unitGrow^(STAGE-1)) ✨ — STAGE 31 이면 8 × 1.10^30 = 140
      //       기본 = 1U · 구간 돌파 보너스 = k번째 구간 round(phaseStep × U × k) (×1 14 · ×2 28 · … · ×8 누적 504)
      //       누적 딜 비례 = floor(누적 딜 ÷ 평균 한 방 × dmgPerHit × U) (평균 한 방 169회분 → 568)
      //     → STAGE 31 실저장(ATK 1,381) 45초 풀런 ≈ ×9 도달 · ✨ +1,200 안팎 (장비 강화 여러 번)
      //   · ZIP(11) 보스 스프라이트: data/monsters.js 'stardust_golem' (192×192 · scale 0.95 → 몸통 높이 175px ≈ 영웅 키 3.0×) — 거대 레이드 보스
      //   · ☀️🌙⭐ 20초 변신 (PREVIEW 2026-12-26 · 제한 60초): 0~20s ☀️ 태양 골렘 → 20~40s 🌙 달 골렘 → 40~60s ⭐ 별 골렘
      //       — 게임 시간(D.t, 고정 1/60 틱) 기준이라 ⚡1×·2× 어느 쪽이든 같은 틱에서 같은 골렘으로 변한다 (1× === 2×)
      //       — 20.0s / 40.0s 변환 모션(ZIP16 switch 8F · 1.19s) → frame 4 백색 섬광 순간에 외형·속성·이름·HUD 교체
      //       — 변신해도 HP 게이지·구간(phase)·보상 계산은 그대로 (외형·속성·이름만 교체)
      //   · 96프레임 모션(ZIP13 걷기 24 · ZIP14 공격 24 · ZIP15 등장 24 · ZIP16 변환 24) — data/monsters.js 인라인
      //   · 등장 컷신: 클로즈업 줌 1.45×(줌 인 0.30s[entrance 첫 0.30s 와 겹침] + entrance 8F 2.64s + 줌 아웃 0.50s = 3.14s) · 이 동안 60.0초 타이머 완전 정지
      dust: { dur: 60, pause: 0.35, morphEvery: 20,
              golems: [
                { bossId: 'sun_golem',  elem: 'sun',  name: '태양 골렘', glyph: '☀️' },
                { bossId: 'moon_golem', elem: 'moon', name: '달 골렘',   glyph: '🌙' },
                { bossId: 'star_golem', elem: 'star', name: '별 골렘',   glyph: '⭐' },
              ],
              // 🎬🔥 ZIP(30) 등장 연출 (WARNING! + 클로즈업) — entrance_1..8 3.0초 ([240,240,260,260,280,320,320,1080]ms) · idx 4=기 모음(충전) · idx 5=폭발(강한 흔들림) · idx 7=위협 포즈(포효)
              //   · 줌 인 0.30s → 유지 → 마지막 zoomOut 0.45s(3.0s 에 정확히 1.0 복귀) · 종료(golemArrive) 후 60.0초 카운트 시작
              //   · 전투 자리(targetX)에서 바로 등장(기존 spawnX 걷어오기 1.4~1.8s 제거 — 탭 스킵 시 즉시 교전)
              cine: { zoom: 1.45, zoomIn: 0.30, zoomOut: 0.45, dur: 3.0, charge: 4, burst: 5, roar: 7, glyph: '☀️', name: '태양의 별빛 수호자',
                      durs: [0.24, 0.24, 0.26, 0.26, 0.28, 0.32, 0.32, 1.08],
                      shakeCharge: 2.2, shakeBurst: 5.6, shakeRoar: 2.8, flashBurst: 0.16, flashRoar: 0.12 },
              // 🦖🚶 걸어오기(approach) — 줌 아웃이 끝나면 '먼 등장 자리(spawnX)'에서 '전투 자리(targetX = 영웅 x + engageGap)'까지 실제로 걸어온다
              //   · 걷기 8F 시계(moT)를 줌 아웃에서 이어받아 '다음 착지(0.70s 간격)' 시각에 도착하도록 dur 를 1.40~1.80s 안에서 자동 결정
              //   · 착지 순간마다 hitch(0.05s) '멈칫' + 미세 셰이크 2.3/1.6px + 먼지 + 낮은 쿵 · 도착 순간 arriveShake(2.8px) 쿵 + 충격파 링
              //   · approach 동안 60.0초 타이머·영웅 공격/스킬 완전 정지 → 도착(golemArrive)한 틱부터 60.0 → 0.0 카운트 시작
              approach: { minDur: 1.40, maxDur: 1.80, hitch: 0.05, arriveShake: 2.8 },
              // 걷기 8F 0.175s/프레임(한 바퀴 1.40s) → 12프레임(2.10s) 걷고 → 공격 8F(durations_ms 그대로 1.67s) → 다시 걷기 (3.77s 주기)
              // 착지 프레임 1·5(idx 0·4): 미세 셰이크(1.6~2.3px) + 먼지 + 낮은 쿵 · 공격 4(idx 3) 충전 글로우 · 6(idx 5) 셰이크 5px + 충격파 + 쾅
              walkFrame: 0.175, walkFor: 2.10, walkFoot: [0, 4],
              attackDurs: [0.22, 0.18, 0.16, 0.26, 0.09, 0.32, 0.22, 0.22], attackCharge: 3, attackSlam: 5,
              // 속성 변환 8F (ZIP16 durations_ms 그대로 · 합 1.19s) · idx 3 = frame 4 백색 섬광(교체 순간)
              switchDurs: [0.22, 0.09, 0.08, 0.075, 0.095, 0.12, 0.17, 0.34], switchFlash: 3,
              hits: [12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 33, 36, 40, 44, 48, 53, 58, 64, 70, 77], hitGrow: 1.10,
              // ✨ U(보상 단위) — 2026-12-26 A+B안 C3: 8 × 1.10^(s−1) → 115층까지는 기존 그대로, 116층부터 ×1.045/층
              //   · 60~115층 체감 가루 수급은 기존과 100% 같다(기준점 anchor 115 보정 — 급감 없음)
              //   · 150층 1.95M · 200층 17.6M · 260층 247M (구 1.10/층: 150층 11.8M · 200층 1.38B · 260층 4.2e11 → 폭발 완화)
              unit0: 8, unitGrow: 1.10, anchor: 115, anchorGrow: 1.045, phaseStep: 0.10, dmgPerHit: 0.024 },
      // 🏰 v3.6 — 무제한 층수 밸런스 (1층 = 기존 라이브 보상 그대로 · 손해 0)
      //   · 황금 금고(gold): 1회 클리어 = quota(60)마리 처치 · 층당 골드 보상 ×1.40 (시원한 성장 곡선) · 적 HP ×1.25
      //   · 별빛 광산(gem) · 보스 러시(boss): 다이아 보상 ×floor^0.55 (완만한 체감 곡선 — 고층 인플레 방지) · 적 HP ×1.12^(층-1)
      //   · 클리어 목표: 광산 3단계 · 보스 러시 5체 (기존 라이브 최고 기록 3단계 24💎 · 5체 36💎 와 동일 → 손해 0)
      floor: { quota: 60, gemClear: 3, bossClear: 5, goldMul: 1.40, goldHp: 1.25, gemPow: 0.55, gemHp: 1.12 },
    };
    // 구간 ×k 게이지가 '평균 한 방' 몇 번 분량인가 (k=1 → hits[0])
    function dustPhaseHits(k) {
      const C = DGN.dust, H = C.hits, i = Math.max(0, (k | 0) - 1);
      if (i < H.length) return H[i];
      return Math.round(H[H.length - 1] * Math.pow(C.hitGrow, i - H.length + 1));
    }
    // ✨ 성소 보상 단위 U(STAGE) — 115층까지는 8×1.10^(s−1) 그대로 · 116층부터 U(115)×1.045^(s−115)
    function dustUnit(stage) {
      const C = DGN.dust, s = Math.max(1, stage | 0 || 1), A = C.anchor;
      if (s <= A) return Math.max(1, Math.round(C.unit0 * Math.pow(C.unitGrow, s - 1)));
      const atA = C.unit0 * Math.pow(C.unitGrow, A - 1);
      return Math.max(1, Math.round(atA * Math.pow(C.anchorGrow, s - A)));
    }
    function dustGaugeHp(D, phase) {
      return Math.max(1, Math.round(D.avgHit * dustPhaseHits(phase)));
    }
    // ✨ 별빛 가루 보상 내역 — phase = 지금 서 있는 구간 ×N (돌파한 구간 = phase - 1) · dmg = 누적 딜 · avgHit = 내 평균 한 방
    function dustBreakdown(phase, dmg, avgHit) {
      const C = DGN.dust;
      const U = dustUnit(S.stage);
      const p = Math.max(0, (phase | 0) - 1);   // 돌파한 구간 수
      let phaseBonus = 0;
      for (let k = 1; k <= p; k++) phaseBonus += Math.round(U * C.phaseStep * k);
      const e = Math.max(1, avgHit || 1);
      const dmgBonus = Math.floor((Math.max(0, dmg) / e) * C.dmgPerHit * U);
      // 📜 별빛 가루 스크롤 — 성소 정산(실전·소탕·구간 돌파 배너·진행 HUD)이 모두 이 함수를 쓰므로 ×2 가 한곳에서 일관되게 반영된다
      const sm = adScrollMul('dust');
      const base = U * sm, ph = phaseBonus * sm, db = dmgBonus * sm;
      return { unit: U, cleared: p, base: base, phase: ph, dmgBonus: db, total: base + ph + db, scrollMul: sm };
    }
    // 🏰 v3.6 — 층수 배율 (floor 1 → 전부 1.0 = 기존 라이브와 100% 동일)
    function floorGoldMul(f) { return Math.pow(DGN.floor.goldMul, Math.max(0, (f | 0) - 1)); }
    function floorGoldHp(f) { return Math.pow(DGN.floor.goldHp, Math.max(0, (f | 0) - 1)); }
    function floorGemMul(f) { return Math.pow(Math.max(1, f | 0 || 1), DGN.floor.gemPow); }
    function floorGemHp(f) { return Math.pow(DGN.floor.gemHp, Math.max(0, (f | 0) - 1)); }
    function dungeonReward(kind, perf) {
      perf = perf || {};
      const stg = S.stage;
      const fl = Math.max(1, Math.min(9999, perf.floor | 0 || 1));
      const fgm = floorGoldMul(fl), fgem = floorGemMul(fl);
      if (kind === 'gold') {
        const k = Math.max(0, perf.kills | 0);
        return { gold: Math.round(k * Math.round(goldGain(stg, false) * DGN.gold.goldMul) * adScrollMul('gold') * fgm), gems: 0, exp: 0, dust: 0, floor: fl };
      }
      if (kind === 'gem') {
        const s = Math.min(DGN.gem.maxStages, Math.max(0, perf.stages | 0));
        const g1 = Math.round(DGN.gem.base * fgem), gs = Math.round(DGN.gem.step * fgem);
        return { gold: Math.round(s * Math.round(goldGain(stg, true) * DGN.gem.goldMul) * adScrollMul('gold') * fgm), gems: s <= 0 ? 0 : g1 + gs * (s - 1), exp: 0, dust: 0, floor: fl };
      }
      if (kind === 'boss') {
        // 👹 v3.7 — 보스 러시는 보스 1체 = 1층: fl 층 보스 1체 보상 (다이아 = (gemBase + gemStep×(층−1)) × 층^0.55)
        const gem = Math.round((DGN.boss.gemBase + DGN.boss.gemStep * (fl - 1)) * fgem);
        return { gold: Math.round(Math.round(goldGain(stg, true) * DGN.boss.goldMul) * adScrollMul('gold') * fgm), gems: gem,
                 exp: Math.round((Math.round(expNeed(S.level) * DGN.boss.expPct) + expGain(stg, true)) * expMul(true)), dust: 0, floor: fl };
      }
      if (kind === 'dust') {
        // 소탕·기록 정산 — 최고 구간 ×N 이면 '그 구간까지 깎은 누적 딜' 을 게이지 합(평균 한 방 × hits 합)으로 어림해 보상
        //   · 실전 결과는 finishDungeon 이 실제 누적 딜(D.dmg)로 한 번 더 정확히 계산한다
        const phase = Math.max(0, perf.phase | 0);
        const avgHit = dungeonAvgHit();
        let dmg = perf.dmg != null ? Math.max(0, +perf.dmg) : 0;
        if (perf.dmg == null) { let hs = 0; for (let k = 1; k < phase; k++) hs += dustPhaseHits(k); dmg = avgHit * hs; }
        const b = dustBreakdown(phase, dmg, avgHit);
        return { gold: 0, gems: 0, exp: 0, dust: phase > 0 ? b.total : 0, breakdown: b };
      }
      return { gold: 0, gems: 0, exp: 0, dust: 0 };
    }
    // 내 평균 한 방(치명타·성운 기대값) — 던전 몬스터/보스 HP 기준
    function dungeonAvgHit() {
      const stt = applyS10Stats(curStats());
      const extra = stt.crit * (stt.critMult - 1) + stt.crit * stt.nebula * (stt.nebulaMult - stt.critMult);
      return Math.max(1, Math.round(stt.atk * (1 + extra)));
    }
    function dungeonSnapshot() {
      return {
        stage: S.stage, stageKills: S.stageKills, spawned: S.spawned, pauseT: S.pauseT, phase: S.phase, clearT: S.clearT,
        monsters: S.monsters, dying: S.dying, monster: S.monster,
        hero: Object.assign({}, S.hero),
        cd: Object.assign({}, S.cd), pb: JSON.parse(JSON.stringify(S.pb)),
        skill: S.skill, evQ: S.evQ, punchSeq: S.punchSeq,
        hitstop: S.hitstop, shake: S.shake, hitFlash: S.hitFlash, punch: S.punch, punchT: S.punchT, punchOn: S.punchOn,
        slamY: S.slamY, slamV: S.slamV, camZoom: S.camZoom, camZoomPeak: S.camZoomPeak, camZoomAge: S.camZoomAge, camZoomTau: S.camZoomTau,
        kickAmp: S.kickAmp, kickDx: S.kickDx, kickDy: S.kickDy, kickAge: S.kickAge, kickDur: S.kickDur,
        scrollX: S.scrollX, scrollV: S.scrollV, braking: S.braking,
      };
    }
    function dungeonRestoreMain(main) {
      S.monsters = main.monsters; S.dying = main.dying; S.monster = main.monster;
      S.stage = main.stage; S.stageKills = main.stageKills; S.spawned = main.spawned; S.pauseT = main.pauseT; S.phase = main.phase; S.clearT = main.clearT;
      const h = S.hero;
      for (const k in h) { if (!(k in main.hero)) delete h[k]; }
      Object.assign(h, main.hero);
      for (const k in S.cd) delete S.cd[k]; Object.assign(S.cd, main.cd);
      S.pb = main.pb;
      S.skill = main.skill; S.evQ = main.evQ; S.punchSeq = main.punchSeq;
      S.hitstop = main.hitstop; S.shake = main.shake; S.hitFlash = main.hitFlash; S.punch = main.punch; S.punchT = main.punchT; S.punchOn = main.punchOn;
      S.slamY = main.slamY; S.slamV = main.slamV; S.camZoom = main.camZoom; S.camZoomPeak = main.camZoomPeak; S.camZoomAge = main.camZoomAge; S.camZoomTau = main.camZoomTau;
      S.kickAmp = main.kickAmp; S.kickDx = main.kickDx; S.kickDy = main.kickDy; S.kickAge = main.kickAge; S.kickDur = main.kickDur;
      S.scrollX = main.scrollX; S.scrollV = main.scrollV; S.braking = main.braking;
      syncFront();
    }
    // 🛠️ v3.2.7 (#10) — 콘텐츠(던전 4종 · 승급 시험) 진입/복귀 시 용사 HP 를 100% 로 되돌린다
    //   · 필드에서 몬스터에게 깎인 HP 가 그대로 넘어가 깰 수 있는 보스 러시·별빛 광산·승급 시험까지 실패하던 문제
    //   · 최대 HP 가 아직 0 이면(부팅 첫 틱 전) 아무 것도 하지 않는다 — heroVitals 가 첫 틱에 풀피로 채운다
    function healHeroFull() {
      if (S.heroMaxHp) S.heroHp = S.heroMaxHp;
      S.heroHurtT = 0; S.heroInvulnT = 0; S.heroHkx = 0; S.heroHkv = 0; S.heroHkSoft = false; S.heroHitT = -99;
      S.heroHurtAnim = null; S.heroCastAnim = null; S.heroHurtCd = 0;
      S.shieldHp = 0; S.shieldMax = 0; S.shieldDR = 0; S.shieldBroken = false; S.leechCd = 0;
    }
    function enterDungeon(kind, opts) {
      if (S.dungeon && S.dungeon.on) return { ok: false, reason: 'active' };
      const C = DGN[kind];
      if (!C) return { ok: false, reason: 'kind' };
      // 🎬🔥 검증용 옵션 — opts.morph 로 시작 원소 골렘(0 ☀️ · 1 🌙 · 2 ⭐)을 지정할 수 있다 (UI 는 항상 0 · 게임플레이 영향 0)
      S.dead = null; S.hitstop = 0;
      // 보스 사망 모션 중 입장해도 킬 정산이 유실되지 않게 먼저 정산(이벤트는 main.evQ 에 넣어 복귀 시 처리)
      if (S.dying.length) flushPendingKills(S.evQ);
      const main = dungeonSnapshot();
      S.monsters = []; S.dying = []; S.monster = null;
      S.spawned = 0; S.pauseT = 0.35; S.phase = 'battle'; S.clearT = 0;
      S.hitstop = 0; S.shake = 0; S.hitFlash = 0; S.punch = 0; S.punchT = 0; S.punchOn = false; S.punchSeq = null;
      S.slamY = 0; S.slamV = 0; S.camZoom = 1; S.camZoomPeak = 0; S.camZoomAge = 0; S.kickAmp = 0; S.kickAge = 0;
      S.scrollX = 0; S.scrollV = 0; S.braking = false;
      S.skill = null; S.evQ = [];
      for (const k in S.cd) S.cd[k] = 0;
      initPbRuntime(false);
      resetHeroState();
      healHeroFull();   // 🛠️ v3.2.7 (#10) — 던전(보스 러시 · 별빛 광산 · 골드 · 성소) 진입 = 용사 HP 100% 리셋
      const stg = S.stage;
      const fl = kind === 'dust' ? 1 : Math.max(1, Math.min(9999, (opts && opts.floor) | 0 || 1));   // 🆕 v3.6 — 도전 층수 (성소는 층수 없음 = 1)
      const D = {
        on: true, kind: kind, floor: fl, startFloor: fl, dur: C.dur, t: 0, stage: kind === 'boss' ? fl : 1, wave: 0, kills: 0, bosses: 0, clearedAll: false,   // 👹 v3.7 보스 러시 — 시작 층에서 출발(층 = 단계)
        bonus: 0, bonusCount: 0,   // ⏱ v3.2.6 — 보스 러시·별빛 광산: 보스 격파로 추가된 시간 누적(초) · 횟수
        earn: { gold: 0, gems: 0, exp: 0 }, avgHit: dungeonAvgHit(),
        perGold: kind === 'dust' ? 0 : Math.round(goldGain(stg, kind === 'gold' ? false : true) * C.goldMul * adScrollMul('gold') * floorGoldMul(fl)),
        perExp: kind === 'boss' ? Math.round((Math.round(expNeed(S.level) * C.expPct) + expGain(stg, true)) * expMul(true)) : 0,
        phase: 1, dmg: 0, morph: (kind === 'dust' && opts && opts.morph != null) ? Math.max(0, Math.min(C.golems.length - 1, opts.morph | 0)) : 0,   // ✨ 별빛 가루 성소 — 현재 무한 구간 게이지 ×phase · 누적 딜 · 골렘 변신 단계 morph(0 태양·1 달·2 별)
        spawnX: null, targetX: null, approach: null,   // 🦖🚶 골렘 먼 등장 자리 · 전투 자리 · 걸어오기 상태
        main: main,
      };
      S.dungeon = D;
      // ✨ 별빛 가루 성소 — 등장 컷신(WARNING! + 클로즈업) 시작: 골렘을 전투 자리에 세우고 entrance 8F 재생
      if (kind === 'dust') dustEnterSpawn(D);
      return { ok: true, dungeon: dungeonState() };
    }
    // 🦖🚶 별빛 가루 성소 — 골렘 '먼 등장 자리(spawnX)': 필드 오른쪽 끝에 스프라이트 전체(192×192×scale)가 잘리지 않는 최대 거리
    //   · 390 → 297 (영웅 122 와 175px) · 360 → 267 (145px) · 430 → 317 (175px) — 오른쪽 잘림 0 (2px 여유)
    function dustSpawnX(def, scale) {
      const dw = Math.round(def.w * scale), dx = -def.anchorX * scale;
      return Math.round(S.field.left + S.field.w - (dx + dw) - 2);
    }
    // ✨ 별빛 가루 성소 — 등장 컷신용 골렘 배치 (전투 자리 targetX = 영웅 x + engageGap · state idle · 실행: D.cine)
    //   · ZIP(30) entrance_1..8 3.0초 → 종료(golemArrive) → 정식 전투·60.0초 카운트 (기존 걷어오기 1.4~1.8s 는 연출에 흡수 · 탭 스킵 가능)
    function dustEnterSpawn(D) {
      const C = DGN.dust, gl = C.golems[Math.max(0, Math.min(C.golems.length - 1, D.morph | 0))] || C.golems[0];
      const M = window.V2M, def = M && M.monsters && M.monsters[gl.bossId];
      if (!def) return null;
      // 🐉📐 1.0.1 — 성소 골렘도 상단 한계 자동 클램프(fitBossScale). 첫 틱(dustCineStep)에 던전 레이아웃 기준으로 한 번 더 맞춘다
      const scale = fitBossScale(dustFitDef(def), (M.stageScales && M.stageScales[gl.bossId]) || 0.95);
      const gap = engageGapFor(def, scale);
      const targetX = S.hero.x + gap, spawnX = targetX;
      const hp = dustGaugeHp(D, D.phase);
      const m = dgnMonster(gl.bossId, spawnX, hp, true, gl.name + ' ×' + D.phase, 0, scale);
      if (!m) return null;
      m.state = 'idle'; m.idleT = 0; m.walkT = 0;
      m.elem = gl.elem; m.auraPhase = D.phase;
      m.moMode = 'enter'; m.moT = 0; m.moIdx = 0; m.moAtkT = 0;
      S.monsters.push(m); S.spawned += 1; syncFront();
      D.spawnX = spawnX; D.targetX = targetX; D.approach = null;
      D.cine = { on: true, t: 0, idx: -1, phase: 'in', zoom: 1, dim: 0, cx: m.x, cy: 0 };
      return m;
    }
    // 🐉📐 1.0.1 — 성소 골렘 3원소의 '실제 내용 최상단' 보정 (fitBossScale 이 읽는 def.bbox 의 bbox[1] 대치)
    //   · 정적 bbox[1]=4 는 공격 프레임 기준 — 변신(switch) 5·6 섬광 프레임은 스프라이트 캔버스 맨 위(y=0)까지 차오르고,
    //     피격 리코일(sqx<0)은 발바닥 축으로 몸을 최대 몇 px 늘려 올린다 → 상단을 0 − 4px 로 잡아야 그 순간에도 가림 0
    //   · 가로·발바닥(b › footY, anchorX)은 def.bbox 그대로 — 지면 정렬·가로 잘림 계산 변화 0
    const DUST_TOP_Y = -4;
    function dustFitDef(def) { return { bbox: [def.bbox[0], DUST_TOP_Y, def.bbox[2], def.bbox[3]], footY: def.footY }; }
    // 🐉📐 1.0.1 — 성소 골렘도 4테마 보스와 같은 상단 한계 자동 클램프(fitBossScale)
    //   · 378×608·360×640 교전 중 골렘 머리(상단)가 던전 BOSS HP 바 뒤로 들어가던 문제(0.95 고정 스케일) 수정
    //   · 등장 연출 카메라(renderer)가 m.scale 을 그대로 읽어 전신을 창에 맞추므로 연출 중에도 전투와 같은 스케일 — 전환 시 튐 0
    //   · 읽는 값: S.field(지면·화면폭) + DOM 레이아웃(#bossHud·#golemWarn) 뿐 — 난수 0 → 1× === 2×
    function dustFitScale(m) {
      if (!m || !m.def) return;
      const M = window.V2M || {};
      const s = fitBossScale(dustFitDef(m.def), (M.stageScales && M.stageScales[m.id]) || 0.95);
      if (Math.abs(s - m.scale) < 1e-9) return;
      m.scale = s;
      const D = S.dungeon;
      if (D && D.on && D.kind === 'dust') {
        const ng = engageGapFor(m.def, s);              // 📏🔥 2026-12-29 — 클램프 배율에 맞춰 교전 간격(engageGap)도 함께 갱신
        m.engageGap = ng;                               //   (생성 시점 fit 은 in-dungeon 클래스가 붙기 전이라 옛 배율 기준 → 골렘이 몇 px 더 걸어와 첫 타가 8틱 밀리던 것)
        const nx = S.hero.x + ng;                       // 줄어든 몸통 폭만큼 영웅 쪽으로 — 교전 간격도 클램프 배율 기준
        m.x = nx; D.spawnX = nx; D.targetX = nx;
        if (D.cine) D.cine.cx = nx;
      }
    }
    function dungeonState() {
      const D = S.dungeon;
      if (!D || !D.on) return null;
      const C = DGN[D.kind];
      const out = { kind: D.kind, floor: D.floor | 0 || 1, startFloor: D.startFloor | 0 || D.floor | 0 || 1, reachedFloor: D.kind === 'boss' ? (D.bosses > 0 ? ((D.startFloor | 0 || 1) + D.bosses - 1) : 0) : 0, quota: D.kind === 'gold' ? DGN.floor.quota : 0, t: +D.t.toFixed(3), dur: +(+D.dur).toFixed(3), left: +Math.max(0, D.dur - D.t).toFixed(3), stage: D.stage, kills: D.kills, bosses: D.bosses,
        bonus: +((D.bonus || 0)).toFixed(3), bonusCount: D.bonusCount || 0, timeBonus: C.timeBonus || 0, maxLeft: C.maxLeft || 0, baseDur: C.dur,
        earn: { gold: D.earn.gold, gems: D.earn.gems, exp: D.earn.exp }, avgHit: D.avgHit, perGold: D.perGold, perExp: D.perExp,
        monsters: S.monsters.length, dying: S.dying.length, bossHp: S.monsters[0] ? S.monsters[0].hp : 0, bossMaxHp: S.monsters[0] ? S.monsters[0].maxHp : 0,
        mainStage: D.main.stage, mainStageKills: D.main.stageKills, mainPhase: D.main.phase };
      if (D.kind === 'dust') {
        const b = dustBreakdown(D.phase, D.dmg, D.avgHit);
        const G = DGN.dust.golems, gl = G[Math.max(0, Math.min(G.length - 1, D.morph | 0))];
        out.phase = D.phase; out.cleared = D.phase - 1; out.dmg = Math.round(D.dmg); out.dust = b.total; out.breakdown = b;
        out.bossName = S.monsters[0] ? S.monsters[0].name : null;
        out.morph = D.morph | 0; out.morphEvery = DGN.dust.morphEvery; out.elem = (S.monsters[0] && S.monsters[0].elem) || gl.elem;
        out.bossId = (S.monsters[0] && S.monsters[0].id) || gl.bossId; out.golem = gl.name;
        const c = D.cine, gm = S.monsters[0] || null;
        out.cine = c ? { on: !!c.on, t: +c.t.toFixed(3), idx: c.idx | 0, phase: c.phase, zoom: +(+c.zoom).toFixed(3), dim: +(+c.dim).toFixed(3), cx: Math.round(c.cx) } : null;
        out.anim = gm ? { mode: gm.moMode || null, idx: gm.moIdx == null ? -1 : (gm.moIdx | 0), sw: gm.moSwitch || null,
          t: +(gm.moMode === 'attack' || gm.moMode === 'switch' ? gm.moAtkT : gm.moT).toFixed(3) } : null;
        out.stagePhase = (c && c.on) ? 'entrance' : ((D.approach && D.approach.on) ? 'approach' : (D.dying ? 'dying' : 'fight'));
        out.dying = D.dying ? { on: true, t: +D.dying.t.toFixed(3), dur: +D.dying.dur.toFixed(3), id: D.dying.id, elem: D.dying.elem, phase: D.dying.phase, x: D.dying.x } : null;
        out.timerFrozen = !!((c && c.on) || (D.approach && D.approach.on));
        out.spawnX = D.spawnX != null ? +(+D.spawnX).toFixed(2) : null;
        out.targetX = D.targetX != null ? +(+D.targetX).toFixed(2) : null;
        out.bossX = gm ? +gm.x.toFixed(2) : null;
        out.approach = D.approach ? { on: !!D.approach.on, t: +D.approach.t.toFixed(3), dur: D.approach.dur, x0: +D.approach.x0.toFixed(2), x1: +D.approach.x1.toFixed(2),
          foot: D.approach.foot.slice(), step: D.approach.step, x: gm ? +gm.x.toFixed(2) : null } : null;
        out.approachCfg = { minDur: DGN.dust.approach.minDur, maxDur: DGN.dust.approach.maxDur, hitch: DGN.dust.approach.hitch, arriveShake: DGN.dust.approach.arriveShake };
        out.switchDurs = DGN.dust.switchDurs.slice(); out.attackDurs = DGN.dust.attackDurs.slice(); out.walkFrame = DGN.dust.walkFrame;
        out.entranceDurs = DGN.dust.cine.durs.slice(); out.cineCfg = { zoom: DGN.dust.cine.zoom, zoomIn: DGN.dust.cine.zoomIn, dur: DGN.dust.cine.dur, zoomOut: DGN.dust.cine.zoomOut, charge: DGN.dust.cine.charge, burst: DGN.dust.cine.burst, roar: DGN.dust.cine.roar, name: DGN.dust.cine.name, glyph: DGN.dust.cine.glyph };
      }
      return out;
    }
    function finishDungeon(ev, reason) {
      const D = S.dungeon;
      if (!D || !D.on) return null;
      // 사망 모션 재생 중이던 처치(보스 등)가 있으면 먼저 정산 — 보상 수치·수량은 기존과 동일
      if (ev) {
        flushPendingKills(ev);
        if (!D.on) return null;                             // flush 중 종결된 경우 방어
        if (D.clearedAll && reason === 'timeout') reason = 'clear';
      }
      // 🆕 v3.6 — 층 클리어 판정 (제한시간 종료 시 · 다음 층 해금): 황금 금고 60마리 · 광산 3단계 · 보스 러시 4체
      //   · 목표를 넘긴 뒤에도 시간이 남으면 그대로 더 돌 수 있다 (추가 처치·단계·보스 보상은 실제 획득 그대로)
      if (ev && reason === 'timeout') {
        if (D.kind === 'gold' && D.kills >= DGN.floor.quota) reason = 'clear';
        else if (D.kind === 'gem' && D.bosses >= DGN.floor.gemClear) reason = 'clear';
        // 👹 v3.7 — 보스 러시는 층을 오를수록 계속되는 무한 등반 (체수 클리어 없음 · 9999층 도달 시에만 clear)
      }
      D.on = false;
      const isDust = D.kind === 'dust';
      let dustBd = null, reward;
      if (isDust) {
        // 포기(quit) = 소모 0 · 보상 0 (기록도 갱신하지 않는다) · 시간 종료(timeout)에만 정산
        dustBd = reason === 'quit' ? dustBreakdown(1, 0, D.avgHit) : dustBreakdown(D.phase, D.dmg, D.avgHit);
        if (reason === 'quit') { dustBd = Object.assign({}, dustBd, { base: 0, phase: 0, dmgBonus: 0, total: 0, cleared: D.phase - 1 }); }
        reward = { gold: 0, gems: 0, exp: 0, dust: reason === 'quit' ? 0 : dustBd.total };
      } else {
        reward = { gold: D.earn.gold, gems: D.earn.gems, exp: D.earn.exp, dust: 0 };
      }
      const reachedFloor = D.kind === 'boss' ? (D.bosses > 0 ? ((D.startFloor | 0 || 1) + D.bosses - 1) : 0) : 0;   // 👹 v3.7 보스 러시 — 도달(마지막으로 격파한) 최고 층
      const res = {
        kind: D.kind, floor: D.floor | 0 || 1, clearedFloor: (reason === 'clear' && !isDust) ? (D.floor | 0 || 1) : 0, quota: D.kind === 'gold' ? DGN.floor.quota : 0,
        startFloor: D.startFloor | 0 || D.floor | 0 || 1, reachedFloor: reachedFloor, nextFloor: D.floor | 0 || 1,
        reason: reason, dur: +(+D.dur).toFixed(2), baseDur: DGN[D.kind].dur, bonus: +((D.bonus || 0)).toFixed(2), time: +D.t.toFixed(2),
        kills: D.kills, stages: D.kind === 'gem' ? D.bosses : 0, bossLv: D.kind === 'boss' ? D.bosses : 0,
        phases: isDust ? D.phase : 0, cleared: isDust ? Math.max(0, D.phase - 1) : 0, dmg: isDust ? Math.round(D.dmg) : 0,
        perf: isDust ? { phase: D.phase, dmg: Math.round(D.dmg) } : (D.kind === 'gold' ? { kills: D.kills } : (D.kind === 'gem' ? { stages: D.bosses } : { lv: D.bosses })),
        reward: reward,
        breakdown: dustBd,
      };
      dungeonRestoreMain(D.main);
      S.dungeon = null;
      healHeroFull();   // 🛠️ v3.2.7 (#10) — 던전 종료(승리·시간 종료·포기·사망) → 필드 복귀도 풀피 (0 HP 로 필드에 남는 일 없음)
      S.gold += res.reward.gold; S.gems += res.reward.gems; S.exp += res.reward.exp; S.dust += res.reward.dust || 0;
      if (ev) ev.push({ type: 'dungeonEnd', kind: D.kind, reason: reason, result: res });
      return res;
    }
    // ☀️🌙⭐ 별빛 가루 성소 — 60초 종료 순간 시작: 현재 원소 골렘(태양/달/별)을 ZIP(27) death_1..6 폭발 소멸로 보낸다
    //   · 60초 누적 딜(D.dmg) · 구간(D.phase) · 보상 수치 변경 0 — 연출만 2.38s + 0.30s 페이드 뒤 결과 정산
    function startDustDeath(ev, D) {
      const m = S.monsters[0] || null;
      const dm = m ? deathMetaOf(m) : null;
      if (!m || !dm) return false;
      D.dying = { t: 0, dur: dm.total + dm.fade, id: m.id, elem: m.elem || null, name: m.name, x: +(+m.x).toFixed(2), phase: D.phase };
      m.state = 'dying'; m.dyingT = 0; m.deathOn = true; m.deathEnd = D.dying.dur; m.deathDust = true;
      m.moMode = null; m.moAtkT = 0; m.moIdx = -1;
      m.flash = 0; m.hurtT = 0; m.kx = 0; m.kv = 0; m.ky = 0; m.kvy = 0;
      S.shake = Math.max(S.shake, 5.0);
      S.hitFlash = Math.max(S.hitFlash || 0, 0.20);
      ev.push({ type: 'dustDeath', id: m.id, elem: m.elem || null, name: m.name, x: +(+m.x).toFixed(2), dur: +dm.total.toFixed(3), fade: dm.fade, phase: D.phase, t: +D.t.toFixed(3), dmg: Math.round(D.dmg) });
      return true;
    }
    // 던전 몬스터 한 마리 만들기 (makeBatch 와 같은 필드 · 이름만 던전용)
    function dgnMonster(id, x, hp, boss, name, i, scaleOverride) {
      const M = window.V2M; const def = M && M.monsters && M.monsters[id];
      if (!def) return null;
      const scale0 = scaleOverride != null ? scaleOverride : ((M.stageScales && M.stageScales[id]) || 0.28);
      // 🐉📐 성소 골렘(aura dust · 0.95 고정)은 기존 그대로 — 그 외 보스만 화면에 맞게 자동 클램프
      const scale = (boss && def.aura !== 'dust' && scaleOverride == null) ? fitBossScale(def, scale0, id) : scale0;
      const gap = engageGapFor(def, scale);
      const spacing = boss ? 0 : spacingFor(def, scale);
      const m = {
        id: id, def: def, name: name || def.name, boss: !!boss, scale: scale, elem: def.elem || null, theme: def.theme || null,
        x: x, hp: hp, maxHp: hp, state: 'walk', walkT: -i * 0.055, idleT: -i * 0.22, dyingT: 0, flash: 0, flashA: 0.55, hurtT: 0, crit: false,
        kx: 0, kv: 0, ky: 0, kvy: 0, sqx: 0, sqvx: 0, engageGap: gap, speed: boss ? CFG.BOSS_WALK : 1, spacing: spacing,
      };
      if (hasMotion(def)) initMotion(m);
      return m;
    }
    function dungeonSpawn() {
      const D = S.dungeon, C = DGN[D.kind];
      const M = window.V2M, L = S.field.left, Wd = S.field.w;
      // ✨ 별빛 가루 성소 — 죽지 않는 보스 한 마리 (무한 구간 게이지 ×1 → 깨면 ×2 …)
      //   · ☀️🌙⭐ 15초 변신: D.morph(0·1·2) 단계의 골렘(태양 → 달 → 별)으로 등장 · 속성 elem 도 그 골렘의 것
      if (D.kind === 'dust') {
        const gl = C.golems[Math.max(0, Math.min(C.golems.length - 1, D.morph | 0))];
        const id = gl.bossId; const def = M.monsters[id]; if (!def) return null;
        const scale = fitBossScale(dustFitDef(def), (M.stageScales && M.stageScales[id]) || 0.48);   // 🐉📐 1.0.1 성소 골렘도 상단 한계 클램프
        const cw = (def.bbox[2] - def.bbox[0] + 1) * scale;
        const fx = L + Wd + CFG.SPAWN_PAD + Math.max(0, cw / 2 - CFG.GAP_HALF);
        const hp = dustGaugeHp(D, D.phase);
        const m = dgnMonster(id, fx, hp, true, gl.name + ' ×' + D.phase, 0, scale);
        if (!m) return null;
        m.elem = gl.elem;
        m.auraPhase = D.phase;   // ✨ 오라 색(구간 오를수록 금붏) — renderer drawMonsterOne
        S.monsters.push(m); S.spawned += 1;
        syncFront();
        S.shake = Math.max(S.shake, 3.5);
        return [m];
      }
      if (D.kind === 'gold') {
        const id = C.mobs[D.wave % C.mobs.length]; D.wave += 1;
        const def = M.monsters[id]; if (!def) return null;
        const scale = (M.stageScales && M.stageScales[id]) || 0.28;
        const cw = (def.bbox[2] - def.bbox[0] + 1) * scale;
        const fx = L + Wd + CFG.SPAWN_PAD + Math.max(0, cw / 2 - CFG.GAP_HALF);
        const spacing = spacingFor(def, scale);
        const hp = Math.max(1, Math.round(D.avgHit * C.hpMul * floorGoldHp(D.floor)));   // 🆕 v3.6 — 층당 적 HP ×1.25
        const arr = [];
        for (let i = 0; i < C.batch; i++) {
          const m = dgnMonster(id, fx + i * spacing, hp, false, '황금 ' + def.name, i);
          if (m) arr.push(m);
        }
        for (const m of arr) S.monsters.push(m);
        syncFront();
        return arr;
      }
      const isBossRush = D.kind === 'boss';
      const k = isBossRush ? (D.floor | 0 || 1) : D.stage;   // 👹 v3.7 보스 러시 — 보스 1체 = 1층 (층이 곧 단계)
      const id = C.bosses[(k - 1) % C.bosses.length];
      const def = M.monsters[id]; if (!def) return null;
      const scale = (M.stageScales && M.stageScales[id]) || 0.42;
      const cw = (def.bbox[2] - def.bbox[0] + 1) * scale;
      const fx = L + Wd + CFG.SPAWN_PAD + Math.max(0, cw / 2 - CFG.GAP_HALF);
      let hp;
      if (isBossRush) {
        // 👹 v3.7 — 보스 러시 각 층의 보스 1체: HP = 평균 한 방 × hits[0](8) × 층 배율 1.12^(층-1)
        hp = Math.max(1, Math.round(D.avgHit * C.hits[0] * floorGemHp(D.floor)));
      } else {
        const hi = Math.min(k - 1, C.hits.length - 1);
        const hits = C.hits[hi] * Math.pow(1.28, Math.max(0, k - C.hits.length));
        hp = Math.max(1, Math.round(D.avgHit * hits * floorGemHp(D.floor)));   // 🆕 v3.6 — 층당 적 HP ×1.12
      }
      const nm = (D.kind === 'gem' ? '💎 ' : '') + def.name;
      const m = dgnMonster(id, fx, hp, true, nm, 0);
      if (!m) return null;
      S.monsters.push(m); S.spawned += 1;
      syncFront();
      S.shake = Math.max(S.shake, 3.5);
      return [m];
    }
    // ⏱ v3.2.6 — 보스 러시·별빛 광산: 보스 격파 시 남은 시간 보너스 (+C.timeBonus · 남은 시간은 C.maxLeft 로 클램프)
    //   · D.dur = '현재 제한시간'(초기 C.dur + 누적 보너스) → 남은 시간(D.dur - D.t)·HUD 게이지·결과 정산이 전부 그대로 동작
    //   · 보상 공식·상한(maxStages 10 / maxLv 20)은 변경 0 — 시간이 늘어 더 많은 보스를 만날 기회만 늘어난다 (무한 누적/AFK 방지: maxLeft 클램프)
    //   · 마지막 단계(maxStages/maxLv) 격파 = clearedAll 즉시 종료라 보너스는 그 앞 단계까지만
    function addDungeonTime(ev, D, C, m) {
      if (!C.timeBonus || !C.maxLeft) return 0;
      const before = Math.max(0, D.dur - D.t);
      const after = Math.min(C.maxLeft, before + C.timeBonus);
      const add = Math.round((after - before) * 1000) / 1000;
      if (add <= 0.001) return 0;
      D.dur = D.t + after;
      D.bonus = Math.round(((D.bonus || 0) + add) * 1000) / 1000;
      D.bonusCount = (D.bonusCount || 0) + 1;
      ev.push({ type: 'dungeonTime', kind: D.kind, bonus: add, left: +after.toFixed(3), dur: D.dur, stage: D.stage, bossLv: D.bosses, name: m ? m.name : '', capped: after >= C.maxLeft - 1e-6 });
      return add;
    }
    function dungeonKill(ev, m, info, D) {
      const C = DGN[D.kind];
      let gold = 0, exp = 0, gem = 0, up = false;
      if (D.kind === 'gold') {
        D.kills += 1;
        gold = D.perGold; D.earn.gold += gold;
      } else if (D.kind === 'gem') {
        D.bosses += 1; up = true;
        gold = D.perGold; gem = Math.round((D.bosses === 1 ? C.base : C.step) * floorGemMul(D.floor));   // 🆕 v3.6 — 층수 다이아 배율
        D.earn.gold += gold; D.earn.gems += gem; D.stage = D.bosses + 1;
        if (D.bosses >= C.maxStages) { D.clearedAll = true; D.t = D.dur; }
        else addDungeonTime(ev, D, C, m);   // ⏱ v3.2.6 — 다음 단계 보스로 넘어가며 남은 시간 +6초 (최대 45초)
      } else {
        // 👹 v3.7 — 보스 러시: 보스 1체 처치 = 그 층 클리어 → 즉시 다음 층(floor + 1)으로 연속 등반 (시간이 남는 동안 계속!)
        D.bosses += 1; up = true;
        const flCleared = D.floor | 0 || 1;
        gold = D.perGold; exp = D.perExp;
        // 층에 맞게 누적 지급 — 격파한 층(flCleared) 보스 1체 보상 (다이아 = (gemBase + gemStep×(층−1)) × 층^0.55 · v3.7 ×100 스케일)
        gem = Math.round((C.gemBase + C.gemStep * (flCleared - 1)) * floorGemMul(flCleared));
        D.earn.gold += gold; D.earn.gems += gem; D.earn.exp += exp;
        if (flCleared >= 9999) { D.clearedAll = true; D.t = D.dur; }
        else {
          D.floor = flCleared + 1; D.stage = D.floor;
          D.perGold = Math.round(goldGain(S.stage, true) * C.goldMul * adScrollMul('gold') * floorGoldMul(D.floor));   // 다음 층 보상 갱신
          addDungeonTime(ev, D, C, m);   // ⏱ v3.2.6 — 다음 보스로 넘어가며 남은 시간 +8초 (최대 60초) 유지
        }
      }
      const ke = { type: 'kill', gold: gold, exp: exp, x: m.x, crit: !!info.crit, nebula: !!info.nebula, boss: !!m.boss, m: m, dgn: D.kind };
      if (info.skill) ke.skill = info.skill; else { ke.kind = info.kind; ke.seq = info.seq; ke.gender = info.gender; ke.frame = info.frame; }
      ev.push(ke);
      if (up) ev.push({ type: 'dungeonStage', kind: D.kind, stage: D.kind === 'boss' ? (D.floor | 0) : D.bosses, stages: D.bosses, bossLv: D.bosses, gems: gem, gold: gold, exp: exp, name: m.name, floor: D.kind === 'boss' ? (D.floor | 0) : (D.floor | 0 || 1), clearedFloor: D.kind === 'boss' ? Math.max(0, (D.floor | 0) - 1) : 0 });
      S.pauseT = C.pause;
    }
    // ✨ 별빛 가루 성소 — 누적 딜 기록 (평타·스킬 피해가 한 번 들어올 때마다 더한다 — 과잉 피해도 전부 포함)
    function trackDustDamage(dmg) {
      const D = S.dungeon;
      if (D && D.on && D.kind === 'dust' && dmg > 0) D.dmg += dmg;
    }
    // ☀️🌙⭐ 20초 변환 — 0~20s 태양 골렘 → 20~40s 달 골렘 → 40~60s 별 골렘 (게임 시간 D.t 기준)
    //   · 20.0s / 40.0s 에 도달하면 즉시 교체하지 않고 ZIP16 switch 8F(1.19s)를 먼저 재생 —
    //     frame 4(idx 3) 백색 섬광 순간에 스프라이트(id·def)·속성(elem)·이름 교체 + dustMorph 이벤트(배너·HUD) + 섬광/오라 링
    //   · HP 게이지 · 구간(phase) · 누적 딜 · 보상은 그대로 (전투 규칙 무변경 · 1× === 2×)
    function dustMorphCheck(ev, D) {
      const C = DGN.dust, G = C.golems;
      const seg = Math.max(0, Math.min(G.length - 1, Math.floor(D.t / C.morphEvery)));
      if (seg <= (D.morph | 0)) return false;
      const m = S.monsters[0] || null;
      if (m && m.moMode === 'switch') return false;             // 변환 모션 재생 중 — 섬광 프레임에서 교체
      const from = G[D.morph | 0], to = G[seg];
      const M = window.V2M;
      const swKey = from.elem + '_to_' + to.elem;   // sun_to_moon · moon_to_star · star_to_sun (V2M.golemSwitch)
      if (m && M && M.golemSwitch && M.golemSwitch[swKey]) {
        m.moMode = 'switch'; m.moSwitch = swKey; m.moSeg = seg; m.moFrom = from.elem; m.moTo = to.elem;
        m.moT = 0; m.moAtkT = 0; m.moIdx = -1;
        return true;
      }
      // 폴백(스위치 아트 없을 때) — 즉시 교체
      D.morph = seg;
      if (m && M && M.monsters && M.monsters[to.bossId]) {
        m.id = to.bossId; m.def = M.monsters[to.bossId]; m.elem = to.elem;
        m.name = to.name + ' ×' + D.phase;
        m.flash = 0.055; m.flashA = 0.62;
        dustFitScale(m);   // 원소 변신 뒤에도 같은 상단 한계 클램프 (3원소 bbox 동일 → 보통 그대로)
      }
      S.shake = Math.max(S.shake, 4.6);
      S.hitFlash = Math.max(S.hitFlash || 0, 0.24);
      ev.push({ type: 'dustMorph', from: from.elem, to: to.elem, seg: seg, elem: to.elem, bossId: to.bossId,
                glyph: to.glyph, name: to.name, phase: D.phase, t: +D.t.toFixed(3), x: m ? m.x : null,
                banner: from.glyph + ' → ' + to.glyph + ' ' + to.name.replace(' 골렘', '') + ' 속성 변환!' });
      return true;
    }
    // ✨ 별빛 가루 성소 — 등장 연출 틱 (ZIP(30) entrance_1..8 3.0초 + 클로즈업 줌 인 0.30s/마지막 0.45s 아웃)
    //   · D.t(타이머)는 0 에서 완전 정지 → 연출 종료(c.t ≥ 3.0s) 틱 다음부터 60.0초 카운트 시작
    //   · idx 4 = 기 모음(충전) · idx 5 = 폭발(강한 셰이크 5.6px) · idx 7 = 위협 포즈(포효) — 1× === 2× (고정 틱 누적만)
    //   · 종료(golemArrive): 전투 자리에서 바로 교전 시작 · 60.0초 카운트 · 탭 스킵(skipBossIntro)도 같은 종료 경로
    function dustCineStep(dt, ev, D) {
      const C = DGN.dust, E = C.cine, c = D.cine, m = S.monsters[0] || null;
      dustFitScale(m);   // 1.0.1 — 던전 레이아웃(in-dungeon · BOSS HP 바 .on 상태)이 잡힌 첫 틱부터 전투와 같은 클램프 스케일
      c.t += dt;
      const DUR = E.durs, dur = E.dur || (function () { let s0 = 0; for (let i = 0; i < DUR.length; i++) s0 += DUR[i]; return s0; })();
      // ① entrance 프레임 인덱스 — durations_ms 누적
      let idx = 0, acc = 0;
      for (let i = 0; i < DUR.length; i++) { if (c.t >= acc + DUR[i]) { acc += DUR[i]; idx = i + 1; } else break; }
      if (idx > DUR.length - 1) idx = DUR.length - 1;
      const ending = c.t >= dur - 1e-9;
      if (m) { m.moMode = 'enter'; m.moIdx = idx; }
      if (idx !== c.idx) {
        c.idx = idx;
        if (!ending) {
          const G = C.golems, gl = G[Math.max(0, Math.min(G.length - 1, D.morph | 0))] || G[0];
          const eg = (m && m.elem) || gl.elem;
          if (idx === E.charge) {
            S.shake = Math.max(S.shake, E.shakeCharge);
            ev.push({ type: 'golemCharge', elem: eg, x: m ? m.x : null, frame: idx, intro: true });
          } else if (idx === E.burst) {
            S.shake = Math.max(S.shake, E.shakeBurst);
            S.hitFlash = Math.max(S.hitFlash || 0, E.flashBurst);
            ev.push({ type: 'golemSlam', elem: eg, x: m ? m.x : null, frame: idx, intro: true });
          } else if (idx === E.roar) {
            S.shake = Math.max(S.shake, E.shakeRoar);
            S.hitFlash = Math.max(S.hitFlash || 0, E.flashRoar);
            ev.push({ type: 'golemRoar', elem: eg, x: m ? m.x : null, name: E.name, glyph: E.glyph, frame: idx, intro: true });
          }
        }
      }
      // ② 카메라 클로즈업 — 줌 인(easeOut 0.30s) → 유지 → 마지막 zoomOut 0.45s(easeInOut, 3.0s 에 정확히 1.0)
      const t = Math.min(c.t, dur), outStart = dur - E.zoomOut;
      let z, dim;
      if (t < E.zoomIn) { const k = clamp(t / E.zoomIn, 0, 1); const e = 1 - Math.pow(1 - k, 3); z = 1 + (E.zoom - 1) * e; dim = e; c.phase = 'in'; }
      else if (t < outStart) { z = E.zoom; dim = 1; c.phase = 'enter'; }
      else { let k = clamp((t - outStart) / Math.max(1e-6, E.zoomOut), 0, 1); k = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; z = E.zoom - (E.zoom - 1) * k; dim = 1 - k; c.phase = 'out'; }
      c.zoom = z; c.dim = dim; c.cx = m ? m.x + (m.kx || 0) : c.cx;
      // ③ 연출 종료 → 정식 전투 시작 (60.0초 타이머는 이 틱 다음부터 · 걷어오기 없음)
      if (ending) {
        c.on = false; c.zoom = 1; c.dim = 0; c.t = dur; D.cine = null;
        if (m) {
          m.state = 'idle'; m.idleT = 0;
          // 도착 뒤 — 🚶✨ ZIP(31) 새 idle 4F 숨쉬기로 1.40s 대기 (기존 걷기 시계 0.70s 를 그대로 이어받아 walkFor(2.10) → 첫 공격 시각 불변)
          const hasId = hasIdle(m.def);
          m.moMode = hasId ? 'idle' : 'walk'; m.moT = C.walkFoot[1] * C.walkFrame; m.moIdx = hasId ? 0 : C.walkFoot[1]; m.moAtkT = 0; m.moWait = 0;
        }
        S.shake = Math.max(S.shake, 3.4);
        ev.push({ type: 'golemArrive', elem: m ? m.elem : null, x: m ? +m.x.toFixed(2) : 0, frame: C.walkFoot[1], amp: C.approach.arriveShake, intro: true });
        ev.push({ type: 'dustCineEnd', t: 0 });
      }
    }
    // 🦖🚶 별빛 가루 성소 — 걸어오기(approach): spawnX → targetX · 60.0초 타이머는 도착까지 계속 정지
    //   · 걷기 8F 시계(moT)를 줌 아웃에서 그대로 이어받아 '다음 착지(0.70s 간격)' 시각에 도착하도록 dur 자동 결정(1.40~1.80s)
    //   · 착지 순간마다 hitch(0.05s) '멈칫' — 발을 내려놓고 몸이 눌리는 무게감 (그 0.05s 동안 이동 정지 + 셰이크 2.3/1.6px + 먼지 + 낮은 쿵)
    //   · 도착(golemArrive): arriveShake 2.8px 쿵 + 충격파 링 → 그 틱부터 정식 전투·60.0초 카운트 시작(영웅 평타·스킬 개방)
    function startDustApproach(ev, D, m) {
      const C = DGN.dust, A = C.approach;
      if (!m) return;
      const step = C.walkFoot[1] * C.walkFrame;            // 0.70s — 착지(idx 0·4) 간격
      const x0 = m.x, x1 = S.hero.x + m.engageGap;
      let rem = step - (m.moT % step);                    // 다음 착지까지 남은 시간
      if (rem <= 1e-6 || rem > step) rem = step;
      let dur = rem;
      while (dur < A.minDur - 1e-6) dur += step;          // 1.40~1.80s 안의 착지 시각에 도착
      if (dur > A.maxDur + 1e-6) dur = A.maxDur;
      dur = Math.round(dur * 1000) / 1000;
      const foot = [];
      for (let tf = rem; tf < dur - 1e-6; tf += step) foot.push(Math.round(tf * 1000) / 1000);
      D.approach = { on: true, t: 0, dur: dur, x0: x0, x1: x1, foot: foot, step: step };
      ev.push({ type: 'golemApproach', elem: m.elem, x0: +x0.toFixed(2), x1: +x1.toFixed(2), dur: dur, foot: foot.slice() });
    }
    function dustApproachStep(dt, ev, D) {
      const C = DGN.dust, A = C.approach, ap = D.approach, m = S.monsters[0];
      if (!ap || !m) { if (ap) ap.on = false; return; }
      ap.t += dt;
      // 착지 직후 hitch 초 '멈칫'을 뺀 실이동 시간으로 0→1 진행 (도착은 ap.dur 틱에 정확히 1)
      let used = 0;
      for (let i = 0; i < ap.foot.length; i++) { if (ap.t > ap.foot[i]) used += Math.min(ap.t - ap.foot[i], A.hitch); }
      const k = clamp((ap.t - used) / Math.max(1e-6, ap.dur - ap.foot.length * A.hitch), 0, 1);
      m.x = ap.x0 + (ap.x1 - ap.x0) * k;
      // 걷기 8F 시계 — 줌 아웃에서 이어진 moT 를 그대로 이어 간다 (프레임 튐 0)
      m.moT += dt;
      const wi = Math.floor(m.moT / C.walkFrame) % 8;
      const arriving = ap.t >= ap.dur - 1e-6;
      if (wi !== m.moIdx) {
        m.moIdx = wi;
        if (wi === C.walkFoot[0] || wi === C.walkFoot[1]) {
          const foot = wi === C.walkFoot[0] ? 2.3 : 1.6;
          if (!arriving) {
            S.shake = Math.max(S.shake, foot);
            ev.push({ type: 'golemStep', elem: m.elem, x: +m.x.toFixed(2), frame: wi, amp: foot, stage: 'approach' });
          }
        }
      }
      if (arriving) {
        // 도착 — 영웅 앞(targetX)에 닿은 순간: 묵직한 쿵 + 충격파 링 → 이 틱부터 60.0초 카운트
        m.x = ap.x1;
        m.moIdx = C.walkFoot[1];
        // 도착 뒤 — 착지 프레임(idx 4)에 발을 딛고 이어서 한 바퀴(1.40s) 제자리 걷고 → walkFor(2.10) 도달 시 첫 공격
        m.moT = C.walkFoot[1] * C.walkFrame;
        S.shake = Math.max(S.shake, A.arriveShake);
        ev.push({ type: 'golemArrive', elem: m.elem, x: +m.x.toFixed(2), frame: m.moIdx, amp: A.arriveShake });
        ap.on = false;
      }
    }
    // ✨ 별빛 가루 성소 — 96프레임 모션 상태기계 (walk ↔ attack ↔ switch) — 전부 게임 틱(dt=1/60) 누적 → 1× === 2×
    //   · 걷기 0.175s/프레임(8F 한 바퀴 1.40s) · 12프레임(2.10s) 걷고 → 공격 8F(1.67s) → 다시 걷기 (약 3.77s 주기)
    //   · 착지 프레임 1·5(idx 0·4): 미세 셰이크 1.6~2.3px + 먼지 + 낮은 쿵(golemStep)
    //   · 공격 4(idx 3): 주먹 충전 글로우(golemCharge) · 공격 6(idx 5): 셰이크 5px + 충격파 + 저음 쾅(golemSlam)
    //   · 속성 변환 switch 8F(1.19s): idx 3 백색 섬광에서 교체 → 끝나면 새 속성 걷기로 연결
    function golemMotionStep(dt, ev, D) {
      const C = DGN.dust, m = S.monsters[0];
      if (!m || !m.moMode || m.moMode === 'enter') return;
      if (m.moMode === 'switch') {
        m.moAtkT += dt;
        const SD = C.switchDurs;
        let idx = 0, acc = 0;
        while (idx < SD.length && m.moAtkT >= acc + SD[idx]) { acc += SD[idx]; idx++; }
        if (idx >= SD.length) { const hi = hasIdle(m.def); m.moMode = hi ? 'idle' : 'walk'; m.moT = 0; m.moIdx = hi ? 0 : -1; m.moAtkT = 0; return; }
        if (idx !== m.moIdx) {
          m.moIdx = idx;
          if (idx === C.switchFlash) {
            const G = C.golems, sg = Math.max(0, Math.min(G.length - 1, m.moSeg | 0));
            const to = G[sg], from = G[Math.max(0, sg - 1)];
            const M = window.V2M;
            D.morph = sg;
            if (to && M && M.monsters && M.monsters[to.bossId]) {
              m.id = to.bossId; m.def = M.monsters[to.bossId]; m.elem = to.elem;
              m.name = to.name + ' ×' + D.phase;
              m.flash = 0.055; m.flashA = 0.62;
              dustFitScale(m);   // 원소 변신 뒤에도 같은 상단 한계 클램프 (3원소 bbox 동일 → 보통 그대로)
            }
            m.auraPhase = D.phase;
            S.shake = Math.max(S.shake, 4.6);
            S.hitFlash = Math.max(S.hitFlash || 0, 0.24);
            ev.push({ type: 'dustMorph', from: from.elem, to: to.elem, seg: sg, elem: to.elem, bossId: to.bossId,
                      glyph: to.glyph, name: to.name, phase: D.phase, t: +D.t.toFixed(3), x: m.x,
                      banner: from.glyph + ' → ' + to.glyph + ' ' + to.name.replace(' 골렘', '') + ' 속성 변환!' });
          }
        }
        return;
      }
      if (m.moMode === 'attack') {
        m.moAtkT += dt;
        const AD = C.attackDurs;
        let idx = 0, acc = 0;
        while (idx < AD.length && m.moAtkT >= acc + AD[idx]) { acc += AD[idx]; idx++; }
        if (idx >= AD.length) { const hi = hasIdle(m.def); m.moMode = hi ? 'idle' : 'walk'; m.moT = 0; m.moIdx = hi ? 0 : -1; m.moAtkT = 0; return; }
        if (idx !== m.moIdx) {
          m.moIdx = idx;
          if (idx === C.attackCharge) {
            m.flash = Math.max(m.flash || 0, 0.05); m.flashA = 0.30;
            ev.push({ type: 'golemCharge', elem: m.elem, x: m.x, frame: idx });
          } else if (idx === C.attackSlam) {
            S.shake = Math.max(S.shake, 5.0);
            S.hitFlash = Math.max(S.hitFlash || 0, 0.16);
            ev.push({ type: 'golemSlam', elem: m.elem, x: m.x, frame: idx });
          }
        }
        return;
      }
      // 🚶✨ ZIP(31) — 전투 교전 대기(state idle)는 새 idle 4F 숨쉬기 루프 · 실제로 걸어오는 approach 중에만 walk 8F (제자리 걷기 moonwalk 제거)
      if (m.moMode === 'walk' && m.state === 'idle' && hasIdle(m.def)) { m.moMode = 'idle'; m.moIdx = 0; }
      if (m.moMode === 'idle') {
        m.moT += dt;
        const IW = m.def.anim.idle.length;
        const iIdx = Math.floor(m.moT / idleDurOf(m.def)) % IW;
        if (iIdx !== m.moIdx) m.moIdx = iIdx;
        if (m.state === 'idle' && m.moT >= C.walkFor) {
          m.moMode = 'attack'; m.moAtkT = 0; m.moIdx = -1; m.moT = 0;
          ev.push({ type: 'golemWindup', elem: m.elem, x: m.x });
        }
        return;
      }
      // 걷기 — 실제 이동(approach) 중에만 8F 걷기 모션
      m.moT += dt;
      const idx = Math.floor(m.moT / C.walkFrame) % 8;
      if (idx !== m.moIdx) {
        m.moIdx = idx;
        if (m.state === 'idle') {
          const foot = idx === C.walkFoot[0] ? 2.3 : (idx === C.walkFoot[1] ? 1.6 : 0);
          if (foot) {
            S.shake = Math.max(S.shake, foot);
            ev.push({ type: 'golemStep', elem: m.elem, x: m.x, frame: idx, amp: foot });
          }
        }
      }
      if (m.state === 'idle' && m.moT >= C.walkFor) {
        m.moMode = 'attack'; m.moAtkT = 0; m.moIdx = -1; m.moT = 0;
        ev.push({ type: 'golemWindup', elem: m.elem, x: m.x });
      }
    }

    // ✨ 구간 돌파 — 게이지가 0 이 되어도 보스는 죽지 않고, 다음 구간 ×phase+1 게이지가 꽉 차게 다시 선다 (PHASE UP!)
    function dustRaisePhase(ev, m, info, D) {
      D.phase += 1;
      const hp = dustGaugeHp(D, D.phase);
      m.hp = hp; m.maxHp = hp; m.state = 'idle';
      const glp = DGN.dust.golems[Math.max(0, Math.min(DGN.dust.golems.length - 1, D.morph | 0))];
      m.name = glp.name + ' ×' + D.phase;
      m.auraPhase = D.phase;
      m.flash = 0.055; m.flashA = 0.62;
      S.shake = Math.max(S.shake, 5.2);
      S.hitFlash = Math.max(S.hitFlash || 0, 0.28);
      const b = dustBreakdown(D.phase, D.dmg, D.avgHit);
      ev.push({ type: 'dustPhase', phase: D.phase, cleared: D.phase - 1, gaugeMax: hp, dmg: Math.round(D.dmg), dust: b.total, phaseBonus: b.phase, x: m.x, name: m.name });
    }
    // 🎰 필드 장비 드랍 — ① 추첨(fieldDropRoll: 상태 변경 없음) ② 지급(grantFieldDrop: 보유 맵 +1 + 'drop' 이벤트)
    //   · 일반 3.0% · 보스 30% · 등급 일반 78% · 희귀 18% · 영웅 4% (전설 이상 없음) · 단계 T1 60 · T2 32 · T3 8% · 부위 균등
    function fieldDropRoll(isBoss, stage) {
      const FC = CFG.FIELD_DROP;
      // 🚀🌌 쾌속 곡선: 일반몹 드랍 확률 × paceRewardMul — 스테이지당 기대 드랍 수는 100마리 시절과 동일
      const rate = isBoss ? FC.boss : FC.normal * paceRewardMul(stage == null ? S.stage : stage);
      if (!(Math.random() < rate)) return null;
      const GT = (isBoss && FC.gradesBoss) ? FC.gradesBoss : FC.grades;   // v3.1 - normal: normal/rare only, boss: epic included
      const rG = Math.random() * 100; let gi = 0, acc = 0;
      for (let k = 0; k < GT.length; k++) { acc += GT[k] * 100; if (rG < acc) { gi = k; break; } gi = GT.length - 1; }
      const rT = Math.random() * 100; let st = 1, acc2 = 0;
      for (let k = 0; k < FC.tiers.length; k++) { acc2 += FC.tiers[k]; if (rT < acc2) { st = k + 1; break; } st = 1; }
      const cat = FC.cats[Math.floor(Math.random() * FC.cats.length) % FC.cats.length];
      return { grade: gi, stage: st, cat: cat };
    }
    function grantFieldDrop(grade, cat, stage, x, isBoss) {
      const E3 = window.V2Equip3; if (!E3) return null;
      const gi = Math.max(0, Math.min(2, grade | 0));
      const cat2 = (cat === 'armor' || cat === 'ring') ? cat : 'weapon';
      const st = Math.max(1, Math.min(4, stage | 0 || 1));
      const g = E3.gradeInfo(gi);
      const id = cat2 === 'weapon' ? (g.key + '_' + st) : ((cat2 === 'armor' ? 'a' : 'r') + gi + '_' + st);
      const it = E3.byId(id); if (!it) return null;
      const own = ownedMapOf(cat2);
      const isNew = !((own[id] | 0) > 0);
      own[id] = Math.min(9999, (own[id] | 0) + 1);
      return { type: 'drop', id: id, cat: cat2, grade: gi, stage: st, name: it.name, full: g.name + ' ' + it.sub + ' · ' + it.name,
        col: it.col, glow: it.glow, isNew: isNew, boss: !!isBoss, x: x != null ? +(+x).toFixed(2) : null, count: own[id] };
    }
    function rollFieldDrop(isBoss, x) {
      const r = fieldDropRoll(isBoss, S.stage); if (!r) return null;
      return grantFieldDrop(r.grade, r.cat, r.stage, x, isBoss);
    }
    // 검증/프리뷰용 — 드랍 1회를 즉시 지급하고 다음 update 이벤트로 흘려보낸다 (등급 0~2 · 부위 · 단계 지정)
    function forceFieldDrop(grade, cat, stage, isBoss) {
      const e = grantFieldDrop(grade == null ? 0 : grade, cat || 'weapon', stage == null ? 1 : stage,
        (S.hero ? S.hero.x : 120) + 40, !!isBoss);
      if (e) S.evQ.push(e);
      return e;
    }
    // ⏱ 보스 시간 초과 — 보스를 물리고 그전 일반 파밍 스테이지로 복귀 + [보스 도전] 게이트를 연다
    function bossTimeout(ev, m) {
      const bossStage = S.stage, farmStage = Math.max(1, bossStage - 1);
      flushPendingKills(ev);
      S.monsters.length = 0; S.dying.length = 0; syncFront();
      S.stage = farmStage; S.stageKills = Math.floor(stageNeed(farmStage) / 2); S.spawned = S.stageKills;   // v3.2.2 — 보스 실패 시 진행도 절반 유지
      S.phase = 'battle'; S.clearT = 0; S.pauseT = CFG.RESPAWN; S.hitstop = 0; S.shake = 0;
      S.bossGate = { stage: bossStage, from: farmStage };
      resetHeroState();
      S.heroHkx = 0; S.heroHkv = 0; S.heroHkSoft = false; S.heroHurtT = 0; S.heroInvulnT = 0; S.heroHurtAnim = null; S.heroCastAnim = null; S.heroHurtCd = 0;
      ev.push({ type: 'bossTimeout', stage: farmStage, bossStage: bossStage, name: m.name, bossId: m.id, x: m.x,
        bossHp: Math.round(Math.max(0, m.hp || 0)), bossMaxHp: Math.round(m.maxHp || 0), bossLeftPct: +(m.maxHp ? Math.max(0, Math.min(1, m.hp / m.maxHp)) * 100 : 0).toFixed(1) });
    }
    // ⏱ 스테이지 보스 30.0초 카운트다운 — WARNING 걸어오기(ap.on) 중에는 정지 · 0.0초 도달 시 true
    function stageBossTimerStep(dt, ev) {
      const m = S.monsters[0];
      if (!m || !m.boss || !m.bossTimed) return false;
      if (m.ap && m.ap.on) return false;
      m.bossT = Math.max(0, m.bossT - dt);
      if (m.bossT > 1e-6) return false;
      m.bossT = 0;
      bossTimeout(ev, m);
      return true;
    }
    // 💀 영웅 사망 연출 시작 — HP 0 그대로 1.75s 쓰러짐 (부활 카운트다운 없음)
    //   · where: 'main'(메인 스테이지) · 'dungeon'(일일 던전 3종) · 'promo'(승급 시험) — 끝난 뒤 처리만 다르다
    function startHeroDeath(ev) {
      if (S.dead) return;
      S.heroHp = 0; S.hitstop = 0;
      S.heroHurtAnim = null; S.heroCastAnim = null;   // 💀 HP 0 이면 ZIP(23) 사망 6F 가 최우선 — 피격 모션은 즉시 종료
      const inDungeon = !!(S.dungeon && S.dungeon.on);
      const inPromo = !!(S.promo && S.promo.on);
      const where = inDungeon ? 'dungeon' : (inPromo ? 'promo' : 'main');
      S.dead = { on: true, t: 0, dur: CFG.HERO_DEATH.dur, stage: S.stage, boss: where === 'main' && isBossStage(S.stage), where: where,
                 kind: inDungeon ? S.dungeon.kind : null, tier: inPromo ? S.promo.tier : null };
      ev.push({ type: 'heroDown', stage: S.stage, boss: !!(S.dead.boss), x: +(+S.hero.x).toFixed(2), dur: CFG.HERO_DEATH.dur,
                where: where, kind: S.dead.kind, tier: S.dead.tier });
    }
    // 💀 쓰러진 뒤 메인 전장 복귀 — 풀피 + 피격·보호막·흡혈 상태 초기화 (메인 스테이지 진행도는 스냅샷 그대로)
    function restoreAfterDeath() {
      resetHeroState();
      S.heroInvulnT = 1.0; S.heroHurtT = 0; S.heroHkx = 0; S.heroHkv = 0; S.heroHkSoft = false; S.heroHitT = -99;
      S.heroHurtAnim = null; S.heroCastAnim = null; S.heroHurtCd = 0; S.shieldHp = 0; S.shieldMax = 0; S.shieldDR = 0; S.shieldBroken = false; S.leechCd = 0;
      S.hitstop = 0; S.shake = 0; S.hitFlash = 0; S.dead = null;
      if (S.heroMaxHp) S.heroHp = S.heroMaxHp;
    }
    function updateHeroDeath(dt, ev) {
      const D = S.dead; if (!D) return;
      D.t += dt;
      if (D.t < D.dur) return;
      const deathStage = D.stage, wasBoss = !!D.boss, where = D.where || 'main';
      S.dead = null;
      // ⚔️🛡️ 던전 3종 — HP 0 = 즉시 종료(실패·쓰러짐) · 그때까지 쌓은 보상은 기존 timeout 정산 그대로 지급 · 열쇠 추가 차감 0
      //   · 보스 사망 모션 중이던 처치가 있으면 finishDungeon 내부의 flushPendingKills 가 먼저 정산 (유실·중복 0)
      if (where === 'dungeon' && S.dungeon && S.dungeon.on) {
        finishDungeon(ev, 'death');
        restoreAfterDeath();
        return;
      }
      // ⚔️🛡️ 승급 시험 — HP 0 = 시험 실패 → 기존 메인 스테이지로 풀피 복귀 (티어·재화 변동 0)
      if (where === 'promo' && S.promo && S.promo.on) {
        finishPromotion(ev, 'death');
        restoreAfterDeath();
        return;
      }
      // 🐉☠️ 메인 — 보스 사망 모션 중이던 처치가 있으면 먼저 정산 (유실 0 · 중복 정산 0)
      flushPendingKills(ev);
      const farmStage = Math.max(1, deathStage - 1);
      S.monsters.length = 0; S.dying.length = 0; syncFront();
      S.stage = farmStage; S.stageKills = Math.floor(stageNeed(farmStage) / 2); S.spawned = S.stageKills;   // v3.2.2 — 보스 실패 시 진행도 절반 유지
      S.phase = 'battle'; S.clearT = 0; S.pauseT = CFG.RESPAWN; S.hitstop = 0; S.shake = 0;
      if (wasBoss) S.bossGate = { stage: deathStage, from: farmStage };
      restoreAfterDeath();
      ev.push({ type: 'heroRevive', stage: farmStage, deathStage: deathStage, bossGate: wasBoss, retryStage: wasBoss ? deathStage : null,
        name: stageInfo(farmStage).name });
    }
    // 공통 처치 처리 — 메인 스테이지와 던전이 같은 입구를 쓴다
    //  🐉☠️ ZIP(27) 사망 모션 보유 몬스터(보스 13종)는 death_1..6(2.38s) 재생이 끝난 뒤 보상·진행을 정산한다
    function killMonster(ev, m, info) {
      // ✨ 별빛 가루 성소의 수호자는 죽지 않는다 — 게이지가 0 이 되면 다음 구간 게이지로 다시 채운다
      const Dq = (S.dungeon && S.dungeon.on && S.dungeon.kind === 'dust') ? S.dungeon : null;
      if (Dq) { dustRaisePhase(ev, m, info || {}, Dq); return; }
      const idx = S.monsters.indexOf(m);
      if (idx >= 0) S.monsters.splice(idx, 1);
      m.state = 'dying'; m.dyingT = 0;
      S.dying.push(m);
      syncFront();
      const dm = deathMetaOf(m);
      if (dm) {
        const D0 = (S.dungeon && S.dungeon.on) ? S.dungeon : null;
        const P0 = (S.promo && S.promo.on) ? S.promo : null;
        m.deathOn = true; m.deathEnd = dm.total + dm.fade; m.deathResolveAt = dm.total;
        m.pendingKill = { done: false, at: dm.total, hold: !!m.boss, ctx: D0 ? 'dungeon' : (P0 ? 'promo' : 'main'), info: info || {}, D: D0, P: P0 };
        ev.push({ type: 'bossDeath', id: m.id, name: m.name, boss: !!m.boss, ctx: m.pendingKill.ctx, dgn: D0 ? D0.kind : null,
          x: +(+m.x).toFixed(2), dur: +dm.total.toFixed(3), fade: dm.fade, stage: S.stage, scale: +(+m.scale).toFixed(3) });
        return;
      }
      applyKill(ev, m, info);
    }
    // 현재 컨텍스트(메인 · 던전 · 승급)에 맞게 처치 정산
    function applyKill(ev, m, info) {
      const D = (S.dungeon && S.dungeon.on) ? S.dungeon : null;
      if (D) { dungeonKill(ev, m, info || {}, D); return; }
      const P = (S.promo && S.promo.on) ? S.promo : null;
      if (P) { promoKill(ev, m, info || {}, P); return; }
      mainKill(ev, m, info);
    }
    function mainKill(ev, m, info) {
      // 📜 광고 버프 스크롤 — 실제 몬스터 처치 골드·EXP 에 ×2.0 (스크롤 비활성·만료 시 ×1.0 = 기존과 완전 동일)
      const gold = Math.round(goldGain(S.stage, m.boss) * adScrollMul('gold'));
      const exp = Math.round(expGain(S.stage, m.boss) * expMul(true));   // v3.7 — 수확+스크롤 합산 상한 +100% · 행운 SP EXP
      S.gold += gold; S.exp += exp; S.kills += 1; S.stageKills += 1;
      const ke = { type: 'kill', gold: gold, exp: exp, x: m.x, crit: !!(info && info.crit), nebula: !!(info && info.nebula), boss: !!m.boss, m: m };
      if (info && info.skill) ke.skill = info.skill; else { ke.kind = info && info.kind; ke.seq = info && info.seq; ke.gender = info && info.gender; ke.frame = info && info.frame; }
      ev.push(ke);
      // 🎰 필드 장비 드랍 — 일반 3.0% · 스테이지 보스 30% (보유 수량에 실제 +1 · 일반 78% · 희귀 18% · 영웅 4%)
      const dr = rollFieldDrop(!!m.boss, m.x);
      if (dr) ev.push(dr);
      const need = stageNeed(S.stage);
      if (S.stageKills >= need) {
        // 100번째 처치(또는 보스 처치) → '스테이지 클리어' 리본 + 💎 드립(일반 +10 · 보스 +50) → CLEAR_T 뒤 다음 스테이지
        // ⏱ 보스 시간 초과·사망 후 파밍 고정(bossGate.from) 중에는 다음 층으로 올라가지 않고 같은 스테이지를 반복한다
        S.phase = 'clear'; S.clearT = 0;
        // v3.1 P0 - diamonds only on the FIRST clear of this stage (repeat clear: 0 gem)
        const firstClear = (S.stage | 0) > (S.clearHi | 0);
        const gem = firstClear ? gemClearReward(S.stage) : 0;
        if (firstClear) { S.clearHi = S.stage | 0; writeClearHi(S.clearHi); }
        S.gems += gem;
        const cg = Math.round(clearGold(S.stage) * adScrollMul('gold'));   // 📜 골드 스크롤 — 스테이지 클리어 보너스 골드에도 ×2.0
        S.gold += cg;
        const loopGate = !!(S.bossGate && S.bossGate.from === S.stage);
        ev.push({ type: 'stageClear', stage: S.stage, gems: gem, firstClear: firstClear, gold: cg, boss: isBossStage(S.stage), goldMul: stageGoldMult(S.stage), loop: loopGate });
      } else if (S.monsters.length === 0 && S.spawned < need) {
        // 한 배치 전멸 → 호흡 (BATCH_PAUSE) 뒤 다음 배치가 새 줄로 걸어 들어온다
        S.pauseT = CFG.BATCH_PAUSE;
      }
    }
    // 사망 모션 재생이 끝난 몬스터의 보류된 처치 정산
    function resolvePendingKill(ev, d) {
      const pk = d && d.pendingKill;
      if (!pk || pk.done) return false;
      pk.done = true;
      if (pk.ctx === 'dungeon') { if (pk.D && pk.D.on) dungeonKill(ev, d, pk.info, pk.D); }
      else if (pk.ctx === 'promo') { if (pk.P && pk.P.on) promoKill(ev, d, pk.info, pk.P); }
      else mainKill(ev, d, pk.info);
      return true;
    }
    function flushPendingKills(ev) {
      for (const d of S.dying) { if (d.pendingKill && !d.pendingKill.done) resolvePendingKill(ev, d); }
    }
    // 보스(테마·던전 보스·승급 보스) 사망 모션 재생 중에만 다음 스폰·행군을 잠근다 — 중간 보스(일반몹 취급)는 전투 계속
    function bossDeathHold() {
      for (const d of S.dying) { if (d.pendingKill && !d.pendingKill.done && d.pendingKill.hold) return true; }
      return false;
    }
    // dying 진행 공용 헬퍼 — 보류된 처치 정산 시점 · 사망 모션 종료 시점에 맞춰 제거
    function advanceDying(dt, ev) {
      for (let i = S.dying.length - 1; i >= 0; i--) {
        const d = S.dying[i];
        d.flash = Math.max(0, d.flash - dt);
        d.hurtT = Math.max(0, d.hurtT - dt);
        d.dyingT += dt;
        springStep(d, dt);
        if (d.pendingKill && !d.pendingKill.done && d.dyingT >= d.pendingKill.at - 1e-9) resolvePendingKill(ev, d);
        if (d.dyingT >= (d.deathEnd || CFG.DEATH_T)) S.dying.splice(i, 1);
      }
    }
    // 던전 틱 — 메인 update 의 몬스터/blur 진행만 갈아끼우고 영웅 행동은 updateAction 공용 경로를 탄다
    function updateDungeon(dt, st, ev) {
      const D = S.dungeon, C = DGN[D.kind], h = S.hero;
      advanceDying(dt, ev);
      for (const q of S.monsters) {
        q.flash = Math.max(0, q.flash - dt);
        q.hurtT = Math.max(0, q.hurtT - dt);
        if (q.lungeT > 0) q.lungeT = Math.max(0, q.lungeT - dt);   // 🛠️ v3.1 몬스터 공격 런지 잔여 시간
        if (q.roarT > 0) q.roarT = Math.max(0, q.roarT - dt);      // 🛠️ v3.1 보스 도착 포효 잔여 시간
        springStep(q, dt);
        if (D.kind === 'dust' && q.moMode) continue;        // 성소 골렘 — 96F 모션 시계(moT/moAtkT)를 따로 누적
        if (q.state === 'idle') q.idleT += dt;
        else if (q.state === 'walk') q.walkT += dt;
      }
      syncFront();
      // ✨ 별빛 가루 성소 — 등장 컷신(WARNING! + 클로즈업 3.14s) 동안 60.0초 타이머·영웅 행동·스킬 쿨 완전 정지
      if (D.kind === 'dust' && D.cine && D.cine.on) { dustCineStep(dt, ev, D); return; }
      // 🦖🚶 걸어오기(approach) — 도착까지 60.0초 타이머 정지 (영웅은 제자리 걷기·경계만, AUTO 스킬/평타 잠금)
      if (D.kind === 'dust' && D.approach && D.approach.on) {
        dustApproachStep(dt, ev, D);
        if (D.approach && D.approach.on) { updateAction(dt, st, ev); return; }
        // 도착한 이 틱은 아래 정상 전투 경로로 이어져 D.t 가 0 → 1/60 부터 카운트된다
      }
      // ☀️🌙⭐ 별빛 가루 성소 — 60초 종료: 현재 원소 골렘의 death_1..6 폭발 소멸 연출 재생 중 (타이머·전투 정지 · 보상 수치 동일)
      if (D.kind === 'dust' && D.dying) {
        D.dying.t += dt;
        const gm = S.monsters[0];
        if (gm) gm.dyingT = D.dying.t;
        if (D.dying.t >= D.dying.dur - 1e-9) finishDungeon(ev, 'timeout');   // 소멸 연출 끝 → 결과 정산·결과 창
        return;
      }
      D.t += dt;
      // ☀️🌙⭐ 별빛 가루 성소 20초 변환 — 게임 시간(D.t) 기준 · 같은 틱에서 1×·2× 모두 같은 순간에 변한다
      if (D.kind === 'dust') { dustMorphCheck(ev, D); golemMotionStep(dt, ev, D); }
      else themeMotionStep(dt, ev, st);      // 🐉✨ 보스 러시(용암 거인) 등 테마 보스 walk 8F + attack 8F 모션
      if (D.t >= D.dur) {
        D.t = D.dur;
        if (D.kind === 'dust' && startDustDeath(ev, D)) return;             // ☀️🌙⭐ 골렘 폭발 소멸(2.38s+0.30s) 후 결과 창
        finishDungeon(ev, D.clearedAll ? 'clear' : 'timeout');
        return;
      }
      if (S.monsters.length === 0) {
        if (S.pauseT > 0) S.pauseT -= dt;
        if (S.pauseT <= 0 && h.state === 'march' && h.holdU == null && !bossDeathHold()) {
          const nm = dungeonSpawn();
          if (nm && nm.length && nm[0].boss) ev.push({ type: 'bossIn', name: nm[0].name, id: nm[0].id, x: nm[0].x, dgn: D.kind, stage: D.stage });
        }
      }
      updateAction(dt, st, ev);
    }

    // ══════════════════ 👑✨ 승급 시험 (PREVIEW 2026-12-25) ══════════════════
    //  · 던전과 같은 스냅샷/복원(dungeonSnapshot/dungeonRestoreMain) · updateAction 공용 경로를 쓴다
    //  · 실패(시간 종료) · [나가기] 소모 0 — 티어·재화·메인 진행 모두 그대로
    //  · 성공(보스 격파) 시에만 S.promoTier 상승 + gems 1회 지급 (영구 ATK·HP 배수는 curStats 가 즉시 반영)
    function promoState() {
      const D = S.promo;
      if (!D || !D.on) return null;
      const t = PROMO.tiers[D.tier];
      const b = S.monsters[0] || null;
      return { tier: D.tier, name: t.name, mul: t.mul, dur: D.dur, t: +D.t.toFixed(3), left: +Math.max(0, D.dur - D.t).toFixed(3),
        bossId: D.bossId, bossName: D.bossName, bossHp: b ? b.hp : 0, bossMaxHp: D.bossHp0, bossHpPct: b ? Math.max(0, Math.round((b.hp / b.maxHp) * 1000) / 10) : 0,
        recommendedCp: recommendedCp(D.bossHp0, D.dur),
        kills: D.kills, cleared: D.cleared, mainStage: D.main.stage, mainStageKills: D.main.stageKills, mainPhase: D.main.phase };
    }
    function enterPromotion(targetTier) {
      if ((S.dungeon && S.dungeon.on) || (S.promo && S.promo.on)) return { ok: false, reason: 'active' };
      const ti = targetTier == null ? S.promoTier + 1 : (targetTier | 0);
      if (S.promoTier >= PROMO.tiers.length - 1) return { ok: false, reason: 'max', tier: ti, cur: S.promoTier };
      if (ti !== S.promoTier + 1) return { ok: false, reason: ti <= S.promoTier ? 'tier' : 'order', tier: ti, cur: S.promoTier };
      const t = PROMO.tiers[ti];
      // promo-open: 스테이지 해금 조건 제거 — 순서(바로 다음 티어)만 지키면 스테이지와 무관하게 도전 가능.
      //  · t.stage 는 보스 HP·테마 기준값으로만 쓴다. 권장 CP 미만이어도 여기서 막지 않는다.
      const id = promoBossId(ti);
      const M = window.V2M; const def = M && M.monsters && M.monsters[id];
      if (!def) return { ok: false, reason: 'noboss' };
      if (S.dying.length) flushPendingKills(S.evQ);
      const main = dungeonSnapshot();
      S.monsters = []; S.dying = []; S.monster = null;
      S.spawned = 1; S.pauseT = 0; S.phase = 'battle'; S.clearT = 0;
      S.hitstop = 0; S.shake = 0; S.hitFlash = 0; S.punch = 0; S.punchT = 0; S.punchOn = false; S.punchSeq = null;
      S.slamY = 0; S.slamV = 0; S.camZoom = 1; S.camZoomPeak = 0; S.camZoomAge = 0; S.kickAmp = 0; S.kickAge = 0;
      S.scrollX = 0; S.scrollV = 0; S.braking = false;
      S.skill = null; S.evQ = [];
      for (const k in S.cd) S.cd[k] = 0;
      initPbRuntime(false);
      resetHeroState();
      healHeroFull();   // 🛠️ v3.2.7 (#10) — 승급 시험 진입 = 용사 HP 100% 리셋
      const hp = promoBossHp(ti);
      const scale = fitBossScale(def, (M.stageScales && M.stageScales[id]) || 0.42, id);
      const cw = (def.bbox[2] - def.bbox[0] + 1) * scale;
      const fx = S.field.left + S.field.w + CFG.SPAWN_PAD + Math.max(0, cw / 2 - CFG.GAP_HALF);
      const m = dgnMonster(id, fx, hp, true, '승급 시험 · ' + def.name, 0, scale);
      if (!m) { dungeonRestoreMain(main); return { ok: false, reason: 'noboss' }; }
      // 🎬🔥 승급 보스 — ZIP(30) 테마 대표 보스 등장 연출(전투 자리에서 WARNING! + entrance_1..8 약 3.0초 · 탭 스킵), 없으면 기존 1.2s 짧은 걸어오기(approach)
      if (hasMotion(def)) {
        const gap = engageGapFor(def, scale);
        const x1 = S.hero.x + gap;
        if (hasEntrance(def)) {
          m.x = x1; m.ap = { on: true, t: 0, dur: introDursOf(def).total, x0: x1, x1: x1, intro: true, idx: -1, step: 0 };
          m.state = 'walk'; m.moMode = 'enter'; m.moT = 0; m.moIdx = 0;
        } else {
          const dw = Math.round(def.w * scale);
          const xMax = S.field.left + S.field.w - (-def.anchorX * scale + dw) - 2;
          const x0 = Math.max(x1, Math.min(xMax, x1 + 168));
          m.x = x0; m.ap = { on: true, t: 0, dur: 1.2, x0: x0, x1: x1, step: 0 };
          m.state = 'walk'; m.moMode = 'walk'; m.moT = 0; m.moIdx = 0;
        }
      }
      S.monsters.push(m); syncFront();
      S.promo = { on: true, tier: ti, dur: PROMO.dur, t: 0, kills: 0, cleared: false, bossId: id, bossName: def.name, bossHp0: hp, main: main };
      if (hasMotion(def)) S.evQ.push({ type: 'bossIn', name: def.name, id: id, x: m.x, boss: true, dgn: 'promo', main: true, theme: m.theme, glyph: themeGlyphOf(t.stage), approach: m.ap.dur, stage: t.stage });
      return { ok: true, promo: promoState() };
    }
    function finishPromotion(ev, reason) {
      const D = S.promo;
      if (!D || !D.on) return null;
      if (ev) { flushPendingKills(ev); if (!D.on) return null; }
      D.on = false;
      const t = PROMO.tiers[D.tier], prev = S.promoTier, prevT = PROMO.tiers[prev];
      const b = S.monsters[0] || null;
      const leftHp = reason === 'clear' ? 0 : Math.max(0, b ? b.hp : D.bossHp0);
      const res = { tier: D.tier, prevTier: prev, name: t.name, prevName: prevT.name, prevMul: prevT.mul, mul: t.mul, unlockStage: t.stage,
        reason: reason, cleared: reason === 'clear', dur: D.dur, time: +D.t.toFixed(2), kills: D.kills,
        bossId: D.bossId, bossName: D.bossName, bossMaxHp: D.bossHp0, bossHpLeft: leftHp,
        recommendedCp: recommendedCp(D.bossHp0, D.dur),   // promo-open: 실패 화면 '권장 대비 %' 표시용 (저장 키 아님)
        bossPctLeft: reason === 'clear' ? 0 : Math.round((leftHp / D.bossHp0) * 1000) / 10,
        gems: reason === 'clear' ? t.gems : 0, granted: reason === 'clear' };
      dungeonRestoreMain(D.main);
      S.promo = null;
      if (reason === 'clear') { S.promoTier = D.tier; S.gems += t.gems; }
      healHeroFull();   // 🛠️ v3.2.7 (#10) — 승급 시험 종료(성공·시간 종료·포기·사망) → 필드 복귀 풀피
      if (ev) ev.push({ type: 'promotionEnd', result: res });
      return res;
    }
    function promoKill(ev, m, info, D) {
      D.kills += 1;
      const ke = { type: 'kill', gold: 0, exp: 0, x: m.x, crit: !!info.crit, nebula: !!info.nebula, boss: true, m: m, dgn: 'promo' };
      if (info.skill) ke.skill = info.skill; else { ke.kind = info.kind; ke.seq = info.seq; ke.gender = info.gender; ke.frame = info.frame; }
      ev.push(ke);
      if (!D.cleared) { D.cleared = true; finishPromotion(ev, 'clear'); }
    }
    function updatePromotion(dt, st, ev) {
      const D = S.promo;
      advanceDying(dt, ev);
      for (const q of S.monsters) {
        q.flash = Math.max(0, q.flash - dt); q.hurtT = Math.max(0, q.hurtT - dt); springStep(q, dt);
        if (q.state === 'idle') q.idleT += dt; else if (q.state === 'walk') q.walkT += dt;
      }
      syncFront();
      // 🎬🔥 승급 시험 — 등장 연출(ap.intro 3.0초) 동안 시험 타이머(D.t) 완전 정지 · 영웅·보스 대기 (연출 종료 뒤부터 감소)
      const pm0 = S.monsters[0];
      const pIntro = !!(pm0 && pm0.ap && pm0.ap.on && pm0.ap.intro);
      if (!pIntro) {
        D.t += dt;
        if (D.t >= D.dur) { D.t = D.dur; finishPromotion(ev, 'timeout'); return; }
      }
      bossApproachStep(dt, ev);              // 🎬🔥 등장 연출(ap.intro) 또는 짧은 걸어오기(approach)
      if (!pIntro) themeMotionStep(dt, ev, st);           // 🐉✨ 승급 시험 — 테마 대표 보스 walk 8F + attack 8F 모션 (연출 중 공격 대기)
      updateAction(dt, st, ev);
    }

    // v3: 타격 한 번 — kind 1/2/3(1타 올려베기 / 2타 내려베기 / 3타 가로베기 피니시) · seq = attack3/attack1/attack2
    //  · 데미지·치명타·골드·스테이지 규칙은 라이브 그대로 (st.atk × crit, killGold, 100마리/보스)
    //  · 히트스톱은 비트 유지 틱으로 처리(전역 정지 없음) · 플래시 0.28 알파 · 넉백 스프링 · 3타 카메라 펀치
    function landHit(ev, m, st, kind, seq) {
      if (introImmune(m)) return;                      // 🎬🔥 보스 등장 연출 중 — 보스 체력이 먼저 깎이지 않는다
      const V = CFG.V3;
      const h = S.hero;
      const crit = Math.random() < st.crit;
      const nebula = crit && st.nebula > 0 && Math.random() < st.nebula;   // 🌌 성운 일격 — 치명타 위에 굴림 (3.5×)
      const debP = Math.min(60, (m.vuln && m.vuln.left > 0 ? m.vuln.pct : 0) + (m.weaken && m.weaken.left > 0 ? m.weaken.pct : 0));   // 🌙 받는 피해 증가 합산 상한 60% (월식·달의 약화)
      const dmg = Math.max(1, Math.round(st.atk * (nebula ? st.nebulaMult : (crit ? st.critMult : 1)) * (1 + debP / 100)));
      m.hp = Math.max(0, m.hp - dmg);
      trackDustDamage(dmg);   // ✨ 별빛 가루 성소 — 누적 딜 비례 보상
      const J = V.JUICE;
      m.flash = J.FLASH_T; m.flashA = J.FLASH_A; m.hurtT = V.HURT[kind] || 0.10; m.crit = crit;
      m.kx = (V.KNOCK[kind] || 1.6) + (J.KNOCK_ADD || 0); m.kv = 0;      // JUICE MAX: 평타 넉백 +6px
      m.sqx = J.RECOIL[kind] || 0.12; m.sqvx = 0;                        // JUICE MAX: 탄성 스쿼시-스트레치 리코일
      h.hitDone = true;
      if (kind === 3) { S.punch = V.PUNCH[0]; S.punchT = 0; S.punchOn = true; S.shake = Math.max(S.shake, V.HEAVY ? V.HEAVY.SHAKE3 : 2.2); }
      // JUICE MAX — 평타 타격마다 줌 펀치 + 공격 방향 리코일 (1타 ↓ · 2타 ↘ · 3타 → 4.2px)
      const jg = S.gender === 'female' ? 'female' : 'male';
      const jgeo = V.GEO[jg + ':' + seq];
      zoomPunch(J.ZOOM_A[kind] || 0.01, J.ZOOM_TAU);
      if (jgeo && jgeo.dir) dirKick(J.KICK_BASIC[kind] || 2, jgeo.dir[0], jgeo.dir[1], kind === 3 ? 0.26 : J.KICK_DUR);
      const gNow = S.gender === 'female' ? 'female' : 'male';
      ev.push({ type: 'hit', dmg: dmg, crit: crit, nebula: nebula, debuff: debP, x: m.x, m: m, kind: kind, seq: seq, gender: gNow, frame: h.frame });
      if (m.hp <= 0) killMonster(ev, m, { crit: crit, nebula: nebula, kind: kind, seq: seq, gender: gNow, frame: h.frame });
      tryLifesteal(st, ev, m);   // ⑯ 별빛 흡혈 — 평타 적중도 회복 트리거
      s27OnNormalHit(ev);        // 🆕 v3.8 — HIT 타입 스킬 평타 적중 누적
    }
    // 🆕 v3.8 — HIT 타입(flame_slash · crimson_lotus · frost_spear · glacier_collapse · lightning_slash · chain_discharge · stardust_scatter)
    //   평타(3연타 각 타격)가 적중할 때마다 장착된 HIT 스킬의 charge[id] 를 1씩 쌓는다 · hitNeed 에 닿으면 ready 큐에 넣고
    //   다음 틈(updateAction)에 castSkill 로 자동 발동. 쿨타임(cd)은 0 이라 도크에는 'H 남은/필요' 로 표시된다.
    function s27OnNormalHit(ev) {
      const rt = S.s27; if (!rt) return;
      rt.hitTotal = (rt.hitTotal || 0) + 1;
      for (const id in rt.charge) {
        const it = S10 && S10.byId(id); if (!it || !it.hitNeed) continue;
        if (rt.charge[id] >= it.hitNeed) continue;        // 이미 발동 대기 중 — 중복 누적 없음
        rt.charge[id]++;
        if (rt.charge[id] >= it.hitNeed) { rt.ready.push(id); ev.push({ type: 'hitReady', id: id, need: it.hitNeed, charge: rt.charge[id], total: rt.hitTotal }); }
      }
    }

    // ── v6 3연타 비트(키 포즈+틱) — 성별·공격속도 배율만큼 틱을 나눈다 ──
    //  BEATS[g] = [타][비트] · 각 비트는 기본 틱(base) + 명중 비트면 히트스톱(stop) · hold 는 기본 틱 안의 '뜸'
    function buildBeats(g, spd) {
      const V = CFG.V3;
      const out = [];
      const k = 1 / (spd || 1);
      const groups = V.BEATS[g] || V.BEATS.male;
      for (let si = 0; si < groups.length; si++) {
        const list = groups[si];
        for (let i = 0; i < list.length; i++) {
          const e = list[i];
          const hit = !!e.hit;
          const stop = (hit ? (V.HITSTOP_K[si + 1] || 2) : 0) * V.TICK * k;   // 히트스톱 = 명중 각도로 얼어 있는 시간 (타 번호 기준 — 여캐 3타도 65ms)
          const base = e.tx * V.TICK * k;                                   // 기본 틱
          const hold = Math.min(base, (e.hold || 0) * V.TICK * k);          // 뜸 — 이 동안은 그 포즈 각도 그대로, 남은 구간에서 다음 각도로 스윙
          out.push({ seq: e.seq, f: e.f, hitNo: si + 1, hit: hit, dur: base + stop, base: base, stop: stop, hold: hold,
                     ang: V.ANGLE[g][e.seq][e.f], landed: false,
                     role: e.role || (hit ? 'hit' : ''), ease: e.ease || 1, kind: si + 1 });
        }
      }
      return out;
    }

    function applyBeat(i) {
      const h = S.hero;
      const g = S.gender === 'female' ? 'female' : 'male';
      const b = h.beats[i];
      h.beatIdx = i;
      h.seq = b.seq; h.f = b.f; h.hitNo = b.hitNo;
      h.frame = b.seq + '_' + b.f;
      h.angle = CFG.V3.ANGLE[g][b.seq][b.f];    // 비트 시작 = 그 프레임 팔뚝 각도 그대로 (손목 비틀림 0)
      if (i > 0) h.enterAng = null;             // 진입 끌어올림은 첫 비트에서만
      h.trail = null;
    }

    // v6 서브프레임 각도 보간 — 비트 안에서 '뜸(hold)' 동안은 그 포즈 각도 그대로, 꼬리 구간에서만 다음 비트 각도로 최단각 보간.
    //   · 히트스톱(stop) 동안은 명중 각도로 얼려 크리스프하게 유지 → 남은 기본 틱(base)에서 다음 각도로 넘긴다.
    //   · 콤보 첫 비트에 enterAng 이 있으면(행군→1타 진입) ENTER_RAISE 동안 행군 각도에서 1타 각도로 끌어올린다.
    //   · 콤보 마지막 비트는 이어서 콤보가 돌면 다음 콤보 1타 각도로, 행군으로 빠지면 walk_1 팔뚝 각도로 잇는다.
    //   · 회전(h.angle)만 바꾼다 — 검 그립은 renderer 가 그 프레임 HERO.grip 픽셀에 0.0px 로 붙인다.
    function easeSwordAngle() {
      const h = S.hero;
      if (!CFG.V3.ANG_EASE || h.state !== 'attack' || !h.beats || !h.beats.length) return;
      const cur = h.beats[h.beatIdx];
      if (!cur) return;
      let nxt;
      if (h.beatIdx + 1 < h.beats.length) {
        nxt = h.beats[h.beatIdx + 1].ang;
      } else {
        const f0 = S.monsters[0] || null;
        const cont = !!(f0 && f0.state === 'idle' && (f0.x - h.x) <= f0.engageGap + 0.5 && S.phase === 'battle');
        const gk = S.gender === 'female' ? 'female' : 'male';
        nxt = cont ? h.beats[0].ang : walkCarryBase(gk);            // 행군 복귀 = 걷기 휴대 각(↗ 36°)
      }
      if (!(cur.base > 0)) { h.angle = cur.ang; return; }
      const h0 = cur.hold || 0;
      if (h.beatIdx === 0 && h.enterAng != null) {
        const tIn = Math.min(CFG.V3.ENTER_RAISE || 0.04, cur.base * 0.5);
        if (h.beatT < tIn) { h.angle = lerpAngle(h.enterAng, cur.ang, clamp(h.beatT / tIn, 0, 1)); return; }
        const waitT = Math.max(tIn, h0);
        if (h.beatT < waitT) { h.angle = cur.ang; return; }
        const p2 = clamp((h.beatT - waitT) / Math.max(1e-6, cur.base - waitT), 0, 1);
        h.angle = lerpAngle(cur.ang, nxt, Math.pow(p2, cur.ease || 1));
        return;
      }
      if (h.beatT < cur.stop) { h.angle = cur.ang; return; }             // 히트스톱 — 명중 각도로 얼림
      if (h.beatT < h0) { h.angle = cur.ang; return; }                   // 뜸 — 포즈 각도 고정
      const waitT = Math.max(cur.stop, h0);
      const p = clamp((h.beatT - waitT) / Math.max(1e-6, cur.base - h0), 0, 1);
      h.angle = lerpAngle(cur.ang, nxt, Math.pow(p, cur.ease || 1));
    }

    // ── 묵직한 대검 — 몸의 무게 이동: 코일(뒤로 당김) → 채찍 스냅 → 명중 런지(+4.8~6.2px) → 스프링 복귀 ──
    //  · (h.beatIdx, h.beatT) 만으로 정해지는 순수 함수 — 1×/2× 어디서도 같은 리듬으로 재생된다.
    //  · 렌더러 drawHero 가 발바닥 피벗으로 몸통·검·손 패치에 같은 아핀 변환을 건다.
    function heavySet(h, p) { h.lungeX = p.x; h.lean = p.lean; h.sx = p.sx; h.sy = p.sy; }
    function heavyMix(h, a, b, t) {
      h.lungeX = a.x + (b.x - a.x) * t;
      h.lean = a.lean + (b.lean - a.lean) * t;
      h.sx = a.sx + (b.sx - a.sx) * t;
      h.sy = a.sy + (b.sy - a.sy) * t;
    }
    function heavyNeutral(h) { h.lungeX = 0; h.lean = 0; h.sx = 1; h.sy = 1; }
    function updateHeavyBody() {
      const h = S.hero;
      const H = CFG.V3.HEAVY;
      if (!H || h.state !== 'attack' || !h.beats || !h.beats.length) { heavyNeutral(h); return; }
      const b = h.beats[h.beatIdx];
      if (!b) { heavyNeutral(h); return; }
      const role = b.role || 'hit';
      const kind = Math.max(1, Math.min(3, b.kind || b.hitNo || 1));
      const hitP = H.HIT[kind] || H.HIT[1];
      const folP = H.FOLLOW[kind] || H.FOLLOW[1];
      if (role === 'coil') {
        // 0.05s 동안 뒤로 당겨 코일 자세로 — 나머지(끝 1틱 포함)는 팽팽하게 버틴다
        const ramp = clamp(h.beatT / Math.max(1e-6, H.COIL_IN), 0, 1);
        heavyMix(h, H.NEUTRAL, H.COIL, 1 - Math.pow(1 - ramp, 3));
      } else if (role === 'pre') {
        // 채찍 스냅 중간 1프레임 — 몸이 코일에서 앞으로 출발
        const k = clamp(h.beatT / Math.max(1e-6, b.base || b.dur), 0, 1);
        heavyMix(h, H.COIL, H.LAUNCH, k);
      } else if (role === 'hit') {
        // 명중·히트스톱 동안은 앞으로 런지한 자세로 얼고, 히트스톱이 풀리면 끝점 자세로 살짝 가라앉는다
        if (h.beatT <= (b.stop || 0)) { heavySet(h, hitP); return; }
        const k = clamp((h.beatT - (b.stop || 0)) / Math.max(1e-6, b.base || 0.02), 0, 1);
        heavyMix(h, hitP, folP, k);
      } else if (role === 'follow') {
        heavySet(h, folP);             // 0.13s 끝점 정지 — 무게가 실린 검을 그대로 버팀
      } else {
        // recover — 스프링처럼 한 번 살짝 되튀며 제자리로 (p=1 에서 정확히 중립)
        const p2 = clamp(h.beatT / Math.max(1e-6, b.dur), 0, 1);
        const sp = Math.cos(p2 * Math.PI * 1.5) * Math.exp(-4.2 * p2);
        heavyMix(h, H.NEUTRAL, folP, sp);
      }
    }

    // 콤보 시작 — beat 0(1타 내려베기 준비 attack1_2) 부터 · 직전(행군) 각도에서 끌어올린다
    function beginAttack(st) {
      const h = S.hero;
      const g = S.gender === 'female' ? 'female' : 'male';
      if (S.heroCastAnim && S.heroCastAnim.on) S.heroCastAnim.on = false;   // 🪄 평타 시작 — 시전 4F 즉시 해제
      h.beats = buildBeats(g, st.spd);
      h.beatT = 0; h.state = 'attack'; h.hitDone = false; h.u = 0;
      h.enterAng = h.angle;
      applyBeat(0);
      easeSwordAngle();                      // 첫 프레임은 직전(행군) 각도 그대로 — 다음 틱부터 끌어올린다
    }

    function exitToMarch() {
      const h = S.hero;
      h.state = 'march'; h.beatIdx = 0; h.beatT = 0; h.u = 0; h.hitDone = false; h.walkT = 0; h.gait = null;
      const gk = S.gender === 'female' ? 'female' : 'male';
      h.frame = 'walk_1'; h.angle = walkCarryBase(gk); h.trail = null;
      h.angFrom = null; h.angT = 0;
      h.seq = null; h.f = 0; h.hitNo = 0; h.enterAng = null;
      h.dashX = 0; h.dashV = 0; h.skillId = null;
      heavyNeutral(h);
    }

    // 콤보가 끝난 순간: 앞몹이 아직 영웅 앞에 서 있으면 1타부터 다시, 아니면 행군 재개
    function continueOrMarch(st) {
      const h = S.hero;
      const f0 = S.monsters[0] || null;
      if (f0 && f0.state === 'idle' && (f0.x - h.x) <= f0.engageGap + 0.5 && S.phase === 'battle') {
        const g = S.gender === 'female' ? 'female' : 'male';
        h.beats = buildBeats(g, st.spd);
        h.beatT = 0; h.u = 0; h.hitDone = false;
        applyBeat(0);
        return true;
      }
      exitToMarch();
      return false;
    }

    // 🛠️ v3.2.7 (#1) — 평타 판정 사거리: "몬스터가 engageGap 안에 줄 서 있는지"가 아니라
    //   "지금 그려지는 검끝이 몬스터의 보이는 앞경계(near edge)에 닿는지"로 판정한다.
    //   (앞몹을 처치한 뒤 다음 몹이 1~2px 앞에 서 있는데도 간격 74.6 > engageGap 39.1 이라는 이유로 0딜이 나가던 불일치 제거)
    function _swordGeoNow() {
      try {
        const W = window.V2Weapons; const g = W && S.weapon && W.geo(S.weapon);
        if (g && g.gripY && g.scale) return g;
      } catch (e) { /* 렌더러 없이도 기본 검 길이로 계속 */ }
      return window.V2 && window.V2.SWORD ? window.V2.SWORD : null;
    }
    function attackReach(kind) {
      const gk = S.gender === 'female' ? 'female' : 'male';
      const V = CFG.V3;
      const base = ((V.ATTACK_REACH[gk] || V.ATTACK_REACH.male)[kind]) || 0;
      const geo = _swordGeoNow();
      const L = (geo && geo.gripY && geo.scale) ? (geo.gripY * geo.scale) : V.SWORD_REF_LEN;
      const ang = (((V.ATTACK_ANGLE[gk] || V.ATTACK_ANGLE.male)[kind]) || 90) + ((geo && geo.rot) || 0);
      return base + (L - V.SWORD_REF_LEN) * Math.sin(ang * Math.PI / 180);
    }
    // 몬스터가 실제로 그려지는 가로 위치 — 렌더러 drawMonster 와 같은 식 (넉백 kx · 공격 런지 포함)
    function monDrawX(m) {
      let lg = 0;
      if (m.lungeT > 0) { const lk = 1 - m.lungeT / 0.26; lg = Math.sin(Math.PI * Math.min(1, lk * 1.35)) * (m.boss ? 16 : 9); }
      return m.x + (m.kx || 0) + lg;
    }
    // 몬스터 내용 bbox 반폭(cw/2) — bbox 가로 중심 = anchorX 라서 그려지는 앞경계 = monDrawX − halfW
    function monHalfW(m) { const b = m.def && m.def.bbox; return b ? (b[2] - b[0] + 1) * (m.scale || 1) * 0.5 : 20; }
    // 지금 이 타격(kind)의 검끝이 닿는 가장 앞의 몬스터 — 없으면 null (등장 연출 중 보스는 제외)
    function hitTargetFor(kind) {
      if (S.phase !== 'battle') return null;
      const h = S.hero, lim = h.x + attackReach(kind);
      for (let i = 0; i < S.monsters.length; i++) {
        const m = S.monsters[i];
        if (!m || !(m.hp > 0) || m.state === 'dying') continue;
        if (m.state !== 'idle' && m.state !== 'walk') continue;
        if (introImmune(m)) continue;
        if (monDrawX(m) - monHalfW(m) <= lim + 1e-6) return m;
      }
      return null;
    }
    // idx 번째 비트부터 처음 나오는 명중 비트 (없으면 null)
    function nextHitBeatFrom(idx) {
      const bs = S.hero.beats || [];
      for (let k = idx; k < bs.length; k++) if (bs[k] && bs[k].hit) return bs[k];
      return null;
    }

    // v6 비트 루프 — 한 update 에서 여러 비트를 넘어가도(2× = dt*2) 명중 비트 '진입'을 한 번씩 반드시 처리한다.
    function updateAttack(dt, st, ev) {
      const h = S.hero;
      if (!h.beats || !h.beats.length) { beginAttack(st); return; }
      let rem = dt;
      let guard = 0;
      while (guard++ < 64) {
        const b = h.beats[h.beatIdx];
        if (!b) { exitToMarch(); return; }
        if (b.hit && !b.landed) {
          // 🛠️ v3.2.7 (#1) — 명중 비트 진입: 실제 검끝이 닿는 몬스터가 있을 때만 휘두른다.
          //   닿는 몬스터가 없으면(앞몹 처치 직후 다음 몹이 아직 검끝 밖) 허공 스윙 없이 행군으로 전환 → 무판정(허무) 0%
          const tgt = hitTargetFor(b.hitNo);
          if (!tgt) { exitToMarch(); break; }
          b.landed = true;
          ev.push({ type: 'swing', kind: b.hitNo, seq: b.seq });   // kind: 1=위베기 · 2=J자 아래베기 · 3=관통 찌르기 (사운드 분기용 메타데이터 — 전투 계산 무관)
          landHit(ev, tgt, st, b.hitNo, b.seq);
        }
        const need = b.dur - h.beatT;
        if (rem < need - 1e-9) { h.beatT += rem; rem = 0; break; }
        rem = Math.max(0, rem - need);
        h.beatT = 0;
        const next = h.beatIdx + 1;
        if (next >= h.beats.length) {
          if (!continueOrMarch(st)) break;
          // 🛠️ v3.2.7 (#1) — 새 콤보의 첫 명중 비트가 닿지 않으면 시작 전에 행군으로 (허공 스윙 0)
          const nb0 = nextHitBeatFrom(0);
          if (nb0 && !hitTargetFor(nb0.hitNo)) { exitToMarch(); break; }
          continue;                                   // 새 콤보 beat 0 부터 남은 rem 소화
        }
        // 🛠️ v3.2.7 (#1) — 다음 비트로 넘어가기 전에 '다가올 명중 비트'의 검끝이 닿는지 먼저 확인 — 아니면 코일 동작 없이 행군으로
        //   단, 방금 명중한 타격의 여운(follow · recover) 비트는 그대로 마저 재생한 뒤 다음 타격 준비(coil)에서 멈춘다
        const nb = nextHitBeatFrom(next);
        const nbRole = h.beats[next] ? h.beats[next].role : '';
        if (nb && !hitTargetFor(nb.hitNo) && nbRole !== 'follow' && nbRole !== 'recover') { exitToMarch(); break; }
        applyBeat(next);
      }
      easeSwordAngle();                              // v4 서브프레임 칼 각도 보간
      updateHeavyBody();                             // 묵직한 대검 — 몸의 무게 이동(코일 → 런지 → 스프링 복귀)
    }

    // 넉백 스프링 — 작은 서브스텝으로 적분해 dt 배율(1×·2×)에서도 발산하지 않는다
    function springStep(m, dt) {
      if (!m.kx && !m.kv && !m.ky && !m.kvy && !m.sqx && !m.sqvx) return;
      if (!(dt > 0)) return;
      const V = CFG.V3;
      const n = Math.min(64, Math.max(1, Math.ceil(dt / V.SPRING_H)));
      const hs = dt / n;
      for (let i = 0; i < n; i++) {
        m.kv += (-V.SPRING.k * m.kx - V.SPRING.c * m.kv) * hs;
        m.kx += m.kv * hs;
        if (m.ky || m.kvy) {
          m.kvy += (-V.SPRING.k * m.ky - V.SPRING.c * m.kvy) * hs;
          m.ky += m.kvy * hs;
        }
        // JUICE MAX — 탄성 스쿼시-스트레치 리코일 (k 620 · c 24 → 살짝 반동하며 제자리)
        if (m.sqx || m.sqvx) {
          m.sqvx += (-620 * m.sqx - 24 * m.sqvx) * hs;
          m.sqx += m.sqvx * hs;
        }
      }
      if (!isFinite(m.kx) || !isFinite(m.kv)) { m.kx = 0; m.kv = 0; }
      else if (Math.abs(m.kx) < 0.02 && Math.abs(m.kv) < 1.5) { m.kx = 0; m.kv = 0; }
      if (!isFinite(m.ky) || !isFinite(m.kvy)) { m.ky = 0; m.kvy = 0; }
      else if (m.ky && Math.abs(m.ky) < 0.02 && Math.abs(m.kvy) < 1.5) { m.ky = 0; m.kvy = 0; }
      if (!isFinite(m.sqx) || !isFinite(m.sqvx)) { m.sqx = 0; m.sqvx = 0; }
      else if (Math.abs(m.sqx) < 0.002 && Math.abs(m.sqvx) < 0.05) { m.sqx = 0; m.sqvx = 0; }
    }

    // 공격 자세(프레임·검 각도·궤적)를 u 로부터 계산한다. — Step 1i-b: 팔각도 = 칼각도 (모든 포즈)
    //
    //   windup 프레임 (오른팔 치켜듦)          follow 프레임 (오른팔 앞으로 내밂)
    //        │  팔뚝 9°(남) / 37°(여)                 │  팔뚝 117°(남) / 130°(여)
    //        │  = 칼날도 그 각도 그대로                │  = 칼날도 그 각도 그대로
    //        ▼                                        ▼
    //   ── HOLD까지 고정(예비동작) ──▶ STRIKE 0.09s: 팔과 칼이 함께 빠르게 쓸어내림 ──▶ follow 고정 ──▶ idle 185.2°(남)/185.7°(여)
    //
    //  세 구간 모두 '지금 그려진 프레임의 실제 오른팔뚝 각도' 하나로 칼을 못 박는다.
    //  (행군도 같은 규칙 — update 의 march 분기가 A_RUN_BY_G / A_WALK_BY_G[성별][프레임] 을 그대로 쓴다.)
    //  프레임은 칼이 swap(남 57° / 여 78°)을 넘는 순간 windup → follow 로만 바뀌고,
    //  칼자루는 언제나 그 프레임의 오른손 주먹 픽셀(HERO.grip)에 0.0px 로 붙는다.
    //  내려베기 동안의 궤적(trail)은 windup 팔뚝 각도 → 지금 각도까지 굵은 금빛 초승달로 잇는다.
    function poseFromU(u, cyc) {
      const h = S.hero;
      const g = S.gender === 'female' ? 'female' : 'male';
      const ARM = CFG.ARM[g] || CFG.ARM.male;
      const A_IDLE = CFG.A_IDLE_BY_G[g] != null ? CFG.A_IDLE_BY_G[g] : CFG.A_IDLE_BY_G.male;
      const A_W = ARM.windup, A_F = ARM.follow, A_SW = ARM.swap;
      let frame, angle, trail = null;
      if (u < CFG.HOLD) {
        // ① 치켜들기 + 예비동작(RAISE..HOLD): windup 프레임 = 팔뚝 A_W 그대로. 팔이 선 만큼 칼도 선다.
        frame = 'windup';
        angle = A_W;
      } else if (u < CFG.STRIKE) {
        // ② 내려베기: A_W → A_IMPACT(명중)는 점점 가속(j²), A_IMPACT → A_F(내민 팔뚝)는 무게 실린 마무리
        const k = (u - CFG.HOLD) / (CFG.STRIKE - CFG.HOLD);
        if (k < CFG.HIT_K) {
          const j = k / CFG.HIT_K;
          angle = lerp(A_W, CFG.A_IMPACT, j * j);
        } else {
          const j = (k - CFG.HIT_K) / (1 - CFG.HIT_K);
          angle = lerp(CFG.A_IMPACT, A_F, easeOutCubic(j));
        }
        frame = angle < A_SW ? 'windup' : 'follow';
        trail = { a0: A_W, a1: angle, a: 1, swap: A_SW };
      } else if (u < CFG.SETTLE) {
        // ③ 여운: 내민 팔(follow) 그대로, 칼도 팔뚝 A_F 그대로. 궤적만 사그라든다.
        frame = 'follow';
        angle = A_F;
        const since = (u - CFG.STRIKE) * cyc;
        trail = { a0: A_W, a1: A_F, a: clamp(1 - since / CFG.TRAIL_FADE, 0, 1), swap: A_SW };
      } else {
        // ④ idle 복귀: idle 프레임 그대로 — 팔을 내린 팔뚝 축 A_IDLE (남 185.2° / 여 185.7°).
        //  프레임이 follow → idle 로 바뀌는 순간 팔과 함께 칼도 그 팔뚝에 딱 붙은 각도로 돌아간다(손목 비틀림 0).
        frame = 'idle';
        angle = A_IDLE;
        const since = (u - CFG.STRIKE) * cyc;
        if (since < CFG.TRAIL_FADE) trail = { a0: A_W, a1: A_F, a: clamp(1 - since / CFG.TRAIL_FADE, 0, 1), swap: A_SW };
      }
      h.frame = frame; h.angle = angle; h.trail = trail;
    }

    // 2타 좌베기 8프레임 자세: u → (프레임, 칼 각도). 궤적(초승달) 없음 — ls5 수평 92° 순간에 명중.
    function poseFromLS(u) {
      const h = S.hero;
      const g = S.gender === 'female' ? 'female' : 'male';
      const LS = CFG.LS;
      const beats = LS.beats;
      const ang = LS.angle[g] || LS.angle.male;
      let i = 0;
      while (i < beats.length - 1 && u >= beats[i].u) i++;
      h.frame = beats[i].frame;
      h.angle = ang[i];
      h.trail = null;
      h.lsBeat = i + 1;
      h.lsName = beats[i].name;
    }

    // ───────────────────── 스킬 4계열 × 6등급 (24종) 파동 엔진 ─────────────────────
    //  · 모든 스킬은 오른손(앞손) 원칙 그대로 — 기존 오른손 검 스프라이트/그립을 그대로 쓴다.
    //  · cfg: hits(파동 수) · step(파동 간격) · cap(파동당 대상) · mult(1타 배율) · feel(등급 타격감)
    //  · 계열별 파동 모드
    //      meteor    : 대시 후 앞줄 cap 마리 직선 관통 (대상 stagger 명중)
    //      crescent  : 발사점 x0 에서 오른쪽으로 파동이 날아가며 닿는 순서대로 명중 (거리/속도)
    //      judgement : 앵커 x 로 낙하 대검 착탄(0.16s 낙하) → 반경 splash 안 cap 마리
    //      explosion : 별빛 대폭발 — 앞줄 cap 마리 광역 명중
    //  · 모든 파동은 '예약(sk.sched) → 시간 순 처리' 라서 dt 배율(1× / 2×)이 달라도 명중 순서·횟수가 같다.

    // 대시 스프링 — 유성 일섬이 앞으로 나갔다가 제자리로 부드럽게 되돌아온다
    function springDash(dt) {
      const h = S.hero;
      if (!h.dashX && !h.dashV) return;
      if (!(dt > 0)) return;
      const k = 520, c = 44;
      const n = Math.min(48, Math.max(1, Math.ceil(dt / 0.004)));
      const hs = dt / n;
      for (let i = 0; i < n; i++) {
        h.dashV += (-k * h.dashX - c * h.dashV) * hs;
        h.dashX += h.dashV * hs;
      }
      if (!isFinite(h.dashX) || !isFinite(h.dashV)) { h.dashX = 0; h.dashV = 0; return; }
      if (Math.abs(h.dashX) < 0.05 && Math.abs(h.dashV) < 2) { h.dashX = 0; h.dashV = 0; }
    }

    // 스킬 포즈 타임라인 — t 이상인 마지막 자세를 적용 (2× dt 에서도 건너뜀 없음)
    function applySkillPose(id, t) {
      const cfg = CFG.SKILLS[id], h = S.hero;
      const g = S.gender === 'female' ? 'female' : 'male';
      const poses = cfg.poses;
      let p = poses[0];
      for (let i = 0; i < poses.length; i++) if (poses[i].t <= t + 1e-9) p = poses[i];
      // 🛠️ v3.1 — cast 0.15초 예비동작(t<0): 어떤 스킬이든 검을 위로 들어올린 windup 자세로 먼저 켜진 뒤 이펙트
      if (t < -1e-9) p = { frame: 'windup' };
      if (p.frame) {
        h.frame = p.frame;
        h.angle = p.frame === 'windup' ? CFG.ARM[g].windup : CFG.A_IDLE_BY_G[g];
      } else {
        h.frame = p.seq + '_' + p.f;
        h.angle = CFG.V3.ANGLE[g][p.seq][p.f];
      }
      h.trail = null;
      h.seq = p.seq || null; h.f = p.f || 0;
      heavyNeutral(h);
    }

    // 스킬 데미지 — 평타와 같은 경제 규칙(치명타·골드·스테이지 진행·처치 연출)을 그대로 쓴다
    function skillDamage(ev, m, st, mult, id, opt) {
      opt = opt || {};
      if (!m || m.hp <= 0 || S.monsters.indexOf(m) < 0) return false;
      if (introImmune(m)) return false;                // 🎬🔥 보스 등장 연출 중 — 스킬도 피해 0 (이어 가던 스킬 포함)
      const cfg = CFG.SKILLS[id] || {};
      const crit = Math.random() < st.crit;
      const nebula = crit && st.nebula > 0 && Math.random() < st.nebula;   // 🌌 성운 일격 (3.5×)
      // ☀️🌙⭐ 3원소 상성 — 스킬 원소 vs 대상 원소 (유리 ×1.30 · 동일/무속성 ×1.00 · 불리 ×0.85)
      const defElem = m.elem || (m.def && m.def.elem) || null;
      const elemMul = ELEM.mult(cfg.elem || null, defElem);
      const vulnP = (m.vuln && m.vuln.left > 0) ? m.vuln.pct : 0;
      const weakP = (m.weaken && m.weaken.left > 0) ? m.weaken.pct : 0;
      const debP = Math.min(60, +(vulnP + weakP).toFixed(1));   // 🌙 받는 피해 증가 합산 상한 60% — 월식 참격(vuln) + 달의 약화(weaken)
      const dmg = Math.max(1, Math.round(st.atk * mult * (nebula ? st.nebulaMult : (crit ? st.critMult : 1)) * elemMul * (1 + debP / 100) * (1 + ((st.skillDmgPct || 0) / 100))));
      m.hp = Math.max(0, m.hp - dmg);
      trackDustDamage(dmg);   // ✨ 별빛 가루 성소 — 누적 딜 비례 보상
      const J = CFG.V3.JUICE;
      m.flash = J.FLASH_T; m.flashA = opt.flashA != null ? opt.flashA : J.FLASH_A_SK; m.hurtT = 0.16; m.crit = crit;
      // 타격감 — 스킬 등급별 넉백(px) · 수직 홉 · 미세 잔진동 · JUICE MAX 탄성 리코일
      m.kx = (cfg.knock != null ? cfg.knock : 2.8) + (opt.addKnock || 0); m.kv = 0;
      m.sqx = J.RECOIL_SK; m.sqvx = 0;
      if (cfg.up) { m.ky = cfg.up; m.kvy = 0; }
      if (cfg.feel && cfg.feel.shake) S.shake = Math.max(S.shake, cfg.feel.shake * 0.45);
      ev.push({ type: 'skillHit', id: id, family: cfg.family || null, grade: cfg.grade || 1,
                dmg: dmg, crit: crit, nebula: nebula, elem: cfg.elem || null, defElem: defElem, elemMul: elemMul,
                weak: elemMul > 1.0001, resist: elemMul < 0.9999, debuff: debP, vuln: vulnP, weaken: weakP,
                x: m.x, m: m, idx: opt.idx | 0, j: opt.j | 0,
                first: !!opt.first, wave: opt.wave | 0, fin: !!opt.fin,
                numKind: opt.fin ? 'g6' : (opt.numKind || (cfg.feel && cfg.feel.numKind) || 'g1') });
      if (m.hp <= 0) { killMonster(ev, m, { crit: crit, nebula: nebula, skill: id }); return true; }
      // ⑪ 화상 도트 — 0.5s마다 perTick(적용 시점 ATK 기준 확정값) · 4초 · 재적용 시 더 센 쪽 유지
      if (opt.burn) {
        const b = opt.burn;
        if (!m.burn || m.burn.perTick <= b.perTick) m.burn = { id: b.id, left: b.dur, dur: b.dur, tick: b.tick, tickT: b.tick, perTick: b.perTick, wave: 0 };
        else m.burn.left = Math.max(m.burn.left, b.dur);
        ev.push({ type: 'debuff', id: cfg.id, debuff: 'burn', x: m.x, m: m, perTick: b.perTick, dur: b.dur });
      }
      // ⑫ 받는 피해 증가 — 3.5초 · 더 강한 쪽 유지
      if (opt.vuln) {
        const v = opt.vuln;
        if (!m.vuln || m.vuln.left <= 0) m.vuln = { id: v.id, left: v.left, dur: v.left, pct: v.pct };
        else { m.vuln.left = Math.max(m.vuln.left, v.left); m.vuln.pct = Math.max(m.vuln.pct, v.pct); }
        ev.push({ type: 'debuff', id: cfg.id, debuff: 'vuln', x: m.x, m: m, pct: m.vuln.pct, dur: m.vuln.left });
      }
      tryLifesteal(st, ev, m);   // ⑯ 별빛 흡혈 — 스킬 적중도 회복 트리거 (0.75s 간격)
      return true;
    }

    function endSkill(st, ev) {
      const sk = S.skill;
      if (!sk) return;
      S.skill = null;
      if (S.heroCastAnim && S.heroCastAnim.on) S.heroCastAnim.on = false;   // 🪄 시전 4F 종료 — 이어지는 평타 프레임을 가리지 않는다
      ev.push({ type: 'skillEnd', id: sk.id });
      const h = S.hero;
      h.skillId = null; h.dashX = 0; h.dashV = 0;
      const f0 = S.monsters[0] || null;
      if (f0 && f0.state === 'idle' && (f0.x - h.x) <= f0.engageGap + 0.5 && S.phase === 'battle') {
        h.state = 'attack';
        const g = S.gender === 'female' ? 'female' : 'male';
        h.beats = buildBeats(g, st.spd);
        h.beatT = 0; h.u = 0; h.hitDone = false;
        h.enterAng = h.angle;
        applyBeat(0);
        easeSwordAngle();
      } else {
        exitToMarch();
      }
    }

    // 등급 타격감 — 첫 명중 순간 한 번: 히트스톱 · 방향성 카메라 펀치 · 수직 슬램(신화·성좌) · 셰이크 · JUICE MAX 줌/리코일
    function applyFeel(cfg, sk, ev) {
      const f = cfg.feel || {};
      const J = CFG.V3.JUICE;
      if (f.hitstop) S.hitstop = Math.max(S.hitstop, f.hitstop);
      if (f.punch) { S.punch = f.punch; S.punchT = 0; S.punchOn = true; S.punchSeq = cfg.punchSeq || CFG.V3.PUNCH; }
      if (f.slam) { S.slamY = Math.max(S.slamY, f.slam); S.slamV = 0; }
      if (f.shake) S.shake = Math.max(S.shake, f.shake);
      // JUICE MAX — 스킬별 마이크로 줌 펀치 + 방향성 리코일 (유성 → 5.0 · 심판 ↓ 7.5 · 초승달 buzz 3.2 · 성운 radial 5.5)
      if (cfg.family === 'meteor') { zoomPunch(J.GZOOM.meteor, 0.10); dirKick(J.GSHAKE.meteor, 1, 0, 0.26); }
      else if (cfg.family === 'crescent') { zoomPunch(J.GZOOM.crescent, 0.09); S.shake = Math.max(S.shake, J.GSHAKE.crescent); }
      else if (cfg.family === 'judgement') { zoomPunch(J.GZOOM.judgement, 0.11); dirKick(J.GSHAKE.judgement, 0, 1, 0.34); }
      else if (cfg.family === 'explosion') { zoomPunch(J.GZOOM.explosion, 0.10); S.shake = Math.max(S.shake, J.GSHAKE.explosion); }
      ev.push({ type: 'skillFx', id: sk.id, sub: 'feel', grade: cfg.grade, family: cfg.family, x: sk.castX });
    }

    function buildWaveTimes(cfg) {
      const ts = [];
      for (let i = 0; i < cfg.hits; i++) ts.push(+(cfg.startT + i * (cfg.step || 0)).toFixed(4));
      return ts;
    }

    // 파동 1회 예약 — 대상별 명중 시각을 sk.sched 에 넣는다 (시간 순 정렬 · q 는 동시각 안정 정렬용 일련번호)
    function fireWave(i, wt, cfg, sk, st, ev) {
      const numKind = cfg.feel.numKind;
      if (cfg.family === 's27') {
        // 🆕 v3.8 신규 27종 액티브(HIT·CD·MYTHIC_CD) — 한 파동에 앞줄부터 max(cfg.cap)마리 (HIT 누적형·CD 모두 같은 판정)
        //   · 실제 명중 시각 = wt + j×stagger · 시작점/필요 타수는 data/skills27.js tune 값 그대로
        const snap = S.monsters.slice(0, Math.max(1, cfg.cap | 0));
        for (let j = 0; j < snap.length; j++) sk.sched.push({ t: wt + j * (cfg.stagger || 0), q: sk.q++, m: snap[j], idx: j, wave: i, first: (i === 0 && j === 0), numKind: numKind });
        ev.push({ type: 'skillFx', id: sk.id, sub: 's27', i: i, x: sk.castX, n: snap.length, xs: snap.map(function (m) { return Math.round(m.x); }) });
        sk.sched.sort(function (a, b) { return (a.t - b.t) || (a.q - b.q); });
        return;
      }
      if (cfg.family === 'galaxy') {
        // ⑦ 은하 쇄도 — 전방 단일(보스/앞 적)에게 등급별 7→20연타. 막타(fin)는 2.0× 폭발
        const tgt = S.monsters[0];
        const fin = (i === cfg.hits - 1);
        if (tgt) sk.sched.push({ t: wt, q: sk.q++, m: tgt, idx: 0, wave: i, first: (i === 0), fin: fin, numKind: 'g5' });
        ev.push({ type: 'skillFx', id: sk.id, sub: 'gsl', i: i, x: tgt ? tgt.x : (sk.castX + 40), final: fin });
        sk.sched.sort(function (a, b) { return (a.t - b.t) || (a.q - b.q); });
        return;
      }
      if (cfg.family === 'time') {
        ev.push({ type: 'skillFx', id: sk.id, sub: 'timecut', i: 0, x: sk.castX });
        return;
      }
      if (cfg.family === 'moon_weaken') {
        ev.push({ type: 'skillFx', id: sk.id, sub: 'weaken', i: 0, x: sk.castX, anchors: sk.anchors.slice() });
        return;
      }
      if (cfg.family === 'sun_spear') {
        // ⑪ 태양의 창 — 앞줄부터 최대 6마리 직선 관통 (모두 맞으면 화상 부여)
        const snap = S.monsters.slice(0, cfg.cap);
        for (let j = 0; j < snap.length; j++) sk.sched.push({ t: wt + j * cfg.stagger, q: sk.q++, m: snap[j], idx: j, wave: i, first: (j === 0), numKind: numKind });
        ev.push({ type: 'skillFx', id: sk.id, sub: 'spear', i: i, x: sk.castX, n: snap.length, xs: snap.map(function (m) { return m.x; }) });
        sk.sched.sort(function (a, b) { return (a.t - b.t) || (a.q - b.q); });
        return;
      }
      if (cfg.family === 'eclipse_slash') {
        // ⑫ 월식 참격 — 앞쪽 최대 5마리 회전 베기 + 받는 피해 증가
        const snap = S.monsters.slice(0, cfg.cap);
        for (let j = 0; j < snap.length; j++) sk.sched.push({ t: wt + j * cfg.stagger, q: sk.q++, m: snap[j], idx: j, wave: i, first: (j === 0), numKind: numKind });
        ev.push({ type: 'skillFx', id: sk.id, sub: 'eclipse', i: i, x: sk.castX, n: snap.length, xs: snap.map(function (m) { return m.x; }) });
        sk.sched.sort(function (a, b) { return (a.t - b.t) || (a.q - b.q); });
        return;
      }
      if (cfg.family === 'meteor_shower') {
        // ⑬ 유성우 — 파동마다 화면 위 최대 8마리에게 하늘 폭격 (4파동 다단히트)
        const snap = S.monsters.slice(0, cfg.cap);
        for (let j = 0; j < snap.length; j++) sk.sched.push({ t: wt + j * cfg.stagger, q: sk.q++, m: snap[j], idx: j, wave: i, first: (i === 0 && j === 0), numKind: numKind });
        ev.push({ type: 'skillFx', id: sk.id, sub: 'msh', i: i, x: sk.castX, n: snap.length, xs: snap.map(function (m) { return m.x; }) });
        sk.sched.sort(function (a, b) { return (a.t - b.t) || (a.q - b.q); });
        return;
      }
      if (cfg.family === 'holy_dash') {
        // ⑰ 성광 돌진 — 돌진 경로(castX ~ castX + 190 + 성광 끝 100) 위 최대 8마리 관통 (대시 진행에 맞춰 순차 명중)
        const hx0 = sk.castX, reach = hx0 + cfg.dash + 100;
        const snap = S.monsters.filter(function (m) { return m.x <= reach; }).slice(0, cfg.cap);
        for (let j = 0; j < snap.length; j++) {
          const tt = wt + Math.max(0, Math.min(0.22, (snap[j].x - hx0 - 36) / 1000));
          sk.sched.push({ t: Math.round(tt * 10000) / 10000, q: sk.q++, m: snap[j], idx: j, wave: i, first: (j === 0), numKind: numKind });
        }
        ev.push({ type: 'skillFx', id: sk.id, sub: 'hdash', i: i, x: sk.castX, dash: cfg.dash, n: snap.length, xs: snap.map(function (m) { return m.x; }) });
        sk.sched.sort(function (a, b) { return (a.t - b.t) || (a.q - b.q); });
        return;
      }
      if (cfg.family === 'meteor') {
        const snap = S.monsters.slice(0, cfg.cap);
        for (let j = 0; j < snap.length; j++) sk.sched.push({ t: wt + j * cfg.stagger, q: sk.q++, m: snap[j], idx: j, wave: i, first: (i === 0 && j === 0), numKind: numKind });
        ev.push({ type: 'skillFx', id: sk.id, sub: 'wave', i: i, x: sk.castX, n: snap.length });
      } else if (cfg.family === 'crescent') {
        const snap = S.monsters.slice(0, cfg.cap);
        const x0 = sk.castX + cfg.waveOffset;
        // 명중 시각 = 초승달 '앞날(오른쪽 끝)'이 몬스터에 닿는 순간 — 아트 내용 오른쪽 끝은 중심 +86px(art 182), SC 상한 0.95
        //   (+20px 앞당김: 앞날이 스치자마자 데미지가 뜨도록. 이전에는 앞날이 60~84px 지나간 뒤에 명중했다)
        const SCc = Math.min(0.95, 0.80 * ((cfg.feel && cfg.feel.scale) || 1));
        const LEAD = 86 * SCc;
        for (let j = 0; j < snap.length; j++) {
          const tt = wt + Math.max(0, (snap[j].x + 20 - LEAD - x0) / cfg.waveSpeed);
          sk.sched.push({ t: tt, q: sk.q++, m: snap[j], idx: j, wave: i, first: (i === 0 && j === 0), numKind: numKind });
        }
        ev.push({ type: 'skillFx', id: sk.id, sub: 'launch', i: i, x: x0 });
      } else if (cfg.family === 'judgement') {
        const A = (sk.anchors && sk.anchors.length) ? sk.anchors : [sk.castX + 110];
        const ax = A[Math.min(A.length - 1, Math.floor(i * A.length / cfg.hits))];
        const live = S.monsters.filter(function (m) { return Math.abs(m.x - ax) <= cfg.splash; }).slice(0, cfg.cap);
        for (let j = 0; j < live.length; j++) sk.sched.push({ t: wt + cfg.swordFall + j * cfg.stagger, q: sk.q++, m: live[j], idx: j, wave: i, first: (i === 0 && j === 0), numKind: numKind });
        ev.push({ type: 'skillFx', id: sk.id, sub: 'sword', i: i, x: ax, launch: wt });
      } else {
        // 성운 폭발 — 폭발 그림(앵커 1곳)과 히트박스를 일치: 앵커 x ± 80px 안의 몬스터만 맞는다 (화면 전체 12마리 X)
        const A = (sk.anchors && sk.anchors.length) ? sk.anchors : [sk.castX + 120];
        const cx = A[Math.min(A.length - 1, Math.floor(i * A.length / cfg.hits))];
        const snap = S.monsters.filter(function (m) { return Math.abs(m.x - cx) <= (cfg.radius || 80); }).slice(0, cfg.cap);
        for (let j = 0; j < snap.length; j++) sk.sched.push({ t: wt + j * cfg.stagger, q: sk.q++, m: snap[j], idx: j, wave: i, first: (i === 0 && j === 0), numKind: numKind });
        ev.push({ type: 'skillFx', id: sk.id, sub: 'nova', i: i, x: cx });
      }
      sk.sched.sort(function (a, b) { return (a.t - b.t) || (a.q - b.q); });
    }

    // 시전 길이 — 마지막 파동의 아트/폭발이 끝날 때까지
    function skillEndTime(cfg, sk) {
      let end = cfg.dur;
      const last = cfg.startT + (cfg.hits - 1) * (cfg.step || 0);
      if (cfg.family === 'meteor') end = Math.max(end, last + 0.58);
      else if (cfg.family === 'crescent') {
        const fieldR = S.field.left + S.field.w + 70;
        end = Math.max(end, last + (fieldR - (sk.castX + cfg.waveOffset)) / cfg.waveSpeed + 0.14);
      } else if (cfg.family === 'judgement') end = Math.max(end, last + cfg.swordFall + 0.46);
      else if (cfg.family === 'galaxy') end = last + 0.26;   // 8F 아트 종료(last+0.14) 뒤 0.26s 빈 구멍을 걷어냄 — 막타 직후 자연 종료
      else if (cfg.family === 'time') end = Math.max(end, cfg.dur);
      else if (cfg.family === 'sun_spear' || cfg.family === 'eclipse_slash') end = Math.max(end, last + 0.56);
      else if (cfg.family === 'meteor_shower') end = Math.max(end, last + 0.62);
      else if (cfg.family === 'holy_dash') end = Math.max(end, last + 0.46);
      else if (cfg.family === 'moon_weaken') end = Math.max(end, cfg.dur);
      else if (cfg.family === 's27') end = Math.max(cfg.dur, last + 0.30);   // 🆕 v3.8 신규 27종 — 시트 재생 길이(cfg.dur)까지
      else end = Math.max(end, last + 0.52);
      return end;
    }

    function updateSkill(dt, st, ev) {
      const sk = S.skill, cfg = CFG.SKILLS[sk.id], h = S.hero;
      sk.t += dt;
      const t = sk.t;
      applySkillPose(sk.id, t);

      if (!sk.planned) {
        sk.planned = true;
        sk.waveT = buildWaveTimes(cfg);
        sk.endT = skillEndTime(cfg, sk);
        ev.push({ type: 'skillFx', id: sk.id, sub: 'plan', waveT: sk.waveT.slice(), hits: cfg.hits, family: cfg.family, grade: cfg.grade });
      }
      // 계열 공통 이동 — 유성 일섬은 앞으로 대시했다가 스프링으로 제자리 복귀
      if (cfg.dash) {
        if (t < cfg.dashEnd) {
          const u = clamp((t - cfg.dashStart) / Math.max(1e-6, cfg.dashEnd - cfg.dashStart), 0, 1);
          h.dashX = cfg.dash * easeOutCubic(u); h.dashV = 0;
        } else springDash(dt);
      }
      // 등급 타격감 — 첫 명중 순간 한 번
      if (!sk.feelDone && t >= cfg.feelAt) { sk.feelDone = true; applyFeel(cfg, sk, ev); }

      while (sk.wi < cfg.hits && t >= sk.waveT[sk.wi] - 1e-9) {
        fireWave(sk.wi, sk.waveT[sk.wi], cfg, sk, st, ev);
        sk.wi++;
      }
      const hitMult = cfg.mult * sk.lvMul;
      while (sk.sched.length && sk.sched[0].t <= t + 1e-9) {
        const hit = sk.sched.shift();
        sk.lastLandT = hit.t;                            // v3.3: 마지막 타격이 들어간 시각 — 후딜 캡 기준
        if (cfg.noDamage) continue;                      // 시간 왜곡 — 데미지 없음
        const _wf = (cfg.family === 'meteor' || cfg.family === 'crescent' || cfg.family === 'judgement' || cfg.family === 'explosion')
          ? ((window.V2Skills10 && window.V2Skills10.WAVE_FALLOFF) || [1, 0.6, 0.4, 0.3, 0.25])[Math.min(hit.wave | 0, 4)] : 1;
        const m2 = hitMult * _wf * (hit.fin ? (cfg.finalMul || 1) : 1);   // 코어 4종 파동 감쇠(100/60/40/30/25%) · 은하 쇄도 막타 2.0×
        const J = CFG.V3.JUICE;
        if (cfg.family === 'galaxy') {
          const gg = cfg.grade | 0;
          if (hit.fin) {
            // 막타 2.0× 폭발 — 90ms 극적 히트스톱(0.018+0.012g) + 1.055× 줌 펀치 + 6.5px 수직 슬램 리코일
            S.hitstop = Math.max(S.hitstop, 0.018 + 0.012 * gg);
            S.shake = Math.max(S.shake, (cfg.feel && cfg.feel.shake ? cfg.feel.shake : 2) * 1.15);
            zoomPunch(J.GZOOM.galaxyFinZoom, 0.11);
            dirKick(J.GSHAKE.galaxyFinKick, 0, 1, 0.30);
          } else {
            // 매 타격 — 등급 비례 마이크로 셰이크 + 좌우 미세 너지 + 작은 줌 숨결 (1→6등급)
            S.shake = Math.max(S.shake, J.GAL_HIT_SHAKE + J.GAL_HIT_SHAKE_STEP * gg);
            dirKick(0.9 + 0.28 * gg, (hit.wave % 2 ? -1 : 1), -0.35, 0.09);
            zoomPunch(J.GAL_HIT_ZOOM + J.GAL_HIT_ZOOM_STEP * gg, 0.07);
          }
        }
        const hopt = { idx: hit.idx, first: hit.first, numKind: hit.numKind, wave: hit.wave, fin: hit.fin,
          flashA: cfg.family === 'galaxy' ? (hit.fin ? J.FLASH_A_FIN : J.FLASH_A_GAL) : undefined,
          addKnock: cfg.family === 'galaxy' ? (hit.fin ? 5 : 0.6 + 0.25 * (cfg.grade | 0)) : (cfg.family === 'holy_dash' ? 7.5 : 0) };
        if (cfg.burnMult) hopt.burn = { id: sk.id, perTick: Math.max(1, Math.round(st.atk * cfg.burnMult * sk.lvMul)), dur: cfg.burnDur, tick: cfg.burnTick };
        if (cfg.vulnPct) hopt.vuln = { id: sk.id, pct: Math.round(cfg.vulnPct * sk.pctMul * 10) / 10, left: cfg.vulnDur };
        skillDamage(ev, hit.m, st, m2, sk.id, hopt);
      }
      if (t >= sk.endT) { endSkill(st, ev); return; }
      // v3.3 — 쿨타임 후딜 캡: 모든 파동이 나가고 예약된 타격이 전부 들어간 뒤 CAST_TAIL_CAP(0.25s) 만 지나면 시전 종료
      //   (스킬 FX 이벤트·연출은 그대로 · 영웅의 평타·다음 스킬 시전 잠금만 빨리 풀린다)
      //   · 타격이 없는 스킬(시간 왜곡·달의 약화 — 효과는 startT 에 즉시 적용)은 마지막 파동 시각을 기준으로 삼는다
      if (sk.wi >= cfg.hits && sk.sched.length === 0) {
        const capFrom = sk.lastLandT != null ? sk.lastLandT : sk.waveT[cfg.hits - 1];
        if (capFrom != null && t >= capFrom + CAST_TAIL_CAP) endSkill(st, ev);
      }
    }

    // 🪄 ZIP(32) 스킬 시전 4F — 버프·광역·마법 시전 시 cast_1→2→3→4 (renderer 가 S.heroCastAnim 을 읽어 빈손 시전 프레임을 그린다)
    function startHeroCast(family, dur, lead) {
      const D = lead ? CAST_LEAD : Math.min(CFG.HERO_CAST.dur, Math.max(0.4, +dur || CFG.HERO_CAST.dur));
      S.heroCastAnim = { on: true, t: 0, dur: D, ts: D / CFG.HERO_CAST.dur, family: family || null, lead: !!lead };
    }

    // 스킬 시전 — 탭(수동) 또는 AUTO. ev 를 주면 그 이벤트 배열에 skillCast 를 넣고, 없으면 다음 update 시작에 나간다.
    function castSkill(id, ev, opts) {
      if (SKILL_ALIAS[id]) id = SKILL_ALIAS[id];
      const D10 = window.V2Skills10;
      const it10 = D10 ? D10.byId(id) : null;
      if (it10 && (it10.role === 'buff' || it10.role === 'passive')) return { ok: false, reason: 'passive', id: id };
      // 🆕 v3.8 HIT 타입 — 평타 누적 발동(내부 opts.byHit)으로만 시전된다 · 탭 시전은 안내 사유 반환
      if (it10 && it10.trigger === 'HIT' && !(opts && opts.byHit)) return { ok: false, reason: 'hitOnly', id: id, need: it10.hitNeed || 0, charge: (S.s27 && S.s27.charge) ? (S.s27.charge[id] | 0) : 0 };
      const cfg = CFG.SKILLS[id];
      if (!cfg) return { ok: false, reason: 'unknown' };
      if (!((S.skills.owned[id] | 0) > 0)) return { ok: false, reason: 'locked', id: id };
      if (S.skills.slots.indexOf(id) < 0) return { ok: false, reason: 'notEquipped', id: id };
      if (S.skill) return { ok: false, reason: 'busy' };
      if (S.phase !== 'battle') return { ok: false, reason: 'busy' };
      if (S.cd[id] > 0) return { ok: false, reason: 'cooldown', cd: S.cd[id] };
      if (!S.monsters.length) return { ok: false, reason: 'noTarget' };
      const h = S.hero;
      if (h.holdU != null) return { ok: false, reason: 'busy' };
      // 진행 중인 평타 콤보 취소 — 스킬이 우선
      h.beats = null; h.beatIdx = 0; h.beatT = 0; h.lsBeat = 0; h.lsName = null; h.u = 0; h.hitDone = false;
      h.dashX = 0; h.dashV = 0; h.state = 'skill'; h.skillId = id; h.trail = null;
      const lv = Math.max(1, Math.min((window.V2Skills10 ? window.V2Skills10.LV_MAX : 10), (S.skills.lv[id] | 0) || 1));
      // v3.1 - cast 0.15s pre-animation: skill clock starts at -CAST_LEAD so hero raises sword (windup) first; waves/hits shift +0.15s automatically
      S.skill = {
        id: id, t: -CAST_LEAD, lv: lv, lvMul: 1 + (window.V2Skills10 ? window.V2Skills10.LV_STEP : 0.12) * (lv - 1),
        pctMul: 1 + (window.V2Skills10 ? window.V2Skills10.LV_STEP_PCT : 0.07) * (lv - 1),
        family: cfg.family, grade: cfg.grade,
        planned: false, waveT: null, endT: cfg.dur, wi: 0, sched: [], q: 0, feelDone: false,
        castX: h.x, anchors: (function () {
          // 화면 안(≤360) 몬스터만 앵커로 — 화면 밖(x>360) 몬스터에 낙하검·폭발이 허공으로 떨어지지 않게
          const xs = S.monsters.filter(function (m) { return m.x <= 360; }).slice(0, 12).map(function (m) { return m.x; });
          if (!xs.length) xs.push(Math.min(360, h.x + 110));
          return xs;
        })(),
      };
      S.cd[id] = cfg.cd;
      applySkillPose(id, 0);
      // 🎞️ v3.2 — 스킬 발동 전 0.15s 예비동작은 hero-motion cast 4F 로 (모든 액티브·특수 스킬) · 버프 2종은 기존 유지
      startHeroCast(cfg.family, cfg.dur, true);
      const e = { type: 'skillCast', id: id, family: cfg.family, grade: cfg.grade, gender: S.gender, x: h.x, anchors: S.skill.anchors.slice(), lv: lv };
      if (ev) ev.push(e); else S.evQ.push(e);
      // ⑨ 시간 왜곡 — 시전 즉시 '다른 장착 스킬 전체'의 남은 쿨타임을 25 → 60% 감소 (Lv 배율 포함 · 상한 60%)
      let cut = null, weaken = null;
      // ⑮ 달의 약화 — 시전 즉시 화면 위 적 최대 12마리에게 '받는 피해 +pct%' 8초 부여
      if (cfg.family === 'moon_weaken') {
        const wpct = D10.pct(id, lv);
        const wdur = cfg.weakenDur || 8;
        const tg = [];
        for (let k = 0; k < S.monsters.length && tg.length < 12; k++) {
          const m = S.monsters[k];
          if (!m || !(m.hp > 0)) continue;
          m.weaken = { id: id, pct: wpct, left: wdur, dur: wdur };
          tg.push({ x: Math.round(m.x * 10) / 10, pct: wpct, dur: wdur });
        }
        weaken = { type: 'weakenCast', id: id, pct: wpct, dur: wdur, n: tg.length, targets: tg, at: S.time };
        if (ev) ev.push(weaken); else S.evQ.push(weaken);
      }
      if (cfg.family === 'time') {
        const frac = Math.min(0.60, D10.pct(id, lv) / 100);   // 시간 왜곡 상한 60%
        const reduced = [];
        const seen = {};
        for (let k = 0; k < S.skills.slots.length; k++) {
          const sid = S.skills.slots[k];
          if (!sid || sid === id || seen[sid]) continue;
          seen[sid] = true;
          const cit = D10.byId(sid);
          if (!cit || (cit.role !== 'active' && cit.role !== 'special')) continue;   // 버프·패시브는 쿨타임 없음
          if (cit.trigger === 'HIT') continue;   // 🆕 v3.8 HIT 타입은 쿨타임이 없다 (평타 누적 발동)
          const from = S.cd[sid] || 0;
          const to = +(from * (1 - frac)).toFixed(4);
          S.cd[sid] = to;
          reduced.push({ id: sid, from: +from.toFixed(3), to: to });
        }
        cut = { type: 'cooldownCut', id: id, frac: +frac.toFixed(4), pct: D10.pct(id, lv), reduced: reduced };
        if (ev) ev.push(cut); else S.evQ.push(cut);
      }
      return { ok: true, id: id, cd: cfg.cd, family: cfg.family, grade: cfg.grade, hits: cfg.hits, cut: cut, weaken: weaken };
    }

    function setAuto(b) { S.auto = !!b; return S.auto; }

    // ───────────────── AUTO 사거리 (2026-12-25 PREVIEW) — 스킬별 '실제 유효 사거리' 안에서만 자동 시전 ─────────────────
    //  · AUTO 는 ▸살아 있는 몬스터가 1마리 이상 ▸맨 앞(가장 가까운) 몬스터가 그 스킬의 실제 유효 사거리 안 — 일 때만 발동한다.
    //    (S.monsters[0] 이 맨 앞 = 가장 가까운 살아 있는 몬스터. 죽으면 즉시 배열에서 빠지므로 허공 대상이 남지 않는다.)
    //  · 거리 gap = m0.x − hero.x. 각 스킬의 사거리 근거 (fireWave 실제 판정 + renderer 실측):
    //      galaxy_rush : 대시 20–28px + 참격 아트 반폭 105×SC (SC=min(0.90, 0.72×feel.scale) → 60.5–94.5px) = 80.5–122.5px
    //                    → ×0.85 안쪽 여유 = 68–104px (등급별). 그 거리 안에서만 대시+참격이 몬스터에 닿는다.
    //      explosion   : 폭발 판정 반경 ±80px × 0.85 = 68px (그 안의 몬스터를 폭발이 덮는다)
    //      meteor      : 대시 26–66px + 빔이 화면 오른쪽 끝까지. 빔이 꿰뚫는 앞줄 cap마리(실제 slice(0,cap))가 모두 화면(빔) 안에 드는 거리
    //                    (S.monsters[cap−1].x ≤ field.right − 16) + 화면 안쪽 한계
    //      crescent    : 파동 발사점 hero+40 · 실측 도달 x≈598–638 (화면 밖까지) → 화면 안쪽 한계로 제한
    //      judgement   : 앵커 = x≤360 몬스터 · 낙하검 아트 반폭 53.8–104.2px (SC=0.70×feel.scale) → 화면 안쪽 한계로 제한
    //      time_distortion : 화면 안쪽 한계 + '다른 장착 액티브·특수 스킬이 쿨타임 중'일 때만 (줄여 줄 쿨타임이 실제로 있을 때)
    //  · 화면 안쪽 한계 = field.right − AUTO_EDGE_MARGIN(150px) → 390 화면 x ≤ 240 · 일반 몹 gap ≤ 118
    //    (이전 AUTO 는 engageGap+170 → gap 204 · x ≤ 326 — 화면 오른쪽 84% 지점에서 몹이 화면 끝에 걸친 채 맞았다)
    //  · 보스처럼 큰 몬스터는 engageGap(최대 73.7)에서 멈추므로 사거리 하한을 engageGap + 4 로 보정한다.
    const AUTO_EDGE_MARGIN = 150;
    function autoScreenGap() { return (S.field.left + S.field.w - AUTO_EDGE_MARGIN) - S.hero.x; }
    function autoGalaxyReach(cfg) {
      const sc = Math.min(0.90, 0.72 * ((cfg.feel && cfg.feel.scale) || 1));
      return ((cfg.dash || 0) + 105 * sc) * 0.85;   // 대시 + 아트 반폭, 15% 안쪽 여유
    }
    function autoCanCast(sid, cit, m0) {
      const cfg = CFG.SKILLS[sid];
      if (!cfg || !m0) return false;
      const gap = m0.x - S.hero.x;
      const floorGap = m0.engageGap + 4;            // 보스 등 큰 몬스터는 engageGap 에서 멈춘다
      if (cfg.family === 'galaxy') return gap <= Math.max(autoGalaxyReach(cfg), floorGap);
      if (cfg.family === 'explosion') return gap <= Math.max(68, floorGap);   // 80 × 0.85
      // ⑰ 성광 돌진 — 대시 거리 190 + 성광 끝 여유 100 + 10
      if (cfg.family === 'holy_dash') return gap <= Math.max((cfg.dash || 0) + 110, floorGap);
      // ⑮ 달의 약화 — 아직 약화가 안 걸린 적이 화면 안에 있을 때만
      if (cfg.family === 'moon_weaken') {
        let any = false;
        for (let k = 0; k < S.monsters.length; k++) { const q = S.monsters[k]; if (q && q.hp > 0 && !(q.weaken && q.weaken.left > 0) && q.x <= S.field.left + S.field.w) { any = true; break; } }
        if (!any) return false;
        return gap <= Math.max(autoScreenGap(), floorGap);
      }
      // ⑪ 태양의 창 · ⑫ 월식 참격 · ⑬ 유성우 — 화면 안쪽 한계(앞줄부터 cap마리 판정)
      if (cfg.family === 'sun_spear' || cfg.family === 'eclipse_slash' || cfg.family === 'meteor_shower') {
        // v3.3: 유성우 AUTO — 기존엔 cap번째(8번째) 몹이 화면 오른쪽 끝 밖이면 return false 라
        //   앞줄 1~7마리가 화면 안에 있어도 AUTO 가 안 쐈다. 이제 화면 안에 앞줄 몬스터(m0 = S.monsters[0])가 있으면 발동한다.
        //   (m0 가 화면 안쪽 한계 안인지는 아래 gap 조건이 그대로 보장 · 마지막 8번째 몹이 화면 밖이어도 발동)
        return gap <= Math.max(autoScreenGap(), floorGap);
      }
      if (cfg.family === 'meteor') {
        const n = Math.min(cfg.cap, S.monsters.length);
        const last = S.monsters[n - 1];
        if (last && last.x > (S.field.left + S.field.w) - 16) return false;    // 꿰뚫을 마지막 대상이 화면(빔) 밖
        return gap <= Math.max(autoScreenGap(), floorGap);
      }
      if (cit && cit.role === 'special') {         // 시간 왜곡 — 줄여 줄 다른 스킬 쿨타임이 실제로 있어야 한다
        let any = false;
        for (let k = 0; k < S.skills.slots.length; k++) {
          const x = S.skills.slots[k];
          if (!x || x === sid) continue;
          const xi = S10 && S10.byId(x);
          if (xi && (xi.role === 'active' || xi.role === 'special') && (S.cd[x] || 0) > 0) { any = true; break; }
        }
        if (!any) return false;
      }
      return gap <= Math.max(autoScreenGap(), floorGap);   // crescent · judgement · time
    }
    // 검증용 — AUTO 사거리 실측값 (reach = 스킬 히트박스 기준, floor = engageGap 보정, maxGap = 실제 적용 사거리)
    function autoRangeInfo(sid, m0) {
      const cfg = CFG.SKILLS[sid];
      if (!cfg) return null;
      const reach = cfg.family === 'galaxy' ? autoGalaxyReach(cfg) : (cfg.family === 'explosion' ? 68 : (cfg.family === 'holy_dash' ? (cfg.dash || 0) + 110 : autoScreenGap()));
      const mon = m0 || S.monsters[0] || null;
      const floorGap = mon ? mon.engageGap + 4 : 0;
      return { id: sid, family: cfg.family, cap: cfg.cap, hits: cfg.hits, reach: +reach.toFixed(1), floorGap: +floorGap.toFixed(1),
               maxGap: +Math.max(reach, floorGap).toFixed(1), screenGap: +autoScreenGap().toFixed(1), edgeMargin: AUTO_EDGE_MARGIN };
    }
    function autoCastable(sid) {
      const cit = S10 && S10.byId(sid);
      const m0 = S.monsters[0] || null;
      if (!cit || !m0) return false;
      if (cit.trigger === 'HIT') return false;   // 🆕 v3.8 HIT 타입은 AUTO 쿨타임 발동 대상이 아니다
      if ((S.cd[sid] || 0) > 0) return false;
      return autoCanCast(sid, cit, m0);
    }

    // ── 통합 6슬롯 자유 장착 · 프리셋 3개 · 합성(중복 5장 → 다음 등급) · 💎 소환 (V2Skills10) ──
    const SLOT_MAX = (window.V2Skills10 && window.V2Skills10.SLOT_MAX) || 8;   // 🆕 v3.7.2 — 장착 퀵슬롯 8칸
    function syncPreset() { S.skills.presets[S.skills.activePreset] = S.skills.slots.slice(0, SLOT_MAX); }
    function skillState() {
      const D = window.V2Skills10;
      const rt = {};
      PB_FAM_ORDER.forEach(function (fam) {
        const pb = S.pb[fam] || {};
        rt[fam] = { id: pb.id || null, grade: pb.grade || 0, pct: pb.pct || 0, dr: pb.dr || 0, cycle: pb.cycle || 0, dur: pb.dur || 0,
          acc: +(pb.acc || 0).toFixed(3), active: !!pb.active, onT: +(pb.onT || 0).toFixed(3), left: +(pb.left || 0).toFixed(3),
          nextIn: +(Math.max(0, (pb.cycle || 0) - (pb.acc || 0))).toFixed(3) };
      });
      const st = applyS10Stats(curStats());
      return {
        owned: Object.assign({}, S.skills.owned), lv: Object.assign({}, S.skills.lv),
        presets: S.skills.presets.map(function (a) { return a.slice(0, SLOT_MAX); }), activePreset: S.skills.activePreset,
        slots: S.skills.slots.slice(0, SLOT_MAX), equipList: S.skills.slots.slice(0, SLOT_MAX),
        rt: rt, atkMul: buffAtkMul(), spdMul: buffSpdMul(), spd: st.spd, spdCap: D ? D.SPD_CAP : 2.5,
        critDmgPct: st.critDmgPct, harvestPct: st.harvestPct, goldPct: st.goldPct, expPct: st.expPct,
        critMult: st.critMult, atk: st.atk, buffAtk: st.buffAtk, buffSpd: st.buffSpd,
        // ☀️🌙⭐ 신규 7종 실측용 — 영웅 HP·보호막·흡혈·적 상태
        heroHp: Math.round((S.heroHp || 0) * 10) / 10, heroMaxHp: S.heroMaxHp || 0,
        shield: { hp: Math.round((S.shieldHp || 0) * 10) / 10, max: S.shieldMax || 0, dr: +(S.shieldDR || 0).toFixed(1), active: !!(S.pb.shield && S.pb.shield.id && S.pb.shield.active), absorbed: Math.round((S.shieldAbsorbed || 0) * 10) / 10, broken: !!S.shieldBroken },
        leech: { cd: +(S.leechCd || 0).toFixed(3), count: S.leechCount || 0, total: S.leechTotal || 0, pct: (function () { const lid = equippedSkillId('star_lifesteal'); return lid ? D.pct(lid, S.skills.lv[lid] || 1) : 0; })() },
        // 🆕 v3.8 신규 27종 실측용 — HIT 누적/발동 · BUFF_CD 상태 · 불사조 부활 · 패시브 계수
        s27: { charge: Object.assign({}, S.s27.charge), ready: S.s27.ready.slice(), hitTotal: S.s27.hitTotal || 0, hitCast: S.s27.hitCast || 0, reviveCd: +(S.s27.reviveCd || 0).toFixed(2), revives: S.s27.revives || 0,
          buffs: (function () { const o = {}; for (const k in S.s27.buffs) { const b = S.s27.buffs[k]; o[k] = { active: !!b.active, acc: +b.acc.toFixed(3), onT: +b.onT.toFixed(3), left: +b.left.toFixed(3), cycle: b.cycle, dur: b.dur, pct: b.pct, v2: b.v2 }; } return o; })(),
          dr27: +(st.dr27 || 0), skillDmgPct: +(st.skillDmgPct || 0), spd27: st.spd, crit: st.crit, atk: st.atk, regen27: +(st.regen27 || 0), revivePct: +(st.revivePct || 0) },
        statuses: (S.monsters || []).slice(0, 12).map(function (m) { return { id: m.id, hp: Math.round(m.hp || 0), x: Math.round((m.x || 0) * 10) / 10,
          burn: m.burn ? { id: m.burn.id, left: +(+m.burn.left).toFixed(2), perTick: m.burn.perTick, wave: m.burn.wave || 0 } : null,
          vuln: m.vuln ? { id: m.vuln.id, left: +(+m.vuln.left).toFixed(2), pct: m.vuln.pct } : null,
          weaken: m.weaken ? { id: m.weaken.id, left: +(+m.weaken.left).toFixed(2), pct: m.weaken.pct } : null }; }),
      };
    }
    // 탭 = 장착/해제 토글 — 같은 스킬이 이미 있으면 빼고, 같은 계열 다른 등급이 있으면 그 자리에서 교체, 빈 칸이 없으면 full
    function equipSkill(id) {
      const D = window.V2Skills10, it = D && D.byId(id);
      if (!it) return { ok: false, reason: 'unknown' };
      if (!((S.skills.owned[id] | 0) > 0)) return { ok: false, reason: 'locked', id: id };
      const slots = S.skills.slots;
      const at = slots.indexOf(id);
      if (at >= 0) {
        if (S.skill && S.skill.id === id) return { ok: false, reason: 'casting', id: id };
        slots[at] = null; syncPreset(); initPbRuntime(true);
        return { ok: true, action: 'unequip', id: id, family: it.family, slot: at, slots: slots.slice(0, SLOT_MAX) };
      }
      for (let i = 0; i < slots.length; i++) {
        const sid = slots[i];
        if (sid && D.byId(sid) && D.byId(sid).family === it.family) {
          slots[i] = id; syncPreset(); initPbRuntime(true);
          return { ok: true, action: 'replace', id: id, family: it.family, slot: i, slots: slots.slice(0, SLOT_MAX) };
        }
      }
      let empty = -1;
      for (let i = 0; i < slots.length; i++) if (!slots[i]) { empty = i; break; }
      if (empty < 0) return { ok: false, reason: 'full', id: id };
      slots[empty] = id; syncPreset(); initPbRuntime(true);
      return { ok: true, action: 'equip', id: id, family: it.family, slot: empty, slots: slots.slice(0, SLOT_MAX) };
    }
    // 🔄 교체 선택 모드 (PREVIEW 2026-12-25) — 6슬롯 가득 찬 상태에서 사용자가 고른 슬롯 '하나만' 정확히 새 스킬로 교체
    //  · 같은 계열이 다른 슬롯에 이미 있으면 중복 장착이 되므로 막는다(duplicate) · 시전 중인 슬롯은 교체 불가(casting)
    //  · 나머지 5슬롯은 바이트 단위로 그대로 · syncPreset() 으로 현재 프리셋[activePreset] 에 즉시 반영
    function replaceSkillSlot(slot, id) {
      const D = window.V2Skills10, it = D && D.byId(id);
      slot = slot | 0;
      if (!it) return { ok: false, reason: 'unknown' };
      if (!(slot >= 0 && slot < SLOT_MAX)) return { ok: false, reason: 'range', slot: slot };
      if (!((S.skills.owned[id] | 0) > 0)) return { ok: false, reason: 'locked', id: id };
      const slots = S.skills.slots;
      const prev = slots[slot] || null;
      if (prev === id) return { ok: false, reason: 'same', slot: slot, id: id };
      for (let i = 0; i < slots.length; i++) {
        const sid = slots[i];
        if (i !== slot && sid && D.byId(sid) && D.byId(sid).family === it.family) return { ok: false, reason: 'duplicate', slot: i, id: id };
      }
      if (prev && S.skill && S.skill.id === prev) return { ok: false, reason: 'casting', slot: slot, id: id };
      slots[slot] = id; syncPreset(); initPbRuntime(true);
      return { ok: true, action: 'swap', id: id, from: prev, family: it.family, slot: slot, slots: slots.slice(0, SLOT_MAX) };
    }
    // 최강 자동 장착 — 계열별 보유 최고 등급 중 우선순위(액티브 → 특수 → 버프 → 패시브) 상위 6종
    function autoEquipSkills() {
      const D = window.V2Skills10;
      if (!D) return { ok: false, reason: 'noskills' };
      const rank = { active: 400, special: 300, buff: 200, passive: 100 };
      const cand = [];
      D.FAMILIES.forEach(function (f, fi) {
        const best = D.bestOwned(S.skills.owned, f.id);
        if (!best) return;
        const it = D.byId(best);
        cand.push({ id: best, family: f.id, grade: it.grade, score: it.grade * 10000 + rank[it.role] + fi });
      });
      cand.sort(function (a, b) { return b.score - a.score; });
      const best6 = cand.slice(0, SLOT_MAX);   // v3.7.2 — 8칸 (보유 계열 상위 8종 · 신규 유저는 보유가 적어 그만큼만)
      const next = best6.map(function (c) { return c.id; });
      while (next.length < SLOT_MAX) next.push(null);
      const changed = [];
      for (let i = 0; i < SLOT_MAX; i++) if (S.skills.slots[i] !== next[i]) changed.push({ slot: i, from: S.skills.slots[i], id: next[i] });
      S.skills.slots = next; syncPreset(); initPbRuntime(true);
      return { ok: true, changed: changed, slots: next.slice(), equip: next.slice() };
    }
    function addSkillCopy(id) {
      const D = window.V2Skills10;
      // v3.0: 중복 획득 = 카드 +1 (Lv 는 자동으로 오르지 않는다 — 같은 스킬 중복 카드를 소모해 [강화] 버튼으로 레벨업!)
      const isNew = !((S.skills.owned[id] | 0) > 0);
      S.skills.owned[id] = Math.min(9999, (S.skills.owned[id] | 0) + 1);
      if (isNew || !(S.skills.lv[id] >= 1)) S.skills.lv[id] = 1;
      return { isNew: isNew, lv: S.skills.lv[id], count: S.skills.owned[id] };
    }
    // 🌟 v3.0 [강화] — 같은 스킬 '중복 카드'를 소모해 Lv +1 (요구 카드: 1·2·3·5·7·10·14·19·25 · Lv.1→10 = ×3.25)
    //  · 기본 카드 1장은 항상 남긴다 — 소모 가능한 중복 = owned − 1 (마지막 한 장은 소멸하지 않는다)
    function enhanceSkill(id) {
      const D = window.V2Skills10, it = D && D.byId(id);
      if (!it) return { ok: false, reason: 'unknown' };
      const owned = S.skills.owned[id] | 0;
      if (!(owned > 0)) return { ok: false, reason: 'locked', id: id };
      const lv = Math.max(1, Math.min(D.LV_MAX, S.skills.lv[id] | 0 || 1));
      if (lv >= D.LV_MAX) return { ok: false, reason: 'max', id: id, lv: lv };
      const need = D.enhNeed(lv);
      if (!(need > 0)) return { ok: false, reason: 'max', id: id, lv: lv };
      const have = owned - 1;
      if (have < need) return { ok: false, reason: 'cards', id: id, lv: lv, need: need, have: have };
      S.skills.owned[id] = owned - need;
      S.skills.lv[id] = lv + 1;
      initPbRuntime(true);
      return { ok: true, id: id, family: it.family, from: lv, to: lv + 1, spent: need, owned: S.skills.owned[id], lv: lv + 1, lvMul: D.lvMul(lv + 1), mult: D.totalMult(id, lv + 1) };
    }
    // 💎 소환 — 1회 100 · 5연차 450 · 10종 균등 · 상위 등급을 뽑으면 그 계열이 장착 중일 때 슬롯이 바로 진화
    //  · opts.free = true → 📺 ▶ 무료 소환 (0💎 · 다이아 차감/부족 검사 없이 1회)
    function summonSkills(n, lv, opts) {
      const D = window.V2Skills10;
      if (!D) return { ok: false, reason: 'noskills' };
      const cnt = summonArity(n);
      const free = !!(opts && opts.free);
      const cost = free ? 0 : summonCost(D, D, cnt);
      if (!free && S.gems < cost) return { ok: false, reason: 'gems', cost: cost, gems: S.gems };
      if (!free) S.gems -= cost;
      const results = [];
      let eqChanged = false;
      for (let i = 0; i < cnt; i++) {
        const id = D.roll(null, lv == null ? 1 : lv);
        const r = addSkillCopy(id);
        const it = D.byId(id);
        let equipped = false;
        for (let k = 0; k < S.skills.slots.length; k++) {
          const sid = S.skills.slots[k];
          if (sid && D.byId(sid) && D.byId(sid).family === it.family) {
            if (it.grade > D.gradeOf(sid)) { S.skills.slots[k] = id; equipped = true; eqChanged = true; }
            break;
          }
        }
        results.push({ id: id, family: it.family, familyName: it.familyName, role: it.role, grade: it.grade, gradeName: it.gradeName, isNew: r.isNew, lv: r.lv, count: r.count, equipped: equipped });
      }
      if (eqChanged) { syncPreset(); initPbRuntime(true); }
      return { ok: true, count: cnt, cost: cost, gems: S.gems, results: results, free: free };
    }
    // 🔄 v3.0 합성 = 상위 등급 랜덤 — 같은 스킬 중복 5장 → 다음 등급 전체 풀에서 100% 균등 무작위 1장 (계열 고정 아님!)
    //  · 신화(5) → 성좌(6) 는 합성 불가 (reason 'awaken_only' — 성좌는 🔮 각성 전용)
    //  · 장착 슬롯에 그 스킬이 있었는데 5장을 다 써서 0장이 되면, 새로 받은 상위 등급 카드로 슬롯을 이어 준다(같은 계열이 이미 다른 슬롯에 있으면 해제)
    function mergeSkill(id) {
      const D = window.V2Skills10, it = D && D.byId(id);
      if (!it) return { ok: false, reason: 'unknown' };
      if (!D.canMergeGrade(it.grade)) return { ok: false, reason: 'awaken_only', id: id, grade: it.grade };
      if ((S.skills.owned[id] | 0) < D.MERGE_NEED) return { ok: false, reason: 'count', need: D.MERGE_NEED, have: S.skills.owned[id] | 0 };
      const nid = D.randomMergeTarget(it.grade + 1);
      if (!nid) return { ok: false, reason: 'nopool', id: id };
      S.skills.owned[id] = (S.skills.owned[id] | 0) - D.MERGE_NEED;
      if (S.skills.owned[id] <= 0) { delete S.skills.owned[id]; delete S.skills.lv[id]; }
      const r = addSkillCopy(nid);
      const nit = D.byId(nid);
      let equipped = false;
      if (S.skills.owned[id] == null) {
        for (let k = 0; k < S.skills.slots.length; k++) {
          if (S.skills.slots[k] !== id) continue;
          let dupFam = false;
          for (let j = 0; j < S.skills.slots.length; j++) { const sid = S.skills.slots[j]; if (j !== k && sid && D.byId(sid) && D.byId(sid).family === nit.family) { dupFam = true; break; } }
          if (!dupFam) { S.skills.slots[k] = nid; equipped = true; } else S.skills.slots[k] = null;
        }
        syncPreset();
      }
      initPbRuntime(true);
      return { ok: true, from: id, to: nid, toFamily: nit.family, toName: nit.fullName, family: it.family, grade: D.gradeOf(nid), isNew: r.isNew, lv: r.lv, count: r.count, equipped: equipped, random: true };
    }
    // 🔄 스킬 일괄 합성 (v3.0 랜덤 상위 등급) — 일반~전설 중복 5장 이상을 낮은 등급부터 연쇄 합성 · 신화→성좌는 불가
    function synthAllSkills() {
      const D = window.V2Skills10;
      if (!D || !D.bulkMergePlan) return { ok: false, reason: 'noskills' };
      const results = [];
      for (let guard = 0; guard < 5000; guard++) {
        const plan = D.bulkMergePlan(S.skills.owned, 1);
        if (!plan.length) break;
        const r = mergeSkill(plan[0].from);
        if (!r.ok) break;
        results.push({ from: plan[0].from, to: r.to, toFamily: r.toFamily, toName: r.toName, family: r.family, grade: r.grade, isNew: r.isNew, lv: r.lv, equipped: r.equipped });
      }
      return { ok: true, count: results.length, results: results };
    }
    // ── 🔮 v3.0 스킬 각성 (장비 제물 — 성좌 유일 루트) ──
    //  · 신화 각성: 전설 스킬 1장 + 신화 장비 1개 + ✨ 별빛 가루 100,000 → 같은 계열 신화 스킬 100% 확정
    //  · 성좌 각성: 신화 스킬 1장 + 성좌 장비 1개(또는 신화 장비 2개) + ✨ 별빛 가루 500,000 → 같은 계열 성좌 스킬 100% 확정
    //  · 장착 중인 장비(S.weapon/armor/ring)와 🔒 잠금 장비(S.lock)는 제물 목록에서 항상 제외되고 함수에서도 거부한다
    const AWAKEN = {
      myth: { dust: 100000, gearGrade: 4, gearCount: 1, fromGrade: 4, toGrade: 5, label: '신화 각성' },
      const: { dust: 500000, gearGrade: 5, gearCount: 1, altGrade: 4, altCount: 2, fromGrade: 5, toGrade: 6, label: '성좌 각성' },
    };
    function gearOwnedCat(id) { const it = window.V2Equip3 && window.V2Equip3.byId(id); return it ? it.cat : null; }
    function gearEquippedId(cat) { return cat === 'armor' ? S.armor : cat === 'ring' ? S.ring : S.weapon; }
    function gearOwnedMap(cat) { return cat === 'armor' ? S.armorOwned : cat === 'ring' ? S.ringOwned : S.weapons; }
    function gearCount(id) { const c = gearOwnedCat(id); return c ? (gearOwnedMap(c)[id] | 0) : 0; }
    function gearProtected(id) {
      const c = gearOwnedCat(id); if (!c) return true;
      if (gearEquippedId(c) === id) return true;        // 장착 장비 — 항상 보호
      if (S.lock && S.lock[id]) return true;            // 🔒 잠금 장비 — 항상 보호
      return false;
    }
    function toggleEquipLock(id) {
      const it = window.V2Equip3 && window.V2Equip3.byId(id);
      if (!it) return { ok: false, reason: 'unknown' };
      const c = it.cat;
      if ((gearOwnedMap(c)[id] | 0) <= 0) return { ok: false, reason: 'locked' };
      if (S.lock[id]) delete S.lock[id]; else S.lock[id] = 1;
      return { ok: true, id: id, locked: !!S.lock[id] };
    }
    function awakenInfo() {
      const D = window.V2Skills10, E = window.V2Equip3;
      const targets = [], gear = [], gearConst = [], gearMyth = [];
      if (D) {
        D.LIST.forEach(function (it) {
          if (it.grade !== 4 && it.grade !== 5) return;
          if (!((S.skills.owned[it.id] | 0) > 0)) return;
          const nid = it.family + '_' + (it.grade + 1);
          if (!D.byId(nid)) return;
          targets.push({ id: it.id, family: it.family, name: it.familyName, fullName: it.fullName, grade: it.grade, gradeName: it.gradeName, nextId: nid, nextName: D.byId(nid).fullName,
            kind: it.grade === 4 ? 'myth' : 'const', dust: it.grade === 4 ? AWAKEN.myth.dust : AWAKEN.const.dust, count: S.skills.owned[it.id] | 0, lv: (S.skills.lv[it.id] | 0) || 1, icon: D.byId(nid).icon });
        });
      }
      if (E) {
        E.ALL.forEach(function (id) {
          const it = E.byId(id); if (!it || it.grade < 4) return;
          const owned = gearCount(id); if (owned <= 0) return;
          const prot = gearProtected(id), eq = gearEquippedId(it.cat) === id, lk = !!(S.lock && S.lock[id]);
          const row = { id: id, name: it.name, full: it.full, cat: it.cat, catName: E.catInfo(it.cat).name, grade: it.grade, gradeName: it.gradeName, stage: it.stage, sub: it.sub, img: it.img, col: it.col, glow: it.glow, owned: owned, equipped: eq, locked: lk, protected: prot };
          gear.push(row);
          if (it.grade === 5) gearConst.push(row); else gearMyth.push(row);
        });
      }
      return { dust: S.dust, myth: AWAKEN.myth, const: AWAKEN.const, targets: targets, gear: gear, gearConst: gearConst, gearMyth: gearMyth };
    }
    function awakenSkill(skillId, gearIds) {
      const D = window.V2Skills10, E = window.V2Equip3;
      if (!D || !E) return { ok: false, reason: 'nosystem' };
      const it = D.byId(skillId);
      if (!it) return { ok: false, reason: 'unknown' };
      if (it.grade !== 4 && it.grade !== 5) return { ok: false, reason: 'grade' };
      if (!((S.skills.owned[skillId] | 0) > 0)) return { ok: false, reason: 'locked' };
      const nid = it.family + '_' + (it.grade + 1), nit = D.byId(nid);
      if (!nit) return { ok: false, reason: 'nonext' };
      const conf = it.grade === 4 ? AWAKEN.myth : AWAKEN.const;
      const ids = Array.isArray(gearIds) ? gearIds.filter(function (v, i, a) { return typeof v === 'string' && a.indexOf(v) === i; }) : [];
      // 제물 검증 — 개수 + 잠금/장착 보호(항상 거부)
      const picked = [];
      const cnt = {};
      for (let i = 0; i < ids.length; i++) {
        const gid = ids[i], gi = E.byId(gid);
        if (!gi) return { ok: false, reason: 'badgear', id: gid };
        if (gi.grade !== conf.gearGrade && !(conf.altGrade && gi.grade === conf.altGrade)) return { ok: false, reason: 'gear_grade', id: gid };
        if (gearProtected(gid)) return { ok: false, reason: gearEquippedId(gi.cat) === gid ? 'gear_equipped' : 'gear_locked', id: gid };
        cnt[gid] = (cnt[gid] | 0) + 1;
        if (cnt[gid] > gearCount(gid)) return { ok: false, reason: 'gear_count', id: gid };
        picked.push(gid);
      }
      let gearOk = false;
      if (it.grade === 4) {
        gearOk = picked.length === 1 && E.byId(picked[0]).grade === conf.gearGrade;
      } else {
        const hasConst = picked.some(function (id) { return E.byId(id).grade === 5; });
        if (hasConst) gearOk = picked.length === 1 && E.byId(picked[0]).grade === 5;
        else gearOk = picked.length === conf.altCount;
      }
      if (!gearOk) return { ok: false, reason: 'gear_need', need: conf };
      if ((S.dust || 0) < conf.dust) return { ok: false, reason: 'dust', need: conf.dust, have: S.dust || 0 };
      // 소모 — 별빛 가루 · 제물 장비 · 대상 스킬 카드 1장
      S.dust -= conf.dust;
      for (let i = 0; i < picked.length; i++) {
        const gid = picked[i], gi = E.byId(gid), own = gearOwnedMap(gi.cat);
        own[gid] = (own[gid] | 0) - 1;
        if (own[gid] <= 0) delete own[gid];
      }
      const keepLv = Math.max(1, Math.min(D.LV_MAX, S.skills.lv[skillId] | 0 || 1));
      S.skills.owned[skillId] = (S.skills.owned[skillId] | 0) - 1;
      if (S.skills.owned[skillId] <= 0) { delete S.skills.owned[skillId]; delete S.skills.lv[skillId]; }
      const r = addSkillCopy(nid);
      S.skills.lv[nid] = Math.max(S.skills.lv[nid] | 0 || 1, keepLv);   // 각성 = 같은 스킬의 승격 — 강화 레벨을 그대로 이어받는다
      let equipped = false;
      for (let k = 0; k < S.skills.slots.length; k++) if (S.skills.slots[k] === skillId) { S.skills.slots[k] = nid; equipped = true; }
      if (equipped) syncPreset();
      initPbRuntime(true);
      return { ok: true, from: skillId, to: nid, toName: nit.fullName, toFamily: nit.family, grade: nit.grade, gear: picked.slice(), gearNames: picked.map(function (id) { return E.byId(id).full; }), dust: conf.dust, lv: S.skills.lv[nid], isNew: r.isNew, equipped: equipped, kind: it.grade === 4 ? 'myth' : 'const' };
    }
    function castSlot(slot) {
      const id = S.skills.slots[slot | 0];
      if (!id) return { ok: false, reason: 'empty', slot: slot | 0 };
      const D = window.V2Skills10, it = D && D.byId(id);
      if (it && (it.role === 'buff' || it.role === 'passive')) return { ok: false, reason: 'passive', id: id };
      return castSkill(id);
    }
    // 검증/프리뷰용 — 보유 수·Lv 를 직접 지정
    function grantSkill(id, count, lv) {
      const D = window.V2Skills10, it = D && D.byId(id);
      if (!it) return false;
      if (count == null) count = 1;
      if (count <= 0) { delete S.skills.owned[id]; delete S.skills.lv[id]; }
      else { S.skills.owned[id] = Math.min(9999, count | 0); S.skills.lv[id] = Math.max(1, Math.min(D.LV_MAX, (lv == null ? (S.skills.lv[id] || 1) : lv) | 0)); }
      initPbRuntime(true);
      return true;
    }
    function setSlots(arr) {
      const D = window.V2Skills10;
      if (!D || !Array.isArray(arr)) return false;
      const next = [];
      for (let i = 0; i < SLOT_MAX; i++) {
        const id = arr[i];
        next.push((typeof id === 'string' && D.byId(id) && (S.skills.owned[id] | 0) > 0) ? id : null);
      }
      S.skills.slots = next; syncPreset(); initPbRuntime(true);
      return true;
    }
    function setEquipMap(map) {
      if (Array.isArray(map)) return setSlots(map);
      if (!map || typeof map !== 'object') return false;
      if (Array.isArray(map.slots)) return setSlots(map.slots);
      const D = window.V2Skills10;
      if (!D) return false;
      const next = S.skills.slots.slice(0, SLOT_MAX); while (next.length < SLOT_MAX) next.push(null);
      for (const fam in map) {
        const id = map[fam];
        let at = -1;
        for (let i = 0; i < next.length; i++) { const sid = next[i]; if (sid && D.byId(sid) && D.byId(sid).family === fam) { at = i; break; } }
        if (id == null) { if (at >= 0) next[at] = null; continue; }
        const it = D.byId(id);
        if (!it || it.family !== fam || !((S.skills.owned[id] | 0) > 0)) continue;
        if (at >= 0) next[at] = id;
        else { const e = next.indexOf(null); if (e >= 0) next[e] = id; }
      }
      return setSlots(next);
    }
    function setActivePreset(i) {
      i = i | 0;
      if (!(i >= 0 && i <= 2)) return { ok: false, reason: 'range', activePreset: S.skills.activePreset };
      S.skills.activePreset = i;
      S.skills.slots = S.skills.presets[i].slice(0, SLOT_MAX);
      while (S.skills.slots.length < SLOT_MAX) S.skills.slots.push(null);
      // v3.3 P0 — 프리셋 교체로 버프 3종·보호막을 즉시 리셋·리필하지 않는다: 남은 주기·지속(acc·onT·active)과 보호막을 그대로 유지
      //   (기존 initPbRuntime(false) 는 버프 즉시 ON + 보호막 재지급 → 프리셋을 번갈아 누르면 업타임 100% + 무한 리필 구멍)
      initPbRuntime(true);
      return { ok: true, activePreset: i, slots: S.skills.slots.slice(0, SLOT_MAX) };
    }
    function resetPreset(i) {
      const D = window.V2Skills10;
      i = i | 0; if (!(i >= 0 && i <= 2) || !D) return { ok: false, reason: 'range' };
      S.skills.presets[i] = D.DEFAULT_PRESETS[i].slice(0, SLOT_MAX).map(function (fam) { return fam ? D.bestOwned(S.skills.owned, fam) : null; });
      while (S.skills.presets[i].length < SLOT_MAX) S.skills.presets[i].push(null);   // 🆕 v3.7.2 — 8칸
      if (S.skills.activePreset === i) { S.skills.slots = S.skills.presets[i].slice(0, SLOT_MAX); initPbRuntime(true); }   // v3.3: 리셋으로도 버프·보호막 리필 0 (시간 유지)
      return { ok: true, activePreset: S.skills.activePreset, presets: S.skills.presets.map(function (a) { return a.slice(); }) };
    }
    // 검증/프리뷰용 — 버프 즉시 발동 (fam: 'batk' | 'bspd' | 'both')
    function triggerPassive(fam) {
      const fams = fam === 'both' ? PB_FAM_ORDER.slice() : (PB_FAM_ORDER.indexOf(fam) >= 0 ? [fam] : []);
      if (!fams.length) return { ok: false, reason: 'family' };
      const done = [];
      fams.forEach(function (f) {
        const pb = S.pb[f];
        if (!pb || !pb.id || !(pb.dur > 0)) return;
        pb.acc = 0; pb.active = true; pb.onT = 0; pb.left = pb.dur;
        S.evQ.push({ type: 'buffOn', fam: f, id: pb.id, grade: pb.grade, pct: pb.pct, dur: pb.dur, cycle: pb.cycle, manual: true });
        done.push({ fam: f, id: pb.id, pct: pb.pct, dur: pb.dur, cycle: pb.cycle });
      });
      return { ok: done.length > 0, triggered: done };
    }

    // ── JUICE MAX — 전역 타격감 헬퍼 (순수 age 기반이라 1×/2× 모두 동일) ──
    //  zoomPunch: 카메라 줌을 순간적으로 1+peak 로 올린 뒤 지수 감쇠 (S.camZoom · renderer 가 씬 전체에 적용)
    function zoomPunch(peak, tau) {
      if (!(peak > 0)) return 0;
      const cur = S.camZoomPeak > 0 ? S.camZoomPeak * Math.exp(-S.camZoomAge / S.camZoomTau) : 0;
      if (peak >= cur - 1e-9) { S.camZoomPeak = peak; S.camZoomAge = 0; S.camZoomTau = tau || CFG.V3.JUICE.ZOOM_TAU; S.camZoom = 1 + peak; }
      return peak;
    }
    //  dirKick: 공격 방향(dx,dy)으로 amp px 튀었다가 코사인 감쇠로 돌아오는 방향성 리코일 (약한 랜덤 버즈 동반)
    function dirKick(amp, dx, dy, dur) {
      if (!(amp > 0)) return 0;
      const cur = S.kickAmp > 0 ? S.kickAmp * Math.pow(1 - S.kickAge / S.kickDur, 2) : 0;
      if (amp >= cur - 1e-9) {
        const L = Math.sqrt(dx * dx + dy * dy) || 1;
        S.kickAmp = amp; S.kickDx = dx / L; S.kickDy = dy / L; S.kickAge = 0; S.kickDur = dur || CFG.V3.JUICE.KICK_DUR;
        S.shake = Math.max(S.shake, amp * 0.32);
      }
      return amp;
    }

    function update(dt) {
      const ev = [];
      if (S.evQ.length) { for (const e of S.evQ) ev.push(e); S.evQ.length = 0; }
      if (S.hitstop > 0) {
        S.hitstop = Math.max(0, S.hitstop - dt);
        if (dt > 0) return ev;          // 명중 멈칫: 시간을 멈춘다
      }
      S.time += dt;
      updatePassives(dt, ev, applyS10Stats(curStats()));   // 전장의 기세(20s/8s) · 별빛 가속(25s/8s) · 불굴의 보호막(24s/8s)
      S.shake = Math.max(0, S.shake - dt * 28);
      // JUICE MAX — 마이크로 줌 펀치 지수 복귀 · 방향성 리코일 나이 진행 (히트스톱 중엔 위에서 멈춰 있어 얼어붙은 채 유지)
      if (S.camZoomPeak > 0) {
        S.camZoomAge += dt;
        const zz = S.camZoomPeak * Math.exp(-S.camZoomAge / S.camZoomTau);
        if (zz < 0.002) { S.camZoomPeak = 0; S.camZoom = 1; } else S.camZoom = 1 + zz;
      }
      if (S.kickAmp > 0) { S.kickAge += dt; if (S.kickAge >= S.kickDur) { S.kickAmp = 0; S.kickAge = S.kickDur; } }
      // 별빛 심판 수직 카메라 슬램 스프링 — 6px 아래로 찍혔다가 살짝 위로 튀어 오르며 제자리로 돌아온다
      if (S.slamY || S.slamV) {
        const kS = 780, cS = 24;
        const nS = Math.min(24, Math.max(1, Math.ceil(dt / 0.004)));
        const hsS = dt / nS;
        for (let i = 0; i < nS; i++) {
          S.slamV += (-kS * S.slamY - cS * S.slamV) * hsS;
          S.slamY += S.slamV * hsS;
        }
        if (!isFinite(S.slamY) || !isFinite(S.slamV)) { S.slamY = 0; S.slamV = 0; }
        else if (Math.abs(S.slamY) < 0.05 && Math.abs(S.slamV) < 2) { S.slamY = 0; S.slamV = 0; }
      }
      // 3타 피니시 카메라 펀치 감쇠 — 20ms 틱마다 1.5 → 0.65 → 0.2 → 0 (끝나면 반드시 0)
      if (S.punchOn) {
        S.punchT += dt;
        const ps = S.punchSeq || CFG.V3.PUNCH;
        const pi = Math.floor(S.punchT / CFG.V3.PUNCH_TICK + 1e-6);
        if (pi <= 0) S.punch = ps[0];
        else if (pi === 1) S.punch = ps[1] != null ? ps[1] : 0;
        else if (pi === 2) S.punch = ps[2] != null ? ps[2] : 0;
        else { S.punch = 0; S.punchOn = false; S.punchSeq = null; }
      }
      const st = applyS10Stats(curStats());           // 버프·패시브(전장의 기세 · 별빛 가속 2.5× 상한 · 성좌의 집념 · 황금 수확)
      const h = S.hero;
      // ⚔️🛡️ 2026-12-28 생존 난이도: 불사(HP 하한 1)는 '별빛 가루 성소(dust)'만 — 던전 3종·승급 시험도 HP 0 이면 실제 사망
      const noDeath = !!(S.dungeon && S.dungeon.on && CFG.SURVIVAL.immortalKinds.indexOf(S.dungeon.kind) >= 0);
      heroVitals(dt, st);                             // 🐉✨ 영웅 HP — 최대HP 동기화·피격 플래시/넉백 감쇠·자연 회복
      // 💀 영웅 HP 0 — ZIP(23) 6프레임 쓰러짐 1.75s 동안 전투 정지 → 끝나면 메인은 그전 스테이지, 던전·승급은 기본 복귀로 풀피 복귀 (부활 ×)
      // 🆕 v3.8 — phoenix_wing(불사조의 날개) 장착 중이면 60s 쿨로 한 번 부활 (최대 HP × revivePct%) → 진짜 사망 연출 전에 되살아난다
      if (S.dead) { updateHeroDeath(dt, ev); return ev; }
      if (!noDeath && S.heroHp <= 0) {
        if (st.revivePct > 0 && S.s27 && S.s27.reviveCd <= 0) {
          S.s27.reviveCd = 60; S.s27.revives = (S.s27.revives || 0) + 1;
          S.heroHp = Math.max(1, Math.round(S.heroMaxHp * st.revivePct / 100));
          S.heroInvulnT = Math.max(S.heroInvulnT || 0, 0.6);
          ev.push({ type: 'phoenixRevive', hp: Math.round(S.heroHp), pct: st.revivePct, x: S.hero.x, cd: 60 });
        } else { startHeroDeath(ev); return ev; }
      }
      updateStatuses(dt, st, ev);                     // 🔥 화상 도트 · 받는 피해 증가(vuln) · 약화(weaken) · 흡혈 쿨 진행

      // ── 🏰 던전 진행 중이면 메인 몬스터/스테이지 규칙 대신 던전 틱으로 (영웅 행동은 아래 updateAction 공용) ──
      if (S.dungeon && S.dungeon.on) { updateDungeon(dt, st, ev); return ev; }
      if (S.promo && S.promo.on) { updatePromotion(dt, st, ev); return ev; }

      // ── 몬스터: 배치 등장 → 가로 일렬로 다가오기 → 근접 교전 / 처치 → 호흡 ──
      // 1) 사라지는 연출(dying) 진행 — 사망 모션 보유 보스는 6프레임 재생 완료 시점에 보상·진행 정산
      advanceDying(dt, ev);
      // 2) 살아 있는 줄: 번쩍임·피격 흔들림·걸음/대기 시간 · 넉백 스프링
      for (const q of S.monsters) {
        q.flash = Math.max(0, q.flash - dt);
        q.hurtT = Math.max(0, q.hurtT - dt);
        springStep(q, dt);
        if (q.state === 'idle') q.idleT += dt;
        else if (q.state === 'walk') q.walkT += dt;
      }
      syncFront();

      // 3) '스테이지 클리어' 리본 연출(CLEAR_T 초) → 끝나면 다음 스테이지로 깔끔히 넘어간다
      if (S.phase === 'clear') {
        S.clearT += dt;
        if (S.clearT >= CFG.CLEAR_T) {
          if (S.bossGate && S.bossGate.from === S.stage) {
            // ⏱ 보스 시간 초과·사망 후 파밍 고정 — 같은 스테이지를 반복 (보스 재도전은 [보스 도전] 버튼으로)
            S.stageKills = 0; S.spawned = 0; S.clearT = 0;
            S.phase = 'battle'; S.pauseT = CFG.RESPAWN;
            syncFront();
            ev.push({ type: 'stageLoop', stage: S.stage, retryStage: S.bossGate.stage });
          } else {
            S.stage += 1; S.stageKills = 0; S.spawned = 0; S.clearT = 0;
            S.phase = 'battle'; S.pauseT = CFG.RESPAWN;
            syncFront();
            ev.push({ type: 'stageUp', stage: S.stage, name: stageInfo(S.stage).name });
          }
        }
      }

      // 4) 빈 풀밭: 배치 사이 호흡(pauseT)이 끝나면 다음 배치가 화면 오른쪽 밖에서 새 줄로 걸어 들어온다
      if (S.phase === 'battle' && S.monsters.length === 0) {
        if (S.pauseT > 0) S.pauseT -= dt;
        if (S.pauseT <= 0 && h.state === 'march' && h.holdU == null && S.spawned < stageNeed(S.stage) && !bossDeathHold()) {
          const nm = spawnBatch();
          if (nm && nm.length && nm[0].boss) {
            // 🐉✨ 테마 대표 보스 등장 — WARNING! 경고 띠(테마 글리프·이름) + 짧은 걸어오기(approach)
            ev.push({ type: 'bossIn', name: nm[0].name, id: nm[0].id, x: nm[0].x, boss: true, main: true,
              theme: nm[0].theme || themeKeyOf(S.stage), glyph: nm[0].glyph || themeGlyphOf(S.stage), stage: S.stage,
              approach: nm[0].ap ? nm[0].ap.dur : 0 });
          }
        }
      }

      // ⏱ 스테이지 보스 30.0초 제한 → 🐉✨ 보스 걸어오기(approach) + 테마 보스·일반몹 walk/attack 모션·공격 타격
      if (S.phase === 'battle') {
        if (stageBossTimerStep(dt, ev)) return ev;   // ⏱ 0.0초 → 'bossTimeout' 이벤트를 싣고 그전 스테이지 복귀 (이번 틱 종료)
        bossApproachStep(dt, ev);
        themeMotionStep(dt, ev, st);
      }

      // ── 영웅 행동(행군 · 교전 · 스킬 · AUTO)은 메인 스테이지와 던전이 그대로 공유한다 ──
      updateAction(dt, st, ev);
      return ev;
    }

    // ══════════════════ 🐉✨ 4테마 보스·일반몹 공격 → 영웅 피격 HP (PREVIEW 2026-12-26) ══════════════════
    //  · 적 타격 피해 = 최대HP × frac ÷ mult^armorExp — ⚔️🛡️ 2026-12-30 v2.8 생존 밸런스: 보스 25% · 일반몹 6.5% · armorExp 0.45 · 자연 회복 0.8%/초
    //      → mult = 최대HP ÷ Lv 기본 HP (방어구 HP% × 반지 증폭 × 승급 배수) — 방어구·반지 HP 스탯이 오를수록 한 방에 깎이는 비율이 줄어든다
    //  · 불사(HP 하한 1)는 '별빛 가루 성소(dust)'만 유지 · 메인·던전 3종·승급 시험은 HP 0 이면 실제 사망 (ZIP(23) 6프레임)
    //  · 피해는 게임 틱(dt=1/60) 누적 타이머와 고정 계수만 사용 → 1× === 2× 결정성 유지 (Math.random 미사용)
    function heroVitals(dt, st) {
      const mx = Math.max(1, Math.round(st.maxHp || 100));
      // ⚔️🛡️ 2026-12-28: HP 하한 1 은 별빛 가루 성소(dust)만 — 던전 3종·승급 시험도 HP 0 사망 허용
      const noDeath = !!(S.dungeon && S.dungeon.on && CFG.SURVIVAL.immortalKinds.indexOf(S.dungeon.kind) >= 0);
      const floor = noDeath ? 1 : 0;
      if (!S.heroMaxHp) { S.heroMaxHp = mx; S.heroHp = mx; }
      else if (mx !== S.heroMaxHp) {
        const gain = mx - S.heroMaxHp;
        S.heroMaxHp = mx;
        S.heroHp = Math.max(floor, Math.min(mx, S.heroHp + Math.max(0, gain)));   // 최대 HP 증가분(강화·장착·레벨업)은 현재 HP 에도 반영
      }
      if (S.heroHp > S.heroMaxHp) S.heroHp = S.heroMaxHp;
      S.heroHurtT = Math.max(0, (S.heroHurtT || 0) - dt);
      S.heroInvulnT = Math.max(0, (S.heroInvulnT || 0) - dt);
      // 🤕 ZIP(26) 강한 피격 모션·넉백 쿨 진행 (게임 틱 누적 — 1× === 2×)
      if (S.heroHurtCd > 0) S.heroHurtCd = Math.max(0, S.heroHurtCd - dt);
      if (S.heroHurtAnim && S.heroHurtAnim.on) {
        S.heroHurtAnim.t += dt;
        if (S.heroHurtAnim.t >= S.heroHurtAnim.dur) { S.heroHurtAnim.on = false; S.heroHurtAnim.t = S.heroHurtAnim.dur; }
      }
      // 🪄 스킬 시전 4F 타이머 (1× === 2× — 게임 틱 누적)
      if (S.heroCastAnim && S.heroCastAnim.on) {
        S.heroCastAnim.t += dt;
        if (S.heroCastAnim.t >= S.heroCastAnim.dur) { S.heroCastAnim.on = false; S.heroCastAnim.t = S.heroCastAnim.dur; }
      }
      if (S.heroHkx || S.heroHkv) {
        // 🤕 강한 피격 넉백(-22/-18px)은 무른 스프링(k140·c20 → 약 0.25초에 걸쳐 묵직하게 복귀) · 가벼운 피격은 기존 빠른 스프링(k320·c26)
        const k = S.heroHkSoft ? 140 : 320, c = S.heroHkSoft ? 20 : 26;
        const n = Math.min(16, Math.max(1, Math.ceil(dt / 0.004))), hh = dt / n;
        for (let i = 0; i < n; i++) { S.heroHkv += (-k * S.heroHkx - c * S.heroHkv) * hh; S.heroHkx += S.heroHkv * hh; }
        if (Math.abs(S.heroHkx) < 0.02 && Math.abs(S.heroHkv) < 0.5) { S.heroHkx = 0; S.heroHkv = 0; S.heroHkSoft = false; }
      }
      if (dt > 0 && S.heroHp > 0 && !S.dead && S.heroHp < S.heroMaxHp) S.heroHp = Math.min(S.heroMaxHp, S.heroHp + S.heroMaxHp * (survivalRegenPerSec() + (st.regen27 || 0)) * dt);   // 🆕 v3.8 phoenix_wing +재생
      if (noDeath && S.heroHp < 1) S.heroHp = 1;
    }
    // 🍼🌱 1~15층 초반 완화 — 메인 스테이지에서만 (던전·승급 시험은 1.0 · 16층 이상은 1.0)
    //   · 적 대미지 계수: 1층 dmgMin(0.45) → rampToStage(16)층 1.0 선형 · 자연 회복: toStage(15)층 이하 최소 1.6%/초
    //   · 🛡️ v2.8: 보스(isBoss)는 bossMulMin(0.55) → 16층 1.0 선형 배율을 한 번 더 곱한다 (10층 0.82 → 보스 1방 15.5%)
    function survivalEarlyDmgMul(isBoss) {
      const SV = CFG.SURVIVAL, E = SV && SV.early;
      if (!E) return 1;
      if ((S.dungeon && S.dungeon.on) || (S.promo && S.promo.on)) return 1;
      const s = S.stage | 0 || 1;
      if (s >= E.rampToStage) return 1;
      const k = s <= 1 ? 0 : (s - 1) / (E.rampToStage - 1);
      let m = E.dmgMin + (1 - E.dmgMin) * k;
      if (isBoss && E.bossMulMin != null) m *= E.bossMulMin + (1 - E.bossMulMin) * k;
      return m;
    }
    function survivalRegenPerSec() {
      const SV = CFG.SURVIVAL, E = SV && SV.early;
      let r = SV.regenPerSec;
      if (!E) return r;
      if ((S.dungeon && S.dungeon.on) || (S.promo && S.promo.on)) return r;
      const s = S.stage | 0 || 1;
      if (s <= E.toStage) r = Math.max(r, E.regenPerSec);
      return r;
    }
    function enemyStrikeDamage(m, st) {
      // 최대 HP 안분: frac × maxHp ÷ mult^armorExp (mult = HP·증폭 배수 st.hpMult — 방어구 HP% × 반지 증폭, 승급 배수 제외)
      //  · ⚔️🛡️ 2026-12-30 v2.8 생존 밸런스: 보스 25% · 일반몹 6.5% · armorExp 0.45 (구 0.32) · 1~15층 초반 완화에 보스 추가 배율
      //  · 무장비(HP 10%·반지 5%) mult 1.16 → 보스 23.4% · 실저장(a4_3+0·r4_3+43) 10.24 → 8.8% · 풀세팅 149 → 2.6%
      //  · 🍼 메인 1~15층은 초반 완화 계수 survivalEarlyDmgMul(m.boss) (1층 ×0.45 → 16층 ×1.0 · 보스는 추가로 0.55→1.0) — 99층·승급·던전은 ×1.0 그대로
      const SV = CFG.SURVIVAL;
      const base = Math.max(1, st.baseHp || 100);
      const mx = Math.max(1, st.maxHp || base);
      const mult = Math.max(1, (st.hpMult != null ? st.hpMult : (mx / base)));
      const frac = m.boss ? SV.bossFrac : SV.mobFrac;
      return Math.max(1, Math.round(mx * frac / Math.pow(mult, SV.armorExp) * survivalEarlyDmgMul(!!m.boss)));
    }
    // 보스·일반몹 공격의 임팩트 프레임 — 영웅 피격(플래시·미세 넉백·HP 감소) + VFX/셰이크 이벤트
    function enemyStrike(ev, m, frameIdx, st) {
      if (m) m.lungeT = 0.26;   // 🛠️ v3.1 — 몬스터 공격 런지(앞으로 쿵 밀려들었다 복귀)
      if (m && m.ap && m.ap.on) return;                // 🎬🔥 보스 등장 연출(ap.on) 중 — 보스 공격 없음(영웅 무적 대기)
      const def = m.def || {};
      const theme = m.theme || def.theme || themeKeyOf(S.stage);
      const D = S.dungeon;
      const dustOn = !!(D && D.on && D.kind === 'dust');
      let dmg = enemyStrikeDamage(m, st);
      let heroHit = false, absorbed = 0, drPct = 0, strongNow = false;
      // ⑭ 불굴의 보호막 — 켜져 있으면 받는 피해 감소(dr%) → 남은 피해를 보호막이 먼저 흡수
      const pbs = S.pb && S.pb.shield;
      if (!dustOn && pbs && pbs.id && pbs.active && (pbs.dr || 0) > 0) {
        drPct = Math.max(0, Math.min(0.5, pbs.dr / 100));   // 보호막 피해감소 상한 50%
        dmg = Math.max(1, Math.round(dmg * (1 - drPct)));
      }
      // 🆕 v3.8 — 신규 27종 받는 피해 감소(moon_veil 달빛 장막 · winter_heart 겨울의 심장): 보호막 dr 과 곱연산으로 합산(상한 75%)
      const dr27v = (st && st.dr27) ? st.dr27 / 100 : 0;
      if (!dustOn && dr27v > 0 && dmg > 0) {
        dmg = Math.max(1, Math.round(dmg * (1 - dr27v)));
        drPct = Math.min(0.75, 1 - (1 - drPct) * (1 - dr27v));
      }
      if (!dustOn && S.heroInvulnT <= 0 && S.shieldHp > 0) {
        absorbed = Math.min(S.shieldHp, dmg);
        S.shieldHp = Math.max(0, S.shieldHp - absorbed);
        S.shieldAbsorbed = Math.round(((S.shieldAbsorbed || 0) + absorbed) * 10) / 10;
        dmg -= absorbed;
        if (S.shieldHp <= 0.5) { S.shieldHp = 0; S.shieldBroken = true; }
      }
      if (!dustOn && S.heroInvulnT <= 0) {
        if (dmg > 0) S.heroHp = Math.max(0, S.heroHp - dmg);   // 💀 HP 0 허용 — 다음 틱에 사망 연출(ZIP(23) 6프레임) 시작
        // 🤕💨 2단계 피격 반응 (ZIP(26) hurt 4F + 뒤로 넉백) — 강한 피격만 모션·큰 넉백, 가벼운 피격은 번쩍만
        const HH = CFG.HERO_HURT;
        const hpMx = Math.max(1, S.heroMaxHp || st.maxHp || 100);
        const fullyBlocked = absorbed > 0 && dmg <= 0;                          // 보호막이 완전히 막음 → 강한 피격 제외
        const dmgFrac = dmg / hpMx;
        const strong = !fullyBlocked && (!!m.boss || dmgFrac >= HH.strongPct);   // 보스·중간보스 강타 OR 한 방 ≥ 최대HP 12%
        strongNow = strong;
        const playHurt = strong && (S.heroHurtCd || 0) <= 0 && S.heroHp > 0;    // HP 0 이면 사망(ZIP 23) 우선
        S.heroHurtT = fullyBlocked ? 0.12 : 0.24; S.heroHitT = S.time; S.heroInvulnT = 0.20;
        if (playHurt) {
          S.heroHurtAnim = { on: true, t: 0, dur: HH.dur, kind: m.boss ? 'boss' : 'heavy', dmg: dmg, frac: Math.round(dmgFrac * 1000) / 10 };
          S.heroHurtCd = HH.cd;
          S.heroHkx = -(m.boss ? HH.knockBoss : HH.knockHeavy); S.heroHkv = 0;   // 뒤로 넉백 슬라이드 −18 ~ −22px → 무른 스프링 복귀
          S.heroHkSoft = true;
        } else {
          S.heroHkx = -(m.boss ? HH.knockLightBoss : HH.knockLight); S.heroHkv = 0;   // 가벼운 피격 — 넉백 사실상 없음(0~3px) · 기존 빠른 스프링
          S.heroHkSoft = false;
        }
        S.heroHitCount = (S.heroHitCount || 0) + 1;
        S.heroLastDmg = dmg; S.heroLastAbsorbed = absorbed; S.heroLastBoss = !!m.boss;
        heroHit = true;
      } else if (dustOn) { dmg = 0; }
      S.shake = Math.max(S.shake, m.boss ? 4.8 : 1.5);
      ev.push({ type: 'enemyStrike', id: m.id, boss: !!m.boss, theme: theme, x: m.x, hx: S.hero.x, frame: frameIdx, scale: m.scale,
        dmg: dmg, absorbed: absorbed, drPct: Math.round(drPct * 100), shieldHp: Math.round(S.shieldHp || 0),
        heroHit: heroHit, hp: Math.round(S.heroHp), maxHp: S.heroMaxHp,
        strong: strongNow, hurtAnim: !!(S.heroHurtAnim && S.heroHurtAnim.on), hkx: +(+(S.heroHkx || 0)).toFixed(2) });
      // 2차 폭발 프레임(hit2)은 피해 없이 후속 VFX만 (브레스 잔불 · 뿌리 폭발 · 용암 폭발 연장)
    }

    // 🐉✨ 테마 보스(8F)·일반몹(4F) 모션 상태기계 — 게임 틱(dt) 누적만 사용 (1× === 2×)
    //   · state 'walk' → 걷기 루프 / 'idle'(근접 교전) → 걷기(대기) 루프를 돌다 atkGap 마다 attack 모션
    //   · 일반몹은 줄 앞 3마리만 공격 모션 (뒤 줄까지 동시에 공격하면 정신없다) · i 번째는 +0.18s 씩 시차
    //   · attack 의 impact.charge → enemyCharge / impact.hit → enemyStrike(영웅 피격) + impact.hit2 → 후속 VFX
    function themeMotionStep(dt, ev, st) {
      for (let i = 0; i < S.monsters.length; i++) {
        const m = S.monsters[i], def = m.def;
        if (!m.moMode || !hasMotion(def)) continue;
        if (m.moMode === 'enter' || m.moMode === 'switch') continue;   // 96F 골렘 전용 모드
        const durs = def.durs, A = def.anim.attack.length, Wn = def.anim.walk.length;
        if (m.state === 'walk') {
          if (m.ap && m.ap.on) continue;                                // 보스 approach 중 — bossApproachStep 이 이동·프레임 담당
          m.moMode = 'walk'; m.moT += dt;
          m.moIdx = Math.floor(m.moT / durs.walk) % Wn;
          m.moWait = 0;
          continue;
        }
        if (m.state !== 'idle') continue;
        const atkT = m.boss ? (CFG.BOSS_ATK_TEMPO || 1) : 1;   // ⚡ v3.2.6 — 보스 공격 모션 시간 ×0.85 (일반몹·성소 골렘은 그대로)
        if (m.moMode === 'attack') {
          m.moAtkT += dt;
          const AD = durs.attack;
          let idx = 0, acc = 0;
          while (idx < AD.length && m.moAtkT >= acc + AD[idx] * atkT) { acc += AD[idx] * atkT; idx++; }
          if (idx >= AD.length) { m.moMode = hasIdle(def) ? 'idle' : 'walk'; m.moT = 0; m.moIdx = 0; m.moAtkT = 0; m.moWait = 0; m.moAtkIdx = -1; continue; }
          if (idx !== m.moIdx) {
            m.moIdx = idx;
            const IP = def.impact || {};
            const theme = m.theme || def.theme || themeKeyOf(S.stage);
            if (idx === IP.charge) ev.push({ type: 'enemyCharge', id: m.id, boss: !!m.boss, theme: theme, x: m.x, frame: idx, scale: m.scale });
            if (idx === IP.hit) enemyStrike(ev, m, idx, st);
            else if (IP.hit2 != null && idx === IP.hit2) ev.push({ type: 'enemyBurst', id: m.id, boss: !!m.boss, theme: theme, x: m.x, hx: S.hero.x, frame: idx, scale: m.scale });
          }
          continue;
        }
        // 🚶✨ ZIP(31) — 전투 교전 대기(state idle): anim.idle 4F 숨쉬기 루프(7종) · 없는 4종은 정지 1프레임(moIdx 0 · 렌더러가 미세 숨쉬기 sy 1.00~1.02)
        //   실제 이동(state walk · approach) 중에만 walk 8F — 제자리 걷기(moonwalk) 제거
        m.moT += dt;
        const IDLEF = def.anim.idle;
        if (IDLEF && IDLEF.length) {
          if (m.moMode !== 'idle') { m.moMode = 'idle'; m.moIdx = 0; }
          m.moIdx = Math.floor(m.moT / idleDurOf(def)) % IDLEF.length;
        } else if (m.moMode === 'idle') {
          m.moMode = 'walk'; m.moT = 0; m.moIdx = 0;
        } else {
          m.moIdx = 0;
        }
        if (!m.boss && i >= 3) continue;
        m.moWait += dt;
        const gapNeed = m.boss ? (def.atkGap || 1.6) * (CFG.BOSS_ATK_TEMPO || 1) : ((def.atkGap || 0.9) + i * 0.18);   // ⚡ v3.2.6 — 보스 공격 간격도 ×0.85 → 전체 공격 주기 약 15% 단축
        if (m.moWait >= gapNeed) {
          m.moMode = 'attack'; m.moAtkT = 0; m.moIdx = -1; m.moWait = 0; m.moAtkIdx = 0;
          ev.push({ type: 'enemyWindup', id: m.id, boss: !!m.boss, theme: m.theme || def.theme || themeKeyOf(S.stage), x: m.x });
        }
      }
    }

    // 🎬🔥 ZIP(30) 보스 등장 연출 틱 — entrance_1..8 (def.entrance.durs, 약 3.0초) 재생·프레임 전환 SFX/셰이크 · 종료 시 bossArrive(정식 교전)
    //   · m.ap.intro 를 쓴다: ap.on 이 true 인 동안 stageBossTimerStep(30초)·AUTO 스킬·평타·보스 공격 모두 잠금
    //   · idx 4 기 모음(충전) · idx 5 폭발/브레스/내려찍기(셰이크 5.6px + 히트플래시) · idx 7 위협 포즈(포효) · 탭 스킵은 t = dur 로 점프
    //   · 1× === 2×: dt 고정 틱 누적만 사용 (Math.random 없음)
    function bossIntroStep(dt, ev, m, ap) {
      const def = m.def, E = CFG.BOSS_INTRO, ID = introDursOf(def);
      const DUR = ID.arr;
      ap.t += dt;
      let idx = 0, acc = 0;
      for (let i = 0; i < DUR.length; i++) { if (ap.t >= acc + DUR[i] - 1e-9) { acc += DUR[i]; idx = i + 1; } else break; }
      if (idx > DUR.length - 1) idx = DUR.length - 1;
      const ending = ap.t >= ap.dur - 1e-9;
      m.moMode = 'enter'; m.moIdx = idx;
      if (idx !== ap.idx) {
        ap.idx = idx;
        if (!ending) {
          const theme = m.theme || def.theme || themeKeyOf(S.stage);
          if (idx === E.charge) {
            S.shake = Math.max(S.shake, E.shakeCharge);
            ev.push({ type: 'bossIntroCharge', id: m.id, name: m.name, boss: true, theme: theme, frame: idx, x: +m.x.toFixed(2), scale: m.scale });
          } else if (idx === E.burst) {
            S.shake = Math.max(S.shake, E.shakeBurst);
            S.hitFlash = Math.max(S.hitFlash || 0, E.flashBurst);
            ev.push({ type: 'bossIntroBurst', id: m.id, name: m.name, boss: true, theme: theme, frame: idx, x: +m.x.toFixed(2), scale: m.scale });
          } else if (idx === E.roar) {
            S.shake = Math.max(S.shake, E.shakeRoar);
            S.hitFlash = Math.max(S.hitFlash || 0, E.flashRoar);
            ev.push({ type: 'bossIntroRoar', id: m.id, name: m.name, boss: true, theme: theme, frame: idx, x: +m.x.toFixed(2), scale: m.scale });
          }
        }
      }
      if (ending) {
        // 연출 종료 → 도착(bossArrive) → WARNING 해제·퀵슬롯/BOSS HP 바 복귀·정식 교전 시작
        ap.on = false; m.x = ap.x1; m.state = 'idle'; m.idleT = 0; m.moMode = 'walk'; m.moT = 0; m.moIdx = 0; m.moWait = 0; m.moAtkT = 0; m.moAtkIdx = -1;
        m.roarT = 0.55;   // 🛠️ v3.1 — 등장 연출 끝 포효
        S.shake = Math.max(S.shake, 5.0);
        ev.push({ type: 'bossArrive', id: m.id, name: m.name, boss: true, theme: m.theme || def.theme, x: +m.x.toFixed(2), intro: true });
      }
    }
    // 🐉✨ 메인 스테이지 보스 — 화면 안 먼 자리(x0)에서 전투 자리(x1)까지 1.35s 짧은 걸어오기 + 8F 걷기 모션 + 착지 쿵
    //   (ZIP30 entrance 보유 보스는 ap.intro — bossIntroStep 이 등장 연출 담당)
    function bossApproachStep(dt, ev) {
      for (let i = 0; i < S.monsters.length; i++) {
        const m = S.monsters[i], ap = m.ap;
        if (!ap || !ap.on) continue;
        if (ap.intro) { bossIntroStep(dt, ev, m, ap); continue; }
        const def = m.def, durs = def.durs;
        ap.t += dt;
        const k = clamp(ap.t / ap.dur, 0, 1);
        const e = k * k * (3 - 2 * k);                       // smoothstep — 묵직하게 출발해 부드럽게 도착
        m.x = ap.x0 + (ap.x1 - ap.x0) * e;
        m.moMode = 'walk'; m.moT += dt;
        const wi = Math.floor(m.moT / durs.walk) % def.anim.walk.length;
        if (wi !== m.moIdx) {
          m.moIdx = wi;
          // 걸음 프레임(홀수 인덱스 착지)에서 가벼운 셰이크 + 먼지 + 낮은 쿵
          if (wi === 1 || wi === 5) {
            const amp = wi === 1 ? 2.2 : 1.6;
            S.shake = Math.max(S.shake, amp);
            ev.push({ type: 'enemyStep', id: m.id, boss: true, theme: m.theme || def.theme, x: +m.x.toFixed(2), frame: wi, amp: amp, scale: m.scale });
          }
        }
        if (ap.t >= ap.dur - 1e-6) {
          ap.on = false; m.x = ap.x1; m.state = 'idle'; m.idleT = 0; m.moMode = 'walk'; m.moT = 0; m.moIdx = 0; m.moWait = 0;
          m.roarT = 0.55;   // 🛠️ v3.1 — 도착 포효(몸 부풀림 + 굵은 충격파 + 강한 셰이크)
          S.shake = Math.max(S.shake, 5.0);
          ev.push({ type: 'bossArrive', id: m.id, name: m.name, boss: true, theme: m.theme || def.theme, x: +m.x.toFixed(2), roar: true });
        }
      }
    }

    // 공용 영웅 행동 틱 — 몬스터 줄/스킬 쿨/AUTO/스킬·평타/행군. (메인 update 와 updateDungeon 이 같이 쓴다)
    function updateAction(dt, st, ev) {
      const h = S.hero;
      const m2 = S.monsters[0] || null;
      const alive = !!(m2 && (m2.state === 'walk' || m2.state === 'idle'));
      // 🦖🚶 성소 등장 컷신·걸어오기 동안 — 영웅 평타/AUTO 스킬 잠금 (제자리 걷기 대기만 한다)
      const DqL = (S.dungeon && S.dungeon.on && S.dungeon.kind === 'dust') ? S.dungeon : null;
      const dustLock = !!(DqL && ((DqL.cine && DqL.cine.on) || (DqL.approach && DqL.approach.on)));
      const bossApLock = !!(m2 && m2.ap && m2.ap.on);          // 🐉✨ 메인/승급 보스 걸어오기(approach) 동안 AUTO 스킬 잠금
      const autoLock = dustLock || bossApLock;

      // 영웅은 왼쪽 자리(anchor)에 고정 — 뒤로 물러나지 않는다 (Step 1d)
      //  스킬 대시(유성 일섬) 중에는 dashX 오프셋만큼 앞으로 나갔다가 스프링으로 제자리 복귀.
      if (h.holdU == null) h.x = S.field.left + CFG.HOME_X + (h.dashX || 0);

      const cyc = CFG.CYCLE / st.spd;
      const hitU = CFG.HOLD + (CFG.STRIKE - CFG.HOLD) * CFG.HIT_K;

      // ── 스킬 쿨타임 진행 ──
      for (const k in S.cd) if (S.cd[k] > 0) S.cd[k] = Math.max(0, S.cd[k] - dt);
      // ── 🆕 v3.8 HIT 타입 발동 — 평타 누적이 hitNeed 에 닿은 스킬을 빈 틈에 자동 시전 (AUTO/CD 보다 먼저) ──
      if (!S.skill && S.phase === 'battle' && h.holdU == null && !autoLock && S.s27 && S.s27.ready.length) {
        const sid = S.s27.ready[0];
        const it = S10 && S10.byId(sid);
        if (!it || !it.hitNeed || S.skills.slots.indexOf(sid) < 0 || (S.s27.charge[sid] | 0) < it.hitNeed) {
          S.s27.ready.shift();                            // 장착 해제·초기화된 항목 정리
        } else {
          const r = castSkill(sid, ev, { byHit: true });
          if (r.ok) {
            S.s27.charge[sid] = 0; S.s27.ready.shift(); S.s27.hitCast = (S.s27.hitCast || 0) + 1;
            ev.push({ type: 'hitCast', id: sid, need: it.hitNeed, n: S.s27.hitCast, total: S.s27.hitTotal });
          }
        }
      }
      // ── AUTO: 맨 앞 살아 있는 몬스터가 그 스킬의 '실제 유효 사거리' 안에 들어왔을 때만 — 장착 6슬롯 순서대로 자동 시전 ──
      //  · 허공 시전 금지: 살아 있는 몬스터가 1마리도 없으면 발동 X, 사거리 밖이면 그 스킬은 대기(다음 슬롯 확인).
      if (!S.skill && S.auto && S.phase === 'battle' && h.holdU == null && !autoLock) {
        const m0 = S.monsters[0] || null;
        if (m0) {
          for (let i = 0; i < S.skills.slots.length; i++) {
            const sid = S.skills.slots[i];
            if (!sid) continue;
            const cit = S10 && S10.byId(sid);
            if (!cit || (cit.role !== 'active' && cit.role !== 'special')) continue;
            if (cit.trigger === 'HIT') continue;   // 🆕 v3.8 HIT 타입은 평타 누적 발동 전용 — AUTO 쿨타임 시전 제외
            if (S.cd[sid] > 0) continue;
            if (!autoCanCast(sid, cit, m0)) continue;     // 이 스킬 사거리 밖 → 쿨타임 그대로 대기
            const r = castSkill(sid, ev);
            if (r.ok) ev.push({ type: 'autoCast', id: sid });
            break;
          }
        }
      }

      if (S.skill) {
        // ── 스킬 시전 중: 평타/행군을 멈추고 스킬 타임라인을 진행 ──
        updateSkill(dt, st, ev);
      } else if (h.holdU != null) {                // 검증용: 특정 자세에 고정 (구 프리뷰 훅 호환)
        h.state = 'attack'; h.combo = 0; h.u = h.holdU;
        poseFromU(h.u, cyc);
        heavyNeutral(h);
      } else if (h.state === 'attack') {
        // ── v6 3연타 평타: 1타 ＼ 내려베기 → 2타 ／ 올려베기 → 3타 — 발도 가로 일섬+앞찌르기 (비트 루프) ──
        updateAttack(dt, st, ev);
      } else {
        // ── ② 행군: 질주(run_*)↔걷기(walk_*) + 배경 스크롤 (화면은 오른쪽→왼쪽) ──
        // 🐉☠️ 보스 사망 모션(2.38s) 재생 중 — 영웅은 제자리에 서서 지켜본다 (배경 스크롤·전진 멈춤)
        if (bossDeathHold()) S.braking = true;
        // 줄의 다음 앞몹은 방금 쓰러진 몹이 완전히 사라진 뒤에 출발한다 (사라지는 연출과 새 앞몹이 겹치지 않게)
        if (m2 && m2.state === 'idle' && (m2.x - h.x) > m2.engageGap + 0.5) {
          S.braking = true;                 // 제자리 걷기 — 스크롤은 멈춰 있다
          if (!dustLock && (S.dying.length === 0 || (m2.x - h.x) > m2.engageGap + 44)) {
            for (const q of S.monsters) { if (q.state === 'idle') { q.state = 'walk'; q.walkT = 0; } }
          }
        }
        // 감속 트리거: 맨 앞 몬스터가 '감속하며 좁혀지는 거리' 안에 들면 브레이크를 건다.
        //  감속 중 좁혀지는 거리 = 스크롤 감속분(v·T/2) + 몬스터 걸음(MON_WALK·T) → GAP 에서 정확히 v=0
        //  스킬 1탄: 광역 스킬로 앞줄이 통째로 비면(간격이 크게 벌어지면) 남은 줄이 빠르게 달려와 빈자리를 메운다.
        //   평타처럼 간격이 좈으면(≤ engageGap+16) 기존 속도 그대로 — 기존 박자·걸음은 변하지 않는다.
        const gapRun = (m2 && m2.state === 'walk' && S.scrollV < 40) ? clamp((m2.x - h.x - m2.engageGap) / 12, 1, 5) : 1;
        const bossAp = !!(m2 && m2.ap && m2.ap.on);          // 🐉✨ 보스 걸어오기(approach) 중 — 스크립트 이동이라 스크롤은 바로 감속
        if (bossAp) S.braking = true;
        else if (m2 && m2.state === 'walk' && !S.braking) {
          const gap = m2.x - h.x;
          const brakeDist = (S.scrollV * 0.5 + CFG.MON_WALK * m2.speed * gapRun) * CFG.SCROLL_DECEL;
          if (gap <= m2.engageGap + brakeDist) S.braking = true;
        }
        if (S.braking) {
          S.scrollV = Math.max(0, S.scrollV - (CFG.CRUISE / CFG.SCROLL_DECEL) * dt);
        } else {
          S.scrollV = Math.min(CFG.CRUISE, S.scrollV + (CFG.CRUISE / CFG.SCROLL_ACCEL) * dt);
        }
        S.scrollX += S.scrollV * dt;

        // 줄 전체가 같은 속도로 왼쪽으로 걸어온다 — 몬스터 사이 간격은 그대로 유지 (approach 중인 보스는 제외 — bossApproachStep 이 이동)
        for (const q of S.monsters) {
          if (q.state !== 'walk') continue;
          if (q.ap && q.ap.on) continue;
          q.x -= (S.scrollV + CFG.MON_WALK * q.speed * gapRun) * dt;     // 상대 속도 = 스크롤 + 몬스터 걸음
        }
        if (m2 && m2.state === 'walk' && !bossAp && m2.x - h.x <= m2.engageGap) {
          // 맨 앞이 영웅에게 닿았다 → 줄 전체 정지(대기) → 오른손 세로 내려베기 시작
          m2.x = h.x + m2.engageGap;
          for (const q of S.monsters) { if (q.state === 'walk') { q.state = 'idle'; } }
          S.scrollV = 0; S.braking = false;
          h.combo = 0; beginAttack(st);
        } else if (m2 && m2.state === 'idle' && (m2.x - h.x) <= m2.engageGap + 0.5 && !bossAp) {
          // 안전장치: 이미 영웅 앞에 정확히 줄 서 있는 앞몹이 있으면 즉시 교전 (등장 연출 ap.on 중에는 교전 시작 안 함)
          m2.x = h.x + m2.engageGap; S.scrollV = 0; S.braking = false;
          h.combo = 0; beginAttack(st);
        }

        if (h.state === 'march') {
          // 걸음새 — ⚡ v3.2.6: 질주(run) 모션 제거 · 이동 중에는 항상 걷기(walk 8F) 하나로 통일 (스크롤 속도 무관 · run_* 프레임은 미사용 · 에셋은 보존)
          //  남녀 모두 8프레임 walk_1~8 · 한 주기 0.64s(WALK_BEAT_M) · 검을 대각 앞위(↗ +36°)로 드는 걷기 휴대 각(walkCarryAngle)
          const gk = S.gender === 'female' ? 'female' : 'male';
          const gait = gk + ':walk';
          if (h.gait !== gait) {
            const prevGait = h.gait;
            h.gait = gait; h.walkT = 0;
            // 걷기로 들어오는 순간에만: 지금 각도에서 새 자세로 최단각으로 잇는다 (ease-out)
            h.angFrom = prevGait ? h.angle : null; h.angT = 0;
            h.angDur = CFG.V3.BLEND_TO_WALK || 0;
            h.angOut = true;
          }
          h.walkT += dt;
          const seq = CFG.WALK_SEQ_M;
          const beat = CFG.WALK_BEAT_M;
          const f = seq[Math.floor(h.walkT * beat) % seq.length];
          h.frame = f;
          // 걷기(walk)는 2026-12-24 스케치 5842 — 검을 대각 앞위(↗ +36°)로 든다: 고정 휴대 각 + ±0.9° 잔물결.
          const target = walkCarryAngle(gk, h.walkT, beat, seq.length);
          if (h.angFrom != null && h.angDur > 0 && h.angT < h.angDur) {
            h.angT += dt;
            const k = clamp(h.angT / h.angDur, 0, 1);
            const e = h.angOut ? (1 - (1 - k) * (1 - k)) : (k * k * (3 - 2 * k));
            h.angle = k >= 1 ? target : lerpAngle(h.angFrom, target, e);
            if (k >= 1) h.angFrom = null;
          } else {
            h.angle = target;
          }
          // ⚡ v3.4 — 질주감: walk 이동 중 발바닥 피벗 앞기울기 3°~5° 리듬 (한 걸음 = 4프레임마다 0→1→0 으로 앞으로 쏠림)
          //   · 상하 바운스(h.runBob)와 발밑 먼지/바람선은 renderer drawHero 가 같은 walkT 리듬으로 그린다
          {
            const stepPh = ((h.walkT * beat) % 4) / 4;            // 한 걸음 진행 0..1
            const surge = Math.sin(Math.PI * stepPh);
            h.lungeX = 0; h.lean = 3.0 + 2.0 * surge; h.sx = 1; h.sy = 1;
            h.runBob = 2.2 * surge;
          }
          h.trail = null;
        }
      }
    }

    function upState(key) {
      const u = UP_BY_KEY[key];
      const lvNow = S.lv[key] | 0;
      const locked = !!(u && u.needCritMax && !critAtMax(S.lv.crit));
      const maxed = !!(u && u.maxLv != null && lvNow >= u.maxLv);
      return { u: u, lv: lvNow, locked: locked, maxed: maxed, maxLv: u && u.maxLv != null ? u.maxLv : null };
    }
    function buy(key) {
      const st0 = upState(key);
      if (!st0.u) return { ok: false, key: key, cost: 0 };
      if (st0.locked) return { ok: false, key: key, reason: 'locked', cost: 0, lv: st0.lv, count: 0 };
      if (st0.maxed) return { ok: false, key: key, reason: 'max', cost: 0, lv: st0.lv, count: 0 };
      const cost = upgradeCost(key, st0.lv);
      if (S.gold < cost) return { ok: false, key: key, reason: 'gold', cost: cost, lv: st0.lv, count: 0 };
      S.gold -= cost;
      S.lv[key] = st0.lv + 1;
      return { ok: true, key: key, lv: st0.lv + 1, cost: cost, count: 1 };
    }

    // ── 일괄 강화 (슬레이어 키우기식 ×1 / ×10 / MAX) ──
    function costMany(key, lv, n) {
      let c = 0;
      for (let i = 0; i < n; i++) c += upgradeCost(key, lv + i);
      return c;
    }
    function maxAffordable(key, lv, gold) {
      const have = gold == null ? S.gold : gold;
      const u = UP_BY_KEY[key];
      const cap = (u && u.maxLv != null) ? Math.max(0, u.maxLv - (lv | 0)) : 999;
      let n = 0, c = 0;
      while (n < cap) {
        const step = upgradeCost(key, (lv | 0) + n);
        if (c + step > have) break;
        c += step; n++;
      }
      return { n: n, cost: c, cap: cap };
    }
    // n = 1 | 10 | 'max' — ×10 은 10레벨 값이 전부 있어야, MAX 는 지금 골드로 오르는 만큼 전부 (상한 레벨에서 멈춤)
    function buyMany(key, n) {
      const st0 = upState(key);
      if (!st0.u) return { ok: false, key: key, cost: 0, lv: 0, count: 0 };
      if (st0.locked) return { ok: false, key: key, reason: 'locked', cost: 0, lv: st0.lv, count: 0 };
      if (st0.maxed) return { ok: false, key: key, reason: 'max', cost: 0, lv: st0.lv, count: 0 };
      const lvNow = st0.lv;
      const remain = st0.maxLv != null ? (st0.maxLv - lvNow) : 999;
      let cnt = (n === 'max') ? maxAffordable(key, lvNow).n : Math.min(Math.max(1, n | 0), remain);
      const cost = costMany(key, lvNow, cnt);
      if (cnt <= 0 || S.gold < cost) return { ok: false, key: key, reason: 'gold', cost: cost, lv: lvNow, count: 0 };
      S.gold -= cost;
      S.lv[key] = lvNow + cnt;
      return { ok: true, key: key, lv: lvNow + cnt, count: cnt, cost: cost };
    }

    function setGender(g) {
      const ng = g === 'female' ? 'female' : 'male';
      if (S.gender === ng) return;
      S.gender = ng;
      const h = S.hero;
      if (h.state === 'attack') {
        // 콤보 도중 전환: 여캐에 없는 프레임(attack3_2)을 그리지 않도록 행군으로 깔끔히 복귀
        h.combo = 0; exitToMarch();
      }
    }

    function serialize() {
      return {
        gold: S.gold, gems: Math.max(0, Math.floor(S.gems)), dust: S.dust, kills: S.kills, stage: S.stage,
        stageKills: Math.min(S.stageKills, stageNeed(S.stage) - 1),
        lvAtk: S.lv.atk, lvHp: S.lv.hp, lvSpd: S.lv.spd, lvCritDmg: S.lv.critDmg, lvCrit: S.lv.crit, lvNebulaDmg: S.lv.nebulaDmg, lvNebula: S.lv.nebula, gender: S.gender,
        lv: S.level, exp: S.exp, sp: S.sp, stStr: S.st.str, stCrit: S.st.crit, stGold: S.st.gold, mastery: S.mastery | 0,
        weapon: S.weapon, weapons: S.weapons,
        equip3: { enh: S.enh, armorOwned: S.armorOwned, armor: S.armor, ringOwned: S.ringOwned, ring: S.ring, lock: S.lock },
        s10Owned: S.skills.owned, s10Lv: S.skills.lv, s10Presets: S.skills.presets, s10ActivePreset: S.skills.activePreset,
        // 🛠️ v3.2.7 (#9) — 보스 실패 후 같은 스테이지 파밍 고정(bossGate) 저장 — 재접속 뒤에도 자동 보스 진입 없이 같은 층 반복
        bossGate: S.bossGate ? { stage: S.bossGate.stage | 0, from: S.bossGate.from | 0 } : null,
      };
    }

    // 영웅 상태를 행군 첫 프레임으로 되돌린다 (resetBattle · 던전 입장 공용)
    function resetHeroState() {
      const h = S.hero;
      const gk = S.gender === 'female' ? 'female' : 'male';
      h.state = 'march'; h.x = S.field.left + CFG.HOME_X; h.frame = 'walk_1';
      h.angle = walkCarryBase(gk);
      h.angFrom = null; h.angT = 0;
      h.u = 0; h.atkT = 0; h.walkT = 0; h.hitDone = false; h.trail = null; h.holdU = null; h.gait = null;
      h.combo = 0; h.lsBeat = 0; h.lsName = null;
      h.seq = null; h.f = 0; h.hitNo = 0; h.beats = null; h.beatIdx = 0; h.beatT = 0;
      h.dashX = 0; h.dashV = 0; h.skillId = null; h.enterAng = null;
      heavyNeutral(h);
    }
    function resetBattle() {
      S.dead = null; S.bossGate = null;
      S.monsters.length = 0; S.dying.length = 0; S.monster = null;
      S.spawned = 0; S.pauseT = CFG.RESPAWN; S.phase = 'battle'; S.clearT = 0;
      S.scrollX = 0; S.scrollV = 0; S.braking = false; S.hitstop = 0; S.shake = 0;
      S.punch = 0; S.punchT = 0; S.punchOn = false; S.punchSeq = null;
      S.slamY = 0; S.slamV = 0;
      S.camZoom = 1; S.camZoomPeak = 0; S.camZoomAge = 0; S.camZoomTau = CFG.V3.JUICE.ZOOM_TAU;
      S.kickAmp = 0; S.kickDx = 1; S.kickDy = 0; S.kickAge = 0; S.kickDur = CFG.V3.JUICE.KICK_DUR;
      S.skill = null; S.evQ.length = 0;
      for (const k in S.cd) S.cd[k] = 0;
      initPbRuntime(false);
      resetHeroState();
      // 🐉✨ 새 스테이지·프리뷰 재시작 — 영웅 HP 를 가득 채우고 피격 연출 상태 초기화 (최대HP 는 다음 update 의 heroVitals 가 동기화)
      S.heroHurtT = 0; S.heroInvulnT = 0; S.heroHkx = 0; S.heroHkv = 0; S.heroHkSoft = false; S.heroHitT = -99;
      S.heroHurtAnim = null; S.heroCastAnim = null; S.heroHurtCd = 0;
      S.shieldHp = 0; S.shieldMax = 0; S.shieldDR = 0; S.shieldBroken = false; S.leechCd = 0;
      if (S.heroMaxHp) S.heroHp = S.heroMaxHp;
      seedMidStage();
    }

    // 스테이지 클리어 연출 건너뛰기 — 탭하면 clearT 를 끝으로 보내 다음 update 에서 stageUp
    function skipClear() {
      if (S.phase !== 'clear') return false;
      S.clearT = CFG.CLEAR_T;
      return true;
    }

    function setStage(stage, kills) {
      S.stage = Math.max(1, stage | 0 || 1);
      const k = kills == null ? 0 : (kills | 0);
      S.stageKills = Math.max(0, Math.min(stageNeed(S.stage) - 1, k));
      resetBattle();
      return { stage: S.stage, stageKills: S.stageKills, spawned: S.spawned, live: S.monsters.length };
    }
    // 🗺️✨ 스테이지 선택·이동 (PREVIEW 2026-12-28) — 상단 STAGE 뱃지 → #stageModal [이 스테이지로 이동] 의 전투 쪽 규칙
    //   · 이동 불가 상태: 던전 진행 중 · 승급 시험 중 · 💀 사망 연출(S.dead) 중 → app 이 토스트로 안내
    //   · 무결성: 1 <= target <= limit(최고 도달 — app 이 v2.missions.all.maxStage 와 v2.stage 중 큰 값을 넘긴다) · 초과는 locked 거부
    //     · 최고 도달 기록은 combat 이 아니라 app(v2.missions.all.maxStage)이 소유 — 어떤 이동도 그 값을 내리지 않는다
    //   · 일반층·보스층 동일 처리: S.stage = target · stageKills = 0 · resetBattle() → 새 몬스터 줄이 화면 밖에서 걸어 들어온다
    //     (phase 'battle' · clearT 0 · bossGate 해제 · 스킬 쿨 0 · 영웅 자세·HP 풀피 — bossRetry 와 같은 안전 규칙)
    //   · 이미 처치한 보스층(10·20·30…)으로도 다시 들어가 보스를 다시 잡을 수 있다 — 새 보스가 30초 타이머와 함께 정상 등장
    //   · 난수(Math.random) 소비 0 · 고정 틱 update 밖에서 호출 → 1× === 2× 결정성 유지
    function stageMoveBlockReason() {
      if (S.dungeon && S.dungeon.on) return 'dungeon';
      if (S.promo && S.promo.on) return 'promo';
      if (S.dead) return 'dead';
      // 🐉☠️ ZIP(27) 보스 사망 모션(2.38s 보류 처치) 재생 중 — 반드시 끝나고 이동 (정산 유실·충돌 0)
      if (bossDeathHold()) return 'bossdeath';
      return null;
    }
    function moveToStage(target, limit) {
      const cap = Math.max(1, Math.floor(+limit || 0) || 1);
      const raw = Math.floor(+target);
      const blk = stageMoveBlockReason();
      if (blk) return { ok: false, reason: blk, stage: S.stage, cap: cap, target: isFinite(raw) ? raw : null };
      if (!isFinite(raw)) return { ok: false, reason: 'nan', stage: S.stage, cap: cap };
      if (raw < 1) return { ok: false, reason: 'range', stage: S.stage, cap: cap, target: raw };
      if (raw > cap) return { ok: false, reason: 'locked', stage: S.stage, cap: cap, target: raw };
      const from = S.stage;
      S.stage = raw;
      S.stageKills = 0;
      resetBattle();
      const info = stageInfo(raw);
      S.evQ.push({ type: 'stageMove', stage: raw, from: from, name: info.name, boss: !!info.boss, theme: info.theme, themeIndex: info.themeIndex });
      return { ok: true, stage: raw, from: from, boss: !!info.boss, name: info.name, theme: info.theme, themeIndex: info.themeIndex, target: raw, cap: cap };
    }
    // ⚔ [보스 도전] — 시간 초과·사망으로 열린 보스 게이트를 소비해 보스층으로 재도전 (열쇠·재화 소모 0)
    function bossRetry() {
      const G = S.bossGate;
      if (!G) return { ok: false, reason: 'none' };
      S.bossGate = null; S.dead = null;
      S.stage = G.stage; S.stageKills = 0; S.spawned = 0;
      S.monsters.length = 0; S.dying.length = 0; syncFront();
      S.phase = 'battle'; S.clearT = 0; S.pauseT = CFG.RESPAWN; S.hitstop = 0; S.shake = 0;
      resetHeroState();
      S.heroInvulnT = 0.8; S.heroHurtT = 0; S.heroHkx = 0; S.heroHkv = 0; S.heroHkSoft = false; S.heroHurtAnim = null; S.heroCastAnim = null; S.heroHurtCd = 0;
      if (S.heroMaxHp) S.heroHp = S.heroMaxHp;
      const info = stageInfo(S.stage);
      S.evQ.push({ type: 'bossRetry', stage: S.stage, name: info.name, bossId: info.id });
      return { ok: true, stage: S.stage, name: info.name };
    }

    // 🎬🔥 보스 등장 연출 스킵 — 화면/경고 띠 탭 시 호출 (app.js pointerdown)
    //   · 초반 guard(0.35s) 안에는 무시(실수 탭 방지) · 통과하면 t = dur 로 점프 → 다음 틱에 bossArrive/golemArrive 로 정식 교전 시작
    //   · 연출 중이 아니면 { ok:false, reason:'none' } — 난수 0 · 상태 전개는 정식 종료 틱과 100% 같은 경로
    function skipBossIntro() {
      const E = CFG.BOSS_INTRO;
      const D = S.dungeon;
      if (D && D.on && D.kind === 'dust' && D.cine && D.cine.on) {
        const CE = DGN.dust.cine, dur = CE.dur || (function () { let s0 = 0; for (let i = 0; i < CE.durs.length; i++) s0 += CE.durs[i]; return s0; })();
        if (D.cine.t < E.guard) return { ok: false, reason: 'guard', kind: 'dust', t: +D.cine.t.toFixed(3), guard: E.guard };
        const from = D.cine.t; D.cine.t = dur;
        return { ok: true, kind: 'dust', t: +dur.toFixed(3), from: +from.toFixed(3) };
      }
      const m = S.monsters && S.monsters[0];
      if (m && m.boss && m.ap && m.ap.on && m.ap.intro) {
        if (m.ap.t < E.guard) return { ok: false, reason: 'guard', kind: (S.promo && S.promo.on) ? 'promo' : 'boss', t: +m.ap.t.toFixed(3), guard: E.guard };
        const from = m.ap.t; m.ap.t = m.ap.dur;
        return { ok: true, kind: (S.promo && S.promo.on) ? 'promo' : 'boss', id: m.id, name: m.name, t: +m.ap.dur.toFixed(3), from: +from.toFixed(3) };
      }
      return { ok: false, reason: 'none' };
    }
    // 🎬🔥 1.0.1 — 등장 연출 진행 중 여부 (app.js 배속 누적기가 연출 동안만 1× 로 흐르게 하는 판정)
    //   · 4테마 보스·승급 시험(ap.intro) + 성소 골렘(D.cine) 모두 포함 · 상태를 바꾸지 않는 읽기 전용
    function introActive() {
      const D = S.dungeon;
      if (D && D.on && D.kind === 'dust' && D.cine && D.cine.on) return true;
      const m = S.monsters && S.monsters[0];
      return !!(m && m.boss && m.ap && m.ap.on && m.ap.intro);
    }
    // 🎬🔥 등장 연출 검증 훅 — 지금 연출 상태(종류·경과·프레임·줌·가드·스킵 가능 여부) · 1× === 2× 실측용
    function bossIntroInfo() {
      const E = CFG.BOSS_INTRO, D = S.dungeon, m = S.monsters && S.monsters[0];
      if (D && D.on && D.kind === 'dust' && D.cine && D.cine.on) {
        const CE = DGN.dust.cine, dur = CE.dur || 3.0;
        return { on: true, kind: 'dust', id: m ? m.id : null, name: m ? m.name : null, elem: m ? m.elem : null,
          t: +D.cine.t.toFixed(3), dur: +dur.toFixed(3), frames: CE.durs.length, dursSec: CE.durs.slice(), idx: D.cine.idx | 0, phase: D.cine.phase,
          zoom: +D.cine.zoom.toFixed(3), dim: +D.cine.dim.toFixed(3), cx: +(+D.cine.cx).toFixed(2), guard: E.guard, skipAllowed: D.cine.t >= E.guard, mode: m ? m.moMode : null, moIdx: m ? m.moIdx | 0 : -1 };
      }
      if (m && m.boss && m.ap && m.ap.on && m.ap.intro) {
        const ID = introDursOf(m.def);
        return { on: true, kind: (S.promo && S.promo.on) ? 'promo' : 'boss', id: m.id, name: m.name, theme: m.theme || null,
          t: +m.ap.t.toFixed(3), dur: +m.ap.dur.toFixed(3), frames: ID.arr.length, dursSec: ID.arr.slice(), idx: m.ap.idx | 0, phase: 'enter',
          zoom: 0, dim: 0, cx: +(+m.x).toFixed(2), guard: E.guard, skipAllowed: m.ap.t >= E.guard, mode: m.moMode, moIdx: m.moIdx | 0, x: +m.x.toFixed(2), scale: m.scale };
      }
      return { on: false };
    }

    // 저장된 중간 진행(stageKills>0)에서 이어할 때: 그 배치의 남은 줄을 영웅 앞에 세워 둔다
    heroVitals(0, curStats());   // 🐉✨ 부팅 즉시 영웅 HP 최대치 동기화 (첫 프레임 전에도 HP 바가 가득 차 있게)
    resetBattle();
    if (gateInit0) S.bossGate = gateInit0;   // 🛠️ v3.2.7 (#9) — resetBattle 이 지운 파밍 고정을 세이브에서 복원

    return {
      S: S, update: update, buy: buy, setField: setField, setGender: setGender,
      skipBossIntro: skipBossIntro, bossIntroInfo: bossIntroInfo, introActive: introActive,
      serialize: serialize, stats: function () { return applyS10Stats(curStats()); }, statsWithLv: statsWithLv,
      rollSkill: function (r, lv) { const D = window.V2Skills10; return D ? D.roll(r, lv) : null; },
      familiesForGrade: function (gi) { const D = window.V2Skills10; return D ? D.familiesForGrade(gi).map(function (f) { return f.id; }) : []; },
      equipWeapon: equipWeapon, summonWeapons: summonWeapons, autoEquipBest: autoEquipBest, gemClearReward: gemClearReward,
      equipItem: equipItem, enhanceItem: enhanceItem, synthItem: synthItem, synthAll: synthAll,
      summonEquip: summonEquip, equipTotals: equipTotals, equipEnhanceCost: equipEnhanceCost, equipMaxEnh: equipMaxEnh,
      baseHpByLv: baseHpByLv,
      buyMany: buyMany, costMany: costMany, maxAffordable: maxAffordable, upState: upState, critAtMax: critAtMax,
      levelUp: levelUp, levelUpMax: levelUpMax, spendSP: spendSP, resetSP: resetSP, goldGain: goldGain, expGain: expGain, expMul: expMul, effSP: effSP, expPerMinAtStage: expPerMinAtStage, adjLevelOfStage: adjLevelOfStage,
      // 📜 광고 버프 스크롤 (PREVIEW 2026-12-27) — 순수 파밍 보너스 검증 훅 (mul: 지금 이 순간 배수 1 또는 2 · remain: 남은 초)
      adScroll: { DUR_MS: AD_SCROLL.DUR_MS, MAX_MS: AD_SCROLL.MAX_MS, MUL: AD_SCROLL.MUL, mul: adScrollMul, remain: adScrollRemain },
      spawnBatch: spawnBatch, makeBatch: makeBatch,
      resetBattle: resetBattle, setStage: setStage, skipClear: skipClear, bossRetry: bossRetry,
      fitBossScale: fitBossScale,
      moveToStage: moveToStage, stageMoveBlock: stageMoveBlockReason,
      // 🍼🌱 1~15층 초반 완화 검증 훅 — 지금 컨텍스트(메인·던전·승급·층)의 대미지 계수와 초당 회복
      survivalInfo: function () { return { stage: S.stage | 0, inDungeon: !!(S.dungeon && S.dungeon.on), inPromo: !!(S.promo && S.promo.on), dmgMul: survivalEarlyDmgMul(), regenPerSec: survivalRegenPerSec(), early: JSON.parse(JSON.stringify(CFG.SURVIVAL.early || null)) }; },
      fieldDropRoll: fieldDropRoll, forceFieldDrop: forceFieldDrop,
      // 🏰 일일 던전 4종 (PREVIEW 2026-12-25 · ✨ 별빛 가루 성소 추가)
      enterDungeon: enterDungeon, endDungeon: function (reason) { return finishDungeon(null, reason || 'quit'); },
      dungeonState: dungeonState, dungeonReward: dungeonReward, DUNGEON: DGN, dustBreakdown: dustBreakdown, dustPhaseHits: dustPhaseHits, dustUnit: dustUnit, dustMorph: dustMorphCheck,
      floorMul: { gold: floorGoldMul, goldHp: floorGoldHp, gem: floorGemMul, gemHp: floorGemHp },
      // 👑✨ 승급(전직) 10티어 (PREVIEW 2026-12-25)
      enterPromotion: enterPromotion, endPromotion: function (reason) { return finishPromotion(null, reason || 'quit'); },
      promoState: promoState, promoBossHp: promoBossHp, promoBossId: promoBossId, promoRecommendedCp: promoRecommendedCp, PROMOTION: PROMO, promoMul: promoMul,
      poseFromU: poseFromU, poseFromLS: poseFromLS, buildBeats: buildBeats,
      castSkill: castSkill, castSlot: castSlot, setAuto: setAuto,
      autoRangeInfo: autoRangeInfo, autoCastable: autoCastable, autoCanCast: autoCanCast,
      equipSkill: equipSkill, replaceSkillSlot: replaceSkillSlot, autoEquipSkills: autoEquipSkills, summonSkills: summonSkills, mergeSkill: mergeSkill, synthAllSkills: synthAllSkills,
      enhanceSkill: enhanceSkill, awakenSkill: awakenSkill, awakenInfo: awakenInfo, toggleEquipLock: toggleEquipLock, gearCount: gearCount, gearProtected: gearProtected,
      skillState: skillState, grantSkill: grantSkill, addSkillCopy: addSkillCopy, setEquipMap: setEquipMap,
      setSlots: setSlots, setActivePreset: setActivePreset, resetPreset: resetPreset,
      triggerPassive: triggerPassive, initPbRuntime: initPbRuntime,
      // 🐉✨ 4테마 대표 보스·일반몹 (PREVIEW 2026-12-26)
      themeIndexOf: themeIndexOf, themeKeyOf: themeKeyOf, themeBossOf: themeBossOf, themeMobsOf: themeMobsOf, themeGlyphOf: themeGlyphOf,
      SKILL_FAM_ORDER: SKILL_FAM_ORDER, PB_FAM_ORDER: PB_FAM_ORDER,
    };
  }

  window.V2Combat = {
    CFG: CFG, ELEM: ELEM, UPGRADES: UPGRADES, create: create,
    stats: stats, upgradeCost: upgradeCost, monsterMaxHp: monsterMaxHp, killGold: killGold, clearGold: clearGold, critCost: critCost,
    CRIT_MAX_LV: CRIT_MAX_LV, NEBULA_MAX_LV: NEBULA_MAX_LV, critRate: critRate, critAtMax: critAtMax,
    nebulaCost: nebulaCost, nebulaRate: nebulaRate, nebulaAtMax: nebulaAtMax,
    stageGoldMult: stageGoldMult, stageGoldMultTenths: stageGoldMultTenths,
    expNeed: expNeed, expNeedLegacyV36: expNeedLegacyV36, killExp: killExp, baseHpByLv: baseHpByLv, levelUpMaxPlan: levelUpMaxPlan, effSP: effSP, MAX_LEVEL: MAX_LEVEL, MASTERY_NEED: MASTERY_NEED, ADJ_LV: ADJ_LV, expPerMinAtLv: expPerMinAtLv, expPerMinAtStage: expPerMinAtStage, adjLevelOfStage: adjLevelOfStage,
    stageInfo: stageInfo, waveEntry: waveEntry, engageGapFor: engageGapFor, spacingFor: spacingFor, bossMaxHp: bossMaxHp, bossHpMul: bossHpMul,
    deathMetaOf: deathMetaOf,
    bossHpBoost: bossHpBoost, legacyBossHpBoost: legacyBossHpBoost, cpFromStats: cpFromStats, recommendedCp: recommendedCp, expectedClearSec: expectedClearSec, REC_CP_K: REC_CP_K, EXPECT_DPS_PER_CP: EXPECT_DPS_PER_CP, CAST_TAIL_CAP: CAST_TAIL_CAP, BOSS_HP_BOOST: BOSS_HP_BOOST,
    HP_CURVE: HP_CURVE, NEBULA_MIN_MUL: NEBULA_MIN_MUL,
    PROMO: PROMO, promoBossHp: promoBossHp, promoBossId: promoBossId, promoRecommendedCp: promoRecommendedCp,
    isBossStage: isBossStage, stageNeed: stageNeed, normalsForStage: normalsForStage, paceRewardMul: paceRewardMul, normalStageIndex: normalStageIndex,
    themeIndexOf: themeIndexOf, themeKeyOf: themeKeyOf, themeBossOf: themeBossOf, themeMobsOf: themeMobsOf, themeGlyphOf: themeGlyphOf, hasMotion: hasMotion,
    THEME_KEYS: THEME_KEYS,
    SKILL_FAM_ORDER: SKILL_FAM_ORDER, SKILL_ALIAS: SKILL_ALIAS, PB_FAM_ORDER: PB_FAM_ORDER,
  };
})();
