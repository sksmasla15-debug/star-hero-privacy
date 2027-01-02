/* 별빛 용사 키우기 v2 — 캔버스 렌더러
   황혼 별빛 하늘 + 이끼 풀밭, 전사(남/여)·성검·몬스터, 참격 궤적·타격 이펙트를 그린다.
   상태는 읽기만 하고(combat.js 결과), 이펙트(파티클·숫자·동전)는 이 안에서 관리한다. */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const RAD = Math.PI / 180;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { const p = 1 - t; return 1 - p * p * p; }

  function mulberry32(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 이펙트 전용 RNG — 시뮬레이션(combat.js 의 Math.random)과 따로 흐른다.
  //  · 2026-12-25 ⚡ 2× 배속: 렌더 프레임 수가 1× 와 달라도 전투 굴림(치명타·성운·드롭)이
  //    같은 순서·같은 값으로 나와 1× === 2× 이벤트 결정성이 깨지지 않는다.
  //  · 프레임레이트(60/120Hz)가 달라도 전투 RNG 가 흔들리지 않는 효과도 같이 얻는다.
  const fxRand = mulberry32(0x5EED2026);
  function rnd(a, b) { return a + fxRand() * (b - a); }

  // ── 배경 테마 4종 (2026-12-24 프리뷰) — 10스테이지마다 숲 → 설원 → 화산 → 별빛 신전 순환 ──
  //  1~10층 별빛 숲 · 11~20층 달빛 설원 · 21~30층 화산 협곡 · 31~40층 별빛 신전 · 41층~ 다시 숲 …
  //  전부 캔버스 도형 프로시저럴(이미지 에셋 0장 · AI 크레딧 0).
  //  기존 3겹 패럴랙스(먼 능선 0.18× / 실루엣 0.42× / 지면 디테일 1.0×)와 달 위치(보스 HUD 회피)는 그대로.
  const THEMES = [
    { key: 'forest',  name: '별빛 숲',   label: '🌲 별빛 숲',    accent: '#9be27a' },
    { key: 'snow',    name: '달빛 설원', label: '❄️ 달빛 설원',  accent: '#bfe6ff' },
    { key: 'volcano', name: '화산 협곡', label: '🌋 화산 협곡', accent: '#ff9a5c' },
    { key: 'temple',  name: '별빛 신전', label: '🏛️ 별빛 신전', accent: '#ffe08a' },
  ];
  function themeIndexForStage(stage) {
    const s = Math.max(1, stage | 0 || 1);
    return Math.floor((s - 1) / 10) % 4;
  }
  // 🐉📐 ZIP(17) 4테마 보스 1.0× 기본 크기 — 확대 배율에 비례한 적 공격 VFX 크기 보정(k *= scale/base · 상한 2.2) 기준값
  const BOSS_BASE_SCALE = { forest_ent: 0.44, frost_dragon: 0.697, lava_giant: 0.52, constellation_dragon: 0.577 };

  // ✨ v2.4 — 16종 스킬 VFX 스프라이트 스트립 (assets/fx16/{id}.webp · 192×192 정사각 셀 · 가로 스트립 1장)
  //   · 원본 1024×1024 시트 16종에서 ✦ 워터마크 제거 · 사방 12px+ 완전 투영 여백(edge4==0) · 프레임별 내용 중심 정렬
  //   · 유성우(meteor_shower)는 v2.1 연출(drawMeteorShowerFx) 100% 유지로 제외
  const FX16_CELL = 192;
  // ✨ v3.7.3 — 성운 폭발(explosion) · 시간 왜곡(time_distortion)은 아래 FX16_SHEET(pixelfx 15fps 2줄 시트)로 교체되어 이 표에서 빠졌다
  const FX16_META = {
    constellation_tenacity: 4, golden_harvest: 4,
    battle_momentum: 6, crescent: 6, holy_dash: 6, meteor: 5, moon_weaken: 6, star_lifesteal: 6,
    starlight_acceleration: 6, sun_shield: 6, sun_spear: 6,
    eclipse_slash: 7, galaxy_rush: 8, judgement: 8,
  };
  const FX16_IDS = Object.keys(FX16_META);
  // ✨ v3.7.3 — pixelfx(patch-gg/pixelfx · MIT) 15fps 2줄 그리드 WebP 시트 3종
  //   · 셀 규격 { frames, cols, rows, cw, ch, ox, oy, fps } — ox/oy = 셀 왼쪽 위 기준 효과 원점(바닥 착탄점)
  //   · assets/fx16/{id}.webp = 색 시트(straight RGBA · source-over) · assets/fx16/{id}_light.webp = 빛 시트(불투명 RGB · lighter 가산)
  //   · 15fps(30fps 원본 2프레임 간격) × 2줄 = WebP 폭 16,383px 한도 안전 · 셀은 전체 프레임 내용 bbox 로 트림
  const FX16_SHEET = {
    explosion:       { frames: 53, cols: 27, rows: 2, cw: 247, ch: 240, ox: 124, oy: 199, fps: 15 },   // shadow/dark-explosion · 성운 바이올렛
    meteor_shower:   { frames: 33, cols: 17, rows: 2, cw: 175, ch: 157, ox: 97,  oy: 136, fps: 15 },   // arcane/star-fall · 성좌 시안
    time_distortion: { frames: 53, cols: 27, rows: 2, cw: 176, ch: 134, ox: 88,  oy: 117, fps: 15 },   // arcane/time-stop · 시간 인디고
  };
  const FX16_SHEET_IDS = Object.keys(FX16_SHEET);

  function create(canvas) {
    const ctx = canvas.getContext('2d');
    let W = 390, H = 844, DPR = 2;
    let groundY = 456, groundLift = 0, fieldLeft = 0, fieldW = 390;

    const img = { hero: { male: {}, female: {} }, heroDeath: { male: [], female: [] }, heroHurt: { male: [], female: [] }, heroCast: { male: [], female: [] }, fx6: {}, fx16: {}, fx27: {}, fxMaster: {}, dropIco: {}, sword: null, swords: {}, mon: {}, death: {}, bg4: {}, dungeonBg: {}, skill: { beam: [], crescent: [], sword: [] }, galaxy: { fx: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] } } };
    // 🎞️ v3.2 — hero-motion idle 4F 호흡 마지막으로 그린 프레임 (검증용)
    const heroIdleDrawn = { frame: null, active: false };
    // 🎞️ v3.2 — 은하 쇄도 '마수 사냥' 난무 상태 (히어로 잔상 위치·암전 강도)
    const galaxyRushDrawn = { style: 'beast-hunt', dim: 0, ghosts: 0, slashes: 0, finish: 0, hits: 0 };
    // 현재 장착 무기(6등급) — render 마다 갱신 · swordFor(S) 가 data/weapons.js geo/img 를 고른다
    let activeSword = { geo: window.V2.SWORD || null, im: null, id: null };
    const whiteMon = {};   // 몬스터별 흰색 실루엣 (피격 번쩍임용) — data/monsters.js 16종
    const whiteHero = { male: {}, female: {} };   // 🐉✨ 영웅 피격 플래시용 흰 실루엣 (남·여 × 프레임)
    const whiteHeroHurt = { male: {}, female: {} };   // 🤕 ZIP(26) 강한 피격 2F 흰 실루엣 (피격 번쩍 유지)
    const redHero = { male: {}, female: {} };     // 🛠️ v3.2 — 피격 붉은 플래시 실루엣 (평타 공격 흰 플래시와 분리)
    const redHeroHurt = { male: {}, female: {} };
    // ── Step 1f: 손 감싸기(hand-wrap) 패치 ──
    //  프레임마다 오른손 주먹(그립) 중심의 둥근 마스크로 잘라낸 '실제 주먹·건틀릿 픽셀'만 담은
    //  스프라이트 크기(210×195) 오프스크린 캔버스. 검을 그린 뒤 같은 사각형(fx, fy, dw, dh)으로
    //  한 번 더 그려, 노란 힐트가 주먹 위에 붙는 게 아니라 손가락이 자루를 감싼 것처럼 보이게 한다.
    //  마스크 반지름은 스프라이트 px 단위 — 18포즈 모두에서 주먹 안쪽에만 닿는다(케이프·몸통 배제).
    const HAND_WRAP_R = 9;
    let handPatch = { male: {}, female: {} };

    // 배경 레이어 — Step 1d 패럴랙스 타일
    //  스크롤 배율: 먼 황혼 언덕 0.18× · 전나무 실루엣 0.42× · 풀밭 디테일 1.0× (하늘·별·달은 고정)
    //  각 타일은 가로 주기 함수/배치로 만들어 폭 끝과 처음이 정확히 이어져 이음매가 없다.
    const SPEED = { hill: 0.18, pine: 0.42, ground: 1.00 };
    const TILE = { hill: 540, pine: 460, ground: 480 };
    let skyCanvas = null;   // 고정 하늘 (그라데이션·별·별가루·초승달)
    let hillTile = null;    // 0.18× 먼 황혼 언덕 두 겹
    let pineTile = null;    // 0.42× 전나무 실루엣
    let groundBase = null;  // 고정 풀밭 그라데이션 + 흙길
    let groundTile = null;  // 1.0× 풀포기·별꽃·흙 자국·조약돌
    let mistCanvas = null;  // 지평선 안개 띠
    let hillTop = 0, pineTop = 0;
    let moonX = 334, moonY = 168;   // 초승달 중심 (CSS px) — layout() 으로 검증훅에 공개
    const MOON_R = 27;
    let twinkles = [];      // 반짝이는 별 (화면 고정)
    let fireflies = [];     // 화면 고정
    let vignette = null;

    // 이펙트 — v3 3연타 평타(라이트·크리스프) 전용
    let ghosts = [];   // 검 잔상 고스트 블레이드 (명중 첫 3틱 = 60ms)
    let slashFx = [];  // 라이트골드/아이보리 검기 FX (0.65× · source-over · 6틱 = 120ms) — v6 에선 FX_FOR=null 이라 평타에는 안 쓴다
    let pierce = [];   // v6 3타 발도 앞찌르기 전용 — 몬스터를 가로지르는 관통 니들 버스트 { x, y, age } (6틱 = 120ms · lighter)
    let slashes = [];  // v6 슬레이어식 베기 아크 — { kind, x, sc, age, dur } (초승달 밴드 + 잔여 절단선 · lighter)
    // ── v7 순백 초승달 대원호 평타 (PREVIEW) — 스타일 상수 ──
    const CRESCENT = {
      OUTER: '#FFFFFF',                 // 바깥 면 순백 레이저 엣지
      INNER: '#DDF2FF',                 // 안쪽 아이보리/얼음빛 반투명 페이드
      RIM: 'rgba(120,175,235,0.45)',    // 설원(밝은 눈)에서도 또렷하게 — 차가운 남빛/얼음 테두리
      INNER_ALPHA: 0.55,                // 안쪽 몸통 알파 상한 (0.55 → 0.0)
      RIM_W: 2.4, RAZOR_W: 1.6, N_LAYER: 6,
    };
    let cuts = [];     // 화이트-핫 대각 슬래시 컷 라인 (1.15~1.5px)
    let glints = [];   // 작은 십자 글린트 (3타 5.5px · 8각)
    let sparks = [];   // 방향성 스파크 (2~4개 · 짧은 꼬리 선)
    let coins = [];    // 처치 골드 코인 (픽셀)
    // ── 🎰💥 2026-12-27 — 사냥 장비 필드 드랍은 '작은 반짝임'만 (빛기둥·번쩍·큰 배너는 뽑기 리빌/승격으로 이동) ──
    let drops = [];    // { x, grade(0/1/2), cat, id, age, life, seed, col, glow }  (반짝임 전용 · 아이콘/기둥 없음)
    const dropDrawn = { active: 0, total: 0, byGrade: [0, 0, 0], last: null, fx: { style: 'sparkle', sparkles: 0, pillars: 0, beams: 0, maxSparkR: 0 } };
    const heroDeathDrawn = { frame: -1, frames: 0, loaded: 0, age: 0, dur: 0, feetY: 0, w: 0, h: 0, active: false };
    // 🤕💨 ZIP(26) 강한 피격 모션 4F(hurt_1 200ms → hurt_2 350ms) + 뒤로 넉백 — 마지막으로 그린 피격 프레임
    const heroHurtDrawn = { active: false, frame: -1, frames: 0, loaded: 0, t: 0, dur: 0, hkx: 0, strong: false, flash: 0, w: 0, h: 0 };
    const heroCastDrawn = { active: false, frame: -1, frames: 0, loaded: 0, t: 0, dur: 0, w: 0, h: 0, skill: null };
    let nums = [];     // 픽셀 데미지 숫자 (+골드)
    let nebulaPops = []; // 🌌 성운 일격 — 청보라 4각 별 팝 { x, y, age, life }
    let dusts = [];      // 묵직한 대검 — 발밑에 픽셀 먼지 퍼프 { x, y, vx, vy, r, age, life, col } (런지·3타 찌르기)
    let v3HitSeed = 0, v3KillSeed = 0, v3DustSeed = 0;
    let heroXfNow = { lx: 0, ln: 0, sx: 1, sy: 1 };   // 이번 프레임 영웅 몸의 무게 이동(런지·기울기·스쿼시) — 고스트 잔상이 같은 변환을 쓴다
    let heroSwordDrawn = false;   // 🤕 검증용 — 이번 프레임에 무기를 실제로 그렸나 (death·hurt 프레임은 빈손 → false)

    // ── 스킬 시스템 1탄 FX (프리뷰) ──
    let skFx = null;       // 진행 중 스킬 연출 { id, age, gender, castX, ... }
    // 🆕 2026-12-26 마이크로 폴리시 3종 — 임팩트 스탑 · 보라 초승달 잔상 · 달의 약화 도트 마크 (검증용 기록 포함)
    const HD_STOP = 0.06, HD_RET = 0.10;   // 성광 돌진: 임팩트 스탑 0.06s · 해제 뒤 스프링 합류 0.10s
    let heroHoldDbg = 0, heroDrawnDbg = null;   // 이번 프레임 영웅에 얹은 임팩트 스탑 오프셋(px) · 마지막으로 그린 영웅 x
    let eclipseEndDrawn = null;            // 월식 참격 5번째 적 끝 보라 초승달 잔상 기록
    const weakenMarks = [];                // 달의 약화 머리 위 도트 마크 — 이번 프레임에 그린 목록
    let shieldFx = { active: false, onAge: 9, offAge: 9, broken: false };   // ⑭ 불굴의 보호막 — 켜짐(1→4F) · 유지(4F) · 꺼짐(5→6F)
    let leechFx = { age: 9, x: 0, srcX: null, srcY: null };                // ⑯ 별빛 흡혈 — 타격 시 별빛 오브(맞은 적 → 영웅) + 하트 발광
    let lastHitX = null, lastHitY = null;                                 // ⑯ 마지막으로 때린 적의 위치 (회복 오브 출발점)
    let skStars = [];      // 4각 별 스파크 { x, y, vx, vy, grav, age, life, r, col }
    let skRings = [];      // 지면 충격파 링 { x, age, life, r0, r1, col, delay, w, fill }
    let skPillars = [];    // 별빛 심판 착탄 기둥 { x, age, life }
    let skSwords = [];     // 별빛 심판 낙하 검 { x, launch, fall, i }
    let skFlashes = [];    // 스킬 명중 컬러 실루엣 섬광 { m, age, life, a, col }
    let skSlashes = [];    // 스킬 명중 대각 슬래시 섬광 { x, y, dx, dy, len, w, age, life, col }
    // ── JUICE MAX (2026-12-24) — 전역 타격감 레이어 (전부 크리스프 픽셀 · source-over · 블러/화이트아웃 없음) ──
    let jRings = [];     // 확장 픽셀 충격파 고리 { x, y, rx, ry, age, life, w, col, col2 }
    let jBursts = [];    // 방사형 스타버스트 선 { x, y, n, r0, r1, age, life, w, col, col2, seed, rot }
    let jDebris = [];    // 지면 먼지·돌 파편 { x, y, vx, vy, r, age, life, col, grav }
    let jShards = [];    // 크리스털/불티 파편 { x, y, vx, vy, rot, vr, r, age, life, col, grav }
    let jCross = [];     // 임팩트 픽셀 십자 별 { x, y, r, age, life, col }
    let jRim = [];       // 막타 림 플래시 (몬스터 흰 실루엣 1.08× halo) { m, age, life, a }
    let jDome = [];      // 성운 폭발 충격파 돔 { x, y, r, age, life, col }
    // ── ⚡ v3.4 — 슬레이어식 임팩트 3종 (배경 대비 암전 · 흰 코어/직선 파편 · 질주감) ──
    //  ① 짧은 배경 암전(Contrast Flash): 주요 액티브 스킬 착탄 순간 0.22~0.35초 동안 캔버스 전체를 α 0.28~0.42 로 한 겹 눌러
    //     스킬 VFX·흰 코어·스파크·데미지 숫자가 칼같이 튀게 한다. HUD 는 DOM 이라 영향 0 · fillRect 1장(블러/shadowBlur 0)
    const impFlash = { on: false, age: 9, life: 0, peak: 0, last: null, count: 0 };
    const impFlashDrawn = { active: false, alpha: 0, age: 0, life: 0, peak: 0, fam: null };
    let impCrisps = [];   // 흰 코어 + 고채도 링 + 사방 직선 파편 { x, y, age, life, r, ring, w, col, col2, rays, fam, g }
    const impDrawn = { crisps: 0, rays: 0, rings: 0, whiteCore: 0, frames: 0, total: 0 };
    const heroRunDrawn = { active: false, frame: null, lean: 0, bob: 0, dust: 0, streak: 0, walkT: 0 };
    let heroRunBobDbg = 0;
    //  주요 액티브 스킬별 암전 강도/지속 · 링 색 (전부 순수 캔버스)
    const IMPACT_SKILLS = {
      meteor:        { a: 0.28, life: 0.22, col: '#ffb347', crisp: 0.16 },   // 유성 일섬
      judgement:     { a: 0.34, life: 0.30, col: '#ffd35c', crisp: 0.22 },   // 별빛 심판
      sun_spear:     { a: 0.30, life: 0.26, col: '#ff9a3c', crisp: 0.20 },   // 태양의 창
      eclipse_slash: { a: 0.34, life: 0.28, col: '#a78bfa', crisp: 0.22 },   // 월식 참격
      galaxy:        { a: 0.40, life: 0.34, col: '#c084fc', crisp: 0.24 },   // 은하 쇄도
      meteor_shower: { a: 0.34, life: 0.28, col: '#ff7a2e', crisp: 0.20 },   // 유성우
      explosion:     { a: 0.42, life: 0.32, col: '#ff8ad8', crisp: 0.24 },   // 성운 폭발
      holy_dash:     { a: 0.30, life: 0.24, col: '#38bdf8', crisp: 0.18 },   // 성광 돌진
    };
    let monFlashPeak = 0;   // 이번 프레임 몬스터 히트 플래시 실루엣 최대 알파 (검증/리더빌리티 측정용)
    // 카메라(셰이크 + 방향성 리코일 + 마이크로 줌 펀치) — render() 가 매 프레임 설정, draw* 가 같은 변환을 쓴다
    let cam = { x: 0, y: 0, z: 1, tx: 0, ty: 0 };
    const juiceDrawn = { zoom: 1, cx: 0, cy: 0, tx: 0, ty: 0, kickX: 0, kickY: 0, shake: 0, kickAmp: 0, monFlash: 0 };
    function applyWorld(dev) {
      const ox = Math.round(DPR * (cam.x * (1 - cam.z) + cam.tx)), oy = Math.round(DPR * (cam.y * (1 - cam.z) + cam.ty));
      if (dev) ctx.setTransform(cam.z, 0, 0, cam.z, ox, oy);
      else ctx.setTransform(DPR * cam.z, 0, 0, DPR * cam.z, ox, oy);
    }
    let silCache = {};     // 금빛-아이보리 잔상 실루엣 캐시
    let monSilCache = {};  // 몬스터 컬러 실루엣 (스킬 명중 섬광용) — whiteMon 캐시

    // ── 패시브(자동 버프) 오라 — ⚔️ 전장의 기세(황금) · ⚡ 별빛 가속(청록) · 듀얼(금+청) ──
    //  S.pb[fam] = { active, onT, left, dur, grade, pct } 를 매 프레임 읽어 그린다(상태를 따로 저장하지 않는다).
    function pbFrac(v) { return v - Math.floor(v); }
    function pbFade(pb) {
      if (!pb || !pb.active || !(pb.dur > 0)) return 0;
      const inK = Math.min(1, (pb.onT || 0) / 0.22);          // 발동 순간 0.22초 동안 부드럽게 켜짐
      const left = pb.left == null ? pb.dur : pb.left;
      const outK = Math.min(1, left / 0.30);                  // 끝나기 0.3초 전부터 사그라듦
      return Math.max(0, Math.min(1, inK * outK));
    }

    function drawPassiveAura(side, S, time) {
      const pb = S && S.pb;
      if (!pb) return;
      const ba = pb.batk, bs = pb.bspd;
      const ia = pbFade(ba), ib = pbFade(bs);
      // ✨ v2.4 패시브 2종 — 장착 중이면 상시 연출 (성좌의 집념 · 황금 수확)
      const gC = fx16EquippedGrade(S, 'constellation_tenacity');
      const gH = fx16EquippedGrade(S, 'golden_harvest');
      if (ia <= 0.002 && ib <= 0.002 && !(side === 'back' && (gC || gH))) return;
      const h = S.hero, hx = h.x, gy = groundY;
      const cx = hx, cy = gy - 31;
      const gG = S.gender === 'female' ? 'female' : 'male';
      const gA = ba ? Math.max(1, ba.grade || 1) : 1, gB = bs ? Math.max(1, bs.grade || 1) : 1;
      const dual = ia > 0.002 && ib > 0.002;
      ctx.save();
      ctx.imageSmoothingEnabled = false;

      if (side === 'back') {
        // ✨ v2.4 패시브 2종 스프라이트 스트립 (영웅 뒤 레이어)
        //  · 성좌의 집념: 영웅 뒤 별자리 문장 4F 핑퐁 루프 (3.6초 주기 · 천천히 기울며 가산 빛)
        if (gC) {
          const qC = (time / 3.6) % 2, triC = qC < 1 ? qC : 2 - qC;
          const frC = Math.min(3, Math.floor(triC * 3.999));
          const szC = 100 + 6 * gC;
          fx16Blit('constellation_tenacity', frC, cx, gy - 58, szC, 0.42 + 0.10 * Math.sin(time * 2.2), Math.sin(time * 0.5) * 0.25, 'lighter');
        }
        //  · 황금 수확: 5초마다 한 번 황금 코인 더미가 톡 쏟아지며 사라진다 (4F 1회 · 발밑 바닥 정렬 · 가산 빛)
        if (gH) {
          const cyc = time % 5.0, HT = [0.0, 0.10, 0.30, 0.60, 1.00];
          const frH = fx16FrameAt(HT, cyc);
          if (frH >= 0) {
            const aOut = frH === 3 ? clamp(1 - (cyc - HT[3]) / (HT[4] - HT[3]), 0, 1) : 1;
            const aH = aOut * clamp(cyc / 0.06, 0, 1);
            const szH = 78 + 4 * gH;
            fx16Blit('golden_harvest', frH, cx + 34, gy - 2 - szH * 0.40625, szH, aH * 0.95, 0, 'lighter');
          }
        }
        // ✨ v2.4 — ③ 전장의 기세 황금 불꽃 6F 핑퐁 루프 · ④ 별빛 가속 청록 바람 6F 핑퐁 루프 (lighter 가산)
        if (ia > 0.002) {
          const qA = (time / 1.05) % 2, triA = qA < 1 ? qA : 2 - qA;
          const frA = Math.min(5, Math.floor(triA * 5.999));
          const brA = 1 + 0.05 * Math.sin(time * 6.2);
          const flA = 0.86 + 0.14 * Math.sin(time * 11.3) * Math.sin(time * 5.1 + 0.7);
          const gw = (90 + gA * 4.2) * brA;
          // 🛠️ v3.2 skills-fix2 — 전장의 기세는 캐릭터 '뒤·발밑' 주황 불꽃만 반투명(α 0.6) (그리기 순서: 불꽃 → 캐릭터)
          fx16Blit('battle_momentum', frA, cx, gy - 24, gw, Math.min(1, 0.60 * ia * flA), 0, 'lighter');
        }
        if (ib > 0.002) {
          const qB = (time / 0.95) % 2, triB = qB < 1 ? qB : 2 - qB;
          const frB = Math.min(5, Math.floor(triB * 5.999));
          const plB = 1 + 0.06 * Math.sin(time * 4.6);
          const ww = (92 + gB * 4.4) * plB;
          fx16Blit('starlight_acceleration', frB, cx, gy - 31, ww, Math.min(1, 0.94 * ib * (0.84 + 0.16 * Math.sin(time * 5.4))), Math.sin(time * 1.4) * 0.12, 'lighter');
        }
        // ── ⚡ 청록 실루엣 헤일로 — 별빛 가속만 (전장의 기세 황금 실루엣은 v3.2 부터 제거 → 영웅 얼굴·실루엣을 가리지 않는다) ──
        if (ib > 0.002 && img.hero && img.hero[gG]) {
          const HM = window.V2.HERO, HS = HM.scale;
          const dwF = Math.round(HM.w * HS), dhF = Math.round(HM.h * HS);
          const fx0 = Math.round(hx - anchorFor(gG, h.frame) * HS) + (h.lungeX || 0);
          const fy0 = Math.round(gy - HM.footY * HS) + Math.round(headDyFor(gG, h.frame) * (dhF / HM.h));
          ctx.imageSmoothingEnabled = false;
          if (ib > 0.002) {
            const slB = silhouette(gG, h.frame, '#8ff4ff');
            if (slB) { const pB2 = 0.95 + 0.13 * (gB - 1); for (let k = 0; k < 3; k++) { ctx.globalAlpha = Math.min(1, (k === 0 ? 0.30 : (k === 1 ? 0.14 : 0.07)) * ib * pB2); ctx.drawImage(slB, fx0 + (2 + k * 4), fy0 - (1 + k * 3), dwF + k * 2, dhF + k * 2); } }
          }
          ctx.globalAlpha = 1;
        }
        // ── ⚔️ 황금 발밑 링 + 옆 불티 (전장의 기세 · 영웅 몸을 덮는 황금 광채·실루엣은 제거) ──
        if (ia > 0.002) {
          const pA = 0.95 + 0.13 * (gA - 1);
          // 발밑 금빛 링 (숨 쉬듯 살짝 오르내린다)
          const pulse = 1 + 0.06 * Math.sin(time * 6.2);
          ctx.strokeStyle = 'rgba(255,222,120,' + (0.55 * ia * pA).toFixed(3) + ')';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.ellipse(cx, gy + 1, (17 + gA * 2.4) * pulse, (4.4 + gA * 0.55) * pulse, 0, 0, Math.PI * 2); ctx.stroke();
          // 불티 — 아래에서 위로 피어올라 사라진다 (등급 ↑ → 개수·높이 ↑)
          const nE = 5 + gA * 3;
          for (let i = 0; i < nE; i++) {
            const p = pbFrac(time * (0.42 + (i % 3) * 0.07) + i * 0.371);
            const ex = cx + Math.sin(i * 2.13 + time * 2.2) * (11 + gA * 1.7);
            const ey = gy - 5 - p * (38 + gA * 5.2);
            const ea = Math.sin(Math.PI * Math.min(1, p * 1.15)) * 0.9 * ia * pA;
            const es = (i % 3 === 0) ? 2.4 : 1.9;
            const ecol = i % 3 === 0 ? '#fff3c4' : (i % 3 === 1 ? '#ffd35c' : '#ff9e2e');
            // 네모 반짝이 대신 끝이 뾰족한 4각 불티(다이아)
            pstar(ex, ey, es, Math.max(0, ea), ecol, ctx, 0.42);
          }
          ctx.globalAlpha = 1;
          // 4등급+ 떠도는 황금 성검 조각 (2~3자루) — v3.2 skills-fix2: 실루엣 유지를 위해 미표시
          if (false && gA >= 4) {
            const nM = gA - 3;
            for (let i = 0; i < nM; i++) {
              const ang = time * 0.85 + i * 2.1;
              const ox = cx + Math.cos(ang) * (19 + gA * 2.1);
              const rise = pbFrac(time * 0.22 + i * 0.41);
              const oy = gy - 14 - rise * (30 + gA * 3);
              const ma = Math.sin(Math.PI * rise) * 0.95 * ia;
              if (ma <= 0.02) continue;
              ctx.save();
              ctx.translate(Math.round(ox), Math.round(oy));
              ctx.rotate(Math.sin(ang) * 0.35);
              // 뾰족한 검 조각 — 사각 막대가 아니라 위로 끝이 모이는 쐐기(창끝) 형태
              ctx.globalAlpha = ma * 0.42; ctx.fillStyle = '#ffd35c';
              ctx.beginPath();
              ctx.moveTo(0, -14); ctx.lineTo(3.4, -7.5); ctx.lineTo(3.4, 2.2); ctx.lineTo(0, 4.6); ctx.lineTo(-3.4, 2.2); ctx.lineTo(-3.4, -7.5);
              ctx.closePath(); ctx.fill();
              ctx.globalAlpha = ma;
              ctx.fillStyle = '#fff6d6';
              ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(1.4, -6.5); ctx.lineTo(1.4, 1.6); ctx.lineTo(-1.4, 1.6); ctx.lineTo(-1.4, -6.5);
              ctx.closePath(); ctx.fill();
              ctx.fillStyle = '#ffe27a'; ctx.fillRect(-4.4, 2.2, 8.8, 1.5);
              ctx.fillStyle = '#b8741a'; ctx.fillRect(-0.8, 3.7, 1.6, 3.2);
              ctx.fillStyle = '#fff0b0'; ctx.fillRect(-0.8, 6.2, 1.6, 1.2);
              ctx.restore();
            }
            ctx.globalAlpha = 1;
          }
          // 6등급 성좌 — 위로 솟는 금빛 불기둥 두 줄 — v3.2 skills-fix2: 미표시
          if (false && gA >= 6) {
            for (let k = -1; k <= 1; k += 2) {
              const px = Math.round(cx + k * 17);
              const hh = 46 + 8 * Math.sin(time * 7 + k);
              const lg = ctx.createLinearGradient(0, gy - 4, 0, gy - 4 - hh);
              lg.addColorStop(0, 'rgba(255,236,150,' + (0.55 * ia).toFixed(3) + ')');
              lg.addColorStop(0.55, 'rgba(255,190,60,' + (0.26 * ia).toFixed(3) + ')');
              lg.addColorStop(1, 'rgba(255,150,20,0)');
              ctx.fillStyle = lg;
              // 위로 끝이 모이는 불꽃 쐐기 (사각 기둥 대신)
              ctx.beginPath();
              ctx.moveTo(px - 2.6, gy - 4); ctx.quadraticCurveTo(px - 1.2, gy - 4 - hh * 0.62, px, gy - 4 - hh);
              ctx.quadraticCurveTo(px + 1.2, gy - 4 - hh * 0.62, px + 2.6, gy - 4);
              ctx.closePath(); ctx.fill();
            }
          }
        }
        // ── ⚡ 청록 바람 오라 (별빛 가속 · SPD UP) ──
        if (ib > 0.002) {
          const pB = 0.95 + 0.13 * (gB - 1);
          const R = 40 + gB * 5.4;
          const gr = ctx.createRadialGradient(cx, cy, 2, cx, cy, R);
          gr.addColorStop(0, 'rgba(190,250,255,' + (0.44 * ib * pB).toFixed(3) + ')');
          gr.addColorStop(0.45, 'rgba(103,232,249,' + (0.30 * ib * pB).toFixed(3) + ')');
          gr.addColorStop(0.80, 'rgba(40,140,255,' + (0.12 * ib * pB).toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(20,80,255,0)');
          ctx.fillStyle = gr;
          ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
          // 몸 주위를 가로로 감도는 바람 고리 (등급 ↑ → 겹 수 ↑)
          const nArc = 2 + Math.floor(gB / 2);
          for (let k = 0; k < nArc; k++) {
            const dir = k % 2 ? -1 : 1;
            const a0 = time * (1.9 + k * 0.35) * dir + k * 1.7;
            const rx = 21 + gB * 2.0, ry = 5.2 + gB * 0.75;
            const yy = cy - 4 + (k - (nArc - 1) / 2) * 9.5;
            ctx.save();
            ctx.translate(cx, yy);
            ctx.rotate((k % 2 ? 1 : -1) * (0.22 + k * 0.06));
            ctx.strokeStyle = 'rgba(140,244,255,' + (0.62 * ib * pB).toFixed(3) + ')';
            ctx.lineWidth = 1.7;
            ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, a0, a0 + 1.9); ctx.stroke();
            ctx.strokeStyle = 'rgba(240,255,255,' + (0.55 * ib * pB).toFixed(3) + ')';
            ctx.lineWidth = 0.9;
            ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.94, ry * 0.9, 0, a0 + 0.25, a0 + 1.45); ctx.stroke();
            ctx.restore();
          }
          // 뒤로 스쳐 지나가는 바람 속도선 — 오른쪽에서 왼쪽으로
          const nS = 3 + gB;
          for (let i = 0; i < nS; i++) {
            const yy = gy - 6 - i * (5.2 + gB * 0.25) - Math.sin(i * 1.7) * 2;
            const ph = pbFrac(time * (1.15 + (i % 3) * 0.22) + i * 0.29);
            const sx0 = cx + 26 - ph * 62;
            const len = 9 + gB * 2.6;
            const sa = Math.sin(Math.PI * ph) * 0.55 * ib * pB;
            ctx.globalAlpha = Math.max(0, sa);
            ctx.fillStyle = i % 2 ? '#9ff6ff' : '#e8ffff';
            ctx.fillRect(Math.round(sx0), Math.round(yy), Math.round(len), 1.5);
          }
          ctx.globalAlpha = 1;
          // 청록 스파크 — 몸 주변을 빠르게 돈다
          const nP = 4 + gB * 2;
          for (let i = 0; i < nP; i++) {
            const ang = time * (2.6 + (i % 3) * 0.5) + i * 1.31;
            const rr = 22 + gB * 1.9 + Math.sin(i * 2.3) * 3;
            const px = cx + Math.cos(ang) * rr;
            const py = cy - 2 + Math.sin(ang) * rr * 0.72;
            const pa = 0.85 * ib * pB * (0.65 + 0.35 * Math.sin(time * 9 + i));
            ctx.globalAlpha = Math.max(0, pa);
            ctx.fillStyle = i % 2 ? '#e8ffff' : '#67e8f9';
            ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
          }
          ctx.globalAlpha = 1;
        }
        // ── 듀얼(황금+청록) — 두 오라가 겹치면 별이 도는 백금빛 고리 ──
        if (dual) {
          const cols = ['#ffe27a', '#8cf0ff'];
          const mixI = Math.min(ia, ib);
          const nD = 12;
          const rr = 24 + Math.max(gA, gB) * 1.6;
          for (let i = 0; i < nD; i++) {
            const ang = time * 1.4 + (i / nD) * Math.PI * 2;
            const px = cx + Math.cos(ang) * rr;
            const py = cy - 2 + Math.sin(ang) * rr * 0.82;
            const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 5 + i * 1.9));
            pstar(px, py, i % 3 === 0 ? 3.4 : 2.2, 0.85 * tw * mixI, cols[i % 2], ctx, 0.34);
          }
          ctx.strokeStyle = 'rgba(255,252,235,' + (0.5 * mixI).toFixed(3) + ')';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.ellipse(cx, gy + 1, 24 + Math.max(gA, gB) * 2.2, 6 + Math.max(gA, gB) * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
        }
        // 발동 순간 팽! — 오라 링이 한 번 퍼진다
        const burst = function (pb, i0, col, grade) {
          const onT = (pb && pb.active) ? (pb.onT || 0) : 99;
          if (onT >= 0.45) return;
          const k = onT / 0.45, e = 1 - Math.pow(1 - k, 3);
          const rx = 14 + e * (36 + (grade || 1) * 4.5), ry = 4 + e * (10 + (grade || 1) * 1.2);
          ctx.globalAlpha = (1 - k) * 0.85 * i0;
          ctx.strokeStyle = col; ctx.lineWidth = 2.6 * (1 - k) + 0.6;
          ctx.beginPath(); ctx.ellipse(cx, gy + 1, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = (1 - k) * 0.5 * i0;
          ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.82, rx * 0.82, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        };
        if (ia > 0.002 && ba) burst(ba, ia, '#ffe27a', gA);
        if (ib > 0.002 && bs) burst(bs, ib, '#8cf0ff', gB);
      } else {
        // ── 앞면 — 몸 앞을 스치는 입자 + (별빛 가속) 휘두를 때 청록 잔상 ──
        if (ib > 0.002) {
          if ((h.state === 'attack' || h.skillId) && img.hero && img.hero[gG]) {
            const HM = window.V2.HERO, HS = HM.scale;
            const dwF = Math.round(HM.w * HS), dhF = Math.round(HM.h * HS);
            const sl = silhouette(gG, h.frame, '#8ff4ff');
            if (sl) {
              const fx0 = Math.round(hx - anchorFor(gG, h.frame) * HS) + (h.lungeX || 0);
              const fy0 = Math.round(gy - HM.footY * HS) + Math.round(headDyFor(gG, h.frame) * (dhF / HM.h));
              const pB = 0.95 + 0.13 * (gB - 1);
              ctx.imageSmoothingEnabled = false;
              // 잔상은 1장만(-3px · α 0.18) — 공격 중 영웅이 이중으로 번지지 않게
              ctx.globalAlpha = Math.min(0.24, 0.18 * ib * pB);
              ctx.drawImage(sl, Math.round(fx0 - 3), fy0, dwF, dhF);
              ctx.globalAlpha = 1;
            }
          }
          for (let i = 0; i < 2; i++) {
            const ph = pbFrac(time * (1.5 + i * 0.3) + i * 0.47);
            const sx0 = cx + 22 - ph * 54;
            const yy = cy - 8 + i * 16;
            ctx.globalAlpha = Math.sin(Math.PI * ph) * 0.42 * ib;
            ctx.fillStyle = '#d8fcff';
            ctx.fillRect(Math.round(sx0), Math.round(yy), Math.round(12 + gB * 2), 1.4);
          }
          ctx.globalAlpha = 1;
        }
        if (ia > 0.002) {
          const pA = 0.95 + 0.13 * (gA - 1);
          for (let i = 0; i < 3; i++) {
            const p = pbFrac(time * (0.62 + i * 0.1) + i * 0.29);
            const ex = cx + Math.sin(i * 3.1 + time * 1.8) * (9 + i * 5);
            const ey = gy - 12 - p * (34 + gA * 4);
            pstar(ex, ey, 2.1, Math.sin(Math.PI * p) * 0.8 * ia * pA, i === 1 ? '#fff3c4' : '#ffd35c', ctx, 0.42);
          }
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
    }

    // ── 5×7 픽셀 숫자 폰트 (v3 프리뷰 그대로) ──
    const FONT = {
      '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
      '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
      '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
      '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
      '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
      '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
      '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
      '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
      '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
      '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
      '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
      // ☀️🌙⭐ 상성 유리(WEAK!) 표시용 글자
      'W': ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
      'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
      'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
      'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
      '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
      // 큰 숫자 알파벳 단위용 글자 — . M B T · a~z (1e15 aa · 1e18 ab … az · ba …)
      '.': ['00000', '00000', '00000', '00000', '00000', '00110', '00110'],
      'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
      'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
      'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
      'a': ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
      'b': ['10000', '10000', '10110', '11001', '10001', '10001', '11110'],
      'c': ['00000', '00000', '01110', '10001', '10000', '10001', '01110'],
      'd': ['00001', '00001', '01101', '10011', '10001', '10001', '01111'],
      'e': ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
      'f': ['00110', '01001', '01000', '11100', '01000', '01000', '01000'],
      'g': ['00000', '00000', '01111', '10001', '01111', '00001', '01110'],
      'h': ['10000', '10000', '10110', '11001', '10001', '10001', '10001'],
      'i': ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
      'j': ['00010', '00000', '00110', '00010', '00010', '10010', '01100'],
      'k': ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
      'l': ['01100', '00100', '00100', '00100', '00100', '00100', '01110'],
      'm': ['00000', '00000', '11010', '10101', '10101', '10001', '10001'],
      'n': ['00000', '00000', '10110', '11001', '10001', '10001', '10001'],
      'o': ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
      'p': ['00000', '00000', '11110', '10001', '11110', '10000', '10000'],
      'q': ['00000', '00000', '01111', '10001', '01111', '00001', '00001'],
      'r': ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
      's': ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
      't': ['01000', '01000', '11100', '01000', '01000', '01001', '00110'],
      'u': ['00000', '00000', '10001', '10001', '10001', '10011', '01101'],
      'v': ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
      'w': ['00000', '00000', '10001', '10001', '10101', '10101', '01010'],
      'x': ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
      'y': ['00000', '00000', '10001', '10001', '01111', '00001', '01110'],
      'z': ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
    };
    // 큰 숫자 알파벳 단위 통일 — app.js fmtBig 과 같은 규칙 (<=1,000은 정수 · 1.5K · 12.3M · 2.78B · 1.25T · 1.2aa)
    const BIG_UNITS_R = ['', 'K', 'M', 'B', 'T'];
    function bigSuffixR(step) {
      if (step < 5) return BIG_UNITS_R[step];
      const n = step - 5;
      return String.fromCharCode(97 + Math.floor(n / 26) % 26) + String.fromCharCode(97 + n % 26);
    }
    function fmtBigR(v) {
      let n = Math.abs(+v || 0);
      if (n < 1000) return String(Math.round(n));
      let step = Math.min(5 + 26 * 26 - 1, Math.floor(Math.log10(n) / 3));
      let unit = bigSuffixR(step), val = n / Math.pow(1000, step);
      let s = val.toFixed(2);
      if (parseFloat(s) >= 1000) { step += 1; unit = bigSuffixR(step); val = n / Math.pow(1000, step); s = val.toFixed(2); }
      return s.replace(/\.?0+$/, '') + unit;
    }
    // 🆕 v3.2.4 — 영웅 HP 수치 표기 (app.js fmtHp 와 같은 규칙): 100 이상 소수 1자리(293.3K) · 100 미만 소수 2자리(3.70M)
    function fmtHpR(v) {
      let n = Math.abs(+v || 0);
      if (n < 1000) return String(Math.round(n));
      let step = Math.min(5 + 26 * 26 - 1, Math.floor(Math.log10(n) / 3));
      let val = n / Math.pow(1000, step);
      let s = val.toFixed(val >= 100 ? 1 : 2);
      if (parseFloat(s) >= 1000) { step += 1; val = n / Math.pow(1000, step); s = val.toFixed(val >= 100 ? 1 : 2); }
      return ((+v || 0) < 0 ? '-' : '') + s + bigSuffixR(step);
    }
    const numSpriteCache = {};
    function numSprite(text, kind) {
      const key = kind + '|' + text;
      if (numSpriteCache[key]) return numSpriteCache[key];
      const cw = 5, gap = 1, pad = 1, rows = 7;
      const gw = text.length * cw + (text.length - 1) * gap;
      const w = gw + pad * 2, h = rows + pad * 2;
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      // 🎨 v3.1 데미지 숫자 색 구분 — 평타 흰색(#ffffff) · 치명타 노랑(#facc15) · 스킬 파랑(#38bdf8)
      const cols = {
        hit: { outline: '#0b1030', top: '#ffffff', bot: '#f2f6ff' },
        crit: { outline: '#3a2306', top: '#fde047', bot: '#facc15' },
        gold: { outline: '#3a2306', top: '#fff3ac', bot: '#ffd24d' },
        skill: { outline: '#082244', top: '#7dd3fc', bot: '#38bdf8' },
        ult: { outline: '#082244', top: '#7dd3fc', bot: '#38bdf8' },
        nebula: { outline: '#082244', top: '#7dd3fc', bot: '#38bdf8' },
        g1: { outline: '#082244', top: '#7dd3fc', bot: '#38bdf8' },
        g2: { outline: '#082244', top: '#7dd3fc', bot: '#38bdf8' },
        g3: { outline: '#082244', top: '#7dd3fc', bot: '#38bdf8' },
        g4: { outline: '#082244', top: '#7dd3fc', bot: '#38bdf8' },
        g5: { outline: '#082244', top: '#7dd3fc', bot: '#38bdf8' },
        g6: { outline: '#082244', top: '#7dd3fc', bot: '#38bdf8' },
        weak: { outline: '#4a2600', top: '#fffbe0', bot: '#ffc93c' },   // ☀️🌙⭐ 상성 유리 WEAK!
        dot: { outline: '#4a1200', top: '#fff0c0', bot: '#ff8a3c' },    // ⑪ 화상 도트 (작게)
        heal: { outline: '#0c3a1c', top: '#ffffff', bot: '#7dffa8' },   // ⑯ 별빛 흡혈 회복
        shield: { outline: '#0b2a6a', top: '#ffffff', bot: '#67e8f9' }, // ⑭ 보호막 흡수
        heroDmg: { outline: '#3a0a0a', top: '#ffdada', bot: '#ff4d4d' }, // 🛠️ v3.2 피격 숫자 (영웅이 맞은 피해 — 붉은색)
        time: { outline: '#06321f', top: '#f0fff8', bot: '#7dffc0' },   // ⏱ v3.2.6 보스 처치 시간 보너스 (+8s · 민트빛)
      }[kind] || { outline: '#191642', top: '#fffdf4', bot: '#ffe7a6' };
      numSprite.colsMap = numSprite.colsMap || {}; numSprite.colsMap[kind] = cols;
      g.fillStyle = cols.outline;
      for (let i = 0; i < text.length; i++) {
        const gl = FONT[text[i]]; if (!gl) continue;
        const ox = pad + i * (cw + gap);
        for (let r = 0; r < rows; r++) for (let q = 0; q < cw; q++) if (gl[r][q] === '1') {
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) g.fillRect(ox + q + dx, pad + r + dy, 1, 1);
        }
      }
      for (let i = 0; i < text.length; i++) {
        const gl = FONT[text[i]]; if (!gl) continue;
        const ox = pad + i * (cw + gap);
        for (let r = 0; r < rows; r++) for (let q = 0; q < cw; q++) if (gl[r][q] === '1') {
          g.fillStyle = (r >= 5) ? cols.bot : cols.top;
          g.fillRect(ox + q, pad + r, 1, 1);
        }
      }
      const sp = { c: c, w: w, h: h };
      // ⚡ v3.2.6 — 캔버스 shadowBlur(매 프레임 가우시안 블러) 24곳 제거 → 스프라이트를 처음 만들 때 1회만 굽는 픽셀 링 글로우
      //   · 색·번짐은 기존 shadowColor/shadowBlur 와 같은 계열(파랑·노랑·금빛·초록·빨강·청록)
      //   · 그리기 시엔 drawImage 1회 추가뿐 → 데미지 숫자가 많아도 소프트웨어 블러 병목 0
      const gl = NUM_GLOW[kind];
      if (gl && gl.length) {
        let gp = 1;
        for (let li = 0; li < gl.length; li++) if (gl[li][1] > gp) gp = gl[li][1];
        gp = Math.max(1, Math.min(4, gp | 0));
        const gw = w + gp * 2, gh = h + gp * 2;
        const gc = document.createElement('canvas'); gc.width = gw; gc.height = gh;
        const gx = gc.getContext('2d');
        const gpix = [];
        for (let i = 0; i < text.length; i++) {
          const glf = FONT[text[i]]; if (!glf) continue;
          const ox = pad + i * (cw + gap);
          for (let rr2 = 0; rr2 < rows; rr2++) for (let q = 0; q < cw; q++) if (glf[rr2][q] === '1') gpix.push([ox + q, pad + rr2]);
        }
        for (let li = 0; li < gl.length; li++) {
          const col = gl[li][0], rad = gl[li][1];
          const r1 = rad, r2 = Math.max(1, Math.round(rad * 0.5)), r3 = Math.max(1, Math.round(rad * 0.7));
          const offs = [[r1, 0], [-r1, 0], [0, r1], [0, -r1], [r3, r3], [-r3, r3], [r3, -r3], [-r3, -r3], [r2, 0], [-r2, 0], [0, r2], [0, -r2]];
          gx.fillStyle = col;
          for (let oi = 0; oi < offs.length; oi++) {
            gx.globalAlpha = oi < 4 ? 0.30 : oi < 8 ? 0.20 : 0.42;
            const dxo = offs[oi][0], dyo = offs[oi][1];
            for (let pi = 0; pi < gpix.length; pi++) gx.fillRect(gp + gpix[pi][0] + dxo, gp + gpix[pi][1] + dyo, 1, 1);
          }
        }
        gx.globalAlpha = 1;
        sp.glow = gc; sp.gp = gp;
      }
      numSpriteCache[key] = sp;
      return sp;
    }
    // ⚡ v3.2.6 — 종류별 픽셀 글로우 링 [색, 글리프 px 반경] — 기존 shadowBlur(4~14 × DPR)와 같은 느낌을 스프라이트에 미리 굽는다
    const NUM_GLOW = {
      nebula: [['#38bdf8', 4], ['#bae6fd', 2]],
      crit: [['#facc15', 3]],
      weak: [['#ffd35c', 4]],
      heal: [['#6dff8f', 3]],
      heroDmg: [['#ff3b3b', 3]],
      shield: [['#67e8f9', 3]],
      g5: [['#38bdf8', 4], ['#7dd3fc', 2]],
      g6: [['#38bdf8', 4], ['#bae6fd', 3]],
      g4: [['#38bdf8', 3]],
      ult: [['#38bdf8', 2]], skill: [['#38bdf8', 2]], g1: [['#38bdf8', 2]], g2: [['#38bdf8', 2]], g3: [['#38bdf8', 2]],
      time: [['#6dffb0', 3]],
    };

    // ───────────────────────── 레이아웃 ─────────────────────────
    function resize(cssW, cssH, dpr) {
      W = cssW; H = cssH; DPR = dpr;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      fieldW = Math.min(W, 390);
      fieldLeft = Math.round((W - fieldW) / 2);
      // 발판(지면) 위치 — 2026-12-26 UI 정리 (사용자 "바닥으루 위로 좀다 올려도괜찮으니"): 지면·하단 패널 스택을 위로 lift
      //   · 390×844 525→461(+64) · 430×932 580→516(+64) · 390×760 473→418(+55) · 360×720 448→402(+46) · 실기 360×~600 360→314(+46)
      //   · 760~800 구간에서 46→64 완만 상승 · 아주 낮은 창은 H×0.077 로 상한(상단 HUD 58 · STAGE 80 · 버프칩 238 · WARNING 띠와 충돌 0)
      const lift = Math.round(Math.min(H * 0.077, Math.max(46, Math.min(64, 46 + (H - 740) * (18 / 40)))));
      groundLift = lift;
      groundY = Math.round(Math.min(H * 0.622, H - 240) - lift);
      buildBackground(builtTheme);
    }

    // 스테이지가 속한 테마로 배경을 맞춘다 (바뀔 때만 재빌드 — 매 프레임 비용 0)
    function syncStage(stage) {
      const want = themeIndexForStage(stage);
      if (want !== builtTheme || !skyCanvas) { builtTheme = want; buildBackground(want); }
      return builtTheme;
    }

    let builtTheme = 0;     // 지금 skyCanvas·타일이 만들어진 테마 index
    let ambient = [];       // 테마별 화면 고정 입자 (설원 눈송이 · 화산 불티 · 신전 금가루)

    // 가로 주기 산맥 능선 높이 — pts [[xfrac, 높이px], …] 는 첫 점이 골짜기(경계)라 x=0 과 x=TH 가 이어진다
    function rangeHeightAt(pts, f) {
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        const ax = a[0], bx = (i + 1 === n) ? b[0] + 1 : b[0];
        if (f >= ax && f <= bx) {
          const k = (bx - ax) ? (f - ax) / (bx - ax) : 0;
          return a[1] + (b[1] - a[1]) * k;
        }
      }
      return pts[0][1];
    }
    // 뾰족한 산맥 한 겹 + 봉우리 눈 덮인 정상(snowCol) — hc = hillTile 컨텍스트, baseRow = 기준선(타일 y)
    function drawMountainRange(hc, TH, hillH, baseRow, pts, color, snowCol, capFrac) {
      hc.fillStyle = color;
      hc.beginPath();
      hc.moveTo(0, hillH);
      for (let x = 0; x <= TH; x += 3) {
        hc.lineTo(x, baseRow - rangeHeightAt(pts, (x / TH) % 1));
      }
      hc.lineTo(TH, hillH);
      hc.closePath();
      hc.fill();
      if (!snowCol) return;
      const n = pts.length;
      for (let i = 1; i < n - 1; i++) {
        const p = pts[i], pl = pts[i - 1], pr = pts[i + 1];
        if (!(p[1] > pl[1] && p[1] > pr[1])) continue;   // 봉우리만
        const px = p[0] * TH, ph = p[1];
        const xl = (pl[0] > p[0] ? pl[0] - 1 : pl[0]) * TH, hl = pl[1];
        const xr = (pr[0] < p[0] ? pr[0] + 1 : pr[0]) * TH, hr = pr[1];
        let cap = Math.max(3, Math.min(ph * capFrac, (ph - Math.max(hl, hr)) * 0.5 + 3));
        cap = Math.min(cap, ph - 1.5);
        const tL = Math.min(1, cap / Math.max(0.01, ph - hl)), tR = Math.min(1, cap / Math.max(0.01, ph - hr));
        const xL = px + (xl - px) * tL, xR = px + (xr - px) * tR;
        const yC = baseRow - ph + cap;
        hc.fillStyle = snowCol;
        hc.beginPath();
        hc.moveTo(xL, yC);
        const jag = [0.30, 0.10, 0.34, 0.12, 0.28];
        for (let k = 1; k <= 5; k++) hc.lineTo(xL + (xR - xL) * (k / 6), yC + cap * jag[k - 1]);
        hc.lineTo(xR, yC);
        hc.lineTo(px, baseRow - ph);
        hc.closePath();
        hc.fill();
      }
    }
    // 십자 반짝임 (신전 달 주변)
    function spark4(g, x, y, len, th, col) {
      g.fillStyle = col;
      g.fillRect(x - th / 2, y - len, th, len * 2);
      g.fillRect(x - len, y - th / 2, len * 2, th);
    }
    // 초승달 경로 — 기존 숲의 달 모양(큰 원 − 어긋난 작은 원)과 동일한 호 두 개
    function crescentPath(g, cx, cy, r1, r2, dx, dy) {
      const d = Math.sqrt(dx * dx + dy * dy);
      const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
      const hh = Math.sqrt(Math.max(0, r1 * r1 - a * a));
      const ux = dx / d, uy = dy / d;
      const p1x = cx + a * ux + hh * (-uy), p1y = cy + a * uy + hh * ux;
      const p2x = cx + a * ux - hh * (-uy), p2y = cy + a * uy - hh * ux;
      const c1a = Math.atan2(p1y - cy, p1x - cx), c1b = Math.atan2(p2y - cy, p2x - cx);
      const c2a = Math.atan2(p2y - (cy + dy), p2x - (cx + dx));
      const c2b = Math.atan2(p1y - (cy + dy), p1x - (cx + dx));
      g.beginPath();
      g.arc(cx, cy, r1, c1a, c1b, false);
      g.arc(cx + dx, cy + dy, r2, c2a, c2b, true);
      g.closePath();
    }

    function buildBackground(themeIdx) {
      const ti = (themeIdx == null ? builtTheme : themeIdx) | 0;
      builtTheme = ((ti % 4) + 4) % 4;
      const TK = THEMES[builtTheme].key;
      const rand = mulberry32(20261222);
      const Hd = H - groundY;
      twinkles = []; fireflies = []; ambient = [];

      if (TK === 'forest') {
        // ═════════════════════════════════════════════════════════════════════════
        //  🌲 1~10층 · 별빛 숲 — 기존 황혼 별빛 배경 그대로 (색·별·달·언덕·전나무·풀밭 동일)
        // ═════════════════════════════════════════════════════════════════════════
        // ── 반짝이는 별 (동적·화면 고정) ──
        for (let i = 0; i < 26; i++) {
          twinkles.push({
            x: Math.round(rand() * W), y: Math.round(rand() * (groundY - 120)),
            ph: rand() * TAU, sp: 1.2 + rand() * 2.2, big: rand() < 0.22,
            c: rand() < 0.4 ? '#ffe9a8' : (rand() < 0.5 ? '#bcd4ff' : '#ffffff'),
          });
        }
        // ── 반딧불 (동적·화면 고정) ──
        for (let i = 0; i < 9; i++) {
          fireflies.push({
            x: fieldLeft + 20 + rand() * (fieldW - 40), y: groundY - 30 - rand() * 200,
            r: 18 + rand() * 26, ph: rand() * TAU, sp: 0.35 + rand() * 0.5, amp: 10 + rand() * 16,
          });
        }

        // ════════ 0) 하늘 (고정): 그라데이션 + 별 + 별가루 띠 + 초승달 ════════
        skyCanvas = document.createElement('canvas');
        skyCanvas.width = canvas.width;
        skyCanvas.height = Math.round((groundY + 4) * DPR);
        const s = skyCanvas.getContext('2d');
        s.setTransform(DPR, 0, 0, DPR, 0, 0);
        s.imageSmoothingEnabled = false;

        // ── 하늘: 황혼 별빛 그라데이션 ──
        const sky = s.createLinearGradient(0, 0, 0, groundY);
        sky.addColorStop(0.00, '#080a26');
        sky.addColorStop(0.30, '#141a4e');
        sky.addColorStop(0.56, '#2a2c7e');
        sky.addColorStop(0.76, '#5a4ab2');
        sky.addColorStop(0.90, '#b46fa8');
        sky.addColorStop(1.00, '#ffb088');
        s.fillStyle = sky;
        s.fillRect(0, 0, W, groundY + 4);

        // ── 별 (고정) ──
        for (let i = 0; i < 130; i++) {
          const sx = Math.round(rand() * W);
          const sy = Math.round(Math.pow(rand(), 1.35) * (groundY - 130));
          const a = 0.25 + rand() * 0.6 * (1 - sy / (groundY - 100));
          s.fillStyle = rand() < 0.3 ? 'rgba(255,232,170,' + a.toFixed(2) + ')' : 'rgba(214,228,255,' + a.toFixed(2) + ')';
          const sz = rand() < 0.12 ? 2 : 1;
          s.fillRect(sx, sy, sz, sz);
        }
        // 별가루 띠 (은하수 살짝)
        for (let i = 0; i < 90; i++) {
          const t = rand();
          const sx = Math.round(W * (0.08 + 0.84 * t) + (rand() - 0.5) * 70);
          const sy = Math.round(groundY * (0.62 - 0.42 * t) + (rand() - 0.5) * 46);
          if (sy < 4 || sy > groundY - 140) continue;
          s.fillStyle = 'rgba(200,210,255,' + (0.10 + rand() * 0.16).toFixed(2) + ')';
          s.fillRect(sx, sy, 1, 1);
        }

        // ── 초승달 ──
        //  상단 보스 HUD(#bossHud: top 62px · 높이 ~60px)보다 아래에 두고 오른쪽 균형을 맞춘다.
        //  기존 (mx = fieldRight - 66, my = 104) 은 보스 바 오른쪽 끝과 달이 겹쳤다 → 세로 168px 로 내려 15px+ 여유.
        const mx = fieldLeft + fieldW - 56, my = 168;
        moonX = mx; moonY = my;
        const halo = s.createRadialGradient(mx, my, 4, mx, my, 96);
        halo.addColorStop(0, 'rgba(255,238,180,0.34)');
        halo.addColorStop(0.45, 'rgba(255,220,150,0.12)');
        halo.addColorStop(1, 'rgba(255,220,150,0)');
        s.fillStyle = halo;
        s.fillRect(mx - 100, my - 100, 200, 200);
        // 초승달: 큰 원에서 살짝 어긋난 작은 원을 뺀 모양 (두 원의 교점으로 호를 이어 그린다)
        crescentPath(s, mx, my, 27, 24, 13, -5);
        // 달빛 그라데이션
        const mg = s.createLinearGradient(mx - 27, my - 20, mx + 10, my + 24);
        mg.addColorStop(0, '#fffbe6');
        mg.addColorStop(0.55, '#ffefb4');
        mg.addColorStop(1, '#f3d489');
        s.fillStyle = mg;
        s.fill();

        // ════════ 1) 먼 황혼 언덕 타일 (0.18×) — 가로로 정확히 주기적인 두 겹 능선 ════════
        const TH = TILE.hill, hillH = 84;
        hillTop = groundY - 78;
        hillTile = document.createElement('canvas');
        hillTile.width = Math.round(TH * DPR);
        hillTile.height = Math.round(hillH * DPR);
        const hc = hillTile.getContext('2d');
        hc.setTransform(DPR, 0, 0, DPR, 0, 0);
        hc.imageSmoothingEnabled = false;
        // 능선 y(x) 는 sin(2π·x/TH·k + 위상) 의 합 → x=0 과 x=TH 의 값·기울기가 같아 이음매 0
        function ridge(baseY, amp, color, k1, ph1, k2, ph2) {
          hc.fillStyle = color;
          hc.beginPath();
          hc.moveTo(0, hillH);
          for (let x = 0; x <= TH; x += 3) {
            const a = (x / TH) * TAU;
            const y = baseY - Math.sin(a * k1 + ph1) * amp - Math.sin(a * k2 + ph2) * amp * 0.32;
            hc.lineTo(x, y - hillTop);
          }
          hc.lineTo(TH, hillH);
          hc.closePath();
          hc.fill();
        }
        ridge(groundY - 36, 22, '#3c3488', 1, 0.6, 2, 1.0);
        ridge(groundY - 15, 15, '#272a6a', 2, 2.4, 3, 0.7);

        // ════════ 2) 전나무 실루엣 타일 (0.42×) ════════
        const TP = TILE.pine, pineH = 72;
        pineTop = groundY - 66;
        pineTile = document.createElement('canvas');
        pineTile.width = Math.round(TP * DPR);
        pineTile.height = Math.round(pineH * DPR);
        const pc = pineTile.getContext('2d');
        pc.setTransform(DPR, 0, 0, DPR, 0, 0);
        pc.imageSmoothingEnabled = false;
        function pine(x, baseY, h, color) {
          pc.fillStyle = color;
          for (let i = 0; i < 3; i++) {
            const w = (h * 0.55) * (1 - i * 0.22);
            const y0 = baseY - (h * 0.32) * i;
            pc.beginPath();
            pc.moveTo(x, y0 - h * 0.55);
            pc.lineTo(x - w / 2, y0);
            pc.lineTo(x + w / 2, y0);
            pc.closePath(); pc.fill();
          }
          pc.fillRect(x - 1, baseY - 2, 2, 5);
        }
        // 타일 안에만 나무들이 놓여 경계(0/TP)에는 아무것도 걸치지 않는다 → 이음매 없음
        const pineSpots = [
          [0.050, 26], [0.105, 34], [0.165, 40], [0.225, 28],
          [0.600, 30], [0.665, 38], [0.735, 26], [0.815, 36], [0.895, 40], [0.950, 29],
        ];
        for (let i = 0; i < pineSpots.length; i++) {
          pine(Math.round(TP * pineSpots[i][0]), groundY - 8 - pineTop, pineSpots[i][1], '#1e225c');
        }

        // ════════ 3) 풀밭 바탕 (고정): 그라데이션 + 캐릭터가 서는 흙길 ════════
        groundBase = document.createElement('canvas');
        groundBase.width = canvas.width;
        groundBase.height = Math.round(Hd * DPR);
        const gb = groundBase.getContext('2d');
        gb.setTransform(DPR, 0, 0, DPR, 0, 0);
        gb.imageSmoothingEnabled = false;
        const gr = gb.createLinearGradient(0, 0, 0, Hd);
        gr.addColorStop(0.00, '#4c8a4c');
        gr.addColorStop(0.06, '#356b42');
        gr.addColorStop(0.34, '#214730');
        gr.addColorStop(1.00, '#12261d');
        gb.fillStyle = gr;
        gb.fillRect(0, 0, W, Hd);
        // 캐릭터가 서는 길 (은은하게 밝은 흙길)
        const path = gb.createLinearGradient(0, 16, 0, 96);
        path.addColorStop(0, 'rgba(190,200,140,0)');
        path.addColorStop(0.4, 'rgba(190,200,140,0.10)');
        path.addColorStop(1, 'rgba(190,200,140,0)');
        gb.fillStyle = path;
        gb.fillRect(fieldLeft, 16, fieldW, 80);

        // ════════ 4) 풀밭 디테일 타일 (1.0×): 풀포기 · 별꽃 · 흙길 자국 · 조약돌 ════════
        const TG = TILE.ground;
        groundTile = document.createElement('canvas');
        groundTile.width = Math.round(TG * DPR);
        groundTile.height = Math.round(Hd * DPR);
        const gt = groundTile.getContext('2d');
        gt.setTransform(DPR, 0, 0, DPR, 0, 0);
        gt.imageSmoothingEnabled = false;
        const r2 = mulberry32(2026122301);

        // 풀밭 윗선 하이라이트 (TG=480 은 5·3·32 의 배수 → 물결 패턴이 이음매에서도 그대로 이어진다)
        gt.fillStyle = '#8fd46a';
        for (let x = 0; x < TG; x++) {
          if ((x * 7 + (x >> 2) * 3) % 5 < 2) gt.fillRect(x, 0, 1, 1);
        }
        gt.fillStyle = 'rgba(143,212,106,0.55)';
        for (let x = 2; x < TG; x += 3) gt.fillRect(x, 1, 1, 1);

        // 풀밭 결 (가로 줄기 / 흙 그늘)
        const nLine = Math.round(46 * TG / 390);
        for (let i = 0; i < nLine; i++) {
          const yy = 8 + Math.round(r2() * Math.min(Hd - 10, 150));
          const xx = Math.round(r2() * (TG - 34));
          const len = 6 + Math.round(r2() * 26);
          gt.fillStyle = r2() < 0.5 ? 'rgba(126,196,104,0.16)' : 'rgba(6,18,14,0.22)';
          gt.fillRect(xx, yy, len, 1);
        }

        // 풀포기
        const greens = ['#3f7a44', '#57a04c', '#76c45e', '#2c5c3a'];
        const nTuft = Math.round(110 * TG / 390);
        for (let i = 0; i < nTuft; i++) {
          const gx = 2 + Math.round(r2() * (TG - 6));
          const gy = 4 + Math.round(r2() * Math.min(Hd - 12, 230));
          const dep = (gy - 4) / 200;
          const hgt = 3 + Math.round(r2() * 4 + dep * 2);
          gt.fillStyle = greens[(r2() * greens.length) | 0];
          gt.fillRect(gx, gy, 1, hgt);
          if (r2() < 0.5) gt.fillRect(gx + 2, gy + 1, 1, hgt - 1);
          if (r2() < 0.3) gt.fillRect(gx - 2, gy + 1, 1, hgt - 2);
        }

        // 별꽃 (작게 반짝이는 점)
        const nFlower = Math.round(10 * TG / 390);
        for (let i = 0; i < nFlower; i++) {
          const fx2 = 4 + Math.round(r2() * (TG - 8));
          const fy2 = 14 + Math.round(r2() * 130);
          const gold = r2() < 0.55;
          gt.fillStyle = gold ? '#ffe9a0' : '#e8f4ff';
          gt.fillRect(fx2, fy2, 2, 2);
          gt.fillStyle = gold ? 'rgba(255,214,110,0.55)' : 'rgba(190,225,255,0.55)';
          gt.fillRect(fx2 - 2, fy2, 2, 2); gt.fillRect(fx2 + 2, fy2, 2, 2);
          gt.fillRect(fx2, fy2 - 2, 2, 2); gt.fillRect(fx2, fy2 + 2, 2, 2);
        }

        // 흙길 자국 (1.0× 레이어에서 스크롤이 가장 잘 읽히는 부분 — 16~96px 띠)
        for (let i = 0; i < 14; i++) {
          const dx2 = 6 + Math.round(r2() * (TG - 42));
          const dy2 = 30 + Math.round(r2() * 54);
          const len = 5 + Math.round(r2() * 9);
          gt.fillStyle = 'rgba(226,216,160,0.14)';
          gt.fillRect(dx2, dy2, len, 1);
          gt.fillStyle = 'rgba(8,20,14,0.20)';
          gt.fillRect(dx2 + 1, dy2 + 1, len - 2, 1);
        }
        // 조약돌
        for (let i = 0; i < 26; i++) {
          const px2 = 4 + Math.round(r2() * (TG - 10));
          const py2 = 14 + Math.round(r2() * 110);
          const big = r2() < 0.3;
          gt.fillStyle = r2() < 0.55 ? 'rgba(212,205,160,0.42)' : 'rgba(22,38,28,0.5)';
          gt.fillRect(px2, py2, big ? 3 : 2, big ? 2 : 1);
        }

        // ════════ 5) 지평선 안개 띠 (고정, 언덕·전나무 위 / 풀밭 아래) ════════
        mistCanvas = document.createElement('canvas');
        mistCanvas.width = canvas.width;
        mistCanvas.height = Math.round(52 * DPR);
        const mc = mistCanvas.getContext('2d');
        mc.setTransform(DPR, 0, 0, DPR, 0, 0);
        const mist = mc.createLinearGradient(0, 0, 0, 52);
        mist.addColorStop(0, 'rgba(255,176,136,0)');
        mist.addColorStop(0.7, 'rgba(255,166,150,0.16)');
        mist.addColorStop(1, 'rgba(255,190,160,0.30)');
        mc.fillStyle = mist;
        mc.fillRect(0, 0, W, 52);

      } else if (TK === 'snow') {
        // ═════════════════════════════════════════════════════════════════════════
        //  ❄️ 11~20층 · 달빛 설원 — 얼음 남청 하늘 · 창백한 얼음 보름달 · 눈 덮인 뾰족 산맥 · 서리 낀 전나무 · 눈밭
        // ═════════════════════════════════════════════════════════════════════════
        for (let i = 0; i < 20; i++) {
          twinkles.push({
            x: Math.round(rand() * W), y: Math.round(rand() * (groundY - 150)),
            ph: rand() * TAU, sp: 1.0 + rand() * 2.0, big: rand() < 0.24,
            c: rand() < 0.5 ? '#ffffff' : (rand() < 0.5 ? '#cfe8ff' : '#a9d4ff'),
          });
        }

        skyCanvas = document.createElement('canvas');
        skyCanvas.width = canvas.width;
        skyCanvas.height = Math.round((groundY + 4) * DPR);
        const s = skyCanvas.getContext('2d');
        s.setTransform(DPR, 0, 0, DPR, 0, 0);
        s.imageSmoothingEnabled = false;

        // ── 하늘: 얼음 남청 → 청회색 (아래쪽은 검투가 살 수 있게 남겨 둔다) ──
        const sky = s.createLinearGradient(0, 0, 0, groundY);
        sky.addColorStop(0.00, '#050b20');
        sky.addColorStop(0.26, '#0b1a40');
        sky.addColorStop(0.52, '#143060');
        sky.addColorStop(0.72, '#234a78');
        sky.addColorStop(0.88, '#356288');
        sky.addColorStop(1.00, '#7dafcd');
        s.fillStyle = sky;
        s.fillRect(0, 0, W, groundY + 4);

        // ── 별 110 (얼음빛) ──
        for (let i = 0; i < 110; i++) {
          const sx = Math.round(rand() * W);
          const sy = Math.round(Math.pow(rand(), 1.35) * (groundY - 170));
          const a = 0.22 + rand() * 0.62 * (1 - sy / (groundY - 140));
          s.fillStyle = rand() < 0.45 ? 'rgba(214,236,255,' + a.toFixed(2) + ')' : (rand() < 0.5 ? 'rgba(255,255,255,' + a.toFixed(2) + ')' : 'rgba(170,214,255,' + a.toFixed(2) + ')');
          const sz = rand() < 0.14 ? 2 : 1;
          s.fillRect(sx, sy, sz, sz);
        }
        // ── 얼음 별가루 띠 ──
        for (let i = 0; i < 70; i++) {
          const t = rand();
          const sx = Math.round(W * (0.10 + 0.80 * t) + (rand() - 0.5) * 70);
          const sy = Math.round(groundY * (0.60 - 0.44 * t) + (rand() - 0.5) * 40);
          if (sy < 4 || sy > groundY - 170) continue;
          s.fillStyle = 'rgba(190,228,255,' + (0.08 + rand() * 0.16).toFixed(2) + ')';
          s.fillRect(sx, sy, 1, 1);
        }

        // ── 달: 창백한 얼음 보름달 (위치·반지름은 기존과 동일 — 보스 HUD 아래) ──
        const mx = fieldLeft + fieldW - 56, my = 168;
        moonX = mx; moonY = my;
        const halo = s.createRadialGradient(mx, my, 4, mx, my, 104);
        halo.addColorStop(0, 'rgba(190,230,255,0.42)');
        halo.addColorStop(0.45, 'rgba(150,206,255,0.14)');
        halo.addColorStop(1, 'rgba(150,206,255,0)');
        s.fillStyle = halo;
        s.fillRect(mx - 108, my - 108, 216, 216);
        const mg = s.createRadialGradient(mx - 9, my - 10, 2, mx, my, 26);
        mg.addColorStop(0, '#ffffff');
        mg.addColorStop(0.45, '#e9f5ff');
        mg.addColorStop(0.82, '#b9d8ef');
        mg.addColorStop(1, '#8fb8d8');
        s.fillStyle = mg;
        s.beginPath(); s.arc(mx, my, 25, 0, TAU); s.fill();
        s.fillStyle = 'rgba(120,160,200,0.30)';
        const crater = [[-9, -7, 5], [7, 3, 6], [-2, 10, 3.4], [10, -9, 2.6], [-13, 5, 2.2]];
        for (const [ox, oy, rr] of crater) { s.beginPath(); s.arc(mx + ox, my + oy, rr, 0, TAU); s.fill(); }
        s.fillStyle = 'rgba(255,255,255,0.55)';
        s.beginPath(); s.arc(mx - 10, my - 11, 6.5, 0, TAU); s.fill();
        s.strokeStyle = 'rgba(226,244,255,0.75)'; s.lineWidth = 1.2;
        s.beginPath(); s.arc(mx, my, 25.5, 0, TAU); s.stroke();

        // ════════ 1) 먼 설산 능선 타일 (0.18×) — 뾰족한 두 겹 산맥 + 눈 덮인 정상 ════════
        const TH = TILE.hill, hillH = 84;
        hillTop = groundY - 78;
        hillTile = document.createElement('canvas');
        hillTile.width = Math.round(TH * DPR);
        hillTile.height = Math.round(hillH * DPR);
        const hc = hillTile.getContext('2d');
        hc.setTransform(DPR, 0, 0, DPR, 0, 0);
        hc.imageSmoothingEnabled = false;
        drawMountainRange(hc, TH, hillH, groundY - 26 - hillTop,
          [[0.00, 12], [0.07, 40], [0.14, 21], [0.22, 46], [0.30, 18], [0.38, 34], [0.46, 15], [0.53, 42], [0.61, 17], [0.69, 36], [0.77, 13], [0.85, 38], [0.93, 20], [0.97, 11]],
          '#5d86ae', '#e4f2fb', 0.46);
        drawMountainRange(hc, TH, hillH, groundY - 10 - hillTop,
          [[0.00, 8], [0.07, 22], [0.15, 9], [0.25, 28], [0.34, 11], [0.44, 22], [0.54, 8], [0.64, 26], [0.73, 11], [0.82, 20], [0.91, 9], [0.96, 17]],
          '#34587f', '#c6e0f2', 0.42);

        // ════════ 2) 서리 낀 전나무 실루엣 타일 (0.42×) ════════
        const TP = TILE.pine, pineH = 72;
        pineTop = groundY - 66;
        pineTile = document.createElement('canvas');
        pineTile.width = Math.round(TP * DPR);
        pineTile.height = Math.round(pineH * DPR);
        const pc = pineTile.getContext('2d');
        pc.setTransform(DPR, 0, 0, DPR, 0, 0);
        pc.imageSmoothingEnabled = false;
        function frostedPine(x, baseY, h, color, frostA, frostB) {
          for (let i = 0; i < 3; i++) {
            const w = (h * 0.55) * (1 - i * 0.22);
            const y0 = baseY - (h * 0.32) * i;
            const apexY = y0 - h * 0.55;
            pc.fillStyle = color;
            pc.beginPath(); pc.moveTo(x, apexY); pc.lineTo(x - w / 2, y0); pc.lineTo(x + w / 2, y0); pc.closePath(); pc.fill();
            // 가지 윗부분에 얹힌 서리 눈
            const f = 0.44;
            const fy = apexY + (y0 - apexY) * f;
            pc.fillStyle = i === 2 ? frostB : frostA;
            pc.beginPath(); pc.moveTo(x, apexY); pc.lineTo(x - (w / 2) * f, fy); pc.lineTo(x + (w / 2) * f, fy); pc.closePath(); pc.fill();
          }
          pc.fillStyle = color; pc.fillRect(x - 1, baseY - 2, 2, 5);
        }
        const pineSpots = [
          [0.050, 26], [0.105, 34], [0.165, 40], [0.225, 28],
          [0.600, 30], [0.665, 38], [0.735, 26], [0.815, 36], [0.895, 40], [0.950, 29],
        ];
        for (let i = 0; i < pineSpots.length; i++) {
          frostedPine(Math.round(TP * pineSpots[i][0]), groundY - 8 - pineTop, pineSpots[i][1], '#173a56', '#a8cde3', '#eaf6fd');
        }

        // ════════ 3) 눈밭 바탕 (고정): 푸른 흰빛 눈 + 부드러운 눈언덕 ════════
        groundBase = document.createElement('canvas');
        groundBase.width = canvas.width;
        groundBase.height = Math.round(Hd * DPR);
        const gb = groundBase.getContext('2d');
        gb.setTransform(DPR, 0, 0, DPR, 0, 0);
        gb.imageSmoothingEnabled = false;
        const gr = gb.createLinearGradient(0, 0, 0, Hd);
        gr.addColorStop(0.00, '#eef8ff');
        gr.addColorStop(0.035, '#cfe6f6');
        gr.addColorStop(0.12, '#9cc4e2');
        gr.addColorStop(0.34, '#5f8cb6');
        gr.addColorStop(0.66, '#35587e');
        gr.addColorStop(1.00, '#172c48');
        gb.fillStyle = gr;
        gb.fillRect(0, 0, W, Hd);
        const r3 = mulberry32(2026122401);
        for (let i = 0; i < 10; i++) {
          const cx = r3() * W, w2 = 36 + r3() * 70, cy = 4 + r3() * 9;
          gb.fillStyle = 'rgba(255,255,255,' + (0.24 + r3() * 0.28).toFixed(2) + ')';
          gb.beginPath(); gb.ellipse(cx, cy, w2, 3 + r3() * 4, 0, 0, TAU); gb.fill();
          gb.fillStyle = 'rgba(40,78,118,0.20)';
          gb.beginPath(); gb.ellipse(cx + 6, cy + 5, w2 * 0.9, 2 + r3() * 2, 0, 0, TAU); gb.fill();
        }
        // 캐릭터가 서는 눈길
        const path = gb.createLinearGradient(0, 16, 0, 96);
        path.addColorStop(0, 'rgba(226,244,255,0)');
        path.addColorStop(0.4, 'rgba(226,244,255,0.14)');
        path.addColorStop(1, 'rgba(226,244,255,0)');
        gb.fillStyle = path;
        gb.fillRect(fieldLeft, 16, fieldW, 80);

        // ════════ 4) 눈밭 디테일 타일 (1.0×): 눈 결정 윗선 · 눈결 · 마른 풀포기 · 눈 반짝임 · 얼어붙은 돌 ════════
        const TG = TILE.ground;
        groundTile = document.createElement('canvas');
        groundTile.width = Math.round(TG * DPR);
        groundTile.height = Math.round(Hd * DPR);
        const gt = groundTile.getContext('2d');
        gt.setTransform(DPR, 0, 0, DPR, 0, 0);
        gt.imageSmoothingEnabled = false;
        const r2 = mulberry32(2026122402);

        // 눈 결정 윗선 (흰 하이라이트 → 하늘빛 → 푸른 그늘)
        gt.fillStyle = '#ffffff';
        for (let x = 0; x < TG; x++) if ((x * 7 + (x >> 2) * 3) % 5 < 2) gt.fillRect(x, 0, 1, 1);
        gt.fillStyle = 'rgba(166,214,244,0.78)';
        for (let x = 2; x < TG; x += 3) gt.fillRect(x, 1, 1, 1);
        gt.fillStyle = 'rgba(26,56,92,0.32)';
        for (let x = 1; x < TG; x += 4) gt.fillRect(x, 2, 2, 1);

        // 눈결 줄기 / 드리프트 그늘
        const nLine = Math.round(46 * TG / 390);
        for (let i = 0; i < nLine; i++) {
          const yy = 8 + Math.round(r2() * Math.min(Hd - 10, 150));
          const xx = Math.round(r2() * (TG - 34));
          const len = 6 + Math.round(r2() * 26);
          gt.fillStyle = r2() < 0.5 ? 'rgba(255,255,255,0.24)' : 'rgba(30,60,96,0.24)';
          gt.fillRect(xx, yy, len, 1);
        }

        // 눈 위로 삐져나온 마른 풀포기 (crisp snow/grass tuft line)
        const dGreens = ['#5d84a4', '#7fa6c2', '#cfe6f5', '#3f6186'];
        const nTuft = Math.round(64 * TG / 390);
        for (let i = 0; i < nTuft; i++) {
          const gx = 2 + Math.round(r2() * (TG - 6));
          const gy = 3 + Math.round(r2() * Math.min(Hd - 12, 110));
          const hgt = 3 + Math.round(r2() * 3);
          gt.fillStyle = dGreens[(r2() * dGreens.length) | 0];
          gt.fillRect(gx, gy, 1, hgt);
          if (r2() < 0.55) gt.fillRect(gx + 2, gy + 1, 1, hgt - 1);
          if (r2() < 0.35) gt.fillRect(gx - 2, gy + 1, 1, hgt - 2);
        }

        // 눈 반짝임 (결정)
        const nSpark = Math.round(22 * TG / 390);
        for (let i = 0; i < nSpark; i++) {
          const fx2 = 4 + Math.round(r2() * (TG - 10));
          const fy2 = 5 + Math.round(r2() * 150);
          gt.fillStyle = r2() < 0.5 ? '#ffffff' : '#cfeeff';
          gt.fillRect(fx2, fy2, 2, 2);
          gt.fillStyle = 'rgba(190,230,255,0.5)';
          gt.fillRect(fx2 - 2, fy2 + 1, 1, 1); gt.fillRect(fx2 + 3, fy2 + 1, 1, 1);
        }
        // 얼어붙은 조약돌
        for (let i = 0; i < 20; i++) {
          const px2 = 4 + Math.round(r2() * (TG - 10));
          const py2 = 14 + Math.round(r2() * 110);
          const big = r2() < 0.3;
          gt.fillStyle = r2() < 0.55 ? 'rgba(220,238,250,0.55)' : 'rgba(34,62,96,0.55)';
          gt.fillRect(px2, py2, big ? 3 : 2, big ? 2 : 1);
        }

        // ════════ 5) 지평선 얼음 안개 띠 ════════
        mistCanvas = document.createElement('canvas');
        mistCanvas.width = canvas.width;
        mistCanvas.height = Math.round(52 * DPR);
        const mc = mistCanvas.getContext('2d');
        mc.setTransform(DPR, 0, 0, DPR, 0, 0);
        const mist = mc.createLinearGradient(0, 0, 0, 52);
        mist.addColorStop(0, 'rgba(190,225,255,0)');
        mist.addColorStop(0.7, 'rgba(190,225,255,0.14)');
        mist.addColorStop(1, 'rgba(215,238,255,0.30)');
        mc.fillStyle = mist;
        mc.fillRect(0, 0, W, 52);

        // ── 눈송이 — 🌦️ v3.2.5 날씨 레이어(drawWeather · snow)가 대신 그린다 (작고 부드러운 눈 · 중복 방지)

      } else if (TK === 'volcano') {
        // ═════════════════════════════════════════════════════════════════════════
        //  🌋 21~30층 · 화산 협곡 — 숯빛 검붉음 → 호박빛 하늘 · 따뜻한 초승달 · 칼데라 능선 + 마그마 균열 · 흑요석 첨탑 · 재밭
        // ═════════════════════════════════════════════════════════════════════════
        for (let i = 0; i < 16; i++) {
          twinkles.push({
            x: Math.round(rand() * W), y: Math.round(rand() * (groundY - 190)),
            ph: rand() * TAU, sp: 0.9 + rand() * 1.8, big: rand() < 0.2,
            c: rand() < 0.5 ? '#ffd6a0' : '#ff9a5c',
          });
        }

        skyCanvas = document.createElement('canvas');
        skyCanvas.width = canvas.width;
        skyCanvas.height = Math.round((groundY + 4) * DPR);
        const s = skyCanvas.getContext('2d');
        s.setTransform(DPR, 0, 0, DPR, 0, 0);
        s.imageSmoothingEnabled = false;

        // ── 하늘: 짙은 숯빛 검붉음 → 붉은 화산 → 호박빛 황혼 ──
        const sky = s.createLinearGradient(0, 0, 0, groundY);
        sky.addColorStop(0.00, '#0a0509');
        sky.addColorStop(0.28, '#1b090d');
        sky.addColorStop(0.52, '#34100f');
        sky.addColorStop(0.72, '#6b2214');
        sky.addColorStop(0.88, '#b04018');
        sky.addColorStop(1.00, '#e5812f');
        s.fillStyle = sky;
        s.fillRect(0, 0, W, groundY + 4);

        // ── 잿별 — 드문드문 따뜻한 별 ──
        for (let i = 0; i < 70; i++) {
          const sx = Math.round(rand() * W);
          const sy = Math.round(Math.pow(rand(), 1.5) * (groundY - 210));
          const a = 0.16 + rand() * 0.5 * (1 - sy / (groundY - 180));
          s.fillStyle = rand() < 0.55 ? 'rgba(255,196,120,' + a.toFixed(2) + ')' : 'rgba(255,232,196,' + a.toFixed(2) + ')';
          const sz = rand() < 0.10 ? 2 : 1;
          s.fillRect(sx, sy, sz, sz);
        }
        // ── 연기 구름 띠 (하늘 아래쪽 검붉은 연기) ──
        for (let i = 0; i < 9; i++) {
          const cx = Math.round(rand() * W), cy = Math.round(groundY * (0.40 + rand() * 0.34));
          const rw = 70 + rand() * 90, rh = 12 + rand() * 15;
          const sg = s.createRadialGradient(cx, cy, 2, cx, cy, rw);
          sg.addColorStop(0, 'rgba(22,8,8,' + (0.30 + rand() * 0.18).toFixed(2) + ')');
          sg.addColorStop(1, 'rgba(22,8,8,0)');
          s.save(); s.translate(cx, cy); s.scale(1, rh / rw); s.translate(-cx, -cy);
          s.fillStyle = sg; s.beginPath(); s.arc(cx, cy, rw, 0, TAU); s.fill(); s.restore();
        }

        // ── 달: 따뜻한 호박빛 초승달 (기존 초승달 모양 그대로 · 위치 동일) ──
        const mx = fieldLeft + fieldW - 56, my = 168;
        moonX = mx; moonY = my;
        const halo = s.createRadialGradient(mx, my, 4, mx, my, 104);
        halo.addColorStop(0, 'rgba(255,162,80,0.42)');
        halo.addColorStop(0.45, 'rgba(255,122,48,0.15)');
        halo.addColorStop(1, 'rgba(255,122,48,0)');
        s.fillStyle = halo;
        s.fillRect(mx - 108, my - 108, 216, 216);
        crescentPath(s, mx, my, 27, 24, 13, -5);
        const mg = s.createLinearGradient(mx - 27, my - 20, mx + 10, my + 24);
        mg.addColorStop(0, '#fff3cf');
        mg.addColorStop(0.55, '#ffc46e');
        mg.addColorStop(1, '#f08a3a');
        s.fillStyle = mg;
        s.fill();

        // ════════ 1) 화산 칼데라 능선 타일 (0.18×) — 분화구가 움푹 파인 능선 + 마그마 균열 ════════
        const TH = TILE.hill, hillH = 84;
        hillTop = groundY - 78;
        hillTile = document.createElement('canvas');
        hillTile.width = Math.round(TH * DPR);
        hillTile.height = Math.round(hillH * DPR);
        const hc = hillTile.getContext('2d');
        hc.setTransform(DPR, 0, 0, DPR, 0, 0);
        hc.imageSmoothingEnabled = false;
        const bRow = groundY - 22 - hillTop;
        drawMountainRange(hc, TH, hillH, bRow,
          [[0.00, 14], [0.07, 26], [0.14, 17], [0.21, 31], [0.28, 18], [0.35, 30], [0.41, 44], [0.455, 40], [0.50, 30], [0.545, 41], [0.59, 45], [0.65, 26], [0.72, 33], [0.79, 17], [0.86, 28], [0.93, 16], [0.97, 10]],
          '#4f1e18', null, 0);
        // 분화구 불빛 — 안쪽 용암 이글거리는 웅덩이(작고 또렷) + 은은한 호박빛 무리
        const cX = 0.50 * TH, cY = bRow - 30;
        const cg = hc.createRadialGradient(cX, cY, 2, cX, cY, 30);
        cg.addColorStop(0, 'rgba(255,190,96,0.70)');
        cg.addColorStop(0.38, 'rgba(255,110,40,0.28)');
        cg.addColorStop(1, 'rgba(255,90,30,0)');
        hc.fillStyle = cg;
        hc.beginPath(); hc.ellipse(cX, cY + 1, 26, 12, 0, 0, TAU); hc.fill();
        hc.fillStyle = 'rgba(255,226,150,0.92)';
        hc.beginPath(); hc.ellipse(cX, cY + 2, 11, 3.2, 0, 0, TAU); hc.fill();
        hc.fillStyle = 'rgba(255,140,54,0.92)';
        hc.beginPath(); hc.ellipse(cX - 12, cY + 2, 5, 2.4, 0, 0, TAU); hc.fill();
        hc.beginPath(); hc.ellipse(cX + 12, cY + 2, 5, 2.4, 0, 0, TAU); hc.fill();
        // 마그마 균열 — 분화구에서 사면으로 흐르는 가느다란 균열 (불긋한 테 + 밝은 심)
        function fissure(x0, y0, pts, w) {
          hc.lineJoin = 'round'; hc.lineCap = 'round';
          for (let pass = 0; pass < 2; pass++) {
            hc.strokeStyle = pass === 0 ? 'rgba(255,104,36,0.62)' : 'rgba(255,206,120,0.92)';
            hc.lineWidth = pass === 0 ? w + 1.6 : w * 0.55;
            hc.beginPath(); hc.moveTo(x0, y0);
            for (const [dx, dy] of pts) hc.lineTo(x0 + dx, y0 + dy);
            hc.stroke();
          }
        }
        fissure(cX - 3, cY + 2, [[-4, 8], [-10, 14], [-12, 24], [-18, 32], [-19, 44]], 1.8);
        fissure(cX + 4, cY + 1, [[3, 9], [9, 15], [8, 25], [14, 33], [15, 46]], 1.5);
        fissure(cX + 0.5, cY + 3, [[2, 8], [-1, 16], [2, 24]], 1.2);
        fissure(0.21 * TH, bRow - 22, [[-4, 7], [-6, 13], [-10, 18]], 1.0);
        fissure(0.72 * TH, bRow - 22, [[4, 7], [7, 13], [6, 19]], 1.0);
        // 가까운 흑요석 능선 (앞 능선)
        const fRow = groundY - 8 - hillTop;
        drawMountainRange(hc, TH, hillH, fRow,
          [[0.00, 6], [0.07, 16], [0.14, 7], [0.22, 18], [0.31, 8], [0.39, 13], [0.48, 6], [0.57, 15], [0.65, 7], [0.74, 17], [0.83, 8], [0.91, 14], [0.96, 6]],
          '#3a1714', null, 0);
        fissure(0.22 * TH, fRow - 17, [[-2, 5], [-3, 11], [-1, 15]], 0.9);
        fissure(0.74 * TH, fRow - 16, [[2, 5], [4, 11], [3, 15]], 0.9);

        // ════════ 2) 흑요석 첨탑 실루엣 타일 (0.42×) ════════
        const TP = TILE.pine, pineH = 72;
        pineTop = groundY - 66;
        pineTile = document.createElement('canvas');
        pineTile.width = Math.round(TP * DPR);
        pineTile.height = Math.round(pineH * DPR);
        const pc = pineTile.getContext('2d');
        pc.setTransform(DPR, 0, 0, DPR, 0, 0);
        pc.imageSmoothingEnabled = false;
        function spire(x, baseY, h) {
          const w = Math.max(9, Math.min(17, h * 0.40));
          const tilt = (Math.round(x) % 2 < 1 ? 1 : -1) * Math.max(1, w * 0.16);
          // 몸통 (어두운 흑요석)
          pc.fillStyle = '#150a0d';
          pc.beginPath();
          pc.moveTo(x - w / 2, baseY + 4);
          pc.lineTo(x - w * 0.30, baseY - h * 0.45);
          pc.lineTo(x - w * 0.16 + tilt * 0.4, baseY - h * 0.78);
          pc.lineTo(x + tilt, baseY - h);
          pc.lineTo(x + w * 0.22 + tilt * 0.3, baseY - h * 0.62);
          pc.lineTo(x + w * 0.36, baseY - h * 0.30);
          pc.lineTo(x + w / 2, baseY + 4);
          pc.closePath(); pc.fill();
          // 왼쪽 유리면 하이라이트
          pc.fillStyle = '#2f1b22';
          pc.beginPath();
          pc.moveTo(x - w / 2, baseY + 4);
          pc.lineTo(x - w * 0.30, baseY - h * 0.45);
          pc.lineTo(x - w * 0.16 + tilt * 0.4, baseY - h * 0.78);
          pc.lineTo(x + tilt, baseY - h);
          pc.lineTo(x - w * 0.02, baseY - h * 0.5);
          pc.lineTo(x - w * 0.14, baseY + 4);
          pc.closePath(); pc.fill();
          // 석양을 받는 오른쪽 능선
          pc.strokeStyle = 'rgba(196,84,40,0.72)'; pc.lineWidth = 1;
          pc.beginPath();
          pc.moveTo(x + tilt, baseY - h);
          pc.lineTo(x + w * 0.22 + tilt * 0.3, baseY - h * 0.62);
          pc.lineTo(x + w * 0.36, baseY - h * 0.30);
          pc.lineTo(x + w / 2, baseY + 4);
          pc.stroke();
        }
        const spireSpots = [
          [0.050, 30], [0.105, 42], [0.165, 48], [0.225, 26],
          [0.600, 34], [0.665, 44], [0.735, 30], [0.815, 40], [0.895, 48], [0.950, 32],
        ];
        for (let i = 0; i < spireSpots.length; i++) {
          spire(Math.round(TP * spireSpots[i][0]), groundY - 8 - pineTop, spireSpots[i][1]);
        }

        // ════════ 3) 재밭 바탕 (고정): 따뜻한 잿빛 흙 + 검붉은 그늘 ════════
        groundBase = document.createElement('canvas');
        groundBase.width = canvas.width;
        groundBase.height = Math.round(Hd * DPR);
        const gb = groundBase.getContext('2d');
        gb.setTransform(DPR, 0, 0, DPR, 0, 0);
        gb.imageSmoothingEnabled = false;
        const gr = gb.createLinearGradient(0, 0, 0, Hd);
        gr.addColorStop(0.00, '#9a6248');
        gr.addColorStop(0.04, '#6e4134');
        gr.addColorStop(0.14, '#4a2a26');
        gr.addColorStop(0.36, '#321a1a');
        gr.addColorStop(0.66, '#231214');
        gr.addColorStop(1.00, '#120a0c');
        gb.fillStyle = gr;
        gb.fillRect(0, 0, W, Hd);
        const r3 = mulberry32(2026122403);
        for (let i = 0; i < 10; i++) {
          const cx = r3() * W, w2 = 40 + r3() * 70, cy = 4 + r3() * 10;
          gb.fillStyle = r3() < 0.5 ? 'rgba(255,150,90,0.12)' : 'rgba(8,3,4,0.28)';
          gb.beginPath(); gb.ellipse(cx, cy, w2, 3 + r3() * 4, 0, 0, TAU); gb.fill();
        }
        const path = gb.createLinearGradient(0, 16, 0, 96);
        path.addColorStop(0, 'rgba(255,170,110,0)');
        path.addColorStop(0.4, 'rgba(255,170,110,0.10)');
        path.addColorStop(1, 'rgba(255,170,110,0)');
        gb.fillStyle = path;
        gb.fillRect(fieldLeft, 16, fieldW, 80);

        // ════════ 4) 재밭 디테일 타일 (1.0×): 뜨거운 윗선 · 재결 · 흑요석 파편 · 마그마 균열 · 불티 ════════
        const TG = TILE.ground;
        groundTile = document.createElement('canvas');
        groundTile.width = Math.round(TG * DPR);
        groundTile.height = Math.round(Hd * DPR);
        const gt = groundTile.getContext('2d');
        gt.setTransform(DPR, 0, 0, DPR, 0, 0);
        gt.imageSmoothingEnabled = false;
        const r2 = mulberry32(2026122404);

        // 윗선: 뜨거운 잿빛 하이라이트
        gt.fillStyle = '#ffab66';
        for (let x = 0; x < TG; x++) if ((x * 7 + (x >> 2) * 3) % 5 < 2) gt.fillRect(x, 0, 1, 1);
        gt.fillStyle = 'rgba(255,170,102,0.55)';
        for (let x = 2; x < TG; x += 3) gt.fillRect(x, 1, 1, 1);
        gt.fillStyle = 'rgba(10,5,6,0.45)';
        for (let x = 1; x < TG; x += 4) gt.fillRect(x, 2, 2, 1);

        // 재결 줄기
        const nLine = Math.round(46 * TG / 390);
        for (let i = 0; i < nLine; i++) {
          const yy = 8 + Math.round(r2() * Math.min(Hd - 10, 150));
          const xx = Math.round(r2() * (TG - 34));
          const len = 6 + Math.round(r2() * 26);
          gt.fillStyle = r2() < 0.45 ? 'rgba(255,150,96,0.14)' : 'rgba(8,4,6,0.30)';
          gt.fillRect(xx, yy, len, 1);
        }
        // 흑요석 파편 · 잿빛 자갈
        for (let i = 0; i < 44; i++) {
          const px2 = 4 + Math.round(r2() * (TG - 10));
          const py2 = 8 + Math.round(r2() * 130);
          const big = r2() < 0.3;
          gt.fillStyle = r2() < 0.5 ? 'rgba(14,7,9,0.55)' : 'rgba(150,92,68,0.42)';
          gt.fillRect(px2, py2, big ? 3 : 2, big ? 2 : 1);
        }
        // 마그마 균열 (짧은 지그재그 7줄) + 불티 점
        for (let i = 0; i < 7; i++) {
          let cx = 20 + Math.round(r2() * (TG - 90)), cy = 14 + Math.round(r2() * 90);
          for (let s = 0; s < 4; s++) {
            const nx = cx + 4 + Math.round(r2() * 8), ny = cy + (r2() < 0.5 ? 1 : -1) * (1 + Math.round(r2() * 3));
            gt.strokeStyle = 'rgba(255,104,36,0.46)'; gt.lineWidth = 1.4;
            gt.beginPath(); gt.moveTo(cx, cy); gt.lineTo(nx, ny); gt.stroke();
            gt.strokeStyle = 'rgba(255,196,112,0.85)'; gt.lineWidth = 0.7;
            gt.beginPath(); gt.moveTo(cx, cy); gt.lineTo(nx, ny); gt.stroke();
            cx = nx; cy = ny;
          }
        }
        for (let i = 0; i < 16; i++) {
          const fx2 = 4 + Math.round(r2() * (TG - 8));
          const fy2 = 6 + Math.round(r2() * 120);
          gt.fillStyle = r2() < 0.5 ? '#ffb347' : '#ff7a2a';
          gt.fillRect(fx2, fy2, 2, 1);
        }

        // ════════ 5) 지평선 화산 연기 띠 ════════
        mistCanvas = document.createElement('canvas');
        mistCanvas.width = canvas.width;
        mistCanvas.height = Math.round(52 * DPR);
        const mc = mistCanvas.getContext('2d');
        mc.setTransform(DPR, 0, 0, DPR, 0, 0);
        const mist = mc.createLinearGradient(0, 0, 0, 52);
        mist.addColorStop(0, 'rgba(255,130,60,0)');
        mist.addColorStop(0.55, 'rgba(255,130,60,0.22)');
        mist.addColorStop(1, 'rgba(255,160,80,0.50)');
        mc.fillStyle = mist;
        mc.fillRect(0, 0, W, 52);

        // ── 불티 — 🌦️ v3.2.5 날씨 레이어(drawWeather · ash)가 대신 그린다 (작은 재·불씨 · 중복 방지)

      } else {
        // ═════════════════════════════════════════════════════════════════════════
        //  🏛️ 31~40층 · 별빛 고대 신전 — 남보라→청록→금빛 하늘 · 오로라 · 금백색 보름달
        //  먼 천상 신전 실루엣 + 아치 회랑(0.18×) · 부서진 석주(0.42×) · 대리석 별길(1.0×) · 금가루
        // ═════════════════════════════════════════════════════════════════════════
        for (let i = 0; i < 30; i++) {
          twinkles.push({
            x: Math.round(rand() * W), y: Math.round(rand() * (groundY - 160)),
            ph: rand() * TAU, sp: 1.1 + rand() * 2.2, big: rand() < 0.30,
            c: rand() < 0.36 ? '#ffe9a8' : (rand() < 0.5 ? '#cfe0ff' : '#fff6cf'),
          });
        }

        skyCanvas = document.createElement('canvas');
        skyCanvas.width = canvas.width;
        skyCanvas.height = Math.round((groundY + 4) * DPR);
        const s = skyCanvas.getContext('2d');
        s.setTransform(DPR, 0, 0, DPR, 0, 0);
        s.imageSmoothingEnabled = false;

        // ── 하늘: 깊은 왕실 남보라 → 청록 → 지평선 금빛 ──
        const sky = s.createLinearGradient(0, 0, 0, groundY);
        sky.addColorStop(0.00, '#050620');
        sky.addColorStop(0.26, '#0b0f40');
        sky.addColorStop(0.50, '#111a56');
        sky.addColorStop(0.68, '#0e2a62');
        sky.addColorStop(0.82, '#0f4466');
        sky.addColorStop(0.92, '#125a68');
        sky.addColorStop(1.00, '#3c8672');
        s.fillStyle = sky;
        s.fillRect(0, 0, W, groundY + 4);

        // ── 오로라 리본 3겹 (청록 · 금빛 · 하늘빛) — 하늘 위쪽에만 은은하게 ──
        const ribbonY = function (rb, x) {
          return rb.y + Math.sin(x / W * TAU * rb.k + rb.ph) * rb.amp + Math.sin(x / W * TAU * rb.k * 2.3 + rb.ph * 1.7) * rb.amp * 0.3;
        };
        const ribbons = [
          { y: 74, amp: 15, k: 1.6, ph: 0.4, th: 10, c0: 'rgba(80,232,212,', a: 0.34 },
          { y: 112, amp: 12, k: 2.1, ph: 2.1, th: 8, c0: 'rgba(255,214,120,', a: 0.24 },
          { y: 150, amp: 10, k: 1.4, ph: 4.2, th: 7, c0: 'rgba(96,222,255,', a: 0.18 },
        ];
        s.save();
        s.globalCompositeOperation = 'lighter';    // 더하기 혼합으로 오로라가 탁하지 않고 빛나게
        for (const rb of ribbons) {
          const N = 30, top = [], bot = [];
          for (let i = 0; i <= N; i++) {
            const x = W * i / N, yc = ribbonY(rb, x);
            top.push([x, yc - rb.th / 2]); bot.push([x, yc + rb.th / 2]);
          }
          // 넓고 옅은 번짐 → 좁고 밝은 띠
          for (let pass = 0; pass < 2; pass++) {
            if (pass === 0) {
              const grd = s.createLinearGradient(0, rb.y - rb.amp - rb.th * 3.2, 0, rb.y + rb.amp + rb.th * 3.2);
              grd.addColorStop(0, rb.c0 + '0)');
              grd.addColorStop(0.5, rb.c0 + (rb.a * 0.34).toFixed(3) + ')');
              grd.addColorStop(1, rb.c0 + '0)');
              s.fillStyle = grd;
              s.beginPath(); s.moveTo(top[0][0], top[0][1] - rb.th * 1.6);
              for (let i = 1; i <= N; i++) s.lineTo(top[i][0], top[i][1] - rb.th * 1.6);
              for (let i = N; i >= 0; i--) s.lineTo(bot[i][0], bot[i][1] + rb.th * 1.6);
              s.closePath(); s.fill();
            } else {
              s.fillStyle = rb.c0 + rb.a.toFixed(3) + ')';
              s.beginPath(); s.moveTo(top[0][0], top[0][1]);
              for (let i = 1; i <= N; i++) s.lineTo(top[i][0], top[i][1]);
              for (let i = N; i >= 0; i--) s.lineTo(bot[i][0], bot[i][1]);
              s.closePath(); s.fill();
            }
          }
          // 세로 빛줄기 (오로라 커튼 — 밝기가 불규칙한 가는 줄기)
          for (let i = 0; i < 130; i++) {
            const x = (i + 0.5) / 130 * W, yc = ribbonY(rb, x);
            const aa = rb.a * 0.62 * (0.15 + 0.85 * Math.abs(Math.sin(i * 1.93 + rb.ph * 3.1)));
            s.fillStyle = rb.c0 + aa.toFixed(3) + ')';
            s.fillRect(x, yc - rb.th * 1.1, 1, rb.th * 0.5);
            s.fillRect(x, yc - rb.th * 0.6, 1, rb.th * 1.2);
            s.fillRect(x, yc + rb.th * 0.6, 1, rb.th * 0.5);
          }
        }
        s.restore();

        // ── 별 150 + 십자 별 + 별가루 90 ──
        for (let i = 0; i < 150; i++) {
          const sx = Math.round(rand() * W);
          const sy = Math.round(Math.pow(rand(), 1.3) * (groundY - 150));
          const a = 0.25 + rand() * 0.62 * (1 - sy / (groundY - 120));
          s.fillStyle = rand() < 0.34 ? 'rgba(255,232,170,' + a.toFixed(2) + ')' : (rand() < 0.5 ? 'rgba(214,228,255,' + a.toFixed(2) + ')' : 'rgba(160,236,230,' + a.toFixed(2) + ')');
          const sz = rand() < 0.16 ? 2 : 1;
          s.fillRect(sx, sy, sz, sz);
          if (i % 17 === 0) {
            s.fillStyle = 'rgba(255,244,200,0.75)';
            s.fillRect(sx - 2, sy, 2, 1); s.fillRect(sx + 2, sy, 2, 1); s.fillRect(sx, sy - 2, 1, 2); s.fillRect(sx, sy + 2, 1, 2);
          }
        }
        for (let i = 0; i < 90; i++) {
          const t = rand();
          const sx = Math.round(W * (0.06 + 0.88 * t) + (rand() - 0.5) * 70);
          const sy = Math.round(groundY * (0.64 - 0.46 * t) + (rand() - 0.5) * 44);
          if (sy < 4 || sy > groundY - 150) continue;
          s.fillStyle = rand() < 0.3 ? 'rgba(255,224,150,' + (0.08 + rand() * 0.16).toFixed(2) + ')' : 'rgba(190,216,255,' + (0.08 + rand() * 0.16).toFixed(2) + ')';
          s.fillRect(sx, sy, 1, 1);
        }

        // ── 달: 빛나는 금백색 보름달 (위치·반지름 동일) ──
        const mx = fieldLeft + fieldW - 56, my = 168;
        moonX = mx; moonY = my;
        const halo = s.createRadialGradient(mx, my, 4, mx, my, 110);
        halo.addColorStop(0, 'rgba(255,236,160,0.55)');
        halo.addColorStop(0.40, 'rgba(255,214,120,0.18)');
        halo.addColorStop(1, 'rgba(255,214,120,0)');
        s.fillStyle = halo;
        s.fillRect(mx - 114, my - 114, 228, 228);
        const mg = s.createRadialGradient(mx - 8, my - 9, 2, mx, my, 26);
        mg.addColorStop(0, '#fffef4');
        mg.addColorStop(0.45, '#fff0b8');
        mg.addColorStop(0.82, '#ffd775');
        mg.addColorStop(1, '#e6a83e');
        s.fillStyle = mg;
        s.beginPath(); s.arc(mx, my, 25, 0, TAU); s.fill();
        s.fillStyle = 'rgba(190,124,32,0.28)';
        const crater = [[-8, -6, 4.5], [6, 4, 5.5], [-3, 9, 3], [9, -8, 2.4]];
        for (const [ox, oy, rr] of crater) { s.beginPath(); s.arc(mx + ox, my + oy, rr, 0, TAU); s.fill(); }
        s.strokeStyle = 'rgba(255,246,208,0.85)'; s.lineWidth = 1.2;
        s.beginPath(); s.arc(mx, my, 25.5, 0, TAU); s.stroke();
        // 달 주변 십자 반짝임 4개
        spark4(s, mx, my - 35, 5, 1.6, 'rgba(255,248,210,0.85)');
        spark4(s, mx, my + 35, 5, 1.6, 'rgba(255,248,210,0.85)');
        spark4(s, mx - 35, my, 5, 1.6, 'rgba(255,248,210,0.85)');
        spark4(s, mx + 35, my, 5, 1.6, 'rgba(255,248,210,0.85)');

        // ════════ 1) 먼 천상 신전 + 아치 회랑 타일 (0.18×) ════════
        const TH = TILE.hill, hillH = 84;
        hillTop = groundY - 78;
        hillTile = document.createElement('canvas');
        hillTile.width = Math.round(TH * DPR);
        hillTile.height = Math.round(hillH * DPR);
        const hc = hillTile.getContext('2d');
        hc.setTransform(DPR, 0, 0, DPR, 0, 0);
        hc.imageSmoothingEnabled = false;
        const baseRow = groundY - 12 - hillTop;    // 66
        // ① 먼 천상 신전 실루엣 (연한 남보라)
        hc.fillStyle = '#1b2b66';
        hc.beginPath(); hc.moveTo(0, hillH);
        for (let x = 0; x <= TH; x += 3) {
          const a = (x / TH) * TAU;
          const y = baseRow - 4 - Math.sin(a * 2 + 0.8) * 4 - Math.sin(a * 3 + 2.0) * 2;
          hc.lineTo(x, y);
        }
        hc.lineTo(TH, hillH); hc.closePath(); hc.fill();
        // 신전 A: 계단 + 기둥 6개 + 삼각 박공지붕 + 별
        (function () {
          const x0 = 0.07 * TH, x1 = 0.38 * TH, by = baseRow - 2, colN = 6, colW = 4, colH = 26, roofH = 16;
          const w = x1 - x0, gap = (w - colN * colW) / (colN - 1);
          hc.fillStyle = '#1b2b66';
          hc.fillRect(x0 - 3, by - 4, w + 6, 4);
          hc.fillRect(x0 - 1, by - 7, w + 2, 3);
          for (let i = 0; i < colN; i++) {
            const cx = x0 + i * (colW + gap);
            hc.fillRect(cx, by - 7 - colH, colW, colH);
            hc.fillRect(cx - 1, by - 7 - colH, colW + 2, 2);
            hc.fillRect(cx - 1, by - 9, colW + 2, 2);
          }
          hc.beginPath();
          hc.moveTo(x0 - 5, by - 7 - colH);
          hc.lineTo((x0 + x1) / 2, by - 7 - colH - roofH);
          hc.lineTo(x1 + 5, by - 7 - colH);
          hc.closePath(); hc.fill();
          hc.fillStyle = '#ffe08a';
          hc.fillRect(Math.round((x0 + x1) / 2) - 1, Math.round(by - 7 - colH - roofH) - 5, 2, 2);
        })();
        // 신전 B: 돔 로툰다 + 기둥 8개 + 첨탑 별
        (function () {
          const x0 = 0.57 * TH, x1 = 0.89 * TH, by = baseRow - 2, cx = (x0 + x1) / 2;
          const w = x1 - x0, colN = 8, colW = 3, colH = 20, gap = (w - colN * colW) / (colN - 1);
          hc.fillStyle = '#1b2b66';
          hc.fillRect(x0 - 4, by - 5, w + 8, 5);
          hc.fillRect(x0 - 2, by - 8, w + 4, 3);
          for (let i = 0; i < colN; i++) {
            const x = x0 + i * (colW + gap);
            hc.fillRect(x, by - 8 - colH, colW, colH);
            hc.fillRect(x - 1, by - 8 - colH, colW + 2, 2);
          }
          hc.beginPath();
          hc.moveTo(x0 - 6, by - 8 - colH);
          hc.quadraticCurveTo(cx, by - 8 - colH - 32, x1 + 6, by - 8 - colH);
          hc.closePath(); hc.fill();
          hc.fillRect(Math.round(cx) - 1, Math.round(by - 8 - colH - 37), 2, 9);
          hc.fillStyle = '#ffe08a';
          hc.fillRect(Math.round(cx) - 1, Math.round(by - 8 - colH - 41), 2, 2);
        })();
        // 신전 금빛 창 (기둥 사이 작은 불씨)
        hc.fillStyle = 'rgba(255,224,138,0.85)';
        const winXs = [0.105, 0.16, 0.225, 0.285, 0.345, 0.605, 0.66, 0.72, 0.78, 0.84, 0.885];
        for (const fx of winXs) hc.fillRect(Math.round(fx * TH), baseRow - 17, 2, 3);

        // ② 가까운 아치 회랑 (진한 남보라) — 아치 개구부는 destination-out 으로 뚫어 하늘·먼 신전이 비친다
        hc.save();
        hc.fillStyle = '#0c1740';
        const wallTop = baseRow - 30, wallSill = 5;
        hc.fillRect(0, wallTop, TH, hillH - wallTop);
        hc.fillRect(0, wallTop - 3, TH, 3);
        hc.fillStyle = 'rgba(255,224,150,0.42)';
        hc.fillRect(0, wallTop - 3, TH, 1);
        hc.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 9; i++) {
          const ax = i * 60 + 13, aw = 34, r = aw / 2;
          const aTop = wallTop + 8;
          hc.beginPath();
          hc.moveTo(ax, hillH - wallSill);
          hc.lineTo(ax, aTop + r);
          hc.arc(ax + r, aTop + r, r, Math.PI, 0, false);
          hc.lineTo(ax + aw, hillH - wallSill);
          hc.closePath(); hc.fill();
        }
        hc.restore();

        // ════════ 2) 부서진 석주 타일 (0.42×) — 별빛 룬이 새겨진 고대 기둥 ════════
        const TP = TILE.pine, pineH = 72;
        pineTop = groundY - 66;
        pineTile = document.createElement('canvas');
        pineTile.width = Math.round(TP * DPR);
        pineTile.height = Math.round(pineH * DPR);
        const pc = pineTile.getContext('2d');
        pc.setTransform(DPR, 0, 0, DPR, 0, 0);
        pc.imageSmoothingEnabled = false;
        function pillar(x, baseY, h, broken) {
          const w = 12, x0 = Math.round(x - w / 2), top = Math.round(baseY - 3 - h);
          // 주춧대
          pc.fillStyle = '#1a2250';
          pc.fillRect(x0 - 2, Math.round(baseY - 3), w + 4, 6);
          pc.fillStyle = '#2a3470';
          pc.fillRect(x0 - 2, Math.round(baseY - 3), w + 4, 1);
          // 몸통
          pc.fillStyle = '#3b4680';
          pc.fillRect(x0, top, w, h);
          // 왼쪽 밝은 면 / 오른쪽 그늘 / 가운데 홈
          pc.fillStyle = '#5e6ba8';
          pc.fillRect(x0, top, 3, h);
          pc.fillStyle = '#232c62';
          pc.fillRect(x0 + w - 3, top, 3, h);
          pc.fillStyle = 'rgba(16,22,58,0.55)';
          pc.fillRect(x0 + 6, top, 1, h);
          // 부러진 꼭대기 — 계단식으로 깎아낸 파손
          if (broken) {
            pc.clearRect(x0 + 4, top, w - 4, 3);
            pc.clearRect(x0 + 7, top + 3, w - 7, 3);
            // 깨진 단면 금빛
            pc.fillStyle = 'rgba(255,224,150,0.55)';
            pc.fillRect(x0, top, 4, 1);
          } else {
            // 온전한 머리장식 (주두 + 간판)
            pc.fillStyle = '#2a3470';
            pc.fillRect(x0 - 2, top - 4, w + 4, 4);
            pc.fillStyle = '#6b78b6';
            pc.fillRect(x0 - 2, top - 4, w + 4, 1);
            pc.fillStyle = '#5e6ba8';
            pc.fillRect(x0 - 1, top, 4, 2);
          }
          // 별빛 룬 (금빛 문양)
          const ry = Math.round(top + h * 0.38);
          pc.fillStyle = 'rgba(255,224,138,0.9)';
          pc.fillRect(x0 + 5, ry, 2, 2);
          pc.fillRect(x0 + 4, ry + 3, 4, 1);
          pc.fillRect(x0 + 5, ry + 5, 2, 1);
          // 떨어진 파편 (발치)
          pc.fillStyle = '#2a3470';
          pc.fillRect(x0 + w + 1, Math.round(baseY + 1), 6, 4);
          pc.fillStyle = '#4a56a0';
          pc.fillRect(x0 + w + 1, Math.round(baseY + 1), 6, 1);
          pc.fillStyle = '#232c62';
          pc.fillRect(x0 - 9, Math.round(baseY + 3), 5, 3);
        }
        const pillarSpots = [
          [0.075, 44, 0], [0.19, 30, 1], [0.31, 48, 0], [0.45, 26, 1],
          [0.58, 40, 0], [0.72, 34, 1], [0.85, 46, 0], [0.95, 28, 1],
        ];
        for (let i = 0; i < pillarSpots.length; i++) {
          pillar(TP * pillarSpots[i][0], groundY - 8 - pineTop, pillarSpots[i][1], pillarSpots[i][2] === 1);
        }

        // ════════ 3) 대리석 별길 바탕 (고정): 달빛 받은 대리석 + 은은한 금빛 길 ════════
        groundBase = document.createElement('canvas');
        groundBase.width = canvas.width;
        groundBase.height = Math.round(Hd * DPR);
        const gb = groundBase.getContext('2d');
        gb.setTransform(DPR, 0, 0, DPR, 0, 0);
        gb.imageSmoothingEnabled = false;
        const gr = gb.createLinearGradient(0, 0, 0, Hd);
        gr.addColorStop(0.00, '#aab4e6');
        gr.addColorStop(0.035, '#7e8bc6');
        gr.addColorStop(0.14, '#5662a6');
        gr.addColorStop(0.36, '#3a4584');
        gr.addColorStop(0.70, '#252d64');
        gr.addColorStop(1.00, '#121740');
        gb.fillStyle = gr;
        gb.fillRect(0, 0, W, Hd);
        const path = gb.createLinearGradient(0, 16, 0, 96);
        path.addColorStop(0, 'rgba(255,226,150,0)');
        path.addColorStop(0.4, 'rgba(255,226,150,0.10)');
        path.addColorStop(1, 'rgba(255,226,150,0)');
        gb.fillStyle = path;
        gb.fillRect(fieldLeft, 16, fieldW, 80);

        // ════════ 4) 대리석 별길 디테일 타일 (1.0×): 타일 격자 · 금실 별 상감 · 별가루 · 균열 ════════
        const TG = TILE.ground;
        groundTile = document.createElement('canvas');
        groundTile.width = Math.round(TG * DPR);
        groundTile.height = Math.round(Hd * DPR);
        const gt = groundTile.getContext('2d');
        gt.setTransform(DPR, 0, 0, DPR, 0, 0);
        gt.imageSmoothingEnabled = false;
        const r2 = mulberry32(2026122405);

        // 윗선: 대리석 하이라이트 + 금빛 이음
        gt.fillStyle = '#f4eeff';
        for (let x = 0; x < TG; x++) if ((x * 7 + (x >> 2) * 3) % 5 < 2) gt.fillRect(x, 0, 1, 1);
        gt.fillStyle = 'rgba(255,226,154,0.80)';
        for (let x = 2; x < TG; x += 3) gt.fillRect(x, 1, 1, 1);
        gt.fillStyle = 'rgba(20,26,72,0.42)';
        for (let x = 1; x < TG; x += 4) gt.fillRect(x, 2, 2, 1);

        // 대리석 타일 격자 (가로 줄눈 20·62·120 · 세로 줄눈 60 스태거 — TG=480 은 60의 8배라 이음매 0)
        const rowsY = [20, 62, 120];
        for (const ry of rowsY) {
          gt.fillStyle = 'rgba(230,234,255,0.16)'; gt.fillRect(0, ry, TG, 1);
          gt.fillStyle = 'rgba(10,14,44,0.36)'; gt.fillRect(0, ry + 1, TG, 1);
        }
        for (let k = 0; k < 8; k++) {
          // 0~20: +24 오프셋 · 20~62: 0 · 62~120: +30 · 120~: 0
          gt.fillStyle = 'rgba(230,234,255,0.14)'; gt.fillRect(k * 60 + 24, 0, 1, 20);
          gt.fillStyle = 'rgba(230,234,255,0.14)'; gt.fillRect(k * 60, 20, 1, 42);
          gt.fillStyle = 'rgba(230,234,255,0.14)'; gt.fillRect(k * 60 + 30, 62, 1, 58);
          gt.fillStyle = 'rgba(230,234,255,0.10)'; gt.fillRect(k * 60, 120, 1, Math.min(Hd - 120, 80));
          gt.fillStyle = 'rgba(10,14,44,0.30)';
          gt.fillRect(k * 60 + 24 + 1, 0, 1, 20); gt.fillRect(k * 60 + 1, 20, 1, 42);
          gt.fillRect(k * 60 + 30 + 1, 62, 1, 58); gt.fillRect(k * 60 + 1, 120, 1, Math.min(Hd - 120, 80));
        }
        // 금실 별 상감 (4각 별 — 작게)
        for (let k = 0; k < 8; k++) {
          for (const [sx2, sy2] of [[k * 60 + 54, 40], [k * 60 + 15, 90]]) {
            gt.fillStyle = 'rgba(255,226,150,0.62)';
            gt.fillRect(sx2 - 1, sy2 - 3, 2, 7); gt.fillRect(sx2 - 3, sy2 - 1, 7, 2);
            gt.fillStyle = 'rgba(255,250,224,0.85)'; gt.fillRect(sx2 - 1, sy2 - 1, 2, 2);
          }
        }
        // 대리석 결 (밝은 줄기 / 푸른 그늘)
        const nLine = Math.round(40 * TG / 390);
        for (let i = 0; i < nLine; i++) {
          const yy = 8 + Math.round(r2() * Math.min(Hd - 10, 150));
          const xx = Math.round(r2() * (TG - 34));
          const len = 6 + Math.round(r2() * 22);
          gt.fillStyle = r2() < 0.5 ? 'rgba(230,236,255,0.16)' : 'rgba(14,20,60,0.28)';
          gt.fillRect(xx, yy, len, 1);
        }
        // 별가루 반짝임
        const nSpark = Math.round(20 * TG / 390);
        for (let i = 0; i < nSpark; i++) {
          const fx2 = 4 + Math.round(r2() * (TG - 10));
          const fy2 = 5 + Math.round(r2() * 140);
          gt.fillStyle = r2() < 0.55 ? '#ffe9a0' : '#e8ecff';
          gt.fillRect(fx2, fy2, 2, 2);
          gt.fillStyle = 'rgba(255,224,140,0.45)';
          gt.fillRect(fx2 - 2, fy2 + 1, 1, 1); gt.fillRect(fx2 + 3, fy2 + 1, 1, 1);
        }
        // 오래된 균열
        for (let i = 0; i < 6; i++) {
          let cx = 20 + Math.round(r2() * (TG - 90)), cy = 26 + Math.round(r2() * 90);
          for (let s2 = 0; s2 < 3; s2++) {
            const nx = cx + 5 + Math.round(r2() * 9), ny = cy + (r2() < 0.5 ? 1 : -1) * (1 + Math.round(r2() * 3));
            gt.strokeStyle = 'rgba(8,12,40,0.42)'; gt.lineWidth = 1;
            gt.beginPath(); gt.moveTo(cx, cy); gt.lineTo(nx, ny); gt.stroke();
            cx = nx; cy = ny;
          }
        }

        // ════════ 5) 지평선 청록·금빛 안개 띠 ════════
        mistCanvas = document.createElement('canvas');
        mistCanvas.width = canvas.width;
        mistCanvas.height = Math.round(52 * DPR);
        const mc = mistCanvas.getContext('2d');
        mc.setTransform(DPR, 0, 0, DPR, 0, 0);
        const mist = mc.createLinearGradient(0, 0, 0, 52);
        mist.addColorStop(0, 'rgba(120,220,200,0)');
        mist.addColorStop(0.55, 'rgba(150,230,210,0.16)');
        mist.addColorStop(1, 'rgba(255,226,150,0.40)');
        mc.fillStyle = mist;
        mc.fillRect(0, 0, W, 52);

        // ── 금가루 — 🌦️ v3.2.5 날씨 레이어(drawWeather · dust)가 대신 그린다 (금·청록 별빛가루 · 중복 방지)
      }

      // ════════ 6) 화면 가장자리 비네트 (테마별 색조) ════════
      if (!vignette) vignette = document.createElement('canvas');
      vignette.width = canvas.width; vignette.height = canvas.height;
      const v = vignette.getContext('2d');
      v.setTransform(DPR, 0, 0, DPR, 0, 0);
      v.clearRect(0, 0, W, H);
      const vc = TK === 'forest' ? '4,4,20' : (TK === 'snow' ? '2,8,22' : (TK === 'volcano' ? '10,3,4' : '3,5,24'));
      const va = TK === 'volcano' ? 0.46 : 0.42;
      const vg = v.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.34, W / 2, H * 0.5, Math.max(W, H) * 0.72);
      vg.addColorStop(0, 'rgba(' + vc + ',0)');
      vg.addColorStop(1, 'rgba(' + vc + ',' + va + ')');
      v.fillStyle = vg;
      v.fillRect(0, 0, W, H);
    }

    // 가로 주기 타일을 화면 폭 전체에 깔아 그린다. off = scrollX × 레이어 배율(px).
    //  오프셋을 1/DPR px 단위로 스냅해 픽셀 경계가 타일 경계와 정확히 맞는다 → 이음매 0.
    function drawParallaxTile(tile, T, off, y) {
      const th = tile.height / DPR;
      let o = off % T;
      if (o < 0) o += T;
      o = Math.round(o * DPR) / DPR;
      for (let x = -o; x < W; x += T) ctx.drawImage(tile, x, y, T, th);
    }

    // 🖼️ ZIP(19) 신규 4테마 배경(1024×576 심리스) — 느린 패럴랙스로 무한 가로 스크롤
    //   tileH = groundY(접지선까지 꽉 채움) · tileW = 비율 유지 (390 화면 → 933px 타일 반복)
    //   가독성 조율: 상단 HUD 자리·바닥 경계는 살짝 어둡게, 전투 영역(중앙)은 은은하게만 덮는다 (영웅·몬스터·스킬· 숫자 선명)
    const BG4_SPEED = 0.16;
    const bg4Drawn = { on: false, key: null, tileW: 0, tileH: 0, off: 0, speed: BG4_SPEED, draws: 0 };
    function drawBg4Backdrop(S) {
      const key = THEMES[builtTheme].key;
      const im = img.bg4 && img.bg4[key];
      if (!im || !im.naturalWidth) { bg4Drawn.on = false; return false; }
      const sx = (S && S.scrollX) || 0;
      const tileH = groundY;
      const tileW = Math.round(tileH * im.naturalWidth / im.naturalHeight);
      let off = (sx * BG4_SPEED) % tileW;
      if (off < 0) off += tileW;
      off = Math.round(off * DPR) / DPR;
      ctx.save();
      ctx.imageSmoothingEnabled = true;              // 회화풍 배경은 부드럽게 축소 (픽셀 캐릭터·이펙트와 대비)
      ctx.imageSmoothingQuality = 'high';
      for (let x = -off; x < W; x += tileW) ctx.drawImage(im, x, 0, tileW, tileH + 1);
      ctx.restore();
      const g = ctx.createLinearGradient(0, 0, 0, groundY);
      const dm = key === 'volcano' ? 0.5 : key === 'temple' ? 0.78 : key === 'snow' ? 0.9 : 1.0;   // 테마별 덮기 강도 (화산 배경은 자체가 어두워 덜 덮는다)
      g.addColorStop(0.00, 'rgba(5,7,22,' + (0.46 * dm).toFixed(3) + ')');
      g.addColorStop(0.22, 'rgba(5,7,22,' + (0.20 * dm).toFixed(3) + ')');
      g.addColorStop(0.55, 'rgba(5,7,22,' + (0.10 * dm).toFixed(3) + ')');
      g.addColorStop(0.86, 'rgba(5,7,22,' + (0.16 * dm).toFixed(3) + ')');
      g.addColorStop(1.00, 'rgba(5,7,22,' + (0.50 * dm).toFixed(3) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, groundY);
      bg4Drawn.on = true; bg4Drawn.key = key; bg4Drawn.tileW = tileW; bg4Drawn.tileH = tileH; bg4Drawn.off = +off.toFixed(2); bg4Drawn.draws++; bg4Drawn.dim = dm;
      return true;
    }

    // ── 🏰🖼️ v3.6 — 던전 전투 전용 테마 배경 (2027-01-02) ──
    //   · 던전 전투 중(S.dungeon.on)일 때만 해당 던전의 bg_*.webp(540×960)를 화면 가득 cover 로 그린다
    //     gold=황금 금고(bg_gold) · gem=별빛 광산(bg_mine) · boss=보스 러시(bg_boss) · dust=별빛 가루 성소(bg_shrine)
    //   · 입장 화면(.dg-entry-bg)과 같은 cover 계산 · object-position 50% 44% · 비율 유지 · canvas 비용만 (backdrop-filter 0 · shadowBlur 0)
    //   · 위·아래 가장자리만 아주 옅은 다크 오버레이 → HUD·캐릭터·데미지 숫자 가독성 유지, 한가운데는 거의 그대로
    //   · 던전이 끝나면(S.dungeon=null) 다음 프레임에 바로 원래 메인 배경(drawBg4Backdrop · 스테이지 테마)으로 복구
    const DGN_BG_SRC = { gold: 'assets/dungeon/bg_gold.webp', gem: 'assets/dungeon/bg_mine.webp', boss: 'assets/dungeon/bg_boss.webp', dust: 'assets/dungeon/bg_shrine.webp' };
    const DGN_BG_POS_Y = 0.44;   // .dg-entry-bg 의 object-position 50% 44% 와 동일
    const dgnBgDrawn = { on: false, kind: null, src: null, imgW: 0, imgH: 0, dx: 0, dy: 0, dw: 0, dh: 0, scale: 0, cover: false, draws: 0,
      entered: 0, left: 0, lastKind: null, lastSrc: null, viewW: 0, viewH: 0 };
    function drawDungeonBackdrop(S) {
      const D = (S && S.dungeon && S.dungeon.on) ? S.dungeon : null;
      const kind = D ? D.kind : null;
      const im = (kind && img.dungeonBg) ? img.dungeonBg[kind] : null;
      if (!im || !im.naturalWidth) {
        if (dgnBgDrawn.on) { dgnBgDrawn.on = false; dgnBgDrawn.left++; }
        return false;
      }
      const nw = im.naturalWidth, nh = im.naturalHeight;
      const sc = Math.max(W / nw, H / nh);            // cover — 비율 유지(빈틈 0)
      const dw = nw * sc, dh = nh * sc;
      const dx = (W - dw) * 0.5, dy = (H - dh) * DGN_BG_POS_Y;
      ctx.save();
      ctx.imageSmoothingEnabled = true;               // 픽셀 아트 배경을 부드럽게 축소 (캐릭터·이펙트 픽셀은 그대로)
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(im, dx, dy, dw, dh);
      ctx.restore();
      // 옅은 다크 오버레이 — 상단 HUD / 하단 패널 자리만 살짝, 전투 한가운데는 거의 그대로
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0.00, 'rgba(5,6,18,0.44)');
      g.addColorStop(0.14, 'rgba(5,6,18,0.16)');
      g.addColorStop(0.30, 'rgba(5,6,18,0.04)');
      g.addColorStop(0.62, 'rgba(5,6,18,0.00)');
      g.addColorStop(0.80, 'rgba(5,6,18,0.10)');
      g.addColorStop(1.00, 'rgba(5,6,18,0.46)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (!dgnBgDrawn.on || dgnBgDrawn.kind !== kind) dgnBgDrawn.entered++;
      dgnBgDrawn.on = true; dgnBgDrawn.kind = kind; dgnBgDrawn.src = DGN_BG_SRC[kind] || null; dgnBgDrawn.imgW = nw; dgnBgDrawn.imgH = nh;
      dgnBgDrawn.scale = +sc.toFixed(4); dgnBgDrawn.cover = (dw >= W - 0.01 && dh >= H - 0.01 && Math.abs(dw / dh - nw / nh) < 1e-3);
      dgnBgDrawn.dx = +dx.toFixed(2); dgnBgDrawn.dy = +dy.toFixed(2); dgnBgDrawn.dw = +dw.toFixed(2); dgnBgDrawn.dh = +dh.toFixed(2);
      dgnBgDrawn.draws++; dgnBgDrawn.lastKind = kind; dgnBgDrawn.lastSrc = dgnBgDrawn.src; dgnBgDrawn.viewW = W; dgnBgDrawn.viewH = H;
      bg4Drawn.on = false;   // 던전 배경을 그린 프레임 — 메인 bg4 는 이 프레임에 그리지 않았다
      return true;
    }

    // 배경 그리기: (던전 전투 중이면 던전 전용 테마 배경) → (신규 4테마 배경 이미지가 있으면 그것을 무한 가로 스크롤로 먼저) → 고정 하늘 → 먼 언덕(0.18×) → 전나무(0.42×) → 안개 → 풀밭 바탕 → 풀밭 디테일(1.0×)
    function drawBackground(S) {
      const sx = (S && S.scrollX) || 0;
      if (drawDungeonBackdrop(S)) return;
      if (drawBg4Backdrop(S)) {
        // 🖼️ 신규 배경 뒤에 기존 절차식 풀받·눈밭·용암바닥 접지면과 디테일은 그대로 → 발밑 접지선(groundY) 유지
        ctx.drawImage(groundBase, 0, groundY, W, H - groundY);
        drawParallaxTile(groundTile, TILE.ground, sx * SPEED.ground, groundY);
        // 배경 사진 → 접지면 경계를 부드럽게 (상단 14px 살짝 어둡게 페더)
        const gsb = ctx.createLinearGradient(0, groundY, 0, groundY + 14);
        gsb.addColorStop(0, 'rgba(4,6,18,0.34)');
        gsb.addColorStop(1, 'rgba(4,6,18,0)');
        ctx.fillStyle = gsb;
        ctx.fillRect(0, groundY, W, 14);
        return;
      }
      ctx.drawImage(skyCanvas, 0, 0, W, groundY + 4);
      drawParallaxTile(hillTile, TILE.hill, sx * SPEED.hill, hillTop);
      drawParallaxTile(pineTile, TILE.pine, sx * SPEED.pine, pineTop);
      ctx.drawImage(mistCanvas, 0, groundY - 46, W, 52);
      ctx.drawImage(groundBase, 0, groundY, W, H - groundY);
      drawParallaxTile(groundTile, TILE.ground, sx * SPEED.ground, groundY);
    }

    // ───────────────────────── 이미지 준비 ─────────────────────────
    function loadImage(src) {
      return new Promise(function (res, rej) {
        const im = new Image();
        im.onload = function () { res(im); };
        im.onerror = function () { rej(new Error('image load failed')); };
        im.src = src;
      });
    }

    async function load() {
      const H_ = window.V2.HERO, IMG = window.V2.IMG;
      // 🖼️ ZIP(19) 신규 4테마 배경 4장 (data/pack_bg4.js · WebP q86 인라인) — 없으면 기존 절차식 배경으로 폴백
      img.bg4 = {};
      if (window.V2Bg4) {
        const BG = window.V2Bg4;
        for (const k of (BG.order || ['forest', 'snow', 'volcano', 'temple'])) {
          const e = BG[k];
          if (e && e.src) img.bg4[k] = await loadImage(e.src);
        }
      }
      // 🏰🖼️ v3.6 — 던전 전투 전용 배경 4장 프리로드(assets/dungeon/bg_*.webp · 540×960 · 허브/입장 화면과 같은 파일)
      //   · 로드 실패해도 게임은 그대로 — 그 던전에선 테마의 기존 메인 배경으로 폴백
      img.dungeonBg = {};
      for (const dk of Object.keys(DGN_BG_SRC)) {
        try { img.dungeonBg[dk] = await loadImage(DGN_BG_SRC[dk]); } catch (e) { img.dungeonBg[dk] = null; }
      }
      for (const g of ['male', 'female']) {
        // 통합 v2: 남캐는 걷기·달리기 8프레임(walk_1~8·run_1~8), 여캐는 기존 3프레임 — 성별별 프레임 목록
        const frameList = (H_.framesByG && H_.framesByG[g]) || H_.frames;
        for (const f of frameList) {
          img.hero[g][f] = await loadImage(IMG.hero[g][f]);
        }
      }
      // 💀 ZIP(23) 영웅 사망 6프레임 (남·여 · 210×195 RGBA lossless WebP) — framesByG 와 분리 (손 감싸기·흰 실루엣 패치 대상 아님)
      img.heroDeath = { male: [], female: [] };
      const HD = H_.death || {};
      for (const g of ['male', 'female']) {
        for (const f of (HD.frames || ['death_1', 'death_2', 'death_3', 'death_4', 'death_5', 'death_6'])) {
          const src = IMG.hero[g][f];
          if (src) img.heroDeath[g].push(await loadImage(src));
        }
      }
      // 🤕 ZIP(26) 강한 피격 모션 2프레임 (남·여 · 210×195 RGBA lossless WebP · 빈손) — framesByG 와 분리
      img.heroHurt = { male: [], female: [] };
      const HT_ = H_.hurt || {};
      for (const g of ['male', 'female']) {
        for (const f of (HT_.frames || ['hurt_1', 'hurt_2'])) {
          const src = IMG.hero[g][f];
          if (src) img.heroHurt[g].push(await loadImage(src));
        }
      }
      // 🪄🥇🧙 2026-12-30 ZIP(32) — 스킬 시전 4F (남·여 · 210×195 RGBA · 빈손 · 발 y=189) · 버프/광역/마법 시전 시 cast_1→2→3→4
      img.heroCast = { male: [], female: [] };
      const CT_ = H_.cast || {};
      for (const g of ['male', 'female']) {
        for (const f of (CT_.frames || ['cast_1', 'cast_2', 'cast_3', 'cast_4'])) {
          const src = IMG.hero[g][f];
          if (src) img.heroCast[g].push(await loadImage(src));
        }
      }
      img.sword = await loadImage(IMG.sword);
      // 무기 6등급(2.5× 칼날 연장) — data/weapons.js 의 V2Weapons.LIST[].img 를 전부 미리 디코드
      if (window.V2Weapons && window.V2Weapons.LIST) {
        for (const w of window.V2Weapons.LIST) img.swords[w.id] = await loadImage(w.img);
        if (window.V2Weapons.DEFAULT_EQ && img.swords[window.V2Weapons.DEFAULT_EQ]) img.sword = img.swords[window.V2Weapons.DEFAULT_EQ];
      }
      // v3 검기 FX 3종 (attack3_fx · attack1_fx · attack2_fx — 라이트골드/아이보리 재틴트)
      img.fx = {};
      if (IMG.fx) {
        for (const n of Object.keys(IMG.fx)) img.fx[n] = await loadImage(IMG.fx[n]);
      }
      // 🧹 v2.6 용량 다이어트 — 구 3계열 8F FX(data/skill/* · pack_skill.js)와 은하 쇄도 8F 원화(data/galaxy/fx_* · pack_galaxy.js)
      //   로드 루프 제거: v2.4 fx16 전환 뒤 img.skill.* · img.galaxy.fx 를 그리는 코드가 없다(은하 쇄도는 fx16('galaxy_rush') 8F 스트립으로 재생).
      //   · data/galaxy/icon_<등급>.png 6장은 스킬 아이콘으로 계속 사용 → pack_galaxy.js 에 유지 (스킬 아이콘은 app.js loadSkillIcons 가 it.icon 으로 로드)
      img.galaxy = { fx: {} };
      // ── ZIP(20) 신규 6종 + ZIP(21) 성광 돌진 — 사용자 6/8프레임 투명 픽셀 아트 (data/skill16/ · WebP lossless) ──
      //   🧹 v2.6: 이 중 지금도 스프라이트로 그리는 건 유성우 v2.1 연출의 meteor_shower 6장뿐 (나머지 6종은 fx16 스트립으로 완전 대체 → pack_skill10.js 에서 제거)
      img.skill16 = {};
      const S16_LIST = [['meteor_shower', 6]];
      for (const sp of S16_LIST) {
        const arr16 = [];
        for (let i = 1; i <= sp[1]; i++) arr16.push(await loadImage('data/skill16/fx_' + sp[0] + '_' + i + '.webp'));
        img.skill16[sp[0]] = arr16;
      }
      // ⑮ 달의 약화 머리 위 디버프 마크 — 이미 data/pack_skill10.js 에 인라인된 사용자 도트 icon_moon_weaken(깨진 달 방패 · 96×96)
      img.s16Icon = {};
      try { img.s16Icon.moon_weaken = await loadImage('data/skill16/icon_moon_weaken.png'); } catch (e) { img.s16Icon.moon_weaken = null; }

      // ✨ 2026-12-30 VFX (assets/fx/ · 256×256 WebP) — 🧹 v2.6: 성운 폭발도 fx16('explosion') 으로 그려서
      //   fx_ms_* 6장은 로드·드로우 모두 없음 → 삭제. fx_explosion 1장은 보존 목록이라 파일·로드만 유지.
      img.fx6 = {};
      for (const _n6 of ['fx_explosion']) {
        try { img.fx6[_n6] = await loadImage('assets/fx/' + _n6 + '.webp'); } catch (e) { img.fx6[_n6] = null; }
      }

      // ✨ v2.4 — 16종 스킬 VFX 스프라이트 스트립 (assets/fx16/{id}.webp · 192×192 정사각 셀 · 가로 스트립)
      //   img.fx16[id] = { img: 가로 스트립, frames: 프레임 수, size: 셀 한 변(px) } — 불러오기 실패 시 null(기존 연출 폴백 없이 무해)
      img.fx16 = {};
      for (const _id16 of FX16_IDS) {
        try {
          const _im16 = await loadImage('assets/fx16/' + _id16 + '.webp');
          img.fx16[_id16] = { img: _im16, frames: FX16_META[_id16], size: FX16_CELL };
        } catch (e) { img.fx16[_id16] = null; }
      }
      // ✨ v3.7.3 — pixelfx 시트 3종 (색 + 빛 2장). 빛 시트가 없어도 색 시트만으로 그린다
      for (const _sid of FX16_SHEET_IDS) {
        try {
          const _sm = FX16_SHEET[_sid];
          const _sc = await loadImage('assets/fx16/' + _sid + '.webp');
          let _sl = null;
          try { _sl = await loadImage('assets/fx16/' + _sid + '_light.webp'); } catch (e2) { _sl = null; }
          img.fx16[_sid] = { img: _sc, light: _sl, frames: _sm.frames, cols: _sm.cols, rows: _sm.rows, cw: _sm.cw, ch: _sm.ch, ox: _sm.ox, oy: _sm.oy, fps: _sm.fps, sheet: true };
        } catch (e) { img.fx16[_sid] = null; }
      }

      // ✨ v3.8 — 신규 27종 pixelfx 2레이어 WebP 시트 (data/pack_fx27_<속성>.js data-URL 번들 · 색 + 빛)
      //   · 셀 규격은 window.V2Skills27.FX (data/skills27.js) — w/h = 셀 크기 · ox/oy = 셀 안 효과 원점 · cols×2줄 그리드
      //   · 색 시트가 없으면(null) 그 스킬은 연출 없이 피해·숫자만 나온다 (오류 없음)
      img.fx27 = {};
      if (window.V2Skills27 && window.V2Skills27.LIST) {
        const _pk27 = window.V2PackFx27 || {};   // v3.8 번들(data/pack_fx27_<속성>.js) — data-URL 우선, 없으면 경로 폴백
        for (const _id27 of window.V2Skills27.LIST) {
          const _m27 = window.V2Skills27.fx(_id27);
          const _p27 = _pk27[_id27] || null;
          try {
            const _c27 = await loadImage(_p27 ? _p27.c : ('assets/fx27/' + _id27 + '.webp'));
            let _l27 = null;
            try { _l27 = await loadImage((_p27 && _p27.l) ? _p27.l : ('assets/fx27/' + _id27 + '_light.webp')); } catch (e3) { _l27 = null; }
            img.fx27[_id27] = { img: _c27, light: _l27, frames: _m27.frames, cols: _m27.cols, rows: _m27.rows, cw: _m27.w, ch: _m27.h, ox: _m27.ox, oy: _m27.oy, fps: _m27.fps, sheet: true };
          } catch (e4) { img.fx27[_id27] = null; }
        }
      }

      // ── Step 2: 몬스터 16종 (일반 12 · 보스 4) 불러오기 + 흰색 실루엣 만들기 ──
      const MM = window.V2M;
      img.mon = {};
      for (const id of MM.order) {
        const def = MM.monsters[id];
        const im = await loadImage(def.src);
        img.mon[id] = im;
        const wc = document.createElement('canvas');
        wc.width = def.w; wc.height = def.h;
        const c2 = wc.getContext('2d');
        c2.imageSmoothingEnabled = false;
        c2.drawImage(im, 0, 0);
        c2.globalCompositeOperation = 'source-in';
        c2.fillStyle = '#ffffff';
        c2.fillRect(0, 0, def.w, def.h);
        whiteMon[id] = wc;
      }
      // ── ZIP13~16 ✨ 별빛 가루 성소 96F 골렘 — 걷기·공격·등장(+변환 switch 3종)을 미리 디코드 ──
      //   모두 192×192 · anchorX 96 · footY 188 고정 (걷기 footY 188 · 공격 feet_bottom_y 187+1 = 188 · 등장 feet_y 188)
      //   · 🐉✨ 2026-12-26: ZIP17 4테마 대표 보스(192×192 walk 8F + attack 8F) · ZIP18 일반몹 8종(96×96 walk 4F + attack 4F) 도 같은 경로로 디코드
      img.golem = {}; img.golemSw = {};
      for (const id of MM.order) {
        const a = (MM.monsters[id] && MM.monsters[id].anim) || null;
        const ent = MM.monsters[id] && MM.monsters[id].entrance;
        if (!a && !(ent && ent.src && ent.src.length)) continue;
        img.golem[id] = { walk: [], attack: [], idle: [], entrance: [] };   // 🚶✨ ZIP(31) idle 4F 추가
        for (const k of ['walk', 'attack', 'idle']) {
          const arr = (a && a[k]) || [];
          for (let i = 0; i < arr.length; i++) img.golem[id][k].push(await loadImage(arr[i]));
        }
        // 🎬🔥 ZIP(30) 보스 7종 등장 연출 entrance_1..8 (WebP q85 인라인 · 192×192 RGBA) — def.entrance 우선 (구 anim.entrance 폴백)
        if (ent && ent.src && ent.src.length) {
          img.golem[id].entrance = await Promise.all(ent.src.map(function (u) { return loadImage(u); }));
        } else if (a && a.entrance) {
          for (let i = 0; i < a.entrance.length; i++) img.golem[id].entrance.push(await loadImage(a.entrance[i]));
        }
      }
      const SW = MM.golemSwitch || {};
      for (const k of Object.keys(SW)) {
        img.golemSw[k] = [];
        for (const u of SW[k]) img.golemSw[k].push(await loadImage(u));
      }
      // ── 🐉☠️ ZIP(27) 보스 13종 사망 모션 78F (death_1..6 · WebP q85 인라인 · 왼쪽 보기 · 발바닥 footY 고정) 미리 디코드 ──
      img.death = {};
      for (const id of MM.order) {
        const dd = MM.monsters[id] && MM.monsters[id].death;
        if (!dd || !dd.src || !dd.src.length) continue;
        img.death[id] = await Promise.all(dd.src.map(function (u) { return loadImage(u); }));
      }

      // ── Step 1f: 손 감싸기 패치 만들기 (남/여 × 9프레임) ──
      //  히어로 프레임을 그대로 복사한 뒤, 그립 픽셀(gp[0]+0.5, gp[1]+0.5) 중심 반지름 HAND_WRAP_R
      //  원 밖의 알파를 0으로 지운다. 남는 것은 그 자세의 '그 손' 픽셀 뿐.
      const HW = H_.w, HH = H_.h, R2 = HAND_WRAP_R * HAND_WRAP_R;
      handPatch = { male: {}, female: {} };
      for (const g of ['male', 'female']) {
        const frameList = (H_.framesByG && H_.framesByG[g]) || H_.frames;
        for (const f of frameList) {
          const cv = document.createElement('canvas');
          cv.width = HW; cv.height = HH;
          const cc = cv.getContext('2d');
          cc.imageSmoothingEnabled = false;
          cc.drawImage(img.hero[g][f], 0, 0);
          const gp = H_.grip[g][f];
          const cx = gp[0] + 0.5, cy = gp[1] + 0.5;
          const id = cc.getImageData(0, 0, HW, HH);
          const d = id.data;
          for (let y = 0; y < HH; y++) {
            const dy = y + 0.5 - cy;
            for (let x = 0; x < HW; x++) {
              const dx = x + 0.5 - cx;
              if (dx * dx + dy * dy > R2) d[(y * HW + x) * 4 + 3] = 0;
            }
          }
          cc.putImageData(id, 0, 0);
          handPatch[g][f] = cv;
        }
      }
      // 🐉✨ 영웅 피격 플래시용 흰 실루엣 (히어로 프레임 그대로 — source-in 흰색)
      for (const g of ['male', 'female']) {
        const frameList = (H_.framesByG && H_.framesByG[g]) || H_.frames;
        for (const f of frameList) {
          const cv = document.createElement('canvas'); cv.width = H_.w; cv.height = H_.h;
          const cc = cv.getContext('2d'); cc.imageSmoothingEnabled = false;
          cc.drawImage(img.hero[g][f], 0, 0);
          cc.globalCompositeOperation = 'source-in'; cc.fillStyle = '#ffffff'; cc.fillRect(0, 0, H_.w, H_.h);
          whiteHero[g][f] = cv;
        }
      }
      // 🛠️ v3.2 — 피격 붉은 플래시 실루엣 (피격 시에만 붉게 번쩍 — 평타 흰 플래시와 분리)
      for (const g of ['male', 'female']) {
        const frameList = (H_.framesByG && H_.framesByG[g]) || H_.frames;
        for (const f of frameList) {
          const cv = document.createElement('canvas'); cv.width = H_.w; cv.height = H_.h;
          const cc = cv.getContext('2d'); cc.imageSmoothingEnabled = false;
          cc.drawImage(img.hero[g][f], 0, 0);
          cc.globalCompositeOperation = 'source-in'; cc.fillStyle = '#ff4b4b'; cc.fillRect(0, 0, H_.w, H_.h);
          redHero[g][f] = cv;
        }
      }
      for (const g of ['male', 'female']) {
        const a = img.heroHurt[g] || [];
        for (let i = 0; i < a.length; i++) {
          const cv = document.createElement('canvas'); cv.width = H_.w; cv.height = H_.h;
          const cc = cv.getContext('2d'); cc.imageSmoothingEnabled = false;
          cc.drawImage(a[i], 0, 0);
          cc.globalCompositeOperation = 'source-in'; cc.fillStyle = '#ff4b4b'; cc.fillRect(0, 0, H_.w, H_.h);
          redHeroHurt[g][i] = cv;
        }
      }
      // 🎞️ v3.2 — ZIP(8) 등급별 마스터 스프라이트 5종 × 6등급 (assets/fx_master/*.webp · pack_fxmaster.js 인라인)
      img.fxMaster = {};
      for (const _mk of ['judgement_sword', 'sun_spear', 'meteor_shower', 'galaxy_rush', 'eclipse_slash']) {
        img.fxMaster[_mk] = [];
        for (let _mg = 0; _mg < 6; _mg++) {
          try { img.fxMaster[_mk][_mg] = await loadImage('assets/fx_master/' + _mk + '_g' + _mg + '.webp'); } catch (e) { img.fxMaster[_mk][_mg] = null; }
        }
      }
      // 🤕 ZIP(26) 강한 피격 2F 흰 실루엣 — 같은 하얀 번쩍(0.24s)을 hurt 프레임에도 유지
      for (const g of ['male', 'female']) {
        const a = img.heroHurt[g] || [];
        for (let i = 0; i < a.length; i++) {
          const cv = document.createElement('canvas'); cv.width = H_.w; cv.height = H_.h;
          const cc = cv.getContext('2d'); cc.imageSmoothingEnabled = false;
          cc.drawImage(a[i], 0, 0);
          cc.globalCompositeOperation = 'source-in'; cc.fillStyle = '#ffffff'; cc.fillRect(0, 0, H_.w, H_.h);
          whiteHeroHurt[g][i] = cv;
        }
      }
    }

    // ───────────────────────── 이펙트 스폰/진행 (v3) ─────────────────────────
    function v3cfg() {
      return (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.V3) || null;
    }
    // 몬스터 몸통 기준 burst 앵커 — (mon.x + 1, top + 0.34·ch) · 숫자 기준 mx = mon.x
    function burstAnchor(mon, e) {
      let mx = e && e.x != null ? e.x : 0, by = groundY - 15.36;
      if (mon) {
        const mt = monMetrics(mon);
        const hov = (mon.def && mon.def.hover) || 0;
        mx = mon.x;
        by = mt.top - hov + mt.ch * 0.34;
      }
      return { mx: mx, bx: mx + 1, by: by };
    }

    // 🌌 성운 일격 팝 — 청보라 별 + 시안/바이올렛 스파크 (작고 또렷하게)
    function nebulaBurst(x, y) {
      nebulaPops.push({ x: x, y: y, age: 0, life: 0.30 });
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * TAU + 0.52;
        const sp = 78 + (i % 3) * 30;
        sparks.push({ x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, age: 0, life: 0.17 + 0.05 * (i % 2), trail: 3.0, col: i % 2 ? '#67e8f9' : '#c084fc' });
      }
      for (let i = 0; i < 3; i++) {
        const ang = -Math.PI * (0.22 + 0.56 * i / 2);
        sparks.push({ x: x, y: y, vx: Math.cos(ang) * 120, vy: Math.sin(ang) * 120, age: 0, life: 0.24, trail: 4.0, col: '#ffffff' });
      }
    }

    // ✨ ZIP(11) 별빛 가루 성소 — 구간 돌파 오라 폭발 (촕백 → 금붏 링 3겹 · 방사형 스타버스트 · 크리스탈 별가루 파편 · 바닥 돔 충격파)
    function onDustPhaseBurst(e, mon, S) {
      const mt = mon ? monMetrics(mon) : null;
      const cx = mon ? mon.x + (mon.kx || 0) : ((S.hero.x || 0) + 92);
      const cy = mt ? (mt.top + mt.bottom) * 0.5 : groundY - 86;
      const hh = mt ? mt.ch : 150, ww = mt ? mt.cw : 110;
      const ph = Math.max(1, e.phase | 0);
      // ① 몸 바깥에서 퍼지는 촕백 → 금붏 → 바깥 성진 고리 3겹 (골렘 몸을 가리지 않게 바깥 궤도 중심)
      jRingSpawn(cx, cy, ww * 0.70, hh * 0.62, 0.48, 4.2, '#e8fbff', '#8ef0ff');
      jRingSpawn(cx, cy, ww * 0.56, hh * 0.50, 0.38, 3.4, '#fff6d0', '#ffd35c');
      jRingSpawn(cx, cy, ww * 1.04, hh * 0.96, 0.58, 3.0, '#ffd35c', null);
      // ② 방사형 스타버스트 — 몸 바깥에서 뻗는 촕백 8줄기 + 금붏 8줄기 (짧고 가늘게)
      jBurstSpawn(cx, cy, 8, hh * 0.50, hh * 0.88, 0.42, 1.8, '#8ef0ff', '#e8fbff', ph * 13 + 3, 0.20);
      jBurstSpawn(cx, cy, 8, hh * 0.54, hh * 1.00, 0.46, 1.6, '#ffd35c', '#fff6d0', ph * 17 + 7, 0.58);
      // ③ 크리스탈 별가루 파편(몸 바깥에서 사방으로) + 가슴 중앙의 작은 십자 별
      jShardSpawn(cx, cy, 16, hh * 1.9, ['#bff4ff', '#ffe27a', '#ffffff'], ph * 5 + 11, 200, hh * 0.46);
      jShardSpawn(cx, cy, 10, hh * 1.4, ['#ffe27a', '#fff6d0', '#8ef0ff'], ph * 9 + 3, 170, hh * 0.34);
      jCrossSpawn(cx, cy, Math.max(10, hh * 0.11), '#ffffff');
      // ④ 발밑 반원 오라 돔 (작게)
      jDome.push({ x: cx, y: groundY - 2, r: ww * 0.78, age: 0, life: 0.46, col: '#8ef0ff' });
    }

    // ☀️🌙⭐ 별빛 가루 성소 15초 변신 — 짧은 빛 폭발/오라 (새 골렘 속성 색: 태양 금붏 · 달 은청 · 별 청록·보라)
    const ELEM_FX = {
      sun:  { a: '#fff6d0', b: '#ffd35c', c: '#ff8a3c', shards: ['#fff6d0', '#ffd35c', '#ff9a3c', '#ffffff'] },
      moon: { a: '#f2f8ff', b: '#b8d4ff', c: '#8fb6ff', shards: ['#ffffff', '#dbe9ff', '#8fb6ff', '#b8c8ff'] },
      star: { a: '#d9fbff', b: '#67e8f9', c: '#c084fc', shards: ['#ffffff', '#67e8f9', '#c084fc', '#ff8ad8'] },
    };
    function onDustMorph(e, mon, S) {
      const FX = ELEM_FX[e.to] || ELEM_FX.sun;
      const mt = mon ? monMetrics(mon) : null;
      const cx = mon ? mon.x + (mon.kx || 0) : ((S.hero.x || 0) + 92);
      const cy = mt ? (mt.top + mt.bottom) * 0.5 : groundY - 86;
      const hh = mt ? mt.ch : 150, ww = mt ? mt.cw : 110;
      const sd = (e.seg | 0) * 7 + 3;
      jRingSpawn(cx, cy, ww * 0.62, hh * 0.54, 0.40, 3.8, FX.a, FX.b);
      jRingSpawn(cx, cy, ww * 1.02, hh * 0.94, 0.50, 2.8, FX.b, FX.c);
      jBurstSpawn(cx, cy, 10, hh * 0.46, hh * 0.94, 0.42, 1.8, FX.a, FX.b, sd * 5 + 1, 0.22);
      jBurstSpawn(cx, cy, 8, hh * 0.52, hh * 1.0, 0.44, 1.6, FX.b, FX.c, sd * 7 + 3, 0.6);
      jShardSpawn(cx, cy, 18, hh * 1.8, FX.shards, sd * 3 + 11, 200, hh * 0.44);
      jCrossSpawn(cx, cy, Math.max(10, hh * 0.12), '#ffffff');
      jDome.push({ x: cx, y: groundY - 2, r: ww * 0.76, age: 0, life: 0.44, col: FX.b });
    }

    // ── JUICE MAX — 파티클 스폰 헬퍼 (전부 크리스프 픽셀 · source-over) ──
    function jRingSpawn(x, y, rx, ry, life, w, col, col2) {
      jRings.push({ x: x, y: y, rx: rx, ry: ry, age: 0, life: life || 0.28, w: w || 3, col: col || '#ffffff', col2: col2 || null });
    }
    function jBurstSpawn(x, y, n, r0, r1, life, w, col, col2, seed, rot) {
      jBursts.push({ x: x, y: y, n: n, r0: r0, r1: r1, age: 0, life: life || 0.2, w: w || 2, col: col || '#ffffff', col2: col2 || null, seed: seed || 0, rot: rot || 0 });
    }
    function jDebrisSpawn(x, y, n, sp, rmax, seed, up, grav) {
      const rr = mulberry32(9100 + (seed || 0) * 37 + 11);
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI * (0.14 + 0.72 * rr());
        const s2 = sp * (0.45 + rr() * 0.75);
        jDebris.push({ x: x + (rr() - 0.5) * 14, y: y - rr() * 3, vx: Math.cos(ang) * s2, vy: Math.sin(ang) * s2 - (up || 0), r: 1.6 + rr() * (rmax || 2.4), age: 0, life: 0.30 + rr() * 0.20, col: i % 3, grav: grav || 620 });
      }
    }
    function jShardSpawn(x, y, n, sp, cols, seed, grav, spread) {
      const rr = mulberry32(7300 + (seed || 0) * 53 + 7);
      for (let i = 0; i < n; i++) {
        const ang = rr() * TAU, s2 = sp * (0.35 + rr() * 0.85);
        const d0 = (spread || 0) * (0.18 + rr() * 0.82);   // 초기 방사 분포 — 히트스톱 중에도 한 점에 뭉쳐 하얀 덩어리가 되지 않는다
        jShards.push({ x: x + Math.cos(ang) * d0, y: y + Math.sin(ang) * d0 * 0.82, vx: Math.cos(ang) * s2, vy: Math.sin(ang) * s2 - 18, rot: rr() * TAU, vr: (rr() - 0.5) * 10,
          r: 1.1 + rr() * 1.5, age: 0, life: 0.26 + rr() * 0.30, col: cols[i % cols.length], grav: grav == null ? 140 : grav });
      }
    }
    function jCrossSpawn(x, y, r, col) { jCross.push({ x: x, y: y, r: r, age: 0, life: 0.10, col: col || '#ffffff' }); }

    function onEvents(events, S) {
      const V = v3cfg();
      if (!V) return;
      for (const e of events) {
        const mon = e.m || S.monster;
        // 🎰💥 필드 장비 드랍 — 일반 3.0% · 보스 30% (일반 78% · 희귀 18% · 영웅 4%) · 사냥 화면에선 '작은 반짝임'만 (기둥/번쩍/배너 없음)
        if (e.type === 'drop') {
          const gi = clamp(e.grade | 0, 0, 2);
          const life = gi === 2 ? 1.6 : gi === 1 ? 1.3 : 1.0;
          drops.push({ x: (e.x != null ? e.x : ((S.hero ? S.hero.x : 120) + 30)), grade: gi, cat: e.cat || 'weapon', id: e.id,
            age: 0, life: life, seed: (dropDrawn.total + 1) * 7 + 3,
            col: e.col || (gi === 2 ? '#ddb6ff' : gi === 1 ? '#8ad2ff' : '#e8ecff'), glow: e.glow || '' });
          if (drops.length > 8) drops.shift();
          dropDrawn.total++; dropDrawn.byGrade[gi] = (dropDrawn.byGrade[gi] || 0) + 1;
          dropDrawn.last = { id: e.id, grade: gi, full: e.full || '', boss: !!e.boss, life: life, x: Math.round(drops[drops.length - 1].x), style: 'sparkle' };
          continue;
        }
        // ⑯ 별빛 흡혈 — 방금 때린 적의 위치를 기억해 두었다가 회복 오브의 출발점으로 쓴다
        if ((e.type === 'hit' || e.type === 'skillHit') && e.m && !e.dot) {
          const mmH = monMetrics(e.m);
          lastHitX = e.m.x + (e.m.kx || 0); lastHitY = mmH.top + mmH.ch * 0.42 - ((e.m.def && e.m.def.hover) || 0);
        }
        // ☀️🌙⭐ 성소 60초 종료 — 골렘 폭발 소멸 시작: 원소 색 대형 링 + 파편 + 섬광
        if (e.type === 'dustDeath') {
          const ex = e.x != null ? e.x : ((S.hero.x || 122) + 84);
          const ELC = e.elem === 'moon' ? ['#ffffff', '#bfd4ff', '#9a8bff'] : e.elem === 'star' ? ['#ffffff', '#9ff0ff', '#b8a4ff'] : ['#ffffff', '#ffe27a', '#ff9a3c'];
          jRingSpawn(ex, groundY - 1, 96, 30, 0.50, 5.0, ELC[1], ELC[2]);
          jRingSpawn(ex, groundY - 60, 70, 70, 0.42, 4.0, ELC[0], ELC[1]);
          jBurstSpawn(ex, groundY - 70, 18, 30, 130, 0.46, 2.4, ELC[0], ELC[2], 41, 0.3);
          jShardSpawn(ex, groundY - 64, 18, 170, [ELC[0], ELC[1], ELC[2], '#ffe9a8'], 43, 170, 40);
          jCrossSpawn(ex, groundY - 76, 20, ELC[0]);
          continue;
        }
        // ✨ 별빛 가루 성소 96F 골렘 연출 — 발없는 먼지(미세) · 내려찍기/착지 충격파 · 포효 오라 링 · 충전 글린트 · 🦖🚶 걸어오기 시작/도착
        if (e.type === 'golemStep' || e.type === 'golemSlam' || e.type === 'golemLand' || e.type === 'golemRoar' || e.type === 'golemCharge' || e.type === 'golemApproach' || e.type === 'golemArrive') {
          const txg = e.x != null ? e.x : ((S.hero.x || 122) + 84);
          if (e.type === 'golemStep') {
            jDebrisSpawn(txg - 30, groundY - 2, 2, 24, 2.0, 11 + (e.frame || 0), 18, 520);
            jDebrisSpawn(txg + 26, groundY - 2, 2, 20, 1.8, 23 + (e.frame || 0), 16, 520);
          } else if (e.type === 'golemApproach') {
            // 🦖🚶 먼 자리(spawnX)에서 첫 발을 떼는 순간 — 작은 먼지 퍼프만 살짝 (과하지 않게)
            jDebrisSpawn(txg - 30, groundY - 2, 3, 26, 2.0, 11, 20, 520);
            jDebrisSpawn(txg + 26, groundY - 2, 3, 22, 1.8, 23, 18, 520);
          } else if (e.type === 'golemArrive') {
            // 🦖🚶 먼 곳에서 걸어와 영웅 앞(targetX)에 도착한 순간 — 살짝 넓은 충격파 링 + 먼지 (타격 전 '쿵' 자리표시)
            jRingSpawn(txg, groundY - 1, 60, 18, 0.40, 3.0, '#fff6d8', '#ffd35c');
            jDebrisSpawn(txg - 36, groundY - 2, 4, 44, 2.1, 11 + (e.frame || 0), 24, 540);
            jDebrisSpawn(txg + 30, groundY - 2, 4, 40, 2.0, 23 + (e.frame || 0), 22, 540);
            jCrossSpawn(txg, groundY - 8, 11, '#ffe9a8');
          } else if (e.type === 'golemSlam' || e.type === 'golemLand') {
            const big = e.type === 'golemLand';
            const rx = big ? 122 : 86, ry = big ? 40 : 30;
            jRingSpawn(txg, groundY - 1, rx, ry, big ? 0.52 : 0.42, big ? 5.2 : 4.0, '#fff6d8', '#ffd35c');
            jRingSpawn(txg, groundY - 1, rx * 0.64, ry * 0.60, 0.34, 3.0, '#ffffff', null);
            jDome.push({ x: txg, y: groundY - 2, r: big ? 98 : 72, age: 0, life: big ? 0.46 : 0.36, col: '#ffe27a' });
            jBurstSpawn(txg, groundY - 34, big ? 14 : 10, 22, big ? 106 : 82, 0.4, 2.0, '#fff3c8', '#ffbe6a', 13 + (e.frame || 0), 0.3);
            jDebrisSpawn(txg - 40, groundY - 2, big ? 10 : 6, 70, 2.6, 7 + (e.frame || 0), 46, 640);
            jDebrisSpawn(txg + 34, groundY - 2, big ? 8 : 5, 64, 2.4, 17 + (e.frame || 0), 40, 640);
            jCrossSpawn(txg, groundY - 10, big ? 18 : 12, '#ffffff');
          } else if (e.type === 'golemRoar') {
            jRingSpawn(txg, groundY - 74, 74, 74, 0.46, 4.0, '#fff6d8', '#ffd35c');
            jRingSpawn(txg, groundY - 1, 104, 30, 0.46, 3.4, '#ffd35c', null);
            jBurstSpawn(txg, groundY - 72, 12, 34, 112, 0.44, 2.0, '#ffffff', '#ffd35c', 23, 0.25);
            jShardSpawn(txg, groundY - 70, 12, 150, ['#fff6d0', '#ffd35c', '#ffffff', '#ff9a3c'], 31, 160, 30);
            jCrossSpawn(txg, groundY - 78, 16, '#ffffff');
          } else if (e.type === 'golemCharge') {
            jRingSpawn(txg - 22, groundY - 92, 24, 24, 0.24, 2.2, '#fff6d8', '#ffd35c');
          }
          continue;
        }
        // 🐉✨ 4테마 보스·일반몹 공격 — 테마별 맞춤 VFX (영웅 피격 지점 중심)
        //   · enemyStrike : 임팩트 프레임 — 뿌리 충격(숲) · 서리 파티클(설원) · 용암 폭발(화산) · 별빛 브레스(신전)
        //   · enemyBurst  : 후속 폭발 프레임 (피해 없이 VFX 연장)
        //   · enemyCharge : 발사/내려찍기 직전 예비 글로우 링 · enemyStep : 보조 걸음 쿵 먼지
        if (e.type === 'enemyStrike' || e.type === 'enemyBurst' || e.type === 'enemyCharge' || e.type === 'enemyStep') {
          const hx = e.hx != null ? e.hx : (S.hero.x || 122);
          const mx0 = e.x != null ? e.x : hx + 60;
          const th = e.theme || 'forest', boss = !!e.boss;
          // 🐉📐 보스 확대에 맞춰 맞춤 VFX(링·파편·폭발)도 비례 보정 — k *= 배율/기본배율(상한 2.2)
          let k = boss ? 1 : 0.5;
          if (boss) {
            const b0 = BOSS_BASE_SCALE[e.id] || 0;
            const sc0 = (e.scale != null ? +e.scale : ((window.V2M.stageScales || {})[e.id] || b0)) || b0;
            if (b0 > 0) k *= Math.min(2.2, sc0 / b0);
          }
          vfxKDrawn.last = { type: e.type, id: e.id || null, boss: boss, k: +k.toFixed(3), scale: e.scale != null ? +(+e.scale).toFixed(3) : null, base: BOSS_BASE_SCALE[e.id] || null };
          if (k > vfxKDrawn.maxK) vfxKDrawn.maxK = +k.toFixed(3);
          if (vfxKDrawn.log.length < 240) vfxKDrawn.log.push(vfxKDrawn.last);
          const skin = 1 + (v3KillSeed++);
          if (e.type === 'enemyStrike' && e.absorbed > 0) {
            // ⑭ 불굴의 보호막 — 흡수한 피해를 청록 숫자로 + 보호막 링
            nums.push({ x: hx + 4, y: groundY - 132, vx: -2, rise: 14, age: 0, life: 0.58, text: fmtBigR(e.absorbed), kind: 'shield' });   // 🛠️ v3.2.7 — HP 라벨 위 별도 레인(겹침 0)
            jRingSpawn(hx, groundY - 42, 34, 22, 0.24, 2.6, '#a5f3fc', '#0ea5e9');
          }
          if (e.type === 'enemyStrike' && e.heroHit && e.dmg > 0) {
            // 🛠️ v3.2 피격 숫자 — 영웅이 맞은 피해를 붉은 숫자로 (머리 위 오른쪽)
            // 🛠️ v3.2.7 — 피격 숫자는 용사 HP 라벨(HP 293.3K / 293.3K · groundY-93 위) 위 레인(groundY-112)에서 떠오른다 — 라벨·HP바와 겹침 0
            nums.push({ x: hx + 16, y: groundY - 112, vx: 7, rise: 15, age: 0, life: 0.56, text: '-' + fmtBigR(e.dmg), kind: 'heroDmg' });
          }
          if (e.type === 'enemyStep') {
            jDebrisSpawn(mx0 - 14 * k, groundY - 2, 2, 24, 1.8, skin, 16, 520);
            jDebrisSpawn(mx0 + 14 * k, groundY - 2, 2, 20, 1.6, skin + 3, 14, 520);
          } else if (e.type === 'enemyCharge') {
            const ccol = th === 'snow' ? '#bfeaff' : th === 'volcano' ? '#ffb35c' : th === 'temple' ? '#cfd4ff' : '#b6f28a';
            jRingSpawn(mx0, groundY - 40 * k, 26 * k + 8, 26 * k + 8, 0.24, 2.2, ccol, null);
          } else if (e.type === 'enemyStrike') {
            if (th === 'forest') {
              // 🌲 초록 뿌리 충격 — 땅에서 솟는 뿌리/잎 조각 + 초록 링 + 흙먼지
              jRingSpawn(hx, groundY - 1, 54 * k + 18, 16 * k + 7, 0.38, 3.2, '#d7ffb0', '#7ee06a');
              jRingSpawn(hx, groundY - 1, 30 * k + 10, 9 * k + 4, 0.28, 2.2, '#f2ffe0', null);
              jShardSpawn(hx, groundY - 22, Math.round(9 * k) + 2, 130 * k + 40, ['#9be27a', '#5fbf4a', '#e8ffd0', '#3c7d34'], skin, 220, 46);
              jDebrisSpawn(hx - 16 * k, groundY - 2, Math.round(5 * k) + 1, 52 * k + 18, 2.2, skin + 3, 26, 560);
              jDebrisSpawn(hx + 14 * k, groundY - 2, Math.round(4 * k) + 1, 46 * k + 16, 2.0, skin + 5, 24, 560);
              jCrossSpawn(hx, groundY - 12, boss ? 14 : 8, '#eaffd2');
            } else if (th === 'snow') {
              // ❄️ 얼음 브레스/서리 파티클 — 청백 링 + 얼음 조각 + 서리 안개
              jRingSpawn(hx + 4, groundY - 26, 44 * k + 14, 30 * k + 10, 0.42, 3.0, '#e8f7ff', '#8ed2ff');
              jBurstSpawn(hx + 4, groundY - 28, Math.round(6 * k) + 2, 14, 46 * k + 14, 0.36, 1.8, '#f2fbff', '#9fdcff', skin, 0.5);
              jShardSpawn(hx + 8, groundY - 30, Math.round(10 * k) + 3, 140 * k + 36, ['#ffffff', '#bfeaff', '#7fc9ff', '#dff6ff'], skin, 190, 52);
              jCrossSpawn(hx + 3, groundY - 26, boss ? 15 : 8, '#ffffff');
            } else if (th === 'volcano') {
              // 🌋 용암 폭발 — 주황-빨강 폭발 + 불티 + 지면 링
              jRingSpawn(hx, groundY - 1, 62 * k + 18, 18 * k + 8, 0.42, 3.8, '#ffe0a0', '#ff6a2a');
              jBurstSpawn(hx, groundY - 20, Math.round(10 * k) + 3, 18, 74 * k + 22, 0.40, 2.2, '#fff1b8', '#ff7a2a', skin, 0.35);
              jDebrisSpawn(hx - 20 * k, groundY - 2, Math.round(6 * k) + 2, 64 * k + 20, 2.6, skin + 5, 44, 620);
              jDebrisSpawn(hx + 18 * k, groundY - 2, Math.round(5 * k) + 1, 58 * k + 18, 2.4, skin + 9, 40, 620);
              for (let i = 0; i < Math.round(7 * k) + 2; i++) {
                const ang = -Math.PI * (0.12 + 0.76 * hash(skin + i, 3.7));
                const sp = 60 + hash(skin + i, 8.1) * 120 * k;
                sparks.push({ x: hx + (hash(skin + i, 2.2) - 0.5) * 28, y: groundY - 14 - hash(skin + i, 5.5) * 26, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, age: 0, life: 0.22 + 0.14 * hash(skin + i, 1.3), trail: 3.2, col: i % 2 ? '#ffb347' : '#ff6a2a' });
              }
              jCrossSpawn(hx, groundY - 14, boss ? 15 : 8, '#ffe9a8');
            } else {
              // 🏛️ 별빛 브레스 — 보라-청 별가루 + 링 + 글로우
              jRingSpawn(hx + 4, groundY - 26, 46 * k + 14, 32 * k + 10, 0.42, 3.0, '#f0e8ff', '#8fb4ff');
              jBurstSpawn(hx + 3, groundY - 28, Math.round(7 * k) + 2, 16, 50 * k + 14, 0.36, 2.0, '#ffffff', '#b8a4ff', skin, 0.45);
              jShardSpawn(hx + 6, groundY - 30, Math.round(10 * k) + 3, 140 * k + 36, ['#ffffff', '#bfd4ff', '#9a8bff', '#7fe6ff', '#ffe9a8'], skin, 170, 56);
              jCrossSpawn(hx + 3, groundY - 26, boss ? 15 : 8, '#fff4c8');
            }
          } else if (e.type === 'enemyBurst') {
            if (th === 'snow') {
              jRingSpawn(hx + 6, groundY - 24, 54 * k + 16, 34 * k + 10, 0.40, 3.2, '#ffffff', '#9fdcff');
              jShardSpawn(hx + 8, groundY - 28, Math.round(12 * k) + 3, 170 * k + 40, ['#ffffff', '#bfeaff', '#7fc9ff'], skin, 180, 60);
              jBurstSpawn(hx + 4, groundY - 28, Math.round(8 * k) + 2, 18, 62 * k + 16, 0.38, 2.0, '#ffffff', '#bfeaff', skin, 0.4);
            } else if (th === 'volcano') {
              jRingSpawn(hx, groundY - 1, 78 * k + 20, 22 * k + 8, 0.44, 4.2, '#fff1b8', '#ff5a1a');
              jBurstSpawn(hx, groundY - 22, Math.round(14 * k) + 4, 20, 92 * k + 24, 0.42, 2.4, '#fff3b0', '#ff6a1a', skin, 0.3);
              jDebrisSpawn(hx - 26 * k, groundY - 2, Math.round(8 * k) + 2, 80 * k + 24, 3.0, skin + 7, 54, 640);
              jDebrisSpawn(hx + 22 * k, groundY - 2, Math.round(7 * k) + 2, 72 * k + 22, 2.8, skin + 11, 48, 640);
              jCrossSpawn(hx, groundY - 16, boss ? 18 : 9, '#ffffff');
            } else if (th === 'forest') {
              jRingSpawn(hx, groundY - 1, 68 * k + 18, 20 * k + 8, 0.40, 3.6, '#e8ffd0', '#7ee06a');
              jShardSpawn(hx, groundY - 24, Math.round(11 * k) + 3, 160 * k + 40, ['#9be27a', '#5fbf4a', '#e8ffd0', '#3c7d34'], skin, 210, 52);
              jCrossSpawn(hx, groundY - 14, boss ? 16 : 8, '#f2ffe0');
            } else {
              jRingSpawn(hx + 4, groundY - 26, 58 * k + 16, 36 * k + 10, 0.40, 3.2, '#ffffff', '#b8a4ff');
              jShardSpawn(hx + 6, groundY - 30, Math.round(12 * k) + 3, 170 * k + 40, ['#ffffff', '#bfd4ff', '#9a8bff', '#7fe6ff', '#ffe9a8'], skin, 160, 60);
              jCrossSpawn(hx + 3, groundY - 26, boss ? 17 : 8, '#fff4c8');
            }
          }
          continue;
        }
        if (e.type === 'hit') {
          const kind = e.kind || 1;
          const geo = V.GEO[(e.gender || S.gender) + ':' + e.seq] || { dir: [0.7, 0.7], blade: 90, prev: 90 };
          const a = burstAnchor(mon, e);
          const dx = geo.dir[0], dy = geo.dir[1];
          const rnd = mulberry32(1000 + (v3HitSeed++) * 31 + kind * 7);
          const isThrust = (e.seq === 'thrust');                       // v6 3타 발도식 앞찌르기
          const TF = V.THRUST_FLASH || { lineY: 26, cx: 14 };
          const py = groundY - TF.lineY;                               // 검날 수평선 y (코일·돌진 모두 90° — 실제 그립 y≈499)
          const SL = (V.SLASH && V.SLASH[kind]) || null;               // v6 슬레이어식 베기 아크 설정
          const ax = (e.x != null ? e.x : a.mx) + ((mon && mon.kx) || 0) * 0.5;   // 넉백 절반만 따라가는 앵커
          if (SL) {
            // 0S) v7 순백 초승달 대원호 — 1타 ) · 2타 고공→저공 링 · 3타 270° 대원호 (drawV3World 가 그린다)
            const mt = mon ? monMetrics(mon) : null;
            const sc = mt ? clamp(mt.ch / 64, 1.0, 1.25) : 1;
            slashes.push({ kind: kind, x: ax, hx: (S.hero.x || 0) + (S.hero.lungeX || 0), sc: sc, age: 0,
                           dur: SL.ticks * 0.02 });
          }
          // 2) 십자 글린트 — v7 초승달은 3타를 큰 8각 별(6.4px)로, 1·2타는 작게(4.2px)
          glints.push({ x: a.bx, y: isThrust ? py : a.by,
                        r: SL ? (kind === 3 ? 6.4 : 4.2) : (isThrust ? 7.0 : 5.0), age: 0, dur: 0.07, big: kind === 3 });
          // 2J) JUICE MAX — 접촉점 크리스프 픽셀 임팩트 십자 별 + 3타 수평 타원 충격파 링
          jCrossSpawn(isThrust ? ax + 14 : ax, isThrust ? py : a.by, kind === 3 ? 15 : 10, kind === 3 ? '#ffe9a8' : '#ffffff');
          if (kind === 3) jRingSpawn(ax + 8, py, 14, 7, 0.24, 2.6, '#ffffff', '#ffd76a');
          else if (kind === 2) jRingSpawn(ax, a.by + 4, 9, 6, 0.16, 2.0, '#ddf2ff', null);
          // 3S) 흰 마이크로 스파크 4/4/5개 — 그림(⌒↘ · J · ⟶)의 바깥 엣지 지점을 따라 짧게 튄다
          if (SL) {
            const CN = kind === 3 ? 12 : (SL.sparks || 4) * 2;   // JUICE MAX: 1·2타 2× 스프레이 · 3타 12개
            const hxS = (S.hero.x || 0) + (S.hero.lungeX || 0);
            const mtS = mon ? monMetrics(mon) : null;
            const sc = mtS ? clamp(mtS.ch / 64, 1.0, 1.25) : 1;
            const SPTS = SL.sparkPts || [[26, -30], [40, -52], [30, -78]];
            for (let i = 0; i < CN; i++) {
              const q0 = SPTS[i % SPTS.length];
              const px = hxS + q0[0] * sc, py0 = groundY + q0[1] * sc;
              const ang = SL.style === 'arrow' ? (-0.6 + i * 0.42) : ((i / CN) * TAU + kind * 0.9);
              const sp = SL.style === 'arrow' ? (70 + (i % 4) * 24) : (52 + (i % 3) * 26);
              sparks.push({ x: px, y: py0, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 14,
                            age: 0, life: 0.13 + (i % 3) * 0.025, trail: 2.4 + (i % 2) * 0.8, col: '#ffffff' });
            }
          }
          // 3) 방향성 스파크 — (v7 초승달에선 위 3S 로 대체) 관통은 6개 · 그 외 3개
          const n = SL ? 0 : (isThrust ? 6 : 3);
          for (let i = 0; i < n; i++) {
            const ang = isThrust ? ((rnd() - 0.5) * 26) : ((rnd() - 0.5) * 40);
            const ca = Math.cos(ang * RAD), sa = Math.sin(ang * RAD);
            const sp = isThrust ? (130 + rnd() * 100) : (80 + rnd() * 60);
            const sdx = isThrust ? 1 : dx, sdy = isThrust ? 0 : dy;
            sparks.push({
              x: a.bx + (rnd() - 0.5) * 4 + (isThrust ? 2 : 0), y: (isThrust ? py : a.by) + (rnd() - 0.5) * (isThrust ? 8 : 4),
              vx: (sdx * ca - sdy * sa) * sp, vy: (sdx * sa + sdy * ca) * sp,
              age: 0, life: 0.10 + rnd() * 0.07, trail: (isThrust ? 3.6 : 2.8) + rnd() * 2.4,
              col: (i % 3 === 0) ? '#ffffff' : (kind === 3 ? '#ffd96a' : '#fff3c8'),
            });
          }
          // 4) 고스트 블레이드 2장 — 명중 프레임 첫 3틱 (2타는 V3.NO_GHOST 로 끔 — 실제 검 1자루 + J 초승달 1장만)
          if (e.frame && e.seq && !(V.NO_GHOST && V.NO_GHOST[kind])) ghosts.push({ g: e.gender || S.gender, seq: e.seq, frame: e.frame, age: 0 });
          // 5) 관통 니들 버스트 (3타 전용) — 몬스터 몸을 가로지르는 넓은 발도 라인
          if (isThrust && TF.ticks > 0) pierce.push({ x: ax + (TF.cx != null ? TF.cx : 14), y: py, age: 0 });
          // 6) 픽셀 데미지 숫자 — 3타 피니시는 골드 크리티컬 팝 (실제 치명타도 크리티컬 스타일)
          //    🌌 성운 일격(e.nebula)은 청보라 발광 + 별 팝으로 한 단계 위 연출
          const isNeb = !!e.nebula;
          const isCrit = (kind === 3) || !!e.crit || isNeb;
          if (isNeb) nebulaBurst(a.bx, a.by);
          nums.push({
            x: a.mx + 16, y: (isThrust ? py - 8 : a.by) - 2 - (isCrit ? 4 : 0), vx: 5, rise: isNeb ? 18 : (isCrit ? 12 : 10),
            age: 0, life: isNeb ? 0.82 : (isCrit ? 0.62 : 0.52), text: fmtBigR(e.dmg), kind: isNeb ? 'nebula' : (isCrit ? 'crit' : 'hit'), owner: e.m || mon,
          });
          // 7) 묵직한 대검 — 발밑 픽셀 먼지 퍼프 (앞으로 런지 & 3타 발도 찌르기에서 크게)
          const lxN = S.hero.lungeX || 0;
          const bx0 = S.hero.x + lxN;
          const drnd = mulberry32(3000 + (v3DustSeed++) * 17 + kind * 5);
          const nD = kind === 3 ? 18 : 10;
          for (let i = 0; i < nD; i++) {
            const back = kind === 3 ? (drnd() < 0.72 ? 1 : -0.6) : (drnd() < 0.78 ? 1 : -0.5);
            const sp = kind === 3 ? (26 + drnd() * 70) : (14 + drnd() * 38);
            dusts.push({
              x: bx0 - 6 + drnd() * 13, y: groundY - 1.5 - drnd() * 5,
              vx: -back * sp + (kind === 3 ? 14 : 4), vy: -(14 + drnd() * (kind === 3 ? 46 : 26)),
              r: (kind === 3 ? 2.4 : 1.9) + drnd() * (kind === 3 ? 2.2 : 1.5),
              age: 0, life: (kind === 3 ? 0.28 : 0.22) + drnd() * 0.12, col: i % 3,
            });
          }
          // JUICE MAX — 픽셀 돌·흙 파편 (3타는 지면 플룸처럼 더 많이 · 뒤로 튄다)
          jDebrisSpawn(bx0 + 2, groundY - 1, kind === 3 ? 9 : 3, kind === 3 ? 170 : 90, kind === 3 ? 3.4 : 2.2, v3DustSeed + kind * 7, kind === 3 ? 40 : 10, 640);
        } else if (e.type === 'kill') {
          // 🛠️ v3.2.7 (#4) — 처치 순간 그 몬스터에게 귀속(owner)된 데미지 숫자는 0.1초 안에 빠르게 페이드아웃 + 위로 쓸어 올려
          //   새로 스폰/전진한 다음 몬스터의 몸·HP 위에 남아 보이지 않는다 (처치 타격의 숫자는 짧게 반짝하고 사라짐)
          if (e.m) {
            for (let ni = nums.length - 1; ni >= 0; ni--) {
              const nn = nums[ni];
              if (nn.owner === e.m && /dmg|crit|nebula|weak|hit|g\d|ult|dot/.test(nn.kind || '')) {
                nn.life = Math.min(nn.life, nn.age + 0.10);
                nn.rise = (nn.rise || 10) + 18;
                nn.fast = true;
              }
            }
          }
          const a = burstAnchor(mon, e);
          const rnd = mulberry32(2000 + (v3KillSeed++) * 13);
          for (let i = 0; i < 5; i++) {
            const ang = -Math.PI * (0.20 + 0.60 * rnd());
            const sp = 55 + rnd() * 70;
            coins.push({
              x: a.mx + (rnd() - 0.5) * 30, y: a.by - 15 - rnd() * 9,
              vx: Math.cos(ang) * sp * 1.5, vy: Math.sin(ang) * sp - 30,
              rot: rnd() * TAU, vr: 7 + rnd() * 7, age: 0, life: 0.55 + rnd() * 0.12,
            });
          }
          // 🧹 v3.7.2 — 몬스터 머리 위 큰 '+1.8K' 골드·EXP 월드 플로팅 제거 (사용자 지시)
          //   → 골드·EXP 획득은 화면 오른쪽 작은 미니 로그(#gainFeed · app.js noteGainFeed)가 위로 올라가며 표시한다
          //   · 데미지·피격·회복 등 다른 숫자는 그대로 유지
        } else if (e.type === 'dungeonTime') {
          // ⏱ v3.2.6 — 보스 러시·별빛 광산: 보스 격파 보너스 시간 — 화면 가운데 민트빛 '+8s' 픽셀 숫자가 떠오르고 영웅 둘레로 링이 퍼진다
          const bt = Math.round((e.bonus || 0) * 10) / 10;
          const ftx = S.field ? (S.field.left + S.field.w * 0.5) : 195;
          const fty = (S.field && S.field.groundY ? S.field.groundY : groundY) - 156;
          nums.push({ x: ftx, y: fty, vx: 0, rise: 30, age: 0, life: 1.05, text: '+' + (bt % 1 === 0 ? String(bt) : bt.toFixed(1)) + 's', kind: 'time' });
          jRingSpawn(S.hero.x, groundY - 46, 26, 44, 0.34, 2.6, '#d9ffee', '#6dffb0');
        } else if (e.type === 'dustPhase') {
          // ✨ 별빛 가루 성소 — 구간 돌파(×2, ×3 …) 순간 거대 골렘 둘레로 촕백/금붏 오라 폭발
          onDustPhaseBurst(e, mon, S);
        } else if (e.type === 'dustMorph') {
          // ☀️🌙⭐ 15초 변신 — 새 골렘 속성 색의 짧은 빛 폭발/오라
          onDustMorph(e, mon, S);
        } else if (e.type === 'shieldOn') {
          // ⑭ 불굴의 보호막 켜짐 — 황금 돔 1→4F + 지면 링
          shieldFx.active = true; shieldFx.onAge = 0; shieldFx.offAge = 9; shieldFx.broken = false;
          jRingSpawn(S.hero.x, groundY - 1, 30, 18, 0.34, 2.8, '#fff3c4', '#ffd35c');
          jBurstSpawn(S.hero.x, groundY - 44, 10, 10, 46, 0.30, 2.0, '#ffd35c', '#ffffff', 7, 0.0);
        } else if (e.type === 'shieldOff') {
          // ⑭ 보호막 해제(시간 만료 5→6F 분홍 섬광 / 깨짐 파편)
          shieldFx.active = false; shieldFx.offAge = 0; shieldFx.broken = !!e.broken;
          if (e.broken) jShardSpawn(S.hero.x, groundY - 44, 12, 150, ['#ffffff', '#ffb7d5', '#ffd35c'], 9, 180, 30);
          else jRingSpawn(S.hero.x, groundY - 44, 26, 42, 0.30, 2.2, '#ffd7e8', '#ff9ac7');
        } else if (e.type === 'lifesteal') {
          // ⑯ 별빛 흡혈 — 맞은 적 → 영웅으로 날아오는 별빛 오브(회복 궤적) + 머리 위 하트 발광 + 초록 회복 숫자
          leechFx.age = 0; leechFx.x = S.hero.x;
          const fm0 = S.monsters && S.monsters[0];
          let srcX = lastHitX, srcY = lastHitY;
          if (srcX == null || srcX < fieldLeft - 4 || srcX > fieldLeft + fieldW + 4) {
            if (fm0) { const mmL = monMetrics(fm0); srcX = fm0.x + (fm0.kx || 0); srcY = mmL.top + mmL.ch * 0.42 - ((fm0.def && fm0.def.hover) || 0); }
            else { srcX = S.hero.x + 70; srcY = groundY - 46; }
          }
          leechFx.srcX = srcX; leechFx.srcY = srcY;
          if (e.gain > 0) nums.push({ x: S.hero.x + 30, y: groundY - 124, vx: 2, rise: 26, age: 0, life: 0.62, text: '+' + fmtBigR(e.gain), kind: 'heal' });
          for (let i = 0; i < 5; i++) { const ang = -Math.PI * (0.15 + 0.7 * hash(i + (S.hero.x || 0), 3.1)); skStars.push({ x: S.hero.x + (hash(i, 1.7) - 0.5) * 22, y: groundY - 44, vx: Math.cos(ang) * 40, vy: Math.sin(ang) * 60, age: 0, life: 0.34, r: 2.6, col: i % 2 ? '#ff6f9c' : '#7cf5ff' }); }
        } else if (e.type === 'debuff') {
          // ⑪ 화상 불티 · ⑫ 받는 피해 증가 보랏 링
          if (e.debuff === 'burn') {
            for (let i = 0; i < 3; i++) skStars.push({ x: (e.x || 0) + (hash(i, 2.9) - 0.5) * 16, y: groundY - 40 - hash(i, 5.1) * 26, vx: 0, vy: -40 - hash(i, 7.3) * 30, age: 0, life: 0.3, r: 2.4, col: i % 2 ? '#ffb347' : '#ff6a2a' });
          } else if (e.debuff === 'vuln') {
            jRingSpawn(e.x, groundY - 1, 14, 26, 0.28, 2.2, '#b79bff', '#7cf5ff');
          }
        } else if (e.type === 'weakenCast') {
          // ⑮ 달의 약화 — 실제 약화된 적(최대 12마리) 위치 기억 → 머리 위 '깨지는 방패' 위치
          if (skFx) skFx.wxs = (e.targets || []).map(function (q) { return q.x; });
        } else if (e.type === 'skillCast') {
          onSkillCast(e, S);
        } else if (e.type === 'skillEnd') {
          if (skFx && skFx.id === e.id) skFx.ended = true;
        } else if (e.type === 'skillFx') {
          onSkillFx(e, S);
        } else if (e.type === 's27BuffOn' || e.type === 's27Pulse' || e.type === 'phoenixRevive') {
          // ✨ v3.8 — 신규 27종 BUFF_CD 발동(영웅 위 오라) · PASSIVE 주기 펄스 · 불사조 부활을 열 위에서 한 번 재생
          s27PulseSpawn(e, S);
        } else if (e.type === 'hitCast') {
          // HIT 타입 자동 발동 — 별도 연출 없음 (스킬 자체 skFx.s27 가 시트를 그림)
        } else if (e.type === 'skillHit') {
          onSkillHit(e, S);
        }
      }
    }

    // 수명/물리 진행 — 새 이벤트 스폰 전에 불러 새 이펙트는 age 0(첫 프레임 가득)으로 그려진다
    function v3Advance(dt, S) {
      if (!(dt > 0)) return;
      const V = v3cfg();
      for (let i = drops.length - 1; i >= 0; i--) { drops[i].age += dt; if (drops[i].age >= drops[i].life) drops.splice(i, 1); }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.age += dt;
        if (s.age >= s.life) { sparks.splice(i, 1); continue; }
        s.x += s.vx * dt; s.y += s.vy * dt;
        const d = Math.pow(0.84, dt / 0.01);
        s.vx *= d; s.vy *= d;
      }
      for (let i = cuts.length - 1; i >= 0; i--) { cuts[i].age += dt; if (cuts[i].age >= cuts[i].dur) cuts.splice(i, 1); }
      for (let i = glints.length - 1; i >= 0; i--) { glints[i].age += dt; if (glints[i].age >= glints[i].dur) glints.splice(i, 1); }
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i]; c.age += dt;
        if (c.age >= c.life) { coins.splice(i, 1); continue; }
        c.vy += 420 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      }
      const gt = ((V && V.GHOST_TICKS) || 3) * 0.02;
      for (let i = ghosts.length - 1; i >= 0; i--) { ghosts[i].age += dt; if (ghosts[i].age >= gt) ghosts.splice(i, 1); }
      const fxTicks = (window.V2.FX && window.V2.FX.ticks) || 6;
      for (let i = slashFx.length - 1; i >= 0; i--) { slashFx[i].age += dt; if (slashFx[i].age >= fxTicks * 0.02) slashFx.splice(i, 1); }
      const ptTicks = ((V && V.THRUST_FLASH && V.THRUST_FLASH.ticks) || 6) * 0.02;
      for (let i = pierce.length - 1; i >= 0; i--) { pierce[i].age += dt; if (pierce[i].age >= ptTicks) pierce.splice(i, 1); }
      for (let i = slashes.length - 1; i >= 0; i--) { slashes[i].age += dt; if (slashes[i].age >= slashes[i].dur) slashes.splice(i, 1); }
      for (let i = nums.length - 1; i >= 0; i--) { nums[i].age += dt; if (nums[i].age >= nums[i].life) nums.splice(i, 1); }
      for (let i = nebulaPops.length - 1; i >= 0; i--) { nebulaPops[i].age += dt; if (nebulaPops[i].age >= nebulaPops[i].life) nebulaPops.splice(i, 1); }
      for (let i = dusts.length - 1; i >= 0; i--) {
        const d = dusts[i]; d.age += dt;
        if (d.age >= d.life) { dusts.splice(i, 1); continue; }
        d.x += d.vx * dt; d.y += d.vy * dt;
        d.vx *= Math.pow(0.86, dt / 0.016); d.vy = d.vy * Math.pow(0.90, dt / 0.016) + 26 * dt;
      }
      // ── JUICE MAX 파티클 진행 ──
      for (let i = jRings.length - 1; i >= 0; i--) { jRings[i].age += dt; if (jRings[i].age >= jRings[i].life) jRings.splice(i, 1); }
      for (let i = jBursts.length - 1; i >= 0; i--) { jBursts[i].age += dt; if (jBursts[i].age >= jBursts[i].life) jBursts.splice(i, 1); }
      for (let i = jCross.length - 1; i >= 0; i--) { jCross[i].age += dt; if (jCross[i].age >= jCross[i].life) jCross.splice(i, 1); }
      for (let i = jRim.length - 1; i >= 0; i--) { jRim[i].age += dt; if (jRim[i].age >= jRim[i].life) jRim.splice(i, 1); }
      for (let i = jDome.length - 1; i >= 0; i--) { jDome[i].age += dt; if (jDome[i].age >= jDome[i].life) jDome.splice(i, 1); }
      for (let i = jDebris.length - 1; i >= 0; i--) {
        const d = jDebris[i]; d.age += dt;
        if (d.age >= d.life) { jDebris.splice(i, 1); continue; }
        d.vy += d.grav * dt; d.x += d.vx * dt; d.y += d.vy * dt;
        if (d.y > groundY - 1) { d.y = groundY - 1; d.vy *= -0.32; d.vx *= 0.6; }
      }
      for (let i = jShards.length - 1; i >= 0; i--) {
        const s = jShards[i]; s.age += dt;
        if (s.age >= s.life) { jShards.splice(i, 1); continue; }
        s.vy += s.grav * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt;
        s.vx *= Math.pow(0.90, dt / 0.016);
      }
      // ⚡ v3.4 — 임팩트 암전·크리스프 진행
      if (impFlash.on) { impFlash.age += dt; if (impFlash.age >= impFlash.life) { impFlash.on = false; } }
      for (let i = impCrisps.length - 1; i >= 0; i--) { impCrisps[i].age += dt; if (impCrisps[i].age >= impCrisps[i].life) impCrisps.splice(i, 1); }
      skillAdvance(dt, S);
      shieldFx.onAge += dt; shieldFx.offAge += dt; leechFx.age += dt;
    }

    // ───────────────────────── 스킬 4계열×6등급 (24종) 연출 ─────────────────────────
    //  · 각 계열의 기존 8F RGBA PNG 아트(유성 빔 · 초승달 파동 · 낙하 대검)를 뼈대로 두고,
    //    등급(1 일반 → 6 성좌)에 비례해 크기(scale)·색 팔레트·추가 레이어(불꽃/날개/헤일로/성운 소용돌이/
    //    프리즘 광선/별자리 별-연결/충격파 링)를 겹쳐 '한 단계씩 확실히 세지는' 연출을 만든다.
    //  · explosion(성운 폭발)은 아이콘 6종 그대로 절차적: 별 → 별 폭발 → 고리 노바 → 십자 노바 →
    //    나선 은하 → 무지개 성좌 초신성.
    //  · 모든 좌표·파티클은 cfg.family / cfg.grade / age 로 결정되는 순수 함수(사전 할당 없음).
    function skCfg(id) {
      return (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.SKILLS && window.V2Combat.CFG.SKILLS[id]) || null;
    }

    const SK_PAL = {
      meteor: [
        { main: '#ffe9a8', hot: '#ffffff', edge: '#ffd76a', glow: '#ffe8a0' },
        { main: '#ffb347', hot: '#fff6d8', edge: '#ff7a2e', glow: '#ff9a3c' },
        { main: '#ff7a2e', hot: '#fff1c0', edge: '#ff3d1f', glow: '#ff5a2a' },
        { main: '#ffd04a', hot: '#fffbe6', edge: '#ffc24a', glow: '#ffe27a' },
        { main: '#c98bff', hot: '#fff0ff', edge: '#ff7ad8', glow: '#c98bff' },
        { main: '#7cf5ff', hot: '#ffffff', edge: '#ff8ad8', glow: '#a78bfa' },
      ],
      crescent: [
        { main: '#cfe6ff', hot: '#ffffff', edge: '#6fb6ff', glow: '#9fc8ff' },
        { main: '#9fe4ff', hot: '#ffffff', edge: '#3fb8ff', glow: '#48c8ff' },
        { main: '#5fb0ff', hot: '#e8f6ff', edge: '#2f7cff', glow: '#3f8cff' },
        { main: '#7cd0ff', hot: '#fffbe6', edge: '#ffe27a', glow: '#9fe0ff' },
        { main: '#a78bfa', hot: '#f0fbff', edge: '#67e8f9', glow: '#a78bfa' },
        { main: '#7cf5ff', hot: '#ffffff', edge: '#ff8ad8', glow: '#a78bfa' },
      ],
      judgement: [
        { main: '#fff3c8', hot: '#ffffff', edge: '#ffd76a', glow: '#ffe8a0' },
        { main: '#cfe6ff', hot: '#ffffff', edge: '#6fb6ff', glow: '#9fd9ff' },
        { main: '#fff3c8', hot: '#ffffff', edge: '#ffd76a', glow: '#ffe08a' },
        { main: '#ffe27a', hot: '#ffffff', edge: '#ffc24a', glow: '#ffd04a' },
        { main: '#e6c8ff', hot: '#ffffff', edge: '#c98bff', glow: '#c98bff' },
        { main: '#7cf5ff', hot: '#ffffff', edge: '#ff8ad8', glow: '#a78bfa' },
      ],
      explosion: [
        { main: '#ffe27a', hot: '#ffffff', edge: '#ffc24a', glow: '#ffe8a0' },
        { main: '#ffd04a', hot: '#ffffff', edge: '#ff9438', glow: '#ffd04a' },
        { main: '#ff9447', hot: '#fff6d8', edge: '#ff5a2a', glow: '#ff9447' },
        { main: '#ff7a4a', hot: '#fffbe6', edge: '#6fb6ff', glow: '#c98bff' },
        { main: '#c98bff', hot: '#fff0ff', edge: '#ff7ad8', glow: '#c98bff' },
        { main: '#7cf5ff', hot: '#ffffff', edge: '#ff8ad8', glow: '#a78bfa' },
      ],
      // ⑦ 은하 쇄도 — 보라·청록 대각 난무
      galaxy: [
        { main: '#c4b5fd', hot: '#ffffff', edge: '#8b5cf6', glow: '#a78bfa' },
        { main: '#a78bfa', hot: '#ffffff', edge: '#7c5cf6', glow: '#a78bfa' },
        { main: '#a78bfa', hot: '#f0fbff', edge: '#67e8f9', glow: '#8b5cf6' },
        { main: '#e0c8ff', hot: '#ffffff', edge: '#ff7ad8', glow: '#c084fc' },
        { main: '#c98bff', hot: '#ffffff', edge: '#67e8f9', glow: '#a78bfa' },
        { main: '#7cf5ff', hot: '#ffffff', edge: '#ff8ad8', glow: '#a78bfa' },
      ],
      // ⑨ 시간 왜곡 — 청백 시계 소용돌이
      time: [
        { main: '#bcd8ff', hot: '#ffffff', edge: '#8fb6ff', glow: '#9fc8ff' },
        { main: '#9fc8ff', hot: '#ffffff', edge: '#67e8f9', glow: '#8fb6ff' },
        { main: '#8fd8ff', hot: '#e8f6ff', edge: '#4fa8ff', glow: '#67e8f9' },
        { main: '#a8c8ff', hot: '#ffffff', edge: '#ffe27a', glow: '#9fc8ff' },
        { main: '#c4b5fd', hot: '#f0fbff', edge: '#67e8f9', glow: '#a78bfa' },
        { main: '#7cf5ff', hot: '#ffffff', edge: '#ff8ad8', glow: '#a78bfa' },
      ],
      // ⑪ 태양의 창 — 주황·금빛 창 (등급별 6칸 · 실제 사용은 4 전설)
      sun_spear: [
        { main: '#ffe9a8', hot: '#ffffff', edge: '#ffb347', glow: '#ffe08a' },
        { main: '#ffe9a8', hot: '#ffffff', edge: '#ffb347', glow: '#ffe08a' },
        { main: '#ffe9a8', hot: '#ffffff', edge: '#ffb347', glow: '#ffe08a' },
        { main: '#ffe9a8', hot: '#ffffff', edge: '#ffb347', glow: '#ffe08a' },
        { main: '#fff0c4', hot: '#ffffff', edge: '#ffc24a', glow: '#ffe27a' },
        { main: '#fff0c4', hot: '#ffffff', edge: '#ffd04a', glow: '#ffe27a' },
      ],
      // ⑫ 월식 참격 — 검푸른 보랏빛 검은 달
      eclipse_slash: [
        { main: '#bcd8ff', hot: '#ffffff', edge: '#8fb6ff', glow: '#9fc8ff' },
        { main: '#bcd8ff', hot: '#ffffff', edge: '#8fb6ff', glow: '#9fc8ff' },
        { main: '#bcd8ff', hot: '#ffffff', edge: '#8fb6ff', glow: '#9fc8ff' },
        { main: '#bcd8ff', hot: '#ffffff', edge: '#8fb6ff', glow: '#a78bfa' },
        { main: '#c9c2ff', hot: '#ffffff', edge: '#a78bfa', glow: '#a78bfa' },
        { main: '#c9c2ff', hot: '#ffffff', edge: '#a78bfa', glow: '#a78bfa' },
      ],
      // ⑬ 유성우 — 주황-빨강 유성 + 금빛 착탄
      meteor_shower: [
        { main: '#ffd08a', hot: '#ffffff', edge: '#ff9a4a', glow: '#ffb347' },
        { main: '#ffd08a', hot: '#ffffff', edge: '#ff9a4a', glow: '#ffb347' },
        { main: '#ffd08a', hot: '#ffffff', edge: '#ff9a4a', glow: '#ffb347' },
        { main: '#ffd08a', hot: '#ffffff', edge: '#ff9a4a', glow: '#ffb347' },
        { main: '#ffd08a', hot: '#ffffff', edge: '#ff7a2e', glow: '#ffb347' },
        { main: '#ffe0a8', hot: '#ffffff', edge: '#ffb347', glow: '#ffd04a' },
      ],
      // ⑭ 불굴의 보호막 — 황금 돔 (+ 해제 순간 분홍 섬광)
      sun_shield: [
        { main: '#ffe9a8', hot: '#ffffff', edge: '#ffd35c', glow: '#ffe08a' },
        { main: '#ffe9a8', hot: '#ffffff', edge: '#ffd35c', glow: '#ffe08a' },
        { main: '#ffe9a8', hot: '#ffffff', edge: '#ffd35c', glow: '#ffe08a' },
        { main: '#ffe9a8', hot: '#ffffff', edge: '#ffd35c', glow: '#ffe08a' },
        { main: '#ffd0e4', hot: '#ffffff', edge: '#ff9ac7', glow: '#ffb7d5' },
        { main: '#ffd0e4', hot: '#ffffff', edge: '#ff9ac7', glow: '#ffb7d5' },
      ],
      // ⑮ 달의 약화 — 보랏빛 초승달 소용돌이
      moon_weaken: [
        { main: '#cdb8ff', hot: '#ffffff', edge: '#a78bfa', glow: '#a78bfa' },
        { main: '#cdb8ff', hot: '#ffffff', edge: '#a78bfa', glow: '#a78bfa' },
        { main: '#cdb8ff', hot: '#ffffff', edge: '#a78bfa', glow: '#a78bfa' },
        { main: '#cdb8ff', hot: '#ffffff', edge: '#a78bfa', glow: '#a78bfa' },
        { main: '#d8c8ff', hot: '#ffffff', edge: '#b79bff', glow: '#a78bfa' },
        { main: '#d8c8ff', hot: '#ffffff', edge: '#b79bff', glow: '#a78bfa' },
      ],
      // ⑯ 별빛 흡혈 — 청록 별 + 분홍 하트
      star_lifesteal: [
        { main: '#9ff5ff', hot: '#ffffff', edge: '#67e8f9', glow: '#67e8f9' },
        { main: '#9ff5ff', hot: '#ffffff', edge: '#67e8f9', glow: '#67e8f9' },
        { main: '#9ff5ff', hot: '#ffffff', edge: '#67e8f9', glow: '#67e8f9' },
        { main: '#a8f0ff', hot: '#ffffff', edge: '#ff6f9c', glow: '#ff8fb8' },
        { main: '#a8f0ff', hot: '#ffffff', edge: '#ff6f9c', glow: '#ff8fb8' },
        { main: '#a8f0ff', hot: '#ffffff', edge: '#ff6f9c', glow: '#ff8fb8' },
      ],
      // ⑰ 성광 돌진 — 청백~시안 성광 (ZIP(21) 리컬러)
      holy_dash: [
        { main: '#a5f3fc', hot: '#ffffff', edge: '#0ea5e9', glow: '#67e8f9' },
        { main: '#a5f3fc', hot: '#ffffff', edge: '#0ea5e9', glow: '#67e8f9' },
        { main: '#a5f3fc', hot: '#ffffff', edge: '#0ea5e9', glow: '#67e8f9' },
        { main: '#a5f3fc', hot: '#ffffff', edge: '#0ea5e9', glow: '#67e8f9' },
        { main: '#c8fbff', hot: '#ffffff', edge: '#38bdf8', glow: '#a5f3fc' },
        { main: '#c8fbff', hot: '#ffffff', edge: '#38bdf8', glow: '#a5f3fc' },
      ],
    };
    const PRISM = ['#7cf5ff', '#a78bfa', '#ff8ad8', '#ffe27a', '#7dffb0', '#ff9a6a'];
    function skPal(id) {
      const c = skCfg(id);
      if (!c) return SK_PAL.meteor[0];
      // ✨ v3.8 — 신규 27종은 속성 색 (화염·서리·번개·별빛) 그대로
      if (c.s27 && window.V2Skills27) {
        const d = window.V2Skills27.byId(c.rosterFamily);
        const e = d ? window.V2Skills27.ELEM[d.elem] : null;
        if (e) return { main: e.col, hot: '#ffffff', edge: e.col, glow: e.col };
      }
      const arr = SK_PAL[c.family] || SK_PAL.meteor;
      return arr[Math.max(0, Math.min(5, (c.grade | 0) - 1))];
    }
    function hash(i, k) { const v = Math.sin(i * 12.9898 + k * 78.233 + 0.5) * 43758.5453; return v - Math.floor(v); }
    function hexRgb(hex) {
      let h = String(hex || '#ffffff').replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const n = parseInt(h, 16) || 0;
      return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
    }
    function skColStr(col) { return (typeof col === 'string' && col.charAt(0) === '#') ? col : 'rgb(' + col + ')'; }
    function skGlow(x, y, r, col, a) {
      if (a <= 0.006 || r <= 0.5) return;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,' + Math.min(1, a * 1.15).toFixed(3) + ')');
      gr.addColorStop(0.35, 'rgba(' + hexRgb(col) + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(' + hexRgb(col) + ',0)');
      ctx.globalAlpha = 1; ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    // 여러 파동이 겹쳐도 하얗게 포화되지 않도록 '덮어쓰기(source-over)'로 그리는 부드러운 글로우
    function skGlowSoft(x, y, r, col, a) {
      if (a <= 0.006 || r <= 0.5) return;
      const prev = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'source-over';
      skGlow(x, y, r, col, a);
      ctx.globalCompositeOperation = prev;
    }
    function skRing(x, y, rr, ry, col, a, lw) {
      if (a <= 0.004 || rr <= 0.5) return;
      ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.strokeStyle = skColStr(col);
      ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(x, y, rr, Math.max(0.5, ry), 0, 0, TAU); ctx.stroke();
    }
    function skSeg(c, x0, y0, x1, y1, w, col, a) {
      if (a <= 0.004) return;
      c.globalAlpha = Math.max(0, Math.min(1, a)); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    }
    function skRay(x, y, ang, len, w, col, a) {
      if (a <= 0.005 || len <= 0.5) return;
      const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c;
      ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x + nx * w, y + ny * w); ctx.lineTo(x + c * len, y + s * len); ctx.lineTo(x - nx * w, y - ny * w);
      ctx.closePath(); ctx.fill();
    }
    function skSpiral(cx, cy, r0, r1, turns, rot, lw, col, a) {
      if (a <= 0.005) return;
      const N = 36; ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const t = i / N, th = rot + t * turns * TAU, rr = r0 + (r1 - r0) * t;
        const x = cx + Math.cos(th) * rr, y = cy + Math.sin(th) * rr * 0.72;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    function skArc(x, y, r, a0, a1, lw, col, a) {
      if (a <= 0.005) return;
      ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke();
    }
    function waveTimes(cfg) {
      const out = [];
      for (let i = 0; i < cfg.hits; i++) out.push(cfg.startT + i * (cfg.step || 0));
      return out;
    }

    function skillAdvance(dt, S) {
      const sk = skFx;
      // ✨ v3.8 — 신규 27종 버프·패시브 펄스 나이 진행 (skFx 와 따로 돔다)
      for (let i = s27Pulses.length - 1; i >= 0; i--) { const p = s27Pulses[i]; if (dt > 0) p.age += dt; if (p.age >= p.play + 0.02) s27Pulses.splice(i, 1); }
      if (!sk) return;
      if (dt > 0) sk.age += dt;
      const cfg = sk.cfg || skCfg(sk.id);
      if (!cfg) { skFx = null; return; }
      // ✨ v3.7.3 시간 왜곡 — 시계가 얼고 금이 가 부서지는 시트(TD_PLAY 1.35s)를 끝까지 보여주도록 종료 페이드를 유예한다
      if (sk.ended && dt > 0 && sk.family !== 'time') sk.fade = Math.max(0, sk.fade - dt / 0.24);
      const life = cfg.dur + 1.25;
      if (sk.age > life || (sk.ended && sk.fade <= 0.001)) skFx = null;
      for (let i = skStars.length - 1; i >= 0; i--) {
        const s = skStars[i];
        if (dt > 0) s.age += dt;
        if (s.age >= s.life) { skStars.splice(i, 1); continue; }
        if (s.homing) {
          s.x = s.x + (s.homing.tx - s.x) * (1 - Math.pow(1 - 0.16 * (s.homing.sq || 2), dt * 60));
          s.y = s.y + (s.homing.ty - s.y) * (1 - Math.pow(1 - 0.16 * (s.homing.sq || 2), dt * 60));
          if (dt <= 0) { s.age = Math.min(s.life - 0.001, s.age); }
        } else if (dt > 0) {
          s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.grav) s.vy += s.grav * dt;
          const d = Math.pow(0.90, dt * 60); s.vx *= d; if (!s.grav) s.vy *= d;
        }
      }
      for (let i = skRings.length - 1; i >= 0; i--) {
        const r = skRings[i];
        if (dt > 0) r.age += dt;
        if (r.age > r.life + r.delay) skRings.splice(i, 1);
      }
      for (let i = skPillars.length - 1; i >= 0; i--) {
        const p = skPillars[i];
        if (dt > 0) p.age += dt;
        if (p.age >= p.life) skPillars.splice(i, 1);
      }
      for (let i = skFlashes.length - 1; i >= 0; i--) {
        const fl = skFlashes[i];
        if (dt > 0) fl.age += dt;
        if (fl.age >= fl.life) skFlashes.splice(i, 1);
      }
      for (let i = skSlashes.length - 1; i >= 0; i--) {
        const sl = skSlashes[i];
        if (dt > 0) sl.age += dt;
        if (sl.age >= sl.life) skSlashes.splice(i, 1);
      }
    }

    // 금빛-아이보리 실루엣 (유성 일섬 잔상용) — 히어로 프레임을 단색으로 채운 캐시
    function silhouette(g, frame, col) {
      const key = g + '|' + frame + '|' + col;
      if (silCache[key]) return silCache[key];
      const im = img.hero[g] && (img.hero[g][frame] || img.hero[g].idle);
      if (!im) return null;
      const HM = window.V2.HERO;
      const c = document.createElement('canvas'); c.width = HM.w; c.height = HM.h;
      const cc = c.getContext('2d');
      cc.imageSmoothingEnabled = false;
      cc.drawImage(im, 0, 0);
      cc.globalCompositeOperation = 'source-in';
      cc.fillStyle = col;
      cc.fillRect(0, 0, HM.w, HM.h);
      silCache[key] = c;
      return c;
    }

    // 4각 픽셀 별 (CSS px · 모든 단위 그대로)
    function pstar(x, y, r, a, col, c, thin) {
      const cc = c || ctx;
      const t = Math.max(1, r * (thin || 0.24));
      cc.globalAlpha = Math.max(0, Math.min(1, a)); cc.fillStyle = col;
      cc.beginPath(); cc.moveTo(x - r, y); cc.lineTo(x, y - t); cc.lineTo(x + r, y); cc.lineTo(x, y + t); cc.closePath(); cc.fill();
      cc.beginPath(); cc.moveTo(x, y - r); cc.lineTo(x + t, y); cc.lineTo(x, y + r); cc.lineTo(x - t, y); cc.closePath(); cc.fill();
    }

    // 사용자 8프레임 픽셀 아트 플립북 — times[0..7] = 각 프레임 시작 시각, times[8] = 끝
    function flipFrame(times, t) {
      if (t < times[0] || t >= times[8]) return -1;
      let i = 0;
      for (let k = 1; k < 8; k++) if (t >= times[k]) i = k;
      return i;
    }

    // ── 스킬 시전 이벤트 → skFx 초기화 + 등급별 입자 스폰 ──
    function onSkillCast(e, S) {
      const cfg = skCfg(e.id);
      if (!cfg) return;
      const g = cfg.grade | 0, fam = cfg.family, pal = skPal(e.id);
      skFx = { id: e.id, family: fam, grade: g, age: 0, gender: e.gender || S.gender, castX: e.x,
               anchors: (e.anchors || []).slice(), ended: false, fade: 1, cfg: cfg, xs: null, wxs: null };
      const n = 4 + g * 2;
      if (fam === 'crescent') {
        for (let i = 0; i < n; i++) {
          const ang = rnd(0, TAU), dist = rnd(24, 50 + g * 4);
          skStars.push({ x: e.x + 34 + Math.cos(ang) * dist, y: groundY - 62 + Math.sin(ang) * dist, vx: 0, vy: 0, age: 0, life: 0.24, r: rnd(3.4, 6.5 + g * 0.4), col: i % 2 ? pal.hot : pal.edge, homing: { tx: e.x + 42, ty: groundY - 60, sq: 2.2 } });
        }
      } else if (fam === 'judgement') {
        for (let i = 0; i < n + 2; i++) {
          skStars.push({ x: rnd(46, fieldLeft + fieldW - 40), y: rnd(150, 330), vx: rnd(-8, 8), vy: rnd(-22, -6), age: 0, life: rnd(0.4, 0.8), r: rnd(2.6, 4.2 + g * 0.4), col: i % 2 ? pal.main : pal.hot, tw: rnd(6, 12) });
        }
      } else if (fam === 'explosion') {
        for (let i = 0; i < n; i++) {
          const ang = rnd(0, TAU), dist = rnd(26, 54 + g * 4);
          skStars.push({ x: e.x + 18 + Math.cos(ang) * dist, y: groundY - 52 + Math.sin(ang) * dist * 0.7, vx: 0, vy: 0, age: 0, life: 0.26, r: rnd(3.2, 6 + g * 0.4), col: i % 2 ? pal.main : pal.edge, homing: { tx: e.x + 18, ty: groundY - 52, sq: 2.0 } });
        }
      } else if (fam === 'galaxy') {
        for (let i = 0; i < n + 4; i++) {
          const ang = rnd(0, TAU), dist = rnd(20, 52 + g * 4);
          skStars.push({ x: e.x + 38 + Math.cos(ang) * dist, y: groundY - 42 + Math.sin(ang) * dist * 0.8, vx: 0, vy: 0, age: 0, life: 0.30, r: rnd(2.8, 5.8 + g * 0.45), col: i % 2 ? '#a78bfa' : '#67e8f9', homing: { tx: e.x + 42, ty: groundY - 42, sq: 2.1 } });
        }
      } else if (fam === 'time') {
        for (let i = 0; i < n + 2; i++) {
          const ang = rnd(0, TAU), dist = rnd(20, 50 + g * 4);
          skStars.push({ x: e.x + Math.cos(ang) * dist, y: groundY - 34 + Math.sin(ang) * dist * 0.7, vx: 0, vy: 0, age: 0, life: 0.52, r: rnd(2.4, 4.6 + g * 0.4), col: i % 2 ? pal.main : pal.hot, homing: { tx: e.x, ty: groundY - 34, sq: 1.6 } });
        }
      } else if (fam === 'sun_spear') {
        for (let i = 0; i < n; i++) {
          const ang = rnd(-0.7, 0.7), dist = rnd(16, 40);
          skStars.push({ x: e.x + 30 + Math.cos(ang) * dist, y: groundY - 48 + Math.sin(ang) * dist * 0.7, vx: 0, vy: 0, age: 0, life: 0.24, r: rnd(2.6, 5.2), col: i % 2 ? '#ffe9a8' : '#ffb347', homing: { tx: e.x + 46, ty: groundY - 48, sq: 2.0 } });
        }
      } else if (fam === 'eclipse_slash') {
        for (let i = 0; i < n + 2; i++) {
          const ang = rnd(0, TAU), dist = rnd(22, 46 + g * 3);
          skStars.push({ x: e.x + 24 + Math.cos(ang) * dist, y: groundY - 54 + Math.sin(ang) * dist * 0.8, vx: 0, vy: 0, age: 0, life: 0.30, r: rnd(2.8, 5.6), col: i % 2 ? '#bcd8ff' : '#8fb6ff', homing: { tx: e.x + 30, ty: groundY - 54, sq: 2.0 } });
        }
      } else if (fam === 'meteor_shower') {
        for (let i = 0; i < n + 8; i++) {
          skStars.push({ x: rnd(38, fieldLeft + fieldW - 30), y: rnd(120, 300), vx: rnd(-8, 8), vy: rnd(-10, 16), age: 0, life: rnd(0.4, 0.9), r: rnd(2.4, 4.2 + g * 0.3), col: i % 2 ? '#ffd08a' : '#ff9a4a', tw: rnd(6, 12) });
        }
      } else if (fam === 'moon_weaken') {
        for (let i = 0; i < n + 2; i++) {
          const ang = rnd(0, TAU), dist = rnd(18, 48);
          skStars.push({ x: e.x + 28 + Math.cos(ang) * dist, y: groundY - 50 + Math.sin(ang) * dist * 0.75, vx: 0, vy: 0, age: 0, life: 0.36, r: rnd(2.4, 4.8), col: i % 2 ? '#cdb8ff' : '#a78bfa', homing: { tx: e.x + 40, ty: groundY - 50, sq: 1.8 } });
        }
      } else if (fam === 'holy_dash') {
        for (let i = 0; i < n + 4; i++) {
          const ang = rnd(-0.9, 0.9), dist = rnd(14, 40);
          skStars.push({ x: e.x + 24 + Math.cos(ang) * dist, y: groundY - 44 + Math.sin(ang) * dist * 0.8, vx: 0, vy: 0, age: 0, life: 0.22, r: rnd(2.6, 5.4), col: i % 2 ? '#ffffff' : '#a5f3fc', homing: { tx: e.x + 40, ty: groundY - 44, sq: 2.2 } });
        }
      }
    }

    // ── 스킬 FX 이벤트 (파동 발사 · 낙하 · 폭발 · 타격감) ──
    function onSkillFx(e, S) {
      const cfg = skCfg(e.id);
      if (!cfg) return;
      const g = cfg.grade | 0, pal = skPal(e.id);
      // 공통 — JUICE MAX 입자 총량 예산(다중 파동 폭주 방지): 화면 입자가 이미 많으면 추가 스폰을 생략해 아트·슬라임이 보이게
      const dens0 = skStars.length + jShards.length + jDebris.length + dusts.length + jCross.length + jDome.length;
      const heavyOK0 = dens0 < 240;
      if (e.sub === 'launch') {
        if (heavyOK0) {
          for (let k = 0; k < 4 + g * 2; k++) {
            const a2 = rnd(-1.0, 1.0), sp = rnd(90, 200 + g * 14);
            skStars.push({ x: e.x, y: groundY - 46, vx: Math.cos(a2) * sp, vy: Math.sin(a2) * sp * 0.6, age: 0, life: rnd(0.2, 0.36), r: rnd(3.2, 6 + g * 0.35), col: k % 2 ? pal.hot : pal.main, grav: 60 });
          }
          // JUICE MAX — 초승달 검파 지면 먼지 웨이크 + 뒤로 쓸리는 풀먼지 (발사지점)
          jDebrisSpawn(e.x + 26, groundY - 1, 6 + g, 120 + g * 12, 2.4, e.i * 13 + 5, 22, 560);
          const drr = mulberry32(5210 + (e.i + 1) * 29);
          for (let k = 0; k < 8 + g * 2; k++) {
            dusts.push({ x: e.x + 20 + drr() * 26, y: groundY - 2 - drr() * 4, vx: -(40 + drr() * 90), vy: -(10 + drr() * 36), r: 2.2 + drr() * 2.4, age: 0, life: 0.26 + drr() * 0.14, col: k % 3 });
          }
        }
      } else if (e.sub === 'wave') {
        // JUICE MAX — 유성 일섬 빔 꼬리를 따라 흗어지는 불티 파편 (잔불 크리스털)
        if (heavyOK0) for (let k = 0; k < 8 + g * 2; k++) {
          const bx = fieldLeft + fieldW - 26 - hash(k, 1.7 + e.i) * (130 + g * 14);
          jShards.push({ x: bx, y: groundY - 28 + (hash(k, 2.9) - 0.5) * (20 + g * 5), vx: -(50 + hash(k, 4.1) * 110), vy: (hash(k, 5.3) - 0.5) * 70 - 22, rot: hash(k, 6.1) * TAU, vr: (hash(k, 7.7) - 0.5) * 9,
            r: 1.8 + hash(k, 8.3) * (1.6 + 0.28 * g), age: 0, life: 0.22 + hash(k, 9.4) * 0.24, col: k % 3 === 0 ? '#ffffff' : (k % 3 === 1 ? pal.main : pal.edge), grav: 70 });
        }
      } else if (e.sub === 'nova') {
        // JUICE MAX — 성운 폭발 둥근 충격파 돔 + 터지는 별 파편
        if (heavyOK0) {
          jDome.push({ x: e.x, y: groundY - 44, r: 44 + g * 10, age: 0, life: 0.40 + g * 0.02, col: pal.edge });
          jRingSpawn(e.x, groundY - 1, 18 + g * 3, 6 + g, 0.34, 3.0 + 0.2 * g, '#ffffff', pal.edge);
          jShardSpawn(e.x, groundY - 44, 10 + g * 3, 150 + g * 20, ['#ffffff', pal.main, pal.edge, pal.hot], e.i * 17 + 3, 190, 20);
          jBurstSpawn(e.x, groundY - 44, 8 + g, 10, 42 + g * 7, 0.22, 2.2, pal.edge, '#ffffff', e.i * 7 + 2, 0.3);
        }
      } else if (e.sub === 'sword') {
        // JUICE MAX — 별빛 심판 낙하검 공기 흐름 불티 (착탄 0.16s 뒤엔 onSkillHit 이 크레이터 링·돌발사)
        if (heavyOK0) jShardSpawn(e.x, groundY - 120, 6 + g * 2, 90, ['#ffffff', pal.hot, pal.main], e.i * 11 + 4, 320, 22);
      } else if (e.sub === 'gsl' && !e.final) {
        // JUICE MAX — 은하 쇄도 매 타격 크리스프 픽셀 십자 별 + 작은 타원 링 (등급 비례)
        const tgt = S.monsters[0] || null;
        const mt = tgt ? monMetrics(tgt) : null;
        const hx = tgt ? tgt.x + (tgt.kx || 0) : e.x;
        const hy = mt ? mt.top + mt.ch * 0.32 : groundY - 54;
        jCrossSpawn(hx, hy, 6 + 1.6 * g, g >= 5 ? '#7cf5ff' : '#dcd0ff');
        jRingSpawn(hx, groundY - 1, 9 + 2.2 * g, 3 + 0.7 * g, 0.15, 1.6 + 0.15 * g, g % 2 ? '#a78bfa' : '#67e8f9', null);
      } else if (e.sub === 'spear') {
        // ⑪ 태양의 창 — 실제 맞은 적 xs 기억(창이 마지막 적까지 날아가는 좌표) + 칼끝 점화 불티
        if (skFx) skFx.xs = (e.xs || []).slice();
        if (heavyOK0) {
          jShardSpawn(e.x + 40, groundY - 42, 8 + g, 150, ['#ffffff', '#ffe9a8', '#ffb347'], (e.i || 0) * 7 + 3, 150, 22);
          jRingSpawn(e.x + 36, groundY - 1, 14 + 2 * g, 5 + g, 0.24, 2.4, '#ffe9a8', '#ffb347');
        }
      } else if (e.sub === 'eclipse') {
        // ⑫ 월식 참격 — 실제 맞은 적 xs 기억(회전 검이 퍼지는 범위) + 시작 충격파
        if (skFx) skFx.xs = (e.xs || []).slice();
        if (heavyOK0) {
          jRingSpawn(e.x + 30, groundY - 1, 22 + 3 * g, 8 + 1.4 * g, 0.32, 2.8, '#bcd8ff', '#8fb6ff');
          jRingSpawn(e.x + 30, groundY - 1, 12 + 2 * g, 4 + g, 0.24, 2.0, '#ffffff', null);
        }
      } else if (e.sub === 'msh' && skFx) {
        // ⑬ 유성우 v2(PREVIEW 2026-12-26) — 파동별 대상 x 지점만 기억한다.
        //   궤적·착탄 불꽃·링·파편·폭발은 drawMeteorShowerFx 가 mshPlan 의 불규칙 착탄 클러스터(1~3발 묶음)
        //   시각 V 에 맞춰 절차적으로 그린다 (전투 히트 시각 T 는 combat.js 가 그대로 진행 · |V−T| ≤ 0.088s).
        skFx.waveXs = skFx.waveXs || {};
        skFx.waveXs[e.i | 0] = (e.xs || []).slice();
      } else if (e.sub === 'hdash') {
        // ⑰ 성광 돌진 — 실제 맞은 적 xs 기억 + 출발 먼지 + 경로 위 시안 불티
        if (skFx) skFx.xs = (e.xs || []).slice();
        if (heavyOK0) {
          jDebrisSpawn(e.x - 4, groundY - 1, 6, 110, 2.4, 31, 22, 560);
          jRingSpawn(e.x, groundY - 1, 12, 5, 0.22, 2.2, '#ffffff', '#67e8f9');
          const dsz = e.dash || 170;
          for (let k = 0; k < 8; k++) {
            const px = e.x + 20 + (dsz - 20) * (k / 7);
            jShardSpawn(px, groundY - 34 - (k % 3) * 10, 1, 60, ['#ffffff', '#a5f3fc', '#38bdf8'], k * 3 + 5, 120, 18);
          }
        }
      } else if (e.sub === 'weaken' && heavyOK0) {
        // ⑮ 달의 약화 — 사각 박스·세로 링 대신 영웅 발밑 보랏 파동 링 + (drawMoonWeakenFx 가 몬스터 머리 위 깨지는 방패를 그린다)
        jRingSpawn(e.x + 4, groundY - 1, 22, 8, 0.40, 2.6, '#cdb8ff', '#a78bfa');
      }
    }

    // ── 스킬 명중 1회 — 등급 비례 섬광 · 슬래시 · 별 스파크 · 충격파 링 · 데미지 숫자 ──
    const SLASH_GEO = { meteor: { dx: 0.78, dy: 0.63 }, crescent: { dx: 0.72, dy: -0.69 }, judgement: { dx: -0.50, dy: 0.866 }, explosion: { dx: 0.78, dy: -0.63 }, galaxy: { dx: 0.72, dy: -0.69 }, time: { dx: 0.0, dy: 1.0 },
      sun_spear: { dx: 1.0, dy: 0.16 }, eclipse_slash: { dx: 0.72, dy: -0.69 }, meteor_shower: { dx: 0.0, dy: 1.0 }, moon_weaken: { dx: 0.72, dy: 0.69 }, star_lifesteal: { dx: 0.0, dy: -1.0 }, holy_dash: { dx: 1.0, dy: 0.0 } };
    // ⚡ v3.4 — 주요 액티브 스킬 착탄 순간: 짧은 배경 암전 + 흰 코어/고채도 링/직선 파편 스파크 (순수 캔버스 · 발열 0)
    function triggerImpact(fam, x, y, g, pal) {
      const C = IMPACT_SKILLS[fam];
      if (!C) return false;
      // 연타 폭주 방지 — 직전 암전이 아직 짙게 남아 있으면 새로 켜지 않는다 (다중 파동·다중 명중에도 1번만)
      if (impFlash.on && impFlash.age < impFlash.life * 0.72) return false;
      impFlash.on = true; impFlash.age = 0; impFlash.life = C.life; impFlash.peak = C.a; impFlash.count++;
      impFlash.last = { fam: fam, a: C.a, life: C.life, g: g, x: Math.round(x), y: Math.round(y), at: +(impFlash.count) };
      // 흰 코어 + 고채도 링 + 사방 직선 파편 스파크
      const idx = (impDrawn.total = (impDrawn.total || 0) + 1);
      const rr = mulberry32(4200 + idx * 31 + g * 7);
      const nR = 8 + g * 2;                       // 직선 파편 10~20개
      const rays = [];
      for (let i = 0; i < nR; i++) rays.push({ ang: (i / nR) * TAU + (rr() - 0.5) * 0.5, len: 0.6 + rr() * 0.7, w: (i % 3 === 0) ? 2.8 : 1.9 });
      impCrisps.push({ x: x, y: y, age: 0, life: C.crisp || 0.20, r: 7 + 1.5 * g, ring: 22 + 5.5 * g, w: 2.4 + 0.18 * g,
        col: C.col, col2: (pal && pal.hot) || '#ffffff', rays: rays, fam: fam, g: g });
      if (impCrisps.length > 8) impCrisps.shift();
      return true;
    }
    function drawContrastFlash() {
      if (!impFlash.on) { impFlashDrawn.active = false; impFlashDrawn.alpha = 0; return; }
      const k = clamp(impFlash.age / impFlash.life, 0, 1);
      const atk = 0.035 / impFlash.life, hold = 0.45;      // 0.035초 상승 → 유지 → 부드러운 소멸
      const e = k < atk ? (k / atk) : (k < hold ? 1 : 1 - (k - hold) / (1 - hold));
      const a = impFlash.peak * clamp(e, 0, 1);
      if (a <= 0.004) { impFlashDrawn.active = false; impFlashDrawn.alpha = 0; return; }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);                  // 화면 전체 1장 — 정수 픽셀 사각형 · 블러 0
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(6,6,14,' + a.toFixed(3) + ')';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      impFlashDrawn.active = true; impFlashDrawn.alpha = +a.toFixed(3); impFlashDrawn.age = +impFlash.age.toFixed(3);
      impFlashDrawn.life = impFlash.life; impFlashDrawn.peak = impFlash.peak; impFlashDrawn.fam = impFlash.last ? impFlash.last.fam : null;
    }

    function onSkillHit(e, S) {
      const cfg = skCfg(e.id);
      if (!cfg) return;
      const mon = e.m || null;
      const a = burstAnchor(mon, e);
      const pal = skPal(e.id);
      const g = cfg.grade | 0;
      const f = cfg.feel;
      const fam = cfg.family;
      const firstWave = (e.wave | 0) === 0;
      // ⑪ 화상 도트 — 작은 주황 숫자만 조용히 (큰 슬래시·링 없음)
      if (e.dot) {
        const mtD = mon ? monMetrics(mon) : null;
        const dw = (e.wave | 0) % 3;
        nums.push({ x: a.mx - 12 + dw * 12, y: (mtD ? mtD.top : a.by - 30) + 10 + dw * 9, vx: 3, rise: 10, age: 0, life: 0.42, text: fmtBigR(e.dmg), kind: 'dot', owner: e.m || mon });
        if ((e.wave | 0) % 2 === 1) skStars.push({ x: a.bx + (hash(e.wave, 2.2) - 0.5) * 16, y: a.by - 8 - hash(e.wave, 4.2) * 12, vx: 0, vy: -38 - hash(e.wave, 8.2) * 24, age: 0, life: 0.26, r: 2.4, col: e.wave % 4 < 2 ? '#ffb347' : '#ff6a2a' });
        return;
      }
      // 다중 파동·다중 명중 JUICE MAX 폭주 방지 — 화면 입자가 이미 많으면 타격당 가산 이펙트를 생략하고 별만 낱개로 남긴다
      //   (유성 g6 8파동×6명중 = 48명중: 십자 13개 · 파편 545개 · 별 709개 → 슬라임이 통째로 묻힌다. 데미지 숫자는 그대로)
      const dens = skStars.length + jShards.length + jCross.length + jDebris.length;
      const heavyOK = dens < 240;
      const starK = clamp((340 - dens) / 140, 0, 1);
      // ⚡ v3.4 — 슬레이어식 임팩트: 주요 액티브 스킬의 '첫 착탄/막타' 순간에만 배경 암전 + 흰 코어/직선 파편 (연타 폭주는 triggerImpact 가 제한)
      if (IMPACT_SKILLS[fam]) {
        const keyHit = (fam === 'galaxy') ? !!e.fin
          : ((e.wave | 0) === 0 && (e.idx | 0) === 0 && (fam === 'judgement' ? !!e.first : true));
        if (keyHit) triggerImpact(fam, a.bx, a.by, g, pal);
      }
      // ⑦ 은하 쇄도 — 베기는 ZIP(7) 8F 투명 아트(drawGalaxyRushFx)가 담당(절차적 니들 없음).
      //   명중마다 실루엣 섬광 + 글린트 + 별 스파크, 막타(fin)엔 2.0× 폭발 노바
      if (fam === 'galaxy') {
        //  뭉약 실루엣 섬광(skFlashes)은 20연타 때 보스가 계속 형광빔 같은 색덩어리로 덮어 아트를 가리므로 쓰지 않는다 —
        //  대신 몬스터 자체 피격 플래시(m.flash)와 아래 글린트·별 스파크·막타 링이 타격감을 담당
        if (e.fin && mon) {
          skRings.push({ x: a.mx, age: 0, delay: 0, life: 0.38, r0: 8, r1: 60 + 9 * g, col: '167,139,250', w: 2.8 + 0.2 * g, fill: false });
          skRings.push({ x: a.mx, age: 0, delay: 0.04, life: 0.32, r0: 6, r1: 42 + 6 * g, col: '103,232,249', w: 2.0, fill: false });
          nebulaPops.push({ x: a.bx, y: a.by, age: 0, life: 0.38 });
          for (let k = 0; k < 16; k++) {
            const an = hash(k, 3.3 + g) * TAU, sp = 120 + hash(k, 7.1) * (120 + 30 * g);
            skStars.push({ x: a.bx, y: a.by, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 20, age: 0, life: 0.32 + hash(k, 5) * 0.22, r: 3.0 + hash(k, 9) * (2.4 + 0.5 * g), col: k % 3 === 0 ? '#ffffff' : (k % 3 === 1 ? '#a78bfa' : '#67e8f9'), grav: 80 });
          }
          // JUICE MAX — 막타 2.0× 폭발: 쌍둥이 확장 픽셀 충격파 링 2겹 + 스타버스트 광선 + 크리스털 파편 + 은은한 흰 림 플래시(0.22α)
          jRingSpawn(a.mx, groundY - 1, 16 + 4 * g, 6 + 1.5 * g, 0.40, 3.2 + 0.3 * g, '#ffffff', '#a78bfa');
          jRingSpawn(a.mx, groundY - 1, 10 + 2.5 * g, 4 + g, 0.30, 2.4, '#67e8f9', null);
          jRingSpawn(a.bx, a.by, 12 + 2.5 * g, 12 + 2.5 * g, 0.34, 2.6 + 0.2 * g, '#ffffff', '#c084fc');
          jBurstSpawn(a.bx, a.by, 12 + g, 10, 40 + g * 5, 0.30, 2.4 + 0.12 * g, '#a78bfa', '#ffffff', (e.wave | 0) * 5 + g + 9, 0.35);
          jBurstSpawn(a.mx, groundY - 2, 8 + g, 8, 34 + g * 4, 0.26, 2.0, '#67e8f9', '#ffffff', (e.wave | 0) * 3 + g + 4, 0.0);
          jShardSpawn(a.bx, a.by, 10 + g * 2, 130 + g * 26, ['#a78bfa', '#67e8f9', '#ff8ad8', '#ffffff'], g * 19 + 7, 150, 34 + g * 3);
          jCrossSpawn(a.bx, a.by, 7 + 0.7 * g, '#ffffff');
        }
        glints.push({ x: a.bx, y: a.by, r: (e.fin ? 9.5 : 2.6) + 0.55 * g, age: 0, dur: e.fin ? 0.11 : 0.06, big: !!e.fin });
        //  별 스파크 — 20연타 때 타격마다 12개씩 뿌리면 별무리가 하얀 안개처럼 아트를 가리므로 타격당 개수를 "타수 비례"가 아닌 "적게" 유지
        const nn = e.fin ? 16 + g * 2 : 2 + Math.floor(g * 0.5);
        for (let i = 0; i < nn; i++) {
          const ang = hash(i + (e.wave | 0) * 7, g * 2.3 + 1.1) * TAU, sp = (e.fin ? 110 : 70) + hash(i, 5.5) * (90 + 26 * g);
          skStars.push({ x: a.bx + (hash(i, 2.2) - 0.5) * 10, y: a.by + (hash(i, 4.4) - 0.5) * 10, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 24, age: 0,
            life: e.fin ? (0.30 + hash(i, 9.1) * 0.22) : (0.14 + hash(i, 9.1) * 0.16),
            r: e.fin ? (3.0 + hash(i, 5.5) * (2.2 + 0.5 * g)) : (1.8 + hash(i, 5.5) * (1.2 + 0.3 * g)),
            col: i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#a78bfa' : '#67e8f9'), grav: 80 });
        }
        const isNebG = !!e.nebula;
        if (isNebG) nebulaBurst(a.bx, a.by);
        // 데미지 숫자 — 파동(타격)마다 x +14px · 행 18px 로 흩어 20연타도 판독되게 (두 칸에 "11 11 21 21" 뭉침 방지)
        const wvG = e.wave | 0;
        const colG = (wvG * 2) % 5;                 // 0,2,4,1,3 — 이웃 타격이 같은 x 칸을 쓰지 않는다
        const rowG = wvG % 4;                       // 0..3 — 18px 행 간격
        const nxG = Math.max(fieldLeft + 22, Math.min(fieldLeft + fieldW - 24, a.mx - 28 + colG * 14));
        nums.push({ x: nxG, y: a.by - 46 - rowG * 18 + (e.fin ? -4 : 0), vx: 4, rise: e.fin ? 24 : 11, age: 0, life: e.fin ? 0.72 : 0.42, text: fmtBigR(e.dmg), kind: isNebG ? 'nebula' : (e.fin ? 'ult' : 'g5'), owner: e.m || mon });
        if (e.weak) nums.push({ x: nxG + 22, y: a.by - 46 - rowG * 18 + (e.fin ? -4 : 0) - 22, vx: 4, rise: e.fin ? 20 : 11, age: 0, life: e.fin ? 0.72 : 0.46, text: 'WEAK!', kind: 'weak', owner: e.m || mon });
        return;
      }
      // 1) 몬스터 컬러 실루엣 섬광 — 등급 α (0.10 → 0.44)
      if (heavyOK && mon && (e.idx | 0) < 3) skFlashes.push({ m: mon, age: 0, life: 0.04 + 0.003 * g, a: f.flashA * ((e.idx | 0) === 0 ? 1 : 0.8), col: pal.main, ell: 0.16 });
      // ── JUICE MAX — 스킬별 임팩트 파티클 (전부 크리스프 픽셀 · source-over) · 입자 예산이 남았을 때만 ──
      if (heavyOK) {
      if (fam === 'meteor') {
        // 유성 일섬 — 관통한 적마다 픽셀 충격파 틱 + 십자 별 + 불티 파편
        jRingSpawn(a.mx, groundY - 1, 12 + 3 * g, 4 + g, 0.24, 2.2 + 0.18 * g, '#ffffff', pal.edge);
        jCrossSpawn(a.bx, a.by, 9 + 1.2 * g, pal.hot);
        jShardSpawn(a.bx, a.by, 4 + g, 90 + g * 12, ['#ffffff', pal.main, pal.edge], (e.wave | 0) * 9 + g + (e.idx | 0) * 3, 150, 18);
      } else if (fam === 'crescent') {
        // 초승달 검파 — 명중마다 교차 스파크 + 지면 먼지
        jBurstSpawn(a.bx, a.by, 4, 4, 22 + g * 3, 0.16, 2.0, pal.edge, '#ffffff', (e.wave | 0) * 5 + g + (e.idx | 0), 0.6);
        jCrossSpawn(a.bx, a.by, 8 + 1.0 * g, pal.hot);
        jDebrisSpawn(a.mx - 6, groundY - 1, 3 + g, 90 + g * 12, 2.0, (e.wave | 0) * 7 + g + (e.idx | 0) * 2, 16, 560);
      } else if (fam === 'judgement') {
        // 별빛 심판 — 검 착탄마다 지면 크레이터 링 + 흙·돌 발사
        if (e.first) {
          jRingSpawn(a.mx, groundY - 1, 20 + 5 * g, 7 + 2 * g, 0.36, 3.0 + 0.2 * g, '#ffffff', pal.edge);
          jRingSpawn(a.mx, groundY - 1, 10 + 3 * g, 4 + g, 0.26, 2.0, pal.main, null);
          jDebrisSpawn(a.mx, groundY - 1, 8 + g, 150 + g * 16, 3.0, (e.wave | 0) * 13 + g, 60, 640);
          jBurstSpawn(a.mx, groundY - 8, 7 + g, 8, 30 + g * 5, 0.22, 2.2, pal.edge, '#ffffff', (e.wave | 0) * 3 + 1, -Math.PI / 2);
          jCrossSpawn(a.bx, a.by, 10 + 1.2 * g, pal.hot);
        }
      } else if (fam === 'explosion') {
        // 성운 폭발 — 십자 별 + 별 파편
        jCrossSpawn(a.bx, a.by, 10 + 1.2 * g, pal.hot);
        jShardSpawn(a.bx, a.by, 4 + g, 120 + g * 14, ['#ffffff', pal.main, pal.edge], (e.wave | 0) * 11 + g + (e.idx | 0) * 2, 170, 16);
      } else if (fam === 'sun_spear') {
        // ⑪ 태양의 창 — 관통한 적마다 불티 파편 + 십자 별
        jCrossSpawn(a.bx, a.by, 9 + 1.0 * g, pal.hot);
        jShardSpawn(a.bx, a.by, 4 + g, 110 + g * 12, ['#ffffff', '#ffe9a8', '#ffb347', '#ff7a2e'], g + (e.idx | 0) * 3, 150, 20);
        if ((e.idx | 0) === 0) jRingSpawn(a.mx, groundY - 1, 14 + 2.4 * g, 5 + g, 0.24, 2.2 + 0.1 * g, '#ffe9a8', '#ffb347');
      } else if (fam === 'eclipse_slash') {
        // ⑫ 월식 참격 — 검푸른 달 조각 + 보랏 링
        jCrossSpawn(a.bx, a.by, 10 + 1.1 * g, '#bcd8ff');
        jShardSpawn(a.bx, a.by, 6 + g, 120 + g * 13, ['#ffffff', '#bcd8ff', '#8fb6ff', '#a78bfa'], 17 + (e.idx | 0) * 4, 150, 24);
        jRingSpawn(a.mx, groundY - 1, 14 + 2.4 * g, 6 + g, 0.26, 2.2 + 0.12 * g, '#bcd8ff', '#8fb6ff');
      } else if (fam === 'meteor_shower') {
        // ⑬ 유성우 — 파도마다 착탄 불꽃 + 돌 파편
        jCrossSpawn(a.bx, a.by, 8 + 0.9 * g, pal.hot);
        jShardSpawn(a.bx, a.by - 6, 3 + g, 120 + g * 10, ['#ffffff', '#ffd08a', '#ff9a4a', '#ff6a2a'], (e.wave | 0) * 13 + g + (e.idx | 0), 160, 28);
        if ((e.idx | 0) === 0) jDebrisSpawn(a.mx, groundY - 1, 3 + g, 80 + g * 8, 2.2, (e.wave | 0) * 7 + 5, 30, 600);
      } else if (fam === 'holy_dash') {
        // ⑰ 성광 돌진 — 관통마다 청백 십자 별 + 시안 파편 (강한 넉백은 m.kx)
        jCrossSpawn(a.bx, a.by, 11 + 1.1 * g, '#ffffff');
        jShardSpawn(a.bx, a.by, 4 + g, 130 + g * 12, ['#ffffff', '#a5f3fc', '#38bdf8'], g + (e.idx | 0) * 4, 140, 20);
        if ((e.idx | 0) === 0) jRingSpawn(a.mx, groundY - 1, 16 + 2.4 * g, 5 + g, 0.22, 2.4, '#ffffff', '#67e8f9');
      } else if (fam === 'moon_weaken') {
        // ⑮ 달의 약화 — 보랏빛 초승달 이끼 (작게)
        jCrossSpawn(a.bx, a.by, 7 + 0.8 * g, '#cdb8ff');
      }
      }
      // 2) 명중 대각 슬래시 — 계열 방향 · 등급 길이/두께 (폭발은 원형이라 생략)
      if (heavyOK && mon && fam !== 'explosion') {
        const geo = SLASH_GEO[fam] || SLASH_GEO.meteor;
        skSlashes.push({ x: a.bx, y: a.by, dx: geo.dx, dy: geo.dy, len: [30, 38, 46, 56, 66, 78][g - 1], w: [1.7, 2.1, 2.6, 3.1, 3.7, 4.5][g - 1], age: 0, life: 0.06 + 0.006 * g, col: pal.edge });
      }
      // 3) 4각 별 스파크 — feel.sparks (4 → 36) · 첫 파동은 100%, 이후 파동은 55% · 입자 예산 비례
      const n = Math.round((firstWave ? ((e.idx | 0) === 0 ? f.sparks : Math.round(f.sparks * 0.5)) : Math.max(2, Math.round(f.sparks * 0.5))) * starK);
      for (let i = 0; i < n; i++) {
        const ang = hash(i + (e.wave | 0) * 17, g * 3.1 + 1.7) * TAU;
        const sp = 56 + hash(i, 7.7 + g) * (100 + 34 * g);
        const col = g === 6 ? PRISM[i % PRISM.length] : (i % 3 === 0 ? pal.hot : (i % 3 === 1 ? pal.main : pal.edge));
        skStars.push({ x: a.bx + (hash(i, 2.2) - 0.5) * 10, y: a.by + (hash(i, 4.4) - 0.5) * 10, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 26, age: 0, life: 0.22 + hash(i, 9.1) * 0.28, r: 2.4 + hash(i, 5.5) * (2.0 + 0.72 * g), col: col, grav: 90 });
      }
      // 4) 십자 글린트 — 등급 커짐
      if (heavyOK) glints.push({ x: a.bx, y: a.by, r: 4.4 + 1.05 * g, age: 0, dur: 0.07 + 0.004 * g, big: g >= 4 });
      // 5) 지면 충격파 링 — feel.rings (0 → 3) · 첫 파동의 첫 명중에만 (파동마다 6명중 → 링 24개 겹침 방지)
      if (firstWave && (e.idx | 0) === 0 && f.rings > 0 && heavyOK) {
        for (let i = 0; i < f.rings; i++) {
          skRings.push({ x: a.mx + (i - (f.rings - 1) / 2) * 8, age: 0, delay: i * 0.055, life: 0.34 + 0.05 * i, r0: 10 + i * 4, r1: 46 + 12 * g - i * 7, col: g === 6 ? '255,255,255' : hexRgb(i % 2 && g >= 5 ? PRISM[i % PRISM.length] : pal.edge), w: 2.0 + 0.24 * g, fill: false });
        }
        // 신화 이상은 바닥 충격파 채움 한 겹 추가
        if (g >= 5) skRings.push({ x: a.mx, age: 0, delay: 0, life: 0.24, r0: 6, r1: 44 + 12 * g, col: g === 6 ? '124,245,255' : hexRgb(pal.glow), w: 1, fill: true });
      }
      // 6) 큰 별 팝 — 전설 이상 첫 파동의 첫 명중
      if (firstWave && (e.idx | 0) === 0 && g >= 4 && mon && heavyOK) {
        nebulaPops.push({ x: a.bx, y: a.by, age: 0, life: 0.24 + 0.02 * g });
      }
      // 7) 데미지 숫자 — 등급 팝 (g1 2.6 → g6 4.8) · 등급 색/발광 · 한 파동당 앞쪽 4마리까지만(숫자 벽 방지)
      const isNeb = !!e.nebula;
      if (isNeb && heavyOK) nebulaBurst(a.bx, a.by);
      const numCap = g >= 5 ? 2 : (g >= 4 ? 3 : 4);
      if ((e.idx | 0) < numCap) {
        // 세로 18px 행 간격 + 파동마다 x +14px 씩 밀어 g6 다중 파동 숫자가 4겹으로 뭉치지 않게
        const rows = g >= 5 ? 4 : (g >= 3 ? 3 : 2);
        const wvN = e.wave | 0;
        const row = ((e.idx | 0) + wvN) % rows;
        const nxs = Math.max(fieldLeft + 24, Math.min(fieldLeft + fieldW - 24, a.mx + 10 + (row % 2 ? 10 : 0) + (wvN % 3) * 14));
        nums.push({
          x: nxs, y: a.by - 44 - row * 18, vx: 5, rise: isNeb ? 24 : 15 + g * 1.2,
          age: 0, life: isNeb ? 0.86 : (g >= 5 ? 0.34 : (g >= 4 ? 0.42 : 0.5 + 0.02 * g)), text: fmtBigR(e.dmg), kind: isNeb ? 'nebula' : (e.numKind || 'g1'), owner: e.m || mon,
        });
        // ☀️🌙⭐ 상성 유리 적중 — 데미지 숫자 위에 금빛 WEAK! (×1.30)
        if (e.weak) nums.push({
          x: nxs, y: a.by - 44 - row * 18 - 20, vx: 5, rise: 15 + g * 1.2,
          age: 0, life: isNeb ? 0.86 : (g >= 5 ? 0.40 : 0.52 + 0.02 * g), text: 'WEAK!', kind: 'weak', owner: e.m || mon,
        });
      } else if (e.weak) {
        nums.push({ x: a.mx + 16, y: a.by - 62, vx: 5, rise: 14, age: 0, life: 0.5, text: 'WEAK!', kind: 'weak', owner: e.m || mon });
      }
    }

    // ① 유성 일섬 — v3.2 skills-fix2: 따뜻한 금색 코어 혜성(5F 스트립 · 2번 프레임 초승달 잔상 제거본) + 발사점→머리 끊김 없는 테이퍼 꼬리/불티
    //   + 착탄 폭발·충격 링 2겹·파편·지면 균열 (좌→우 → · 비행 0.17s → 착탄)
    const M16_METEOR_T = [0.00, 0.055, 0.115, 0.30, 0.56];
    function drawMeteorFx(sk, S) {
      if (!fx16('meteor')) return;
      const cfg = sk.cfg, g = sk.grade | 0;
      const wt = waveTimes(cfg);
      const gs = z3gs(g);
      const FLY = 0.17;
      const sx0 = sk.castX + 10, sy0 = groundY - 84;
      let endX = sk.castX + 420;
      if (sk.xs && sk.xs.length) endX = Math.max(endX, sk.xs[sk.xs.length - 1] + 26);
      endX = Math.min(fieldLeft + fieldW - 14, endX);
      const ex1 = endX, ey1 = groundY - 30;
      const rot = Math.atan2(ey1 - sy0, ex1 - sx0);
      const base = 104;
      let latest = -1;
      for (let i = 0; i < wt.length; i++) { const tf0 = sk.age - (wt[i] - FLY); if (tf0 >= 0 && tf0 < 0.62) latest = i; }
      for (let i = 0; i < wt.length; i++) {
        const tFx = sk.age - (wt[i] - FLY);
        if (tFx < 0 || tFx > 0.62) continue;
        const isOld = i < latest;
        const tau = clamp(tFx / FLY, 0, 1);
        const p = Math.pow(tau, 1.25);
        const hx = sx0 + (ex1 - sx0) * p, hy = sy0 + (ey1 - sy0) * p;
        const a = sk.fade * (isOld ? 0.22 : 1) * clamp(tFx / 0.02, 0, 1);
        if (a <= 0.012) continue;
        const isFly = tFx < FLY;
        const fr = tFx < 0.035 ? 0 : (tFx < 0.095 ? 1 : (tFx < 0.215 ? 2 : (tFx < 0.44 ? 3 : 4)));
        const aOut = fr === 4 ? clamp(1 - (tFx - 0.44) / 0.20, 0, 1) : 1;
        const aa = a * aOut;
        const w = base * (1.25 + 0.08 * g) * gs, h = base * (0.62 + 0.02 * g) * gs;
        if (isFly) {
          // ── 테이퍼 꼬리: 발사점(sx0,sy0) → 머리(hx,hy)까지 끊김 없이 가늘어지는 금빛 꼬리 ──
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const n = 26;
          for (let k = 0; k < n; k++) {
            const q = k / (n - 1);
            const tx = sx0 + (hx - sx0) * q, ty = sy0 + (hy - sy0) * q;
            ctx.strokeStyle = 'rgba(255,' + Math.round(150 + 70 * q) + ',60,' + ((0.10 + 0.52 * q) * aa).toFixed(3) + ')';
            ctx.lineWidth = 1.6 + 11 * q * gs + g * 0.8 * q; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(tx - Math.cos(rot) * (9 + 12 * q), ty - Math.sin(rot) * (9 + 12 * q)); ctx.lineTo(tx, ty); ctx.stroke();
          }
          // 따뜻한 금색 코어 (가는 밝은 선 — 흰색이 아닌 금빛)
          const cg = ctx.createLinearGradient(sx0, sy0, hx, hy);
          cg.addColorStop(0, 'rgba(255,190,90,0)');
          cg.addColorStop(0.5, 'rgba(255,214,120,' + (0.5 * aa).toFixed(3) + ')');
          cg.addColorStop(1, 'rgba(255,238,180,' + (0.95 * aa).toFixed(3) + ')');
          ctx.strokeStyle = cg; ctx.lineWidth = 2.4 + g * 0.35; ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(hx, hy); ctx.stroke();
          // 불티 — 꼬리를 따라 흔들리며 흩날린다
          const nS = 12 + g * 5;
          for (let k = 0; k < nS; k++) {
            const ph = (sk.age * (1.5 + 0.28 * (k % 3)) + hash(k, 2.7)) % 1;
            const alongQ = Math.max(0, 1 - ph) * p;
            const ox = -Math.sin(rot), oy = Math.cos(rot);
            const spread = (hash(k, 5.3) - 0.5) * h * 0.75 * (0.35 + ph);
            pstar(sx0 + (hx - sx0) * alongQ + ox * spread, sy0 + (hy - sy0) * alongQ + oy * spread, 1.5 + hash(k, 3.1) * 1.8 * gs, (1 - ph) * 0.8 * aa, k % 3 === 0 ? '#fff6d8' : (k % 3 === 1 ? '#ffd76a' : '#ff9a3c'));
          }
          // 머리 글로우 — 따뜻한 금색 코어
          skGlow(hx + Math.cos(rot) * w * 0.30, hy + Math.sin(rot) * w * 0.30, 16 + g * 3.4, 'rgba(255,205,96,0.85)', 0.34 * aa);
          if (g >= 3) pstar(hx + Math.cos(rot) * w * 0.30, hy + Math.sin(rot) * w * 0.30, 5 + g * 1.8, 0.85 * aa, '#fff3c8');
          ctx.restore();
        } else {
          // ── 착탄: 폭발 플래시 + 충격 링 2겹 + 파편 + 지면 균열 ──
          const ti = tFx - FLY;
          const kI = clamp(ti / 0.42, 0, 1);
          const fa = Math.pow(1 - kI, 1.5) * a;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          if (kI < 0.34) { const kf = kI / 0.34; skGlow(ex1, ey1 - 18, (34 + 12 * g) * (0.6 + 0.9 * kf), 'rgba(255,190,80,0.9)', 0.62 * (1 - kf) * a); skGlow(ex1, ey1 - 18, 14 + 6 * g, '#fff6d8', 0.72 * (1 - kf) * a); }
          const rr1 = 16 + (62 + 10 * g) * easeOutCubic(kI), rr2 = 10 + (36 + 6 * g) * easeOutCubic(kI);
          skRing(ex1, groundY - 1, rr1, rr1 * 0.34, '#ffb84a', 0.85 * fa, 2.4 + g * 0.3);
          if (kI < 0.8) skRing(ex1, groundY - 1, rr2, rr2 * 0.34, '#fff3c8', 0.7 * fa, 1.6 + g * 0.2);
          const nP = 16 + g * 2;
          for (let s = 0; s < nP; s++) {
            const ang = (s / nP) * TAU + hash(s, 3.3) * 0.4, sp = (50 + 30 * g) * (0.38 + 0.7 * hash(s, 4.1));
            const dxp = Math.cos(ang) * sp * ti, dyp = Math.sin(ang) * sp * ti * 0.72 - 34 * ti + 150 * ti * ti;
            const lf = clamp(1 - ti / (0.30 + 0.2 * hash(s, 9.1)), 0, 1);
            if (lf <= 0.01) continue;
            skSeg(ctx, ex1 + dxp, ey1 - 8 + dyp, ex1 + dxp - Math.cos(ang) * 12, ey1 - 8 + dyp - Math.sin(ang) * 8, 2.2, s % 3 === 0 ? '#ffffff' : (s % 3 === 1 ? '#ffd76a' : '#ff9a3c'), 0.9 * lf * a);
          }
          if (ti < 0.5) {
            const kc = clamp(ti / 0.16, 0, 1), ca = clamp(1 - (ti - 0.16) / 0.34, 0, 1) * a;
            if (ca > 0.01) {
              for (let c2 = 0; c2 < 4; c2++) {
                const dir = c2 % 2 ? 1 : -1, len = (30 + 16 * g) * kc * (0.7 + 0.3 * hash(c2, 1.7));
                let px = ex1, py = groundY;
                for (let s2 = 0; s2 < 5; s2++) {
                  const nx = px + dir * len / 5 * (0.8 + 0.4 * hash(c2 * 7 + s2, 2.3)), ny = py + (hash(c2 * 5 + s2, 4.7) - 0.5) * 5;
                  skSeg(ctx, px, py, nx, ny, 2.0, c2 % 2 ? '#ffb347' : '#ffe9a8', 0.8 * ca);
                  px = nx; py = ny;
                }
              }
            }
          }
          ctx.restore();
        }
        // 혜성 본체 — 금색 5F 스트립을 진행 방향(rot)으로
        if (isFly || fr <= 2) fx16BlitWH('meteor', fr, hx, hy, w, h, aa, rot, 'lighter');
        else fx16BlitWH('meteor', fr, ex1, ey1 - 22, w * 1.1, h * 1.1, aa, rot, 'lighter');
        z3Note({ skill: 'meteor', i: i, fr: fr, x: Math.round(hx), y: Math.round(hy), w: Math.round(w), h: Math.round(h), rot: +(rot * 180 / Math.PI).toFixed(1), p: +p.toFixed(3) });
      }
    }

    // 유성 일섬(모든 등급): 등급색 잔상 + 대시 속도선 — 영웅·몬스터보다 뒤(먼저)에 그리는 패스
    function drawMeteorBack(sk, time) {
      const cfg = sk.cfg, g = sk.grade | 0, pal = skPal(sk.id);
      const HM = window.V2.HERO, HS = HM.scale;
      const age = sk.age, aFade = sk.fade;
      const dw = Math.round(HM.w * HS), dh = Math.round(HM.h * HS);
      const fy = Math.round(groundY - HM.footY * HS);
      const frames = ['attack2_1', 'attack2_2', 'attack2_4'];
      const cols = g >= 5 ? [pal.edge, pal.main, pal.hot] : [pal.main, pal.edge, pal.main];
      const nG = g >= 5 ? 4 : (g >= 3 ? 3 : 2);
      for (let i = 0; i < nG; i++) {
        const fi = i % 3;
        const born = 0.04 + i * 0.032;
        if (age < born) continue;
        const a = (0.92 - i * 0.12) * clamp(1 - (age - born) / 0.36, 0, 1) * aFade;
        if (a <= 0.012) continue;
        const f = frames[fi];
        const sil = silhouette(sk.gender, f, cols[fi]);
        if (!sil) continue;
        const px = sk.castX + cfg.dash * (i / Math.max(1, nG - 1)) * 0.92;
        const fx0 = Math.round(px - anchorFor(sk.gender, f) * HS);
        const fy0 = fy + Math.round(headDyFor(sk.gender, f) * (dh / HM.h));
        ctx.save(); ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = a * 0.44; ctx.drawImage(sil, fx0, fy0, dw, dh);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.30; ctx.drawImage(sil, fx0, fy0, dw, dh);
        ctx.restore();
      }
      if (age >= 0.03 && age <= 0.34) {
        const k = clamp(1 - (age - 0.03) / 0.3, 0, 1) * aFade;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const lines = 4;   // 속도선은 4줄 고정 (g6 10줄 → 파스텔 바코드 방지)
        for (let i = 0; i < lines; i++) {
          const yy = groundY - 74 + (i * 70 / lines) + (hash(i, 3) - 0.5) * 6;
          const len = 24 + hash(i, 5) * (18 + 5 * g);
          const x0 = sk.castX - 12 - (1 - k) * 14;
          skSeg(ctx, x0, yy, x0 - len, yy, 1.2 + g * 0.15, i % 2 ? pal.hot : pal.main, 0.5 * k);
        }
        ctx.restore();
      }
    }

    // 초승달 검파(모든 등급) — 검끝에 모이는 기운 (발사 전)
    // 초승달 검파(모든 등급) — 검끝에 모이는 기운 (발사 전) — v2.4 새 스트립 1F 초승달 씨앗이 커진다
    function drawCrescentCharge(sk, cfg, pal) {
      const age = sk.age, launch = cfg.launchT;
      if (age > launch + 0.06) return;
      const HM = window.V2.HERO, SW = activeSword.geo || window.V2.SWORD, HS = HM.scale;
      const g = sk.gender;
      const gp = HM.grip[g] && HM.grip[g].windup;
      if (!gp) return;
      const dw = Math.round(HM.w * HS), dh = Math.round(HM.h * HS);
      const fx0 = Math.round(sk.castX - anchorFor(g, 'windup') * HS);
      const fy0 = Math.round(groundY - HM.footY * HS);
      const gx = fx0 + (gp[0] + 0.5) * (dw / HM.w), gy = fy0 + (gp[1] + 0.5) * (dh / HM.h);
      const C = window.V2Combat.CFG, ARM = C.ARM[g] || C.ARM.male;
      const ang = (ARM.windup + SW.rot) * RAD;
      const bx = gx + Math.sin(ang) * 44, by = gy - Math.cos(ang) * 44;
      const k = clamp(age / launch, 0, 1);
      const grade = sk.grade | 0;
      const r = (4 + 7 * k + Math.sin(age * 42) * 1.2) * (0.85 + 0.07 * grade);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      skGlow(bx, by, r + 9 + grade * 2, pal.glow, 0.20 + 0.10 * k);
      pstar(bx, by, 3 + 5 * k + grade, 0.5, pal.hot);
      ctx.restore();
      if (age >= 0.03) {
        const k2 = clamp((age - 0.03) / Math.max(0.06, launch - 0.06), 0, 1);
        const sz = (34 + 54 * k2) * (0.86 + 0.06 * grade);
        fx16Blit('crescent', 0, bx, by, sz, Math.min(1, k2 * 1.5), -0.25 + 0.2 * k2, 'lighter');
      }
    }

    // 초승달 검파(모든 등급) — 8F 아트(fx_crescent_wave_1..8, 192×224)가 파동을 따라 날아간다
    const CRESCENT_FLY_T = [0.00, 0.04, 0.09, 0.14, 0.24, 0.30, 0.37, 0.44, 0.51];
    // ② 초승달 검파(모든 등급) — v2.4 ✨ 새 6F 스트립(crescent · 푸른 초승달 파동)이 발사점에서 오른쪽으로 날아간다
    //   · 파동 i 는 wt[i] 부터 · 시각 경계 [0, 0.05, 0.10, 0.17, 0.26, 0.36, 0.50] — 작은 초승달 → 큰 초승달 → 별가루로 소멸
    const C16_CRESCENT_T = [0.00, 0.05, 0.10, 0.17, 0.26, 0.36, 0.50];
    // 초승달 검파 — 등급별 연출 (일반 → 성좌). 단계가 오를수록 요소가 하나씩 추가된다.
    const CR6 = [
      { main: '#c8cede', edge: '#ffffff', deep: '#565c74', r: 18, blades: 1, trail: 1, spark: 4,  ring: 0, cross: 0, dim: 0,    lines: 0,  shake: 0 },
      { main: '#56b6ff', edge: '#e2f4ff', deep: '#1d4ead', r: 23, blades: 1, trail: 3, spark: 7,  ring: 0, cross: 0, dim: 0,    lines: 0,  shake: 0 },
      { main: '#ff9447', edge: '#fff0d0', deep: '#8a3c10', r: 28, blades: 2, trail: 3, spark: 10, ring: 1, cross: 0, dim: 0,    lines: 0,  shake: 0 },
      { main: '#ffd04a', edge: '#fffbe0', deep: '#8a5400', r: 34, blades: 2, trail: 4, spark: 13, ring: 1, cross: 1, dim: 0.14, lines: 0,  shake: 3 },
      { main: '#c98bff', edge: '#ffffff', deep: '#5a1a9e', r: 42, blades: 3, trail: 5, spark: 16, ring: 2, cross: 1, dim: 0.30, lines: 14, shake: 5 },
      { main: '#7cf5ff', edge: '#ffffff', deep: '#2a5fd6', r: 52, blades: 3, trail: 6, spark: 20, ring: 3, cross: 1, dim: 0.44, lines: 26, shake: 7 },
    ];
    const CR_SPEED = 760, CR_PRISM = ['#7cf5ff', '#c98bff', '#ff8ad8', '#ffe27a'];
    function crBlade(x, y, r, col, a) {
      if (a <= 0.01) return;
      ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = col;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) { const q = -1.45 + 2.9 * i / 14; ctx.lineTo(x + Math.cos(q) * r * 0.62, y + Math.sin(q) * r); }
      for (let i = 14; i >= 0; i--) { const q = -1.45 + 2.9 * i / 14; ctx.lineTo(x + Math.cos(q) * r * 0.62 - Math.cos(q) * r * 0.36, y + Math.sin(q) * r); }
      ctx.closePath(); ctx.fill();
    }
    function crLine(x0, y0, x1, y1, col, w, a) {
      ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    function drawCrescentFx(sk, S, time) {
      const gi = Math.max(0, Math.min(5, (sk.grade | 0) - 1)), c = CR6[gi], wt = waveTimes(sk.cfg);
      const hy = groundY - 34, x0 = sk.castX + 30, xEnd = fieldLeft + fieldW + 60;
      const xs = (sk.xs && sk.xs.length) ? sk.xs : [sk.castX + 130];
      const first = sk.age - wt[0], fade = sk.fade;
      ctx.save();
      // 전설+ 전장 어두워짐
      if (c.dim && first > -0.2 && first < 0.6) {
        ctx.globalAlpha = c.dim * clamp((first + 0.2) / 0.12, 0, 1) * clamp((0.6 - first) / 0.2, 0, 1) * fade;
        ctx.fillStyle = '#080420'; ctx.fillRect(fieldLeft - 40, groundY - 500, fieldW + 80, 640);
      }
      ctx.globalCompositeOperation = 'lighter';
      // 기 모으기: 영웅+ 부터, 등급이 높을수록 많이
      if (gi >= 2 && first < 0 && first > -0.2) {
        const k = clamp((first + 0.2) / 0.2, 0, 1), n = 6 + gi * 3;
        for (let i = 0; i < n; i++) {
          const an = i * TAU / n, d = 14 + 60 * (1 - k);
          crLine(x0 + Math.cos(an) * (d + 14), hy + Math.sin(an) * (d + 14), x0 + Math.cos(an) * d, hy + Math.sin(an) * d, c.main, 2, k * fade);
        }
      }
      for (let w = 0; w < wt.length; w++) {
        const t = sk.age - wt[w];
        if (t < 0 || t > 0.8) continue;
        const x = x0 + t * CR_SPEED, grow = 0.55 + 0.45 * clamp(t / 0.08, 0, 1);
        const r = c.r * grow * (w ? 0.75 : 1);
        if (x < xEnd) {
          for (let i = c.trail; i >= 1; i--) crBlade(x - i * (9 + gi * 2), hy, r * (1 - i * 0.07), gi === 5 ? CR_PRISM[i % 4] : c.deep, (0.75 - i * 0.1) * fade);
          for (let b = c.blades - 1; b >= 0; b--) {
            const bx = x - b * r * 0.55, br = r * (1 - b * 0.18);
            crBlade(bx + 4, hy, br * 1.16, c.deep, 0.8 * fade);
            crBlade(bx, hy, br, c.main, 0.95 * fade);
            crBlade(bx - 2, hy, br * 0.72, c.edge, fade);
          }
        }
        // 적을 통과하는 순간의 타격
        for (let j = 0; j < xs.length && j < 8; j++) {
          const q = t - Math.max(0, xs[j] - x0) / CR_SPEED;
          if (q < 0 || q > 0.34) continue;
          const k = q / 0.34, out = easeOutCubic(k), ex = xs[j];
          if (q < 0.08 && w === 0) {                          // 흰 타격 별
            const R = 10 + gi * 5;
            ctx.globalAlpha = (1 - q / 0.08) * fade; ctx.fillStyle = '#ffffff'; ctx.beginPath();
            for (let i = 0; i < 8; i++) { const an = i * TAU / 8 + j, rr = i % 2 ? R * 0.22 : R; ctx.lineTo(ex + Math.cos(an) * rr, hy + Math.sin(an) * rr); }
            ctx.closePath(); ctx.fill();
          }
          if (c.cross) {                                      // 전설+ X자 절단선
            const L = (22 + gi * 7) * Math.min(1, q / 0.05);
            crLine(ex - L, hy - L * 0.6, ex + L, hy + L * 0.6, c.main, 6 * (1 - k), (1 - k) * fade);
            crLine(ex - L, hy + L * 0.6, ex + L, hy - L * 0.6, c.edge, 3 * (1 - k), (1 - k) * fade);
          }
          const n = w ? Math.ceil(c.spark / 2) : c.spark;     // 픽셀 파편
          for (let i = 0; i < n; i++) {
            const an = i * TAU / n + j * 0.7, d = 8 + (22 + gi * 8 + (i * 13 % 17)) * out, sz = 2 + (i % 3 === 0 ? 2 : 0);
            ctx.globalAlpha = (1 - k) * fade; ctx.fillStyle = gi === 5 ? CR_PRISM[i % 4] : (i % 3 ? c.main : c.edge);
            ctx.fillRect(Math.round(ex + Math.cos(an) * d), Math.round(hy + Math.sin(an) * d * 0.8 + 30 * q), sz, sz);
          }
          for (let i = 0; i < (w ? 0 : c.ring); i++) {        // 영웅+ 바닥 충격파
            const rr = (10 + (26 + gi * 6 + i * 12) * out);
            ctx.globalAlpha = (1 - k) * 0.8 * fade; ctx.strokeStyle = i ? c.edge : c.main; ctx.lineWidth = 2;
            ctx.beginPath();
            for (let a = 0; a <= 24; a++) ctx.lineTo(ex + Math.cos(a * TAU / 24) * rr, groundY - 1 + Math.sin(a * TAU / 24) * rr * 0.26);
            ctx.stroke();
          }
        }
      }
      // 신화·성좌: 첫 타격에 집중선
      if (c.lines && first >= 0.1 && first < 0.28) {
        const k = (first - 0.1) / 0.18, cx = (xs[0] + xs[xs.length - 1]) / 2;
        for (let i = 0; i < c.lines; i++) {
          const an = i * TAU / c.lines, d = 70 + 90 * k + (i % 3) * 14;
          crLine(cx + Math.cos(an) * d, hy + Math.sin(an) * d * 0.8, cx + Math.cos(an) * (d + 80), hy + Math.sin(an) * (d + 80) * 0.8, gi === 5 ? CR_PRISM[i % 4] : c.main, i % 4 ? 1.5 : 3.5, (1 - k) * fade);
        }
      }
      ctx.restore();
    }

    // ③ 별빛 심판 v3.0 — 사용자 손그림 스토리보드 그대로:
    //   영웅(왼쪽 아래)이 검을 위로 치켜들면, 오른쪽 위 하늘에서 고대 룬이 새겨진 거대 대검이 대각선으로 내려꽂혀
    //   적 줄을 한 번에 관통한다 (하늘 균열 → 대각선 낙하 → 착탄 → 지면 충격파 → 별빛 폭발 → 룬 파편)
    //   · 등급 1~6 크기: L = 130 × feel.scale × (1 + 0.16(g−1)) · 검신 반폭 HW = 10.5 × feel.scale × (1 + 0.13(g−1))
    //   · 룬 각인 수 = 2 + g · 등급 6 성좌 = 오로라 리본 + 브리프 암전 + 컷인 띠 + 강한 충격 (전부 코드 드로잉 = 에셋 0)
    // 🛠️ v3.1 — 사용자 콘티대로 대검 방향 ↘ 반전: 왼쪽 위 → 오른쪽 아래로 내려꽂힌다 (ZIP3 judgement 와 동일)
    //   b = 팁→자루(왼쪽 위) · n = 검신 법선 (하늘 균열·잔상·검신이 모두 이 벡터를 따르므로 한 곳만 바꾸면 전부 일치)
    const JDIR = { bx: -0.50, by: -0.866, nx: -0.866, ny: 0.50 };
    function jdBladePoly(tx, ty, bl, HW) {
      const B = JDIR, px = B.bx * bl, py = B.by * bl, sh = 0.10 * bl;
      return [
        [tx, ty],
        [tx + B.bx * sh + B.nx * HW * 0.62, ty + B.by * sh + B.ny * HW * 0.62],
        [tx + px + B.nx * HW, ty + py + B.ny * HW],
        [tx + px - B.nx * HW, ty + py - B.ny * HW],
        [tx + B.bx * sh - B.nx * HW * 0.62, ty + B.by * sh - B.ny * HW * 0.62],
      ];
    }
    function jdPoly(pts) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) { if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else ctx.lineTo(pts[i][0], pts[i][1]); }
      ctx.closePath();
    }
    // 룬 문자 1개 — 마름모 + 고리 + 십자 획 (가산 합성으로 빛난다)
    function jdRune(x, y, rot, s, col, a, t) {
      if (a <= 0.01) return;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, a); ctx.strokeStyle = col; ctx.fillStyle = col;
      ctx.lineWidth = Math.max(1, s * 0.16);
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.72, 0); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s * 0.30, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s * 1.35); ctx.lineTo(0, s * 1.35); ctx.moveTo(-s * 0.95, 0); ctx.lineTo(s * 0.95, 0); ctx.stroke();
      const tw = 0.65 + 0.35 * Math.sin(t * 9 + rot * 3);
      ctx.globalAlpha = Math.min(1, a * tw); ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, Math.max(1, s * 0.12), 0, TAU); ctx.fill();
      ctx.restore();
    }
    // 거대 룬 대검 본체 — (tx,ty)=검끝 · L=전체 길이 · HW=검신 반폭 · a=알파 · g=등급
    function jdDrawSword(tx, ty, L, HW, g, a, pal, runeT, crackK) {
      if (a <= 0.008) return;
      const B = JDIR, bl = L * 0.80, hiltL = L * 0.145;
      const gx = tx + B.bx * bl, gy = ty + B.by * bl;
      const poly = jdBladePoly(tx, ty, bl, HW);
      ctx.save();
      // ① 바깥 글로우 (희귀+ — 등급 비례) — 검신 실루엣을 굵게 덧칠한 가산 빛무리
      if (g >= 2) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        jdPoly(poly); ctx.globalAlpha = Math.min(1, a * (0.16 + 0.045 * g));
        ctx.fillStyle = pal.glow; ctx.lineJoin = 'round'; ctx.lineWidth = HW * 0.9; ctx.strokeStyle = pal.glow;
        ctx.stroke(); ctx.fill();
        ctx.restore();
      }
      // ② 검신 — 끝(edge) → 가드(main → 흰빛) 그라디언트 + 가장자리 하이라이트
      const gr = ctx.createLinearGradient(tx, ty, gx, gy);
      gr.addColorStop(0, pal.edge); gr.addColorStop(0.35, pal.main); gr.addColorStop(1, '#ffffff');
      ctx.globalAlpha = Math.min(1, a);
      jdPoly(poly); ctx.fillStyle = gr; ctx.fill();
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.4, HW * 0.16); ctx.strokeStyle = pal.edge; ctx.globalAlpha = Math.min(1, a * 0.95); ctx.stroke();
      // ③ 혈홈(fuller) — 가운데 어두운 홈
      ctx.globalAlpha = Math.min(1, a * 0.55); ctx.strokeStyle = 'rgba(30,34,70,1)';
      ctx.lineWidth = Math.max(1.2, HW * 0.22); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx + B.bx * bl * 0.16, ty + B.by * bl * 0.16); ctx.lineTo(gx - B.bx * bl * 0.06, gy - B.by * bl * 0.06); ctx.stroke();
      // ④ 룬 각인 — 검신 중심선을 따라 2 + g 개 (별빛 가산)
      const nR = 2 + g;
      for (let r = 0; r < nR; r++) {
        const u = 0.24 + 0.68 * (r / (nR - 1));
        const rx = tx + B.bx * bl * u, ry = ty + B.by * bl * u;
        const rs = Math.min(HW * 0.66, bl * 0.05) * (0.85 + 0.25 * hash(r, g));
        const flick = 0.55 + 0.45 * Math.sin(runeT * 7.5 + r * 1.7);
        jdRune(rx, ry, Math.atan2(B.by, B.bx) + Math.PI / 4, rs, (r % 3 === 0) ? '#ffffff' : (g >= 5 ? pal.glow : pal.edge), a * (0.55 + 0.45 * flick), runeT + r);
      }
      // ⑤ 가드(십자 코등이) + 보석 + 자루 + 폼멜 — 자루 방향(로컬 +x)으로 회전
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(Math.atan2(B.by, B.bx));
      ctx.globalAlpha = Math.min(1, a);
      const gl = HW * 2.15, gt = HW * 0.46;
      const gg = ctx.createLinearGradient(0, -gl, 0, gl);
      gg.addColorStop(0, pal.edge); gg.addColorStop(0.5, '#fff6d0'); gg.addColorStop(1, pal.edge);
      ctx.fillStyle = gg; ctx.strokeStyle = 'rgba(28,24,60,0.85)'; ctx.lineWidth = Math.max(1, gt * 0.28);
      ctx.beginPath(); ctx.moveTo(0, -gl); ctx.lineTo(gt, -gl * 0.82); ctx.lineTo(gt, gl * 0.82); ctx.lineTo(0, gl); ctx.lineTo(-gt, gl * 0.82); ctx.lineTo(-gt, -gl * 0.82); ctx.closePath(); ctx.fill(); ctx.stroke();
      // 자루
      ctx.fillStyle = pal.deep || '#4a4f7a'; ctx.globalAlpha = Math.min(1, a * 0.95);
      ctx.beginPath(); ctx.rect(0, -HW * 0.30, hiltL, HW * 0.60); ctx.fill(); ctx.stroke();
      // 폼멜
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(hiltL, 0, HW * 0.66, 0, TAU); ctx.fill(); ctx.stroke();
      // 중앙 보석 (가산)
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a * (0.7 + 0.3 * Math.sin(runeT * 8)));
      ctx.fillStyle = pal.glow; ctx.beginPath(); ctx.arc(0, 0, HW * 0.42, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, HW * 0.20, 0, TAU); ctx.fill();
      ctx.restore();
      // ⑥ 성좌 — 가드 뒤 별자리 룬 원 (회전하는 별 원)
      if (g >= 6) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(gx, gy);
        const Rc = HW * 2.9, rot = runeT * 0.9;
        ctx.globalAlpha = Math.min(1, a * 0.7);
        ctx.strokeStyle = pal.glow; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, Rc, 0, TAU); ctx.stroke();
        for (let s = 0; s < 8; s++) {
          const an = rot + (s / 8) * TAU, rr = s % 2 ? Rc : Rc * 0.82;
          pstar(Math.cos(an) * rr, Math.sin(an) * rr, 3.2 + 1.4 * Math.sin(runeT * 5 + s), 0.95 * a, s % 2 ? '#ffffff' : PRISM[s % PRISM.length]);
        }
        ctx.restore();
      }
      // ⑦ 착탄 뒤 균열선 — 검신이 바스러지기 시작할 때 금 가는 선
      if (crackK > 0.01) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a * crackK * 0.9);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, HW * 0.10); ctx.lineCap = 'round';
        for (let c = 0; c < 4; c++) {
          const u = 0.2 + 0.17 * c + 0.06 * hash(c, 4.4);
          const bx0 = tx + B.bx * bl * u, by0 = ty + B.by * bl * u;
          const side = c % 2 ? 1 : -1;
          ctx.beginPath(); ctx.moveTo(bx0 - B.nx * HW * 0.7 * side, by0 - B.ny * HW * 0.7 * side);
          ctx.lineTo(bx0 + B.nx * HW * 0.2 * side + B.bx * 6, by0 + B.ny * HW * 0.2 * side + B.by * 6);
          ctx.lineTo(bx0 + B.nx * HW * 0.8 * side, by0 + B.ny * HW * 0.8 * side);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }
    const J16_T = [0.00, 0.05, 0.095, 0.16, 0.235, 0.31, 0.40, 0.50, 0.64];   // (v2.9 8F 타이밍 — 하위 호환 상수)
    function drawJudgementFx(sk, S) {
      const cfg = sk.cfg, pal = skPal(sk.id), g = sk.grade | 0;
      const A = (sk.anchors && sk.anchors.length) ? sk.anchors : [sk.castX + 110];
      const wt = waveTimes(cfg);
      const F = cfg.swordFall || 0.16;
      const sc = cfg.scale || (cfg.feel && cfg.feel.scale) || 1;
      const L = 130 * sc * (1 + 0.16 * (g - 1));        // 전체 검 길이 — 일반 130 → 성좌 약 398 (화면을 가로지르는 거대 대검)
      const HW = 10.5 * sc * (1 + 0.13 * (g - 1));      // 검신 반폭 — 일반 10.5 → 성좌 약 29
      const B = JDIR;
      let latest = -1;
      for (let i = 0; i < wt.length; i++) { const tf0 = sk.age - wt[i]; if (tf0 >= 0 && tf0 < F + 0.72) latest = i; }
      for (let i = 0; i < wt.length; i++) {
        const tf = sk.age - wt[i];
        if (tf < 0 || tf > F + 0.78) continue;
        const ax = A[Math.min(A.length - 1, Math.floor(i * A.length / cfg.hits))];
        const isOld = i < latest;
        const base = sk.fade * (isOld ? 0.42 : 1);
        const tx0 = ax, ty0 = groundY - 5;
        // ① 성좌 — 브리프 암전 + 오로라 리본 (낙하 직전 ~ 착탄 후)
        if (g >= 6) {
          const kd = clamp(tf / 0.07, 0, 1) * clamp(1 - (tf - (F + 0.26)) / 0.24, 0, 1);
          if (kd > 0.01) {
            ctx.save(); ctx.globalAlpha = 0.30 * kd * base; ctx.fillStyle = '#05091e';
            ctx.fillRect(fieldLeft - 4, 0, fieldW + 8, groundY + 8); ctx.restore();
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            for (let rb = 0; rb < 3; rb++) {
              const y0 = 70 + rb * 30;
              for (let s = 0; s < 18; s++) {
                const x1 = fieldLeft + (s / 17) * fieldW, x2 = fieldLeft + ((s + 1) / 17) * fieldW;
                const yy1 = y0 + Math.sin(s * 0.9 + sk.age * 3.4 + rb) * 16, yy2 = y0 + Math.sin((s + 1) * 0.9 + sk.age * 3.4 + rb) * 16;
                skSeg(ctx, x1, yy1, x2, yy2, 3.4, PRISM[(s + rb) % PRISM.length], 0.34 * kd * base);
              }
            }
            ctx.restore();
          }
        }
        // ② 낙하 전 — 오른쪽 위 하늘 균열 번쩍 + 대각선 빛줄기
        const p = clamp(tf / F, 0, 1);
        const offStart = L * 1.15;
        if (tf <= F + 0.12) {
          const off = offStart * (1 - Math.pow(p, 2.3));
          const sx = tx0 + B.bx * off, sy = ty0 + B.by * off;    // 대검 자루(하늘) 쪽
          const ra = (1 - clamp(tf / (F + 0.10), 0, 1)) * base;
          if (ra > 0.01) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            skGlow(sx, sy, 40 + 16 * g, pal.glow, 0.5 * ra);
            skSeg(ctx, sx, sy, sx - 70 * sc, sy - 42 * sc, 3.2 + g * 0.5, pal.main, 0.85 * ra);
            skSeg(ctx, sx, sy, sx - 70 * sc, sy - 42 * sc, 1.4, '#ffffff', 0.95 * ra);
            skSeg(ctx, sx, sy, tx0 + B.bx * off, ty0 + B.by * off, 2.4 + g * 0.4, pal.glow, 0.30 * ra);
            ctx.restore();
          }
        }
        // ③ 대검 대각선 낙하 (0..F) — 잔상 2겹 + 본체
        if (tf < F) {
          const off = offStart * (1 - Math.pow(p, 2.3));
          for (let gh = 2; gh >= 1; gh--) {
            const pp = Math.max(0, p - gh * 0.055);
            const off2 = offStart * (1 - Math.pow(pp, 2.3));
            jdDrawSword(tx0 + B.bx * off2, ty0 + B.by * off2, L, HW, g, base * (gh === 1 ? 0.34 : 0.16), pal, sk.age, 0);
          }
          jdDrawSword(tx0 + B.bx * off, ty0 + B.by * off, L, HW, g, base * clamp(p * 6, 0, 1), pal, sk.age, 0);
          // 🛠️ v3.1 검증 — 대검 방향 ↘: 검끝(tip)이 착탄점(tx0,ty0) 보다 왼쪽 위에서 내려온다
          z3Note({ skill: 'judgement', i: i, tf: +tf.toFixed(3), bx: B.bx, by: B.by, tipX: Math.round(tx0 + B.bx * off), tipY: Math.round(ty0 + B.by * off), tx: Math.round(tx0), ty: Math.round(ty0), dir: ((B.bx * off) < 0 && (B.by * off) < 0) ? 'se' : 'sw' });
        } else {
          // ④ 착탄 후 (F..F+0.78) — 대검은 꽂힌 채 잠시 남고 → 룬 파편으로 바스러지며 페이드
          const ti = tf - F;
          const stay = 0.14 + 0.02 * g;
          const sa = clamp(1 - Math.max(0, ti - stay) / 0.30, 0, 1);
          if (sa > 0.01) jdDrawSword(tx0, ty0 + Math.min(10, ti * 40), L, HW, g, base * sa, pal, sk.age, clamp((ti - stay) / 0.30, 0, 1));
          // ④-a 착탄 플래시 — 별빛 폭발 (0.26s · 등급 비례)
          const kf = clamp(ti / 0.26, 0, 1);
          if (kf < 1) {
            const fa = Math.pow(1 - kf, 1.6) * base;
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            skGlow(tx0, ty0 - 26, 54 + 16 * g, pal.glow, 0.62 * fa);
            skGlow(tx0, ty0 - 26, 26 + 8 * g, '#ffffff', 0.70 * fa);
            const nR = 10 + 2 * g;
            for (let r = 0; r < nR; r++) {
              const ang = (r / nR) * TAU + hash(r, g + 1) * 0.4, len = (40 + 16 * g + 24 * kf) * (0.6 + 0.6 * hash(r, 3.3));
              skRay(tx0, ty0 - 26, ang, len, 1.6 + g * 0.25, r % 3 === 0 ? '#ffffff' : pal.main, 0.75 * fa);
            }
            ctx.restore();
          }
          // ④-b 대각선 충격 자국 — 검 방향으로 길게 번지는 일격 자국 (0.22s)
          const ks = clamp(ti / 0.22, 0, 1);
          if (ks < 1) {
            const sA = Math.pow(1 - ks, 1.8) * base;
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            const sx0 = tx0 - B.bx * (30 + 90 * ks) * sc * 0.8, sy0 = ty0 - B.by * (30 + 90 * ks) * sc * 0.8;
            const ex0 = tx0 + B.bx * (16 + 44 * ks), ey0 = ty0 + B.by * (16 + 44 * ks);
            skSeg(ctx, sx0, sy0, ex0, ey0, 5 + g * 1.1, pal.edge, 0.55 * sA);
            skSeg(ctx, sx0, sy0, ex0, ey0, 1.8 + g * 0.3, '#ffffff', 0.9 * sA);
            ctx.restore();
          }
          // ④-c 지면 충격파 링 (타원 2겹)
          const kr = clamp(ti / 0.36, 0, 1);
          if (kr < 1) {
            const rr = 24 + (34 + 12 * g) * easeOutCubic(kr) + 12 * sc;
            const aR = Math.pow(1 - kr, 1.4) * base;
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            skRing(tx0, groundY - 1, rr, rr * 0.30, pal.edge, 0.85 * aR, 2.0 + g * 0.35);
            if (g >= 2) skRing(tx0, groundY - 1, rr * 0.62, rr * 0.19, '#ffffff', 0.55 * aR, 1.4 + g * 0.2);
            ctx.restore();
          }
          // ④-d 별가루 파편 — 위로 튀는 4각 별
          if (ti < 0.62) {
            const nP = 10 + 5 * g;
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            for (let s = 0; s < nP; s++) {
              const ang = -Math.PI * (0.08 + 0.84 * hash(s, 2.7 + g)), sp = (70 + 34 * g) * (0.45 + 0.75 * hash(s, 4.1));
              const dx = Math.cos(ang) * sp * ti, dy = Math.sin(ang) * sp * ti + 180 * ti * ti;
              const life = clamp(1 - ti / (0.36 + 0.24 * hash(s, 9.1)), 0, 1);
              if (life <= 0.01) continue;
              pstar(tx0 + dx, ty0 - 18 + dy, 2.2 + 3.2 * hash(s, 6.6) * life + g * 0.3, 0.9 * life * base, s % 3 === 0 ? '#ffffff' : (s % 3 === 1 ? pal.main : pal.edge));
            }
            ctx.restore();
          }
        }
      }
    }

    // ✨ v3.0 등급 차별화 — 모든 스킬 공통 등급 레이어 (일반 → 성좌 · 전부 코드 드로잉)
    //  · 희귀+ 잔광 · 영웅+ 외곽 광채 · 전설+ 황금 스파크 · 신화+ 보랏·황금 플래시 · 성좌 오로라 + 컷인 띠
    function drawGradeTierFx(sk, time) {
      if (!sk || !sk.cfg) return;
      const cfg = sk.cfg, g = sk.grade | 0, f = cfg.feel || {};
      const t0 = (cfg.startT != null ? cfg.startT : 0.2);
      const age = sk.age, cx = sk.castX + 12, cy = groundY - 54;
      const col = f.flashCol || '#ffffff', sparkC = f.sparkCol || '#ffffff';
      // ① 희귀+ 잔광 — 시전 시작 뒤 0.55s 동안 시전 자리에 남는 빛
      if ((f.afterglow | 0) >= 1) {
        const k = clamp(1 - (age - t0) / 0.55, 0, 1) * clamp(age / 0.06, 0, 1) * sk.fade;
        if (k > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; skGlowSoft(cx, cy, 26 + g * 5, col, 0.20 * k); ctx.restore(); }
      }
      // ② 영웅+ 외곽 광채 — 등급 비례 2겹 광휘
      if (g >= 3) {
        const k = clamp(1 - (age - t0) / (cfg.dur + 0.2), 0, 1) * sk.fade;
        if (k > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; skGlow(cx, cy, 30 + g * 7, sparkC, 0.13 * (f.glow || 0.6) * k); skGlow(cx, cy, 16 + g * 3, '#ffffff', 0.10 * k); ctx.restore(); }
      }
      // ③ 전설+ 황금 스파크 — 시전 자리 주변을 도는 별 스파크
      if (g >= 4) {
        const n = 6 + g * 2, k = clamp(age / 0.1, 0, 1) * sk.fade;
        if (k > 0.01) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + age * (1.4 + 0.2 * g), rr = 28 + g * 5 + 10 * Math.sin(age * 5 + i);
            const tw = 0.5 + 0.5 * Math.sin(age * 11 + i * 1.9);
            pstar(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.62, 2.2 + 1.4 * tw + g * 0.2, 0.85 * k * (0.5 + 0.5 * tw), i % 2 ? sparkC : '#ffffff');
          }
          ctx.restore();
        }
      }
      // ④ 신화+ 보랏·황금 플래시 — 시전 시작 순간 화면 위 번쩍 (0.2s)
      if (g >= 5) {
        const k = clamp(1 - Math.abs(age - t0) / 0.20, 0, 1) * sk.fade;
        if (k > 0.01) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const gr = ctx.createLinearGradient(0, 0, W, groundY);
          gr.addColorStop(0, 'rgba(201,139,255,' + (0.16 * k).toFixed(3) + ')');
          gr.addColorStop(0.5, 'rgba(255,208,74,' + (0.10 * k).toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(201,139,255,0)');
          ctx.fillStyle = gr; ctx.fillRect(0, 0, W, groundY + 20);
          ctx.restore();
        }
      }
      // ⑤ 성좌 오로라 + 컷인 띠 — 하늘에 커튼처럼 흔들리는 프리즘 리본 · 위를 사선으로 스치는 별빛 컷인
      if (g >= 6) {
        const k = clamp(age / 0.12, 0, 1) * clamp(1 - (age - cfg.dur * 0.7) / 0.4, 0, 1) * sk.fade;
        if (k > 0.01) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let rb = 0; rb < 3; rb++) {
            const y0 = 54 + rb * 34;
            for (let s = 0; s < 20; s++) {
              const x1 = fieldLeft + (s / 19) * fieldW, x2 = fieldLeft + ((s + 1) / 19) * fieldW;
              const yy1 = y0 + Math.sin(s * 0.7 + age * 2.6 + rb * 1.4) * 14, yy2 = y0 + Math.sin((s + 1) * 0.7 + age * 2.6 + rb * 1.4) * 14;
              skSeg(ctx, x1, yy1, x2, yy2, 4.5, PRISM[(s + rb * 2) % PRISM.length], 0.30 * k);
            }
          }
          const kc = clamp(1 - Math.abs(age - t0) / 0.26, 0, 1);
          if (kc > 0.01) {
            const yband = 86 + (1 - kc) * 22;
            ctx.globalAlpha = 0.42 * kc * sk.fade;
            ctx.fillStyle = '#dffcff';
            ctx.beginPath(); ctx.moveTo(0, yband + 12); ctx.lineTo(W, yband - 20); ctx.lineTo(W, yband - 6); ctx.lineTo(0, yband + 28); ctx.closePath(); ctx.fill();
            pstar(W - 66, yband - 8, 12 + 4 * kc, 0.95 * kc * sk.fade, '#ffffff');
          }
          ctx.restore();
        }
      }
    }

    // ④ 성운 폭발 — ✨ v3.7.3 pixelfx `shadow/dark-explosion` 15fps WebP 시트(원본 280×248 · 2줄 그리드 · 성운 바이올렛)
    //   · 색 시트(source-over: 검은 구체·보랏빛 성운 몸통 보존) + 빛 시트(lighter: 플래시·테두리·불꽃·파편) 2장 분리 렌더
    //   · 파동(waveTimes)마다 앵커 x의 지면에 1개 · 등급 비례 크기(gs) · 파동 창(0.74×spd) 안에서 53F 시트를 압축 재생
    //   · 이전 파동은 0.28 잔광 · 범위 원(AoE ring)은 성운 바이올렛으로 리컬러
    function drawExplosionFx(sk, S, time) {
      if (!fx16('explosion')) return;
      const o = fx16('explosion');
      const cfg = sk.cfg, g = sk.grade | 0;
      const A = (sk.anchors && sk.anchors.length) ? sk.anchors : [sk.castX + 120];
      const wt = waveTimes(cfg);
      const gs = z3gs(g);
      const spd = g >= 5 ? 0.86 : (g >= 3 ? 0.93 : 1.0);
      const span = 0.74 * spd;
      const tgt = (S && S.monsters) ? (S.monsters[0] || null) : null;
      const mt = tgt ? monMetrics(tgt) : null;
      const cy = mt ? Math.round((mt.top + groundY) / 2) : (groundY - 46);
      const sc0 = 0.84 * gs;                       // 280px 원본 → 일반 ~200px · 성좌 ~353px (화면 광역)
      let latest = -1;
      for (let i = 0; i < wt.length; i++) { const t0 = sk.age - wt[i]; if (t0 >= 0 && t0 <= span) latest = i; }
      for (let i = 0; i < wt.length; i++) {
        const t = sk.age - wt[i];
        if (t < 0 || t > span) continue;
        const tn = z3cl(t / span);
        const isOld = i < latest;
        const fr = Math.min(o.frames - 1, Math.floor(tn * o.frames));
        const ax = (i === 0 && tgt) ? (tgt.x + (tgt.kx || 0)) : A[Math.min(A.length - 1, Math.floor(i * A.length / cfg.hits))];
        const cx = ax;
        const a = sk.fade * (isOld ? 0.28 : 1) * z3cl(t / 0.03) * z3cl((1 - tn) / 0.10);
        if (a <= 0.012) continue;
        // ① 범위 원(AoE ring) — 0~45% 몸통 중앙으로 수축(성운 바이올렛 점선) → 이후 폭발하며 확산(밝은 보라 충격파)
        let ringR, ringMode, p2 = 0;
        if (tn < 0.45) { const p = tn / 0.45; ringR = (120 + g * 10) * (1 - p) + 16; ringMode = 'contract'; }
        else { p2 = (tn - 0.45) / 0.55; ringR = p2 * (90 + g * 22); ringMode = 'burst'; }
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        if (ringMode === 'contract') {
          const ra = z3cl(t / 0.05) * (isOld ? 0.3 : 0.9);
          ctx.globalAlpha = ra * 0.14; ctx.fillStyle = '#6428b8';
          ctx.beginPath(); ctx.arc(cx, cy, ringR, 0, TAU); ctx.fill();
          ctx.globalAlpha = ra * 0.80; ctx.strokeStyle = '#c48cff'; ctx.lineWidth = 2.2;
          ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 90;
          ctx.beginPath(); ctx.arc(cx, cy, ringR, 0, TAU); ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.globalAlpha = Math.max(0, 1 - p2) * (isOld ? 0.3 : 0.95);
          ctx.strokeStyle = '#c48cff'; ctx.lineWidth = 3.2 - 1.6 * p2;
          ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, ringR), 0, TAU); ctx.stroke();
          ctx.strokeStyle = 'rgba(248,236,255,0.85)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, ringR * 0.9), 0, TAU); ctx.stroke();
        }
        ctx.restore();
        // ② pixelfx 성운 폭발 본체 — 지면 원점 · 1:1 픽셀 · 색 + 빛 2장 (시작하며 살짝 피어오름)
        const sc = sc0 * (0.94 + 0.06 * easeOutCubic(z3cl(tn / 0.35)));
        fx16SheetBlit('explosion', fr, cx, groundY - 2, sc, a);
        if (!isOld && ringMode === 'burst') {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skRing(cx, groundY - 1, sc0 * 82, sc0 * 82 * 0.16, '#c48cff', 0.34 * a, 2.0);
          ctx.restore();
        }
        z3Note({ skill: 'explosion', i: i, fr: fr, x: Math.round(cx), y: groundY - 2, sc: +sc.toFixed(2), ringR: Math.round(ringR), mode: ringMode, tn: +tn.toFixed(3) });
      }
    }


    // ⑦ 은하 쇄도 — 사용자 ZIP(7) 8프레임 투명 210×210 RGBA 아트(등급별 1종)를 앞 적/보스 몸통 위에 그대로 재생
    //   · 1 일반(7타) → 6 성좌(20타): 등급 전용 아이콘·아트·타수·크기·히트스톱·셰이크가 한 단계씩 커진다
    //   · 아트는 source-over (원화 색 그대로) · 뒤에 등급색 소프트 글로우 · 픽셀 크리스프(imageSmoothingEnabled=false)
    //   · 막타(2.0×)에는 보라·청록 별 폭풍 + 지면 충격파 링 (등급 비례)
    const galaxyDrawn = { grade: 0, frame: -1, x: 0, y: 0, w: 0, h: 0, frames: 0, key: '', sc: 0 };
    // ⑦ 은하 쇄도 — 등급별 아트 내용 중심 실측 오프셋(art px · 중심 105 기준 · 3~8프레임 평균 bbox)
    //   등급마다 내용이 좌/우로 치우쳐 있어(abs 8px 내외) 그대로 그리면 타깃 중심이 등급마다 흔들린다 → 보정
    const GALAXY_CENTER = { 1: [-10.3, -8.5], 2: [3.0, -0.5], 3: [-1.0, -2.7], 4: [7.5, -1.2], 5: [-8.2, -1.5], 6: [-8.5, -1.7] };
    const galaxyEdgeCache = {};
    // 210px 경계에서 잘린 원화(전설 우측 절단 · 성좌 좌/상/하 절단)의 직선 절단면이 보이지 않도록
    // 가장자리 12px을 부드럽게 페이드아웃한 캔버스를 1회 만들어 캐시한다 (색은 원화 그대로)
    function galaxyEdgeFade(g, idx, im) {
      const key = g + '|' + idx;
      if (galaxyEdgeCache[key]) return galaxyEdgeCache[key];
      const W0 = im.naturalWidth || im.width, H0 = im.naturalHeight || im.height;
      const F = 12;
      const mk = document.createElement('canvas'); mk.width = W0; mk.height = H0;
      const m = mk.getContext('2d');
      const gh = m.createLinearGradient(0, 0, W0, 0);
      gh.addColorStop(0, 'rgba(0,0,0,0)'); gh.addColorStop(F / W0, 'rgba(0,0,0,1)'); gh.addColorStop(1 - F / W0, 'rgba(0,0,0,1)'); gh.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = gh; m.fillRect(0, 0, W0, H0);
      const gv = m.createLinearGradient(0, 0, 0, H0);
      gv.addColorStop(0, 'rgba(0,0,0,0)'); gv.addColorStop(F / H0, 'rgba(0,0,0,1)'); gv.addColorStop(1 - F / H0, 'rgba(0,0,0,1)'); gv.addColorStop(1, 'rgba(0,0,0,0)');
      m.globalCompositeOperation = 'destination-in';
      m.fillStyle = gv; m.fillRect(0, 0, W0, H0);
      const c = document.createElement('canvas'); c.width = W0; c.height = H0;
      const cc = c.getContext('2d'); cc.imageSmoothingEnabled = false;
      cc.drawImage(im, 0, 0);
      cc.globalCompositeOperation = 'destination-in';
      cc.drawImage(mk, 0, 0);
      galaxyEdgeCache[key] = c;
      return c;
    }
    function galaxyFxTimes(cfg) {
      // 사용자 GIF 기준 80ms×8 ≈ 0.64s 흐름 — 첫 타 직전(t0)부터 막타 폭발 직후(last+0.14)까지 8프레임을 고르게 편다
      const last = cfg.startT + (cfg.hits - 1) * (cfg.step || 0);
      const t0 = Math.max(0, cfg.startT - 0.05);
      const end = last + 0.14;
      const ft = (end - t0) / 8;
      const T = [];
      for (let k = 0; k < 8; k++) T.push(t0 + ft * k);
      T.push(end);
      return T;
    }
    function drawGalaxyRushFx(sk, S, time) {
      const cfg = sk.cfg, pal = skPal(sk.id), g = Math.max(1, Math.min(6, sk.grade | 0));
      const tgt = S.monsters[0] || null;
      const tx = tgt ? (tgt.x + (tgt.kx || 0)) : (sk.castX + 40);
      const mt = tgt ? monMetrics(tgt) : null;
      const cy = mt ? Math.round((mt.top + groundY) / 2) : (groundY - 46);   // 앞 적/보스 몸통 중심
      const wt = waveTimes(cfg);
      const tt = sk.age;
      const last = wt[wt.length - 1];
      // ① 발밑 은하 소용돌이 고리 (시전 내내 · 아트 뒤)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gfade = sk.fade * clamp(1 - (tt - cfg.dur * 0.8) / 0.3, 0, 1);
      if (gfade > 0.01) {
        for (let k = 0; k < 2 + Math.floor(g / 2); k++) {
          const rr = 22 + k * 8 + g * 1.8;
          ctx.globalAlpha = 0.42 * gfade;
          ctx.strokeStyle = k % 2 ? '#67e8f9' : '#a78bfa'; ctx.lineWidth = 1.6;
          const a0 = time * (2.4 + k * 0.5) * (k % 2 ? -1 : 1);
          ctx.beginPath(); ctx.ellipse(tx, groundY - 1, rr, rr * 0.32, 0, a0, a0 + 2.1); ctx.stroke();
        }
      }
      ctx.restore();

      // ①-b JUICE MAX 막타 림 플래시 — 8F 아트 '뒤'에서 보스 실루엣 1.1× 흰 halo(0.22α) → 스프라이트로 안쪽을 덮어 '테두리'만 남김
      if (tgt && tt >= last && tt < last + 0.18) {
        const kR = clamp((tt - last) / 0.18, 0, 1), aR = 0.22 * (1 - kR * kR) * sk.fade;
        const MM = window.V2M.monsters[tgt.id] || tgt.def, silR = whiteMon[tgt.id], imM = img.mon[tgt.id];
        if (MM && silR && imM && aR > 0.01) {
          const MS = tgt.scale, dwR = Math.round(MM.w * MS), dhR = Math.round(MM.h * MS);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.translate(Math.round(tx), Math.round(groundY - (tgt.ky || 0)));
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = aR;
          ctx.drawImage(silR, -MM.anchorX * MS - dwR * 0.05, -MM.footY * MS - dhR * 0.05, dwR * 1.1, dhR * 1.1);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
          ctx.drawImage(imM, -MM.anchorX * MS, -MM.footY * MS, dwR, dhR);
          ctx.restore();
          juiceDrawn.rim = 1;
        }
      }
      // ② 등급 비례 8F 스트립 (galaxy_rush · v2.4 ✨) — 타깃 몸통 중심에 정렬해 재생 · dual = 원화 색 + 가산 빛
      const T = galaxyFxTimes(cfg);
      const idx = flipFrame(T, tt);
      const gSize = 134 + 15 * g;                                        // g1 149 → g6 224
      if (idx >= 0 && fx16('galaxy_rush')) {
        const kIn = clamp((tt - T[idx]) / Math.max(1e-4, T[idx + 1] - T[idx]), 0, 1);
        const aK = sk.fade * (idx === 0 ? 0.85 : 1);
        const sz = gSize * (0.82 + 0.18 * Math.min(1, idx / 3));
        galaxyDrawn.grade = g; galaxyDrawn.frame = idx; galaxyDrawn.x = tx; galaxyDrawn.y = cy;
        galaxyDrawn.w = Math.round(sz); galaxyDrawn.h = Math.round(sz); galaxyDrawn.frames = 8; galaxyDrawn.key = cfg.fxKey || ''; galaxyDrawn.sc = +(sz / 192).toFixed(3);
        // 등급색 소프트 글로우 — 아트 뒤 · 아트가 차오를수록(0→4프레임) 밝아진다
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grow = 0.72 + 0.28 * Math.min(1, idx / 4);
        const gA = (0.035 + 0.009 * g) * aK * grow * (0.85 + 0.15 * Math.sin(Math.min(1, kIn) * Math.PI));
        const gr = 30 + 5 * g;
        skGlow(tx, cy, gr, pal.glow, gA);
        skGlow(tx, cy, gr * 0.62, pal.main, gA * 0.8);
        ctx.restore();
        // 🛠️ v3.1 ZIP3 galaxy_rush — 중앙 소용돌이(vortex) + 회전 (t*540°) 하며 연속 타격
        const tnG = z3cl(tt / Math.max(0.12, cfg.dur));
        const vortexK = sk.fade * z3cl(1 - (tnG - 0.78) / 0.24);
        if (vortexK > 0.01) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let arm = 0; arm < 3; arm++) {
            skSpiral(tx, cy, 8 + arm * 5, sz * (0.34 + 0.06 * arm), 2.6 - arm * 0.4, tt * 9 + arm * 2.1, 2.4, arm % 2 ? '#67e8f9' : '#a78bfa', 0.42 * vortexK);
          }
          skGlow(tx, cy, sz * 0.22, '#c4b5fd', 0.20 * vortexK);
          ctx.restore();
        }
        // 원화 색 보존(source-over) + 가산 빛(lighter) 2중 — 은하 쇄도 8F 스트립 · ZIP3 회전 (t*540)%360
        const rot = (tnG * 540) * Math.PI / 180;
        fx16Blit('galaxy_rush', idx, tx, cy, sz, aK, rot, 'dual');
        z3Note({ skill: 'galaxy_rush', idx: idx, x: Math.round(tx), y: Math.round(cy), sz: Math.round(sz), rot: Math.round(tnG * 540 % 360), vortex: vortexK > 0.01 });
      }
      // ③ 막타 2.0× 폭발 — 보라·청록 별 폭풍 + 지면 충격파 링 (기존 유지)
      const t7 = last;
      if (tt >= t7 && tt < t7 + 0.46) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const k7 = clamp((tt - t7) / 0.44, 0, 1), a7 = Math.pow(1 - k7, 1.4) * sk.fade;
        const R = (26 + 9 * g) * easeOutCubic(clamp((tt - t7) / 0.14, 0, 1));
        skGlowSoft(tx, cy, Math.min(R * 1.5, 92), '#a78bfa', 0.34 * a7);
        skGlowSoft(tx, cy, Math.min(R * 0.7, 46), '#67e8f9', 0.30 * a7);
        for (let r = 0; r < 14; r++) { const ang = (r / 14) * TAU + 0.4 + k7 * 0.6; skRay(tx, cy, ang, R * (1.4 + (r % 3) * 0.4), 2.6, r % 2 ? '#a78bfa' : '#67e8f9', 0.55 * a7); }
        pstar(tx, cy, R * 1.1, a7, '#ffffff', null, 0.12);
        pstar(tx, cy, R * 0.6, a7, '#c4b5fd', null, 0.16);
        skRing(tx, groundY - 1, R * 2.1, R * 0.6, '167,139,250', 0.62 * a7, 2.8 + 0.2 * g);
        skRing(tx, groundY - 1, R * 1.45, R * 0.42, '103,232,249', 0.56 * a7, 2.0);
        for (let d = 0; d < 22; d++) {
          const ang = hash(d, 3.7) * TAU + k7 * 1.4, rr = R * (0.5 + hash(d, 6.3) * 1.7);
          pstar(tx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * 0.7, 1.8 + hash(d, 2.1) * 2.8, a7 * 0.9, d % 3 === 0 ? '#ffffff' : (d % 3 === 1 ? '#a78bfa' : '#67e8f9'));
        }
        ctx.restore();
      }
    }

    // ⑨ 시간 왜곡 — ✨ v3.7.3 pixelfx `arcane/time-stop` 15fps WebP 시트(원본 196×136 · 2줄 그리드 · 시간 인디고)
    //   · 영웅 발밑 원점에 시계판이 열려 초침이 돌다 멈추고 → 얼어붙어 금이 가 → 부서지는 53F 를 TD_PLAY(1.35s) 로 압축 재생
    //   · 색 시트(source-over · 시계판 안쪽은 42% 투명이라 영웅이 비쳐 보인다) + 빛 시트(lighter) 2장
    //   · cfg.dur(0.95s) 가 지나도 연출은 TD_PLAY 동안 이어진다 → skillAdvance 의 time 계열 종료 페이드 유예와 한 쌍
    const TD_PLAY = 1.35;
    function drawTimeDistortionFx(sk, S, time) {
      if (!fx16('time_distortion')) return;
      const o = fx16('time_distortion');
      const cfg = sk.cfg, g = sk.grade | 0;
      const cx = sk.castX;
      const t = sk.age;
      if (t > TD_PLAY + 0.12) return;
      const loc = clamp(t / TD_PLAY, 0, 1);
      const fr = Math.min(o.frames - 1, Math.floor(loc * o.frames));
      const fadeT = sk.fade * clamp(t / 0.06, 0, 1) * clamp((1 - loc) / 0.10, 0, 1);
      if (fadeT <= 0.01) return;
      const sc = 1.06 + 0.055 * g;                 // 196px 원본 → 일반 218px · 성좌 271px (시계판 지름 ~100px)
      const R = 35 + g * 3.4;
      // ① 발밑 시간 파문 — 천천히 반대로 도는 타원 고리 2겹 (가산 · 옅게 · 시간 인디고)
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 2; k++) {
        const rr = R * (0.95 + k * 0.35) * (0.86 + 0.14 * Math.sin(t * 7 + k));
        ctx.globalAlpha = (0.42 - k * 0.14) * fadeT; ctx.strokeStyle = k ? '#7a54d8' : '#a888f4'; ctx.lineWidth = 2.0 - k * 0.5;
        const a0 = -t * (3.6 + k * 1.4) * (k ? -1 : 1);
        ctx.beginPath(); ctx.ellipse(cx, groundY - 1, rr, rr * 0.30, 0, a0, a0 + 3.4); ctx.stroke();
      }
      ctx.restore();
      // ② 본체 — 시계판이 열려 멈추고 얼어 금이 간 뒤 부서진다 (영웅 발밑 원점 · 1:1 픽셀)
      fx16SheetBlit('time_distortion', fr, cx, groundY - 2, sc, 0.96 * fadeT, 1, 1.15);
    }


    // 6 성좌 — 스킬이 진행되는 동안 하늘에 별자리 별-연결이 떠오른다 (프리즘 색)
    function drawConstellationSky(sk) {
      if (!sk || (sk.grade | 0) < 6) return;
      const cfg = sk.cfg;
      const t = sk.age - (cfg.startT - 0.16);
      if (t < 0) return;
      const fade = clamp(t / 0.14, 0, 1) * clamp(1 - (t - cfg.dur * 0.55) / 0.4, 0, 1) * sk.fade;
      if (fade <= 0.02) return;
      const sets = [
        [[0.10, 0.30], [0.22, 0.22], [0.35, 0.27], [0.40, 0.37], [0.28, 0.41], [0.17, 0.37]],
        [[0.60, 0.22], [0.74, 0.18], [0.88, 0.27], [0.82, 0.39], [0.67, 0.37], [0.58, 0.31]],
      ];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let s = 0; s < sets.length; s++) {
        const pts = sets[s];
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i], q = pts[(i + 1) % pts.length];
          const x1 = fieldLeft + p[0] * fieldW, y1 = 74 + p[1] * (groundY - 130);
          const x2 = fieldLeft + q[0] * fieldW, y2 = 74 + q[1] * (groundY - 130);
          const sh = 0.5 + 0.5 * Math.sin(sk.age * 6 + i + s);
          skSeg(ctx, x1, y1, x2, y2, 1.3, PRISM[(i + s) % PRISM.length], 0.44 * fade * (0.6 + 0.4 * sh));
          pstar(x1, y1, 3.0 + 1.8 * Math.abs(Math.sin(sk.age * 4 + i * 1.7 + s)), 0.95 * fade, i % 2 ? '#ffffff' : PRISM[(i + s) % PRISM.length]);
        }
      }
      ctx.restore();
    }

    // 유성 일섬 · 초승달 검파 · 별빛 심판 · 성운 폭발 백패스 — 영웅·몬스터보다 먼저(뒤)에 그리는 패스
    function drawSkillBack(S, time) {
      const sk = skFx;
      if (!sk) return;
      const cfg = sk.cfg || skCfg(sk.id);
      if (!cfg) return;
      const pal = skPal(sk.id), grade = sk.grade | 0;
      if (sk.family === 'meteor') {
        drawMeteorBack(sk, time);
      } else if (sk.family === 'crescent') {
        drawCrescentCharge(sk, cfg, pal);
      } else if (sk.family === 'explosion') {
        const t0 = cfg.t0;
        if (sk.age < t0 + 0.1) {
          const k = clamp(sk.age / t0, 0, 1);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const cx = sk.castX + 18, cy = groundY - 52;
          const n = 6 + grade * 2;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + time * 2.2;
            const rr = 18 + 44 * (1 - k) + (i % 3) * 7;
            pstar(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6, 2 + grade * 0.5 + k * 2, 0.35 + 0.5 * k, i % 2 ? pal.hot : pal.edge);
          }
          ctx.restore();
        }
      } else if (sk.family === 'galaxy') {
        const k = clamp(1 - sk.age / (cfg.dur + 0.2), 0, 1) * sk.fade;
        if (k > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; skGlow(sk.castX + 38, groundY - 44, 30 + grade * 4, '#a78bfa', 0.20 * k); skGlow(sk.castX + 38, groundY - 44, 18 + grade * 3, '#67e8f9', 0.16 * k); ctx.restore(); }
        // JUICE MAX — 배경 전용 포커스 비네트: 8F 투명 아트보다 '먼저'(몬스터보다도 뒤)에 그려 달빛 설원 위에서도 원화 색이 폭발한다
        //   · 중앙(보스 몸통)은 그대로 두고 바깥쪽만 보랏·어둠으로 쪼그라뜨림 — 아트 위에는 절대 덮지 않는다
        const tgtV = (S.monsters && S.monsters[0]) || null;
        const gxV = tgtV ? (tgtV.x + (tgtV.kx || 0)) : (sk.castX + 40);
        const mtV = tgtV ? monMetrics(tgtV) : null;
        const gyV = mtV ? (mtV.top + groundY) / 2 : (groundY - 46);
        const vf = clamp(sk.age / 0.12, 0, 1) * clamp(1 - (sk.age - cfg.dur * 0.9) / 0.22, 0, 1) * sk.fade;
        // 포커스 비네트 — 신화(g5)+ 에서만, 넓고 은은하게(α 0.18 · RR × 1.5). g1~g4 는 끔(화면 가로지르는 보라 돔 제거)
        if (vf > 0.01 && grade >= 5 && !window.__V2_NO_GALAXY_VIGNETTE) {   // 검증용: __V2_NO_GALAXY_VIGNETTE 로 비네트만 끄고 픽셀 차이 비교
          const RR = (132 + 9 * grade) * 1.5, vk = vf * 0.18;
          ctx.save();
          const grV = ctx.createRadialGradient(gxV, gyV, RR * 0.26, gxV, gyV, RR);
          grV.addColorStop(0, 'rgba(8,6,28,0)');
          grV.addColorStop(0.55, 'rgba(8,6,28,' + (vk * 0.42).toFixed(3) + ')');
          grV.addColorStop(1, 'rgba(6,4,22,' + vk.toFixed(3) + ')');
          ctx.fillStyle = grV; ctx.fillRect(-90, -90, W + 180, H + 180);
          // 보랏·청록 스포트라이트 림 (중앙에서 0.5~0.95R 링으로 은은하게)
          const grV2 = ctx.createRadialGradient(gxV, gyV, RR * 0.36, gxV, gyV, RR * 0.95);
          grV2.addColorStop(0, 'rgba(167,139,250,0)');
          grV2.addColorStop(0.55, 'rgba(167,139,250,' + (0.06 * vf).toFixed(3) + ')');
          grV2.addColorStop(0.80, 'rgba(103,232,249,' + (0.045 * vf).toFixed(3) + ')');
          grV2.addColorStop(1, 'rgba(103,232,249,0)');
          ctx.fillStyle = grV2; ctx.fillRect(-90, -90, W + 180, H + 180);
          ctx.restore();
        }
      } else if (sk.family === 'time') {
        const k = clamp(1 - sk.age / (cfg.dur + 0.25), 0, 1) * sk.fade;
        if (k > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; skGlow(sk.castX, groundY - 34, 44 + grade * 5, '#8fb6ff', 0.24 * k); skGlow(sk.castX, groundY - 34, 24 + grade * 3, '#bff4ff', 0.18 * k); ctx.restore(); }
      } else if (sk.family === 'judgement') {
        if (sk.age < cfg.firstLaunch + 0.3 && grade >= 3) {
          const k = clamp(sk.age / 0.25, 0, 1) * clamp(1 - (sk.age - 0.5) / 0.3, 0, 1);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skGlow(sk.castX + 10, groundY - 78, 18 + grade * 3, pal.glow, 0.22 * k);
          ctx.restore();
        }
      } else if (sk.family === 'meteor_shower') {
        // ⑬ 유성우 v2(PREVIEW) — 유성이 쏟아지는 동안 왼쪽 위 하늘에 번지는 따뜻한 불빛 (영웅·몬스터·유성 '뒤')
        const k = clamp(sk.age / 0.16, 0, 1) * clamp(1 - (sk.age - 1.0) / 0.30, 0, 1) * sk.fade;
        if (k > 0.01) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const R = Math.max(240, groundY * 0.74);
          const gr = ctx.createRadialGradient(fieldLeft - 24, 44, 8, fieldLeft - 24, 44, R);
          gr.addColorStop(0, 'rgba(255,150,66,' + (0.20 * k).toFixed(3) + ')');
          gr.addColorStop(0.5, 'rgba(255,110,48,' + (0.08 * k).toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(255,100,40,0)');
          ctx.fillStyle = gr; ctx.fillRect(0, 0, W, groundY + 40);
          ctx.restore();
        }
      }
    }

    function im_w(arr) { return arr[0].width; }
    function im_h(arr) { return arr[0].height; }

    // 몬스터 컬러 실루엣 캐시 — whiteMon(흰 실루엣)을 스킬별 색으로 물들인다
    function monSil(id, col) {
      const key = id + '|' + col;
      if (monSilCache[key]) return monSilCache[key];
      const wm = whiteMon[id];
      if (!wm) return null;
      const c = document.createElement('canvas'); c.width = wm.width; c.height = wm.height;
      const cc = c.getContext('2d'); cc.imageSmoothingEnabled = false;
      cc.drawImage(wm, 0, 0);
      cc.globalCompositeOperation = 'source-in';
      cc.fillStyle = col; cc.fillRect(0, 0, wm.width, wm.height);
      monSilCache[key] = c;
      return c;
    }

    // 스킬 명중 섬광 — 맞은 몬스터 몸통 전체가 스킬 색 실루엣으로 번쩍인다 (등급 α 0.10 → 0.44)
    function drawSkFlashes(time) {
      if (!skFlashes.length) return;
      const C = window.V2Combat.CFG;
      for (let i = 0; i < skFlashes.length; i++) {
        const f = skFlashes[i], m = f.m;
        if (!m) continue;
        const MM = window.V2M.monsters[m.id] || m.def;
        if (!MM) continue;
        const sil = monSil(m.id, f.col);
        if (!sil) continue;
        const k = clamp(f.age / f.life, 0, 1);
        const a = f.a * (1 - k * k);
        if (a <= 0.01) continue;
        const MS = m.scale, dw = Math.round(MM.w * MS), dh = Math.round(MM.h * MS);
        const mt = monMetrics(m), cw = mt.cw, ch = mt.ch;
        const hover = MM.hover ? (MM.hover - Math.sin(time * 2.6) * 2.0) : 0;
        let bob = 0, sx = 1, sy = 1, alpha = 1;
        if (m.state === 'walk') bob = -Math.abs(Math.sin(m.walkT * 7.2)) * Math.max(1.1, ch * 0.045);
        else if (m.state === 'idle') bob = -(Math.sin(m.idleT * 2.6) + 1) * 0.5 * Math.max(1.0, ch * 0.02);
        if (m.state === 'dying') {
          const t = clamp(m.dyingT / (C.DEATH_T || 0.34), 0, 1);
          const kk = 1 + 0.42 * easeOutCubic(t);
          sx = kk; sy = kk; alpha = 1 - t * t;
        }
        const mxx = m.x + (m.kx || 0), mky = m.ky || 0;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * (f.ell != null ? f.ell : 0.30) * alpha; ctx.fillStyle = f.col;
        ctx.beginPath();
        ctx.ellipse(mxx + 1, mt.top - mky + ch * 0.5, cw * 0.74, ch * 0.62, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * alpha;
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(mxx), Math.round(groundY - mky));
        const esqF = m.sqx || 0;
        ctx.scale(sx * (1 + esqF), sy * (1 - esqF * 0.86));
        ctx.drawImage(sil, -MM.anchorX * MS, -MM.footY * MS + bob - hover, dw, dh);
        ctx.restore();
      }
    }

    // 스킬 명중 대각 슬래시 섬광 — 컬러 글로우 + 화이트핫 코어
    function drawSkSlashes() {
      if (!skSlashes.length) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < skSlashes.length; i++) {
        const s = skSlashes[i];
        const k = clamp(s.age / s.life, 0, 1);
        const a = Math.pow(1 - k, 1.25);
        const len = s.len * (0.70 + 0.30 * Math.min(1, (s.age / 0.02) + 0.55));
        ctx.globalAlpha = a * 0.62; ctx.fillStyle = s.col;
        needle(ctx, s.x, s.y, s.dx, s.dy, len * 1.18, s.w * 2.5); ctx.fill();
        ctx.globalAlpha = a; ctx.fillStyle = '#ffffff';
        needle(ctx, s.x, s.y, s.dx, s.dy, len, s.w); ctx.fill();
      }
      ctx.restore();
    }

    // ══════════════════ ✨ v2.4 16종 스킬 VFX 스프라이트 스트립 렌더 유틸 ══════════════════
    //  · 스트립 1장(img.fx16[id].img)에서 프레임 [idx*192, 0, 192, 192] 를 잘라 정사각 size 로 그린다
    //  · 기본 lighter(가산 빛 합성) · 'dual' = source-over 1겹(원화 색 보존) + lighter 1겹(빛) — 어두운 톤용
    //    (eclipse_slash · moon_weaken · time_distortion · galaxy_rush)
    const fx16Drawn = { last: null, log: [] };     // 검증용 — 마지막으로 그린 프레임 기록
    function fx16(id) { const o = img.fx16 && img.fx16[id]; return (o && o.img && o.img.naturalWidth) ? o : null; }
    function fx16Blit(id, frame, cx, cy, size, alpha, rot, mode) {
      const o = fx16(id);
      if (!o || !(alpha > 0.004) || !(size > 0.5)) return false;
      const fr = Math.max(0, Math.min(o.frames - 1, frame | 0));
      const s = o.size, a = Math.max(0, Math.min(1, alpha)), px = Math.round(cx), py = Math.round(cy);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.translate(px, py);
      if (rot) ctx.rotate(rot);
      if (mode === 'dual') {
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a * 0.94;
        ctx.drawImage(o.img, fr * s, 0, s, s, -size / 2, -size / 2, size, size);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.52;
        ctx.drawImage(o.img, fr * s, 0, s, s, -size / 2, -size / 2, size, size);
      } else if (mode === 'over') {
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
        ctx.drawImage(o.img, fr * s, 0, s, s, -size / 2, -size / 2, size, size);
      } else {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
        ctx.drawImage(o.img, fr * s, 0, s, s, -size / 2, -size / 2, size, size);
      }
      ctx.restore();
      fx16Drawn.last = { id: id, frame: fr, x: px, y: py, size: Math.round(size), a: +a.toFixed(2), mode: mode || 'lighter' };
      if (fx16Drawn.log.length < 64) fx16Drawn.log.push(fx16Drawn.last);
      return true;
    }
    // 🛠️ v3.1 — 비균일(non-uniform) 스케일 blit: ZIP3 skills-dynamic.js 의 sx/sy (예: 유성 1.55×0.62 · 창 1.9×0.45 · 초승달 얇게) 이식용
    function fx16BlitWH(id, frame, cx, cy, w, h, alpha, rot, mode, flipX) {
      const o = fx16(id);
      if (!o || !(alpha > 0.004) || !(w > 0.5) || !(h > 0.5)) return false;
      const fr = Math.max(0, Math.min(o.frames - 1, frame | 0));
      const sz = o.size, a = Math.max(0, Math.min(1, alpha)), px = Math.round(cx), py = Math.round(cy);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.translate(px, py);
      if (rot) ctx.rotate(rot);
      ctx.scale(flipX ? -1 : 1, 1);
      if (mode === 'dual') {
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a * 0.94;
        ctx.drawImage(o.img, fr * sz, 0, sz, sz, -w / 2, -h / 2, w, h);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.52;
        ctx.drawImage(o.img, fr * sz, 0, sz, sz, -w / 2, -h / 2, w, h);
      } else if (mode === 'over') {
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
        ctx.drawImage(o.img, fr * sz, 0, sz, sz, -w / 2, -h / 2, w, h);
      } else {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
        ctx.drawImage(o.img, fr * sz, 0, sz, sz, -w / 2, -h / 2, w, h);
      }
      ctx.restore();
      fx16Drawn.last = { id: id, frame: fr, x: px, y: py, w: Math.round(w), h: Math.round(h), a: +a.toFixed(2), mode: mode || 'lighter', wh: true };
      if (fx16Drawn.log.length < 64) fx16Drawn.log.push(fx16Drawn.last);
      return true;
    }
    // ✨ v3.7.3 — pixelfx 15fps 2줄 그리드 시트(색 source-over + 빛 lighter) 블릿
    //   · (ax, ay) = 효과 원점(바닥 착탄점) · sc = 배율 · frame = 시트 프레임 인덱스(0..frames-1)
    //   · 픽셀 아트 그대로 보이도록 imageSmoothingEnabled = false · 정수 좌표(2× DPR 에서 1픽셀 = 2디바이스 픽셀)
    //   · colK / lightK 로 두 레이어 세기를 따로 조절(기본 1 · 0 이면 그 레이어 생략)
    const fxSheetDrawn = { last: null, log: [] };
    function fx16SheetBlit(id, frame, ax, ay, sc, alpha, colK, lightK, rot) {
      const o = fx16(id);
      if (!o || !o.sheet || !(alpha > 0.004) || !(sc > 0.05)) return false;
      const fr = Math.max(0, Math.min(o.frames - 1, frame | 0));
      const c = fr % o.cols, r = Math.floor(fr / o.cols);
      const a = Math.max(0, Math.min(1, alpha));
      const x = Math.round(ax - o.ox * sc), y = Math.round(ay - o.oy * sc);
      const w = Math.round(o.cw * sc), h = Math.round(o.ch * sc);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      // ✨ v3.7.3 v2 — 선택 회전(rad · 원점 = 착탄점 ax,ay 기준) · rot 없으면 기존과 완전히 동일
      if (rot) { ctx.translate(ax, ay); ctx.rotate(rot); ctx.translate(-ax, -ay); }
      // ① 색 시트 — 원화 색 그대로(source-over · 검은 구체·성운 몸통 보존)
      if (colK !== 0) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.max(0, Math.min(1, a * (colK == null ? 1 : colK))); ctx.drawImage(o.img, c * o.cw, r * o.ch, o.cw, o.ch, x, y, w, h); }
      // ② 빛 시트 — 가산(lighter) · 검은 영역 = 0 이라 빛나는 부분만 더해진다
      if (o.light && lightK !== 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, Math.min(1, a * (lightK == null ? 1 : lightK))); ctx.drawImage(o.light, c * o.cw, r * o.ch, o.cw, o.ch, x, y, w, h); }
      ctx.restore();
      fxSheetDrawn.last = { id: id, frame: fr, x: x, y: y, w: w, h: h, a: +a.toFixed(2), sc: +sc.toFixed(2), rotDeg: rot ? +(rot * 180 / Math.PI).toFixed(1) : 0 };
      if (fxSheetDrawn.log.length < 96) fxSheetDrawn.log.push(fxSheetDrawn.last);
      return true;
    }
    // ✨ v3.8 — 신규 27종 pixelfx 시트 블릿 (fx16SheetBlit 과 같은 규칙: 색 source-over → 빛 lighter · AA OFF · 정수좌표 · shadowBlur 0)
    //   · id = data/skills27.js 의 계열 id · frame = 0..frames-1 · (ax, ay) = 셀 안 원점(ox, oy)이 놓일 월드 좌표 · sc = 배율
    const fx27Drawn = { last: null, log: [] };
    function fx27(id) { return (img.fx27 && img.fx27[id]) || null; }
    function fx27Blit(id, frame, ax, ay, sc, alpha, colK, lightK, rot) {
      const o = fx27(id);
      if (!o || !o.img || !(alpha > 0.004) || !(sc > 0.05)) return false;
      const fr = Math.max(0, Math.min(o.frames - 1, frame | 0));
      const c = fr % o.cols, r = Math.floor(fr / o.cols);
      const a = Math.max(0, Math.min(1, alpha));
      const x = Math.round(ax - o.ox * sc), y = Math.round(ay - o.oy * sc);
      const w = Math.round(o.cw * sc), h = Math.round(o.ch * sc);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (rot) { ctx.translate(ax, ay); ctx.rotate(rot); ctx.translate(-ax, -ay); }
      if (colK !== 0) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.max(0, Math.min(1, a * (colK == null ? 1 : colK))); ctx.drawImage(o.img, c * o.cw, r * o.ch, o.cw, o.ch, x, y, w, h); }
      if (o.light && lightK !== 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, Math.min(1, a * (lightK == null ? 1 : lightK))); ctx.drawImage(o.light, c * o.cw, r * o.ch, o.cw, o.ch, x, y, w, h); }
      ctx.restore();
      fx27Drawn.last = { id: id, frame: fr, frames: o.frames, x: x, y: y, w: w, h: h, sc: +sc.toFixed(2), a: +a.toFixed(2), light: !!o.light, ax: Math.round(ax), ay: Math.round(ay) };
      if (fx27Drawn.log.length < 160) fx27Drawn.log.push(fx27Drawn.last);
      return true;
    }
    // ✨ v3.8 — 신규 27종 버프·패시브 연출 펄스 목록 (BUFF_CD 발동 · PASSIVE 주기 펄스 · 불사조 부활)
    const s27Pulses = [];
    function s27PulseSpawn(e, S) {
      // e.id 는 스킬 아이템 id (예: sun_wrath_4) — 계열 id(sun_wrath)로 바꾸고 data/skills27.js 에서 fx 를 읽는다
      const fid = String(e.id || '').replace(/_[0-9]+$/, '');
      const d = window.V2Skills27 && window.V2Skills27.byId(fid);
      if (!d || !d.fx) return;
      const f = d.fx;
      if (s27Pulses.length > 6) s27Pulses.shift();
      s27Pulses.push({ id: fid, age: 0, play: Math.max(0.2, f.play), place: f.place, dx: f.dx, dy: f.dy, sc: f.sc, rot: f.rot || 0,
        alpha: (f.alpha == null ? 1 : f.alpha), colK: f.colK, lightK: f.lightK, x: (e.x != null ? e.x : S.hero.x) });
    }
    function drawS27Pulses(S) {
      for (let i = 0; i < s27Pulses.length; i++) {
        const p = s27Pulses[i];
        const o = fx27(p.id); if (!o || !o.img) continue;
        const u = p.age / p.play; if (u < 0 || u > 1.0001) continue;
        const fr = Math.max(0, Math.min(o.frames - 1, Math.floor(Math.max(0, u) * o.frames)));
        const a = (p.alpha == null ? 1 : p.alpha) * clamp(p.age / 0.08, 0, 1) * clamp((1 - u) / 0.14, 0, 1);
        const m0 = S && S.monsters && S.monsters[0];
        const en = m0 ? clamp(m0.x, fieldLeft + 26, fieldLeft + fieldW - 26) : p.x + 86;
        let ax = p.place === 'hero' ? p.x + (p.dx || 0) : (p.place === 'mid' ? (p.x + en) * 0.5 + (p.dx || 0) : en + (p.dx || 0));
        fx27Blit(p.id, fr, ax, groundY + (p.dy || 0), p.sc || 1, a, p.colK == null ? 1 : p.colK, p.lightK == null ? 1 : p.lightK, p.rot || 0);
      }
    }
    // ✨ v3.8 — 신규 27종 액티브(HIT·CD·MYTHIC_CD) 시트 재생 — skFx.family === 's27' 전용
    //   · 시트는 시전 0.15s(CAST_LEAD) 뒤부터 cfg.s27fx.play 초 동안 재생 (frame = floor(u × frames))
    //   · place: 'hero'(용사 위·앞) · 'enemy'(앞 적 위치) · 'mid'(용사↔적 중간) · 끝 12% 페이드아웃
    function drawS27Fx(sk, S, time) {
      const cfg = sk.cfg || {}, fx = cfg.s27fx, id = cfg.rosterFamily;
      if (!fx || !id) return;
      const o = fx27(id); if (!o || !o.img) return;
      const u = (sk.age - 0.15) / Math.max(0.05, fx.play);
      if (u < -0.02 || u > 1.0001) return;
      const fr = Math.max(0, Math.min(o.frames - 1, Math.floor(Math.max(0, u) * o.frames)));
      const a = (fx.alpha == null ? 1 : fx.alpha) * clamp((1.0 - u) / 0.12, 0, 1) * sk.fade;
      // 적 무리 앵커 — cap 에 따라 앞쪽 span(1~4)마리의 평균 x 로 무리 가운데를 잡는다 (좁은 단일기는 맨 앞적)
      //   · 시트가 넓을수록 화면 밖으로 덜 잘리게 안쪽 여유(halfW, 최대 150px)를 두고 클램프
      const span = Math.max(1, Math.min(4, (cfg.cap || 1) - 2));
      let sx = 0, cnt = 0;
      for (let i = 0; i < span && S && S.monsters && i < S.monsters.length; i++) { sx += S.monsters[i].x; cnt++; }
      const sc27 = fx.sc || 1, halfW = Math.min(150, o.cw * sc27 * 0.5);
      const en = clamp(cnt ? sx / cnt : sk.castX + 86, fieldLeft + halfW, Math.max(fieldLeft + halfW, fieldLeft + fieldW - halfW));
      const ax = fx.place === 'hero' ? sk.castX + (fx.dx || 0) : (fx.place === 'mid' ? (sk.castX + en) * 0.5 + (fx.dx || 0) : en + (fx.dx || 0));
      fx27Blit(id, fr, ax, groundY + (fx.dy || 0), fx.sc || 1, a, fx.colK == null ? 1 : fx.colK, fx.lightK == null ? 1 : fx.lightK, fx.rot || 0);
    }
    // ZIP3 skills-dynamic.js 등급 계수·이징 이식 (gs = .72 + g*.13 · easeIn · clamp01)
    function z3gs(g) { return 0.72 + g * 0.13; }
    function z3cl(v) { return Math.max(0, Math.min(1, v)); }
    function z3ei(t) { return t * t; }
    const z3Drawn = { last: null, log: [] };
    function z3Note(o) { z3Drawn.last = o; z3Drawn.log.push(o); if (z3Drawn.log.length > 90) z3Drawn.log.shift(); }   // 롤링 90개 (최신 유지)
    // 시간 → 프레임 인덱스 (times = N+1 경계 배열 · 범위 밖 -1)
    function fx16FrameAt(times, t) {
      const n = times.length - 1;
      if (t < times[0] || t >= times[n]) return -1;
      let i = 0; for (let k = 1; k < n; k++) if (t >= times[k]) i = k;
      return i;
    }
    // 패시브 스킬 장착 등급 — S.skills.slots 의 {family}_{grade} id 에서 family 일치 항목 (없으면 0)
    function fx16EquippedGrade(S, fam) {
      const sl = S && S.skills && S.skills.slots;
      if (!sl) return 0;
      for (let i = 0; i < sl.length; i++) {
        const id = sl[i];
        if (!id || typeof id !== 'string') continue;
        const k = id.lastIndexOf('_');
        if (k > 0 && id.slice(0, k) === fam) return Math.max(1, parseInt(id.slice(k + 1), 10) || 1);
      }
      return 0;
    }

    // ══════════════════ ☀️🌙⭐ 신규 7종 VFX (2026-12-26 · ZIP(20) 6F + ZIP(21) 성광 돌진 8F) ══════════════════
    function s16(fam) { return (img.skill16 && img.skill16[fam]) || []; }
    function s16Flip(frames, times, t) {
      if (!frames.length || t < times[0] || t >= times[frames.length]) return -1;
      let i = 0;
      for (let k = 1; k < frames.length; k++) if (t >= times[k]) i = k;
      return i;
    }
    const S16_T6 = [0.00, 0.08, 0.16, 0.24, 0.34, 0.46, 0.62];                  // 6프레임 공통 표시 시각(초)
    const S16_HD_T = [0.00, 0.05, 0.10, 0.16, 0.24, 0.34, 0.46, 0.58, 0.72];    // 8F 성광 돌진

    // ── ZIP(20)/(21) 아트 공통 — '사각 틀' 제거 유틸 ──────────────────────────────
    //  · 사용자 6/8프레임 아트는 128×128(성광 256×128) 캔버스 끝에서 내용이 직선으로 잘려 있어
    //    그대로 그리면 정사각 박스 경계가 툭 끊긴다. destination-in 마스크로 가장자리를 부드럽게
    //    지운 사본을 1회 만들어 캐시(s16Soft)하고, 아트는 실제 월드 좌표를 따라 이동·확장하며
    //    코드 파티클(잔상·스파크·링)과 함께 스르륵 사라진다.
    const s16SoftCache = {};
    const S16_MASK = { sun_spear: 'beam', eclipse_slash: 'radial', sun_shield: 'dome', moon_weaken: 'radial', star_lifesteal: 'radial', holy_dash: 'beam' };
    function s16Soft(fam, idx, im, mode) {
      const key = fam + '|' + idx + '|' + mode;
      if (s16SoftCache[key]) return s16SoftCache[key];
      const W0 = im.naturalWidth || im.width, H0 = im.naturalHeight || im.height;
      const mk = document.createElement('canvas'); mk.width = W0; mk.height = H0;
      const m = mk.getContext('2d');
      m.fillStyle = '#000';
      if (mode === 'radial') {
        // 타원 라디얼 페이드 — 가운데 불투명 → 가장자리 0 (사각 모서리·직선 절단 제거)
        m.save(); m.translate(W0 / 2, H0 / 2); m.scale(1, H0 / W0);
        const gr = m.createRadialGradient(0, 0, W0 * 0.16, 0, 0, W0 * 0.5);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.66, 'rgba(0,0,0,1)'); gr.addColorStop(0.86, 'rgba(0,0,0,0.58)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        m.fillStyle = gr; m.beginPath(); m.arc(0, 0, W0 * 0.52, 0, TAU); m.fill(); m.restore();
      } else if (mode === 'dome') {
        // 둥근 돔 — 프레임 좌우(아치 절단면)를 0으로 지우고, 바닥 끝 10%도 지면 속으로 부드럽게 페이드
        m.save(); m.translate(W0 * 0.5, H0 * 0.505); m.scale(1, (H0 * 0.54) / (W0 * 0.5));
        const gr = m.createRadialGradient(0, 0, W0 * 0.10, 0, 0, W0 * 0.5);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.72, 'rgba(0,0,0,1)'); gr.addColorStop(0.86, 'rgba(0,0,0,0.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        m.fillStyle = gr; m.beginPath(); m.arc(0, 0, W0 * 0.52, 0, TAU); m.fill(); m.restore();
        const gb = m.createLinearGradient(0, H0 * 0.88, 0, H0);
        gb.addColorStop(0, 'rgba(0,0,0,1)'); gb.addColorStop(1, 'rgba(0,0,0,0)');
        m.globalCompositeOperation = 'destination-in'; m.fillStyle = gb; m.fillRect(0, H0 * 0.88, W0, H0 * 0.12);
      } else {
        // 빔(창·성광) — 좌우 끝과 위아래를 선형 페이드
        const F = 0.15, FV = 0.14;
        const gh = m.createLinearGradient(0, 0, W0, 0);
        gh.addColorStop(0, 'rgba(0,0,0,0)'); gh.addColorStop(F, 'rgba(0,0,0,1)'); gh.addColorStop(1 - F, 'rgba(0,0,0,1)'); gh.addColorStop(1, 'rgba(0,0,0,0)');
        m.fillStyle = gh; m.fillRect(0, 0, W0, H0);
        const gv = m.createLinearGradient(0, 0, 0, H0);
        gv.addColorStop(0, 'rgba(0,0,0,0)'); gv.addColorStop(FV, 'rgba(0,0,0,1)'); gv.addColorStop(1 - FV, 'rgba(0,0,0,1)'); gv.addColorStop(1, 'rgba(0,0,0,0)');
        m.globalCompositeOperation = 'destination-in';
        m.fillStyle = gv; m.fillRect(0, 0, W0, H0);
      }
      // 1px 안쪽 여백 — 그라디언트 마지막 stop의 서브픽셀 잔여 알파(≤12/255)까지 0으로: 프레임 테두리 알파 정확히 0
      m.globalCompositeOperation = 'destination-in'; m.fillStyle = '#000'; m.fillRect(1, 1, W0 - 2, H0 - 2);
      const c = document.createElement('canvas'); c.width = W0; c.height = H0;
      const cc = c.getContext('2d'); cc.imageSmoothingEnabled = false;
      cc.drawImage(im, 0, 0);
      cc.globalCompositeOperation = 'destination-in';
      cc.drawImage(mk, 0, 0);
      s16SoftCache[key] = c;
      return c;
    }
    // 페더 프레임을 중심(cx,cy)·배율(sc)·회전(rot)·알파(a)로 그리기 (add=true → 가산 합성, mode 로 마스크 덮어쓰기)
    function s16Blit(fam, idx, im, cx, cy, sc, a, rot, add, mode) {
      if (!im || a <= 0.004) return;
      const c = s16Soft(fam, idx, im, mode || S16_MASK[fam] || 'radial');
      const w = Math.round(c.width * sc), h = Math.round(c.height * sc);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (add) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      ctx.translate(Math.round(cx), Math.round(cy));
      if (rot) ctx.rotate(rot);
      ctx.drawImage(c, -(w >> 1), -(h >> 1), w, h);
      ctx.restore();
    }

    // 프레임 사본을 단색으로 물들인 캐시(페더 마스크 포함) — '보라 초승달 잔상' 같은 색조 변형 전용
    const s16TintCache = {};
    function s16Tint(fam, idx, im, col) {
      const key = fam + '|' + idx + '|' + col;
      if (s16TintCache[key]) return s16TintCache[key];
      const W0 = im.naturalWidth || im.width, H0 = im.naturalHeight || im.height;
      const c = document.createElement('canvas'); c.width = W0; c.height = H0;
      const cc = c.getContext('2d'); cc.imageSmoothingEnabled = false;
      cc.drawImage(im, 0, 0);
      cc.globalCompositeOperation = 'source-in'; cc.fillStyle = col; cc.fillRect(0, 0, W0, H0);
      cc.globalCompositeOperation = 'destination-in';
      cc.drawImage(s16Soft(fam, idx, im, S16_MASK[fam] || 'radial'), 0, 0);
      s16TintCache[key] = c;
      return c;
    }
    // 물든 프레임을 s16Blit 과 같은 방식(가산 합성)으로 그리기
    function s16BlitC(c, cx, cy, sc, a, rot) {
      if (!c || a <= 0.004) return;
      const w = Math.round(c.width * sc), h = Math.round(c.height * sc);
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      ctx.translate(Math.round(cx), Math.round(cy)); if (rot) ctx.rotate(rot);
      ctx.drawImage(c, -(w >> 1), -(h >> 1), w, h);
      ctx.restore();
    }

    // ⑪ 태양의 창 — v2.4 ✨ 새 6F 스트립(sun_spear · 황금 창) — 진짜 장창 투척 연출
    //   · 0 ~ tLaunch(0.085s): 손끝 빛 응축(점화) — 불티가 손끝으로 모이고 짧은 창대가 맺힌다 (0F) + 수축 링
    //   · tLaunch: 손에서 챡! 내던지는 발사 버스트 (플래시 · 확산 링 · 뒤로 튀는 불티)
    //   · 비행: 뾰족한 창날(1→2→3F · 던지듯 가속)이 실제 맞은 적 순서대로 관통 — 뒤로 길게 늘어지는 코드 드로잉 빛줄기 꼬리
    //           (겉불꽃 렌즈 · 열핵 · 흔들리는 화염 리본 · 황금 창대 · 속도선 · 흩날리는 불티) → 뒤쪽이 절대 일자로 안 잘린다
    //   · tHit: 관통 파열(4F) → 잔불(5F) + 산개 스파크 + 지면 링
    function drawSunSpearFx(sk, S, time) {
      if (!fx16('sun_spear')) return;
      const pal = skPal(sk.id), g = sk.grade | 0;
      const y = groundY - 42;
      const t = sk.age, fade = sk.fade;
      const st0 = (sk.cfg && sk.cfg.startT) || 0.18;
      // 실제 맞은 대상 x (onSkillFx 'spear' 의 xs · 이벤트 도착 전엔 같은 순서의 살아있는 앞 6마리로 추정)
      let xs = (sk.xs && sk.xs.length) ? sk.xs.slice() : ((S && S.monsters ? S.monsters.slice(0, 6) : []).map(function (m) { return m.x + (m.kx || 0); }));
      xs = xs.filter(function (x) { return x > fieldLeft - 8 && x < fieldLeft + fieldW + 24; });
      xs.sort(function (a, b) { return a - b; });
      const n = xs.length;
      const xStart = sk.castX + 36;                           // 손 앞 발사점
      const xEnd = n ? Math.min(fieldLeft + fieldW - 16, xs[n - 1] + 10) : Math.min(fieldLeft + fieldW - 16, sk.castX + 170);
      const tLaunch = 0.085;                                  // 점화 끝 = 투척 순간
      const tHit = Math.max(tLaunch + 0.05, st0 + 0.02 * Math.max(0, n - 1));   // 마지막 적 명중 시각
      const size = 112 + 14 * g;                              // 파열·잔불 크기 (g4 → 168)
      const hsz = 74 + 8 * g;                                 // 날아가는 창날 크기 (g4 → 106) — 장창 실루엣 + 긴 꼬리
      const TIPF = 0.385;                                     // 창끝 = 셀 중심 +0.385·가로폭 (내용 최우측 170/192)
      // 🛠️ v3.1 ZIP3 sun_spear — 비균일 스케일 sx 1.9·gs · sy .45·gs (가늘고 긴 장창) · 직선 화염 궤적 길이 300+g*25
      const gsS = z3gs(g);
      const sw = 70 * 1.9 * gsS, sh = 70 * 0.45 * gsS;
      const tailMax = 300 + 25 * g;                           // ZIP3 flameTrail.length — 직선 화염 궤적
      const wOut = 7.5 + 1.25 * g;                            // 꼬리 겉불꽃 반높이 (g4 → 12.5)

      // ── ① 점화(빛 응축) — 손끝으로 불티가 모여 창이 맺힌다
      if (t < tLaunch + 0.05) {
        const k = clamp(t / tLaunch, 0, 1);
        const out = clamp(1 - (t - tLaunch) / 0.05, 0, 1);
        const hx = xStart, hy = y;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
        skGlow(hx, hy, 10 + 26 * k, pal.glow, (0.20 + 0.34 * k) * out * fade);
        skGlow(hx, hy, 5 + 10 * k, '#fff6dc', (0.22 + 0.36 * k) * out * fade);
        for (let i = 0; i < 10; i++) {                         // 손끝으로 빨려드는 불티
          const ang = hash(i, 4.7) * TAU + (1 - k) * (1.2 + (i % 3) * 0.5);
          const rr = 5 + (24 + 9 * (i % 3)) * Math.pow(1 - k, 1.5) * (0.72 + 0.28 * hash(i, 8.3));
          const px = hx + Math.cos(ang) * rr * (0.78 + 0.1 * (i % 2));
          const py = hy + Math.sin(ang) * rr * 0.7;
          pstar(px, py, (2.0 + 1.6 * hash(i, 2.2)) * (0.55 + 0.45 * k), k * out * 0.9 * fade, i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#ffe9a8' : '#ffb347'));
        }
        skRing(hx, hy, 27 - 15 * k, (27 - 15 * k) * 0.55, '#ffe9a8', 0.5 * k * out * fade, 2.0);   // 수축하는 점화 링
        const shLen = 10 + 30 * k;                             // 손에 맺히는 짧은 황금 창대
        ctx.globalAlpha = 1;
        const gr = ctx.createLinearGradient(hx - shLen, hy, hx, hy);
        gr.addColorStop(0, 'rgba(255,179,71,0)');
        gr.addColorStop(1, 'rgba(255,246,214,' + (0.88 * k * out * fade).toFixed(3) + ')');
        ctx.strokeStyle = gr; ctx.lineCap = 'round'; ctx.lineWidth = 2.0 + 1.6 * k;
        ctx.beginPath(); ctx.moveTo(hx - shLen, hy); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.restore();
        fx16Blit('sun_spear', 0, hx + 6 * k, hy, hsz * (0.5 + 0.28 * k), clamp(k * 1.5, 0, 1) * out * fade, 0, 'lighter');
      }

      // ── ② 발사 버스트 — 손에서 챡! 내던지는 순간 (플래시 · 확산 링 · 뒤로 튀는 불티)
      if (t >= tLaunch && t < tLaunch + 0.12) {
        const kb = clamp((t - tLaunch) / 0.12, 0, 1);
        const hx = xStart, hy = y;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
        skGlow(hx, hy, 18 + 30 * kb, '#fff3c4', 0.62 * (1 - kb) * fade);
        skGlow(hx, hy, 10 + 16 * kb, pal.glow, 0.5 * (1 - kb) * fade);
        const rr = 7 + 30 * easeOutCubic(kb);
        skRing(hx, hy, rr, rr * 0.5, '#ffd76a', Math.pow(1 - kb, 1.3) * 0.62 * fade, 2.4);
        for (let i = 0; i < 9 + g; i++) {                      // 반동으로 손 뒤쪽에 튀는 불티
          const sp = 24 + hash(i, 6.1) * (38 + 8 * g);
          const px = hx + 2 - kb * sp;
          const py = hy + (hash(i, 1.3) - 0.5) * (14 + 6 * (i % 3)) + kb * kb * (5 + 4 * hash(i, 9.4));
          pstar(px, py, (2.2 + 1.8 * hash(i, 3.7)) * (1 - 0.5 * kb), (1 - kb) * 0.9 * fade, i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#ffe9a8' : '#ffb347'));
        }
        ctx.restore();
      }

      // ── ③ 비행 — 뾰족한 장창이 손에서 적 열을 꿰뚫고 날아간다
      if (t >= tLaunch) {
        // 손 → 마지막 적(+10) 까지 한 번에 가속 비행 · 적 명중 간격(0.02s)마다 창이 적 열을 차례로 통과한다
        let headX;
        const dur = Math.max(0.05, tHit - tLaunch);
        if (t <= tHit) {
          const u = clamp((t - tLaunch) / dur, 0, 1);
          headX = xStart + (xEnd - xStart) * z3ei(z3cl(u * 1.45));     // ZIP3 p = easeIn(t*1.45) — 고속 관통
        } else {
          const xT = Math.min(fieldLeft + fieldW - 6, xEnd + 20);
          headX = xEnd + (xT - xEnd) * easeOutCubic(clamp((t - tHit) / 0.05, 0, 1));   // 뚫고 나가며 스르륵
        }
        const flyA = t <= tHit ? 1 : clamp(1 - (t - tHit) / 0.075, 0, 1);
        if (flyA > 0.01) {
          const ff = flyA * fade;
          const u = clamp((t - tLaunch) / dur, 0, 1);
          const rot = -0.07 * (1 - easeOutCubic(clamp(u * 2.4, 0, 1))) + Math.sin(t * 47) * 0.008;
          const cs = Math.cos(rot), sn = Math.sin(rot);
          const tipX = headX, tipY = y - 2.5 * Math.sin(Math.PI * u);
          const fr = u < 0.16 ? 1 : (u < 0.52 ? 2 : 3);
          const tailLen = Math.min(tailMax, 24 + (t - tLaunch) * (900 + 60 * g));   // 꼬리는 발사 순간부터 쭉 길어진다
          // (a) 창끝 글로우 — 창날을 하얗게 태우지 않도록 온은하게
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
          skGlow(tipX - hsz * 0.16, tipY, 26 + 3 * g, pal.glow, 0.15 * ff);
          skGlow(tipX - hsz * 0.05, tipY, 9 + 1.2 * g, '#fff6dc', 0.16 * ff);
          ctx.restore();

          // (b) 꼬리 — 창끝 기준 회전 좌표계에서 뒤(-x)로 그린다
          if (tailLen > 6) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
            ctx.translate(tipX, tipY); ctx.rotate(rot);
            const L = tailLen;
            // 겉불꽃 렌즈 — 뒤끝은 뾰족(0), 앞으로 갈수록 넓어지며 창날 뒤와 겹친다
            let gr = ctx.createLinearGradient(-L, 0, 2, 0);
            gr.addColorStop(0, 'rgba(255,120,40,0)');
            gr.addColorStop(0.45, 'rgba(255,150,55,' + (0.34 * ff).toFixed(3) + ')');
            gr.addColorStop(0.85, 'rgba(255,190,80,' + (0.6 * ff).toFixed(3) + ')');
            gr.addColorStop(1, 'rgba(255,215,120,' + (0.5 * ff).toFixed(3) + ')');
            ctx.fillStyle = gr;
            ctx.beginPath();
            ctx.moveTo(-L, 0);
            ctx.quadraticCurveTo(-L * 0.42, -wOut * 1.25, -5, -wOut * 0.92);
            ctx.lineTo(4, 0);
            ctx.lineTo(-5, wOut * 0.92);
            ctx.quadraticCurveTo(-L * 0.42, wOut * 1.25, -L, 0);
            ctx.closePath(); ctx.fill();
            // 안쪽 열핵 렌즈
            gr = ctx.createLinearGradient(-L * 0.8, 0, 2, 0);
            gr.addColorStop(0, 'rgba(255,170,70,0)');
            gr.addColorStop(0.6, 'rgba(255,215,120,' + (0.42 * ff).toFixed(3) + ')');
            gr.addColorStop(1, 'rgba(255,248,225,' + (0.82 * ff).toFixed(3) + ')');
            ctx.fillStyle = gr;
            ctx.beginPath();
            ctx.moveTo(-L * 0.8, 0);
            ctx.quadraticCurveTo(-L * 0.4, -wOut * 0.6, -4, -wOut * 0.5);
            ctx.lineTo(4, 0);
            ctx.lineTo(-4, wOut * 0.5);
            ctx.quadraticCurveTo(-L * 0.4, wOut * 0.6, -L * 0.8, 0);
            ctx.closePath(); ctx.fill();
            // 흔들리는 화염 리본 2줄
            for (let rb = 0; rb < 2; rb++) {
              const ph = rb * 2.1 + t * 34, amp = (2.6 + 0.55 * g) * (rb ? 0.72 : 1), M = 16;
              gr = ctx.createLinearGradient(-L * (rb ? 0.86 : 1), 0, 2, 0);
              const rc = rb ? '255,165,65,' : '255,228,150,';
              gr.addColorStop(0, 'rgba(' + rc + '0)');
              gr.addColorStop(0.55, 'rgba(' + rc + (0.5 * ff).toFixed(3) + ')');
              gr.addColorStop(1, 'rgba(' + rc + (0.78 * ff).toFixed(3) + ')');
              ctx.strokeStyle = gr; ctx.lineWidth = rb ? 2.6 : 2.0; ctx.lineCap = 'round';
              ctx.beginPath();
              for (let i = 0; i <= M; i++) {
                const s = i / M, xx = -L * (rb ? 0.86 : 1) * (1 - s);
                const yy = Math.sin(s * 9.5 - ph) * amp * Math.pow(s, 0.85) * (rb ? -1 : 1);
                if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
              }
              ctx.stroke();
            }
            // 황금 창대 — 창날 뒤로 곧게 뻗는 자루 (뒤로 갈수록 가늘고 어둡게)
            const Lc = L * 0.8 + 6;
            gr = ctx.createLinearGradient(-Lc, 0, 4, 0);
            gr.addColorStop(0, 'rgba(255,150,50,0)');
            gr.addColorStop(0.5, 'rgba(255,200,95,' + (0.58 * ff).toFixed(3) + ')');
            gr.addColorStop(1, 'rgba(255,250,232,' + (0.95 * ff).toFixed(3) + ')');
            ctx.fillStyle = gr;
            ctx.beginPath();
            ctx.moveTo(-Lc, 0);
            ctx.lineTo(-hsz * 0.3, -2.0 - 0.24 * g);
            ctx.lineTo(5, -1.1);
            ctx.lineTo(7, 0);
            ctx.lineTo(5, 1.1);
            ctx.lineTo(-hsz * 0.3, 2.0 + 0.24 * g);
            ctx.closePath(); ctx.fill();
            // 속도선 — 앞쪽으로 흐르는 가느다란 빛살
            for (let i = 0; i < 6; i++) {
              const ph = (t * (2.6 + 0.5 * (i % 3)) + hash(i, 7.7)) % 1;
              const ln = (0.22 + 0.5 * hash(i, 2.9)) * L;
              const y0 = (hash(i, 5.1) - 0.5) * (16 + 3 * g) * (1 - 0.3 * ph);
              const x1 = -L * 0.12 - ph * L * 0.22, x0 = x1 - ln;
              gr = ctx.createLinearGradient(x0, 0, x1, 0);
              gr.addColorStop(0, 'rgba(255,200,110,0)');
              gr.addColorStop(0.65, 'rgba(255,226,165,' + (0.44 * ff).toFixed(3) + ')');
              gr.addColorStop(1, 'rgba(255,246,220,0)');
              ctx.strokeStyle = gr; ctx.lineWidth = i % 2 ? 1.2 : 1.8; ctx.lineCap = 'round';
              ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
            }
            // 흩날리는 불티 — 꼬리를 따라 뒤로 날아가며 사라진다
            for (let k = 0; k < 12 + 2 * g; k++) {
              const ph = (t * (0.9 + 0.35 * (k % 3)) + hash(k, 4.4)) % 1;
              const px = -(0.1 + 0.9 * ph) * L - hash(k, 8.8) * 10;
              const py = (hash(k, 3.3) - 0.5) * wOut * 1.6 + Math.sin(ph * 7 + k) * 3 * ph + (hash(k, 6.2) - 0.5) * 9 * ph;
              pstar(px, py, (1.8 + hash(k, 1.7) * 2.2) * (1 - ph * 0.65), Math.pow(1 - ph, 0.9) * 0.9 * ff, k % 4 === 0 ? '#ffffff' : (k % 4 === 1 ? '#ffe9a8' : (k % 4 === 2 ? '#ffb347' : '#ff7a2e')));
            }
            ctx.restore();
          }
          // (c) 창날 스프라이트 — 실제 fx16 'sun_spear' 스트립을 ZIP3 비균일 스케일(sx 1.9gs · sy .45gs)로
          fx16BlitWH('sun_spear', fr, tipX - cs * sw * TIPF, tipY - sn * sw * TIPF, sw, sh, flyA * fade, rot, 'dual');
          z3Note({ skill: 'sun_spear', fr: fr, x: Math.round(tipX), y: Math.round(tipY), w: Math.round(sw), h: Math.round(sh), tail: Math.round(tailLen || 0), u: +u.toFixed(3) });
          // (d) 창끝 별 반짝 — 뾰족한 창날 앞끝
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
          const tw = 0.75 + 0.25 * Math.sin(t * 90);
          pstar(tipX + 1, tipY, (4.5 + 0.7 * g) * tw, 0.85 * ff, '#ffffff');
          skRay(tipX, tipY, rot - Math.PI / 2, 7 + 1.6 * g, 1.4, '#fff3c4', 0.55 * ff);
          skRay(tipX, tipY, rot + Math.PI / 2, 7 + 1.6 * g, 1.4, '#fff3c4', 0.55 * ff);
          ctx.restore();
        }
        // ── ④ 관통 파열 — 마지막 적 통과 직후 황금 파열(4F) → 잔불(5F) + 산개 스파크로 스르륵 소멸
        const tb = t - tHit;
        if (tb >= 0 && tb < 0.52) {
          if (tb < 0.20) {
            const kb = clamp(tb / 0.20, 0, 1);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            skGlow(xEnd, y, 32 + 28 * kb + 5 * g, pal.glow, 0.46 * (1 - kb) * fade);
            skGlow(xEnd, y, 15 + 13 * kb, '#fff3c4', 0.5 * (1 - kb * 0.7) * fade);
            ctx.restore();
            fx16Blit('sun_spear', 4, xEnd, y, size * (0.86 + 0.26 * kb), clamp(1.15 - kb * 1.15, 0, 1) * fade, 0, 'lighter');
          }
          if (tb >= 0.05) {
            const k2 = clamp((tb - 0.05) / 0.47, 0, 1);
            fx16Blit('sun_spear', 5, xEnd + 4, y, size * (0.9 + 0.34 * k2), Math.pow(1 - k2, 1.2) * 0.95 * fade, 0, 'lighter');
          }
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const ns = 16 + g * 3;
          for (let k = 0; k < ns; k++) {
            const ang = hash(k, 2.1) * TAU, sp = 44 + hash(k, 5.7) * (68 + 16 * g);
            const kk = clamp(tb / (0.28 + hash(k, 9.1) * 0.24), 0, 1);
            if (kk <= 0) continue;
            const px = xEnd + Math.cos(ang) * sp * kk;
            const py = y + Math.sin(ang) * sp * kk * 0.8 + 22 * kk * kk;
            pstar(px, py, (2.4 + hash(k, 3.9) * 2.6) * (1 - kk * 0.6), Math.pow(1 - kk, 1.3) * fade, k % 4 === 0 ? '#ffffff' : (k % 4 === 1 ? '#ffe9a8' : (k % 4 === 2 ? '#ffb347' : '#ff7a2e')));
          }
          const kR = clamp(tb / 0.38, 0, 1), rr = 14 + 44 * easeOutCubic(kR);
          skRing(Math.min(fieldLeft + fieldW - 8, xEnd), groundY - 1, rr, rr * 0.28, '#ffd76a', Math.pow(1 - kR, 1.4) * 0.7 * fade, 2.2);
          ctx.restore();
        }
      }
    }

    // ⑫ 월식 참격 — 실제 맞은 5마리 범위까지만 회전 검이 감기며 퍼지고, 달빛 가루·보라 링으로 스르륵 페이드아웃
    // ⑫ 월식 참격 — v2.4 ✨ 새 7F 스트립(eclipse_slash · 검붉은 초승달이 회전하며 커지는 7프레임)
    //   · 0.24s(히트 startT) 에 가장 큰 4F · 맞은 범위 중앙에 큰 7F + 대상별 미니 초승달이 왼쪽부터 차례로 감긴다
    //   · dual 합성(어두운 검붉은 톤이 묻히지 않게 source-over + lighter)
    const EC16_T = [0.00, 0.05, 0.10, 0.16, 0.24, 0.34, 0.46, 0.62];
    function drawEclipseSlashFx(sk, S, time) {
      if (!fx16('eclipse_slash')) return;
      const pal = skPal(sk.id), g = sk.grade | 0;
      const t = sk.age, fade = sk.fade;
      const y = groundY - 46;
      let xs = (sk.xs && sk.xs.length) ? sk.xs : ((S && S.monsters ? S.monsters.slice(0, 5) : []).map(function (m) { return m.x + (m.kx || 0); }));
      xs = xs.filter(function (x) { return x > fieldLeft - 8 && x < fieldLeft + fieldW + 24; });
      const x0 = sk.castX + 26;
      const x1 = xs.length ? Math.min(fieldLeft + fieldW - 18, Math.max.apply(null, xs) + 14) : Math.min(fieldLeft + fieldW - 18, sk.castX + 150);
      const span = Math.max(36, x1 - x0);
      const cxM = (x0 + x1) / 2;
      // 🛠️ v3.1 ZIP3 eclipse_slash — 어두운 월식 원(dark disc r 62+g*9) + X자 교차 베기(1st t>.25 · 2nd t>.5 · ext 78+g*14)
      //   · 본체는 t*180° 회전 · 등급 계수 gs 반영(.95·gs) · 월식 원 중심 = 맞은 범위 몸통 중앙
      const gsE = z3gs(g);
      const mE = (S && S.monsters && S.monsters[0]) ? S.monsters[0] : null;
      const mtE = mE ? monMetrics(mE) : null;
      const cyE = mtE ? Math.round((mtE.top + groundY) / 2) : y;
      const base = (120 + 11 * g) * (0.95 * gsE);             // ZIP3 sx/sy .95*gs 반영
      const tnE = z3cl(t / EC16_T[7]);
      // ③ 메인 — 맞은 범위 중앙에 큰 7F 초승달 (ZIP3 t*180° 회전하며 1→4F 커지고 5→7F 흩어짐)
      const fr = fx16FrameAt(EC16_T, t);
      if (fr >= 0) {
        const grow = easeOutCubic(clamp(t / 0.20, 0, 1));
        const mainSize = Math.min(base * 1.9, Math.max(base, span * 0.98 * (0.95 * gsE))) * (0.64 + 0.36 * grow);
        const aOut = fr === 6 ? clamp(1 - (t - EC16_T[6]) / (EC16_T[7] - EC16_T[6]), 0, 1) : 1;
        const a = fade * clamp(t / 0.03, 0, 1) * aOut;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        skGlow(cxM, cyE, mainSize * 0.42, '#e0457f', 0.20 * a);
        skGlow(cxM, cyE, mainSize * 0.26, '#ffd0e0', 0.14 * a);
        ctx.restore();
        const rot = tnE * Math.PI;                            // ZIP3 (t*180)%360
        if (fx16Blit('eclipse_slash', fr, cxM, cyE, mainSize, a, rot, 'dual')) {
          z3Note({ skill: 'eclipse_slash', fr: fr, x: Math.round(cxM), y: cyE, size: Math.round(mainSize), rot: Math.round(tnE * 180), disc: 62 + g * 9, x1: t > 0.25, x2: t > 0.5 });
        }
      }
      // ① 어두운 월식 원 — 검은 달이 범위 중앙에 떠오르고 가장자리 코로나가 번쩍
      const discA = fade * clamp(t / 0.06, 0, 1) * clamp(1 - (t - EC16_T[6]) / (EC16_T[7] - EC16_T[6]), 0, 1);
      if (discA > 0.012) {
        const er = 62 + g * 9;
        ctx.save();
        const eg = ctx.createRadialGradient(cxM, cyE, er * 0.12, cxM, cyE, er);
        eg.addColorStop(0, 'rgba(6,4,18,' + (0.80 * discA).toFixed(3) + ')');
        eg.addColorStop(0.70, 'rgba(14,8,34,' + (0.66 * discA).toFixed(3) + ')');
        eg.addColorStop(1, 'rgba(40,16,70,0)');
        ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(cxM, cyE, er, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = discA * 0.9; ctx.strokeStyle = '#b79bff'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(cxM, cyE, er, 0, TAU); ctx.stroke();
        ctx.globalAlpha = discA * 0.55; ctx.strokeStyle = '#cdeaff'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(cxM, cyE, er * 0.86, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      // ② X자 교차 베기 — t>.25 첫 번째 · t>.5 두 번째가 몸통 중앙을 가로지른다
      const xSlash = function (t0, dir) {
        const dt = t - t0;
        if (dt < 0 || dt > 0.26) return;
        const k = clamp(dt / 0.26, 0, 1), a = Math.pow(1 - k, 1.2) * fade;
        const ext = (78 + g * 14) * (0.72 + 0.28 * Math.min(1, dt / 0.03));
        const an = dir > 0 ? Math.PI / 4 : -Math.PI / 4;
        const dx = Math.cos(an), dy = Math.sin(an);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.55; ctx.fillStyle = '#a78bfa';
        needle(ctx, cxM, cyE, dx, dy, ext * 2.1, 6.5 + g * 0.5); ctx.fill();
        ctx.globalAlpha = a; ctx.fillStyle = '#ffffff';
        needle(ctx, cxM, cyE, dx, dy, ext * 2.0, 2.2 + g * 0.16); ctx.fill();
        ctx.restore();
      };
      xSlash(0.25, -1);
      xSlash(0.50, 1);
      // ② 대상별 미니 초승달 — 왼쪽 적부터 차례로 회전 검기가 감긴다 (최대 5마리)
      eclipseEndDrawn = null;
      const list = xs.slice(0, 5);
      for (let k = 0; k < list.length; k++) {
        const dly = (list[k] - x0) / span * 0.16;
        const tk = t - dly;
        if (tk < 0) continue;
        const fk = fx16FrameAt(EC16_T, tk * 0.82);
        if (fk < 0) continue;
        const aOut = fk === 6 ? clamp(1 - (tk * 0.82 - EC16_T[6]) / (EC16_T[7] - EC16_T[6]), 0, 1) : 1;
        const a = fade * clamp(tk / 0.04, 0, 1) * aOut * (list.length > 1 ? 0.9 : 0);
        if (a <= 0.012) continue;
        const sz = base * (0.74 + 0.26 * easeOutCubic(clamp(tk / 0.22, 0, 1)));
        const rot = (tk * (1.6 + 0.2 * g) * (k % 2 ? 1 : -1)) * 0.42;
        fx16Blit('eclipse_slash', fk, list[k], y + (k % 2 ? -3 : 2), sz, a, rot, 'dual');
      }
      // ③ 달빛 가루 + 보라 링 — 실제 맞은 자리 위로 가루가 떠오르고 바닥 링이 퍼지며 페이드아웃
      if (t >= 0.30) {
        const kd = clamp((t - 0.30) / 0.56, 0, 1);
        if (kd < 1) {
          const mxs = xs.length ? xs : [cxM];
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let mi = 0; mi < mxs.length; mi++) {
            for (let k = 0; k < 3 + g; k++) {
              const ph = (kd * (0.85 + 0.22 * (k % 3)) + hash(k + mi * 7, 1.3)) % 1;
              const px = mxs[mi] + (hash(k + mi * 5, 3.1) - 0.5) * 44;
              const py = y - 12 - ph * (34 + 10 * (k % 3)) + Math.sin(ph * 5 + k) * 4;
              pstar(px, py, (2.0 + hash(k + mi, 1.9) * 2.4) * (1 - ph * 0.5), Math.sin(Math.PI * Math.min(1, ph * 1.3)) * 0.9 * (1 - kd * 0.6) * fade, k % 3 === 0 ? '#ffffff' : (k % 3 === 1 ? '#ff9ab8' : '#c98bff'));
            }
          }
          const rr = 22 + (span * 0.42 + 28) * easeOutCubic(kd);
          skRing(cxM, groundY - 1, rr, rr * 0.30, '#b79bff', Math.pow(1 - kd, 1.5) * 0.8 * fade, 2.6);
          skRing(cxM, groundY - 1, rr * 0.68, rr * 0.20, '#8fb6ff', Math.pow(1 - kd, 1.5) * 0.6 * fade, 1.8);
          ctx.restore();
        }
      }
      if (list.length) eclipseEndDrawn = { x: Math.round(list[list.length - 1]), y: Math.round(y), age: +Math.max(0, t - 0.24).toFixed(3), alpha: 1, size: Math.round(base), nS: list.length, x1: Math.round(x1) };
    }

    // ⑬ 유성우 v2(PREVIEW 2026-12-26) — "불규칙 폭격": 2~3발 우르르 → 텀 → 한 발 → 연타 (들쭉날쭉한 하늘 폭격)
    //   · 사용자 피드백 "너무 규칙적으로 떨어져서 뭔가 밋밋하다" → v1 의 등간격(j·0.025s) · 균일 35° · 균일 크기/속도를 깨부순다.
    //   · 착탄 시각: 전투 판정 T = wt[i]+j·stagger 는 그대로 두고, 연출 시각만 해시 기반 클러스터 계획 mshPlan 으로 묶는다
    //     (2~3발 동시 착탄 → 0.06s 텀 → 1발 … · 실제 히트 시각과의 오차 |V−T| ≤ 0.088s 이라 데미지 숫자와 자연스럽게 붙는다).
    //   · 각도 28~42° · 크기 0.80~1.32×(날렵한 소형 ↔ 묵직한 대장) · 낙하 0.22~0.40s(소형은 빠르게, 대장은 느리게)
    //   · 착탄 x 지터 ±14px + 데미지 없는 배경 소형 유성 6~8발(먼 하늘 높은 곳)
    //   · 모든 값은 sk.age · waveXs · hash() 의 순수 함수 (Math.random 없음 · 1×/2× 동일 · 전투 판정 무관).
    const MSH_COMET = [
      // [frameIdx, sx, sy, sw, sh, hx, hy, phi] — hx,hy = 흰 심지(머리) 픽셀 · phi = 좌우 반전 후 원본 진행 각도(°)
      [0, 35, 13, 44, 43, 43, 46, 42.4],   // 1F 작은 유성 (위)
      [0, 43, 48, 43, 44, 51, 81, 44.1],   // 1F 작은 유성 (아래)
      [1, 4, 5, 61, 62, 27, 42, 45.8],     // 2F 중형 유성
      [1, 54, 8, 37, 36, 62, 34, 41.6],    // 2F 소형 유성
      [1, 25, 35, 68, 71, 39, 89, 46.1],   // 2F 대형 유성
      [2, 31, 42, 66, 75, 41, 105, 49.5],  // 3F 대형 유성
    ];
    const MSH_IMP = {
      fire:  [3, 78, 108, 14, 24],   // 4F 바닥 불꽃 폭발 (한 덩굴만)
      starA: [4, 52, 60, 12, 25],    // 5F 별 폭발 (좌)
      starB: [4, 104, 57, 12, 26],   // 5F 별 폭발 (우)
      spark: [5, 60, 62, 20, 40],    // 6F 잔불 별가루
    };
    const mshImpCache = {};
    function mshImpactImg(kind) {
      if (mshImpCache[kind]) return mshImpCache[kind];
      const frames = s16('meteor_shower'); if (!frames.length) return null;
      const spec = MSH_IMP[kind], src = frames[spec[0]];
      if (!src || !src.width) return null;
      const W0 = src.width, H0 = src.height;
      const cx = spec[1], cy = spec[2], rIn = spec[3], rOut = spec[4];
      const x0 = Math.max(0, Math.floor(cx - rOut - 2)), y0 = Math.max(0, Math.floor(cy - rOut - 2));
      const x1 = Math.min(W0, Math.ceil(cx + rOut + 3)), y1 = Math.min(H0, Math.ceil(cy + rOut + 3));
      const cw = x1 - x0, ch = y1 - y0;
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const cc = c.getContext('2d'); cc.imageSmoothingEnabled = false;
      cc.drawImage(src, x0, y0, cw, ch, 0, 0, cw, ch);
      // 원형 마스크 — 128×128 타일 가장자리의 다른 폭발이 딸려오지 않게 한 덩어리만 남긴다
      cc.globalCompositeOperation = 'destination-in';
      const gcx = cx - x0, gcy = cy - y0;
      const gr = cc.createRadialGradient(gcx, gcy, rIn, gcx, gcy, rOut);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      cc.fillStyle = gr; cc.beginPath(); cc.arc(gcx, gcy, rOut, 0, Math.PI * 2); cc.fill();
      const o = { cv: c, w: cw, h: ch, ax: gcx, ay: gcy };
      mshImpCache[kind] = o;
      return o;
    }
    // ── 유성우 v2 — 불규칙 착탄 시각 계획 (순수 함수 · cfg 마다 캐시 · 연출 전용) ──
    //    전투 판정(히트 시각 T·데미지·32히트)은 combat.js 가 그대로 진행한다 — 여기서는 시각(V)만 다시 묶는다.
    function mshPickSize(salt, g) {
      const u = hash(salt, 100 + g * 3.7);
      return u < 0.24 ? 1 : (u < 0.60 ? 2 : 3);       // 이번 클러스터에 몇 발을 우르르 묶을지 (1·2·3발)
    }
    const mshPlanCache = {};
    function mshPlan(cfg) {
      const hits = cfg.hits | 0, cap = cfg.cap | 0, stagger = cfg.stagger || 0.025, step = cfg.step || 0, startT = cfg.startT || 0;
      const key = hits + '|' + cap + '|' + startT + '|' + step + '|' + stagger;
      if (mshPlanCache[key]) return mshPlanCache[key];
      const TOL = 0.088, SALT = 25;                   // |V − T| ≤ 0.088s (실제 히트 시각 ±0.09s 이내)
      if (!hits || !cap) { const e = { sorted: [], byKey: [], clusters: [], ctimes: [], ncl: 0, TOL: TOL }; mshPlanCache[key] = e; return e; }
      const sorted = [];
      for (let i = 0; i < hits; i++) for (let j = 0; j < cap; j++) sorted.push({ i: i, j: j, T: startT + i * step + j * stagger, V: 0, cl: 0 });
      sorted.sort(function (a, b) { return (a.T - b.T) || (a.i - b.i) || (a.j - b.j); });
      const byKey = [], clusters = [], ctimes = [];
      let c = sorted[0].T + (hash(SALT, 41.7) - 0.5) * 0.05, g = 0, cnt = 0, cmax = mshPickSize(SALT, 0);
      for (let n = 0; n < sorted.length; n++) {
        const it = sorted[n], T = it.T;
        if (cnt > 0 && cnt < cmax && Math.abs(c - T) <= TOL + 1e-9 && c <= T + 0.03) {
          it.V = c; it.cl = clusters.length - 1; clusters[it.cl].push(n); cnt++;
        } else {
          const gap = 0.024 + 0.100 * hash(SALT, 300 + g * 5.3);                     // 클러스터 간격 0.024~0.124s 들쭉날쭉
          let nc = c + gap;
          if (nc < T - TOL) nc = T + (hash(SALT, 400 + g * 2.7) - 0.5) * 0.05;         // 대상이 적어 한참 벌어질 땐 그 히트 근처에서
          else {
            nc = Math.max(T - TOL, Math.min(T + 0.028, nc));
            if (cnt > 0 && nc < c + 0.024) nc = c + 0.024;                             // 직전 묶음과 최소 0.024s
          }
          c = nc; cnt = 1; cmax = mshPickSize(SALT, g); g++;
          it.V = c; it.cl = clusters.length; clusters.push([n]); ctimes.push(c);
        }
        byKey[it.i * cap + it.j] = it;
      }
      const plan = { sorted: sorted, byKey: byKey, clusters: clusters, ctimes: ctimes, ncl: clusters.length, TOL: TOL };
      mshPlanCache[key] = plan;
      return plan;
    }
    // 유성 1발의 궤적 제원 — 각도 28~42° · 크기 0.80~1.32× · 낙하 0.22~0.40s · 착탄 x ±14px (seed = 파동 i × 대상 j 해시)
    function mshHitGeo(seed, xj, V) {
      const thDeg = 28 + 14 * hash(seed, 2.1), th = thDeg * Math.PI / 180;
      const u = hash(seed, 4.3), h2 = hash(seed, 4.7), h3 = hash(seed, 1.3);
      let sz, D;
      if (u < 0.30) { sz = 0.80 + 0.14 * h2; D = 0.22 + 0.05 * h3; }          // 날렵한 소형 · 빠릿빠릿
      else if (u > 0.66) { sz = 1.12 + 0.20 * h2; D = 0.33 + 0.07 * h3; }     // 묵직한 대장 · 천천히
      else { sz = 0.94 + 0.18 * h2; D = 0.27 + 0.06 * h3; }                    // 중형
      D = Math.max(0.20, Math.min(D, V - 0.02));                               // age 0 이전에 이미 날고 있지 않게
      const ix = clamp(xj + (hash(seed, 3.7) - 0.5) * 28, 22, fieldLeft + fieldW - 12);
      return { thDeg: thDeg, th: th, cs: Math.cos(th), sn: Math.sin(th), ix: ix, D: D, sz: sz, cls: u < 0.30 ? 0 : (u > 0.66 ? 2 : 1) };
    }
    function drawMeteorShowerFx(sk, S, time) {
      const frames = s16('meteor_shower'); if (!frames.length) return;
      const cfg = sk.cfg, pal = skPal(sk.id), g = sk.grade | 0;
      const hits = cfg.hits | 0, cap = cfg.cap | 0;
      const fade = sk.fade, age = sk.age;
      const SKY_Y = 8, IY = groundY - 20;
      const gF = 0.90 + 0.032 * g;            // 신화(g5) = 1.06
      const plan = mshPlan(cfg);
      const wxs = sk.waveXs || {};
      const live = (S && S.monsters) ? S.monsters : [];
      const xsFor = function (i) {
        const a = wxs[i];
        if (a && a.length) return a;
        const out = [];
        for (let k = 0; k < live.length && k < cap; k++) out.push(live[k].x);
        return out;
      };
      // 이번 프레임 계산 목록 (연출 착탄 시각 V 순 · 전투와 무관한 연출 전용)
      const list = [];
      for (let n = 0; n < plan.sorted.length; n++) {
        const it = plan.sorted[n], xs = xsFor(it.i);
        if (it.j >= xs.length) continue;
        const seed = it.i * 17 + it.j * 3 + 1;
        list.push({ i: it.i, j: it.j, seed: seed, T: it.T, V: it.V, h: mshHitGeo(seed, xs[it.j], it.V) });
      }

      // ── ① 배경 소형 유성 — 데미지 없는 먼 하늘의 유성 6~8발 ("우주에서 빗발치는" 스케일감) ──
      const NBG = 6 + Math.floor(hash(7, 91.3) * 2.999);
      for (let b = 0; b < NBG; b++) {
        const tb = 0.10 + (b + 0.15 + 0.70 * hash(b, 12.3)) * (1.02 / NBG);   // 사그라드는 시각 (0.12~1.10s)
        const Db = 0.34 + 0.26 * hash(b, 14.7);
        const thb = (26 + 18 * hash(b, 16.1)) * Math.PI / 180, csb = Math.cos(thb), snb = Math.sin(thb);
        const xe = 70 + 312 * hash(b, 18.3), ye = 150 + 150 * hash(b, 20.9);  // 상공에서 사그라드는 끝점
        const szb = 0.42 + 0.26 * hash(b, 22.7), ab0 = 0.42 + 0.28 * hash(b, 24.1);
        const Lb = 560;
        const pE = Math.max(0, Math.min(0.92, Math.max(1 - (xe + 16) / (csb * Lb), 1 - (ye + 8) / (snb * Lb))));
        const a = age - tb + Db;
        if (a >= 0 && a < Db) {
          const u = a / Db, pb = pE + (1 - pE) * u, remb = Lb * (1 - pb);
          const bx = xe - csb * remb, by = ye - snb * remb;
          const ab = ab0 * clamp(a / 0.05, 0, 1) * clamp((1 - u) / 0.30, 0, 1) * fade;
          const tl = Math.min(Lb * pb, (44 + 116 * pb) * (szb / 0.55));
          const tx0 = bx - csb * tl, ty0 = by - snb * tl;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
          const gr = ctx.createLinearGradient(tx0, ty0, bx, by);
          gr.addColorStop(0, 'rgba(255,110,50,0)');
          gr.addColorStop(0.55, 'rgba(255,140,70,' + (0.26 * ab).toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(255,226,180,' + (0.75 * ab).toFixed(3) + ')');
          ctx.strokeStyle = gr; ctx.globalAlpha = 0.36; ctx.lineWidth = 3.2 + 3.0 * pb;
          ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(bx, by); ctx.stroke();
          ctx.globalAlpha = 1; ctx.lineWidth = 1.3 + 1.1 * pb;
          ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(bx, by); ctx.stroke();
          skGlow(bx, by, 7 + 6 * pb, '#ffb45a', 0.26 * ab);
          ctx.restore();
          const spb = MSH_COMET[pb < 0.5 ? (b % 2) : 3], imb = frames[spb[0]];
          if (imb && imb.width) {
            const scb = szb * gF * 56 / Math.max(spb[3], spb[4]);
            ctx.save(); ctx.translate(bx, by); ctx.rotate(thb - spb[7] * Math.PI / 180); ctx.scale(-1, 1);
            ctx.imageSmoothingEnabled = false; ctx.globalAlpha = ab;
            ctx.drawImage(imb, spb[1], spb[2], spb[3], spb[4], -(spb[5] - spb[1]) * scb, -(spb[6] - spb[2]) * scb, spb[3] * scb, spb[4] * scb);
            ctx.restore();
          }
        } else if (a >= Db && a < Db + 0.18) {
          // 하늘에서 사그라드는 잔별 (작은 4각 반짝)
          const k = (a - Db) / 0.18;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          pstar(xe, ye, 4.5 * (1 - k * 0.6), (1 - k) * ab0 * fade, k < 0.5 ? '#fff3d0' : '#ffb45a');
          ctx.restore();
        }
      }

      // ── ② 날아오는 유성 — 꼬리 → 픽셀 유성 → 머리 글로우 (크기·각도·속도가 발마다 다르다) ──
      for (let n = 0; n < list.length; n++) {
        const it = list[n], h = it.h;
        const a = age - it.V + h.D;
        if (a < 0 || a >= h.D) continue;
        const u = a / h.D;                                 // 화면 안 진행 0→1
        const S_tot = (IY - SKY_Y) / h.sn;
        const dEdge = (h.ix + 16) / h.cs;
        const pEdge = Math.min(0.94, 1 - dEdge / S_tot);
        const p = pEdge + (1 - pEdge) * u;
        const rem = S_tot * (1 - p);
        const px = h.ix - h.cs * rem, py = IY - h.sn * rem;  // 머리 위치
        const kIn = fade * clamp(a / 0.035, 0, 1);
        const kSz = 0.58 + 0.42 * h.sz;                    // 0.80 → 0.92 · 1.32 → 1.13
        const kSpd = Math.sqrt(0.28 / h.D);                // 빠른 유성일수록 꼬리가 길다 (0.22 → 1.13 · 0.40 → 0.84)
        const tailLen = Math.min(S_tot * p, (54 + 176 * p) * kSz * kSpd);
        const tx0 = px - h.cs * tailLen, ty0 = py - h.sn * tailLen;
        // 꼬리 — 머리 뒤로 길게 사그라드는 금빛→주황 트레일
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        const gr = ctx.createLinearGradient(tx0, ty0, px, py);
        gr.addColorStop(0, 'rgba(255,90,30,0)');
        gr.addColorStop(0.45, 'rgba(255,125,45,' + (0.30 * kIn).toFixed(3) + ')');
        gr.addColorStop(0.82, 'rgba(255,190,90,' + (0.58 * kIn).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(255,242,200,' + (0.92 * kIn).toFixed(3) + ')');
        ctx.strokeStyle = gr;
        ctx.globalAlpha = 0.32; ctx.lineWidth = (7 + 6 * p) * kSz;
        ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(px, py); ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineWidth = (2.6 + 2.2 * p) * kSz;
        ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(px, py); ctx.stroke();
        // 꼬리 옆으로 흩어지는 불티(픽셀 사각) — hash 고정 궤적
        for (let e = 0; e < 3; e++) {
          const eo = (0.16 + 0.27 * e + 0.14 * hash(it.seed, 11 + e)) * tailLen;
          if (eo > tailLen) continue;
          const side = (hash(it.seed, 21 + e) - 0.5) * (8 + 6 * p) * kSz;
          const ex = px - h.cs * eo - h.sn * side, ey = py - h.sn * eo + h.cs * side;
          const tw = 0.55 + 0.45 * Math.sin(a * 46 + e * 2.1 + it.seed);
          ctx.globalAlpha = tw * 0.78 * kIn;
          ctx.fillStyle = e === 0 ? '#ffe9a8' : (e === 1 ? '#ff9a4a' : '#ffd08a');
          const sz = (2 + hash(it.seed, 31 + e) * 2) * (0.72 + 0.28 * h.sz);
          ctx.fillRect(Math.round(ex - sz / 2), Math.round(ey - sz / 2), sz, sz);
        }
        // 머리 글로우
        const kGl = 0.65 + 0.45 * h.sz;
        skGlow(px, py, (15 + 11 * p) * kGl, pal.glow, 0.40 * kIn);
        skGlow(px, py, (7 + 4 * p) * kGl, '#fff6d8', 0.58 * kIn);
        ctx.restore();
        // 기존 1~3F 단일 유성 픽셀 — 머리를 (px,py)에 맞추고 좌우 반전 + 목표 각도로 회전 · 크기 등급별 픽셀
        let si;
        if (h.cls === 0) si = p < 0.5 ? (hash(it.seed, 5.1) < 0.5 ? 0 : 1) : 3;      // 날렵한 소형
        else if (h.cls === 2) si = p < 0.45 ? 4 : 5;                                // 묵직한 대장
        else si = p < 0.45 ? 2 : 4;                                                 // 중형
        const sp = MSH_COMET[si], im = frames[sp[0]];
        if (im && im.width) {
          const sc = h.sz * gF * 56 / Math.max(sp[3], sp[4]);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(h.th - sp[7] * Math.PI / 180);
          ctx.scale(-1, 1);
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = kIn * 0.98;
          ctx.drawImage(im, sp[1], sp[2], sp[3], sp[4], -(sp[5] - sp[1]) * sc, -(sp[6] - sp[2]) * sc, sp[3] * sc, sp[4] * sc);
          ctx.restore();
        }
      }

      // ── ③ 착탄 — 연출 착탄 시각 V 순간마다 몬스터 자리(xs[j] ±14px)에 2~3발 우르르 폭발 ──
      const fireI = mshImpactImg('fire'), starAI = mshImpactImg('starA'), starBI = mshImpactImg('starB'), sparkI = mshImpactImg('spark');
      for (let n = 0; n < list.length; n++) {
        const it = list[n], h = it.h;
        const a = age - it.V;
        if (a < 0 || a >= 0.38) continue;
        const seed = it.seed, ix = h.ix;
        const szN = (h.sz - 0.80) / 0.52;                 // 0(소형) ~ 1(대장)
        const impK = (0.74 + 0.44 * szN) * gF;            // 착탄 폭발 크기도 유성 크기를 따라간다
        const cyB = groundY - 32;                         // 별 폭발 중심(몬스터 몸통)
        // (1) 섬광 플레어 — 착탄 직후 0.09s
        if (a < 0.09) {
          const k = a / 0.09;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skGlow(ix, cyB, (18 + 28 * easeOutCubic(k)) * impK, '#ffb347', 0.28 * Math.pow(1 - k, 1.2) * fade);
          skGlow(ix, cyB, (7 + 12 * k) * impK, '#fff6dc', 0.42 * (1 - k) * fade);
          ctx.restore();
        }
        // (2) 4F 바닥 불꽃 폭발 — 0.085s
        if (fireI && a < 0.085) {
          const sc = (0.55 + 0.18 * Math.min(1, a / 0.05)) * impK;
          ctx.save(); ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = fade * clamp(1 - (a - 0.03) / 0.055, 0, 1) * 0.95;
          ctx.drawImage(fireI.cv, ix - fireI.ax * sc, groundY - 14 - fireI.ay * sc, fireI.w * sc, fireI.h * sc);
          ctx.restore();
        }
        // (3) 5F 별 폭발 — 0.02~0.15s (짧고 선명하게)
        if (a >= 0.02 && a < 0.15) {
          const st = hash(seed, 7.1) < 0.5 ? starAI : starBI;
          if (st) {
            const k = (a - 0.02) / 0.13;
            const sc = (0.66 + 0.24 * easeOutCubic(Math.min(1, k * 1.6))) * impK;
            ctx.save(); ctx.imageSmoothingEnabled = false;
            ctx.globalAlpha = fade * clamp((a - 0.02) / 0.015, 0, 1) * clamp(1 - (a - 0.045) / 0.105, 0, 1);
            ctx.drawImage(st.cv, ix - st.ax * sc, cyB - st.ay * sc, st.w * sc, st.h * sc);
            ctx.restore();
          }
        }
        // (4) 6F 잔불 별가루 — 0.07~0.36s
        if (sparkI && a >= 0.07) {
          const k = (a - 0.07) / 0.29;
          const sc = (0.52 + 0.22 * k) * impK;
          ctx.save(); ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = fade * (1 - k) * 0.72 * clamp((a - 0.07) / 0.03, 0, 1);
          ctx.drawImage(sparkI.cv, ix - sparkI.ax * sc, cyB - 2 - sparkI.ay * sc, sparkI.w * sc, sparkI.h * sc);
          ctx.restore();
        }
        // (5) 지면 충격 링 — 0.20s · 해시로 절반쯤만 (겹침 완화)
        if (a < 0.20 && hash(seed, 9.9) < 0.55) {
          const k = a / 0.20, rr = (5 + 20 * easeOutCubic(k)) * (0.72 + 0.28 * impK);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.pow(1 - k, 1.5) * 0.55 * fade;
          ctx.strokeStyle = '#ffe0a8'; ctx.lineWidth = Math.max(1, 2.2 * (1 - k * 0.5));
          ctx.beginPath(); ctx.ellipse(ix, groundY - 2, rr, rr * 0.32, 0, 0, TAU); ctx.stroke();
          ctx.restore();
        }
        // (6) 바닥 불꽃 파편(픽셀 불티) — 위로 튀어 오르며 사그라짐 0.34s
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let e = 0; e < 5; e++) {
          const life = 0.20 + hash(seed, 70 + e) * 0.14;
          if (a >= life) continue;
          const an = -Math.PI / 2 + (hash(seed, 40 + e) - 0.5) * 2.3;
          const spd = (45 + hash(seed, 50 + e) * 85) * (0.80 + 0.35 * szN);
          const ex = ix + Math.cos(an) * spd * a * 1.25 + (hash(seed, 64 + e) - 0.5) * 6;
          const ey = groundY - 8 + Math.sin(an) * spd * a + 150 * a * a;
          ctx.globalAlpha = (1 - a / life) * fade * 0.9;
          ctx.fillStyle = e % 3 === 0 ? '#ffffff' : (e % 3 === 1 ? '#ffe9a8' : '#ff9a4a');
          const sz = (2.0 + hash(seed, 80 + e) * 1.6) * (0.82 + 0.36 * szN);
          ctx.fillRect(Math.round(ex - sz / 2), Math.round(ey - sz / 2), sz, sz);
        }
        ctx.restore();
      }
    }

    // ⑮ 몬스터 머리 위 — 달의 약화 디버프 마크: 사용자 도트 icon_moon_weaken(깨진 달 방패 · 96×96)을
    //    ~19px 미니 픽셀 도트로 톡 띄우고(부드러운 보라 글로우) → 잠시 떠 있다가 부서지듯 페이드 + 보라 파편 산개
    function drawWeakenShield(x, y, age, g, fade, slot) {
      const holdEnd = 0.28, breakDur = 0.34;
      const ic = img.s16Icon && img.s16Icon.moon_weaken;
      const size = 19 + (g >= 4 ? 1 : 0);                  // 미니 픽셀 도트 19~20px
      if (age < holdEnd) {
        const k = clamp(age / 0.12, 0, 1);
        const pop = 1 + 0.20 * Math.sin(Math.PI * Math.min(1, k * 1.2));     // 톡 튀어나오는 팝
        const bob = Math.sin(age * 14 + (slot | 0) * 1.3) * 1.4 * k;          // 살랑이는 미세 부유
        const sc = (0.52 + 0.48 * easeOutCubic(k)) * pop;
        const a = clamp(k * 1.6, 0, 1) * fade;
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y + bob));
        // 부드러운 보라 글로우 (도트 뒤)
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        skGlow(0, 0, 16 + 4 * k, '#a78bfa', 0.46 * a);
        skGlow(0, 0, 9, '#cdb8ff', 0.30 * a);
        ctx.restore();
        ctx.scale(sc, sc);
        if (ic && ic.naturalWidth) {
          ctx.imageSmoothingEnabled = false; ctx.globalAlpha = a;
          ctx.drawImage(ic, -size / 2, -size / 2, size, size);
        } else {
          // 폴백(아이콘 미로드) — 보라 다이아 점
          ctx.globalAlpha = a; ctx.fillStyle = '#b79bff';
          ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, 0); ctx.lineTo(0, 8); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
        }
        // 유지 끝 무렵 — 한 번 번쩍 (부서지기 직전 섬광)
        const pz = clamp((age - (holdEnd - 0.09)) / 0.09, 0, 1);
        if (pz > 0) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skGlow(0, 0, 10 + 9 * pz, '#e9dcff', 0.42 * pz * a);
          ctx.restore();
        }
        ctx.restore();
        if (weakenMarks.length < 30) weakenMarks.push({ x: Math.round(x), y: Math.round(y), size: size, age: +age.toFixed(2), mode: 'hold' });
      } else {
        // 깨짐 — 도트가 부서지듯 축소·페이드 + 보라 파편 7개 산개
        const kb = clamp((age - holdEnd) / breakDur, 0, 1);
        const aB = Math.pow(1 - kb, 1.25) * fade;
        if (aB <= 0.01) return;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        skGlow(x, y, 15 + 15 * kb, '#b79bff', 0.46 * (1 - kb) * (1 - kb) * fade);
        ctx.restore();
        if (ic && ic.naturalWidth) {
          ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = aB * 0.9;
          const sz = size * (1 - 0.4 * kb);
          ctx.drawImage(ic, Math.round(x - sz / 2), Math.round(y - sz / 2 - 7 * kb), sz, sz);
          ctx.restore();
        }
        ctx.save();
        for (let s = 0; s < 7; s++) {
          const ang = -Math.PI * 0.5 + (s - 3) * 0.62 + (hash(s, 2.3) - 0.5) * 0.3;
          const sp = 38 + hash(s, 4.1) * 46;
          const px = x + Math.cos(ang) * sp * kb * 1.2;
          const py = y + Math.sin(ang) * sp * kb + 46 * kb * kb;
          ctx.save();
          ctx.translate(Math.round(px), Math.round(py));
          ctx.rotate(kb * (hash(s, 6.7) - 0.5) * 7);
          ctx.globalAlpha = aB;
          ctx.fillStyle = s % 3 === 0 ? '#cdb8ff' : (s % 3 === 1 ? '#7c5cf0' : '#e9dcff');
          const r = 2.2 + hash(s, 8.1) * 1.6;
          ctx.fillRect(Math.round(-r), Math.round(-r), Math.round(r * 2), Math.round(r * 2));
          ctx.restore();
        }
        ctx.restore();
        if (weakenMarks.length < 30) weakenMarks.push({ x: Math.round(x), y: Math.round(y), size: size, age: +age.toFixed(2), mode: 'break' });
      }
    }

    // ⑮ 달의 약화 — 영웅 중심 확장 보라 파동 링 + 각 몬스터 머리 위 '깨지는 방패' (사각 박스 0)
    // ⑮ 달의 약화 — v2.4 ✨ 새 6F 스트립(moon_weaken · 어두운 초승달 → 보랏 달 소용돌이 → 다시 초승달)
    //   · 영웅 앞 큰 6F + 각 약화 몬스터 머리 위 '깨지는 방패' 도트 마크(기존 유지) + 영웅 발밑 확장 파동 링
    const MW16_T = [0.00, 0.06, 0.12, 0.20, 0.30, 0.42, 0.58];
    function drawMoonWeakenFx(sk, S, time) {
      if (!fx16('moon_weaken')) return;
      const pal = skPal(sk.id), g = sk.grade | 0;
      const t = sk.age, fade = sk.fade;
      // 대상 x — weakenCast 이벤트의 실제 약화 대상(최대 12마리), 없으면 시전 시 anchors
      let xs = (sk.wxs && sk.wxs.length) ? sk.wxs : ((sk.anchors && sk.anchors.length) ? sk.anchors : []);
      xs = xs.filter(function (x) { return x > fieldLeft - 6 && x < fieldLeft + fieldW + 14; });
      const hx = sk.castX, hy = groundY - 46;
      // ① 영웅 중심 — 큰 달의 약화 6F 스트립 (dual: 보랏 어두운 톤 보존 + 가산 빛)
      const fr = fx16FrameAt(MW16_T, t);
      if (fr >= 0) {
        const grow = easeOutCubic(clamp(t / 0.16, 0, 1));
        const size = (124 + 12 * g) * (0.66 + 0.34 * grow);
        const aOut = fr === 5 ? clamp(1 - (t - MW16_T[5]) / (MW16_T[6] - MW16_T[5]), 0, 1) : 1;
        const a = fade * clamp(t / 0.03, 0, 1) * aOut;
        const kG = clamp(t / 0.6, 0, 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        skGlow(hx + 14, hy, 32 + 34 * kG, pal.glow, 0.26 * (1 - kG) * fade);
        ctx.restore();
        const rot = -0.20 + 0.22 * easeOutCubic(clamp(t / 0.5, 0, 1));
        fx16Blit('moon_weaken', fr, hx + 26, hy, size, a, rot, 'dual');
      }
      // ② 확장 보라 파동 링 — 사각 박스 대신 둥근 파동이 화면으로 퍼진다
      if (t < 0.78) {
        const k = clamp(t / 0.72, 0, 1);
        const rr = 18 + 170 * easeOutCubic(k);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        skRing(hx + 4, groundY - 1, rr, rr * 0.30, '#a78bfa', Math.pow(1 - k, 1.25) * 0.8 * fade, 2.8);
        skRing(hx + 4, groundY - 1, rr * 0.72, rr * 0.215, '#cdb8ff', Math.pow(1 - k, 1.25) * 0.65 * fade, 2.0);
        const k2 = clamp((t - 0.10) / 0.66, 0, 1);
        if (k2 > 0) {
          const rr2 = 14 + 152 * easeOutCubic(k2);
          skRing(hx + 4, groundY - 2, rr2, rr2 * 0.28, '#7cf5ff', Math.pow(1 - k2, 1.5) * 0.42 * fade, 1.6);
        }
        ctx.restore();
      }
      // ③ 각 몬스터 머리 위 — 사용자 도트(깨진 달 방패) 미니 픽셀 마크가 톡 떠오르고 부서지며 사라진다
      weakenMarks.length = 0;
      const list = xs.slice(0, 12);
      for (let i = 0; i < list.length; i++) {
        const mx = Math.round(list[i] + (hash(i, 1.7) - 0.5) * 4);
        const tW = 0.14 + Math.min(0.24, Math.max(0, (list[i] - hx) / 680));       // 파동이 닿는 시각
        const ta = t - tW;
        if (ta < 0 || ta >= 0.64) continue;
        const my = groundY - 72 - 8 * Math.sin(i * 1.9 + 0.4);
        drawWeakenShield(mx, my, ta, g, fade, i);
      }
    }

    // ⑰ 성광 돌진 — 실제 돌진 궤적(h.dashX)을 따라가는 8F 성광 화살 → 끝선에서 '0.06초 임팩트 스탑'(묵직한 시안 플래시 + 방사 스파크) → 산개 스파크로 스르륵 소멸
    // ⑰ 성광 돌진 — v2.4 ✨ 새 6F 스트립(holy_dash · 청백 성광 화살) — 실제 돌진 궤적을 따라가고 끝선에서 '0.06초 임팩트 스탑' → 잔상 페이드
    function drawHolyDashFx(sk, S, time) {
      if (!fx16('holy_dash')) return;
      const pal = skPal(sk.id), g = sk.grade | 0;
      const cfg = sk.cfg || {};
      const dash = cfg.dash || 190, dS = cfg.dashStart || 0.06, dE = cfg.dashEnd || 0.24;
      const EN = dE + HD_STOP;                               // 임팩트 스탑 해제 시각
      const size = 146 + 12 * g;                             // g4 → 194 (내용 폭 ≈ 161px)
      const TIPF = 0.42;                                     // 화살촉 = 셀 오른쪽(+0.42·size) — 내용 bbox 오른끝 177/192
      const y = groundY - 48;
      const t = sk.age, fade = sk.fade;
      const kd = clamp((t - dS) / Math.max(0.01, dE - dS), 0, 1);
      const hx = sk.castX + dash * easeOutCubic(kd);         // combat 의 h.dashX 와 같은 곡선
      const endX = sk.castX + dash;
      const headOff = 62;                                    // 화살촉은 영웅보다 앞쪽
      const hold = t >= dE && t < EN;                        // 임팩트 스탑 창 (0.06s)
      const tR = t - EN;                                     // 해제 경과 시간
      const tf = t < dE ? t : (hold ? dE : t - HD_STOP);     // 불티·속도선 위상용 — 정지 중엔 그 위상도 멈춘다
      // ① 출발 섬광 — frame 0
      if (t < 0.17) {
        const k = clamp(t / 0.10, 0, 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        skGlow(sk.castX + 24, y, 20 + 26 * k, '#a5f3fc', 0.42 * k * fade);
        ctx.restore();
        fx16Blit('holy_dash', 0, sk.castX + 24, y, size * (0.5 + 0.34 * k), clamp(k * 1.5, 0, 1) * clamp(1 - (t - 0.08) / 0.08, 0, 1) * fade, 0, 'lighter');
      }
      // ② 돌진 궤적 — 성광 화살(1→3F)이 영웅과 함께 화면 앞쪽으로 가속 → 끝선에 박힌 채 0.06s 정지 → 4→5F 잔상 페이드
      if (t >= dS - 0.02) {
        let idx;
        if (t < dE) idx = kd < 0.30 ? 1 : (kd < 0.70 ? 2 : 3);
        else if (hold) idx = 3;                               // 끝선에 박힌 마지막 돌진 프레임
        else if (tR < 0.10) idx = 3;
        else if (tR < 0.26) idx = 4;
        else idx = 5;
        const aD = t < dE ? clamp((t - dS + 0.02) / 0.06, 0, 1) : (hold ? 1 : clamp(1 - tR / 0.42, 0, 1));
        const aOut = Math.pow(clamp(aD, 0, 1), 1.25);
        if (aOut > 0.01) {
          const anchorX = t < EN ? hx : endX;
          const headX = anchorX + headOff + 10 * kd;
          // 임팩트 스탑 순간 — 화살이 살짝 눌렸다가(가로 압축) 도로 펴지며 꽂힌다
          const squash = hold ? 1 - 0.05 * Math.sin(Math.PI * clamp((t - dE) / HD_STOP, 0, 1)) : 1;
          const sc2 = size * (t < dE ? 0.84 + 0.16 * kd : (hold ? 1.0 : 1.0 + 0.05 * clamp(tR / 0.42, 0, 1))) * squash;
          // 🛠️ v3.1 ZIP3 holy_dash — 화살 스프라이트를 비균일 스케일 sx 1.8·gs · sy .6·gs 로 (길고 납작한 성광 화살)
          const gsH = z3gs(g);
          const wD = 92 * 1.8 * gsH * (sc2 / size), hD = 92 * 0.6 * gsH * (sc2 / size);
          const cx = headX - wD * TIPF;
          // 영웅 '본체' 잔상 — ZIP3 afterimages 2+g*2 · 돌진 궤적을 따라 영웅 실루엣이 남는다 (실제 영웅 스프라이트 실루엣)
          const nGi = 2 + g * 2, hSil = silhouette(sk.gender, 'walk_1', '#8ff4ff');   // ⚡ v3.2.6 — 질주(run) 모션 제거: 돌진 잔상도 walk_1 실루엣으로 통일
          if (hSil && t < EN + 0.10) {
            const HSg = window.V2.HERO.scale, HMg = window.V2.HERO;
            const dwG = Math.round(HMg.w * HSg), dhG = Math.round(HMg.h * HSg);
            const anc = anchorFor(sk.gender, 'idle') * HSg;
            const fyG = Math.round(groundY - HMg.footY * HSg);
            for (let k = 1; k <= nGi; k++) {
              const kk = clamp(kd - k * 0.055, 0, 1);
              const gx = sk.castX + dash * easeOutCubic(kk) - anc;
              const ga = aOut * fade * (0.34 - 0.06 * (k % 2)) * (1 - k / (nGi + 2));
              if (ga <= 0.012) continue;
              ctx.save(); ctx.imageSmoothingEnabled = false;
              ctx.globalAlpha = ga * 0.8; ctx.drawImage(hSil, gx, fyG, dwG, dhG);
              ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * 0.55;
              ctx.drawImage(hSil, gx, fyG, dwG, dhG);
              ctx.restore();
            }
          }
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skGlow(cx + sc2 * 0.34, y - 2, 42 + 5 * g, '#67e8f9', 0.26 * aOut * fade);
          skGlow(cx + sc2 * 0.42, y - 2, 22, '#e0fcff', 0.30 * aOut * fade);
          // 속도선 — 화살 뒤로 늘어지는 시안 픽셀 줄기
          const tailX = Math.max(sk.castX - 8, cx - sc2 * 0.30);
          for (let k = 0; k < 6; k++) {
            const yy = y + (k - 2.5) * (7 + 1.2 * g) + (hash(k, 2.2) - 0.5) * 5;
            const len = 34 + hash(k, 4.1) * (46 + 8 * g) + 22 * kd;
            skSeg(ctx, tailX - len, yy, tailX + 10, yy, 1.5 + (k % 2) * 0.6, k % 2 ? '#a5f3fc' : '#38bdf8', 0.5 * aOut * fade);
          }
          // 잔불 스파크 — 궤적 위로 흩날리는 청백 불티
          for (let k = 0; k < 8 + g; k++) {
            const ph = (tf * (1.5 + 0.2 * (k % 3)) + k * 0.41) % 1;
            const px = cx + sc2 * (0.05 + 0.36 * ph) - (k % 3) * 8;
            const py = y + (hash(k, 6.1) - 0.5) * (34 + 5 * g) + Math.sin(ph * 5 + k) * 6;
            pstar(px, py, (2.0 + hash(k, 8.3) * 2.2) * (1 - ph * 0.6), (1 - ph) * 0.85 * aOut * fade, k % 3 === 0 ? '#ffffff' : (k % 3 === 1 ? '#a5f3fc' : '#38bdf8'));
          }
          ctx.restore();
          fx16BlitWH('holy_dash', idx, cx, y, wD, hD, aOut * fade, 0, 'lighter');
          z3Note({ skill: 'holy_dash', idx: idx, x: Math.round(cx), y: y, w: Math.round(wD), h: Math.round(hD), after: nGi, kd: +kd.toFixed(3) });
        } else if (tR >= 0 && tR < 0.42) {
          // 복귀(returning) — ZIP3: direction −1 · 화살을 좌우 반전해 뒤로 물러나며 잦아든다
          const rk = clamp(tR / 0.42, 0, 1), ra = Math.pow(1 - rk, 1.3) * fade;
          const gsH2 = z3gs(g);
          const wR = 92 * 1.8 * gsH2, hR = 92 * 0.6 * gsH2;
          const backX = endX + headOff - 120 * easeOutCubic(rk);
          fx16BlitWH('holy_dash', 4, backX, y, wR, hR, ra * 0.8, 0, 'lighter', true);
          z3Note({ skill: 'holy_dash', idx: 4, x: Math.round(backX), y: y, w: Math.round(wR), h: Math.round(hR), returning: true, flipX: true });
        }
        // ③ 임팩트 스탑 — 돌진이 끝선에 닿는 순간(0.06s): 묵직한 시안 플래시 + 사방으로 튀는 방사 스파크
        const ts = t - dE;
        if (ts >= 0 && ts < 0.50) {
          const ex = Math.min(fieldLeft + fieldW - 10, endX + headOff - 6), ey = y;
          // 플래시 — 스탑 창(0.06s)을 살짝 넘겨 사그라든다
          const fl = clamp(1 - ts / (HD_STOP * 1.45), 0, 1);
          if (fl > 0.01) {
            const fk = 1 - fl;
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            // 아주 옅은 시안 풀스크린 플래시 — 확 터지는 묵직함
            ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(165,243,252,' + (0.10 * fl * fl).toFixed(3) + ')';
            ctx.fillRect(0, 0, W, H);
            // 임팩트 코어 — 흰-시안 이중 글로우
            skGlow(ex, ey, (42 + 40 * fk) + 5 * g, '#67e8f9', 0.85 * fl * fade);
            skGlow(ex, ey, 22 + 18 * fk, '#ffffff', 0.95 * fl * fade);
            // 가로·세로 십자 플레어
            ctx.lineCap = 'round';
            skSeg(ctx, ex - 96 - 30 * fk, ey, ex + 62 + 26 * fk, ey, 5.5 * fl + 1.5, '#e0fcff', 0.85 * fl * fade);
            skSeg(ctx, ex - 46 - 16 * fk, ey - 4, ex + 30 + 14 * fk, ey - 4, 2.6 * fl + 0.8, '#ffffff', 0.75 * fl * fade);
            skSeg(ctx, ex, ey - 52 - 18 * fk, ex, ey + 34 + 14 * fk, 3.4 * fl + 1, '#bdf6ff', 0.7 * fl * fade);
            ctx.restore();
          }
          // 방사 스파크 — 끝선에서 사방으로 부챗살처럼 튀어나간다 (해시 고정 · 스탑 순간부터)
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const nR = 18 + g * 3;
          for (let k = 0; k < nR; k++) {
            const ang = (k / nR) * TAU + (hash(k, 2.9) - 0.5) * 0.35;
            const sp = 78 + hash(k, 5.1) * (96 + 16 * g);
            const life = 0.20 + hash(k, 7.3) * 0.22;
            if (ts >= life) continue;
            const kk = ts / life;
            const r0 = 12 + sp * Math.pow(kk, 0.72);
            const px = ex + Math.cos(ang) * r0, py = ey + Math.sin(ang) * r0 * 0.9 + 14 * kk * kk;
            const aS = Math.pow(1 - kk, 1.25) * fade;
            if (k % 3 === 0) {
              const rTail = Math.max(0, r0 - 22 - 16 * (1 - kk));
              skSeg(ctx, ex + Math.cos(ang) * rTail, ey + Math.sin(ang) * rTail * 0.9, px, py, 2.2, k % 2 ? '#a5f3fc' : '#67e8f9', 0.85 * aS);
            }
            pstar(px, py, (2.4 + hash(k, 9.7) * 2.4) * (1 - kk * 0.5), aS, k % 4 === 0 ? '#ffffff' : (k % 4 === 1 ? '#a5f3fc' : (k % 4 === 2 ? '#67e8f9' : '#e0fcff')));
          }
          ctx.restore();
        }
        // ④ 해제 — 스탑이 풀린 뒤 끝선에서 산개 스파크로 흩어지며 잔상 페이드
        if (tR >= 0 && tR < 0.58) {
          const te = tR;
          const ex = Math.min(fieldLeft + fieldW - 10, endX + headOff - 6), ey = y;
          const ke = clamp(te / 0.52, 0, 1);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skGlow(ex, ey, 28 + 26 * ke + 4 * g, '#67e8f9', 0.32 * (1 - ke) * (1 - ke) * fade);
          for (let k = 0; k < 16 + g * 2; k++) {
            const ang = (hash(k, 3.7) - 0.5) * Math.PI * 1.15;   // 주로 오른쪽·위아래로 산개
            const sp = 40 + hash(k, 7.1) * (70 + 14 * g);
            const kk = clamp(te / (0.26 + hash(k, 9.3) * 0.26), 0, 1);
            if (kk <= 0) continue;
            const px = ex + Math.cos(ang) * sp * kk;
            const py = ey + Math.sin(ang) * sp * kk * 0.9 + 18 * kk * kk;
            pstar(px, py, (2.2 + hash(k, 5.5) * 2.4) * (1 - kk * 0.6), Math.pow(1 - kk, 1.3) * fade, k % 3 === 0 ? '#ffffff' : (k % 3 === 1 ? '#a5f3fc' : '#38bdf8'));
          }
          const kR2 = clamp(te / 0.44, 0, 1), rr = 16 + 50 * easeOutCubic(kR2);
          skRing(Math.min(fieldLeft + fieldW - 8, endX + 16), groundY - 1, rr, rr * 0.30, '#a5f3fc', Math.pow(1 - kR2, 1.4) * 0.7 * fade, 2.4);
          ctx.restore();
        }
      }
      // ⑤ 시안 영웅 잔상 3겹 — 실제 돌진 곡선을 따라가되, 임팩트 스탑 창 동안 끝선에 멈춰 선다
      if (t > 0.05 && t < EN + 0.18) {
        const gk = sk.gender === 'female' ? 'female' : 'male';
        const HM2 = window.V2.HERO, HS2 = HM2.scale;
        const silC = silhouette(gk, 'idle', '#8ff2ff');
        if (silC) {
          const kdg = clamp((t - 0.05) / 0.21, 0, 1);
          const hxDash = sk.castX + dash * easeOutCubic(kdg);
          const gfade = clamp(1 - (t - EN) / 0.18, 0, 1) * sk.fade;
          const dwH = Math.round(HM2.w * HS2), dhH = Math.round(HM2.h * HS2);
          for (let g2 = 1; g2 <= 3; g2++) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.36 * gfade / g2;
            ctx.imageSmoothingEnabled = false;
            const gx2 = Math.round(hxDash - g2 * 26 - anchorFor(gk, 'idle') * HS2);
            const gy2 = Math.round(groundY - HM2.footY * HS2);
            ctx.drawImage(silC, gx2, gy2, dwH, dhH);
            ctx.restore();
          }
        }
      }
    }

    // ⑭ 불굴의 보호막 — 영웅 몸 주변 둥근 황금 돔(사각 경계 0) + 미세 회전 광채 + 파열 시 원형 파편 산개
    // ⑭ 불굴의 보호막 — v2.4 ✨ 새 6F 스트립(sun_shield · 해 문양 황금 돔) — 켜짐 1→3F · 유지 3↔4F 루프 · 해제(파열) 5→6F
    function drawSunShieldFx(S, time) {
      if (!fx16('sun_shield')) return;
      const h = S.hero; const cx = Math.round(h.x + (h.dashX || 0)), cy = Math.round(groundY - 46);
      const base = 124 + 8 * 3;                               // 불굴의 보호막 고정 3등급 → 148
      let idx = 3, a = 1, sc = 1;
      if (shieldFx.active) {
        const t = shieldFx.onAge;
        if (t < 0.27) { idx = Math.min(2, Math.floor(t / 0.09)); a = 0.80 + 0.20 * Math.min(1, t / 0.14); sc = 0.74 + 0.26 * easeOutCubic(clamp(t / 0.22, 0, 1)); }
        else { idx = [2, 3, 4, 3][Math.floor(time * 3.4) % 4]; a = 0.86 + 0.10 * Math.sin(time * 5.2); sc = 1 + 0.02 * Math.sin(time * 5.2); }
      } else {
        const t = shieldFx.offAge;
        if (t < 0.14) { idx = 4; a = 1; }
        else if (t < 0.46) { idx = 5; a = clamp(1 - (t - 0.14) / 0.32, 0, 1) * 0.9; sc = 1 + 0.08 * clamp((t - 0.14) / 0.32, 0, 1); }
        else idx = -1;
      }
      if (idx >= 0) {
        // ① 금색 림만 남은 6F 스트립 (중앙 비움 · 캐릭터 뒤 → 영웅 얼굴·실루엣 100% 보임) · v3.2 skills-fix2
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        skGlow(cx, cy, (40 + 14 * (shieldFx.active ? 1 : clamp(1 - shieldFx.offAge / 0.4, 0, 1))) * sc, shieldFx.active ? '#ffd35c' : '#ff9ac7', 0.10 * a);
        ctx.restore();
        fx16Blit('sun_shield', idx, cx, cy, base * sc, a, 0, 'lighter');
      }
      // ② 유지 중 — 돔 표면 반짝이는 십자 별 + 발밑 황금 고리 (가산)
      if (shieldFx.active && shieldFx.onAge >= 0.20) {
        const kIn = clamp((shieldFx.onAge - 0.20) / 0.20, 0, 1);
        const rx = 44 * sc, ry = 42 * sc, dcy = cy - 2;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 4; k++) {
          const ang = -Math.PI * (0.14 + 0.72 * k / 3) + Math.sin(time * 1.3 + k) * 0.08;
          const tw = 0.5 + 0.5 * Math.sin(time * 4.2 + k * 1.9);
          if (tw < 0.25) continue;
          pstar(cx + Math.cos(ang) * rx * 0.90, dcy + Math.sin(ang) * ry * 0.90, (3.0 + 2.2 * tw) * sc, (tw - 0.25) * 0.9 * kIn, k % 2 ? '#ffffff' : '#ffe27a');
        }
        ctx.globalAlpha = 0.5 * kIn; ctx.strokeStyle = '#ffd35c'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx, groundY - 1, rx * 0.98, rx * 0.28, 0, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      // ③ 켜짐 순간 — 둥근 충격파 링이 돔 둘레로 퍼진다
      if (shieldFx.active && shieldFx.onAge < 0.36) {
        const k = clamp(shieldFx.onAge / 0.36, 0, 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const rr = 30 + 44 * easeOutCubic(k);
        ctx.globalAlpha = Math.pow(1 - k, 1.4) * 0.8; ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(cx, cy + 2, rr, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      // ④ 파열 — 원형 파편이 돔 둘레에서 사방으로 산개 (사각 경계 0)
      if (!shieldFx.active && shieldFx.offAge < 0.5) {
        const tb = shieldFx.offAge;
        const kb = clamp(tb / 0.46, 0, 1);
        const broken = shieldFx.broken;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        if (broken) skGlow(cx, cy + 2, 40 + 26 * kb, '#ff9ac7', 0.34 * (1 - kb) * (1 - kb));
        const rr = 34 + 36 * easeOutCubic(kb);
        ctx.globalAlpha = Math.pow(1 - kb, 1.4) * (broken ? 0.85 : 0.55); ctx.strokeStyle = broken ? '#ffb7d5' : '#ffe9a8'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(cx, cy + 2, rr, 0, TAU); ctx.stroke();
        ctx.globalAlpha *= 0.6; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy + 2, rr * 0.7, 0, TAU); ctx.stroke();
        ctx.restore();
        if (broken) {
          ctx.save();
          const nS2 = 14;
          for (let s = 0; s < nS2; s++) {
            const ang = (s / nS2) * TAU + (hash(s, 2.7) - 0.5) * 0.25;
            const sp = 46 + hash(s, 5.1) * 52;
            const kk = clamp(tb / (0.30 + hash(s, 9.4) * 0.16), 0, 1);
            const aS = Math.pow(1 - kk, 1.2) * clamp(kb * 6, 0, 1);
            if (aS <= 0.01) continue;
            const px = cx + Math.cos(ang) * (46 + sp * kb * 1.1);
            const py = cy + 2 + Math.sin(ang) * (52 + sp * kb * 0.95) + 62 * kb * kb;
            ctx.save(); ctx.translate(Math.round(px), Math.round(py)); ctx.rotate(kb * (hash(s, 7.3) - 0.5) * 8 + ang);
            ctx.globalAlpha = aS; ctx.fillStyle = s % 3 === 0 ? '#ffffff' : (s % 3 === 1 ? '#ffd35c' : '#ff9ac7');
            const r = 2.4 + hash(s, 8.6) * 2.2;
            ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(0, -r * 0.8); ctx.lineTo(r, 0); ctx.lineTo(0, r * 0.8); ctx.closePath(); ctx.fill();
            ctx.restore();
          }
          ctx.restore();
        }
      }
    }

    // ⑯ 별빛 흡혈 — 맞은 적 → 영웅으로 날아오는 청록~핑크 별빛 오브(회복 궤적) + 영웅 머리 위 부드러운 하트 발광
    // ⑯ 별빛 흡혈 — v2.4 ✨ 새 6F 스트립(star_lifesteal · 하트 별가루가 터지며 회복) + 맞은 적 → 영웅으로 날아오는 별빛 오브(회복 궤적)
    const LS16_T = [0.00, 0.08, 0.16, 0.26, 0.38, 0.52, 0.72];
    function drawLeechFx(S, time) {
      if (!fx16('star_lifesteal')) return;
      const t = leechFx.age; if (t < 0 || t >= 0.80) return;
      const hr = S.hero; const hx = hr.x + (hr.dashX || 0), hy = groundY - 50;
      const srcX = leechFx.srcX != null ? leechFx.srcX : hx + 70;
      const srcY = leechFx.srcY != null ? leechFx.srcY : groundY - 46;
      // ① 별빛 오브 — 맞은 적에서 영웅 가슴으로 곡선 궤적을 그리며 빨려 들어온다 (청록 → 핑크)
      const N = 7;
      for (let i = 0; i < N; i++) {
        const tI = i * 0.032, dur = 0.24 + 0.05 * (i % 3);
        const p = clamp((t - tI) / dur, 0, 1);
        if (t < tI || p >= 1) continue;
        const q = p * p * (3 - 2 * p);
        const cx0 = (srcX + hx) / 2 + (i - 3) * 7;
        const cy0 = Math.min(srcY, hy) - 44 - 12 * (i % 3);
        const x = (1 - q) * (1 - q) * srcX + 2 * (1 - q) * q * cx0 + q * q * hx;
        const y = (1 - q) * (1 - q) * srcY + 2 * (1 - q) * q * cy0 + q * q * hy;
        const p2 = Math.max(0, p - 0.18), q2 = p2 * p2 * (3 - 2 * p2);
        const x2 = (1 - q2) * (1 - q2) * srcX + 2 * (1 - q2) * q2 * cx0 + q2 * q2 * hx;
        const y2 = (1 - q2) * (1 - q2) * srcY + 2 * (1 - q2) * q2 * cy0 + q2 * q2 * hy;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        skSeg(ctx, x2, y2, x, y, 2.6, p < 0.6 ? '#67e8f9' : '#ff8fb8', 0.62 * Math.sin(Math.PI * Math.min(1, p * 1.05)));
        skGlow(x, y, 13 + 3 * (i % 2), p < 0.55 ? '#67e8f9' : '#ff9ac7', 0.55);
        pstar(x, y, 3.6 + 1.8 * (i % 3), 0.98, i % 2 ? '#ffffff' : (p < 0.55 ? '#bdf6ff' : '#ffc2da'));
        ctx.restore();
      }
      // ② 영웅 머리 위 — 새 6F 하트 별가루 스트립 (별빛 흡혈 고정 3등급 · 100px) · 머리 위로 떠오르며 퍼진다 (lighter 가산)
      const tk = clamp(t / 0.05, 0, 1);
      if (tk > 0) {
        const fr = fx16FrameAt(LS16_T, t);
        const beat = 0.5 + 0.5 * Math.sin((t - 0.16) * 13);
        const aOut = fr === 5 ? clamp(1 - (t - LS16_T[5]) / (LS16_T[6] - LS16_T[5]), 0, 1) : 1;
        const aH = tk * aOut;
        if (fr >= 0 && aH > 0.01) {
          const sz = 98 + 4 * beat;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skGlow(hx, groundY - 78, 26 + 6 * beat, '#ff8fb8', 0.30 * aH);
          ctx.restore();
          fx16Blit('star_lifesteal', fr, hx, groundY - 78 - 4 * tk, sz, aH, 0, 'lighter');
        }
        // 도착 링 (영웅 몸 둘레 핑크-청록)
        const kR = clamp((t - 0.18) / 0.34, 0, 1);
        if (kR > 0 && kR < 1) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skRing(hx, hy, 10 + 26 * easeOutCubic(kR), 8 + 20 * easeOutCubic(kR), '#ff9ac7', Math.pow(1 - kR, 1.3) * 0.7, 2.2);
          skRing(hx, hy, 6 + 16 * easeOutCubic(kR), 5 + 12 * easeOutCubic(kR), '#67e8f9', Math.pow(1 - kR, 1.3) * 0.6, 1.8);
          ctx.restore();
        }
        // 머리 위로 떠오르는 작은 별가루
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 8; k++) {
          const ph = ((t * 1.4 + k * 0.29) % 1);
          const px = hx + (hash(k, 2.4) - 0.5) * 30;
          const py = groundY - 92 - ph * 34;
          pstar(px, py, 1.8 + hash(k, 4.2) * 1.8, (1 - ph) * 0.8 * clamp(1 - (t - 0.52) / 0.28, 0, 1), k % 2 ? '#ff9ac7' : '#9ff5ff');
        }
        ctx.restore();
      }
    }

    // 몬스터 상태 표식 — 화상(주황 불티) · 받는 피해 증가(보랏 별) · 약화(보랏 초승달 점)
    function drawStatusMarks(S, time) {
      const ms = (S && S.monsters) || [];
      for (let i = 0; i < ms.length; i++) {
        const m = ms[i]; if (!m || !(m.hp > 0) || !m.def) continue;
        const burn = !!(m.burn && m.burn.left > 0), vuln = !!(m.vuln && m.vuln.left > 0), weak = !!(m.weaken && m.weaken.left > 0);
        if (!burn && !vuln && !weak) continue;
        const mt = monMetrics(m);
        const mx = mt.cx;
        const baseY = mt.top - 30 - (m.ky || 0);
        let slot = 0;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        if (burn) {
          const fl = 0.7 + 0.3 * Math.sin(time * 9 + i);
          pstar(mx - 12 + slot * 9, baseY - 2 * fl, 3.6 + fl, 0.9, '#ff8a3c');
          pstar(mx - 12 + slot * 9, baseY, 2.0, 0.95, '#ffe9a8');
          slot++;
        }
        if (vuln) { pstar(mx - 12 + slot * 10, baseY, 3.6 + 0.5 * Math.sin(time * 6), 0.9, '#b79bff'); slot++; }
        if (weak) { pstar(mx - 12 + slot * 10, baseY, 3.2 + 0.5 * Math.sin(time * 5 + 1), 0.9, '#a78bfa'); pstar(mx - 12 + slot * 10, baseY, 1.6, 0.95, '#ffffff'); }
        ctx.restore();
      }
    }

    // ══════════════════ 🎞️ v3.2 ZIP(8) 등급별 마스터 스프라이트 5종 (skills-dynamic) ══════════════════
    const FXM_SIZE = [0.72, 0.85, 1.00, 1.18, 1.36, 1.55];   // 등급별 크기 (일반 → 성좌) — 태양의 창 등 점진 성장
    function fxMaster(id, gIdx) { const a = img.fxMaster && img.fxMaster[id]; const im = a && a[Math.max(0, Math.min(5, gIdx | 0))]; return (im && im.naturalWidth) ? im : null; }
    function masterBlit(im, cx, cy, w, alpha, rotDeg, mode, flipX) {
      if (!im || !(alpha > 0.004) || !(w > 0.5)) return false;
      const h = w * (im.naturalHeight / im.naturalWidth);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      if (mode) ctx.globalCompositeOperation = mode;
      ctx.translate(Math.round(cx), Math.round(cy));
      if (rotDeg) ctx.rotate(rotDeg * RAD);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      ctx.restore();
      return true;
    }

    // ③ 별빛 심판 — 등급별 룬 대검 마스터 스프라이트(205→340px) ↘ 직격 (소환 예고 → 가속 잔상 낙하 → 착탄 섬광·빛기둥·균열·충격 링·파편)
    function drawMasterJudgement(sk, S, time) {
      const cfg = sk.cfg, g = sk.grade | 0, gI = Math.max(0, Math.min(5, g - 1)), sword = fxMaster('judgement_sword', gI);
      const A = (sk.anchors && sk.anchors.length) ? sk.anchors : [sk.castX + 110];
      const wt = waveTimes(cfg); const F = cfg.swordFall || 0.16;
      const col = gI >= 5 ? '#bfe9ff' : (gI >= 4 ? '#e2d0ff' : '#ffe9a8');
      const L = 205 + gI * 27;                  // 검 길이 (CSS px) — 일반 205 → 성좌 340
      const B = JDIR;                           // { bx:-0.50, by:-0.866 } 왼쪽 위 → 오른쪽 아래 ↘
      const sw = sword.naturalWidth / sword.naturalHeight;
      let latest = -1;
      for (let i = 0; i < wt.length; i++) { const t0 = sk.age - wt[i]; if (t0 >= 0 && t0 < F + 0.68) latest = i; }
      for (let i = 0; i < wt.length; i++) {
        const tf = sk.age - wt[i];
        if (tf < 0 || tf > F + 0.68) continue;
        const ax = A[Math.min(A.length - 1, Math.floor(i * A.length / cfg.hits))];
        const tx = ax, ty = Math.round(groundY - 12);
        const isOld = i < latest;
        const base = sk.fade * (isOld ? 0.38 : 1);
        // ① 소환 예고 — 착탄 지점 범위원·룬 링 수축 (낙하 전 0.16s)
        if (tf < F) {
          const p = clamp(tf / F, 0, 1);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skRing(tx, groundY - 1, 58 - 34 * p, (58 - 34 * p) * 0.34, col, 0.75 * base, 2.0 + 0.25 * g);
          skRing(tx, groundY - 1, 26 - 12 * p, (26 - 12 * p) * 0.34, '#bfe9ff', 0.7 * base, 1.6);
          for (let r = 0; r < 6; r++) {
            const a0 = r * Math.PI / 3 + p * 1.2, rr = 38 - 16 * p;
            pstar(tx + Math.cos(a0) * rr, groundY - 4 + Math.sin(a0) * rr * 0.32, 2.6, 0.85 * base, '#ffe9a8');
          }
          ctx.restore();
        }
        // ② 가속 직격 (0..F) → ③ 착탄 유지
        const p = clamp(tf / F, 0, 1);
        const pe = p * p * (0.35 + 0.65 * p);
        const off = (1 - pe) * 330;
        const cx = tx + B.bx * (L / 2 + off), cy = ty + B.by * (L / 2 + off);
        const aIn = clamp(tf / 0.04, 0, 1);
        const q = tf > F ? clamp((tf - F) / 0.44, 0, 1) : 0;
        const aS = tf <= F ? base * aIn : base * (q < 0.55 ? 1 : Math.max(0, 1 - (q - 0.55) / 0.45));
        if (aS > 0.01) {
          if (tf < F) {
            const nGh = 2 + gI;
            for (let k = nGh; k >= 1; k--) masterBlit(sword, cx + B.bx * k * 26, cy + B.by * k * 26, L * sw, 0.30 * aS / k, -30, 'lighter');
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            for (let k = 0; k < 6 + gI * 3; k++) {
              const back = 26 + k * 14, px = cx + B.bx * back + (hash(k, 1.3) - 0.5) * 20, py = cy + B.by * back + (hash(k, 2.7) - 0.5) * 16;
              skSeg(ctx, px, py, px - B.bx * 26, py - B.by * 26, 2.2, k % 2 ? '#ffe1a0' : col, 0.55 * aS);
            }
            ctx.restore();
          }
          masterBlit(sword, cx, cy, L * sw, aS, -30, 'lighter');
          z3Note({ skill: 'judgement', master: true, i: i, tf: +tf.toFixed(3), bx: B.bx, by: B.by, tipX: Math.round(cx - B.bx * L / 2), tipY: Math.round(cy - B.by * L / 2), tx: Math.round(tx), ty: Math.round(ty), dir: 'se' });
        }
        // ④ 착탄 — 섬광 + ✨ v3.7.3 묵직한 pixel-crisp 충격파 링 2겹 + 지면 균열(어둠/황금) + 사각 도트 파편 + 별 스파크
        //   · shadowBlur 없이 fillRect 스캔라인 타원 링 · 정수 픽셀 사각 파편만 사용 (v3.2.6 발열 다이어트 안전)
        if (tf >= F) {
          const dtI = tf - F;
          const qq = clamp(dtI / 0.56, 0, 1), fa = Math.pow(1 - qq, 1.5) * base;
          // pixel-crisp 얇은 타원 링 — 스캔라인마다 바깥 타원 − 안쪽 타원 밴드를 fillRect (안티에일리어싱 없는 스텝 링)
          const pixRing = function (rx, ry0, rr, flat, lw, colr, al) {
            if (al <= 0.01 || rr < 2) return;
            const ry = rr * flat, lwR = Math.max(1.2, lw);
            const ri = Math.max(0, rr - lwR), ryi = ri * flat;
            ctx.globalAlpha = Math.max(0, Math.min(1, al)); ctx.fillStyle = colr;
            const ya = Math.round(ry0 - ry), yb = Math.round(ry0 + ry);
            for (let py = ya; py <= yb; py++) {
              const dy = (py - ry0 + 0.5) / ry;
              const ko = 1 - dy * dy;
              if (ko <= 0) continue;
              const xo = rr * Math.sqrt(ko);
              let xi = 0;
              if (ri > 0.5) { const dyi = (py - ry0 + 0.5) / ryi; const ki = 1 - dyi * dyi; if (ki > 0) xi = ri * Math.sqrt(ki); }
              const wpx = Math.round(xo - xi);
              if (wpx <= 0) continue;
              ctx.fillRect(Math.round(rx - xo), py, wpx, 1);
              ctx.fillRect(Math.round(rx + xi), py, wpx, 1);
            }
          };
          // ④-a 착탄 섬광 — 기존 백금 글로우
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          if (qq < 0.30) { const kf = qq / 0.30; skGlow(tx, ty, (40 + 14 * gI) * (0.6 + 0.8 * kf), 'rgba(255,225,150,0.9)', 0.66 * (1 - kf) * base); skGlow(tx, ty, 16 + 6 * gI, '#ffffff', 0.7 * (1 - kf) * base); }
          // ④-b 묵직한 충격파 — pixel-crisp 원근 타원 링 2겹 (바깥 굵은 등급색 + 안쪽 밝은 흰 링), 0.30s 확산
          {
            const kr = clamp(dtI / 0.30, 0, 1), ke = easeOutCubic(kr), ra = Math.pow(1 - kr, 1.35) * base;
            if (ra > 0.01) {
              const rOut = 24 + ke * (66 + gI * 9);
              pixRing(tx, groundY - 1, rOut, 0.34, 3.2 + gI * 0.35, col, 0.95 * ra);
              pixRing(tx, groundY - 1, rOut - 4 - gI * 0.4, 0.34, 1.4, '#ffffff', 0.85 * ra);
            }
          }
          ctx.restore();
          // ④-c 지면 균열 — 어두운 크랙(source-over) + 황금빛 코어(lighter), 등급 비례 길이 · 0.64s 페이드아웃
          {
            const kc = clamp(dtI / 0.13, 0, 1);
            const cFade = clamp(1 - (dtI - 0.32) / 0.34, 0, 1) * base;
            if (cFade > 0.01) {
              const nC = 4 + (gI >= 3 ? 1 : 0) + (gI >= 5 ? 1 : 0);      // 몇 줄 — 4~6줄
              ctx.save();
              ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
              for (let c = 0; c < nC; c++) {
                const dir = c % 2 ? 1 : -1;
                let ang = (0.16 + 0.62 * hash(c, 1.9 + gI)) * dir;        // 지면 위로 좌우 부챗살 각도
                const baseLen = (64 + 42 * hash(c, 3.3) + gI * 12) * kc;
                let px = tx + (hash(c, 0.7) - 0.5) * 6, py = groundY + (hash(c, 0.9) - 0.5) * 2;
                const pts = [[px, py]];
                for (let s = 0; s < 5; s++) {
                  const seg = (baseLen / 5) * (0.72 + 0.5 * hash(c * 9 + s, 5.1));
                  ang += (hash(c * 11 + s, 6.3) - 0.5) * 0.30;            // 꺾임
                  px += Math.cos(ang) * seg;
                  py += Math.sin(ang) * seg * 0.34;                       // 원근 지면 납작하게
                  py = Math.min(groundY + 9, Math.max(groundY - 6, py));
                  pts.push([px, py]);
                }
                // ㉠ 어두운 균열 — 지면을 갈라 놓는다
                ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.95 * cFade; ctx.strokeStyle = '#050201';
                ctx.lineWidth = 4.6 - (c % 2) * 1.0; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
                for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]); ctx.stroke();
                // ㉡ 황금빛 코어 — 균열 안쪽이 빛난다
                ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.95 * cFade; ctx.strokeStyle = c % 3 === 0 ? '#fff3c8' : '#ffdf8f';
                ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
                for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]); ctx.stroke();
              }
              ctx.restore();
            }
          }

          // ④-d 빛 파편·스파크 — 사방으로 튀는 사각 도트 파편(등급 비례 개수 8→28·크기) + 기존 4각 별 스파크
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          {
            const nS = 8 + gI * 4;
            for (let s2 = 0; s2 < nS; s2++) {
              const ang = TAU * hash(s2, 3.1 + gI) + (s2 % 2 ? 0 : 0.12);
              const sp = (72 + 28 * gI) * (0.45 + 0.75 * hash(s2, 4.9));
              const life = 0.30 + 0.26 * hash(s2, 9.1);
              if (dtI >= life) continue;
              const lf = 1 - dtI / life;
              const dx = Math.cos(ang) * sp * dtI, dy = Math.sin(ang) * sp * dtI * 0.78 - 42 * dtI + 190 * dtI * dtI;
              const sz = Math.round((1.2 + 0.32 * gI + 1.9 * hash(s2, 6.6)) * (0.55 + 0.45 * lf));
              if (sz < 1) continue;
              ctx.globalAlpha = Math.max(0, Math.min(1, 0.95 * lf * base));
              ctx.fillStyle = s2 % 3 === 0 ? '#ffffff' : (s2 % 3 === 1 ? '#ffe9a8' : col);
              ctx.fillRect(Math.round(tx + dx - sz / 2), Math.round(ty - 6 + dy - sz / 2), sz, sz);
            }
          }
          if (dtI < 0.6) {
            const nP = 10 + 4 * gI;
            for (let s2 = 0; s2 < nP; s2++) {
              const ang = -Math.PI * (0.08 + 0.84 * hash(s2, 2.7 + gI)), sp = (62 + 24 * gI) * (0.42 + 0.7 * hash(s2, 4.1));
              const dx = Math.cos(ang) * sp * dtI, dy = Math.sin(ang) * sp * dtI + 170 * dtI * dtI;
              const lf = clamp(1 - dtI / (0.34 + 0.22 * hash(s2, 9.1)), 0, 1);
              if (lf <= 0.01) continue;
              pstar(tx + dx, ty - 12 + dy, 2.0 + 2.6 * hash(s2, 6.6) * lf + gI * 0.25, 0.9 * lf * base, s2 % 3 === 0 ? '#ffffff' : (s2 % 3 === 1 ? '#ffe9a8' : col));
            }
          }
          ctx.restore();
        }
      }
    }

    // ⑪ 태양의 창 — 등급별 마스터 스프라이트(점진 성장 0.72→1.55×) 고속 관통 1발 + 직선 화염 궤적
    function drawMasterSunSpear(sk, S, time) {
      const cfg = sk.cfg, g = sk.grade | 0, gI = Math.max(0, Math.min(5, g - 1)), spear = fxMaster('sun_spear', gI);
      if (!spear) return;
      const wt = waveTimes(cfg);
      const gs = FXM_SIZE[gI] || 1;
      const xs = (sk.xs && sk.xs.length) ? sk.xs : null;
      let endX = sk.castX + 210 + gI * 22;
      if (xs) endX = Math.max(endX, xs[xs.length - 1] + 42);
      endX = Math.min(fieldLeft + fieldW + 30, Math.max(endX, sk.castX + 150));
      const y0 = groundY - 46;
      const x0 = sk.castX + 8;
      const W0 = (186 + gI * 14) * gs;           // 화면 폭 — 일반 0.72× ≈ 134px → 성좌 1.55× ≈ 430px
      const DUR = 0.30;
      for (let i = 0; i < wt.length; i++) {
        const tf = sk.age - wt[i];
        if (tf < 0 || tf > DUR + 0.26) continue;
        const p = clamp(tf / DUR, 0, 1);
        const pe = p * p * (0.5 + 0.5 * p);
        const hx = x0 + (endX - x0) * pe;
        const aIn = clamp(tf / 0.04, 0, 1);
        const aOut = tf > DUR ? clamp(1 - (tf - DUR) / 0.26, 0, 1) : 1;
        const a = sk.fade * aIn * aOut;
        if (a <= 0.012) continue;
        // 잔상 꼬리 — 등급 ↑ 개수·농도 ↑
        const nGh = 1 + gI;
        for (let k = nGh; k >= 1; k--) {
          const aa = 0.26 * a / k * (0.45 + 0.1 * gI);
          if (aa < 0.015) continue;
          masterBlit(spear, hx - k * W0 * 0.20, y0, W0, Math.min(1, aa), 0, 'lighter');
        }
        // 직선 화염 궤적 불티 — 희귀(1) 이상, 등급 ↑ 길이·개수 ↑
        if (gI >= 1) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const nS = 5 + gI * 4;
          const tl = (0.40 + 0.12 * gI) * W0;
          for (let k = 0; k < nS; k++) {
            const bp = hx - W0 * 0.30 - k * (tl / nS);
            if (bp < x0 - 20) continue;
            const yy = y0 + (hash(k, 1.9 + i) - 0.5) * (W0 * 0.16);
            skSeg(ctx, bp, yy, bp - (14 + gI * 5), yy, 1.4 + gI * 0.25, k % 2 ? '#ffb347' : '#ffe9a8', Math.min(0.85, 0.26 + 0.08 * gI) * a);
          }
          ctx.restore();
        }
        // 황금빛 글로우 — 전설(3) 이상 강하게
        if (gI >= 3) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; skGlow(hx + W0 * 0.10, y0, W0 * (0.16 + 0.03 * gI), 'rgba(255,190,70,0.9)', (0.14 + 0.06 * (gI - 3)) * a); ctx.restore(); }
        masterBlit(spear, hx, y0, W0, a * (gI === 0 ? 0.88 : 1), 0, gI === 0 ? 'source-over' : 'lighter');
        // 신화(4)+ 착탄 충격파 링 · 성좌(5) 화면 가로 황금 섬광
        if (gI >= 4 && tf >= DUR * 0.55 && tf <= DUR + 0.2) {
          const kq = clamp((tf - DUR * 0.55) / 0.3, 0, 1), qa = Math.pow(1 - kq, 1.5) * a;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const nx = xs ? xs.length : 1;
          for (let k = 0; k < nx; k++) {
            const tx = xs ? xs[k] : hx;
            if (tx > hx + 12) continue;
            const rr = 14 + easeOutCubic(kq) * (44 + gI * 6);
            skRing(tx, groundY - 1, rr, rr * 0.32, gI >= 5 ? '#fff3c8' : '#ffcf6a', 0.8 * qa, 2.6);
          }
          if (gI >= 5 && tf <= DUR + 0.10) skGlow((x0 + hx) / 2, y0, (hx - x0) * 0.5 + 30, 'rgba(255,220,120,0.55)', 0.22 * a);
          ctx.restore();
        }
        z3Note({ skill: 'sun_spear', master: true, i: i, g: gI, x: Math.round(hx), w: Math.round(W0) });
      }
    }

    // ⑬ 유성우 — ZIP(8) 분홍·청록 크리스탈 유성 마스터(↘ 대각 낙하 다발) · 등급↑ 개수·크기↑
    //   🌠 v3.2.1 — 그림(크리스탈 마스터 6장)은 v3.2 그대로 두고, '낙하 패턴'만 v2.1 불규칙 폭격으로 되돌린다.
    //   · 착탄 시각 = v2.1 해시 클러스터 계획 mshPlan(cfg) (2~3발 우르르 → 텀 → 1발 → 연타 · 전투 판정 T 는 combat.js 그대로 · |V−T| ≤ 0.088s)
    //   · 발마다 각도 38~52°(전체 ↘ 대각선 유지 · 스프라이트 원래 45° 기준 ±7°) · 크기 0.78~1.32× · 낙하 0.20~0.41s(소형 빠름 ↔ 대장 느림) · 착탄 x ±16px
    //   · 앞·뒤 시간차를 두고 착탄 섬광 → 별 폭발 → 크리스탈 파편 → 지면 충격 링이 연쇄로 팡팡
    //   · 전부 hash(seed) 순수 함수 (Math.random 없음 · 1×/2× 동일 · 전투 판정 무관)
    function mshMasterGeo(seed, xj, V) {
      const thDeg = 38 + 14 * hash(seed, 2.1), th = thDeg * Math.PI / 180;
      const u = hash(seed, 4.3), h2 = hash(seed, 4.7), h3 = hash(seed, 1.3);
      let sz, D;
      if (u < 0.30) { sz = 0.78 + 0.16 * h2; D = 0.21 + 0.05 * h3; }            // 날렵한 소형 · 빠릿빠릿
      else if (u > 0.66) { sz = 1.10 + 0.22 * h2; D = 0.32 + 0.08 * h3; }     // 묵직한 대장 · 천천히
      else { sz = 0.92 + 0.18 * h2; D = 0.26 + 0.06 * h3; }                    // 중형
      D = Math.max(0.16, Math.min(D, V - 0.02));
      const ix = clamp(xj + (hash(seed, 3.7) - 0.5) * 32, fieldLeft + 22, fieldLeft + fieldW - 14);
      return { thDeg: thDeg, th: th, cs: Math.cos(th), sn: Math.sin(th), ix: ix, D: D, sz: sz, cls: u < 0.30 ? 0 : (u > 0.66 ? 2 : 1), rot: thDeg - 45.0 };
    }
    // ⑬ 유성우 — ✨ v3.7.3 pixelfx `arcane/star-fall` 15fps WebP 시트(원본 232×172 · 2줄 그리드 · 성좌 시안)로 교체
    //   · v2.1 "4파동 비처럼 쏟아지는 하늘 폭격" 느낌 유지 — 같은 시트를 전장 좌·중·우 3구역 × 4파동에 시간차로 겹쳐 재생
    //   · 구역별 배율 0.78× / 0.92× / 1.05× · 시작 시각은 파동 시각(wt[i]) 기준으로 0.075s 씩 엇갈려 비가 쉬지 않고 촤르르
    //   · 시트 2.2s 중 착탄·고리는 약 0.58s 부터 → t0 = wt[i] − 0.58 로 놓아 착탄 고리가 전투 판정 시각에 맞는다
    //   · 색 시트(source-over) + 빛 시트(lighter) 2장 · DrawImage 몇 장뿐이라 발열 부담 없음
    // ⑬ 유성우 — ✨ v3.7.3 v2: pixelfx `arcane/star-fall`(성좌 시안) + 대각선 장궤적 픽셀 유성 다발
    //   · 사용자 스케치(7779): 왼쪽 위 높은 하늘(캔버스 상단 15~25%) → 오른쪽 아래(↘)로 길고 시원한 대각선 궤적
    //   · 착탄 시트(star-fall)는 발동마다 다른 시드로 2~4개 구역 · 크기 · 시각을 불규칙하게 흩뿌리고,
    //     하늘 → 착탄점까지 뻗는 대각선 유성 궤적을 픽셀 직선 다발(fillRect)로 얹는다 (새 이미지 · shadowBlur 0)
    //   · 유성마다 시작 높이 · 길이 · 굵기 · 낙하 속도 · 각도(수직 기준 28~40°) · 착탄 시각이 제각각
    //     → 어떤 순간은 2~3발이 몰리고 어떤 순간은 1발만 (진짜 밤하늘 유성우처럼 불규칙)
    const MSR_HIT = 0.58;                        // 시트 시작 → 첫 착탄 고리까지 (15fps 33F 중 9F ≈ 0.58s)
    const MSR_TILT = 15;                         // 시트를 ↘ 방향으로 살짝 기울이는 각(도) — 궤적과 결을 맞춘다
    const MSR_LIGHT = 0.70;                      // 바닥 빛 시트 계수 (v1 0.85 → 과밝기 완화)
    const MSR_COL = { core: '#ffffff', hot: '#e8fbff', main: '#9fe8ff', edge: '#58c4ef', deep: '#2b7fc4' };
    let msrCastSeq = 0;
    function msrRng(seed) {                      // 시드 고정 PRNG (매 발동마다 다른 배치 · 같은 발동 안에서는 프레임 불변)
      let s = (seed >>> 0) || 0x9e3779b9;
      return function () {
        s = (s + 0x6D2B79F5) >>> 0; let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    // 유성우 v2 배치 계획 — 발동 1회당 1번만 계산해 sk._msr 에 캐시 (프레임마다 같은 값)
    function msrBuildPlan(cfg, wt, xsFor, gs) {
      const rng = msrRng((msrCastSeq++ * 2654435761 + 0x51ed27) >>> 0);
      const fR = fieldLeft + fieldW;
      const plan = { clusters: [], streaks: [], seed: msrCastSeq };
      for (let i = 0; i < wt.length; i++) {
        const xs = xsFor(i);
        // ── 착탄 클러스터(star-fall 시트) 2~4개 — 구역 · 크기 · 시각 모두 불규칙 ──
        const anchors = [];
        const nCl = 2 + (rng() < 0.50 ? 1 : 0) + (rng() < 0.22 ? 1 : 0);
        for (let k = 0; k < nCl; k++) {
          const xf = (k + 0.5 + (rng() - 0.5) * 0.9) / nCl;
          let ax = fieldLeft + fieldW * clamp(xf, 0.05, 0.95);
          let near = null, nd = 20 + rng() * 22;
          for (let m = 0; m < xs.length; m++) { const d = Math.abs(xs[m] - ax); if (d < nd) { nd = d; near = xs[m]; } }
          if (near != null && rng() < 0.62) ax = near + (rng() - 0.5) * 26;
          ax = clamp(ax, fieldLeft + 27, fR - 21);
          // 같은 파동 클러스터끼리 너무 붙어 하얗게 날아가지 않도록 최소 간격(≈44px) 확보
          for (let q = 0; q < anchors.length; q++) {
            const dd = ax - anchors[q];
            if (Math.abs(dd) < 44) ax = clamp(anchors[q] + (dd >= 0 ? 1 : -1) * (44 + rng() * 14), fieldLeft + 27, fR - 21);
          }
          const sc = (0.78 + 0.42 * Math.pow(rng(), 1.2)) * gs;         // 0.78~1.20 × 등급 배율 — 큰 것 · 작은 것 섞임
          const lead = rng() * rng() * 0.18 - 0.025;                    // 0 근처에 몰리고 가끔 늦게 → 2~3개 동시 / 1개만
          const tilt = -(MSR_TILT + (rng() - 0.5) * 5) * Math.PI / 180; // -12.5° ~ -17.5°
          plan.clusters.push({ w: i, ax: +ax.toFixed(1), sc: +sc.toFixed(3), lead: +lead.toFixed(3), tilt: tilt, a: +(0.90 + rng() * 0.10).toFixed(2) });
          anchors.push(ax);
        }
        // ── 대각선 장궤적 유성 2~5발 — 시작 높이 · 길이 · 굵기 · 속도 · 각도 · 시각 제각각 ──
        const nM = 2 + Math.floor(rng() * 3.6);
        for (let k = 0; k < nM; k++) {
          const cu = rng();
          const cls = cu < 0.37 ? 0 : (cu < 0.72 ? 1 : 2);              // 0 장궤적(높은 하늘 출발) · 1 중간 · 2 짧고 빠름
          const thDeg = cls === 0 ? 33.0 + rng() * 7.5 : (cls === 1 ? 26.0 + rng() * 14.0 : 24.0 + rng() * 17.0);
          const tn = Math.tan(thDeg * Math.PI / 180);
          let sy = cls === 0 ? H * (0.135 + rng() * 0.105) : (cls === 1 ? H * (0.25 + rng() * 0.14) : H * (0.40 + rng() * 0.155));
          sy = Math.min(sy, groundY - 130);
          const ey = groundY - 3 - rng() * 10;
          // 착탄 x — 같은 파동 착탄 클러스터 근처(65%) 또는 필드 아무 곳(35%), 장궤적은 화면 안에 길게 보이도록 오른쪽 위주
          let ex;
          if (cls === 0) ex = fieldLeft + fieldW * (0.46 + 0.52 * rng());
          else if (rng() < 0.65) ex = anchors[(rng() * anchors.length) | 0] + (rng() - 0.5) * 78;
          else ex = fieldLeft + fieldW * (0.04 + 0.92 * rng());
          ex = clamp(ex, fieldLeft + 12, fR - 10);
          let sx = ex - (ey - sy) * tn;
          if (sx > fR - 26) { ex -= (sx - (fR - 26)); sx = fR - 26; }
          if (ex < fieldLeft + 8) { ex = fieldLeft + 8; sx = ex - (ey - sy) * tn; }
          const D = cls === 0 ? 0.40 + rng() * 0.15 : (cls === 1 ? 0.26 + rng() * 0.11 : 0.14 + rng() * 0.08);
          // 낙하 시각 — 파동 시각 중심으로 들쭉날쭉(가끔 0.11s 늦게 · 가끔 살짝 앞서) → 몰렸다 풀렸다
          const V = wt[i] + (rng() + rng() - 1) * 0.13 + (rng() < 0.30 ? 0.11 : 0) - (rng() < 0.15 ? 0.06 : 0);
          const w = cls === 0 ? 2.8 + rng() * 1.5 : (cls === 1 ? 2.0 + rng() * 1.1 : 1.4 + rng() * 0.9);
          const tl = 0.58 + rng() * 0.35;                              // 궤적 꼬리 길이 비율(진행도 기준)
          const dust = [];
          const nD = 2 + ((rng() * 3.6) | 0);
          for (let q = 0; q < nD; q++) dust.push({ t: 0.08 + rng() * 0.80, ph: rng() * 6.28, off: (rng() - 0.5) * 18, r: 1.5 + rng() * 1.6 });
          plan.streaks.push({ seed: i * 100 + k, V: +V.toFixed(3), D: +D.toFixed(3), sx: +sx.toFixed(1), sy: +sy.toFixed(1), ex: +ex.toFixed(1), ey: +ey.toFixed(1),
            th: +thDeg.toFixed(1), w: +w.toFixed(2), tl: +tl.toFixed(2), cls: cls, a: +(0.78 + rng() * 0.22).toFixed(2), dust: dust });
        }
      }
      return plan;
    }
    // 픽셀 직선 다발 1발 — 2px 세로 계단 fillRect 로 픽셀 아트 맛을 살려 꼬리 → 머리로 가늘게 → 굵게
    function msrStreakBlit(m, age, aAll) {
      const a = age - (m.V - m.D);
      if (a < 0) return false;
      let p = a / m.D, tailK = 1;
      if (p >= 1) { const f = (a - m.D) / 0.11; if (f >= 1) return false; p = 1; tailK = 1 - f; }   // 착탄 뒤 0.11s 잔광
      const n = Math.max(2, Math.round((m.ey - m.sy) / 2));
      const k1 = Math.min(n, Math.round(n * p));
      const k0 = Math.max(0, Math.min(k1 - 1, Math.floor(n * (p - m.tl))));
      const span = Math.max(1, k1 - k0);
      const dx = m.ex - m.sx, dy = m.ey - m.sy;
      const alpha = m.a * aAll * tailK * Math.min(1, a / 0.045);
      if (alpha <= 0.01) return false;
      let k, lt, t, ww, xx, yy;
      ctx.save();
      // ① 외곽 글로우 — 가산(lighter) 옅은 시안
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = MSR_COL.deep;
      for (k = k0; k <= k1; k++) {
        lt = (k - k0) / span; t = k / n;
        ww = m.w * (0.25 + 0.75 * Math.pow(lt, 0.75)) + 6;
        ctx.globalAlpha = alpha * 0.20 * (0.30 + 0.70 * Math.pow(lt, 1.05));
        xx = m.sx + dx * t; yy = m.sy + dy * t;
        ctx.fillRect(Math.round(xx - ww / 2), Math.round(yy), Math.round(ww), 2);
      }
      // ② 몸통 — source-over 성좌 시안 (배경에 또렷하게 얹히는 도트 맛)
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = MSR_COL.main;
      for (k = k0; k <= k1; k++) {
        lt = (k - k0) / span; t = k / n;
        ww = m.w * (0.32 + 0.68 * Math.pow(lt, 0.7));
        ctx.globalAlpha = alpha * 0.95 * (0.42 + 0.58 * Math.pow(lt, 1.05));
        xx = m.sx + dx * t; yy = m.sy + dy * t;
        ctx.fillRect(Math.round(xx - ww / 2), Math.round(yy), Math.max(1, Math.round(ww)), 2);
      }
      // ③ 코어 — 머리 쪽 절반만 밝은 빛가루 (가산)
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = MSR_COL.hot;
      const kc = Math.max(k0, k1 - Math.round(span * 0.62));
      for (k = kc; k <= k1; k++) {
        lt = (k - k0) / span; t = k / n;
        ww = Math.max(1, m.w * 0.55 * (0.45 + 0.55 * lt));
        ctx.globalAlpha = alpha * 0.88 * lt;
        xx = m.sx + dx * t; yy = m.sy + dy * t;
        ctx.fillRect(Math.round(xx - ww / 2), Math.round(yy), Math.max(1, Math.round(ww)), 2);
      }
      // ④ 유성 머리 — 부드런 후광(라디얼) + 픽셀 흰 십자 별
      const hx = m.sx + dx * p, hy = m.sy + dy * p;
      const hr = Math.min(6.5, 2.0 + m.w * 1.15);
      skGlow(hx, hy, 7 + m.w * 3.2, MSR_COL.edge, 0.46 * alpha);
      ctx.fillStyle = MSR_COL.core;
      ctx.globalAlpha = alpha * 0.96;
      ctx.fillRect(Math.round(hx - hr), Math.round(hy - 1), Math.round(hr * 2), 2);
      ctx.fillRect(Math.round(hx - 1), Math.round(hy - hr), 2, Math.round(hr * 2));
      ctx.fillRect(Math.round(hx - 1.5), Math.round(hy - 1.5), 3, 3);
      // ⑤ 궤적 별가루 — 머리가 지나간 자리에 반짝이는 작은 십자 별
      if (m.dust && m.dust.length) {
        ctx.fillStyle = MSR_COL.hot;
        for (let q = 0; q < m.dust.length; q++) {
          const d = m.dust[q];
          if (p < d.t) continue;
          const tw = 0.45 + 0.55 * Math.abs(Math.sin(age * 19 + d.ph));
          const dk = Math.max(0, 1 - (p - d.t) / 0.42);
          ctx.globalAlpha = alpha * 0.85 * tw * dk;
          const px = Math.round(m.sx + dx * d.t + d.off), py = Math.round(m.sy + dy * d.t);
          const rr = Math.round(d.r);
          ctx.fillRect(px - rr, py, rr * 2 + 1, 1);
          ctx.fillRect(px, py - rr, 1, rr * 2 + 1);
        }
      }
      ctx.restore();
      return true;
    }
    function drawMeteorRainFx(sk, S, time) {
      const o = fx16('meteor_shower');
      if (!o) return;
      const cfg = sk.cfg, g = sk.grade | 0, gI = Math.max(0, Math.min(5, g - 1));
      const ago = sk.age, fade = sk.fade, gs = FXM_SIZE[gI] || 1;
      const wt = waveTimes(cfg);
      const wxs = sk.waveXs || {};
      const live = (S && S.monsters) ? S.monsters : [];
      const capN = cfg.cap | 0;
      const xsFor = function (i) {
        const a = wxs[i];
        if (a && a.length) return a;
        if (sk.anchors && sk.anchors.length) return sk.anchors;
        const out = [];
        for (let k = 0; k < live.length && k < capN; k++) out.push(live[k].x);
        return out.length ? out : [sk.castX + 120];
      };
      if (!sk._msr) sk._msr = msrBuildPlan(cfg, wt, xsFor, gs);
      const plan = sk._msr;
      const sheetDur = o.frames / (o.fps || 15);     // 33F / 15fps = 2.2s
      // ① 대각선 장궤적 유성 다발 — 왼쪽 위 높은 하늘 → 오른쪽 아래 착탄점 (시트보다 먼저 = 뒤)
      let nStreak = 0;
      for (let n = 0; n < plan.streaks.length; n++) if (msrStreakBlit(plan.streaks[n], ago, fade)) nStreak++;
      // ② 착탄 클러스터 — star-fall 시트(성좌 시안) · 살짝 기울여(↘) 궤적과 결을 맞추고 빛 계수 0.70
      let nRain = 0;
      for (let n = 0; n < plan.clusters.length; n++) {
        const c = plan.clusters[n], w = wt[c.w];
        if (w == null) continue;
        const t0 = w - MSR_HIT + c.lead;
        const t = ago - t0;
        if (t < 0 || t > sheetDur) continue;
        const a = fade * clamp(t / 0.05, 0, 1) * clamp((sheetDur - t) / 0.30, 0, 1) * c.a;
        if (a <= 0.012) continue;
        const fr = Math.min(o.frames - 1, Math.floor((t / sheetDur) * o.frames));
        fx16SheetBlit('meteor_shower', fr, c.ax, groundY - 2, c.sc, a, 1, MSR_LIGHT, c.tilt);
        nRain++;
      }
      sk._msrAct = nStreak;
      z3Note({ skill: 'meteor_shower', rain: true, v: 2, streakPlan: plan.streaks.length, activeStreaks: nStreak, clusterPlan: plan.clusters.length, instances: nRain, waves: wt.length, dur: +sheetDur.toFixed(2) });
    }
    function drawMasterMeteorShower(sk, S, time) {
      const cfg = sk.cfg, g = sk.grade | 0, gI = Math.max(0, Math.min(5, g - 1)), met = fxMaster('meteor_shower', gI);
      if (!met) return;
      const age = sk.age, fade = sk.fade;
      const gs = FXM_SIZE[gI] || 1;
      const baseW = 78 * gs * (1.06 + 0.04 * gI);
      const cfgP = (cfg.cap | 0) ? cfg : Object.assign({}, cfg, { cap: 8 });     // 프리뷰 호출(cap 누락)도 같은 계획으로
      const plan = mshPlan(cfgP);
      const wxs = sk.waveXs || {};
      const live = (S && S.monsters) ? S.monsters : [];
      const capN = cfgP.cap | 0;
      const xsFor = function (i) {
        const a = wxs[i];
        if (a && a.length) return a;
        if (sk.anchors && sk.anchors.length) return sk.anchors;
        const out = [];
        for (let k = 0; k < live.length && k < capN; k++) out.push(live[k].x);
        return out.length ? out : [sk.castX + 120];
      };
      // 이번 스킬의 유성 목록 — 착탄 시각 V 순 (연출 전용 · 전투 판정과 무관)
      const list = [];
      for (let n = 0; n < plan.sorted.length; n++) {
        const it = plan.sorted[n], xs = xsFor(it.i);
        if (!xs || it.j >= xs.length) continue;
        const seed = it.i * 17 + it.j * 3 + 1;
        list.push({ seed: seed, V: it.V, cl: it.cl, h: mshMasterGeo(seed, xs[it.j], it.V) });
      }
      // 팔레트 — 크리스탈 마스터(분홍·청록·보라)와 같은 계열
      const cGlow = gI >= 5 ? '#7cf5ff' : (gI >= 4 ? '#c9a8ff' : '#e3b4ff');
      const cEdge = gI >= 5 ? '#ff8ad8' : '#ff9ae0';
      const cDeep = gI >= 5 ? '#a78bfa' : '#c98bff';
      const cMain = gI >= 4 ? '#e9dcff' : '#ffe9fb';

      // ── ① 배경 소형 유성 — 데미지 없는 먼 하늘의 크리스탈 유성 5~7발 (마스터보다 먼저 = 뒤) ──
      const NBG = 5 + Math.floor(hash(7, 91.3) * 2.999);
      for (let b = 0; b < NBG; b++) {
        const Db = 0.30 + 0.24 * hash(b, 14.7);
        const tb = 0.12 + (b + 0.15 + 0.70 * hash(b, 12.3)) * (1.02 / NBG);      // 상공에서 사그라드는 시각 0.14~1.14s
        const thb = (34 + 22 * hash(b, 16.1)) * Math.PI / 180, csb = Math.cos(thb), snb = Math.sin(thb);
        const xe = fieldLeft + 56 + (fieldW - 96) * hash(b, 18.3), ye = groundY - 320 + 190 * hash(b, 20.9);  // 상공 끝점
        const Wb = baseW * (0.30 + 0.26 * hash(b, 22.7)), Hb = Wb * (met.naturalHeight / met.naturalWidth);
        const ab0 = 0.34 + 0.22 * hash(b, 24.1);
        const a = age - tb + Db;
        if (a >= 0 && a < Db) {
          const u = a / Db, pe = u * (0.55 + 0.45 * u);
          const lxB = xe - 0.094 * Wb, lyB = ye - 0.083 * Hb;
          const Lb = (lyB + Hb * 0.5 + 16) / snb;                                // pe=0 일 때 스프라이트가 화면 위 바깥
          const off = Lb * (1 - pe);
          const bx = lxB - csb * off, by = lyB - snb * off;
          const ab = ab0 * clamp(a / 0.05, 0, 1) * clamp((1 - u) / 0.28, 0, 1) * fade;
          masterBlit(met, bx, by, Wb, ab, thb * 180 / Math.PI - 45.0, 'lighter');
          if (b % 2 === 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; skGlow(bx + 0.094 * Wb, by + 0.083 * Hb, Wb * 0.42, cDeep, 0.16 * ab); ctx.restore(); }
        } else if (a >= Db && a < Db + 0.18) {
          const k = (a - Db) / 0.18;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          pstar(xe, ye, 5.0 * (1 - k * 0.5), (1 - k) * 0.75 * fade, k < 0.5 ? '#ffffff' : cEdge);
          ctx.restore();
        }
      }

      // ── ② 날아오는 크리스탈 유성 — 발마다 다른 각도·크기·속도로 ↘ 대각선을 그리며 착탄 (a: 착탄 V 기준 0→D 가 비행) ──
      let nMeteor = 0;
      for (let n = 0; n < list.length; n++) {
        const it = list[n], h = it.h;
        const a = age - it.V + h.D;
        if (a < 0 || a >= h.D) continue;
        const u = a / h.D, pe = u * (0.55 + 0.45 * u);    // 살짝 가속(중력감)
        const W = baseW * h.sz, H = W * (met.naturalHeight / met.naturalWidth);
        const lx = h.ix - 0.094 * W, ly = groundY - 20 - 0.083 * H;              // 착탄 순간 스프라이트 무게중심 = 착탄점
        const L = (ly + H * 0.5 + 16) / h.sn;             // 출발점: 스프라이트 윗끝이 화면 위 바깥 (발마다 높이 다름)
        const off = L * (1 - pe);
        const cx = lx - h.cs * off, cy = ly - h.sn * off;
        const aIn = fade * clamp(a / 0.035, 0, 1);
        const rot = h.rot;
        if (gI >= 2) masterBlit(met, cx - h.cs * W * 0.14, cy - h.sn * W * 0.14, W * 0.93, aIn * 0.26, rot, 'lighter');   // 잔상(꼬리)
        masterBlit(met, cx, cy, W, aIn, rot, 'lighter');
        if (gI >= 4) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; skGlow(cx + 0.094 * W, cy + 0.083 * H, W * 0.42, cDeep, 0.20 * aIn); ctx.restore(); }
        nMeteor++;
      }

      // ── ③ 착탄 — V 순간마다 몬스터 자리(±16px)에 섬광 → 별 폭발 → 크리스탈 파편 → 충격 링이 연쇄 ──
      for (let n = 0; n < list.length; n++) {
        const it = list[n], h = it.h, seed = it.seed;
        const a = age - it.V;
        if (a < 0 || a >= 0.42) continue;
        const ix = h.ix, szN = clamp((h.sz - 0.78) / 0.54, 0, 1);
        const impK = 0.72 + 0.46 * szN;                   // 착탄 이펙트도 유성 크기를 따라가 대장이 더 큼직
        const cyB = groundY - 22;                         // 별 폭발 중심(스프라이트 무게중심 높이)
        const mainCol = (hash(seed, 7.1) < 0.5) ? cEdge : cGlow;
        // (1) 섬광 플레어 — 착탄 직후 0.10s
        if (a < 0.10) {
          const k = a / 0.10, kk = Math.pow(1 - k, 1.2) * fade;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skGlow(ix, cyB, (20 + 30 * easeOutCubic(k)) * impK, cGlow, 0.30 * kk);
          skGlow(ix, cyB, (8 + 15 * k) * impK, '#ffffff', 0.48 * kk);
          pstar(ix, cyB, (14 + 26 * easeOutCubic(k)) * impK, 0.85 * kk, cMain, null, 0.20);
          ctx.restore();
        }
        // (2) 별 폭발 — 0.015~0.17s (4각 별가루가 바깥으로 톡톡)
        if (a >= 0.015 && a < 0.17) {
          const k = clamp((a - 0.015) / 0.155, 0, 1), ak = Math.pow(1 - k, 1.25) * fade;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let e = 0; e < 4; e++) {
            const ang = -Math.PI / 2 + (hash(seed, 30 + e) - 0.5) * 2.8;
            const dd = (6 + (20 + 12 * hash(seed, 34 + e)) * easeOutCubic(k)) * impK;
            const px = ix + Math.cos(ang) * dd, py = cyB + Math.sin(ang) * dd * 0.85;
            const r = (4.2 + 4.2 * hash(seed, 38 + e)) * impK * (1 - k * 0.55);
            pstar(px, py, r, ak, e === 0 ? '#ffffff' : (e === 1 ? cEdge : (e === 2 ? cGlow : cMain)), null, 0.26);
          }
          ctx.restore();
        }
        // (3) 크리스탈 파편 — 6조각이 튀어 올랐다 떨어지며 사그라짐 (0.20~0.36s)
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let e = 0; e < 6; e++) {
          const life = 0.20 + hash(seed, 70 + e) * 0.16;
          if (a >= life) continue;
          const an = -Math.PI / 2 + (hash(seed, 40 + e) - 0.5) * 2.4;
          const spd = (42 + hash(seed, 50 + e) * 86) * (0.80 + 0.36 * szN);
          const ex = ix + Math.cos(an) * spd * a * 1.25 + (hash(seed, 64 + e) - 0.5) * 6;
          const ey = cyB + 10 + Math.sin(an) * spd * a + 150 * a * a;
          const fa = (1 - a / life) * fade * 0.92;
          const sz = (2.0 + hash(seed, 80 + e) * 2.2) * (0.82 + 0.36 * szN);
          ctx.globalAlpha = Math.max(0, Math.min(1, fa));
          ctx.fillStyle = e % 4 === 0 ? '#ffffff' : (e % 4 === 1 ? cEdge : (e % 4 === 2 ? cGlow : cDeep));
          ctx.fillRect(Math.round(ex - sz / 2), Math.round(ey - sz / 2), Math.ceil(sz), Math.ceil(sz));
        }
        ctx.restore();
        // (4) 지면 충격 링 — 0.24s 팍 퍼지며 사그라짐 (해시로 크기 변주)
        if (a < 0.24) {
          const k = a / 0.24, qa = Math.pow(1 - k, 1.4) * fade;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const rr = (8 + (24 + gI * 5) * easeOutCubic(k)) * (0.74 + 0.30 * impK) * (0.88 + 0.24 * hash(seed, 9.9));
          skRing(ix, groundY - 1, rr, rr * 0.32, gI >= 5 ? '#7cf5ff' : cEdge, 0.8 * qa, 2.2);
          if (szN > 0.55 && a < 0.17) { const k2 = a / 0.17; skRing(ix, groundY - 1, rr * 0.62, rr * 0.20, '#ffffff', 0.5 * Math.pow(1 - k2, 1.5) * fade, 1.5); }
          ctx.restore();
        }
        // (5) 착탄 잔광 — 큰 유성(대장)은 착탄 자리에 보랏·청록 잔불이 0.30s 머묾
        if (szN > 0.45 && a >= 0.05 && a < 0.30) {
          const k = (a - 0.05) / 0.25;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          skGlow(ix, cyB, (18 + 12 * k) * impK, mainCol, 0.22 * (1 - k) * (1 - k) * fade);
          ctx.restore();
        }
      }
      z3Note({ skill: 'meteor_shower', master: true, meteors: nMeteor, clusters: plan.ncl });
    }

    // ⑫ 월식 참격 — 어두운 월식 구체(마스터) + 분홍 궤도 링 + X자 교차 베기(은하 마스터 재사용)
    function drawMasterEclipse(sk, S, time) {
      const cfg = sk.cfg, g = sk.grade | 0, gI = Math.max(0, Math.min(5, g - 1)), ecl = fxMaster('eclipse_slash', gI), slash = fxMaster('galaxy_rush', gI);
      if (!ecl) return;
      const wt = waveTimes(cfg);
      const gs = 0.82 + gI * 0.07;
      const xs = (sk.xs && sk.xs.length) ? sk.xs : [(sk.anchors && sk.anchors.length ? sk.anchors[0] : sk.castX + 100)];
      const cxT = Math.round((xs[0] + xs[xs.length - 1]) / 2 + 8);
      const cyT = Math.round(groundY - 58);
      const tf = sk.age - wt[0];
      if (tf < 0 || tf > 0.52) return;
      const W0 = (150 + gI * 20) * gs;
      const grow = 0.55 + 0.45 * clamp(tf / 0.09, 0, 1);
      const orbA = tf <= 0.30 ? sk.fade : Math.max(0, 1 - (tf - 0.30) / 0.16) * sk.fade;
      // ① 어두운 월식 구체 + 분홍 궤도 링
      masterBlit(ecl, cxT, cyT, W0 * grow, orbA, Math.sin(tf * 12) * 4, 'source-over');
      // ② X자 교차 베기 — 은하 마스터를 -38° / 128° 로
      if (slash) {
        const Ws = (128 + gI * 14) * gs;
        if (tf > 0.00) { const p = clamp(tf / 0.14, 0, 1); masterBlit(slash, cxT - (1 - p) * 64, cyT - (1 - p) * 42, Ws, p * 0.74 * sk.fade, -38, 'lighter'); }
        if (tf > 0.07) { const p = clamp((tf - 0.07) / 0.14, 0, 1); masterBlit(slash, cxT + (1 - p) * 64, cyT - (1 - p) * 42, Ws, p * 0.74 * sk.fade, 128, 'lighter'); }
      }
      // ③ 마무리 분홍 충격파 링
      if (tf > 0.14) {
        const kq = clamp((tf - 0.14) / 0.24, 0, 1), qa = Math.pow(1 - kq, 1.5) * sk.fade;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        skRing(cxT, groundY - 1, 20 + easeOutCubic(kq) * (70 + gI * 12), (20 + easeOutCubic(kq) * (70 + gI * 12)) * 0.30, '#ff6fd0', 0.85 * qa, 2.6);
        skRing(cxT, groundY - 1, 12 + easeOutCubic(kq) * (42 + gI * 6), (12 + easeOutCubic(kq) * (42 + gI * 6)) * 0.30, '#ffffff', 0.6 * qa, 1.6);
        ctx.restore();
      }
      z3Note({ skill: 'eclipse_slash', master: true, g: gI, cx: cxT, cy: cyT, tf: +tf.toFixed(3) });
    }

    // ⑦ 은하 쇄도 — v3.2 '마수 사냥'(슬레이어 키우기) 스타일: 짧은 암전 → 영웅 초고속 잔상 난무 → 피니시 일제 발도 섬광
    function drawBeastHuntGalaxy(sk, S, time) {
      const cfg = sk.cfg, g = sk.grade | 0, gI = Math.max(0, Math.min(5, g - 1)), slash = fxMaster('galaxy_rush', gI);
      const gs = 0.72 + gI * 0.13;
      const hits = cfg.hits;
      const tgt = (S.monsters && S.monsters[0]) || null;
      const tx = tgt ? tgt.x + (tgt.kx || 0) : sk.castX + 90;
      const ty = groundY - 44;
      const T0 = cfg.startT, STEP = cfg.step || 0.03;
      const tEndHit = T0 + (hits - 1) * STEP;
      const age = sk.age;
      // ① 짧은 암전/비네트 (전장만 어둡게 · HUD 는 DOM 이라 그대로) α 0.35~0.50
      let dimA = 0;
      if (age >= T0 - 0.10 && age <= tEndHit + 0.22) {
        const kIn = clamp((age - (T0 - 0.10)) / 0.08, 0, 1), kOut = clamp((tEndHit + 0.22 - age) / 0.18, 0, 1);
        dimA = (0.36 + 0.02 * gI) * Math.min(kIn, kOut);
        if (gI >= 4) dimA = Math.min(0.48, dimA + 0.05);
      }
      if (dimA > 0.01) {
        ctx.save();
        const dg = ctx.createRadialGradient(tx, groundY - 50, 36, tx, groundY - 50, 270);
        dg.addColorStop(0, 'rgba(8,6,28,' + (dimA * 0.55).toFixed(3) + ')');
        dg.addColorStop(0.55, 'rgba(6,5,24,' + (dimA * 0.9).toFixed(3) + ')');
        dg.addColorStop(1, 'rgba(3,2,14,' + Math.min(0.62, dimA * 1.25).toFixed(3) + ')');
        ctx.fillStyle = dg; ctx.fillRect(fieldLeft - 4, -10, fieldW + 8, groundY + 12);
        ctx.restore();
      }
      galaxyRushDrawn.dim = +dimA.toFixed(3);
      // ② 영웅 초고속 잔상 난무 — 매 타격 순간 적 주변 지그재그 지점에 남색/보라 잔상 + 대각 참격
      const HM = window.V2.HERO, HS = HM.scale;
      const dwH = Math.round(HM.w * HS), dhH = Math.round(HM.h * HS);
      const frmSeq = ['attack2_4', 'attack3_4', 'atk_5', 'attack1_3'];
      const posOff = [[-38, -8], [28, -2], [-12, -16], [38, -10], [-28, 2], [14, -20]];
      const SL_LIFE = 0.15;
      let nGhost = 0, nSlash = 0;
      for (let i = 0; i < hits; i++) {
        const tI = T0 + i * STEP;
        const ageI = age - tI;
        if (ageI < 0 || ageI > 0.18) continue;
        if (ageI <= SL_LIFE) {
          const ph = clamp(ageI / SL_LIFE, 0, 1);
          const po = posOff[i % posOff.length];
          const gx2 = tx + po[0];
          const fkey = frmSeq[i % frmSeq.length];
          // ②-a 잔상 (남색/보라) — 지그재그로 적 주위를 스쳐 지나감
          const sil = silhouette(sk.gender, fkey, i % 2 ? '#8b6cff' : '#4c7dff');
          if (sil) {
            const ax0 = Math.round(gx2 - anchorFor(sk.gender, fkey) * HS);
            const fy0 = Math.round(groundY - HM.footY * HS) + (po[1] || 0);
            ctx.save(); ctx.imageSmoothingEnabled = false;
            ctx.globalAlpha = (0.58 * (1 - ph * 0.75)) * sk.fade;
            ctx.drawImage(sil, ax0, fy0, dwH, dhH);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (0.16 * (1 - ph * 0.6)) * sk.fade;
            ctx.drawImage(sil, ax0 - 8, fy0 + 1, dwH, dhH);
            ctx.restore();
            nGhost++;
          }
          // ②-b 대각 참격 — galaxy_rush 마스터를 타격마다 다른 각도로 번쩍
          if (slash) {
            const rots = [0, 72, -38, 115, -75, 30];
            const baseW = (92 + gI * 10) * gs * 1.05;
            const Ws = baseW * (1.08 - 0.26 * ph);
            const cx2 = tx + (hash(i, 3.7 + gI) - 0.5) * 54, cy2 = ty + (hash(i, 5.1) - 0.5) * 52;
            masterBlit(slash, cx2, cy2, Ws, (1 - ph * 0.8) * (0.30 + gI * 0.075) * Math.min(1.4, sk.fade), rots[i % 6], 'lighter');
            nSlash++;
          }
        }
      }
      // ③ 피니시 — 마지막 타 직후 모든 베기 선 일제 발도 섬광
      const tf = age - tEndHit;
      let finA = 0;
      if (tf >= -0.02 && tf <= 0.30) {
        const kf = clamp(tf / 0.30, 0, 1);
        finA = Math.pow(1 - kf, 1.5) * sk.fade;
        if (slash) {
          const Wf = (128 + gI * 14) * gs * (0.9 + 0.30 * easeOutCubic(kf));
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 3; k++) masterBlit(slash, tx + (k - 1) * 14, ty + (k - 1) * 8, Wf, 0.62 * finA, [18, -30, 104][k], 'lighter');
          skGlow(tx, ty, 46 + 12 * gI + 22 * kf, 'rgba(170,140,255,0.85)', 0.26 * finA);
          skGlow(tx, ty, 16 + 5 * gI, '#f2ecff', 0.34 * finA);
          const nR = 10 + gI * 2;
          for (let r = 0; r < nR; r++) {
            const ang = (r / nR) * TAU + 0.2, len = (46 + 14 * gI + 26 * kf) * (0.55 + 0.6 * hash(r, 2.9));
            skSeg(ctx, tx, ty, tx + Math.cos(ang) * len, ty + Math.sin(ang) * len * 0.72, 1.8 + gI * 0.16, r % 3 === 0 ? '#ffffff' : (r % 3 === 1 ? '#a78bfa' : '#67e8f9'), 0.55 * finA);
          }
          ctx.restore();
        }
      }
      galaxyRushDrawn.finish = +finA.toFixed(3);
      galaxyRushDrawn.ghosts = nGhost; galaxyRushDrawn.slashes = nSlash; galaxyRushDrawn.hits = hits;
      z3Note({ skill: 'galaxy', master: true, style: 'beast-hunt', hits: hits, ghosts: nGhost, slashes: nSlash, dim: +dimA.toFixed(3), fin: +finA.toFixed(3) });
    }

    // 🎞️ v3.2 — 등급별 마스터 스프라이트 프리뷰용 오버라이드 (검증/시트 캡처 — 전투에는 쓰이지 않는다)
    let skOverride = null;
    function drawSkillWorld(txDev, tyDev, S, time) {
      const sk = skOverride || skFx;
      ctx.save();
      applyWorld(false);
      ctx.imageSmoothingEnabled = false;

      if (sk) {
        drawGradeTierFx(sk, time);
        drawConstellationSky(sk);
        // 🎞️ v3.2 ZIP(8) 마스터 스프라이트 5종 — 있으면 마스터 연출, 없으면 기존 폴백
        const gM = Math.max(0, Math.min(5, (sk.grade | 0) - 1));
        if (sk.family === 'judgement') (fxMaster('judgement_sword', gM) ? drawMasterJudgement(sk, S, time) : drawJudgementFx(sk, S));
        else if (sk.family === 'meteor') drawMeteorFx(sk, S);
        else if (sk.family === 'crescent') drawCrescentFx(sk, S, time);
        else if (sk.family === 'explosion') drawExplosionFx(sk, S, time);
        else if (sk.family === 'galaxy') (fxMaster('galaxy_rush', gM) ? drawBeastHuntGalaxy(sk, S, time) : drawGalaxyRushFx(sk, S, time));
        else if (sk.family === 'time') drawTimeDistortionFx(sk, S, time);
        else if (sk.family === 'sun_spear') (fxMaster('sun_spear', gM) ? drawMasterSunSpear(sk, S, time) : drawSunSpearFx(sk, S, time));
        else if (sk.family === 'eclipse_slash') (fxMaster('eclipse_slash', gM) ? drawMasterEclipse(sk, S, time) : drawEclipseSlashFx(sk, S, time));
        else if (sk.family === 'meteor_shower') (fx16('meteor_shower') ? drawMeteorRainFx(sk, S, time) : (fxMaster('meteor_shower', gM) ? drawMasterMeteorShower(sk, S, time) : drawMeteorShowerFx(sk, S, time)));
        else if (sk.family === 'holy_dash') drawHolyDashFx(sk, S, time);
        else if (sk.family === 'moon_weaken') drawMoonWeakenFx(sk, S, time);
        else if (sk.family === 's27') drawS27Fx(sk, S, time);   // 🆕 v3.8 신규 27종 pixelfx 2레이어 시트
      }
      drawS27Pulses(S);   // 🆕 v3.8 버프·패시브 펄스 (활성 스킬 위에 겹쳐도 무방)
      drawStatusMarks(S, time);
      drawLeechFx(S, time);

      // 스킬 명중 타격감 — 컬러 실루엣 섬광 + 대각 슬래시 (아트 위 · 링/별 아래)
      drawSkFlashes(time);
      drawSkSlashes();

      // 지면 충격파 링
      for (let i = 0; i < skRings.length; i++) {
        const r = skRings[i];
        const t = r.age - r.delay;
        if (t < 0) continue;
        const k = clamp(t / r.life, 0, 1);
        const rr = r.r0 + (r.r1 - r.r0) * easeOutCubic(k);
        const a = Math.pow(1 - k, 1.5);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (r.fill) {
          ctx.globalAlpha = a * 0.55; ctx.fillStyle = 'rgba(' + r.col + ',1)';
          ctx.beginPath(); ctx.ellipse(r.x, groundY - 1, rr, rr * 0.30, 0, 0, TAU); ctx.fill();
        } else {
          ctx.globalAlpha = a * 0.95; ctx.strokeStyle = 'rgba(' + r.col + ',1)';
          ctx.lineWidth = Math.max(1, r.w * (1 - k * 0.55));
          ctx.beginPath(); ctx.ellipse(r.x, groundY - 1, rr, rr * 0.30, 0, 0, TAU); ctx.stroke();
        }
        ctx.restore();
      }
      // 착탄 빛기둥
      for (let i = 0; i < skPillars.length; i++) {
        const p = skPillars[i];
        const k = clamp(p.age / p.life, 0, 1);
        const a = (1 - k);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.40; ctx.fillStyle = '#ffb43c';
        needle(ctx, p.x, groundY - 78, 0, -1, 164 + 30 * k, 15); ctx.fill();
        ctx.globalAlpha = a * 0.88; ctx.fillStyle = '#fffbe8';
        needle(ctx, p.x, groundY - 66, 0, -1, 140 + 24 * k, 4.5); ctx.fill();
        ctx.restore();
      }
      // 별 스파크 (4각)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < skStars.length; i++) {
        const s = skStars[i];
        const k = clamp(s.age / s.life, 0, 1);
        const a = Math.pow(1 - k, 1.2);
        let r = s.r * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, k * 1.6)));
        if (s.tw) r *= 0.7 + 0.3 * Math.sin(s.age * s.tw);
        pstar(s.x, s.y, r, a, s.col);
      }
      ctx.restore();
      ctx.restore();
    }

    // ── JUICE MAX — 전역 타격감 오버레이 (device px · source-over 크리스프 픽셀 · 블러/화이트아웃 없음) ──
    function pixelRing(x, y, rx, ry, col, alpha, size) {
      if (alpha <= 0.012 || rx < 0.8) return;
      const N = Math.max(20, Math.min(150, Math.round((rx + ry) * 0.85)));
      const s = Math.max(1, Math.round(size * DPR));
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = col;
      for (let i = 0; i < N; i++) {
        const ang = (i / N) * TAU;
        const px = Math.round((x + Math.cos(ang) * rx) * DPR), py = Math.round((y + Math.sin(ang) * ry) * DPR);
        ctx.fillRect(px - (s >> 1), py - (s >> 1), s, s);
      }
    }
    function pixelArc(x, y, rx, ry, a0, a1, col, alpha, size) {
      if (alpha <= 0.012 || rx < 0.8) return;
      const N = Math.max(12, Math.min(120, Math.round((a1 - a0) * (rx + ry) * 0.25)));
      const s = Math.max(1, Math.round(size * DPR));
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = col;
      for (let i = 0; i <= N; i++) {
        const ang = a0 + (a1 - a0) * (i / N);
        const px = Math.round((x + Math.cos(ang) * rx) * DPR), py = Math.round((y + Math.sin(ang) * ry) * DPR);
        ctx.fillRect(px - (s >> 1), py - (s >> 1), s, s);
      }
    }
    function pixelRay(x0, y0, x1, y1, size, col, alpha) {
      if (alpha <= 0.012) return;
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
      if (L < 0.5) return;
      const s = Math.max(1, Math.round(size * DPR));
      const n = Math.max(1, Math.round(L / Math.max(0.8, size * 0.55)));
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = col;
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        ctx.fillRect(Math.round((x0 + dx * k) * DPR) - (s >> 1), Math.round((y0 + dy * k) * DPR) - (s >> 1), s, s);
      }
    }
    function drawJuiceOverlay(txDev, tyDev, S, time) {
      if (!(jRings.length || jBursts.length || jDebris.length || jShards.length || jCross.length || jRim.length || jDome.length || impCrisps.length)) return;
      ctx.save();
      applyWorld(true);
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'source-over';

      // ① 충격파 돔 (성운 폭발) — 지면에서 부풀어 오르는 반원 고리 3겹
      for (let i = 0; i < jDome.length; i++) {
        const d = jDome[i], k = clamp(d.age / d.life, 0, 1), a = Math.pow(1 - k, 1.25);
        const rr = d.r * (0.35 + 0.65 * easeOutCubic(Math.min(1, k * 1.9)));
        for (let s = 0; s < 3; s++) {
          const ks = 1 - s * 0.2 - k * 0.12;
          pixelArc(d.x, d.y, Math.max(1, rr * ks), Math.max(1, rr * 0.62 * ks), -Math.PI, 0, s === 0 ? '#ffffff' : d.col, a * (0.92 - s * 0.26), 3.2 - s * 0.7);
        }
      }
      // ② 방사형 스타버스트 광선
      for (let i = 0; i < jBursts.length; i++) {
        const b = jBursts[i], k = clamp(b.age / b.life, 0, 1);
        const ex = easeOutCubic(Math.min(1, k * 1.7)), a = Math.pow(1 - k, 1.15);
        for (let r = 0; r < b.n; r++) {
          const ang = b.rot + (r / b.n) * TAU + (hash(r, b.seed + 1) - 0.5) * 0.28;
          const len = (b.r1 - b.r0) * ex * (0.62 + hash(r, b.seed + 2) * 0.6) + b.r0 * 0.4;
          const r0 = b.r0 * (0.35 + 0.65 * ex), r1 = r0 + len;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          if (b.col2) pixelRay(b.x + ca * r0, b.y + sa * r0, b.x + ca * r1, b.y + sa * r1, b.w + 1.8, b.col, a * 0.66);
          pixelRay(b.x + ca * r0, b.y + sa * r0, b.x + ca * (r1 - 3), b.y + sa * (r1 - 3), b.w, b.col2 || '#ffffff', a);
        }
      }
      // ③ 확장 픽셀 충격파 고리 (틴트 외곽 + 흰 코어 이중 패스)
      for (let i = 0; i < jRings.length; i++) {
        const r = jRings[i], k = clamp(r.age / r.life, 0, 1);
        const ex = easeOutCubic(Math.min(1, k * 1.55));
        const a = Math.pow(1 - k, 1.35);
        const rx = r.rx * ex, ry = r.ry * ex;
        if (r.col2) pixelRing(r.x, r.y, rx, ry, r.col2, a * 0.78, r.w + 1.8);
        pixelRing(r.x, r.y, rx, ry, r.col, a, r.w);
      }
      // ④ 성운·막타 크리스털 파편 (픽셀 십자 다이아)
      for (let i = 0; i < jShards.length; i++) {
        const s = jShards[i], k = clamp(s.age / s.life, 0, 1), a = clamp(1 - k * k, 0, 1);
        const px = Math.round(s.x * DPR), py = Math.round(s.y * DPR);
        const rr = Math.max(1, Math.round(s.r * DPR * (1 - k * 0.4)));
        const hw = Math.max(1, Math.round(rr * 0.72));
        ctx.globalAlpha = a; ctx.fillStyle = s.col;
        ctx.fillRect(px - hw, py - rr, hw * 2, rr * 2);
        ctx.fillRect(px - rr, py - hw, rr * 2, hw * 2);
        if (rr > 2) { ctx.globalAlpha = a * 0.9; ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 1, py - 1, 2, 2); }
      }
      // ⑤ 지면 돌·흙 파편
      for (let i = 0; i < jDebris.length; i++) {
        const d = jDebris[i], k = clamp(d.age / d.life, 0, 1), a = clamp(1 - k, 0, 1);
        const sz = Math.max(1, Math.round(d.r * DPR * (1 - k * 0.35)));
        const px = Math.round(d.x * DPR), py = Math.round(d.y * DPR);
        ctx.globalAlpha = a;
        ctx.fillStyle = d.col === 0 ? '#ffffff' : (d.col === 1 ? '#dbe4fb' : '#a7b2d4');
        ctx.fillRect(px - (sz >> 1), py - (sz >> 1), sz, sz);
      }
      // ⑥ 임팩트 픽셀 십자 별 (접촉점 · 3타 15px · 막타 20px+)
      for (let i = 0; i < jCross.length; i++) {
        const c = jCross[i], k = clamp(c.age / c.life, 0, 1), a = Math.pow(1 - k, 1.1);
        const grow = 0.55 + 0.45 * easeOutCubic(Math.min(1, k * 3.2));
        const r = c.r * grow, th = Math.max(2, Math.round(r * 0.32));
        const px = Math.round(c.x * DPR), py = Math.round(c.y * DPR), rd = Math.round(r * DPR), td = Math.max(2, Math.round(th * DPR));
        ctx.globalAlpha = a * 0.55; ctx.fillStyle = '#ffd76a';
        ctx.fillRect(px - rd - 2, py - (td >> 1) - 2, (rd + 2) * 2, td + 4);
        ctx.fillRect(px - (td >> 1) - 2, py - rd - 2, td + 4, (rd + 2) * 2);
        ctx.globalAlpha = a; ctx.fillStyle = c.col;
        ctx.fillRect(px - rd, py - (td >> 1), rd * 2, td);
        ctx.fillRect(px - (td >> 1), py - rd, td, rd * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - Math.max(1, td >> 2), py - Math.max(1, td >> 2), Math.max(2, td >> 1), Math.max(2, td >> 1));
      }
      // ❼ ⚡ v3.4 크리스프 임팩트 — 흰 코어 + 고채도 링 충격파 + 사방 직선 파편 스파크 (정수 픽셀 · source-over · 블러 0)
      impDrawn.crisps = impCrisps.length; impDrawn.rays = 0; impDrawn.rings = 0; impDrawn.whiteCore = 0;
      if (impCrisps.length) impDrawn.frames++;
      for (let i = 0; i < impCrisps.length; i++) {
        const c = impCrisps[i], k = clamp(c.age / c.life, 0, 1);
        const ex = easeOutCubic(Math.min(1, k * 1.9));
        const a = Math.pow(1 - k, 1.25);
        // (1) 직선 파편 스파크 — 중심에서 사방으로 뻗는 고채도 선 + 흰 코어 팁
        for (let j = 0; j < c.rays.length; j++) {
          const ry = c.rays[j], ca = Math.cos(ry.ang), sa = Math.sin(ry.ang);
          const r0 = c.r * 0.5 + c.ring * 0.30 * ex;
          const len = c.ring * 1.05 * ry.len * (0.35 + 0.65 * ex);
          pixelRay(c.x + ca * r0, c.y + sa * r0, c.x + ca * (r0 + len), c.y + sa * (r0 + len), ry.w + 1.2, c.col, a * 0.92);
          pixelRay(c.x + ca * (r0 + 2), c.y + sa * (r0 + 2), c.x + ca * (r0 + len * 0.62), c.y + sa * (r0 + len * 0.62), ry.w, c.col2, a);
          impDrawn.rays++;
        }
        // (2) 고채도 링 충격파 (바깥 색 링 + 안쪽 흰 링)
        const rr = c.ring * (0.30 + 0.70 * ex);
        pixelRing(c.x, c.y, rr, rr * 0.92, c.col, a * 0.95, c.w);
        pixelRing(c.x, c.y, rr * 0.70, rr * 0.64, c.col2, a * 0.9, Math.max(1.2, c.w * 0.55));
        impDrawn.rings += 2;
        // (3) 흰 코어 — 찰나의 백색 4각 섬광
        const ck = clamp(1 - k * 1.7, 0, 1);
        if (ck > 0.01) {
          const px = Math.round(c.x * DPR), py = Math.round(c.y * DPR);
          const rc = Math.max(2, Math.round(c.r * DPR * (0.55 + 0.45 * Math.min(1, k * 4))));
          const tc = Math.max(2, Math.round(rc * 0.36));
          ctx.globalAlpha = ck; ctx.fillStyle = c.col;
          ctx.fillRect(px - rc, py - (tc >> 1), rc * 2, tc); ctx.fillRect(px - (tc >> 1), py - rc, tc, rc * 2);
          ctx.globalAlpha = ck; ctx.fillStyle = '#ffffff';
          ctx.fillRect(px - Math.round(rc * 0.72), py - Math.max(1, tc >> 2), Math.round(rc * 1.44), Math.max(2, tc >> 1));
          ctx.fillRect(px - Math.max(1, tc >> 2), py - Math.round(rc * 0.72), Math.max(2, tc >> 1), Math.round(rc * 1.44));
          const d = Math.max(2, Math.round(rc * 0.5));
          ctx.fillRect(px - (d >> 1), py - (d >> 1), d, d);
          impDrawn.whiteCore = +ck.toFixed(3);
        }
      }
      ctx.restore();

      // ⑦ 막타 림 플래시는 drawGalaxyRushFx 안에서 8F 아트 '뒤'에 그린다 (테두리만 남기고 아트가 위에 덮임)
    }

    // 하늘 암전 — 등급 feel.skyDim (1·2 일반/희귀 0 → 3 영웅 0.16 → 4 전설 0.28 → 5 신화 0.38 → 6 성좌 0.48)
    //   호출 위치: drawBackground·drawDynamicSky 직후 (= 하늘·배경만 어둥게) — 영웅·몬스터·스킬 VFX 위에 덮지 않는다
    function drawSkillDim() {
      const sk = skFx;
      if (!sk || !sk.cfg) return;
      // 은하 쇄도 제외 — 6 성좌 skyDim(0.48)이 전투 연출 뒤에 그려지는 화면 암전 veil 이라
      //  ZIP(7) 8F 아트의 흰·청록·분홍 색을 통째로 회갈색으로 죽여 버린다(사용자 아트 색 보존).
      if (sk.family === 'galaxy') return;
      const dim = (sk.cfg.feel && sk.cfg.feel.skyDim) || 0;
      if (dim <= 0.001) return;
      const g = sk.grade | 0;
      const a = sk.age;
      const t0 = Math.max(0, (sk.cfg.startT || 0.2) - 0.14);
      const fi = 0.10, hold = sk.cfg.dur * 0.62, fo = 0.20;
      if (a < t0 || a > t0 + fi + hold + fo) return;
      let k;
      if (a < t0 + fi) k = (a - t0) / fi;
      else if (a < t0 + fi + hold) k = 1;
      else k = 1 - (a - (t0 + fi + hold)) / fo;
      k = clamp(k, 0, 1) * sk.fade;
      ctx.save();
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const base = g >= 6 ? '8,10,44' : (g >= 5 ? '18,8,46' : '6,10,42');
      ctx.fillStyle = 'rgba(' + base + ',' + (dim * k).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
      if (g >= 5) {
        // 신화·성좌 — 화면 가장자리에서 중심으로 모이는 색 수렴 비네트
        const gr = ctx.createRadialGradient(W / 2, groundY * 0.52, 40, W / 2, groundY * 0.52, Math.max(W, H) * 0.62);
        gr.addColorStop(0, 'rgba(0,0,0,0)');
        gr.addColorStop(1, (g >= 6 ? 'rgba(124,245,255,' : 'rgba(201,139,255,') + (dim * 0.45 * k).toFixed(3) + ')');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();
    }

    // ───────────────────────── 그리기 조각 ─────────────────────────
    function ellipse(x, y, rx, ry, alpha, fill) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = fill || '#050818';
      ctx.beginPath();
      ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 참격 궤적: 칼끝이 쓸고 간 금빛 초승달. 각도는 '위=0, 시계방향(+)'.
    // Step 1i: a0 = windup 팔뚝 각도(치켜든 칼, 남 9°/여 37°), a1 = 지금 칼날 각도 → 내려베기 0.09s 동안
    // windup → follow 를 잇는 굵은 금빛 초승달. 꼬리 → 머리 로 갈수록 두껍고 진하며 밝아진다.
    // 칼을 쥔 오른손이 windup 자세(치켜든 손) → follow 자세(내민 손)로 바뀌는 각도(tr.swap)를
    // 지나면 궤적 중심도 같은 오른손 그립을 따라 매끄럽게 옮겨간다 (같은 손, 같은 칼).
    // ox, oy = 영웅 스프라이트 좌상단(화면 px), gW/gF = 오른손 그립(스프라이트 px), HS = 표시 배율.
    function drawTrail(ox, oy, gW, gF, tr, HS) {
      const a0 = tr.a0, a1 = tr.a1, alpha = tr.a;
      const sw = tr.swap != null ? tr.swap : 1e9;
      const BL = 44;                           // swap 이후 이 각도 폭 만큼 그립 중심이 W → F 로 미끄러진다
      if (alpha <= 0.01 || a1 - a0 < 1.5) return;
      // Step 1j: 칼날 2.5배 연장 — 궤적 반지름을 새 칼끝(160.3 × HS)에 맞춘다.
      //   이전: 칼끝 75.6 × HS → R 84 × HS (R/칼끝 = 1.111). 지금도 같은 비율 유지: 160.3 × 1.111 = 178.
      const N = 40, R = 178 * HS;
      const pivot = function (th) {
        let k = (th - sw) / BL; k = k < 0 ? 0 : (k > 1 ? 1 : k); k = k * k * (3 - 2 * k);
        return [ox + (gW[0] + (gF[0] - gW[0]) * k + 0.5) * HS, oy + (gW[1] + (gF[1] - gW[1]) * k + 0.5) * HS];
      };
      const pt = function (t, rr) {
        const th = a0 + (a1 - a0) * t;
        const c = pivot(th);
        return [c[0] + Math.sin(th * RAD) * rr, c[1] - Math.cos(th * RAD) * rr];
      };
      const geom = function (t) {
        // 꼬리는 가늘게 → 머리(현재 칼날) 쪽으로 두툼한 초승달
        const s = Math.pow(Math.sin(Math.PI * Math.pow(t, 1.12)), 0.9);
        const rOut = R * (0.955 - 0.055 * t);     // 칼끝 반지름(75.6px×HS)에 맞물리는 바깥 경계
        const hw = R * 0.30 * s;       // Step 1i: 굵기 0.235 → 0.30 배 (짧아진 팔뚝 궤적을 굵은 초승달로 채운다)
        return { rOut: rOut, rIn: rOut - hw, rMid: rOut - hw * 0.44 };
      };
      ctx.save();
      // 본체: 꼬리→머리 선형 그라데이션으로 알파·색이 매끄럽게 흐른다 (따뜻한 금빛 → 크림빛 심)
      const g0 = pt(0, geom(0).rOut), g1 = pt(1, geom(1).rOut);
      const grad = ctx.createLinearGradient(g0[0], g0[1], g1[0], g1[1]);
      grad.addColorStop(0.00, 'rgba(255,140,44,0)');
      grad.addColorStop(0.20, 'rgba(255,150,46,' + (alpha * 0.40).toFixed(3) + ')');
      grad.addColorStop(0.52, 'rgba(255,196,66,' + (alpha * 0.80).toFixed(3) + ')');
      grad.addColorStop(0.80, 'rgba(255,236,160,' + (alpha * 0.96).toFixed(3) + ')');
      grad.addColorStop(1.00, 'rgba(255,252,232,' + alpha.toFixed(3) + ')');
      ctx.fillStyle = grad;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const q = pt(t, geom(t).rOut);
        if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
      }
      for (let i = N; i >= 0; i--) {
        const t = i / N;
        const q = pt(t, geom(t).rIn);
        ctx.lineTo(q[0], q[1]);
      }
      ctx.closePath();
      ctx.fill();
      // 머리(현재 칼날) 쪽 깨끗한 심 — 칼끝이 지나간 자리를 따라가는 가는 금빛 선 + 은은한 빛무리
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0
          ? 'rgba(255,184,70,' + (alpha * 0.34).toFixed(3) + ')'
          : 'rgba(255,250,226,' + (alpha * 0.92).toFixed(3) + ')';
        ctx.lineWidth = pass === 0 ? Math.max(2.0, 7 * HS) : Math.max(0.8, 2 * HS);
        ctx.beginPath();
        const T0 = 0.40;                       // 꼬리쪽 40% 는 생략하고 머리 쪽만 밝게
        for (let i = 0; i <= 18; i++) {
          const t = T0 + (1 - T0) * (i / 18);
          const q = pt(t, geom(t).rMid);
          if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 프레임별 정렬 기준 x — v4-headlock: 공격 프레임 42장은 '눈(얼굴) 위치 고정' 앵커(HERO.anchorByFrame),
    //  기존 걷기/달리기/idle 은 기존 anchorX 그대로
    function anchorFor(g, frame) {
      const HM = window.V2.HERO;
      const m = HM.anchorByFrame && HM.anchorByFrame[g];
      if (m && m[frame] != null) return m[frame];
      return HM.anchorX[g];
    }

    // v4-headlock: 프레임별 고개 고정 세로 오프셋(소스 px, +면 아래로) — 공격 프레임만 표에 있다
    function headDyFor(g, frame) {
      const HM = window.V2.HERO;
      const m = HM.headDyByFrame && HM.headDyByFrame[g];
      return (m && m[frame] != null) ? m[frame] : 0;
    }

    // 현재 장착 무기 geo/img — data/weapons.js 없으면 기존 V2.SWORD 폴백
    function swordFor(S) {
      const id = (S && S.weapon) || null;
      if (id && window.V2Weapons && img.swords[id]) {
        const g = window.V2Weapons.geo(id);
        if (g) return { geo: g, im: img.swords[id], id: id };
      }
      return { geo: window.V2.SWORD, im: img.sword, id: null };
    }

    // ⑰ 성광 돌진 임팩트 스탑 — [dashEnd, dashEnd+0.06] 동안 영웅을 끝선에 붙잡아 두는 '그리기 전용' 오프셋(px).
    //    해제 뒤 0.10s 동안 (1−u) 가중치로 제자리 스프링 곡선에 자연스럽게 합류한다 (combat h.dashX 무수정 · 판정 무관)
    function holyDashHeroHold(S) {
      if (!skFx || skFx.family !== 'holy_dash' || !S || !S.hero) return 0;
      const cH = skFx.cfg || {}, dEH = cH.dashEnd || 0.24, dH = cH.dash || 190;
      const aH = skFx.age, aEnd = dEH + HD_STOP;
      if (aH < dEH || aH >= aEnd + HD_RET) return 0;
      const holdX = skFx.castX + dH, curX = S.hero.x + (S.heroHkx || 0);
      const u = aH < aEnd ? 0 : clamp((aH - aEnd) / HD_RET, 0, 1);
      return (holdX - curX) * (1 - u);
    }
    // ══════════════════ 🎰💥 필드 드랍 연출 — 2026-12-27 사용자 피드백 반영: 사냥에선 '작은 반짝임'만 ══════════════════
    //  · 화면 번쩍 · 거대한 빛기둥 · 큰 획득 배너는 사냥 화면에서 제거 → 뽑기(영웅·전설·신화·성좌) 리빌/승격으로 이동
    //  · 필드: 등급별 은은한 바닥 반짝임 + 작은 별가루 몇 개 (일반 흰색 · 희귀 하늘빛 · 영웅 연보라) — 전부 작고 눈 편하게 (최대 8개)
    function dropStar(x, y, r, col) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.26, y - r * 0.26); ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.26, y + r * 0.26);
      ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.26, y + r * 0.26); ctx.lineTo(x - r, y); ctx.lineTo(x - r * 0.26, y - r * 0.26);
      ctx.closePath(); ctx.fill();
    }
    function drawFieldDrops(S) {
      dropDrawn.active = drops.length;
      dropDrawn.fx = { style: 'sparkle', sparkles: drops.length, pillars: 0, beams: 0, maxSparkR: 0 };
      if (!drops.length) return;
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i], k = clamp(d.age / d.life, 0, 1);
        const tIn = clamp(d.age / 0.14, 0, 1);
        const fade = clamp((1 - k) / 0.3, 0, 1);
        const pulse = 0.84 + 0.16 * Math.sin(d.age * 12 + d.seed);
        const gx = d.x + 6, gy = groundY - 2;
        const col = d.grade >= 2 ? '221,182,255' : d.grade === 1 ? '138,210,255' : '232,236,255';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // 바닥에 작은 반짝임 한 점 (기둥·링·큰 아이콘 없음)
        const r = (d.grade >= 2 ? 30 : d.grade === 1 ? 25 : 21) + 4 * tIn + 2 * pulse;
        if (r > dropDrawn.fx.maxSparkR) dropDrawn.fx.maxSparkR = Math.round(r * 10) / 10;
        const gr = ctx.createRadialGradient(gx, gy - 3, 0, gx, gy - 3, r);
        gr.addColorStop(0, 'rgba(' + col + ',' + (0.56 * tIn * fade).toFixed(3) + ')');
        gr.addColorStop(0.5, 'rgba(' + col + ',' + (0.20 * tIn * fade).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(' + col + ',0)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.ellipse(gx, gy - 3, r, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        // 작은 별가루 몇 개만 살짝 떠오름 (최대 5개 · 높이 ≤ 30px)
        const nS = d.grade >= 2 ? 5 : d.grade === 1 ? 4 : 3;
        for (let s = 0; s < nS; s++) {
          const ph = (d.age * 1.45 + s * 0.31 + hash(d.seed, s + 1.3)) % 1;
          const sx = gx + (hash(d.seed + s, 2.2) - 0.5) * 24, sy = gy - 4 - ph * (d.grade >= 2 ? 30 : 22);
          const a = Math.sin(Math.PI * ph) * tIn * fade;
          if (a > 0.02) dropStar(sx, sy, (d.grade >= 2 ? 2.6 : 2.2) + 1.4 * a, 'rgba(' + col + ',' + a.toFixed(3) + ')');
        }
        ctx.restore();
      }
    }
    // 🛠️ v3.2.7 — 검끝 지면 클램프: 그려지는 검끝이 지면 기준선(groundY)을 1px 도 넘지 않게 '그리기 각도'만 보정한다.
    //   · 판정·포즈 표(CFG.V3.ANGLE)·h.angle 은 그대로 — 화면에 그리는 각도만 지면에 닿는 최대 각으로 클램프(디버그 훅에 raw/clamped 기록)
    //   · 몸통 변환(발바닥 피벗 lean·sx·sy)까지 그대로 적용한 뒤의 검끝 좌표로 판단한다(렌더러 drawHero 와 같은 수식)
    const heroTipDrawn = { active: false, frame: null, angle: 0, rawAngle: 0, clamped: false, tipX: 0, tipY: 0, groundY: 0, len: 0, gap: 0 };
    function _swordTipAt(angDeg, gx, gy, pivX, groundY, leanRad, sx, sy, L) {
      const r = angDeg * RAD;
      const qx = gx + L * Math.sin(r), qy = gy - L * Math.cos(r);
      const ux = (qx - pivX) * sx, uy = (qy - groundY) * sy;
      return { x: pivX + ux * Math.cos(leanRad) - uy * Math.sin(leanRad), y: groundY + ux * Math.sin(leanRad) + uy * Math.cos(leanRad) };
    }
    function swordGroundClamp(angDeg, gx, gy, pivX, groundY, leanRad, sx, sy, L) {
      const FLOOR = groundY - 1;                       // 지면 기준선 1px 위에서 멈춤
      const ty = function (a) { return _swordTipAt(a, gx, gy, pivX, groundY, leanRad, sx, sy, L).y; };
      if (!(L > 0) || ty(angDeg) <= FLOOR) return angDeg;
      // 180°(곧게 아래)가 최저점 — 아래를 향한 각(90~270°)은 '앞(90°) 쪽으로' 들어 올려 검끝을 앞 지면에 딛게 하고,
      // 위를 향한 각(270°~360°·0~90°)은 위쪽으로만 조금 보정한다 (idle 185° 가 뒤(255°)로 꺾여 보이지 않게)
      const dir = angDeg > 270 ? 1 : -1;
      let lo = angDeg, hi = angDeg + dir * 90, ok = false;
      for (let k = 0; k < 4 && !ok; k++) { ok = ty(hi) <= FLOOR; if (!ok) hi += dir * 45; }
      if (!ok) return angDeg;
      for (let i = 0; i < 26; i++) { const mid = (lo + hi) / 2; if (ty(mid) <= FLOOR) hi = mid; else lo = mid; }
      return hi;
    }

    // ⚡ v3.4 — 질주감 발밑 연출: walk 이동 중 발밑 먼지 퍼프 2 + 몸 뒤 바람선 2 (h.walkT 리듬에 100% 결정적 · 할당 0)
    function drawRunTrail(h, px, on) {
      if (!on) return;
      const cyc = ((h.walkT || 0) * 12.5) / 4;      // 걸음(4프레임 = 0.32s) 단위
      const ph = cyc - Math.floor(cyc);             // 한 걸음 진행 0..1
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'source-over';
      // ① 발밑 먼지 퍼프 2개 — 걸음마다 뒤로 톡 튀어 나가며 사라진다
      for (let i = 0; i < 2; i++) {
        const p = (ph + i * 0.5) % 1;
        const a = (1 - p) * (1 - p) * 0.6;
        if (a < 0.03) continue;
        const dx = px - 5 - p * 16 - i * 2;
        const dy = groundY - 1.5 - p * 3.5 - i * 1.2;
        const sz = p < 0.45 ? 3 : 2;
        ctx.globalAlpha = a; ctx.fillStyle = i ? '#b9b3a2' : '#e9e3d2';
        ctx.fillRect(Math.round(dx), Math.round(dy - sz), sz, sz);
        ctx.fillRect(Math.round(dx + sz), Math.round(dy - sz + 1), sz - 1, sz - 1);
        heroRunDrawn.dust++;
      }
      // ② 바람선(스피드 스트릭) 2개 — 몸 뒤쪽에서 뒤로 빠르게 스쳐 지나간다
      for (let i = 0; i < 2; i++) {
        const q = ((cyc / 2) + i * 0.5) % 1;
        const a = Math.sin(Math.PI * q) * 0.55;
        if (a < 0.04) continue;
        const len = 10 + i * 5;
        const x1 = px - 9 - q * 26;
        const y = groundY - (i ? 27 : 13) - q * 2;
        ctx.globalAlpha = a; ctx.fillStyle = i ? '#cfe8ff' : '#ffffff';
        ctx.fillRect(Math.round(x1 - len), Math.round(y), Math.round(len), 1);
        heroRunDrawn.streak++;
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      heroRunDrawn.active = true; heroRunDrawn.frame = h.frame; heroRunDrawn.lean = +(h.lean || 0).toFixed(2);
      heroRunDrawn.bob = +heroRunBobDbg.toFixed(2); heroRunDrawn.walkT = +(h.walkT || 0).toFixed(3);
      heroRunDrawn.state = h.state;
    }

    function drawHero(S, time) {
      const g = S.gender, h = S.hero, HM = window.V2.HERO, swObj = swordFor(S), SW = swObj.geo, sImg = swObj.im;
      heroSwordDrawn = false; heroTipDrawn.active = false;
      heroRunDrawn.active = false; heroRunDrawn.dust = 0; heroRunDrawn.streak = 0; heroRunBobDbg = 0;
      // 🎞️ v3.2 hero-motion — idle 4F 호흡 (260ms/프레임, 4F = 1.04s 한 호흡) · 프레임 이름이 'idle' 일 때만
      let hfIdle = null;
      if (h.frame === 'idle' && HM.motion && HM.motion.idle && img.hero[g].idle_2) {
        const iA = HM.motion.idle.frames, iFd = HM.motion.idle.frameDur || 0.26;
        hfIdle = iA[Math.floor(time / iFd) % iA.length];
      }
      heroIdleDrawn.frame = hfIdle; heroIdleDrawn.active = !!hfIdle;
      const hf = hfIdle || h.frame;
      const HS = HM.scale;                     // 0.3 — 소스 210×195 → 화면 63×59 px
      const dw = Math.round(HM.w * HS), dh = Math.round(HM.h * HS);
      const kx = dw / HM.w, ky = dh / HM.h;
      // ═💀 영웅 사망 (ZIP(23) 6프레임) — HP 0 → [220,220,300,300,260ms] 쓰러짐 + 짧은 정지 · 맨손(무기·손 패치 숨김) ═
      if (S.dead && S.dead.on) {
        const frames = img.heroDeath[g] || [];
        const HD = (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.HERO_DEATH) || { frameDur: [0.22, 0.22, 0.30, 0.30, 0.26], feetY: 189 };
        const fd = HD.frameDur || [0.22, 0.22, 0.30, 0.30, 0.26];
        let tt = S.dead.t, fi = 0;
        for (let i = 0; i < fd.length; i++) { if (tt >= fd[i]) { tt -= fd[i]; fi = Math.min(frames.length - 1, i + 1); } else break; }
        const dim = frames[fi] || frames[frames.length - 1] || null;
        const feetY = HD.feetY || 189;
        const axD = anchorFor(g, 'idle') * HS;
        const fxD = Math.round(h.x + (S.heroHkx || 0) - axD);
        const fyD = Math.round(groundY - feetY * (dh / HM.h));
        const fallK = clamp(S.dead.t / 0.85, 0, 1);
        const fadeK = clamp((S.dead.dur - S.dead.t) / 0.35, 0, 1);   // 🛠️ v3.2 — 쓰러진 포즈 유지 뒤 짧은 페이드 아웃 후 부활
        heroHoldDbg = 0; heroDrawnDbg = Math.round(h.x + (S.heroHkx || 0));
        ellipse(Math.round(h.x + (S.heroHkx || 0)) + 2 + 8 * fallK, groundY + 2, 11 + 12 * fallK, 3, 0.42 * fadeK);
        ctx.imageSmoothingEnabled = false;
        if (dim) { ctx.save(); ctx.globalAlpha = fadeK; ctx.drawImage(dim, fxD, fyD, dw, dh); ctx.restore(); }
        heroDeathDrawn.active = true; heroDeathDrawn.frame = fi; heroDeathDrawn.frames = frames.length; heroDeathDrawn.fade = +fadeK.toFixed(3);
        heroDeathDrawn.loaded = frames.filter(function (im) { return !!(im && im.naturalWidth > 0); }).length;
        heroDeathDrawn.age = +S.dead.t.toFixed(3); heroDeathDrawn.dur = S.dead.dur || 0; heroDeathDrawn.feetY = feetY;
        heroDeathDrawn.w = dim ? dim.naturalWidth : 0; heroDeathDrawn.h = dim ? dim.naturalHeight : 0;
        return;   // 💀 사망 프레임은 맨손(empty_hands) — 장착 무기·손 감싸기 패치 숨김
      }
      heroDeathDrawn.active = false;
      // ═🤕💨 ZIP(26) 강한 피격 모션 4F — hurt_1(200ms · 상체 뒤로 젖히며 움찔) → hurt_2(350ms · 한 발 버티며 중심 잡기) ═
      //  · 발동: combat 이 '보스/중간보스 강타' 또는 '한 방 ≥ 최대HP 12%' 일 때만 S.heroHurtAnim 을 켠다(가벼운 피격은 호출 안 됨)
      //  · 맨손(empty_hands) 스프라이트 — death 와 같이 무기·손 패치를 숨긴다 · 뒤로 넉백은 S.heroHkx 스프링이 그대로 이동
      if (S.heroHurtAnim && S.heroHurtAnim.on) {
        const hf = img.heroHurt[g] || [];
        const HT = (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.HERO_HURT) || { frameDur: [0.2, 0.35], feetY: 189 };
        const fd = HT.frameDur || [0.2, 0.35];
        const ht = S.heroHurtAnim.t || 0;
        const hfi = (hf.length > 1 && ht >= fd[0]) ? Math.min(hf.length - 1, 1) : 0;
        const himH = hf[hfi] || hf[0] || null;
        const feetYH = HT.feetY || 189;
        const axH = anchorFor(g, 'idle') * HS;
        const hkxH = (S.heroHkx || 0);
        const fxH = Math.round(h.x + hkxH - axH);
        const fyH = Math.round(groundY - feetYH * (dh / HM.h));
        ellipse(Math.round(h.x + hkxH) + 2, groundY + 2, 11, 3, 0.42);
        ctx.imageSmoothingEnabled = false;
        if (himH) ctx.drawImage(himH, fxH, fyH, dw, dh);
        // 🛠️ v3.2 — 피격 플래시는 붉은색 (영웅 전체 흰 번쩍 → 실루엣이 붉게 살짝 물드는 정도)
        const hurtKH = clamp((S.heroHurtT || 0) / 0.24, 0, 1);
        if (hurtKH > 0.02) {
          const rhH = redHeroHurt[g][hfi] || redHeroHurt[g][0];
          if (rhH) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, 0.85 * hurtKH); ctx.drawImage(rhH, fxH, fyH, dw, dh); ctx.restore(); }
        }
        heroHurtDrawn.active = true; heroHurtDrawn.frame = hfi; heroHurtDrawn.frames = hf.length;
        heroHurtDrawn.loaded = hf.filter(function (im) { return !!(im && im.naturalWidth > 0); }).length;
        heroHurtDrawn.t = +ht.toFixed(3); heroHurtDrawn.dur = S.heroHurtAnim.dur || 0; heroHurtDrawn.hkx = +hkxH.toFixed(2);
        heroHurtDrawn.strong = true; heroHurtDrawn.flash = +hurtKH.toFixed(3); heroHurtDrawn.kind = S.heroHurtAnim.kind || null;
        heroHurtDrawn.weaponHidden = true; heroHurtDrawn.weaponDrawn = heroSwordDrawn;
        heroHurtDrawn.w = himH ? himH.naturalWidth : 0; heroHurtDrawn.h = himH ? himH.naturalHeight : 0;
        heroHoldDbg = 0; heroDrawnDbg = Math.round(h.x + hkxH);
        return;   // 🤕 피격 프레임은 맨손(empty_hands) — 장착 무기·손 감싸기 패치 숨김
      }
      heroHurtDrawn.active = false;
      // ═🪄 ZIP(32) 스킬 시전 4F (버프·광역·마법 · 빈손 · 210×195 · 발 y=189) ═
      //  · combat 이 S.heroCastAnim = { on, t, dur, family, skill } 을 켠다 — 1(250ms) → 2(250ms) → 3(300ms) → 4(600ms)
      //  · 빈손(empty_hands): 무기·손 감싸기 패치를 그리지 않는다 (사망·피격 프레임과 같은 방식)
      if (S.heroCastAnim && S.heroCastAnim.on) {
        const cf = img.heroCast[g] || [];
        const CT = (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.HERO_CAST) || { frameDur: [0.25, 0.25, 0.30, 0.60], feetY: 189 };
        const fd = CT.frameDur || [0.25, 0.25, 0.30, 0.60];
        const ct = (S.heroCastAnim.t || 0) / (S.heroCastAnim.ts || 1);   // ts = 스킬 지속시간에 맞춘 압축 배율
        let cfi = 0, accT = 0;
        for (let i = 0; i < fd.length; i++) { if (ct >= accT) cfi = i; accT += fd[i]; }
        const cim = cf[cfi] || cf[0] || null;
        const feetYC = CT.feetY || 189;
        const axC = anchorFor(g, 'idle') * HS;
        const hkxC = (S.heroHkx || 0);
        const fxC = Math.round(h.x + hkxC - axC);
        const fyC = Math.round(groundY - feetYC * (dh / HM.h));
        heroHoldDbg = 0; heroDrawnDbg = Math.round(h.x + hkxC);
        ellipse(Math.round(h.x + hkxC) + 2, groundY + 2, 11, 3, 0.42);
        ctx.imageSmoothingEnabled = false;
        if (cim) ctx.drawImage(cim, fxC, fyC, dw, dh);
        heroCastDrawn.active = true; heroCastDrawn.frame = cfi; heroCastDrawn.frames = cf.length;
        heroCastDrawn.loaded = cf.filter(function (im) { return !!(im && im.naturalWidth > 0); }).length;
        heroCastDrawn.t = +ct.toFixed(3); heroCastDrawn.dur = S.heroCastAnim.dur || 0;
        heroCastDrawn.w = cim ? cim.naturalWidth : 0; heroCastDrawn.h = cim ? cim.naturalHeight : 0;
        heroCastDrawn.skill = S.heroCastAnim.family || null;
        return;   // 빈손 프레임 — 장착 무기·손 감싸기 패치 숨김
      }
      heroCastDrawn.active = false;
      const hdHold = holyDashHeroHold(S);      // ⑰ 성광 돌진 임팩트 스탑 고정 오프셋 (평소 0)
      heroHoldDbg = hdHold; heroDrawnDbg = Math.round(h.x + (S.heroHkx || 0) + hdHold);
      const hkx = (S.heroHkx || 0) + hdHold;   // 🐉✨ 영웅 피격 미세 넉백 + 성광 돌진 임팩트 스탑 고정
      const fx = Math.round(h.x + hkx - anchorFor(g, hf) * HS);
      // v4-headlock: 고개 고정 세로 오프셋을 같은 fx·fy 원점에 얹는다 — 검 그립·손 감싸기 패치도 같은 원점을 쓰므로 0.0px 유지
      // ⚡ v3.4 — 질주감: walk 이동 중 한 걸음(4프레임)마다 위로 살짝 뜨는 바운스 (그림자는 지면 고정 · 스프라이트·검 그립이 같은 fy 를 쓴다)
      const runOn = (h.state === 'march' && typeof h.frame === 'string' && h.frame.indexOf('walk') === 0);
      let walkBob = 0;
      if (runOn) walkBob = -Math.sin(Math.PI * ((((h.walkT || 0) * 12.5) % 4) / 4)) * 2.2;
      heroRunBobDbg = walkBob;
      const fy = Math.round(groundY - HM.footY * HS) + Math.round(headDyFor(g, hf) * ky) + Math.round(walkBob);

      // 접지 그림자 (표시 배율에 비례: 0.3 → rx 11 · ry 3)
      //  v4-headlock: 고개를 고정한 공격 프레임은 몸이 좌우로 밀리므로 그림자가 그 프레임 '발 중심'(HERO.footCxByFrame)을 따라간다.
      //  표에 없는 프레임(idle·walk·run·windup 등)은 기존 그대로 h.x.
      //  ★ 2026-12-24 묵직한 대검: 몸의 무게 이동(런지 lungeX · 기울기 lean · 스쿼시 sx/sy)은 발바닥 피벗으로 몸통·검·손 패치에
      //    '똑같은' 아핀 변환을 건다 — 그립 0.000px · 손 패치 1:1 유지. 그림자만 변환 밖에서 발 중심 + lungeX (발이 땅에 붙음).
      const hlx = h.lungeX || 0, hln = h.lean || 0;
      const hsx = h.sx == null ? 1 : h.sx, hsy = h.sy == null ? 1 : h.sy;
      heroXfNow = { lx: hlx, ln: hln, sx: hsx, sy: hsy };
      const fcx = HM.footCxByFrame && HM.footCxByFrame[g] && HM.footCxByFrame[g][hf];
      const shx = (fcx != null) ? (fx + fcx * kx) : (h.x + hkx);
      const pivX = shx + hlx;
      drawRunTrail(h, pivX, runOn);     // ⚡ v3.4 — 질주감: 발밑 작은 먼지 2 + 바람선 2 (그림자·몸 뒤)
      ellipse(pivX, groundY + 2, 11 + Math.abs(hlx) * 0.30, 3, 0.42);

      // 몸통 스프라이트 (픽셀아트 → imageSmoothingEnabled=false 로 또렷하게)
      ctx.imageSmoothingEnabled = false;
      const him = img.hero[g][hf] || img.hero[g].idle;
      const bx = fx + hlx;                      // 앞으로 런지(+)/뒤로 당김(−) — 수평 이동만 좌표에 더한다
      ctx.save();
      if (hln || hsx !== 1 || hsy !== 1) {
        ctx.translate(pivX, groundY);           // 피벗 = 발바닥 (땅에 붙어 있음)
        ctx.rotate(hln * RAD);                  // 몸 전체를 앞/뒤로 기울임
        ctx.scale(hsx, hsy);                    // 코일 = 살짝 납작 · 런지 = 살짝 늘어남
        ctx.translate(-pivX, -groundY);
      }
      if (him) { ctx.imageSmoothingEnabled = false; ctx.drawImage(him, bx, fy, dw, dh); }
      // 🛠️ v3.2 영웅 피격 플래시 — 붉은 실루엣 (0.24s) · 공격 흰 플래시는 없음
      const hurtK = clamp((S.heroHurtT || 0) / 0.24, 0, 1);
      if (hurtK > 0.02) {
        const rh = redHero[g][hf] || redHero[g].idle;
        if (rh) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, 0.85 * hurtK); ctx.drawImage(rh, bx, fy, dw, dh); ctx.restore(); }
      }

      // 내려치기 궤적 — 지금 칼을 쥔 오른손 그립을 중심으로 머리 위 → 풀밭까지 (검보다 뒤에 그려 칼날은 또렷하게)
      // [Step 1j 라이브] 이펙트 제외 — 초승달 참격 궤적(drawTrail) 비활성화 (검날만 또렷하게)
      // if (h.trail && h.trail.a > 0.01) {
      //   drawTrail(fx, fy, HM.grip[g].windup, HM.grip[g].follow, h.trail, HS);
      // }

      // 황금 성검 — 고정한 오른손 그립 픽셀에 0.0px 오차로 붙인다 (반드시 같은 GRIP 표)
      // 화면 좌표 = 스프라이트 좌상단 + (그립 픽셀 + 0.5) × 실제 표시 배율 — 프레임이 바뀌어도 같은 오른손.
      //  (가로 63/210=0.300 · 세로 59/195=0.3026 — dh 반올림 때문에 가로/세로 배율이 아주 조금 다르므로
      //   각각의 실제 배율로 매핑해야 그려진 주먹 픽셀과 힐트 중심이 수학적으로 정확히 0.0px 일치한다)
      const gp = HM.grip[g][hf] || HM.grip[g].idle;
      const gx = bx + (gp[0] + 0.5) * kx, gy = fy + (gp[1] + 0.5) * ky;
      // 🛠️ v3.2.7 — 검끝 지면 클램프(그리기 각도만 보정 · 판정/포즈 값 불변)
      const swLen = SW.gripY * SW.scale;
      const swRaw = h.angle + SW.rot;
      const swAng = swordGroundClamp(swRaw, gx, gy, pivX, groundY, hln * RAD, hsx, hsy, swLen);
      const swTip = _swordTipAt(swAng, gx, gy, pivX, groundY, hln * RAD, hsx, hsy, swLen);
      heroTipDrawn.active = !!sImg; heroTipDrawn.frame = hf; heroTipDrawn.angle = +swAng.toFixed(2); heroTipDrawn.rawAngle = +swRaw.toFixed(2);
      heroTipDrawn.clamped = Math.abs(swAng - swRaw) > 1e-6; heroTipDrawn.tipX = +swTip.x.toFixed(2); heroTipDrawn.tipY = +swTip.y.toFixed(2);
      heroTipDrawn.groundY = groundY; heroTipDrawn.len = +swLen.toFixed(2); heroTipDrawn.gap = +(groundY - swTip.y).toFixed(2);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(swAng * RAD);
      if (sImg) { ctx.drawImage(sImg, -SW.gripX * SW.scale, -SW.gripY * SW.scale, SW.w * SW.scale, SW.h * SW.scale); heroSwordDrawn = true; }
      ctx.restore();

      // ── Step 1f: 손 감싸기 — 검 위에 오른손 주먹·건틀릿 픽셀을 다시 덮는다 ──
      //  히어로를 그린 것과 정확히 같은 사각형 (bx, fy, dw, dh) · 같은 imageSmoothingEnabled=false
      //  매핑이라, 패치 픽셀은 몸통 스프라이트의 주먹 픽셀과 화면에서 1:1 로 겹친다(0.0px 오차).
      //  결과: 자루는 주먹 뒤로 지나가고, 손가락·건틀릿이 힐트를 감싸 쥔 것처럼 읽힌다.
      const hp = handPatch[g][hf] || handPatch[g].idle;
      if (hp) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(hp, bx, fy, dw, dh);
      }
      ctx.restore();
    }

    // 🐉✨ 영웅 HP 바 — 머리 위 가로 바 (최대 HP = Lv 기본 HP × 방어구 HP% × 반지 증폭% · 적 타격/자연 회복 실시간 반영)
    const heroHpDrawn = { hp: 0, maxHp: 0, ratio: 1, x: 0, y: 0, w: 0, h: 0, hurt: 0, color: '#6dff8f', shield: 0, shieldRatio: 0, shieldMax: 0, dr: 0, label: '', labelW: 0, labelL: 0, labelR: 0, labelY: 0 };
    function drawHeroHp(S) {
      const mx = S.heroMaxHp || 0;
      if (!(mx > 0)) { heroHpDrawn.hp = 0; heroHpDrawn.maxHp = 0; return; }
      const hp = clamp(S.heroHp == null ? mx : S.heroHp, 0, mx);
      const ratio = clamp(hp / mx, 0, 1);
      const hx = Math.round(S.hero.x + (S.heroHkx || 0) + holyDashHeroHold(S));
      const w = 46, h = 7, x = Math.round(hx - w / 2), y = groundY - 86;   // 🛠️ v3.2: 적 HP바(이름표 위)와 분리되도록 84→86 · 'HP' 라벨 추가
      const hurtK = clamp((S.heroHurtT || 0) / 0.24, 0, 1);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      // 🛠️ v3.2 — "HP" 라벨 (노란 EXP 바·적 HP바와 구분) — 바 위 왼쪽에 작게
      // 🆕 v3.2.4 — 바 위에 현재/최대 수치를 함께: "HP 293.3K / 293.3K" (바 가운데 정렬 · 한 줄 고정)
      const hpLabel = 'HP ' + fmtHpR(Math.round(hp)) + ' / ' + fmtHpR(Math.round(mx));
      ctx.font = '700 8px "Galmuri11","Jua","Pretendard",sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const hpLw = Math.ceil(ctx.measureText(hpLabel).width);
      const hpLx = Math.round(hx - hpLw / 2);
      const hpLy = Math.round(y - 7);
      ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(8,9,28,0.92)'; ctx.strokeText(hpLabel, hpLx, hpLy);
      ctx.fillStyle = '#c9ffd8'; ctx.fillText(hpLabel, hpLx, hpLy);
      ctx.fillStyle = 'rgba(8,9,28,0.86)';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = '#2a2f5a';
      ctx.fillRect(x, y, w, h);
      const col = ratio > 0.5 ? '#6dff8f' : (ratio > 0.25 ? '#ffd35c' : '#ff6f6f');
      const fw = ratio > 0 ? Math.max(1, Math.round(w * ratio)) : 0;
      if (fw > 0) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, fw, h);
        ctx.fillStyle = 'rgba(255,255,255,0.40)';
        ctx.fillRect(x, y, fw, Math.max(1, Math.round(h * 0.38)));
      }
      // ⑭ 불굴의 보호막 — HP 바 위에 청록 보호막 게이지 + 금빛 테두리
      const shp = Math.max(0, S.shieldHp || 0);
      if (shp > 0.5) {
        const shR = clamp(shp / mx, 0, 1);
        const shW = Math.max(1, Math.round(w * shR));
        ctx.fillStyle = 'rgba(8,20,40,0.85)';
        ctx.fillRect(x - 2, y - 6, w + 4, 4);
        ctx.fillStyle = '#67e8f9';
        ctx.fillRect(x, y - 5, shW, 2);
        ctx.fillStyle = '#e0fcff';
        ctx.fillRect(x, y - 5, shW, 1);
      }
      if (hurtK > 0.02) {
        ctx.globalAlpha = 0.7 * hurtK;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = shp > 0.5 ? 'rgba(165,243,252,0.9)' : 'rgba(255,224,138,0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
      ctx.restore();
      heroHpDrawn.hp = Math.round(hp); heroHpDrawn.maxHp = mx; heroHpDrawn.ratio = +ratio.toFixed(4);
      heroHpDrawn.label = hpLabel; heroHpDrawn.labelW = hpLw; heroHpDrawn.labelL = hpLx; heroHpDrawn.labelR = hpLx + hpLw; heroHpDrawn.labelY = hpLy;
      heroHpDrawn.x = x; heroHpDrawn.y = y; heroHpDrawn.w = w; heroHpDrawn.h = h; heroHpDrawn.hurt = +hurtK.toFixed(3); heroHpDrawn.color = col;
      heroHpDrawn.shield = Math.round(shp); heroHpDrawn.shieldRatio = +(clamp(shp / mx, 0, 1)).toFixed(4); heroHpDrawn.shieldMax = S.shieldMax || 0; heroHpDrawn.dr = +(S.shieldDR || 0).toFixed(1);
    }

    // ── ZIP13~16 ✨ 별빛 가루 성소 96F 골렘 — 현재 모션(enter/walk/attack/switch)의 프레임 이미지 선택 ──
    //   · footY 는 모든 모션 188 고정: 걷기 188 · 공격(feet_bottom_y 187 + 1) · 등장 188 · 변환 188 → 전환 시 1px 튐 0
    //   · 텍스처는 m.id 의 속성(sun/moon/star)에서 고르고, 프레임 인덱스는 m.moIdx(게임 틱 기반 상태기계가 결정)
    const golemDrawn = { id: null, motion: null, idx: -1, frames: 0, im: false, footY: 188, scale: 0, x: 0, y: 0, w: 0, h: 0, contentBottom: 0, groundY: 0, zoom: 1, zcx: 0, zcy: 0, screen: null, clip: null };
    const golemWhiteCache = {};
    const mobs16RimCache = {};   // 🐾🎬 ZIP(25) 프리뷰 제안(모드 1) — 흑요석해골 프레임별 따뜻한 윤곽 실루엣 캐시
    function golemFrameInfo(m, MM) {
      if (!MM || !MM.anim || !m.moMode) return null;
      const mo = m.moMode;
      let list = null, idx = m.moIdx | 0;
      const G = img.golem && img.golem[m.id];
      if (mo === 'switch') {
        list = (img.golemSw && img.golemSw[m.moSwitch]) || null;
      } else if (mo === 'idle' || (mo === 'walk' && m.state === 'idle')) {
        // 🚶✨ ZIP(31) — 전투 교전 대기: anim.idle 4F 숨쉬기(7종) · 없으면 정지 1프레임 walk[0] (숨쉬기는 drawMonsterOne 의 sy 1.00~1.02)
        if (G && G.idle && G.idle.length) list = G.idle;
        else if (G && G.walk && G.walk.length) { list = G.walk; idx = 0; }
      } else {
        const ak = mo === 'enter' ? 'entrance' : mo;   // 등장 모션 모드 'enter' → anim.entrance 8F
        if (G && G[ak]) list = G[ak];
      }
      if (!list || !list.length) return null;
      if (idx < 0) idx = 0; if (idx >= list.length) idx = list.length - 1;
      return { list: list, idx: idx, im: list[idx], key: MM.name + '|' + mo + '|' + m.moSwitch + '|' + idx, motion: mo };
    }
    function golemWhiteOf(key, im, w, h) {
      if (golemWhiteCache[key]) return golemWhiteCache[key];
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const c2 = cv.getContext('2d'); c2.imageSmoothingEnabled = false;
      c2.drawImage(im, 0, 0, w, h);
      c2.globalCompositeOperation = 'source-in'; c2.fillStyle = '#ffffff'; c2.fillRect(0, 0, w, h);
      golemWhiteCache[key] = cv; return cv;
    }
    // 검증용 — 마지막으로 그린 보스(살아있는 중) 프레임의 불투명 픽셀(알파>24) bbox 기록
    const monDrawn = { id: null, boss: false, state: null, moMode: null, moIdx: -1, scale: 0, x: 0, kx: 0, ky: 0, world: null, screen: null, clip: null, view: null, zoom: 1, contentW: 0, contentH: 0, groundY: 0, footWorldY: 0, footScreenY: 0, draws: 0 };
    const alphaBoxCache = new WeakMap();
    function alphaBoxOf(im) {
      if (!im || !im.naturalWidth) return null;
      if (alphaBoxCache.has(im)) return alphaBoxCache.get(im);
      const w0 = im.naturalWidth, h0 = im.naturalHeight;
      const cv = document.createElement('canvas'); cv.width = w0; cv.height = h0;
      const c2 = cv.getContext('2d'); c2.imageSmoothingEnabled = false; c2.drawImage(im, 0, 0);
      const d = c2.getImageData(0, 0, w0, h0).data;
      let l = w0, t = h0, r = -1, b = -1;
      for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) { if (d[(y * w0 + x) * 4 + 3] > 24) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; } }
      const o = r < 0 ? null : { l: l, t: t, r: r, b: b };
      alphaBoxCache.set(im, o);
      return o;
    }
    // 🎬🔥 ZIP(30) 등장 연출(entrance 8F) 합집합 내용 bbox — 카메라 전신 프레이밍용 (프레임별 흔들림 없는 8장 전체 union)
    const entranceUnionCache = {};
    function entranceUnionBox(m) {
      if (!m || !m.def || !m.def.entrance) return null;
      const id = m.id;
      if (entranceUnionCache[id] !== undefined) return entranceUnionCache[id];
      const list = (img.golem && img.golem[id] && img.golem[id].entrance) || [];
      let l = 1e9, t = 1e9, r = -1, b = -1;
      for (let i = 0; i < list.length; i++) {
        const ab = alphaBoxOf(list[i]); if (!ab) continue;
        if (ab.l < l) l = ab.l; if (ab.t < t) t = ab.t; if (ab.r > r) r = ab.r; if (ab.b > b) b = ab.b;
      }
      const o = r < 0 ? null : { l: l, t: t, r: r, b: b };
      entranceUnionCache[id] = o;
      return o;
    }
    // 검증용 — 마지막 render 의 등장 연출 카메라(창·줌·피벗)
    const introDrawn = { on: false, kind: null, zoom: 1, zMax: 1, zcx: 0, zcy: 0, midS: 0, dim: 0, win: null, bodyW: 0, bodyH: 0, cx: 0, cL: 0, cR: 0, cTopW: 0, cBotW: 0, phase: null };
    let curCam = { z: 1, cx: 0, cy: 0 };

    // ── 🐉☠️ ZIP(27) 보스 사망 모션 — death_1..6 [200,260,300,240,380,1000]ms 재생 + 마지막 프레임 유지 뒤 0.30s 페이드아웃 ──
    //  · def.death 가 있는 몬스터(보스 13종)가 state 'dying' 이면 단순 기울어짐/축소 대신 death 프레임을 같은 footY 기준선에 그린다
    //  · 1× === 2×: dyingT(고정 1/60 틱 누적)만 사용 · 난수 없음
    const deathDrawn = { id: null, idx: -1, frames: 0, elapsed: 0, alpha: 1, x: 0, groundY: 0, footWorldY: 0, footScreenY: 0, ky: 0,
      scale: 0, boss: false, w: 0, h: 0, total: 0, fade: 0, screen: null, clip: null, view: null, draws: 0, last: null };
    const vfxKDrawn = { last: null, maxK: 0, log: [] };
    function deathAnimOf(m) {
      if (!m || m.state !== 'dying' || !m.def || !m.def.death) return null;
      const list = img.death && img.death[m.id];
      if (!list || !list.length) return null;
      return list;
    }
    function deathFrameAt(m, durs) {
      const t = Math.max(0, m.dyingT || 0);
      let acc = 0, idx = durs.length - 1;
      for (let i = 0; i < durs.length; i++) {
        if (t < acc + durs[i] / 1000) { idx = i; break; }
        acc += durs[i] / 1000;
      }
      return idx;
    }
    function drawDeathFrame(m, list, MM, time) {
      const C = window.V2Combat.CFG;
      const MS = m.scale;
      const dd = MM.death || {};
      const durs = dd.durs || [200, 260, 300, 240, 380, 1000];
      const idx = Math.min(list.length - 1, deathFrameAt(m, durs));
      const im = list[idx] || list[list.length - 1];
      let total = 0; for (let i = 0; i < durs.length; i++) total += durs[i] / 1000;
      const fade = (dd.fadeMs != null ? dd.fadeMs : (C.BOSS_DEATH_FADE != null ? C.BOSS_DEATH_FADE : 0.30) * 1000) / 1000;
      const t = Math.max(0, m.dyingT || 0);
      let alpha = 1;
      if (t > total) alpha = Math.max(0, 1 - (t - total) / Math.max(1e-3, fade));
      const dw = Math.round(MM.w * MS), dh = Math.round(MM.h * MS);
      const mxx = m.x + (m.kx || 0);
      const gy = groundY - (m.ky || 0);
      // 접지 그림자 — 페이드아웃과 함께 옅어진다
      const cw = (MM.bbox ? (MM.bbox[2] - MM.bbox[0] + 1) * MS : dw);
      const shRx = Math.max(7, cw * 0.38), shRy = Math.max(2, shRx * 0.28);
      ellipse(mxx, groundY + 2, shRx, shRy, 0.40 * alpha);
      if (alpha > 0.005) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(mxx), Math.round(gy));
        const dx = -MM.anchorX * MS, dy = -MM.footY * MS;
        ctx.drawImage(im, dx, dy, dw, dh);
        ctx.restore();
      }
      // 검증 기록 — 실제 그린 사망 프레임 · 발바닥 기준선(footY 행 = 지면 − ky) · 화면 좌표
      const cam = curCam, zz = cam.z, ccx = cam.cx, ccy = cam.cy;
      const wl = mxx + (-MM.anchorX * MS), wt = gy + (-MM.footY * MS), wr = wl + dw, wb = wt + dh;
      const sxL = ccx + (wl - ccx) * zz, sxR = ccx + (wr - ccx) * zz, syT = ccy + (wt - ccy) * zz, syB = ccy + (wb - ccy) * zz;
      const feetW = gy;
      const feetS = ccy + (feetW - ccy) * zz;
      deathDrawn.id = m.id; deathDrawn.idx = idx; deathDrawn.frames = list.length; deathDrawn.elapsed = +t.toFixed(3);
      deathDrawn.alpha = +alpha.toFixed(3); deathDrawn.x = +mxx.toFixed(2); deathDrawn.groundY = +groundY.toFixed(2);
      deathDrawn.footWorldY = +feetW.toFixed(2); deathDrawn.footScreenY = +feetS.toFixed(2); deathDrawn.ky = +(m.ky || 0).toFixed(3);
      deathDrawn.scale = +MS.toFixed(4); deathDrawn.boss = !!m.boss; deathDrawn.w = dw; deathDrawn.h = dh;
      deathDrawn.total = +total.toFixed(3); deathDrawn.fade = +fade.toFixed(3);
      deathDrawn.screen = { l: +sxL.toFixed(2), t: +syT.toFixed(2), r: +sxR.toFixed(2), b: +syB.toFixed(2) };
      deathDrawn.clip = { l: +Math.max(0, -sxL).toFixed(2), t: +Math.max(0, -syT).toFixed(2), r: +Math.max(0, sxR - W).toFixed(2), b: +Math.max(0, syB - H).toFixed(2) };
      // 불투명 픽셀(알파>24) 실제 내용 bbox — 스프라이트 여백을 뺀 진짜 잘림 실측
      const ab = alphaBoxOf(im);
      if (ab) {
        const imW = im.naturalWidth || MM.w, imH = im.naturalHeight || MM.h;
        const kx = dw / imW, ky2 = dh / imH;
        const cx0 = mxx + (-MM.anchorX * MS + ab.l * kx), cx1 = mxx + (-MM.anchorX * MS + (ab.r + 1) * kx);
        const cy0 = gy + (-MM.footY * MS + ab.t * ky2), cy1 = gy + (-MM.footY * MS + (ab.b + 1) * ky2);
        const dsxl = ccx + (cx0 - ccx) * zz, dsxr = ccx + (cx1 - ccx) * zz, dsyt = ccy + (cy0 - ccy) * zz, dsyb = ccy + (cy1 - ccy) * zz;
        deathDrawn.content = { world: { l: +cx0.toFixed(2), t: +cy0.toFixed(2), r: +cx1.toFixed(2), b: +cy1.toFixed(2) },
          screen: { l: +dsxl.toFixed(2), t: +dsyt.toFixed(2), r: +dsxr.toFixed(2), b: +dsyb.toFixed(2) },
          clip: { l: +Math.max(0, -dsxl).toFixed(2), t: +Math.max(0, -dsyt).toFixed(2), r: +Math.max(0, dsxr - W).toFixed(2), b: +Math.max(0, dsyb - H).toFixed(2) } };
      }
      deathDrawn.view = { w: W, h: H };
      deathDrawn.draws = (deathDrawn.draws || 0) + 1;
      deathDrawn.last = { id: m.id, idx: idx, t: +t.toFixed(3), alpha: +alpha.toFixed(3), footScreenY: +feetS.toFixed(2) };
    }

    // 몬스터 몸통(투명 여백을 뺀 내용)의 화면 좌표 — 그림자·이름표·체력바·타격 이펙트가 같은 기준을 쓴다.
    function monMetrics(m) {
      const d = m.def, s = m.scale, b = d.bbox;
      const cw = (b[2] - b[0] + 1) * s, ch = (b[3] - b[1] + 1) * s;
      const top = groundY - (d.footY - b[1]) * s;
      const bottom = groundY;
      return { cw: cw, ch: ch, top: top, bottom: bottom, cx: m.x + (m.kx || 0), cy: (top + bottom) / 2 };
    }

    // 일반 몬스터 이름표·체력바 배치 — drawMonsterName 과 타격 숫자 위치(onEvents)가 같은 식을 쓴다
    function labelLayout(m, topY, cw, ch, x) {
      const mx = (x != null ? x : m.x);
      const fs = Math.max(10, Math.min(13, Math.round(ch * 0.3)));
      const nx = Math.round(mx), ny = Math.round(topY - 18 - fs * 0.55);          // 이름표 중심 y — v3.2: 데미지 숫자와 겹침 최소화 위해 높임
      const bw = Math.max(24, Math.min(64, Math.round(cw * 0.95)));
      const bh = Math.max(3, Math.round(bw * 0.12));
      const by = Math.round(ny - fs * 0.55 - 5 - bh);                            // 체력 바 위쪽 y
      return { fs: fs, nx: nx, ny: ny, bw: bw, bh: bh, bx: Math.round(mx - bw / 2), by: by };
    }

    // 일반 몬스터 머리 위: 한글 이름표(작게) + 피격된 뒤에만 체력 바. 보스는 상단 #bossHud 가 대신한다.
    function drawMonsterName(m, topY, cw, ch, x) {
      const L = labelLayout(m, topY, cw, ch, x);
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.font = '700 ' + L.fs + 'px "Galmuri11","Jua","Pretendard",sans-serif';
      ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(8,9,28,0.92)';
      ctx.strokeText(m.name, L.nx, L.ny);
      ctx.fillStyle = 'rgba(255,248,232,0.96)';
      ctx.fillText(m.name, L.nx, L.ny);
      ctx.restore();

      if (m.hp < m.maxHp) {
        ctx.fillStyle = 'rgba(8,9,28,0.84)';
        ctx.fillRect(L.bx - 1, L.by - 1, L.bw + 2, L.bh + 2);
        ctx.fillStyle = '#3a3f7a';
        ctx.fillRect(L.bx, L.by, L.bw, L.bh);
        const ratio = clamp(m.hp / m.maxHp, 0, 1);
        ctx.fillStyle = ratio > 0.35 ? '#ffd35c' : '#ff6f6f';
        ctx.fillRect(L.bx, L.by, Math.max(1, Math.round(L.bw * ratio)), L.bh);
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.fillRect(L.bx, L.by, Math.max(1, Math.round(L.bw * ratio)), Math.max(1, Math.round(L.bh * 0.4)));
      }
    }

    function drawMonsterOne(m, time, isFront) {
      if (!m) return;
      const MM = window.V2M.monsters[m.id] || m.def;
      const C = window.V2Combat.CFG;
      // 🐉☠️ ZIP(27) 사망 모션 보유(보스 13종) + dying — death_1..6 프레임으로 교체(같은 발바닥 footY 기준선)
      const dList = deathAnimOf(m);
      if (dList) { drawDeathFrame(m, dList, MM, time); return; }
      const gfr = golemFrameInfo(m, MM);        // ✨ 96F 골렘 — 현재 모션·프레임 (없으면 기존 정지 스프라이트)
      const im = gfr ? gfr.im : img.mon[m.id], wm = gfr ? null : whiteMon[m.id];
      if (!im) return;
      const MS = m.scale;
      const dw = Math.round(MM.w * MS), dh = Math.round(MM.h * MS);
      const mt = monMetrics(m);
      const cw = mt.cw, ch = mt.ch;
      // 박쥐: 지면 위 12px 를 사인 곡선으로 살랑살랑 떠다닌다 (그림자는 지면에 그대로)
      const hover = MM.hover ? (MM.hover - Math.sin(time * 2.6) * 2.0) : 0;
      let bob = 0, sx = 1, sy = 1, alpha = 1, white = 0, dxShake = 0;
      // 96F 골렘은 프레임 자체가 걷기/숨쉬기 모션 — 기존 idle/walk bob 을 0 으로 해 발바닥 기준선(y=188)을 groundY 에 0px 고정
      if (!gfr) {
        if (m.state === 'walk') bob = -Math.abs(Math.sin(m.walkT * 7.2)) * Math.max(1.1, ch * 0.045);
        else if (m.state === 'idle') bob = -(Math.sin(m.idleT * 2.6) + 1) * 0.5 * Math.max(1.0, ch * 0.02);
      }
      // 🛠️ v3.1 — 가벼운 걷기 바운스(발딛을 때 살짝 눌렸다 튀는 스쿼시) + 공격 런지(앞으로 쿵) + 보스 도착 포효(부풀림)
      let lungeDx = 0, roarSc = 1;
      if (!gfr && m.state === 'walk') { const wb = Math.abs(Math.sin(m.walkT * 7.2)); sy *= 1 - 0.045 * (1 - wb); sx *= 1 + 0.03 * (1 - wb); }
      if (m.lungeT > 0) { const lk = 1 - m.lungeT / 0.26; lungeDx = Math.sin(Math.PI * Math.min(1, lk * 1.35)) * (m.boss ? 16 : 9); }
      if (m.roarT > 0) { const rk = 1 - m.roarT / 0.55; roarSc = 1 + 0.07 * Math.sin(Math.PI * rk) * (1 - rk * 0.3); }
      // 🚶✨ ZIP(31) — anim.idle 4F 가 없는 보스(슬라임 킹·늑대 왕·드래곤·서리 드래곤)는 전투 대기(state idle · 정지 1프레임)에서
      //   y 스케일 1.00~1.02 미세 숨쉬기 (발바닥 피벗 · 고정틱 moT 만 사용 → 1× === 2× · 머리 위로 2% 만큼만 올라옴)
      const idleListB = (gfr && img.golem && img.golem[m.id] && img.golem[m.id].idle) || null;
      const breathOn = !!(gfr && m.boss && m.state === 'idle' && m.moMode === 'walk' && !(idleListB && idleListB.length));
      if (breathOn) {
        const bper = (MM.durs && MM.durs.breath) || 1.6;
        const bph = ((m.moT || 0) % bper) / bper;
        sy = 1 + 0.02 * (0.5 - 0.5 * Math.cos(bph * Math.PI * 2));
      }
      if (m.hurtT > 0) dxShake = Math.sin(m.hurtT * 62) * Math.max(2.0, cw * 0.045) * (m.hurtT / 0.17);
      if (m.state === 'dying') {
        const t = clamp(m.dyingT / C.DEATH_T, 0, 1);
        const k = 1 + 0.42 * easeOutCubic(t);
        sx = k; sy = k; alpha = 1 - t * t; white = Math.max(0, 1 - t * 5.2) * 0.28;   /* v3: 죽음 흰 실루엣 0.155s → 0.065s · 0.28 알파 */
      }

      // 접지 그림자 — 몸통 폭에 비례 (박쥐는 떠 있어서 작고 옅게)
      const shRx = Math.max(7, cw * 0.38 * sx) * (MM.hover ? 0.72 : 1);
      const shRy = Math.max(2, shRx * 0.28);
      const mxx = m.x + (m.kx || 0);   // v3 넉백 스프링 오프셋
      ellipse(mxx, groundY + 2, shRx, shRy, (MM.hover ? 0.30 : 0.40) * alpha);

      // 🐉✨ 테마 대표 보스 — 어두운 배경 위에서도 실루엣이 또렷하게 보이도록 은은한 테마색 백라이트 (96F 골렘은 자체 오라)
      if (gfr && m.boss && m.theme && !m.elem) {
        const TC = m.theme === 'forest' ? [150, 240, 130] : m.theme === 'snow' ? [160, 220, 255] : m.theme === 'volcano' ? [255, 150, 70] : [170, 180, 255];
        const by0 = groundY - ch * 0.48, br = ch * (0.80 + 0.04 * Math.sin(time * 2.6));
        const bg = ctx.createRadialGradient(mxx, by0, ch * 0.10, mxx, by0, br);
        bg.addColorStop(0, 'rgba(' + TC[0] + ',' + TC[1] + ',' + TC[2] + ',0.20)');
        bg.addColorStop(0.55, 'rgba(' + TC[0] + ',' + TC[1] + ',' + TC[2] + ',0.08)');
        bg.addColorStop(1, 'rgba(' + TC[0] + ',' + TC[1] + ',' + TC[2] + ',0)');
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = bg; ctx.fillRect(mxx - br, by0 - br, br * 2, br * 2); ctx.restore();
      }

      // 🐾🎬 ZIP(25) 프리뷰 제안 (BEFORE/AFTER 비교 전용 · 원본 PNG 무변경) — 화산 흑요석해골(volcano_skeleton)이 어두운 화산 배경에 묻히는 문제
      //   · window.__MOBS16_GLOW: 0 = 끄기(BEFORE · 라이브와 동일) · 1 = 약한 발광 + 가는 따뜻한 윤곽(기본 제안) · 2 = 약한 발광만
      //   · 배포 전 제안일 뿐 — 채택하지 않으면 이 블록과 아래 rim 블록만 빼면 라이브와 완전히 같다
      const MOBS16_GLOW = (window.__MOBS16_GLOW == null) ? 1 : (window.__MOBS16_GLOW | 0);
      const mobs16GlowOn = (MOBS16_GLOW > 0 && gfr && !m.boss && m.id === 'volcano_skeleton');
      if (mobs16GlowOn) {
        const byS = groundY - ch * 0.50, brS = ch * (0.80 + 0.03 * Math.sin(time * 2.8));
        const bgS = ctx.createRadialGradient(mxx, byS, ch * 0.05, mxx, byS, brS);
        bgS.addColorStop(0, 'rgba(255,150,70,' + (MOBS16_GLOW === 2 ? 0.30 : 0.20) + ')');
        bgS.addColorStop(0.52, 'rgba(255,120,50,' + (MOBS16_GLOW === 2 ? 0.13 : 0.085) + ')');
        bgS.addColorStop(1, 'rgba(255,90,40,0)');
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = bgS; ctx.fillRect(mxx - brS, byS - brS, brS * 2, brS * 2); ctx.restore();
      }

      // ✨ ZIP(11) 별빛 가루 수호자 — 몸 뒤로 촕백/금붏 오라 (숨쉬는 펄스 · 구간이 오를수록 금붏이 짙어진다)
      if (MM.aura === 'dust') {
        const gh = ch, axA = mxx, ayA = groundY - gh * 0.50, phN = Math.max(1, m.auraPhase || 1);
        const pl = 0.74 + 0.26 * Math.sin(time * 4.4);
        const rrA = gh * (0.74 + 0.05 * pl);
        // ☀️🌙⭐ 골렘 속성별 오라 색 (태양 금붏 · 달 은청 · 별 청록/보라)
        const EL = m.elem || MM.elem || null;
        const AUR = EL === 'sun' ? { r1: 255, g1: 214, b1: 120, r2: 255, g2: 150, b2: 60 }
          : EL === 'moon' ? { r1: 220, g1: 234, b1: 255, r2: 150, g2: 186, b2: 255 }
          : EL === 'star' ? { r1: 140, g1: 240, b1: 255, r2: 170, g2: 130, b2: 255 }
          : { r1: 150, g1: 238, b1: 255, r2: 110, g2: 190, b2: 255 };
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g1 = ctx.createRadialGradient(axA, ayA, gh * 0.14, axA, ayA, rrA);
        g1.addColorStop(0, 'rgba(' + AUR.r1 + ', ' + AUR.g1 + ', ' + AUR.b1 + ', ' + (0.30 * pl).toFixed(3) + ')');
        g1.addColorStop(0.52, 'rgba(' + AUR.r2 + ', ' + AUR.g2 + ', ' + AUR.b2 + ', ' + (0.12 * pl).toFixed(3) + ')');
        g1.addColorStop(1, 'rgba(80, 120, 255, 0)');
        ctx.fillStyle = g1;
        ctx.fillRect(axA - rrA, ayA - rrA, rrA * 2, rrA * 2);
        const goldA = Math.min(0.26, 0.07 + 0.035 * (phN - 1));
        const g2 = ctx.createRadialGradient(axA, ayA + gh * 0.06, gh * 0.05, axA, ayA + gh * 0.06, gh * 0.54);
        g2.addColorStop(0, 'rgba(' + AUR.r1 + ', ' + AUR.g1 + ', ' + AUR.b1 + ', ' + (goldA * pl).toFixed(3) + ')');
        g2.addColorStop(0.6, 'rgba(' + AUR.r2 + ', ' + AUR.g2 + ', ' + AUR.b2 + ', ' + (goldA * 0.45).toFixed(3) + ')');
        g2.addColorStop(1, 'rgba(255, 180, 60, 0)');
        ctx.fillStyle = g2;
        ctx.fillRect(axA - rrA, ayA - rrA, rrA * 2, rrA * 2);
        ctx.restore();
      }

      // ✨ 96F 골렘 — attack_4(idx 3) 주먹 충전 프레임: 가슴/주먹에 묵직한 속성 글로우 (미세 펄스) · m.elem 이 있는 골렘 전용
      // ZIP(24) 2026-12-28: 성소 96F 골렘(MM.aura==='dust') 전용으로 한정 — ZIP(24) 던전 보스 4종(elem sun/moon/star)도
      //   이제 gfr 모션 몬스터가 되므로, 이 가드가 없으면 공격 idx 3 에서 골렘 글로우가 엉뚱하게 터진다.
      if (gfr && gfr.motion === 'attack' && gfr.idx === 3 && m.elem && MM.aura === 'dust') {
        const ELC = m.elem === 'moon' ? [220, 234, 255] : m.elem === 'star' ? [150, 240, 255] : [255, 214, 120];
        const gx0 = mxx - ch * 0.16, gy0 = groundY - ch * 0.56;
        const gr = ch * (0.46 + 0.08 * Math.sin(time * 34));
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const cg = ctx.createRadialGradient(gx0, gy0, 2, gx0, gy0, gr);
        cg.addColorStop(0, 'rgba(' + ELC[0] + ',' + ELC[1] + ',' + ELC[2] + ',0.50)');
        cg.addColorStop(0.45, 'rgba(' + ELC[0] + ',' + ELC[1] + ',' + ELC[2] + ',0.20)');
        cg.addColorStop(1, 'rgba(' + ELC[0] + ',' + ELC[1] + ',' + ELC[2] + ',0)');
        ctx.fillStyle = cg; ctx.fillRect(gx0 - gr, gy0 - gr, gr * 2, gr * 2);
        ctx.restore();
      }

      // 🛠️ v3.1 보스 도착 포효 — 발밑에서 퍼지는 굵은 충격파 링 2겹 + 머리 위 포효 기침
      if (m.roarT > 0) {
        const rk0 = 1 - m.roarT / 0.55;
        const rr0 = (m.boss ? 46 : 26) * (0.5 + 1.1 * easeOutCubic(Math.min(1, rk0 * 1.2)));
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        skRing(mxx, groundY - 1, rr0, rr0 * 0.30, '255,236,170', Math.max(0, 1 - rk0) * 0.85, 3.0);
        skRing(mxx, groundY - 1, rr0 * 0.62, rr0 * 0.19, '255,255,255', Math.max(0, 1 - rk0) * 0.55, 1.8);
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      const gy = groundY - (m.ky || 0);
      ctx.translate(Math.round(mxx) + Math.round(lungeDx), Math.round(gy));   // 수직 넉백 홉(별빛 심판) · v3.1 공격 런지 전진 — 그림자는 지면에 그대로
      const esq = m.sqx || 0;                                              // JUICE MAX — 탄성 스쿼시-스트레치 리코일 (발바닥 피벗)
      ctx.scale(sx * (1 + esq) * roarSc, sy * (1 - esq * 0.86) * roarSc);
      const dx = -MM.anchorX * MS + dxShake, dy = -MM.footY * MS + bob - hover;
      // 🐾🎬 ZIP(25) 프리뷰 제안 모드 1 — 현재 프레임의 흰 실루엣을 따뜻한 색으로 물들여 가는 윤곽(0.5px)만 얹는다
      if (mobs16GlowOn && MOBS16_GLOW === 1) {
        const rimKey = gfr.key + '|rim';
        if (!mobs16RimCache[rimKey]) {
          const rc = document.createElement('canvas'); rc.width = MM.w; rc.height = MM.h;
          const r2d = rc.getContext('2d'); r2d.imageSmoothingEnabled = false;
          r2d.drawImage(gfr.im, 0, 0, MM.w, MM.h);
          r2d.globalCompositeOperation = 'source-in'; r2d.fillStyle = '#ffb066'; r2d.fillRect(0, 0, MM.w, MM.h);
          mobs16RimCache[rimKey] = rc;
        }
        const rimIm = mobs16RimCache[rimKey];
        ctx.globalAlpha = alpha * 0.48;
        for (let ri = 0; ri < 8; ri++) {
          const ra = ri * Math.PI / 4;
          ctx.drawImage(rimIm, dx + Math.cos(ra) * 0.5, dy + Math.sin(ra) * 0.5, dw, dh);
        }
        ctx.globalAlpha = alpha;
      }
      ctx.drawImage(im, dx, dy, dw, dh);
      // 검증 기록 — 보스가 실제로 그린 프레임의 불투명 픽셀 bbox (화면 좌표 · 잘림 · 발바닥선)
      if (m.boss) {
        const ab = alphaBoxOf(im);
        if (ab) {
          const imW = im.naturalWidth || MM.w, imH = im.naturalHeight || MM.h;
          const kx = dw / imW, ky2 = dh / imH;
          const csx0 = dx + ab.l * kx, csx1 = dx + (ab.r + 1) * kx, csy0 = dy + ab.t * ky2, csy1 = dy + (ab.b + 1) * ky2;
          const sxk = sx * (1 + esq), syk = sy * (1 - esq * 0.86);
          const wx0 = mxx + csx0 * sxk, wx1 = mxx + csx1 * sxk, wy0 = gy + csy0 * syk, wy1 = gy + csy1 * syk;
          const cam2 = curCam, zz = cam2.z, ccx = cam2.cx, ccy = cam2.cy;
          const sxl = ccx + (wx0 - ccx) * zz, sxr = ccx + (wx1 - ccx) * zz, syt = ccy + (wy0 - ccy) * zz, syb = ccy + (wy1 - ccy) * zz;
          monDrawn.id = m.id; monDrawn.boss = true; monDrawn.state = m.state; monDrawn.moMode = m.moMode || null; monDrawn.moIdx = m.moIdx == null ? -1 : (m.moIdx | 0);
          monDrawn.sy = +sy.toFixed(4); monDrawn.breath = breathOn; monDrawn.idleFrames = idleListB ? idleListB.length : 0;
          monDrawn.scale = +MS.toFixed(4); monDrawn.x = +mxx.toFixed(2); monDrawn.kx = +(m.kx || 0).toFixed(2); monDrawn.ky = +(m.ky || 0).toFixed(2);
          monDrawn.world = { l: +wx0.toFixed(2), t: +wy0.toFixed(2), r: +wx1.toFixed(2), b: +wy1.toFixed(2) };
          monDrawn.screen = { l: +sxl.toFixed(2), t: +syt.toFixed(2), r: +sxr.toFixed(2), b: +syb.toFixed(2) };
          monDrawn.clip = { l: +Math.max(0, -sxl).toFixed(2), t: +Math.max(0, -syt).toFixed(2), r: +Math.max(0, sxr - W).toFixed(2), b: +Math.max(0, syb - H).toFixed(2) };
          monDrawn.groundY = +groundY.toFixed(2); monDrawn.footWorldY = +gy.toFixed(2); monDrawn.footScreenY = +(ccy + (gy - ccy) * zz).toFixed(2);
          monDrawn.view = { w: W, h: H }; monDrawn.zoom = +zz.toFixed(4);
          monDrawn.contentW = +(sxr - sxl).toFixed(2); monDrawn.contentH = +(syb - syt).toFixed(2);
          monDrawn.draws = (monDrawn.draws || 0) + 1;
        }
      }
      // JUICE MAX — 크리스프 2프레임 히트 플래시 실루엣 (0.55α · fk² 감쇠 → 2프레임 반짝 후 소멸 · 윤곽 유지)
      const JV = (C.V3 && C.V3.JUICE) || null;
      const fk = m.flash > 0 ? clamp(m.flash / ((JV && JV.FLASH_T) || 0.036), 0, 1) : 0;
      const flashA = fk > 0 ? Math.min(1, fk * fk * (m.flashA != null ? m.flashA : 0.55)) : 0;
      if (flashA > monFlashPeak) monFlashPeak = flashA;
      const wf = Math.max(flashA, white);
      const wmUse = gfr ? golemWhiteOf(gfr.key, gfr.im, MM.w, MM.h) : wm;
      if (wf > 0.03 && wmUse) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * wf;
        ctx.drawImage(wmUse, dx, dy, dw, dh);
      }
      ctx.restore();
      // 검증 기록 — 마지막으로 실제 그린 골렘 프레임/기준선/화면 좌표(줌 반영) · 잘림 0 확인용
      if (gfr) {
        const cam = curCam, zz = cam.z, ccx = cam.cx, ccy = cam.cy;
        const wl = mxx + dx, wt = (groundY - (m.ky || 0)) + dy, wr = wl + dw, wb = wt + dh;
        const sxL = ccx + (wl - ccx) * zz, sxR = ccx + (wr - ccx) * zz, syT = ccy + (wt - ccy) * zz, syB = ccy + (wb - ccy) * zz;
        const feetW = (groundY - (m.ky || 0)) + dy + MM.footY * MS;
        const feetS = ccy + (feetW - ccy) * zz;
        golemDrawn.id = m.id; golemDrawn.motion = gfr.motion; golemDrawn.idx = gfr.idx; golemDrawn.frames = gfr.list.length; golemDrawn.im = true;
        golemDrawn.sy = +sy.toFixed(4); golemDrawn.breath = breathOn;
        golemDrawn.footY = MM.footY; golemDrawn.scale = MS; golemDrawn.x = +mxx.toFixed(2); golemDrawn.y = groundY - (m.ky || 0); golemDrawn.w = dw; golemDrawn.h = dh;
        golemDrawn.groundY = groundY; golemDrawn.bob = +bob.toFixed(3); golemDrawn.ky = +(m.ky || 0).toFixed(3);
        golemDrawn.zoom = +zz.toFixed(4); golemDrawn.zcx = +ccx.toFixed(1); golemDrawn.zcy = +ccy.toFixed(1);
        golemDrawn.feetWorldY = +feetW.toFixed(3); golemDrawn.feetErrWorld = +(feetW - groundY).toFixed(3);
        golemDrawn.feetScreenY = +feetS.toFixed(2);
        golemDrawn.world = { l: +wl.toFixed(2), t: +wt.toFixed(2), r: +wr.toFixed(2), b: +wb.toFixed(2) };
        golemDrawn.screen = { l: +sxL.toFixed(2), t: +syT.toFixed(2), r: +sxR.toFixed(2), b: +syB.toFixed(2) };
        golemDrawn.clip = { l: +Math.max(0, -sxL).toFixed(2), t: +Math.max(0, -syT).toFixed(2), r: +Math.max(0, sxR - W).toFixed(2), b: +Math.max(0, syB - H).toFixed(2) };
        golemDrawn.view = { w: W, h: H };
      }

      // 일반 몬스터: 가로 줄의 맨 앞 몬스터만 한글 이름표(작게) + 피격된 뒤에만 체력 바. 보스는 상단 #bossHud 가 대신한다.
      //  (22마리 줄에서 모든 머리 위에 이름을 띄우면 글자가 서로 겹쳐 지저분해진다 — 맨 앞 하나만 깔끔하게)
      if (m.state !== 'dying' && !m.boss && (isFront !== false)) {
        const topY = mt.top + bob - hover;
        drawMonsterName(m, topY, cw, ch, mxx);
      }
    }

    // Step 2b: 가로 일렬 몬스터들 — 사라지는 연출(dying) → 살아 있는 줄은 뒤쪽(오른쪽)부터 → 맨 앞이 가장 위
    function drawMonsters(S, time) {
      if (S.dying) for (let i = 0; i < S.dying.length; i++) drawMonsterOne(S.dying[i], time, false);
      const list = S.monsters || (S.monster ? [S.monster] : []);
      for (let i = list.length - 1; i >= 0; i--) drawMonsterOne(list[i], time, i === 0);
    }

    // ───────────────────────── 그리기 헬퍼 (device px) ─────────────────────────
    function needle(c, x, y, dx, dy, len, wMax) {
      const nx = -dy, ny = dx, N = 12;
      c.beginPath();
      for (let i = 0; i <= N; i++) {
        const s = -1 + 2 * i / N;
        const w = wMax * Math.pow(Math.max(0, 1 - Math.abs(s)), 0.62);
        const px = x + dx * len * 0.5 * s + nx * w, py = y + dy * len * 0.5 * s + ny * w;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      for (let i = N; i >= 0; i--) {
        const s = -1 + 2 * i / N;
        const w = wMax * Math.pow(Math.max(0, 1 - Math.abs(s)), 0.62);
        const px = x + dx * len * 0.5 * s - nx * w, py = y + dy * len * 0.5 * s - ny * w;
        c.lineTo(px, py);
      }
      c.closePath();
    }
    // ── v6 슬레이어식 베기 아크 헬퍼 (CSS px) ──
    //  2차 베지어(p0→c→p1) 위 점·단위 노멀을 s0..s1 구간에서 N+1개 — [x, y, nx, ny, q]
    function slashArcPts(p0, c, p1, s0, s1, N) {
      const pts = [];
      for (let i = 0; i <= N; i++) {
        const q = i / N;
        const s = s0 + (s1 - s0) * q;
        const u = 1 - s;
        const x = u * u * p0[0] + 2 * u * s * c[0] + s * s * p1[0];
        const y = u * u * p0[1] + 2 * u * s * c[1] + s * s * p1[1];
        const dx = 2 * u * (c[0] - p0[0]) + 2 * s * (p1[0] - c[0]);
        const dy = 2 * u * (c[1] - p0[1]) + 2 * s * (p1[1] - c[1]);
        const L = Math.hypot(dx, dy) || 1;
        pts.push([x, y, dy / L, -dx / L, q]);
      }
      return pts;
    }
    //  곡선을 따라 두께가 양 끝 0 으로 뾰족하게 테이퍼드는 밴드(초승달) 채움 ·
    //   hw(q) = wMax·0.5·k·sin(πq)^pow — q 는 '지금 그리는 구간' 기준이라 앞 부분만 그릴 때도 양 끝이 뾰족하다.
    function slashBandFill(pts, wMax, k, color, alpha, pow) {
      const n = pts.length;
      ctx.beginPath();
      for (let pass = 0; pass < 2; pass++) {
        for (let ii = 0; ii < n; ii++) {
          const i = pass === 0 ? ii : (n - 1 - ii);
          const p = pts[i];
          const hw = wMax * 0.5 * k * Math.pow(Math.max(0, Math.sin(Math.PI * p[4])), pow);
          const sgn = pass === 0 ? 1 : -1;
          const x = (p[0] + p[2] * hw * sgn) * DPR, y = (p[1] + p[3] * hw * sgn) * DPR;
          if (pass === 0 && ii === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
      }
      ctx.closePath();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fill();
    }
    // ── v7 순백 초승달 대원호 헬퍼 (CSS px → DPR 곱해서 device px 로 그림 · source-over) ──
    //  타원 호 위 점열 — [x, y, 바깥 노멀 nx, ny, q] (q = 0..1 구간 비율)
    function cresArcPts(sh, hx, s0, s1, N, sc) {
      const pts = [];
      const rot = (sh.rot || 0) * RAD, cr = Math.cos(rot), sr = Math.sin(rot);
      const rx = sh.rx * sc, ry = sh.ry * sc;
      const ox = hx + sh.cx * sc, oy = groundY + sh.cy * sc;
      for (let i = 0; i <= N; i++) {
        const q = i / N;
        const s = s0 + (s1 - s0) * q;
        const ad = (sh.a0 + (sh.a1 - sh.a0) * s) * RAD;
        const ca = Math.cos(ad), sa = Math.sin(ad);
        const lx = rx * ca, ly = ry * sa;
        const nx0 = ry * ca, ny0 = rx * sa;                 // 타원 바깥 노멀
        const nlx = cr * nx0 - sr * ny0, nly = sr * nx0 + cr * ny0;
        const L = Math.hypot(nlx, nly) || 1;
        pts.push([ox + cr * lx - sr * ly, oy + sr * lx + cr * ly, nlx / L, nly / L, q]);
      }
      return pts;
    }
    //  캣멀롬 스플라인 점열(sh.pts) — [x,y, 바깥 노멀 nx,ny, q] (J자 반달 올려베기 · 사용자 그림 5827 그대로)
    function cresSplinePts(sh, hx, s0, s1, N, sc) {
      const P = sh.pts, n = P.length, SEG = 14, all = [];
      for (let i = 0; i < n - 1; i++) {
        const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
        for (let k = 0; k < SEG; k++) {
          const t = k / SEG, t2 = t * t, t3 = t2 * t;
          const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
          const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
          all.push([x, y]);
        }
      }
      all.push(P[n - 1].slice());
      const M = all.length - 1, pts = [];
      for (let i = 0; i <= N; i++) {
        const q = i / N;
        const s = s0 + (s1 - s0) * q;
        const fi = Math.max(0, Math.min(M, s * M));
        const a = Math.floor(fi), b = Math.min(M, a + 1), f = fi - a;
        const x = all[a][0] + (all[b][0] - all[a][0]) * f, y = all[a][1] + (all[b][1] - all[a][1]) * f;
        const pa = all[Math.max(0, a - 2)], pb = all[Math.min(M, a + 3)];
        const tx = pb[0] - pa[0], ty = pb[1] - pa[1], L = Math.hypot(tx, ty) || 1;
        pts.push([hx + x * sc, groundY + y * sc, -ty / L, tx / L, q]);   // 바깥 노멀 = (-dy, dx) — 발밑→오른쪽→위 진행에서 바깥(아래·오른쪽)
      }
      return pts;
    }
    //  초승달 두께: 양 끝 0 으로 뾰족한 테이퍼 — hw(q) = wMax·sin(π·q^skew)^pow
    function cresHw(p, wMax, skew, tpow) {
      return wMax * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(p[4], skew))), tpow);
    }
    //  호를 따라 두께 k0..k1 (0 = 바깥 엣지, 1 = 안쪽 끝) 밴드 채움 — source-over
    function cresBand(pts, wMax, k0, k1, color, alpha, skew, tpow) {
      if (!(alpha > 0.001)) return;
      const n = pts.length;
      ctx.beginPath();
      for (let pass = 0; pass < 2; pass++) {
        for (let ii = 0; ii < n; ii++) {
          const i = pass === 0 ? ii : (n - 1 - ii);
          const p = pts[i];
          const hw = cresHw(p, wMax, skew, tpow);
          const k = pass === 0 ? k0 : k1;
          const X = (p[0] - p[2] * hw * k) * DPR, Y = (p[1] - p[3] * hw * k) * DPR;
          if (pass === 0 && ii === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
        }
      }
      ctx.closePath();
      ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fill();
    }
    //  호의 바깥 엣지(또는 살짝 바깥 k<0)를 따라 또렷한 선 — 레이저 엣지 / 차가운 테두리
    function cresEdge(pts, wMax, k, color, alpha, lw, skew, tpow) {
      if (!(alpha > 0.001)) return;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const hw = cresHw(p, wMax, skew, tpow);
        const X = (p[0] - p[2] * hw * k) * DPR, Y = (p[1] - p[3] * hw * k) * DPR;
        if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
      }
      ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = lw * DPR;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    }
    //  초승달 하나 그리기 — ① 차가운 남빛 테두리(바깥) → ② #DDF2FF 반투명 몸통(안쪽 0.55→0 로 6겹 감쇠)
    //  → ③ 순백 #FFFFFF 레이저 엣지(면 + 선). lighter/글로우 없음 → 적 실루엣·데미지 숫자가 그대로 읽힌다.
    function drawCrescentShape(sh, f, hx, sc) {
      const ff = Math.min(f, sh.alpha.length - 1);
      const A = sh.alpha[ff];
      if (!(A > 0.001)) return;
      const wMax = sh.w * sc * sh.wF[Math.min(f, sh.wF.length - 1)];
      const s1 = sh.lenF[Math.min(f, sh.lenF.length - 1)];
      if (!(wMax > 0.05) || !(s1 > 0.01)) return;
      const skew = sh.skew || 1.0, tpow = sh.pow || 0.82;
      const pts = sh.pts ? cresSplinePts(sh, hx, 0, s1, sh.N || 48, sc) : cresArcPts(sh, hx, 0, s1, sh.N || 32, sc);
      // ① 차가운 남빛 테두리 — 흰 몸통 실루엣에 딱 붙은 한 겹 외곽선 (2026-12-24: 바깥 1.4px 떨어져 따로 그려지던 선을 실루엣 안쪽으로 붙여 'J 두 겹' 제거)
      cresBand(pts, wMax, -0.050, 1.045, CRESCENT.RIM, A * 0.92, skew, tpow);
      // ② 안쪽 몸통 — 바깥으로 갈수록 누적되어 진해지고 안쪽 끝은 0.55 → 0 으로 투명
      //   안쪽(두께 100%)은 #DDF2FF 반투명 → 바깥(두께 0%)은 순백으로 매끄럽게 누적 (NL 겹 — 밴딩 없는 페이드)
      const NL = 20;
      for (let li = 0; li < NL; li++) {
        const u = li / (NL - 1);                       // 0 = 안쪽 끝 → 1 = 바깥 엣지
        const k = 1 - 0.92 * u;                        // 이 겹이 덮는 두께 비율
        const col = u < 0.45 ? CRESCENT.INNER : (u < 0.72 ? '#EAF8FF' : CRESCENT.OUTER);
        const stepA = 0.045 + 0.30 * Math.pow(u, 2.2);
        cresBand(pts, wMax, 0.00, k, col, A * stepA, skew, tpow);
      }
      // ③ 순백 레이저 엣지 — 바깥 호를 따라 1.6px 또렷한 흰 선 (칼날 같은 윤곽)
      cresEdge(pts, wMax, 0.012, CRESCENT.OUTER, A, CRESCENT.RAZOR_W, skew, tpow);
    }
    // ── 3타 찌르기 — 굵은 수평 화살촉 관통 + 갈라진 swept-back 윈드칼라 깃 + 너덜너덜 속도 꼬리 (사용자 그림 5828 오른쪽 그대로) ──
    //   source-over · 순백 #FFFFFF 바깥 엣지 + #DDF2FF 반투명 몸통 + rgba(120,175,235,0.45) 차가운 테두리 · 6틱(0.12s)
    function drawArrowThrust(P, f, hx, sc) {
      const A = P.arrow;
      if (!A) return;
      const ff = Math.min(f, A.alpha.length - 1);
      const a = A.alpha[ff];
      if (!(a > 0.001)) return;
      const lenF = A.lenF[Math.min(f, A.lenF.length - 1)];
      const wf = A.wF[Math.min(f, A.wF.length - 1)];
      if (!(lenF > 0.01) || !(wf > 0.05)) return;
      const y0 = groundY + A.y * sc;
      const X = function (u) { return hx + (A.x0 + (u - A.x0) * lenF) * sc; };
      const Y = function (v) { return y0 + v * sc * wf; };
      const T = A.tip;
      const path = function (poly) {
        ctx.beginPath();
        for (let i = 0; i < poly.length; i++) { const x = X(poly[i][0]) * DPR, y = Y(poly[i][1]) * DPR; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.closePath();
      };
      // 화살촉 콘 (뒤쪽 노치) · 날렵한 swept-back 윈드칼라 깃 2겹(위·아래) · 자루 · 너덜너덜 꼬리
      const head = [[T, 0], [T - A.headLen, -A.headHalf], [T - A.headLen + 8.5, -A.shaftHalf], [T - A.headLen + 8.5, A.shaftHalf], [T - A.headLen, A.headHalf]];
      const fins = [
        [[T - A.headLen + 8, -A.shaftHalf - 1], [T - A.headLen - 14, -A.headHalf + 1.5], [T - A.headLen - 4, -A.shaftHalf - 0.5]],
        [[T - A.headLen - 4, -A.shaftHalf], [T - A.headLen - 27, -A.headHalf + 6], [T - A.headLen - 16, -A.shaftHalf + 0.6]],
        [[T - A.headLen + 8, A.shaftHalf + 1], [T - A.headLen - 14, A.headHalf - 1.5], [T - A.headLen - 4, A.shaftHalf + 0.5]],
        [[T - A.headLen - 4, A.shaftHalf], [T - A.headLen - 27, A.headHalf - 6], [T - A.headLen - 16, A.shaftHalf - 0.6]],
      ];
      const sh0 = A.x0 + 2, sh1 = T - A.headLen + 10;
      const shaft = [[sh0, -A.shaftHalf * 0.55], [sh1, -A.shaftHalf], [sh1, A.shaftHalf], [sh0, A.shaftHalf * 0.55]];
      const tail = [[sh0, -A.shaftHalf * 0.6], [sh0 - 13, -A.shaftHalf - 0.8], [sh0 - 6, -1.4], [sh0 - 20, -0.4], [sh0 - 8, 1.0], [sh0 - 16, A.shaftHalf + 1.0], [sh0 - 6, A.shaftHalf * 0.9], [sh0 - 10, A.shaftHalf + 2.2], [sh0, A.shaftHalf * 0.6]];
      const all = [tail, shaft].concat(fins).concat([head]);
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // ① 차가운 남빛 테두리 (바깥 2.4px) — 눈·숲 모두에서 윤곽을 잡는다
      ctx.globalAlpha = a; ctx.strokeStyle = CRESCENT.RIM; ctx.lineWidth = CRESCENT.RIM_W * DPR * 2;
      for (let i = 0; i < all.length; i++) { path(all[i]); ctx.stroke(); }
      // ② #DDF2FF 반투명 몸통 (안쪽 0.55)
      ctx.globalAlpha = a * CRESCENT.INNER_ALPHA; ctx.fillStyle = CRESCENT.INNER;
      for (let i = 0; i < all.length; i++) { path(all[i]); ctx.fill(); }
      ctx.globalAlpha = a * 0.16; ctx.strokeStyle = CRESCENT.INNER; ctx.lineWidth = 5.2 * DPR;
      for (let i = 0; i < all.length; i++) { path(all[i]); ctx.stroke(); }
      // ③ 순백 #FFFFFF 레이저 엣지 1.6px
      ctx.globalAlpha = a; ctx.strokeStyle = CRESCENT.OUTER; ctx.lineWidth = CRESCENT.RAZOR_W * DPR;
      for (let i = 0; i < all.length; i++) { path(all[i]); ctx.stroke(); }
      // ④ 화이트핫 코어 — 화살촉 안쪽 콘 + 자루 중심선 + 깃 중심
      ctx.globalAlpha = a * 0.95; ctx.fillStyle = CRESCENT.OUTER;
      path([[T - 3, 0], [T - A.headLen * 0.72, -A.headHalf * 0.5], [T - A.headLen * 0.64, 0], [T - A.headLen * 0.72, A.headHalf * 0.5]]); ctx.fill();
      ctx.beginPath(); ctx.moveTo(X(sh0) * DPR, Y(0) * DPR); ctx.lineTo(X(T - A.headLen + 4) * DPR, Y(0) * DPR);
      ctx.lineWidth = 2.2 * DPR * wf; ctx.strokeStyle = CRESCENT.OUTER; ctx.stroke();
      for (let i = 0; i < fins.length; i++) { ctx.globalAlpha = a * 0.85; path(fins[i]); ctx.fill(); }
      // ⑤ 너덜너덜 속도 꼬리 — 가는 흰 줄기 2개 (뒤로 갈수록 흐려짐)
      ctx.globalAlpha = a * 0.72; ctx.strokeStyle = CRESCENT.OUTER; ctx.lineWidth = 1.5 * DPR;
      for (let k = 0; k < 2; k++) {
        const yy = (k === 0 ? -A.shaftHalf - 3.4 : A.shaftHalf + 3.4);
        ctx.beginPath(); ctx.moveTo(X(sh0 - 4) * DPR, Y(yy) * DPR); ctx.lineTo(X(sh0 - 22 - k * 5) * DPR, Y(yy + (k ? 0.6 : -0.6)) * DPR); ctx.stroke();
      }
      ctx.restore();
    }
    function seg(c, x0, y0, x1, y1, w, col, a) {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L * w / 2, ny = dx / L * w / 2;
      c.globalAlpha = a; c.fillStyle = col;
      c.beginPath();
      c.moveTo(x0 + nx, y0 + ny); c.lineTo(x1 + nx, y1 + ny); c.lineTo(x1 - nx, y1 - ny); c.lineTo(x0 - nx, y0 - ny);
      c.closePath(); c.fill();
    }
    function star(c, x, y, r, a, big, col) {
      const t = Math.max(1, Math.round(r * 0.17));
      c.globalAlpha = a; c.fillStyle = col || '#ffffff';
      c.beginPath(); c.moveTo(x - r, y); c.lineTo(x, y - t); c.lineTo(x + r, y); c.lineTo(x, y + t); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + t, y); c.lineTo(x, y + r); c.lineTo(x - t, y); c.closePath(); c.fill();
      if (big) {
        const q = r * 0.45, s = Math.max(1, Math.round(q * 0.3));
        c.globalAlpha = a * 0.75;
        c.beginPath(); c.moveTo(x - q, y - q); c.lineTo(x, y - s); c.lineTo(x + q, y - q); c.lineTo(x + s, y); c.lineTo(x + q, y + q);
        c.lineTo(x, y + s); c.lineTo(x - q, y + q); c.lineTo(x - s, y); c.closePath(); c.fill();
      }
    }

    // v3 월드 오버레이 — 고스트 블레이드(먼저) → 검기 FX → 컷 라인 → 글린트 → 스파크 → 코인
    //  txDev/tyDev: 씬 변위(셰이크 + 3타 카메라 펀치)를 device px 로 받아 같은 만큼 민다.
    // 🛠️ v3.1 — 평타 순백 검기 아크(2S)를 '영웅 뒤' 레이어로 분리: 공격할 때마다 하얀 아크가 영웅 실루엣을 덮어 지우던 문제 제거
    //   (피격 시의 흰 피드백 heroHurtT 는 drawHero 안에 그대로 남는다 — 피격만 명확하게 번쩍)
    function drawHeroSlashArcs(S) {
      const V = v3cfg();
      if (!(slashes.length && V && V.SLASH)) return;
      ctx.save();
      applyWorld(true);
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      for (let i = 0; i < slashes.length; i++) {
        const sl = slashes[i];
        const P = V.SLASH[sl.kind];
        if (!P) continue;
        const f = Math.floor(sl.age / 0.02 + 1e-6);
        if (f >= P.ticks) continue;
        const hx = sl.hx != null ? sl.hx : sl.x;
        const sc = sl.sc || 1;
        if (P.arrow) { drawArrowThrust(P, f, hx, sc); continue; }
        if (P.shapes) for (let j = 0; j < P.shapes.length; j++) drawCrescentShape(P.shapes[j], f, hx, sc);
      }
      ctx.restore();
    }

    function drawV3World(txDev, tyDev, S) {
      const HM = window.V2.HERO, swObj = swordFor(S), SW = swObj.geo, sImg = swObj.im, FX = window.V2.FX;
      const V = v3cfg();

      // 1) 검 잔상 고스트 — 명중(피크 스윙) 프레임 첫 3틱에만 (CSS px · DPR 변환)
      if (ghosts.length && V && sImg) {
        const HS = HM.scale;
        const dwH = Math.round(HM.w * HS), dhH = Math.round(HM.h * HS);
        ctx.save();
        applyWorld(false);
        ctx.imageSmoothingEnabled = false;
        ctx.globalCompositeOperation = 'source-over';
        const xf = heroXfNow;                      // ★ 묵직한 대검: 잔상도 영웅 몸과 '같은' 무게 이동(런지·기울기·스쿼시)을 쓴다
        for (let i = 0; i < ghosts.length; i++) {
          const gh = ghosts[i];
          const geo = V.GEO[gh.g + ':' + gh.seq];
          const gp = HM.grip[gh.g] && HM.grip[gh.g][gh.frame];
          if (!geo || !gp) continue;
          const idx = Math.min(V.GHOST_TICKS - 1, Math.floor(gh.age / 0.02 + 1e-6));
          const fade = V.GHOST_FADE[idx];
          const fx0 = Math.round(S.hero.x - anchorFor(gh.g, gh.frame) * HS) + xf.lx;
          // v4-headlock: 고스트 블레이드도 그 프레임의 고개 고정 세로 오프셋을 써야 실제 검 그립과 같은 자리에 그려진다
          const fy0 = Math.round(groundY - HM.footY * HS) + Math.round(headDyFor(gh.g, gh.frame) * (dhH / HM.h));
          const gx = fx0 + (gp[0] + 0.5) * (dwH / HM.w), gy = fy0 + (gp[1] + 0.5) * (dhH / HM.h);
          const gfcx = HM.footCxByFrame && HM.footCxByFrame[gh.g] && HM.footCxByFrame[gh.g][gh.frame];
          const gpx = gfcx != null ? fx0 + gfcx * (dwH / HM.w) : (S.hero.x + xf.lx);
          for (let k = 0; k < V.GHOSTS.length; k++) {
            const ang = geo.blade + (geo.prev - geo.blade) * V.GHOSTS[k][0];
            const gdx = (geo.ghostDx && geo.ghostDx[k]) || 0;          // v6: 관통(thrust)은 각도 fan 대신 가로 잔상
            ctx.save();
            ctx.globalAlpha = V.GHOSTS[k][1] * fade;
            if (xf.ln || xf.sx !== 1 || xf.sy !== 1) {
              ctx.translate(gpx, groundY); ctx.rotate(xf.ln * RAD); ctx.scale(xf.sx, xf.sy); ctx.translate(-gpx, -groundY);
            }
            ctx.translate(gx + gdx, gy);
            ctx.rotate((ang + SW.rot) * RAD);
            ctx.drawImage(sImg, -SW.gripX * SW.scale, -SW.gripY * SW.scale, SW.w * SW.scale, SW.h * SW.scale);
            ctx.restore();
          }
        }
        ctx.restore();
      }

      ctx.save();
      applyWorld(true);
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      // 2) 검기 FX — 라이트골드/아이보리 · 0.6× · source-over · 120ms 페이드 (알파 0.95→0.07)
      if (FX && img.fx) {
        const s = HM.scale * FX.scale;                 // CSS px / 소스 px (0.3 × 0.6 = 0.18)
        for (let i = 0; i < slashFx.length; i++) {
          const f = slashFx[i];
          const im = img.fx[f.name], fm = FX.meta[f.name];
          if (!im || !fm) continue;
          const ai = Math.min(FX.alpha.length - 1, Math.floor(f.age / 0.02 + 1e-6));
          const ddx = Math.round((f.ax - fm.cx * s) * DPR);
          const ddy = Math.round((f.ay - fm.cy * s) * DPR);
          ctx.globalAlpha = FX.alpha[ai];
          ctx.drawImage(im, ddx, ddy, Math.round(HM.w * s * DPR), Math.round(HM.h * s * DPR));
        }
        ctx.globalAlpha = 1;
      }

      // 2S) 평타 순백 검기 아크는 v3.1 부터 drawHero 보다 먼저(drawHeroSlashArcs) — 영웅 실루엣을 가리지 않는다

      // 2T) v6 3타 발도 가로 일섬 — 관통 니들 버스트 (lighter · 6틱=120ms · 몬스터 몸을 가로지르는 넓은 라인)
      if (pierce.length && V && V.THRUST_FLASH && V.THRUST_FLASH.ticks > 0) {
        const T = V.THRUST_FLASH;
        const LENF = T.lenF || [0.66, 1.0, 1.05, 1.1, 1.14], WF = T.wF || [1.0, 0.95, 0.68, 0.42, 0.24];
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < pierce.length; i++) {
          const p = pierce[i];
          const f = Math.min(T.ticks - 1, Math.floor(p.age / 0.02 + 1e-6));
          const a = T.alpha[Math.min(f, T.alpha.length - 1)];
          const x = p.x * DPR, y = p.y * DPR;
          const L = T.len * LENF[Math.min(f, LENF.length - 1)] * DPR;
          const wf = WF[Math.min(f, WF.length - 1)];
          // 금빛 글로우 → 크림 → 화이트핫 코어 (니들 = 양 끝 뾰족)
          ctx.globalAlpha = a * 0.40; ctx.fillStyle = '#ffc84a';
          needle(ctx, x, y, 1, 0, L, T.w * 2.2 * wf * DPR); ctx.fill();
          ctx.globalAlpha = a * 0.88; ctx.fillStyle = '#fff3c8';
          needle(ctx, x, y, 1, 0, L * 0.96, T.w * 1.1 * wf * DPR); ctx.fill();
          ctx.globalAlpha = a; ctx.fillStyle = '#ffffff';
          needle(ctx, x, y, 1, 0, L * 0.92, T.w * 0.5 * wf * DPR); ctx.fill();
          // 위·아래 가는 평행선 (관통 궤적)
          ctx.globalAlpha = a * 0.7; ctx.fillStyle = '#ffedb0';
          needle(ctx, x + L * 0.05, y - 5 * DPR, 1, 0, L * 0.42, 0.8 * DPR); ctx.fill();
          needle(ctx, x + L * 0.10, y + 5 * DPR, 1, 0, L * 0.34, 0.8 * DPR); ctx.fill();
          // 찌르는 방향(→) 앞끝에서 좁게 벌어지는 버스트 광선 2줄
          const ca = Math.cos(19 * RAD), sa = Math.sin(19 * RAD);
          ctx.globalAlpha = a * 0.62;
          needle(ctx, x + L * 0.46, y, ca, sa, 34 * DPR, 1.15 * DPR); ctx.fill();
          needle(ctx, x + L * 0.46, y, ca, -sa, 34 * DPR, 1.15 * DPR); ctx.fill();
        }
        ctx.restore();
      }

      // 3) 화이트-핫 대각 컷 라인
      for (let i = 0; i < cuts.length; i++) {
        const l = cuts[i];
        const f = Math.min(3, Math.round(l.age / 0.02));
        const a = [1.0, 0.52, 0.22, 0.07][f];
        const x = l.x * DPR, y = l.y * DPR, len = l.len * DPR, wMax = l.w * DPR * 0.5;
        ctx.globalAlpha = a * 0.55; ctx.fillStyle = '#ffd98a';
        needle(ctx, x, y, l.dx, l.dy, len, wMax + 1.4); ctx.fill();
        ctx.globalAlpha = a; ctx.fillStyle = '#ffffff';
        needle(ctx, x, y, l.dx, l.dy, len, wMax); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 4) 글린트
      for (let i = 0; i < glints.length; i++) {
        const g = glints[i];
        const f = Math.min(2, Math.round(g.age / 0.02));
        const a = [1.0, 0.45, 0.12][f];
        star(ctx, g.x * DPR, g.y * DPR, Math.round(g.r * DPR * (1 + 0.12 * f)), a, g.big);
      }
      // 4b) 🌌 성운 일격 별 팝 — 청보라 4각 별이 피어나며 사라진다
      for (let i = 0; i < nebulaPops.length; i++) {
        const nb = nebulaPops[i];
        const k = nb.age / nb.life;
        const a = clamp(1 - k, 0, 1);
        const grow = 0.6 + 0.7 * Math.min(1, k * 2.4);
        const px = nb.x * DPR, py = nb.y * DPR;
        star(ctx, px, py, Math.round(24 * DPR * grow), a * 0.85, true, '#c084fc');
        star(ctx, px, py, Math.round(15 * DPR * grow), a, true, '#67e8f9');
        star(ctx, px, py, Math.round(8 * DPR * grow), a, true, '#ffffff');
      }
      ctx.globalAlpha = 1;

      // 5) 방향성 스파크
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        const a = clamp(1 - s.age / s.life, 0, 1);
        const sp = Math.hypot(s.vx, s.vy) || 1;
        const tx = s.vx / sp * s.trail * DPR, ty = s.vy / sp * s.trail * DPR;
        seg(ctx, s.x * DPR, s.y * DPR, s.x * DPR - tx, s.y * DPR - ty, 2, s.col, a);
      }
      ctx.globalAlpha = 1;

      // 5b) 묵직한 대검 — 발밑 픽셀 먼지 퍼프 (런지·3타 발도 찌르기)
      for (let i = 0; i < dusts.length; i++) {
        const d = dusts[i];
        const k = d.age / d.life;
        const a = clamp(1 - k, 0, 1) * 0.90;
        const x = Math.round(d.x * DPR), y = Math.round(d.y * DPR);
        const sz = Math.max(1, Math.round(d.r * DPR * (0.80 + 0.70 * k)));
        ctx.globalAlpha = a;
        ctx.fillStyle = d.col === 0 ? '#ffffff' : (d.col === 1 ? '#dde7fb' : '#aebbd8');
        ctx.fillRect(x - (sz >> 1), y - (sz >> 1), sz, sz);
      }
      ctx.globalAlpha = 1;

      // 6) 처치 골드 코인 (픽셀 · 작게)
      for (let i = 0; i < coins.length; i++) {
        const co = coins[i];
        const a = clamp((co.life - co.age) / 0.2, 0, 1);
        const w = Math.max(1, Math.round(1 + 2.2 * Math.abs(Math.cos(co.rot))));
        const x = Math.round(co.x * DPR), y = Math.round(co.y * DPR);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#6a3f00'; ctx.fillRect(x - (w >> 1) - 1, y - 3, w + 2, 6);
        ctx.fillStyle = '#ffd34e'; ctx.fillRect(x - (w >> 1), y - 2, w, 4);
        ctx.fillStyle = '#fff3b0'; ctx.fillRect(x - (w >> 1), y - 2, Math.max(1, w >> 1), 1);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // 픽셀 데미지 숫자 — 화면 고정(펀치 영향 없음) · 팝 1.2×→1.0× (70ms) · 위-오른쪽 부유
    function drawV3Nums() {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < nums.length; i++) {
        const n = nums[i];
        const k = n.age / n.life;
        const popK = ({ gold: 0.15, ult: 0.26, nebula: 0.34, g1: 0.14, g2: 0.17, g3: 0.21, g4: 0.26, g5: 0.31, g6: 0.38, skill: 0.20, crit: 0.22, weak: 0.30, dot: 0.14, heal: 0.24, shield: 0.24, heroDmg: 0.26 })[n.kind] || 0.20;
        const pop = 1 + popK * Math.max(0, 1 - n.age / 0.07);
        const base = ({ hit: 3, crit: 4.2, gold: 3, skill: 3.6, ult: 4.0, nebula: 4.8, g1: 2.6, g2: 3.0, g3: 3.4, g4: 3.9, g5: 4.3, g6: 4.8, weak: 2.1, dot: 3.0, heal: 3.4, shield: 3.4, heroDmg: 3.6, time: 4.2 })[n.kind] || 3;   // device px / font px
        const scale = base * pop;
        const sp = numSprite(n.text, n.kind);
        const x = n.x + n.vx * easeOutCubic(k);
        const y = n.y - n.rise * easeOutCubic(k);
        const a = Math.min(1, (n.life - n.age) / 0.2);
        const wpx = Math.round(sp.w * scale), hpx = Math.round(sp.h * scale);
        const dx = Math.round(x * DPR - wpx / 2), dy = Math.round(y * DPR - hpx / 2);
        ctx.globalAlpha = a;
        // ⚡ v3.2.6 — shadowBlur 제거: 미리 구워 둔 픽셀 링 글로우(있으면) + 픽셀 숫자 본체만 그린다
        if (sp.glow) {
          const gpad = sp.gp * scale;
          ctx.drawImage(sp.glow, Math.round(dx - gpad), Math.round(dy - gpad), Math.round((sp.w + sp.gp * 2) * scale), Math.round((sp.h + sp.gp * 2) * scale));
        }
        ctx.drawImage(sp.c, dx, dy, wpx, hpx);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // ════════════════════════════════════════════════════════════════════
    //  🌦️ v3.2.5 — 별빛 날씨 · 4분 시간 순환 레이어 (순수 캔버스 · 이미지 자산 0KB)
    //   · 그리는 자리: 배경(backgrounds_4theme + 하늘 장식) 바로 위 · 캐릭터·몬스터·스킬 이펙트 '뒤'
    //     → 시간 필터·날씨 입자는 배경에만 얹히고 스킬 이펙트·HP 바·데미지 숫자는 그대로 선명
    //   · 스테이지 테마(숲·설원·화산·신전)에 따라 자동 전환 (던전은 S.themeOverride 테마를 따라감)
    //   · 하루 4분(240000ms): 아침 → 낮 → 저녁 → 밤 색 필터가 smoothstep 으로 천천히 순환
    //   · 입자 풀은 테마마다 1번만 생성(고정 길이) · 그리기 중 새 할당 0 → 2× 배속에서도 누수 0
    //   · 절전 모드(body.ps-on · OLED #000000) / document.hidden 이면 그리기·시계 완전 정지
    // ════════════════════════════════════════════════════════════════════
    const WX_CYCLE_MS = 240000;
    const WX_PHASES = ['아침', '낮', '저녁', '밤'];
    // 시간대 색 키 [r,g,b,a] — 아침(따뜻) → 낮(맑음) → 저녁(주황) → 밤(남청). 은은한 알파라 배경만 살짝 물든다.
    const WX_TINT = [
      [255, 196, 128, 0.14],
      [186, 224, 255, 0.05],
      [255, 116, 62, 0.18],
      [22, 32, 92, 0.26],
    ];
    // 테마별 날씨 — 데모(ZIP 11)보다 입자 크기·알파를 살짝 다듬어 전투 화면 위에서도 상큼하고 은은하게
    const WX_CONF = {
      forest:  { type: 'rain', n: 84 },   // 🌲 별빛 숲 — 가늘고 옅은 사선 빗줄기
      snow:    { type: 'snow', n: 76 },   // ❄️ 달빛 설원 — 지름 1.5~3.2px 작고 부드러운 눈
      volcano: { type: 'ash',  n: 60 },   // 🌋 화산 협곡 — 작고 은은한 회색 재 · 주황 불씨 (위로)
      temple:  { type: 'dust', n: 58 },   // 🏛️ 별빛 신전 — 금·청록 별빛가루 (작은 크로스 + 도트)
    };
    const wxRand = mulberry32(0x57A2F5);   // 날씨 전용 RNG — 전투·이펙트 RNG(fxRand)와 분리
    const wxPools = {};                    // { key: [particle...] } — 테마마다 1회 생성 후 재사용
    let wxPoolAllocs = 0;
    function wxPool(key) {
      if (wxPools[key]) return wxPools[key];
      const cf = WX_CONF[key] || WX_CONF.temple;
      const arr = [];
      for (let i = 0; i < cf.n; i++) {
        const s = wxRand();
        if (cf.type === 'rain') {
          arr.push({ x: wxRand(), y: wxRand(), s: s, v: 0.55 + wxRand() * 0.5,
            a: 0.20 + wxRand() * 0.16 });   // 알파 0.20~0.36 (데모 0.55 → 옅게)
        } else if (cf.type === 'snow') {
          arr.push({ x: wxRand(), y: wxRand(), s: s, v: 0.032 + wxRand() * 0.034, ph: wxRand() * TAU,
            sw: 6 + wxRand() * 12, w: 0.45 + wxRand() * 0.5, a: 0.34 + wxRand() * 0.28 });
        } else if (cf.type === 'ash') {
          const ember = wxRand() < 0.26;
          arr.push({ x: wxRand(), y: wxRand(), s: s, v: 0.024 + wxRand() * 0.03, ph: wxRand() * TAU,
            sw: 4 + wxRand() * 8, ember: ember,
            a: ember ? (0.32 + wxRand() * 0.2) : (0.15 + wxRand() * 0.15) });
        } else {
          const cross = wxRand() < 0.34;
          arr.push({ x: wxRand(), y: wxRand(), s: s, v: 0.008 + wxRand() * 0.014, ph: wxRand() * TAU,
            sw: 5 + wxRand() * 9, w: 0.9 + wxRand() * 0.9, cross: cross, gold: wxRand() < 0.56,
            a: 0.42 + wxRand() * 0.34 });
        }
      }
      wxPools[key] = arr; wxPoolAllocs++;
      return arr;
    }
    // 시간 필터 — ms → { r, g, b, a, phase, phaseName, css }
    function wxTint(ms) {
      const cyc = ((ms % WX_CYCLE_MS) + WX_CYCLE_MS) % WX_CYCLE_MS;
      const seg = (cyc / WX_CYCLE_MS) * 4;
      const i = Math.floor(seg) % 4;
      let t = seg - Math.floor(seg); t = t * t * (3 - 2 * t);
      const A = WX_TINT[i], B = WX_TINT[(i + 1) % 4];
      const r = Math.round(A[0] + (B[0] - A[0]) * t);
      const g = Math.round(A[1] + (B[1] - A[1]) * t);
      const b = Math.round(A[2] + (B[2] - A[2]) * t);
      const a = +(A[3] + (B[3] - A[3]) * t).toFixed(3);
      return { r: r, g: g, b: b, a: a, phase: i, phaseName: WX_PHASES[i],
        css: 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(3) + ')' };
    }
    const wxSt = { clock: 0, lastPerf: 0, overrideMs: null, enabled: true, tintOn: true, themeKey: '', type: '', count: 0,
      drawn: 0, skippedHidden: 0, skippedSleep: 0, phase: 0, phaseName: '아침', tint: 'rgba(255,196,128,0.140)', lastDt: 0 };

    function wxDrawParticles(key, ms, W_, H_) {
      const pool = wxPool(key);
      const cf = WX_CONF[key] || WX_CONF.temple;
      const t = ms / 1000;
      if (cf.type === 'rain') {
        // 🌲 숲 — 사선 빗줄기 (1px 가늘게 · alpha 0.20~0.36 · 길이 9~18px · 데모 1.5px/0.55보다 상큼하게)
        ctx.strokeStyle = 'rgb(178,224,255)';
        ctx.lineWidth = 1;
        for (let i = 0; i < pool.length; i++) {
          const p = pool[i];
          const x = (((p.x - t * 0.05 * p.v) % 1) + 1) % 1 * W_;
          const y = (((p.y + t * p.v) % 1) + 1) % 1 * H_;
          const len = 9 + p.s * 9;
          ctx.globalAlpha = p.a;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.2, y + len); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (cf.type === 'snow') {
        // ❄️ 설원 — 지름 1.5~3.2px(반지름 0.75~1.6) 작고 부드러운 눈 · 살랑살랑 흔들리며 아래로
        ctx.fillStyle = 'rgb(255,255,255)';
        for (let i = 0; i < pool.length; i++) {
          const p = pool[i];
          const x = p.x * W_ + Math.sin(t * (0.45 + p.w) + p.ph) * p.sw;
          const y = (((p.y + t * p.v) % 1) + 1) % 1 * H_;
          const r = 0.75 + p.s * 0.85;
          ctx.globalAlpha = p.a * (0.74 + 0.26 * Math.sin(t * 1.3 + p.ph * 1.7));
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (cf.type === 'ash') {
        // 🌋 화산 — 위로 떠오르는 작은 재(회색) · 불씨(주황) — 은은하게 (반지름 0.55~1.75px)
        for (let i = 0; i < pool.length; i++) {
          const p = pool[i];
          const y = (((p.y - t * p.v) % 1) + 1) % 1 * H_;
          const x = p.x * W_ + Math.sin(t * 0.6 + p.ph) * p.sw + (H_ - y) * 0.06;
          const r = p.ember ? (0.55 + p.s * 0.9) : (0.6 + p.s * 1.1);
          const fl = 0.62 + 0.38 * Math.sin(t * (p.ember ? 2.6 : 1.1) + p.ph * 2.1);
          ctx.fillStyle = p.ember ? 'rgb(255,158,84)' : 'rgb(204,196,190)';
          ctx.globalAlpha = p.a * (p.ember ? (0.6 + 0.4 * fl) : fl);
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else {
        // 🏛️ 신전 — 금·청록 별빛가루 (작은 크로스 + 도트 · 반짝임)
        for (let i = 0; i < pool.length; i++) {
          const p = pool[i];
          const x = p.x * W_ + Math.sin(t * 0.5 + p.ph) * p.sw;
          const y = (((p.y - t * p.v) % 1) + 1) % 1 * H_;
          const tw = 0.32 + 0.68 * Math.abs(Math.sin(t * p.w + p.ph));
          const r = 1.0 + p.s * 1.4;
          ctx.fillStyle = p.gold ? 'rgb(255,224,138)' : 'rgb(140,240,255)';
          if (p.cross) {
            const arm = r * 1.9;
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 1;
            ctx.globalAlpha = p.a * tw * 0.85;
            ctx.beginPath();
            ctx.moveTo(x - arm, y); ctx.lineTo(x + arm, y);
            ctx.moveTo(x, y - arm); ctx.lineTo(x, y + arm); ctx.stroke();
            ctx.globalAlpha = p.a * tw;
            ctx.fillRect(x - 0.5, y - 0.5, 1, 1);
          } else {
            ctx.globalAlpha = p.a * tw;
            ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, TAU); ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    // 날씨 + 시간 필터 한 프레임 — render() 에서 배경·하늘 장식 바로 다음, 캐릭터·스킬 앞에 부른다
    function drawWeather() {
      if (!wxSt.enabled) return;                                   // 검증 훅(weatherSetEnabled) — 레이어 비교용
      // 🌙 절전 모드(OLED #000000 오버레이) — 파티클·시계 완전 정지
      if (typeof document !== 'undefined' && document.body && document.body.classList && document.body.classList.contains('ps-on')) { wxSt.skippedSleep++; return; }
      // 📱 탭 숨김 — rAF 가 멈추거나 스로틀돼도 여기서 확실히 정지
      if (typeof document !== 'undefined' && document.hidden) { wxSt.skippedHidden++; return; }
      const pn = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      if (wxSt.overrideMs != null) {
        wxSt.clock = wxSt.overrideMs;                       // 검증·캡처 훅: 시계 고정
      } else if (wxSt.lastPerf > 0) {
        let d = pn - wxSt.lastPerf;
        if (!(d > 0)) d = 0; else if (d > 1000) d = 1000;   // 앱 복귀 등 긴 공백은 1초로 클램프
        wxSt.clock += d; wxSt.lastDt = d;
      }
      wxSt.lastPerf = pn;
      const key = THEMES[builtTheme].key;
      const cf = WX_CONF[key] || WX_CONF.temple;
      const tn = wxTint(wxSt.clock);
      ctx.save();
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);   // 화면 고정 좌표 (카메라 흔들림·줌과 무관)
      // 1) 시간 필터 — 배경 위에 은은하게 (캐릭터·스킬·HP 바·데미지 숫자는 이 뒤에 그려져 영향 없음)
      if (wxSt.tintOn) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = tn.css;
        ctx.fillRect(0, 0, W, H);
      }
      // 2) 테마 날씨 입자
      wxDrawParticles(key, wxSt.clock, W, H);
      ctx.restore();
      wxSt.drawn++; wxSt.themeKey = key; wxSt.type = cf.type; wxSt.count = wxPool(key).length;
      wxSt.phase = tn.phase; wxSt.phaseName = tn.phaseName; wxSt.tint = tn.css;
    }

    function drawDynamicSky(time) {
      // 반짝이는 별
      for (const s of twinkles) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(time * s.sp + s.ph));
        ctx.fillStyle = s.c;
        ctx.globalAlpha = a;
        const sz = s.big ? 2 : 1;
        ctx.fillRect(s.x, s.y, sz, sz);
        if (s.big && a > 0.72) {
          ctx.globalAlpha = a * 0.55;
          ctx.fillRect(s.x - 2, s.y + (sz ? 0 : 0), 2, 1); ctx.fillRect(s.x + sz, s.y, 2, 1);
          ctx.fillRect(s.x, s.y - 2, 1, 2); ctx.fillRect(s.x, s.y + sz, 1, 2);
        }
      }
      ctx.globalAlpha = 1;
      // 반딧불
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const f of fireflies) {
        const fx = f.x + Math.sin(time * f.sp + f.ph) * f.r;
        const fy = f.y + Math.cos(time * f.sp * 0.8 + f.ph * 1.7) * f.amp;
        const gl = 0.5 + 0.5 * Math.sin(time * 1.7 + f.ph * 2.3);
        ctx.fillStyle = 'rgba(206,255,140,' + (0.05 + 0.09 * gl).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(244,255,196,' + (0.55 + 0.4 * gl).toFixed(3) + ')';
        ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
      }
      ctx.restore();

      // 테마별 입자 — 설원 눈송이(살랑살랑 아래로) · 화산 불티(천천히 위로) · 신전 금가루(천천히 떠오름)
      if (ambient.length) {
        const tk = THEMES[builtTheme].key;
        ctx.save();
        if (tk !== 'snow') ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < ambient.length; i++) {
          const p = ambient[i];
          const x = p.x + Math.sin(time * p.sw + p.ph) * p.sway;
          if (tk === 'snow') {
            const y = (p.y + time * p.sp) % (groundY + 12);
            ctx.globalAlpha = p.a * (0.75 + 0.25 * Math.sin(time * 1.4 + p.ph));
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(x), Math.round(y), p.sz, p.sz);
            if (p.sz === 2) { ctx.fillStyle = 'rgba(190,228,255,0.75)'; ctx.fillRect(Math.round(x) + 2, Math.round(y) + 1, 1, 1); }
          } else {
            const y = groundY - ((p.y + time * p.sp) % (groundY + 20));
            const fl = 0.62 + 0.38 * Math.sin(time * 3.0 + p.ph * 2.1);
            ctx.globalAlpha = p.a * fl;
            ctx.fillStyle = p.c;
            ctx.fillRect(Math.round(x), Math.round(y), p.sz, p.sz);
            if (tk === 'volcano') {
              ctx.globalAlpha = p.a * fl * 0.32;
              ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, p.sz + 2, p.sz + 2);
            } else if (p.sz === 2) {
              ctx.globalAlpha = p.a * fl * 0.5;
              ctx.fillRect(Math.round(x) - 1, Math.round(y), 1, 1);
              ctx.fillRect(Math.round(x) + 2, Math.round(y), 1, 1);
            }
          }
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }

    // ───────────────────────── 프레임 ─────────────────────────
    function render(dt, S, events, time) {
      v3Advance(dt, S);
      if (events && events.length) onEvents(events, S);
      activeSword = swordFor(S);
      // 10스테이지 경계를 넘으면 배경 테마를 바꾼다 (숲 → 설원 → 화산 → 별빛 신전 → 다시 숲 …)
      //  🏰 던전 중에는 S.themeOverride(황금 금고=신전 · 별빛 광산=설원 · 보스 러시=화산)를 쓴다
      const wantTheme = (S && S.themeOverride != null) ? (S.themeOverride | 0) : themeIndexForStage(S && S.stage);
      if (wantTheme !== builtTheme || !skyCanvas) { builtTheme = wantTheme; buildBackground(wantTheme); }

      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.imageSmoothingEnabled = false;

      const sh = S.shake || 0;
      const punchDev = (S.punch && S.punch > 0.001) ? Math.round(S.punch * DPR) : 0;
      const slamPx = S.slamY || 0;
      const slamPxDev = Math.abs(slamPx) > 0.05 ? Math.round(slamPx * DPR) : 0;
      let tx = 0, ty = 0;
      if (sh > 0.2) { tx = Math.round((fxRand() * 2 - 1) * sh); ty = Math.round((fxRand() * 2 - 1) * sh); }
      if (skFx && skFx.family === 'crescent' && skFx.cfg) {   // 전설+ 초승달 검파 타격 흔들림
        const q = skFx.age - waveTimes(skFx.cfg)[0] - 0.12, m = CR6[Math.max(0, Math.min(5, (skFx.grade | 0) - 1))].shake;
        if (m && q >= 0 && q < 0.25) { const o = m * Math.pow(1 - q / 0.25, 2) * Math.cos(q * 90); tx += o; ty -= o * 0.5; }
      }
      if (punchDev > 0) tx += punchDev / DPR;         // 3타 피니시 카메라 펀치 — 장면을 오른쪽으로 민다
      if (slamPxDev) ty += slamPxDev / DPR;           // 별빛 심판 수직 슬램 — 장면을 아래(+)/위(−)로 민다
      // ── JUICE MAX — 방향성 리코일 (공격 방향으로 크리스프하게 튀었다가 코사인 감쇠) ──
      let jkX = 0, jkY = 0;
      if (S.kickAmp > 0 && S.kickAge < S.kickDur) {
        const kk = 1 - S.kickAge / S.kickDur;
        const o = S.kickAmp * kk * kk * Math.cos(S.kickAge * 58);
        jkX = (S.kickDx || 1) * o; jkY = (S.kickDy || 0) * o;
        tx += jkX; ty += jkY;
      }
      // ── JUICE MAX — 마이크로 카메라 줌 펀치 (1.00 → 1.03~1.055 → 1.00 · 전투 중점 기준) ──
      // ✨ 별빛 가루 성소 등장 연출 + 🎬🔥 ZIP(30) 테마 보스 등장 연출 — 보스 클로즈업 줌(1.0 → 1.45 → 1.0) + 포커스 비네트(배경·영웅 쪽 어둡게)
      const dgS = (S.dungeon && S.dungeon.on && S.dungeon.kind === 'dust') ? S.dungeon : null;
      const dustCine = (dgS && dgS.cine && dgS.cine.on) ? dgS.cine : null;
      // 🎬🔥 ZIP(30) 메인·승급 테마 보스 (ap.intro 3.0초) — 같은 컷신 창 카메라를 위해 줌 커브를 여기서 합성
      let bossCine = null;
      if (!dustCine) {
        const bmI = S.monsters && S.monsters[0];
        if (bmI && bmI.boss && bmI.ap && bmI.ap.on && bmI.ap.intro) {
          const BI = (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.BOSS_INTRO) || { zoom: 1.45, zoomIn: 0.30, zoomOut: 0.45 };
          const dur = bmI.ap.dur || 3.0, tI = clamp(bmI.ap.t || 0, 0, dur), outS = dur - BI.zoomOut;
          let zI, dI, phI;
          if (tI < BI.zoomIn) { const k = clamp(tI / BI.zoomIn, 0, 1); const e = 1 - Math.pow(1 - k, 3); zI = 1 + (BI.zoom - 1) * e; dI = e; phI = 'in'; }
          else if (tI < outS) { zI = BI.zoom; dI = 1; phI = 'enter'; }
          else { let k = clamp((tI - outS) / Math.max(1e-6, BI.zoomOut), 0, 1); k = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; zI = BI.zoom - (BI.zoom - 1) * k; dI = 1 - k; phI = 'out'; }
          bossCine = { on: true, zoom: zI, dim: dI, cx: bmI.x + (bmI.kx || 0), phase: phI };
        }
      }
      const cineS = dustCine || bossCine;
      const introKind = dustCine ? 'dust' : (bossCine ? 'boss' : null);
      let z = cineS ? Math.max(1, cineS.zoom || 1) : ((S.camZoom && S.camZoom > 1.0002) ? S.camZoom : 1);
      let zcx = W / 2, zcy = groundY - 40;
      let cineGx = W / 2;   // 클로즈업 초점(보스)의 실제 화면 x — 포커스 비네트 중심
      let cineWin = null;   // 등장 연출 창 실측(비네트 중심·반경 계산용) { top, bottom, midS, bodyScreenH, bodyScreenW, zMax }
      introDrawn.on = false; introDrawn.kind = introKind; introDrawn.win = null;
      if (cineS) {
        const m0 = S.monsters && S.monsters[0];
        const gx = m0 ? (cineS.cx != null ? cineS.cx : m0.x) : W / 2;
        // 🎬🔥 전신 범위 실측 — 지금 그리는 entrance 프레임들의 실제 불투명 픽셀(알파>24) 합집합 bbox 로 월드 박스를 잡는다
        //   (없으면 기존 처럼 def.footY·def.h 스프라이트 박스 폴백)
        let cTopW = groundY - 155, cBotW = groundY - 23, cL = gx - 40, cR = gx + 40;
        if (m0 && m0.def) {
          const MS0 = m0.scale || 0.95, dd0 = m0.def;
          const ub = (m0.moMode === 'enter') ? entranceUnionBox(m0) : null;
          if (ub) {
            cL = gx + (ub.l - dd0.anchorX) * MS0; cR = gx + (ub.r + 1 - dd0.anchorX) * MS0;
            cTopW = groundY + (ub.t - dd0.footY) * MS0; cBotW = groundY + (ub.b + 1 - dd0.footY) * MS0;
          } else {
            cL = gx - dd0.anchorX * MS0; cR = cL + dd0.w * MS0;
            cTopW = groundY - (dd0.footY || 0) * MS0;
            cBotW = cTopW + (dd0.h || 192) * MS0;
          }
        }
        // 창 = WARNING 블록 아래 ~ 하단 패널(#shop) 윗변 (등장 중에는 퀵슬롯이 숨는다 — body.boss-intro #skillBar)
        //   · WARNING 은 레이아웃 값(offsetTop+offsetHeight) 사용 — gwIn 변환(scaleY) 중에도 창이 흔들리지 않는다
        let winTop = 0, barTop = H, winOk = false;
        try {
          const wEl = document.getElementById('golemWarn'), sEl = document.getElementById('shop');
          if (wEl && sEl) {
            const wt = wEl.offsetTop + wEl.offsetHeight, rs = sEl.getBoundingClientRect();
            if (wt > 0 && rs.height > 0 && rs.top > wt + 40) { winTop = wt; barTop = rs.top; winOk = true; }
          }
        } catch (e) { /* noop */ }
        // 창이 좁은 기기(360×720·378×608 등)는 전신이 다 들어오도록 줌을 창 높이·폭에 맞춰 자동 클램프(최소 1.0 = 무줌)
        const winH = barTop - winTop, bodyH = Math.max(40, cBotW - cTopW), bodyW = Math.max(20, cR - cL);
        const padY = 10, padX = 8;
        const zMaxH = winOk ? Math.max(1, (winH - padY * 2) / bodyH) : (cineS.zoom || 1);
        const zMaxW = Math.max(1, (W - padX * 2) / bodyW);
        const zMax = Math.min(zMaxH, zMaxW);
        if (cineS.zoom) z = Math.max(1, Math.min(cineS.zoom, zMax));
        // 창( WARNING 아래 ~ 패널 위 ) 정중앙에 보스 전신을 센터 정렬 — 피벗(화면=월드 고정점)을 역산
        //   · z 가 1.00001 만 넘어도 센터 정렬 유지(→∞ 피벗이지만 화면 결과는 유한) — 마지막 줌아웃 틱에 제자리로 튀는 현상 0
        const midW = (cTopW + cBotW) / 2, midCx = (cL + cR) / 2;
        const midS = winOk ? ((winTop + barTop) / 2) : midW;
        if (z > 1.00001) {
          zcy = Math.round((midS - midW * z) / (1 - z));
          zcx = (W / 2 - midCx * z) / (1 - z);
        } else {
          zcy = groundY - 72; zcx = clamp(gx + 4, 80, W - 80);
        }
        cineWin = { top: winTop, bottom: barTop, midS: midS, bodyScreenH: bodyH * z, bodyScreenW: bodyW * z, zMax: +zMax.toFixed(3), zMaxH: +zMaxH.toFixed(3), zMaxW: +zMaxW.toFixed(3), winOk: winOk };
        cineGx = z > 1.00001 ? W / 2 : (zcx + (gx - zcx) * z);      // 보스가 실제로 그려지는 화면 x
        introDrawn.on = true; introDrawn.kind = introKind; introDrawn.zoom = +z.toFixed(4); introDrawn.zMax = +zMax.toFixed(3);
        introDrawn.zcx = +zcx.toFixed(1); introDrawn.zcy = +zcy.toFixed(1); introDrawn.midS = +midS.toFixed(1); introDrawn.dim = +(cineS.dim || 0).toFixed(3);
        introDrawn.win = cineWin; introDrawn.bodyW = +bodyW.toFixed(1); introDrawn.bodyH = +bodyH.toFixed(1); introDrawn.cx = +gx.toFixed(1);
        introDrawn.cL = +cL.toFixed(1); introDrawn.cR = +cR.toFixed(1); introDrawn.cTopW = +cTopW.toFixed(1); introDrawn.cBotW = +cBotW.toFixed(1);
        introDrawn.phase = cineS.phase || null;
      } else if (z > 1) {
        const m0 = S.monsters && S.monsters[0];
        if (m0) { zcx = clamp((S.hero.x + m0.x + (m0.kx || 0)) / 2, 70, W - 70); zcy = groundY - 38; }
      }
      curCam = { z: z, cx: zcx, cy: zcy };
      const txDev = Math.round(tx * DPR), tyDev = Math.round(ty * DPR);
      cam.x = zcx; cam.y = zcy; cam.z = z; cam.tx = tx; cam.ty = ty;
      juiceDrawn.zoom = z; juiceDrawn.cx = +zcx.toFixed(1); juiceDrawn.cy = +zcy.toFixed(1);
      juiceDrawn.tx = txDev; juiceDrawn.ty = tyDev; juiceDrawn.kickX = +jkX.toFixed(2); juiceDrawn.kickY = +jkY.toFixed(2);
      juiceDrawn.shake = sh; juiceDrawn.kickAmp = S.kickAmp || 0;
      monFlashPeak = 0; juiceDrawn.rim = 0;

      ctx.save();
      if (tx || ty) ctx.translate(tx, ty);
      if (z !== 1) { ctx.translate(zcx, zcy); ctx.scale(z, z); ctx.translate(-zcx, -zcy); }

      drawBackground(S);          // 고정 하늘 → 먼 언덕(0.18×) → 전나무(0.42×) → 안개 → 풀밭 → 풀밭 디테일(1.0×)
      drawDynamicSky(time);
      drawWeather();              // 🌦️ v3.2.5 — 배경 바로 위 · 캐릭터·몬스터·스킬 이펙트 '뒤' (날씨 + 4분 시간 필터)
      drawSkillDim();             // 하늘 암전 — 배경 위 · 영웅·몬스터·스킬 VFX '뒤' (금빛·프리즘 색이 살아난다)
      drawSkillBack(S, time);     // 스킬 1탄 백패스 — 유성 일섬 잔상·대시 속도선 (영웅·몬스터 뒤 · 은하 쇄도 포커스 비네트)
      drawMonsters(S, time);
      drawPassiveAura('back', S, time);   // 버프 오라(황금·청록·듀얼) — 영웅 몸 뒤
      drawSunShieldFx(S, time);           // 🛠️ v3.2 — 금색 림 보호막을 영웅 '뒤'에 (보호막 → 캐릭터 순서 · 얼굴/실루엣 100% 보임)
      drawHeroSlashArcs(S);       // 🛠️ v3.1 — 평타 검기 아크를 영웅 뒤에 (공격 시 흰 플래시가 실루엣을 덮지 않게)
      drawHero(S, time);
      drawPassiveAura('front', S, time);  // 앞면 입자 + 별빛 가속 청록 잔상
      drawContrastFlash();        // ⚡ v3.4 — 배경·몬스터·영웅을 짧게 눌러 스킬·스파크·숫자를 칼같이 (HUD 위 제외 · 이 위에 V3/스킬/임팩트가 그려짐)
      drawV3World(txDev, tyDev, S);   // v3 고스트·검기·컷·글린트·스파크·코인
      drawSkillWorld(txDev, tyDev, S, time);   // 스킬 1탄 연출 — 잔상·빔·초승달·낙하검·링·별
      drawJuiceOverlay(txDev, tyDev, S, time); // JUICE MAX — 픽셀 충격파 링·스타버스트·크리스털·십자 별·림 플래시
      drawHeroHp(S);              // 🐉✨ 영웅 HP 바 (머리 위) — 피격·회복 실시간
      drawFieldDrops(S);          // 🎰💥 필드 장비 드랍 — 바닥 반짝임 · 하늘/보라 빛기둥 + 아이콘
      ctx.drawImage(vignette, 0, 0, W, H);                          // 비네트

      ctx.restore();
      juiceDrawn.monFlash = +monFlashPeak.toFixed(3);

      // 변위(tx/ty)로 가장자리에 생긴 빈 띠를 안쪽 열/행 복제로 메운다 (셰이크 · 방향성 리코일 · 펀치 · 슬램)
      if (txDev !== 0 || tyDev !== 0) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const CWd = canvas.width, CHd = canvas.height;
        if (txDev > 0) { const w = Math.min(txDev, CWd); ctx.drawImage(canvas, txDev, 0, w, CHd, 0, 0, w, CHd); }
        else if (txDev < 0) { const w = Math.min(-txDev, CWd); ctx.drawImage(canvas, CWd - 2 * w, 0, w, CHd, CWd - w, 0, w, CHd); }
        if (tyDev > 0) { const h = Math.min(tyDev, CHd); ctx.drawImage(canvas, 0, tyDev, CWd, h, 0, 0, CWd, h); }
        else if (tyDev < 0) { const h = Math.min(-tyDev, CHd); ctx.drawImage(canvas, 0, CHd - 2 * h, CWd, h, 0, CHd - h, CWd, h); }
      }

      // ✨ 별빛 가루 성소 등장 컷신 — 포커스 비네트(2026-12-28: 골렘 몸 전체를 덮는 안쪽은 100% 밝게, 바깥 가장자리만 아주 옅은 비네트)
      //   BEFORE: 반경 66~300 · 최대 0.78 어둠 + 시네마틱 바 → 골렘 하반신까지 시커멓게 죽었다.
      if (cineS && (cineS.dim || 0) > 0.01) {
        const dm = Math.min(1, cineS.dim || 0);
        ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        const vgx = clamp(cineGx + 8, 0, W);
        const vgy = (cineWin && cineWin.midS) ? cineWin.midS : (groundY - 90);
        const bodyScrH = (cineWin && cineWin.bodyScreenH) ? cineWin.bodyScreenH : 220;
        const rIn = Math.max(120, bodyScrH * 0.56);            // 골렘 전신이 들어가는 안쪽 — 완전 투명
        const rOut = rIn + Math.max(200, H * 0.26);
        const fg = ctx.createRadialGradient(vgx, vgy, rIn, vgx, vgy, rOut);
        fg.addColorStop(0, 'rgba(6,8,26,0)');
        fg.addColorStop(0.55, 'rgba(6,8,26,' + (0.04 * dm).toFixed(3) + ')');
        fg.addColorStop(0.82, 'rgba(5,6,22,' + (0.13 * dm).toFixed(3) + ')');
        fg.addColorStop(1, 'rgba(3,4,16,' + (0.34 * dm).toFixed(3) + ')');
        ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      drawV3Nums();               // 픽셀 데미지 숫자 — 화면 고정 (하늘 암전은 이제 배경 바로 위에서 그린다)
    }

    return {
      load: load, resize: resize, render: render,
      layout: function () { return { groundY: groundY, fieldLeft: fieldLeft, fieldW: fieldW, moon: { x: moonX, y: moonY, r: MOON_R }, tiles: { speed: SPEED, tile: TILE },
        theme: { index: builtTheme, key: THEMES[builtTheme].key, name: THEMES[builtTheme].name, label: THEMES[builtTheme].label } }; },
      syncStage: syncStage,
      themeInfo: function () { return { index: builtTheme, key: THEMES[builtTheme].key, name: THEMES[builtTheme].name, label: THEMES[builtTheme].label, accent: THEMES[builtTheme].accent, ambient: ambient.length }; },
      // 🌦️ v3.2.5 — 날씨·시간 순환 검증/캡처 훅
      weatherInfo: function () {
        const key = THEMES[builtTheme].key, cf = WX_CONF[key] || WX_CONF.temple, pool = wxPool(key);
        return { themeIndex: builtTheme, themeKey: key, type: cf.type, phase: wxSt.phase, phaseName: wxSt.phaseName, tint: wxSt.tint, clock: Math.round(wxSt.clock), cycle: WX_CYCLE_MS,
          drawn: wxSt.drawn, skippedHidden: wxSt.skippedHidden, skippedSleep: wxSt.skippedSleep, count: pool.length, lastCount: wxSt.count, lastThemeKey: wxSt.themeKey, lastType: wxSt.type,
          poolAllocs: wxPoolAllocs, pools: { forest: wxPools.forest ? wxPools.forest.length : 0, snow: wxPools.snow ? wxPools.snow.length : 0, volcano: wxPools.volcano ? wxPools.volcano.length : 0, temple: wxPools.temple ? wxPools.temple.length : 0 },
          hidden: !!(typeof document !== 'undefined' && document.hidden), sleeping: !!(typeof document !== 'undefined' && document.body && document.body.classList && document.body.classList.contains('ps-on')), overrideMs: wxSt.overrideMs, enabled: wxSt.enabled,
          inView: !!wxSt.drawn // 그려진 적 있음
        };
      },
      weatherSetClock: function (ms) { wxSt.overrideMs = (ms == null ? null : Math.max(0, +ms || 0)); if (ms != null) wxSt.clock = wxSt.overrideMs; return Math.round(wxSt.clock); },
      weatherSetEnabled: function (on) { wxSt.enabled = !!on; return wxSt.enabled; },
      weatherSetTint: function (on) { wxSt.tintOn = !!on; return wxSt.tintOn; },
      weatherAdvance: function (ms) { wxSt.clock += Math.max(0, +ms || 0); return Math.round(wxSt.clock); },
      weatherRules: function () { return { cycleMs: WX_CYCLE_MS, phases: WX_PHASES.slice(), tint: WX_TINT.map(function (k) { return k.slice(); }), conf: JSON.parse(JSON.stringify(WX_CONF)) }; },
      clearFx: function () { ghosts = []; slashFx = []; pierce = []; slashes = []; cuts = []; glints = []; sparks = []; coins = []; nums = []; nebulaPops = []; dusts = []; drops = []; dropDrawn.active = 0; dropDrawn.fx = { style: 'sparkle', sparkles: 0, pillars: 0, beams: 0, maxSparkR: 0 }; heroDeathDrawn.active = false; heroHurtDrawn.active = false; heroCastDrawn.active = false; skFx = null; skStars = []; skRings = []; skPillars = []; skSwords = []; skFlashes = []; skSlashes = []; galaxyDrawn.grade = 0; galaxyDrawn.frame = -1; shieldFx.active = false; shieldFx.onAge = 9; shieldFx.offAge = 9; shieldFx.broken = false; leechFx.age = 9; fx16Drawn.last = null; fx16Drawn.log.length = 0; fxSheetDrawn.last = null; fxSheetDrawn.log.length = 0; z3Drawn.last = null; z3Drawn.log.length = 0; fx27Drawn.last = null; fx27Drawn.log.length = 0; s27Pulses.length = 0;
        jRings = []; jBursts = []; jDebris = []; jShards = []; jCross = []; jRim = []; jDome = []; monFlashPeak = 0; impCrisps = []; impFlash.on = false; impFlash.age = 9; impFlash.life = 0; impFlashDrawn.active = false; impFlashDrawn.alpha = 0; impDrawn.crisps = 0; impDrawn.rays = 0; impDrawn.rings = 0; impDrawn.whiteCore = 0; impDrawn.frames = 0; },
      // ⚡ v3.4 — 검증 훅: 임팩트 암전·크리스프 실측 (마지막 render 기준)
      impactInfo: function () {
        return { flash: { on: impFlash.on, age: +impFlash.age.toFixed(3), life: impFlash.life, peak: impFlash.peak, count: impFlash.count, last: impFlash.last },
          drawn: { active: impFlashDrawn.active, alpha: impFlashDrawn.alpha, age: impFlashDrawn.age, life: impFlashDrawn.life, peak: impFlashDrawn.peak, fam: impFlashDrawn.fam },
          crisps: impCrisps.length, crispDrawn: { crisps: impDrawn.crisps, rays: impDrawn.rays, rings: impDrawn.rings, whiteCore: impDrawn.whiteCore, frames: impDrawn.frames },
          cfg: JSON.parse(JSON.stringify(IMPACT_SKILLS)) };
      },
      impactReset: function () { impFlash.on = false; impFlash.age = 9; impFlash.life = 0; impFlash.count = 0; impFlash.last = null; impCrisps = []; impDrawn.total = 0; impDrawn.frames = 0; impDrawn.crisps = 0; impDrawn.rays = 0; impDrawn.rings = 0; impDrawn.whiteCore = 0; impFlashDrawn.active = false; impFlashDrawn.alpha = 0; return true; },
      // ⚡ v3.4 — 검증 훅: 질주감(걷기 앞기울기·바운스·먼지/바람선) 마지막 render 실측
      runInfo: function () { return JSON.parse(JSON.stringify(heroRunDrawn)); },
      // 검증용 — 지금 마지막 render 에서 실제로 그린 무기(장착 id · geo · 이미지 로드 여부)
      debugSword: function () { return { id: activeSword.id, geo: activeSword.geo, hasImg: !!activeSword.im }; },
      // ⚡ v3.2.6 — 해상도(DPR) 상한 실측 훅 (메인 캔버스·오프스크린 배경 캔버스 크기)
      dprInfo: function () { return { dpr: DPR, w: W, h: H, cw: canvas.width, ch: canvas.height, sky: skyCanvas ? [skyCanvas.width, skyCanvas.height] : null, ground: groundBase ? [groundBase.width, groundBase.height] : null, hill: hillTile ? [hillTile.width, hillTile.height] : null, pine: pineTile ? [pineTile.width, pineTile.height] : null, mist: mistCanvas ? [mistCanvas.width, mistCanvas.height] : null }; },
      // 검증용 — 마지막으로 그린 ✨ 96F 골렘 프레임(모션·인덱스·기준선·화면 좌표·잘림·줌)
      golemInfo: function () { return JSON.parse(JSON.stringify(golemDrawn)); },
      // 검증용 — 🎬🔥 ZIP(30) 등장 연출 카메라(창·줌·피벗·실측)
      introInfo: function () { return JSON.parse(JSON.stringify(introDrawn)); },
      // 검증용 — 🐉☠️ ZIP(27) 보스 사망 모션 78F 적재 상태 + 마지막으로 그린 사망 프레임(발바닥 기준선 포함)
      deathInfo: function () {
        const a = {};
        for (const id of Object.keys(img.death || {})) {
          const arr = img.death[id] || [], dd = ((window.V2M.monsters || {})[id] || {}).death || {};
          a[id] = { n: arr.length, loaded: arr.filter(function (im) { return !!(im && im.naturalWidth > 0); }).length,
            w: arr[0] ? arr[0].naturalWidth : 0, h: arr[0] ? arr[0].naturalHeight : 0, footY: dd.footY, durs: dd.durs || null, fadeMs: dd.fadeMs != null ? dd.fadeMs : null };
        }
        return { assets: a, drawn: JSON.parse(JSON.stringify(deathDrawn)), bossBaseScale: BOSS_BASE_SCALE };
      },
      // 검증용 — 적 공격 VFX 배율 k 기록 (보스 확대 비례 보정)
      vfxKInfo: function () { return JSON.parse(JSON.stringify(vfxKDrawn)); },
      vfxKReset: function () { vfxKDrawn.last = null; vfxKDrawn.maxK = 0; vfxKDrawn.log.length = 0; return true; },
      // 검증용 — 마지막으로 그린 보스(생존 중) 불투명 픽셀 bbox(잘림·상단 UI 가림 실측)
      monContentInfo: function () { return JSON.parse(JSON.stringify(monDrawn)); },
      heroHpInfo: function () { return JSON.parse(JSON.stringify(heroHpDrawn)); },
      // 🛠️ v3.2.7 — 마지막으로 그린 영웅 검끝(지면 클램프 후 각도·좌표) 실측 훅
      heroTipInfo: function () { return JSON.parse(JSON.stringify(heroTipDrawn)); },
      // 검증용 — 🎞️ v3.2 idle 4F 호흡 프레임 · 은하 셰도 '마수 사냥' 상태 · 숫자 목록 · 마스터 스프라이트 적재
      heroIdleInfo: function () { return { frame: heroIdleDrawn.frame, active: heroIdleDrawn.active, motion: (window.V2 && window.V2.HERO && window.V2.HERO.motion) || null }; },
      // 🎞️ v3.2 — 등급별 마스터 스프라이트 단독 프리뷰 (다음 render 호출에서 가짜 sk 를 1회 그린다)
      masterPreview: function (family, grade, t, opts) {
        opts = opts || {};
        const S = window.__V2.combat.S;
        const cx = opts.castX != null ? opts.castX : (S.hero.x - 6);
        const tg = opts.targetX != null ? opts.targetX : Math.min(fieldLeft + fieldW - 46, S.hero.x + 180);
        const cfg = { hits: opts.hits || 1, step: opts.step || 0, stagger: opts.stagger != null ? opts.stagger : 0.03, cap: opts.cap || 8, swordFall: 0.16, startT: opts.startT != null ? opts.startT : 0.12, dur: 1, family: family, grade: grade };
        skOverride = { id: family + '_' + grade, family: family, grade: grade, age: t, fade: 1, castX: cx, anchors: opts.anchors || [tg, tg + 30], xs: opts.xs || [tg], waveXs: opts.waveXs || null, gender: S.gender, cfg: cfg, ended: false };
        return { cx: cx, tg: tg };
      },
      masterPreviewClear: function () { skOverride = null; },
      galaxyRushInfo: function () { return JSON.parse(JSON.stringify(galaxyRushDrawn)); },
      // 🛠️ v3.2.7 — numsInfo 확장: 실제 그려지는 중심(dx,dy)·크기(w,h CSS px)·남은 수명·owner 여부 (HP 라벨/몬스터 겹침 실측용)
      numsInfo: function () {
        return nums.map(function (n) {
          const k = n.age / n.life;
          const popK = ({ gold: 0.15, ult: 0.26, nebula: 0.34, g1: 0.14, g2: 0.17, g3: 0.21, g4: 0.26, g5: 0.31, g6: 0.38, skill: 0.20, crit: 0.22, weak: 0.30, dot: 0.14, heal: 0.24, shield: 0.24, heroDmg: 0.26 })[n.kind] || 0.20;
          const pop = 1 + popK * Math.max(0, 1 - n.age / 0.07);
          const base = ({ hit: 3, crit: 4.2, gold: 3, skill: 3.6, ult: 4.0, nebula: 4.8, g1: 2.6, g2: 3.0, g3: 3.4, g4: 3.9, g5: 4.3, g6: 4.8, weak: 2.1, dot: 3.0, heal: 3.4, shield: 3.4, heroDmg: 3.6, time: 4.2 })[n.kind] || 3;
          let sp = null; try { sp = numSprite(n.text, n.kind); } catch (e) {}
          const scale = base * pop;
          const wpx = sp ? Math.round(sp.w * scale) : 0, hpx = sp ? Math.round(sp.h * scale) : 0;
          const ex = n.x + n.vx * easeOutCubic(k), ey = n.y - n.rise * easeOutCubic(k);
          const dx = Math.round(ex * DPR - wpx / 2), dy = Math.round(ey * DPR - hpx / 2);
          return { kind: n.kind, text: n.text, x: Math.round(n.x), y: Math.round(n.y), age: +n.age.toFixed(3), life: +n.life.toFixed(3),
            cx: +((dx + wpx / 2) / DPR).toFixed(1), cy: +((dy + hpx / 2) / DPR).toFixed(1), w: +(wpx / DPR).toFixed(1), h: +(hpx / DPR).toFixed(1),
            fast: !!n.fast, owned: !!n.owner, deadOwner: !!(n.owner && n.owner.hp <= 0) };
        });
      },
      fxMasterInfo: function () { const o = {}; for (const k of Object.keys(img.fxMaster || {})) o[k] = (img.fxMaster[k] || []).map(function (im) { return im ? [im.naturalWidth, im.naturalHeight] : null; }); return o; },
      // 검증용 — 🎰 필드 드랍 연출 상태 · 💀 ZIP(23) 사망 6프레임 적재/그린 상태
      dropInfo: function () {
        return { active: drops.length, total: dropDrawn.total, byGrade: dropDrawn.byGrade.slice(), last: dropDrawn.last,
          fx: JSON.parse(JSON.stringify(dropDrawn.fx)),
          list: drops.map(function (d) { return { id: d.id, grade: d.grade, x: Math.round(d.x), age: +d.age.toFixed(2), life: d.life,
            style: 'sparkle', pillarH: 0, beamW: 0 } }) };
      },
      heroDeathInfo: function () {
        const o = {};
        for (const g of ['male', 'female']) { const a = img.heroDeath[g] || []; o[g] = { n: a.length, loaded: a.filter(function (im) { return !!(im && im.naturalWidth > 0); }).length, w: a[0] ? a[0].naturalWidth : 0, h: a[0] ? a[0].naturalHeight : 0 }; }
        return { assets: o, drawn: JSON.parse(JSON.stringify(heroDeathDrawn)), cfg: (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.HERO_DEATH) || null };
      },
      // ✨ v2.4 — 16종 fx16 스트립 적재 상태 {frames,size,w,h,loaded} + 마지막으로 그린 프레임/로그(검증용)
      fx16Info: function () {
        const a = {};
        for (const kk of FX16_IDS) { const o = img.fx16 && img.fx16[kk]; a[kk] = (o && o.img) ? { frames: o.frames, size: o.size, w: o.img.naturalWidth || 0, h: o.img.naturalHeight || 0, loaded: !!o.img.naturalWidth } : null; }
        // ✨ v3.7.3 — pixelfx 2줄 그리드 시트(색 + 빛) 적재 상태
        for (const kk of FX16_SHEET_IDS) { const o = img.fx16 && img.fx16[kk]; a[kk] = (o && o.img) ? { sheet: true, frames: o.frames, cols: o.cols, rows: o.rows, cw: o.cw, ch: o.ch, ox: o.ox, oy: o.oy, fps: o.fps, w: o.img.naturalWidth || 0, h: o.img.naturalHeight || 0, loaded: !!o.img.naturalWidth, light: !!(o.light && o.light.naturalWidth), lightW: o.light ? (o.light.naturalWidth || 0) : 0, lightH: o.light ? (o.light.naturalHeight || 0) : 0 } : null; }
        return { assets: a, drawn: JSON.parse(JSON.stringify(fx16Drawn.last)), log: fx16Drawn.log.slice(), sheet: JSON.parse(JSON.stringify(fxSheetDrawn.last)), sheetLog: fxSheetDrawn.log.slice() };
      },
      fx16Reset: function () { fx16Drawn.last = null; fx16Drawn.log.length = 0; fxSheetDrawn.last = null; fxSheetDrawn.log.length = 0; return true; },
      // ✨ v3.8 — 신규 27종 pixelfx 시트 적재 상태 + 마지막으로 그린 프레임/로그(검증용)
      fx27Info: function () {
        const a = {};
        if (window.V2Skills27) for (const kk of window.V2Skills27.LIST) { const o = img.fx27 && img.fx27[kk]; a[kk] = (o && o.img) ? { frames: o.frames, cols: o.cols, rows: o.rows, cw: o.cw, ch: o.ch, ox: o.ox, oy: o.oy, fps: o.fps, w: o.img.naturalWidth || 0, h: o.img.naturalHeight || 0, loaded: !!o.img.naturalWidth, light: !!(o.light && o.light.naturalWidth), lightW: o.light ? (o.light.naturalWidth || 0) : 0, lightH: o.light ? (o.light.naturalHeight || 0) : 0 } : null; }
        return { assets: a, drawn: JSON.parse(JSON.stringify(fx27Drawn.last)), log: fx27Drawn.log.slice(), pulses: s27Pulses.map(function (p) { return { id: p.id, age: +p.age.toFixed(3), play: p.play }; }) };
      },
      fx27Reset: function () { fx27Drawn.last = null; fx27Drawn.log.length = 0; s27Pulses.length = 0; return true; },
      // 🤕💨 ZIP(26) 강한 피격 2F(hurt_1 → hurt_2) + 뒤로 넉백 — 적재/그린 프레임 · 흰 번쩍 강도 · hkx
      // 검증용 — 🪄 ZIP(32) 스킬 시전 4F 적재/그린 상태 · ✨ 새 VFX 7종 적재 상태
      heroCastInfo: function () {
        const a = {};
        for (const g of ['male', 'female']) { const ar = img.heroCast[g] || []; a[g] = { n: ar.length, loaded: ar.filter(function (im) { return !!(im && im.naturalWidth > 0); }).length, w: ar[0] ? ar[0].naturalWidth : 0, h: ar[0] ? ar[0].naturalHeight : 0 }; }
        const fx = {};
        for (const k of Object.keys(img.fx6 || {})) { const im = img.fx6[k]; fx[k] = im ? [im.naturalWidth, im.naturalHeight] : null; }
        return { assets: a, fx6: fx, drawn: JSON.parse(JSON.stringify(heroCastDrawn)) };
      },
      heroHurtInfo: function () {
        const o = {};
        for (const g of ['male', 'female']) { const a = img.heroHurt[g] || []; o[g] = { n: a.length, loaded: a.filter(function (im) { return !!(im && im.naturalWidth > 0); }).length, w: a[0] ? a[0].naturalWidth : 0, h: a[0] ? a[0].naturalHeight : 0, white: Object.keys(whiteHeroHurt[g] || {}).length }; }
        return { assets: o, drawn: JSON.parse(JSON.stringify(heroHurtDrawn)), weaponDrawn: heroSwordDrawn, cfg: (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.HERO_HURT) || null, hero: window.V2 && window.V2.HERO && window.V2.HERO.hurt ? JSON.parse(JSON.stringify(window.V2.HERO.hurt)) : null };
      },
      bg4Info: function () { const o = {}; for (const k of Object.keys(img.bg4 || {})) o[k] = { w: img.bg4[k].naturalWidth, h: img.bg4[k].naturalHeight, loaded: !!img.bg4[k].naturalWidth }; return { loaded: o, drawn: JSON.parse(JSON.stringify(bg4Drawn)), speed: BG4_SPEED }; },
      // 🏰🖼️ v3.6 — 던전 전투 배경 검증 훅: 4장 적재 상태 + 마지막으로 그린 던전 배경(cover 사각형) + 현재 테마
      dungeonBgInfo: function () {
        const a = {};
        for (const k of Object.keys(DGN_BG_SRC)) { const im = img.dungeonBg ? img.dungeonBg[k] : null; a[k] = { src: DGN_BG_SRC[k], w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0, loaded: !!(im && im.naturalWidth) }; }
        return { assets: a, drawn: JSON.parse(JSON.stringify(dgnBgDrawn)), posY: DGN_BG_POS_Y, theme: { index: builtTheme, key: THEMES[builtTheme].key }, view: { w: W, h: H, dpr: DPR, groundY: groundY } };
      },
      // 검증용 — 캔버스 픽셀 실측: (x,y) CSS px 중심 반지름 kpx 정사각 평균 RGB (던전 배경이 실제로 그려졌는지 픽셀 대조)
      pixelAvg: function (x, y, k) {
        const kk = (k == null ? 2 : k | 0), cx = Math.round(x * DPR), cy = Math.round(y * DPR);
        const x0 = Math.max(0, Math.min(canvas.width - 1, cx - kk)), y0 = Math.max(0, Math.min(canvas.height - 1, cy - kk));
        const w0 = Math.max(1, Math.min(canvas.width - x0, kk * 2 + 1)), h0 = Math.max(1, Math.min(canvas.height - y0, kk * 2 + 1));
        try {
          const d = ctx.getImageData(x0, y0, w0, h0).data;
          let r = 0, g = 0, b = 0, cnt = w0 * h0;
          for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
          return { r: Math.round(r / cnt), g: Math.round(g / cnt), b: Math.round(b / cnt) };
        } catch (e) { return null; }
      },
      golemAssets: function () { const o = { anim: {}, sw: {} }; for (const id of Object.keys(img.golem || {})) { o.anim[id] = {}; for (const k of ['walk', 'attack', 'idle', 'entrance']) o.anim[id][k] = (img.golem[id][k] || []).map(function (im) { return [im.naturalWidth, im.naturalHeight]; }); } for (const k of Object.keys(img.golemSw || {})) o.sw[k] = img.golemSw[k].map(function (im) { return [im.naturalWidth, im.naturalHeight]; }); return o; },
      // 검증용 — 🚶✨ ZIP(31) 모든 모션 프레임의 불투명 픽셀(알파>24) bbox (스프라이트 좌표 [l,t,r,b,w,h]) — 전 프레임 높이 스캔
      animBoxScan: function () { const o = {}; for (const id of Object.keys(img.golem || {})) { o[id] = {}; for (const k of ['walk', 'attack', 'idle', 'entrance']) { const arr = img.golem[id][k] || []; if (!arr.length) continue; o[id][k] = arr.map(function (im) { const ab = alphaBoxOf(im); return ab ? [ab.l, ab.t, ab.r, ab.b, im.naturalWidth || 0, im.naturalHeight || 0] : null; }); } } return o; },
      // 검증용 — ZIP(7) 은하 쇄도 등급별 8F 투명 아트 적재 상태 (등급 1..6)
      galaxyInfo: function () { const o = {}; for (let k = 1; k <= 6; k++) { const a = (img.galaxy && img.galaxy.fx && img.galaxy.fx[k]) || []; o[k] = { n: a.length, w: a[0] ? a[0].naturalWidth : 0, h: a[0] ? a[0].naturalHeight : 0 }; } return o; },
      // 검증용 — '사각 틀' 제거 실측: 페더 캐시 프레임의 테두리 최대 알파 vs 원본 (0 이면 프레임 경계 절단 없음)
      vfxSoftInfo: function () {
        const out = {};
        const bm = function (d, w, h) { let m = 0; for (let x = 0; x < w; x++) { m = Math.max(m, d[x * 4 + 3], d[((h - 1) * w + x) * 4 + 3]); } for (let y = 0; y < h; y++) { m = Math.max(m, d[(y * w) * 4 + 3], d[(y * w + (w - 1)) * 4 + 3]); } return m; };
        for (const fam of Object.keys(S16_MASK)) {
          const fr = s16(fam); if (!fr.length) continue;
          let oMax = 0, sMax = 0;
          for (let i = 0; i < fr.length; i++) {
            const im = fr[i]; if (!im) continue;
            const W0 = im.naturalWidth || im.width, H0 = im.naturalHeight || im.height;
            const o = document.createElement('canvas'); o.width = W0; o.height = H0;
            const oc = o.getContext('2d'); oc.drawImage(im, 0, 0);
            oMax = Math.max(oMax, bm(oc.getImageData(0, 0, W0, H0).data, W0, H0));
            const c = s16Soft(fam, i, im, S16_MASK[fam]);
            sMax = Math.max(sMax, bm(c.getContext('2d').getImageData(0, 0, W0, H0).data, W0, H0));
          }
          out[fam] = { frames: fr.length, origBorderAlphaMax: oMax, softBorderAlphaMax: sMax };
        }
        return out;
      },
      // 검증용 — 신규 7종(6F/8F) 이미지 적재 상태
      skill16Info: function () { const o = {}; for (const k of Object.keys(img.skill16 || {})) { const a = img.skill16[k] || []; o[k] = { n: a.length, loaded: a.filter(function (im) { return !!(im && im.naturalWidth > 0); }).length, w: a[0] ? a[0].naturalWidth : 0, h: a[0] ? a[0].naturalHeight : 0 }; } return o; },
      shieldFxInfo: function () { return { active: shieldFx.active, onAge: +shieldFx.onAge.toFixed(2), offAge: +shieldFx.offAge.toFixed(2), broken: shieldFx.broken, leechAge: +leechFx.age.toFixed(2) }; },
      // 검증용 — 2026-12-26 마이크로 폴리시 3종 실측: 성광 돌진 임팩트 스탑(고정 오프셋·영웅 그린 x) · 월식 참격 끝 보라 초승달 잔상 · 달의 약화 도트 마크
      polishInfo: function () {
        const cH = (skFx && skFx.family === 'holy_dash') ? (skFx.cfg || {}) : null;
        const dE = cH ? (cH.dashEnd || 0.24) : null, EN = cH ? dE + HD_STOP : null;
        const ic = img.s16Icon && img.s16Icon.moon_weaken;
        return {
          hd: cH ? { age: +(skFx.age || 0).toFixed(3), dE: dE, stopEnd: EN, hold: skFx.age >= dE && skFx.age < EN, retEnd: EN + HD_RET,
                     castX: Math.round(skFx.castX), dash: cH.dash || 190, holdX: Math.round(skFx.castX + (cH.dash || 190)),
                     heroHold: +heroHoldDbg.toFixed(1), heroDrawnX: heroDrawnDbg } : null,
          heroHold: +heroHoldDbg.toFixed(1), heroDrawnX: heroDrawnDbg,
          eclipseEnd: eclipseEndDrawn,
          weaken: { iconLoaded: !!(ic && ic.naturalWidth), iconW: ic ? ic.naturalWidth : 0, iconH: ic ? ic.naturalHeight : 0, marks: weakenMarks.slice() },
        };
      },
      // 검증용 — 🌠 v3.7.3 v2 유성우 대각선 장궤적 배치(발동 시드 · 클러스터 기울기/시각 · 유성별 시작/끝/각도/굵기/속도)
      msrRainInfo: function () {
        const sk = skFx;
        if (!sk || sk.family !== 'meteor_shower' || !sk._msr) return null;
        const p = sk._msr;
        return { seed: p.seed, age: +sk.age.toFixed(3), activeStreaks: sk._msrAct || 0, groundY: groundY, H: H, W: W,
          clusters: p.clusters.map(function (c) { return { w: c.w, ax: c.ax, sc: c.sc, lead: c.lead, tiltDeg: +(c.tilt * 180 / Math.PI).toFixed(1), a: c.a }; }),
          streaks: p.streaks.map(function (m) { return { V: m.V, D: m.D, sx: m.sx, sy: m.sy, ex: m.ex, ey: m.ey, thDeg: m.th, w: m.w, tl: m.tl, cls: m.cls, a: m.a }; }) };
      },
      // 검증용 — 유성우 v2 불규칙 폭격 계획(착탄 시각 V·실제 히트 T·각도·크기·낙하 시간·착탄 x·배경 유성 수) 실측 덤프
      mshPlanInfo: function () {
        const sk = skFx;
        if (!sk || sk.family !== 'meteor_shower') return null;
        const cfg = sk.cfg, cap = cfg.cap | 0, hits = cfg.hits | 0;
        const plan = mshPlan(cfg), wxs = sk.waveXs || {}, out = [];
        for (let n = 0; n < plan.sorted.length; n++) {
          const it = plan.sorted[n], xs = wxs[it.i];
          if (!xs || it.j >= xs.length) continue;
          const seed = it.i * 17 + it.j * 3 + 1;
          const h = mshHitGeo(seed, xs[it.j], it.V);
          out.push({ i: it.i, j: it.j, T: +it.T.toFixed(4), V: +it.V.toFixed(4), d: +(it.V - it.T).toFixed(4), cl: it.cl + 1,
            seed: seed, thDeg: +h.thDeg.toFixed(2), ix: +h.ix.toFixed(1), x: +xs[it.j].toFixed(1), dx: +(h.ix - xs[it.j]).toFixed(1),
            D: +h.D.toFixed(3), sz: +h.sz.toFixed(3), cls: h.cls });
        }
        return { hits: hits, cap: cap, TOL: plan.TOL, ncl: plan.ncl, clusters: plan.clusters.map(function (c) { return c.length; }),
          ctimes: plan.ctimes.map(function (t) { return +t.toFixed(4); }), nbg: 6 + Math.floor(hash(7, 91.3) * 2.999), items: out };
      },
      // 검증용 — 🌠 v3.2.1 유성우 크리스탈 마스터 불규칙 낙하 계획 (착탄 시각 V·각도·크기·낙하 시간·착탄 x 실측 덤프)
      mshMasterInfo: function () {
        const sk = skFx;
        if (!sk || sk.family !== 'meteor_shower') return null;
        const cfg = sk.cfg, capN = (cfg.cap | 0) || 8, cfgP = (cfg.cap | 0) ? cfg : Object.assign({}, cfg, { cap: capN });
        const plan = mshPlan(cfgP), wxs = sk.waveXs || {}, out = [], age = sk.age; let act = 0;
        for (let n = 0; n < plan.sorted.length; n++) {
          const it = plan.sorted[n], xs = wxs[it.i];
          if (!xs || it.j >= xs.length) continue;
          const seed = it.i * 17 + it.j * 3 + 1, h = mshMasterGeo(seed, xs[it.j], it.V);
          const a = age - it.V + h.D; if (a >= 0 && a < h.D) act++;
          out.push({ i: it.i, j: it.j, T: +it.T.toFixed(4), V: +it.V.toFixed(4), d: +(it.V - it.T).toFixed(4), cl: it.cl + 1, seed: seed,
            thDeg: +h.thDeg.toFixed(2), ix: +h.ix.toFixed(1), x: +xs[it.j].toFixed(1), dx: +(h.ix - xs[it.j]).toFixed(1), D: +h.D.toFixed(3), sz: +h.sz.toFixed(3), cls: h.cls });
        }
        return { hits: cfg.hits | 0, cap: cfg.cap | 0, TOL: plan.TOL, ncl: plan.ncl, age: +age.toFixed(3), fade: +sk.fade.toFixed(3), active: act,
          clusters: plan.clusters.map(function (c) { return c.length; }),
          ctimes: plan.ctimes.map(function (t) { return +t.toFixed(4); }), nbg: 5 + Math.floor(hash(7, 91.3) * 2.999), items: out };
      },
      // 강화 탭 Lv 스트립 — 작은 히어로 초상 (남/여 idle 프레임의 머리~가슴 크롭, 40×40 픽셀)
      portrait: function (cv, gender) {
        if (!cv || !img || !img.hero) return false;
        const g = gender === 'female' ? 'female' : 'male';
        const im = img.hero[g] && (img.hero[g].idle || img.hero[g].walk_1);
        if (!im) return false;
        const c = cv.getContext('2d');
        c.imageSmoothingEnabled = false;
        c.clearRect(0, 0, cv.width, cv.height);
        const sx = (g === 'female' ? 104 : 93) - 42, sy = 16, sw = 84, sh = 84;
        c.drawImage(im, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
        return true;
      },
      z3State: function () { return { last: z3Drawn.last, log: z3Drawn.log.slice() }; },
      numCols: function (k) { try { numSprite('1', k); return numSprite.colsMap[k] || null; } catch (e) { return null; } },
      fxState: function () { return { ghosts: ghosts.length, slashFx: slashFx.length, pierce: pierce.length, slashes: slashes.length, cuts: cuts.length, glints: glints.length, sparks: sparks.length, coins: coins.length, nums: nums.length, numList: nums.map(function (n) { return { k: n.kind, t: n.text }; }), dusts: dusts.length,
        juice: { rings: jRings.length, bursts: jBursts.length, debris: jDebris.length, shards: jShards.length, cross: jCross.length, rim: juiceDrawn.rim || 0, dome: jDome.length,
          zoom: +juiceDrawn.zoom.toFixed(4), zoomCenter: [juiceDrawn.cx, juiceDrawn.cy], tx: juiceDrawn.tx, ty: juiceDrawn.ty,
          kickX: juiceDrawn.kickX, kickY: juiceDrawn.kickY, shake: +(+juiceDrawn.shake).toFixed(2), kickAmp: +(+juiceDrawn.kickAmp).toFixed(2), monFlash: juiceDrawn.monFlash },
        crescent: { list: slashes.map(function (s) { const V3 = (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.V3) || {}; const SS = V3.SLASH && V3.SLASH[s.kind]; return { kind: s.kind, age: +s.age.toFixed(3), dur: s.dur, hx: s.hx, sc: +s.sc.toFixed(3), style: (SS && SS.style) || null }; }), style: { outer: CRESCENT.OUTER, inner: CRESCENT.INNER, rim: CRESCENT.RIM, innerAlpha: CRESCENT.INNER_ALPHA } },
        sk: { active: skFx ? skFx.id : null, family: skFx ? skFx.family : null, age: skFx ? +skFx.age.toFixed(2) : 0, xs: (skFx && skFx.xs) ? skFx.xs.map(function (v) { return Math.round(v); }) : null, wxs: (skFx && skFx.wxs) ? skFx.wxs.map(function (v) { return Math.round(v); }) : null, stars: skStars.length, rings: skRings.length, pillars: skPillars.length, swords: skSwords.length, flashes: skFlashes.length, slashes: skSlashes.length,
          shield: { active: shieldFx.active, onAge: +shieldFx.onAge.toFixed(2), offAge: +shieldFx.offAge.toFixed(2), leechAge: +leechFx.age.toFixed(2), leechSrc: [leechFx.srcX == null ? null : Math.round(leechFx.srcX), leechFx.srcY == null ? null : Math.round(leechFx.srcY)] },
          galaxy: { grade: galaxyDrawn.grade, frame: galaxyDrawn.frame, x: galaxyDrawn.x, y: galaxyDrawn.y, w: galaxyDrawn.w, h: galaxyDrawn.h, frames: galaxyDrawn.frames, key: galaxyDrawn.key, sc: galaxyDrawn.sc } } }; },
    };
  }

  window.V2Renderer = { create: create, THEMES: THEMES, themeIndexForStage: themeIndexForStage };
})();
