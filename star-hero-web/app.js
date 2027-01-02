/* 별빛 용사 키우기 v2 — 앱 진입점
   에셋 로드 → 게임 루프 → HUD/강화 버튼/토글/사운드/저장(localStorage). */
(function () {
  'use strict';

  // ───────── 저장 키 (항목마다 하나씩) ─────────
  const K = {
    gold: 'v2.gold', kills: 'v2.kills', stage: 'v2.stage', stageKills: 'v2.stageKills',
    lvAtk: 'v2.lvAtk', lvHp: 'v2.lvHp', lvSpd: 'v2.lvSpd', lvCritDmg: 'v2.lvCritDmg', lvCrit: 'v2.lvCrit',
    lvNebulaDmg: 'v2.lvNebulaDmg', lvNebula: 'v2.lvNebula',
    gender: 'v2.gender', mute: 'v2.mute', bgm: 'v2.bgm',   // v2.bgm: '1' 온(기본) · '0' 오프 — BGM 개별 토글(볼륨>0 과 동기)
    audioCfg: 'v2.audioCfg',   // 🔊 ⚙️ 설정 팝업 사운드 볼륨 JSON 1키 { bgm: 0~100, sfx: 0~100 } (신규 키 1개 · 기존 v2.* 불변)
    adScrolls: 'v2.adScrolls',   // 📜 광고 버프 스크롤 — { gold, exp, dust: 만료 시각 ms } JSON 1키 (신규 키 1개 · 기존 v2.* 불변)
    skillAuto: 'v2.skillAuto',   // 스킬 AUTO 토글 상태('1' 온 · '0' 오프) — 재접속해도 유지
    speedMode: 'v2.speedMode',   // ⚡ 무료 상시 배속 ('1' = 1× / '2' = 2× · 기본 '1') — 재접속 유지
    weapons: 'v2.weapons', eqWeapon: 'v2.eqWeapon',
    equip3: 'v2.equip3',   // 3부위 장비 확장 — 강화 +N · 방어구/반지 보유·장착 (무기 맵은 기존 키 그대로)
    gems: 'v2.gems',
    lv: 'v2.lv', exp: 'v2.exp', sp: 'v2.sp', stStr: 'v2.stStr', stCrit: 'v2.stCrit', stGold: 'v2.stGold',
    dailyGemDate: 'v2.dailyGemDate',   // 무료 보급(+50💎) 마지막 수령일 YYYY-MM-DD (1일 1회)
    prologueSeen: 'v2.prologueSeen',   // 8컷 프롤로그 시청 완료(1) — 재생 강제 아님
    lastActiveAt: 'v2.lastActiveAt',   // 마지막 활동 ms 타임스탬프 (오프라인 방치 보상 기준)
    offlinePending: 'v2.offlinePending', // 정산 대기 중인 방치 보상(JSON) — 미수령 상태 보존
    offlineDay: 'v2.offlineDay',     // 💤 v2.8 오프라인 방치 일일 누적 — { date: 'YYYY-MM-DD'(KST), ms: 지급 누적 ms } · KST 하루 최대 12시간
    skillsOwned: 'v2.skillsOwned', skillsEquip: 'v2.skillsEquip', skillsLv: 'v2.skillsLv',   // (기존 키 — 읽기만 해서 이관 · 원본 보존)
    s10Owned: 'v2.s10Owned', s10Lv: 'v2.s10Lv', s10Presets: 'v2.s10Presets', s10ActivePreset: 'v2.s10ActivePreset',   // 통합 스킬 10종 — 새 키 4개만 사용
    summonCount: 'v2.summonCount', summonLv: 'v2.summonLv', summonGift: 'v2.summonGift',   // 🎰 (구) 공용 소환 레벨 키 — 읽기만(4풀 이관 폴백) · 원본 보존
    // 🆕 2026-12-30 v2.1 소환 레벨 4풀 분리 — 풀마다 독립 count / lv / gift
    summonCount_weapon: 'v2.summonCount_weapon', summonLv_weapon: 'v2.summonLv_weapon', summonGift_weapon: 'v2.summonGift_weapon',
    summonCount_armor: 'v2.summonCount_armor', summonLv_armor: 'v2.summonLv_armor', summonGift_armor: 'v2.summonGift_armor',
    summonCount_accessory: 'v2.summonCount_accessory', summonLv_accessory: 'v2.summonLv_accessory', summonGift_accessory: 'v2.summonGift_accessory',
    summonCount_skill: 'v2.summonCount_skill', summonLv_skill: 'v2.summonLv_skill', summonGift_skill: 'v2.summonGift_skill',
    adFreePull: 'v2.adFreePull',   // 📺 ▶ 무료 소환 — { date: "YYYY-MM-DD", used: 0 } 하루 공용 5/5 · KST 자정 리셋 (신규 키 1개)
    adScrollDaily: 'v2.adScrollDaily',   // 📜 광고 버프 스크롤 일일 시청 횟수 — v2.9부터 { date: "YYYY-MM-DD", used: { gold, exp, dust } } 스크롤 종류마다 각각 하루 2/2 · KST 자정 리셋 (같은 키 1개 · 구 숫자 used 는 종류를 알 수 없어 당일만 모두 소진으로 안전 이관 후 자정 리셋)
    dungeon: 'v2.dungeon',   // 🏰 일일 던전 4종 — 날짜·남은 열쇠·최고 기록 JSON (KST 자정 리셋)
    attendance: 'v2.attendance',   // 📅 7일 출석 체크 — { day: 0..7, lastDate: 'YYYY-MM-DD' } 누적 7일 순환 · KST 자정 하루 1회 (신규 키 1개)
    achievements: 'v2.achievements',   // 🏆 업적(누적 다이아) — { claimed: { '<그룹>_<등급>': 1 } } 영구 1회 수령 (신규 키 1개)
    promoTier: 'v2.promoTier',   // 👑✨ 승급(전직) 티어 0~9 (0=별먼지 · 기본 0) — 신규 키 1개만 추가
    dust: 'v2.dust',   // ✨ 별빛 가루 — 장비 72종 강화 전용 재화 (첫 부팅/기존 세이브 마이그레이션 1회 500)
    nickname: 'v2.nickname',   // 👑 미니 프로필 닉네임 (신규 키 1개 · 기본 '별빛 용사' · 편집했을 때만 저장 · 기존 키 변경 0)
    mail: 'v2.mail',   // 📬 우편함 수령 기록 — { claimed: { '<우편 id>': 1 } } 영구 1회 수령 (신규 키 1개 · 기존 우편 수령 id 보존)
    seenNotices: 'v2.seenNotices',   // 📢 v2.7 공지 읽음 추적 — 읽은 공지 id 배열(최신이 뒤 · 최대 80개 · 오래된 것부터 제거) (신규 키 1개)
    seenPatchId: 'v2.seenPatchId',   // ✨ v2.7 인게임 업데이트(패치) 안내 팝업 — 마지막으로 확인한 PATCH_NOTE.id (신규 키 1개)
    sleepIdleMin: 'v2.sleepIdleMin',   // 🌙 v2.9 절전 모드 자동 진입(분) — '0'(끄기) | '1' | '3'(기본) | '5' (신규 키 1개)
    fpsCap: 'v2.fpsCap',   // ⚡ v3.2.6 프레임 상한 — '60'(기본 · 부드럽게) | '30'(발열·배터리 절약) (신규 키 1개 · 전투·보상 계산과 무관)
    lastBackupAt: 'v2.lastBackupAt',   // 💾 v2.9 마지막으로 백업 코드를 복사·파일 저장한 시각 ms (신규 키 1개 · 7일 지나면 설정 안에 백업 권장 힌트)
    bossGate: 'v2.bossGate',   // ⚔ v3.2.7 — 보스 실패 후 같은 스테이지 파밍 고정 { stage: 보스층, from: 파밍층 } JSON (신규 키 1개) · 재접속해도 자동 보스 진입 0
    enhanceMul: 'v2.enhanceMul',   // 🆕 v3.7 — 접이식 강화 배수 선택('100' | '10' | '1') 저장 → 재접속해도 고정
    migV37: 'v2.migV37',           // 🆕 v3.7 — 통합 마이그레이션(다이아×100 · 골드×10 · 강화×5 · EXP 2차 곡선) 1회 완료 플래그
    lvMile: 'v2.lvMile',           // 🆕 v3.7 — 레벨 100 마일스톤 보상 마지막 수령 레벨 (100..1000)
    mastery: 'v2.mastery',         // 🆕 v3.7 — Lv.1000 이후 별빛 숙련도
  };
  const DUST_STARTER = 500;   // ✨ 별빛 가루 첫 지급량 — v2.dust 키가 없을 때 딱 1회 (바로 강화 맛보기 · 재로드 중복 0)

  // ══════════════════ 🆕 v3.7 통합 마이그레이션 (1회 · v2.migV37) ══════════════════
  //  · 다이아 잔액 · 미수령 방치 보상 다이아 ×100
  //  · 골드 잔액 · 미수령 방치 보상 골드 ×10 · 강화 레벨 7종 ×5 (Lv.35 → Lv.175 · 상승량 1/5 이라 전투력 보존)
  //  · 레벨/EXP: 지수 곡선 → 20×Lv²+300×Lv 2차 곡선으로 '바 진행률' 환산 · 쌓인 미사용 EXP 는 최대 +3레벨 인정, 초과분은 골드 보상 전환
  //  · 미수령 방치 EXP: 옛 곡선 기준 1레벨분까지 새 곡선 EXP 로 환산 (폭주 방지)
  //  · 플래그가 '1' 이면 다시는 실행하지 않는다 — 새로고침·재접속 중복 ×100/×10/×5 원천 차단
  function migrateV37() {
    if (localStorage.getItem('v2.migV37') === '1') return (window.__MIGV37 = window.__MIGV37 || { skipped: true });
    const info = { applied: true, at: Date.now() };
    const getNum = function (k) { try { const v = localStorage.getItem(k); if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; } catch (e) { return null; } };
    const set = function (k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { /* noop */ } };
    const oldNeedOf = function (lv) { return Math.round(500 * Math.pow(1.16, Math.max(1, lv | 0) - 1)); };
    const newNeedOf = function (lv) { const L = Math.max(1, lv | 0); return L >= 1000 ? (20 * 999 * 999 + 300 * 999) : (20 * L * L + 300 * L); };
    try {
      // ① 다이아 잔액 ×100
      const g0 = getNum('v2.gems');
      if (g0 != null) { set('v2.gems', Math.floor(g0 * 100)); info.gems = { before: g0, after: Math.floor(g0 * 100) }; }
      // ② 골드 잔액 ×10
      const au0 = getNum('v2.gold');
      if (au0 != null) { set('v2.gold', Math.floor(au0 * 10)); info.gold = { before: au0, after: Math.floor(au0 * 10) }; }
      // ③ 강화 레벨 ×5 (공격력 · 체력 · 치명타 공격력 · 치명타 확률 · 성운의 일격 · 성운 확률 · 공속)
      const lvKeys = ['v2.lvAtk', 'v2.lvHp', 'v2.lvCritDmg', 'v2.lvCrit', 'v2.lvNebulaDmg', 'v2.lvNebula', 'v2.lvSpd'];
      info.enh = {};
      for (let i = 0; i < lvKeys.length; i++) {
        const v = getNum(lvKeys[i]);
        if (v != null) { set(lvKeys[i], Math.floor(v) * 5); info.enh[lvKeys[i]] = { before: Math.floor(v), after: Math.floor(v) * 5 }; }
      }
      // ④ 레벨 · EXP — 진행률 환산 (+ 최대 +3레벨 · 초과분 골드 전환)
      const lvRaw = getNum('v2.lv'), expRaw = getNum('v2.exp');
      let oldLv = lvRaw != null ? Math.max(1, Math.floor(lvRaw)) : 1;
      if (lvRaw != null && expRaw != null) {
        const oldNeed = oldNeedOf(oldLv);
        const r = expRaw / oldNeed;
        const whole = Math.floor(r + 1e-9);
        const granted = Math.min(3, Math.max(0, whole));
        const frac = Math.max(0, r - whole);
        const newLv = Math.min(1000, oldLv + granted);
        const newExp = Math.floor(frac * newNeedOf(newLv));
        const excessOldExp = whole > granted ? (whole - granted) * oldNeed : 0;
        set('v2.lv', newLv); set('v2.exp', newExp);
        if (excessOldExp > 0) set('v2.gold', Math.floor((getNum('v2.gold') || 0) + Math.floor(excessOldExp)));
        info.level = { beforeLv: oldLv, beforeExp: expRaw, beforeNeed: oldNeed, ratio: Math.round(r * 10000) / 10000, afterLv: newLv, afterExp: newExp, afterNeed: newNeedOf(newLv), granted: granted, excessGold: excessOldExp };
      }
      // ⑤ 미수령 방치 보상 (v2.offlinePending) — 다이아 ×100 · 골드 ×10 · EXP 새 곡선 환산(최대 1레벨분)
      try {
        const op = localStorage.getItem('v2.offlinePending');
        if (op) {
          const p = JSON.parse(op);
          if (p && typeof p === 'object') {
            const b = { gold: Math.floor(+p.gold || 0), exp: Math.floor(+p.exp || 0), gems: Math.floor(+p.gems || 0) };
            const needO = oldNeedOf(oldLv);
            const rr = Math.max(0, p.exp || 0) / needO;
            const newExpP = Math.floor(Math.min(1, rr) * newNeedOf(oldLv));
            p.gold = Math.floor((+p.gold || 0) * 10);
            p.gems = Math.min(3000, Math.floor((+p.gems || 0) * 100));
            p.exp = newExpP;
            localStorage.setItem('v2.offlinePending', JSON.stringify(p));
            info.offlinePending = { before: b, after: { gold: p.gold, exp: p.exp, gems: p.gems } };
          }
        }
      } catch (e) { /* 깨진 pending 은 무시 */ }
      set('v2.migV37', '1');
      info.flag = '1';
    } catch (e) { info.error = String(e && e.message || e); }
    window.__MIGV37 = info;
    return info;
  }

  function readSaved() {
    try { migrateV37(); } catch (e) { /* 마이그레이션 실패해도 부팅 계속 */ }
    // 큰 수 안전 파싱 (2026-12-26): parseInt('1e+21') === 1 로 초기화되는 폭탄 제거 — Number() + 유한성·음수·소수 정리
    //   · localStorage 가 '1e+21'·'1e+25' 같은 지수 표기를 돌려준다(String(1e21) === '1e+21')
    //   · 숫자가 아니거나 무한대면 기본값 d · 저장값이 없으면 d 그대로
    const num = function (k, d) {
      try {
        const v = localStorage.getItem(k);
        if (v == null || v === '') return d;
        const n = Number(v);
        if (!Number.isFinite(n)) return d;
        return Math.max(0, Math.floor(n));
      } catch (e) { return d; }
    };
    let gender = 'male', mute = false, bgm = true, dailyGemDate = '';
    let bgmVol = 100, sfxVol = 100, audioCfgSeen = false;   // 🔊 v2.audioCfg — 설정 팝업 BGM·SFX 볼륨(0~100%)
    // ── 📺 ▶ 무료 소환 (v2.adFreePull JSON 1키) — { date: "YYYY-MM-DD", used: 0 } 하루 공용 5/5 ──
    let adFreePullRaw = null;
    try { const af = localStorage.getItem(K.adFreePull); if (af) { const o = JSON.parse(af); if (o && typeof o === 'object') adFreePullRaw = { date: String(o.date || ''), used: Math.max(0, Math.min(5, parseInt(o.used, 10) || 0)) }; } } catch (e) { adFreePullRaw = null; }
    // ── 🎰 소환 레벨 4풀 분리 (2026-12-30 v2.1) — weapon · armor · accessory(반지) · skill ──
    //   · 새 키 v2.summonCount_<풀> · v2.summonLv_<풀> · v2.summonGift_<풀> 이 있으면 그 값을 쓰고,
    //     없으면 구 공용 키(v2.summonCount/Lv/Gift)를 4풀 모두에 그대로 복사 → 기존 세이브 손해 0 (구 키는 지우지 않고 원본 보존)
    let summonLegacy = { count: 0, lv: 1, gift: null };
    try {
      const sc = localStorage.getItem(K.summonCount); if (sc != null) { const n = parseInt(sc, 10); if (!isNaN(n) && n > 0) summonLegacy.count = n; }
      const sl = localStorage.getItem(K.summonLv); if (sl != null) { const n = parseInt(sl, 10); if (!isNaN(n) && n > 0) summonLegacy.lv = n; }
      const sg = localStorage.getItem(K.summonGift); if (sg) { const o = JSON.parse(sg); if (o && typeof o === 'object') summonLegacy.gift = o; }
    } catch (e) { /* 저장소를 못 읽어도 Lv.1 로 플레이 */ }
    const summonPools = {};
    for (const _pool of ['weapon', 'armor', 'accessory', 'skill']) {
      let count = null, lv = null, gift = null;
      try {
        const sc = localStorage.getItem(K['summonCount_' + _pool]);
        if (sc != null && sc !== '') { const n = parseInt(sc, 10); if (!isNaN(n) && n >= 0) count = n; }
        const sl = localStorage.getItem(K['summonLv_' + _pool]);
        if (sl != null && sl !== '') { const n = parseInt(sl, 10); if (!isNaN(n) && n > 0) lv = n; }
        const sg = localStorage.getItem(K['summonGift_' + _pool]);
        if (sg) { const o = JSON.parse(sg); if (o && typeof o === 'object') gift = o; }
      } catch (e) { /* 깨진 풀 값은 구 공용 값으로 폴백 */ }
      if (count == null) count = summonLegacy.count;
      if (lv == null) lv = summonLegacy.lv;
      if (gift == null) gift = summonLegacy.gift ? Object.assign({}, summonLegacy.gift) : {};
      summonPools[_pool] = { count: count, lv: lv, gift: gift };
    }
    // ── 📜 광고 버프 스크롤 일일 시청 횟수 (v2.adScrollDaily JSON 1키) — v2.9부터 { date: "YYYY-MM-DD", used: { gold, exp, dust } } 스크롤마다 각각 하루 2/2 ──
    let adScrollDailyRaw = null;
    try { const ad = localStorage.getItem(K.adScrollDaily); if (ad) { const o = JSON.parse(ad); if (o && typeof o === 'object') { const u = o.used; let used = null; if (u && typeof u === 'object' && !Array.isArray(u)) { used = { gold: Math.max(0, parseInt(u.gold, 10) || 0), exp: Math.max(0, parseInt(u.exp, 10) || 0), dust: Math.max(0, parseInt(u.dust, 10) || 0) }; } else if (u != null) { const n = Math.max(0, parseInt(u, 10) || 0); used = { gold: n, exp: n, dust: n }; } adScrollDailyRaw = { date: String(o.date || ''), used: used }; } } } catch (e) { adScrollDailyRaw = null; }
    // ── 👑✨ 승급(전직) 티어 (v2.promoTier · 0~9 · 기본 0=별먼지) — 없거나 이상한 값이면 0 ──
    let promoTier = 0;
    try {
      const ptRaw = localStorage.getItem(K.promoTier);
      const ptMax = (window.V2Combat && window.V2Combat.PROMO) ? window.V2Combat.PROMO.tiers.length - 1 : 9;
      const pt = parseInt(ptRaw, 10);
      if (!isNaN(pt)) promoTier = Math.max(0, Math.min(ptMax, pt));
    } catch (e) { /* 저장소를 못 읽어도 별먼지(×1.0)로 플레이 */ }
    // ── ⚔ v3.2.7 (#9) 보스 실패 후 파밍 고정(bossGate) — { stage: 보스층, from: 파밍층 } JSON 1키 · 없으면 null ──
    let bossGateRaw = null;
    try {
      const bgRaw = localStorage.getItem(K.bossGate);
      if (bgRaw) {
        const o = JSON.parse(bgRaw);
        if (o && typeof o === 'object' && o.stage != null && o.from != null) {
          const gs = parseInt(o.stage, 10), gf = parseInt(o.from, 10);
          if (isFinite(gs) && isFinite(gf) && gs > 0 && gf > 0) bossGateRaw = { stage: gs, from: gf };
        }
      }
    } catch (e) { bossGateRaw = null; }
    let speedMode = 1.25;   // ⚡ v3.7.2 — 2× 토글 삭제 · 기본 배속 상시 1.25× 고정 (저장값 '1'/'2' 무시)
    let fpsCap = 60;   // ⚡ v2.fpsCap — '30' 일 때만 30fps (없거나 이상한 값이면 60fps)
    // ── ✨ 별빛 가루 (v2.dust) — 키가 없을 때만 1회 500 스타터 지급 (0 이면 그대로 0 · 재로드 중복 0) ──
    let dust = 0, dustStarter = false;
    try {
      const dustRaw = localStorage.getItem(K.dust);
      if (dustRaw == null || dustRaw === '') { dust = DUST_STARTER; dustStarter = true; }
      else {
        // 큰 수 안전 파싱 — parseInt('1e+21') === 1 폭탄 제거 (2026-12-26)
        const n = Number(dustRaw);
        dust = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
      }
    } catch (e) { dust = DUST_STARTER; dustStarter = true; }
    // ── 👑 미니 프로필 닉네임 (v2.nickname · 신규 키 · 없으면 기본 '별빛 용사') — 읽기만 하고 저장은 편집 때만 ──
    let nickname = '별빛 용사';
    try {
      const nkRaw = localStorage.getItem(K.nickname);
      if (nkRaw != null) { const nk = String(nkRaw).replace(/\s+/g, ' ').trim().slice(0, 12); if (nk) nickname = nk; }
    } catch (e) { /* 저장소를 못 읽어도 기본 닉네임 */ }
    try {
      if (localStorage.getItem(K.gender) === 'female') gender = 'female';
      mute = localStorage.getItem(K.mute) === '1';
      bgm = localStorage.getItem(K.bgm) !== '0';   // 저장값이 없으면 BGM 켜짐(기본)
      dailyGemDate = localStorage.getItem(K.dailyGemDate) || '';
      speedMode = 1.25;   // ⚡ v3.7.2 — 저장값('1'/'2')이 남아 있어도 상시 1.25× 고정
      fpsCap = localStorage.getItem(K.fpsCap) === '30' ? 30 : 60;
    } catch (e) { /* 저장소를 못 읽어도 게임은 돌아간다 */ }
    // ── 🔊 ⚙️ 설정 팝업 사운드 볼륨 (v2.audioCfg JSON 1키) — 없으면 기존 v2.bgm('0'/'1')으로 첫 시드 ──
    try {
      const rawCfg = localStorage.getItem(K.audioCfg);
      if (rawCfg) {
        const o = JSON.parse(rawCfg);
        if (o && typeof o === 'object') {
          const b = Number(o.bgm), s = Number(o.sfx);
          if (Number.isFinite(b)) { bgmVol = Math.max(0, Math.min(100, Math.round(b))); audioCfgSeen = true; }
          if (Number.isFinite(s)) { sfxVol = Math.max(0, Math.min(100, Math.round(s))); audioCfgSeen = true; }
        }
      }
    } catch (e) { /* 깨진 볼륨 설정은 기본값으로 */ }
    if (!audioCfgSeen) bgmVol = bgm ? 100 : 0;   // 기존 v2.bgm='0' → BGM 0% · '1'/없음 → 100%
    bgm = bgmVol > 0;                             // v2.bgm 은 'BGM 볼륨 > 0' 과 항상 동기
    // ── 📜 광고 버프 스크롤 (v2.adScrolls JSON 1키) — { gold, exp, dust: 만료 시각 ms } · 없거나 깨져도 0(비활성) ──
    let adScrolls = { gold: 0, exp: 0, dust: 0 };
    try {
      const rawAd = localStorage.getItem(K.adScrolls);
      if (rawAd) {
        const o = JSON.parse(rawAd);
        if (o && typeof o === 'object') {
          ['gold', 'exp', 'dust'].forEach(function (k) {
            const n = Number(o[k]);
            if (Number.isFinite(n) && n > 0) adScrolls[k] = Math.floor(n);
          });
        }
      }
    } catch (e) { /* 깨진 스크롤 저장값은 비활성(0)으로 시작 */ }
    const stage = Math.max(1, num(K.stage, 1));
    const need = (window.V2Combat && window.V2Combat.stageNeed) ? window.V2Combat.stageNeed(stage) : 100;
    // ── 3부위 장비: 무기 보유 맵(v2.weapons) · 장착 무기(v2.eqWeapon) · 확장(v2.equip3: 강화 +N · 방어구/반지) ──
    //   · 옛 세이브의 w0_1..w5_1 은 새 24종 체인의 첫 단계(normal_1 · rare_1 · hero_1 · legend_1 · myth_1 · constellation_1)로 이관 (수량 유지)
    const E3R = window.V2Equip3, LEG = (E3R && E3R.LEGACY_W) || {};
    let wOwned = null, eqW = null, eq3 = null;
    try {
      const raw = localStorage.getItem(K.weapons);
      if (raw) {
        const o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          wOwned = {};
          for (const id in o) {
            const nid = LEG[id] || id;
            const it = E3R && E3R.byId(nid);
            if (it && it.cat === 'weapon') {
              const n = parseInt(o[id], 10);
              if (n > 0) wOwned[nid] = Math.min(9999, (wOwned[nid] | 0) + Math.min(9999, n));
            } else if (window.V2Weapons && window.V2Weapons.byId(id)) {
              const n = parseInt(o[id], 10);
              if (n > 0) wOwned[id] = Math.min(9999, (wOwned[id] | 0) + n);
            }
          }
        }
      }
      eqW = localStorage.getItem(K.eqWeapon);
      if (eqW && LEG[eqW]) eqW = LEG[eqW];
      const raw3 = localStorage.getItem(K.equip3);
      if (raw3) { const o3 = JSON.parse(raw3); if (o3 && typeof o3 === 'object') eq3 = o3; }
    } catch (e) { /* 장비 저장소를 못 읽어도 기본 검으로 플레이 */ }
    // ── 스킬 3키 (v2.skillsOwned · v2.skillsEquip · v2.skillsLv) — 없거나 깨져도 기본 4계열 1등급으로 시작 ──
    let skOwned = null, skEquip = null, skLv = null;
    try {
      const so = localStorage.getItem(K.skillsOwned); if (so) { const o = JSON.parse(so); if (o && typeof o === 'object') skOwned = o; }
      const se = localStorage.getItem(K.skillsEquip); if (se) { const o = JSON.parse(se); if (o && typeof o === 'object') skEquip = o; }
      const sl = localStorage.getItem(K.skillsLv); if (sl) { const o = JSON.parse(sl); if (o && typeof o === 'object') skLv = o; }
    } catch (e) { /* 스킬 저장소를 못 읽어도 기본 스킬로 플레이 */ }
    // ── 통합 스킬 10종 새 키 4개 (v2.s10Owned · v2.s10Lv · v2.s10Presets · v2.s10ActivePreset) ──
    let s10Owned = null, s10Lv = null, s10Presets = null, s10ActivePreset = null;
    try {
      const a = localStorage.getItem(K.s10Owned); if (a) { const o = JSON.parse(a); if (o && typeof o === 'object') s10Owned = o; }
      const b = localStorage.getItem(K.s10Lv); if (b) { const o = JSON.parse(b); if (o && typeof o === 'object') s10Lv = o; }
      const c = localStorage.getItem(K.s10Presets); if (c) { const o = JSON.parse(c); if (Array.isArray(o)) s10Presets = o; }
      const d = localStorage.getItem(K.s10ActivePreset); if (d != null && d !== '') { const n = parseInt(d, 10); if (!isNaN(n)) s10ActivePreset = n; }
    } catch (e) { /* 새 스킬 저장소를 못 읽어도 기본값으로 플레이 */ }
    // 첫 실행/기존 세이브 = 일반 '낡은 철 대검'(normal_1 · 일반 T1) 1자루 장착 → 뽑기로 더 높은 등급을 얻는 재미
    if (!wOwned || !Object.keys(wOwned).length) wOwned = { normal_1: 1 };
    if (!eqW || !wOwned[eqW]) {
      eqW = wOwned.normal_1 ? 'normal_1' : null;
      if (!eqW) { for (const id in wOwned) { if (!eqW || (E3R ? E3R.equipEffect(id, 0) : 0) > (E3R ? E3R.equipEffect(eqW, 0) : 0)) eqW = id; } }
    }
    return {
      gold: Math.max(0, num(K.gold, 0)),
      gems: Math.max(0, num(K.gems, 100000)),   // 💎 별빛 다이아 — v3.7 ×100 (첫 실행 기본 100,000)
      kills: Math.max(0, num(K.kills, 0)),
      stage: stage,
      stageKills: Math.max(0, Math.min(need - 1, num(K.stageKills, 0))),
      lvAtk: Math.max(0, num(K.lvAtk, 0)),
      lvHp: Math.max(0, num(K.lvHp, 0)),   // 최대 체력 강화 — 2026-12-30 신규 저장 키 v2.lvHp (기존 세이브 없으면 0 = 기존과 동일)
      lvSpd: Math.max(0, num(K.lvSpd, 0)),   // 공격 속도 — UI 제외, 저장 호환용으로만 읽고 그대로 보존
      lvCritDmg: Math.max(0, num(K.lvCritDmg, 0)),
      lvCrit: Math.max(0, Math.min(5000, num(K.lvCrit, 0))),   // 🆕 v3.7 5배 세분화 — 0.02%×lv · Lv.5000 = 100.0%
      lvNebulaDmg: Math.max(0, num(K.lvNebulaDmg, 0)),
      lvNebula: Math.max(0, Math.min(5000, num(K.lvNebula, 0))),   // 🆕 v3.7 5배 세분화 — 0.02%×lv · Lv.5000 = 100.0%
      lv: Math.max(1, Math.min(1000, num(K.lv, 1))),        // 영웅 레벨 (v3.7 — Lv.1~1000 자유 등반 · 승급 레벨 상한 없음)
      exp: Math.max(0, num(K.exp, 0)),       // 경험치
      sp: Math.max(0, num(K.sp, 0)),         // 성장 스탯포인트
      stStr: Math.max(0, num(K.stStr, 0)),
      stCrit: Math.max(0, num(K.stCrit, 0)),
      stGold: Math.max(0, num(K.stGold, 0)),
      mastery: Math.max(0, num(K.mastery, 0)),   // 🆕 v3.7 Lv.1000 이후 별빛 숙련도
      gender: gender, mute: mute, bgm: bgm, bgmVol: bgmVol, sfxVol: sfxVol, dailyGemDate: dailyGemDate,
      speedMode: speedMode,
      fpsCap: fpsCap,
      adScrolls: adScrolls,
      dust: dust, dustStarter: dustStarter,
      nickname: nickname,
      promoTier: promoTier,
      summonPools: summonPools,
      adScrollDaily: adScrollDailyRaw,
      adFreePull: adFreePullRaw,
      weapons: wOwned, weapon: eqW, equip3: eq3,
      skillsOwned: skOwned, skillsEquip: skEquip, skillsLv: skLv,
      s10Owned: s10Owned, s10Lv: s10Lv, s10Presets: s10Presets, s10ActivePreset: s10ActivePreset,
      bossGate: bossGateRaw,
    };
  }

  // ───────── 사운드 — engine/sfx.js (Web Audio 합성 효과음 + 4테마 BGM) ─────────
  //  · 실제 합성·믹싱·쓰로틀·보이스 상한·마스터 컴프레서는 전부 engine/sfx.js(V2Sfx)
  //  · 여기 Sound 는 기존 호출부(Sound.swing / hit / skill / levelUp …)를 그대로 잇는 얇은 파사드.
  //    (오디오는 전투·저장과 완전히 분리된 렌더/FX 사이드이펙트 · 게임 상태를 읽지도 쓰지도 않는다)
  const Sound = (function () {
    const SFX = window.V2Sfx;
    if (!SFX || !SFX.create) {
      const noop = function () {};
      const o = {};
      ['unlock', 'setMuted', 'setBgm', 'setBgmVolume', 'setSfxVolume', 'setTheme', 'swing', 'hit', 'skillCast', 'skill', 'skillHit', 'skillLaunch', 'skillImpact', 'buff', 'buffOff', 'coin', 'kill', 'upgrade', 'buy', 'deny', 'ui', 'stageUp', 'chestShake', 'chestOpen', 'boss', 'equip', 'levelUp', 'summon', 'synth', 'claim', 'golemStep', 'golemCharge', 'golemSlam', 'golemLand', 'golemRoar', 'enemyStrike', 'heroHurt', 'drop', 'promoShake', 'promoUp', 'heroDown', 'bossTimeout', 'stats', 'log', 'resetStats'].forEach(function (k) { o[k] = noop; });
      o.getBgmVolume = function () { return 1; };
      o.getSfxVolume = function () { return 1; };
      return o;
    }
    const board = SFX.create({ theme: 'forest' });
    return {
      board: board,
      unlock: function () { return board.unlock(); },
      setMuted: function (m) { return board.setMuted(m); },
      setBgm: function (b) { return board.setBgm(b); },
      setBgmVolume: function (v) { return board.setBgmVolume(v); },   // 🔊 0.0~1.0 → sfx.js bgmBus GainNode
      setSfxVolume: function (v) { return board.setSfxVolume(v); },   // 🔊 0.0~1.0 → sfx.js sfxBus GainNode
      getBgmVolume: function () { return board.getBgmVolume(); },
      getSfxVolume: function () { return board.getSfxVolume(); },
      setTheme: function (k) { return board.setTheme(k); },
      swing: function (kind) { return board.swing(kind || 1); },
      hit: function (crit, nebula, kind) { return board.hit(crit, nebula, kind || 1); },
      coin: function (delay) { return board.coin(delay || 0); },
      kill: function () { return board.kill(); },
      upgrade: function () { return board.upgrade(); },
      buy: function () { return board.upgrade(); },        // 강화 성공 = upgrade (틱 상쾌한 상승음)
      deny: function () { return board.deny(); },
      ui: function () { return board.ui(); },
      stageUp: function () { return board.stageUp(); },
      chestShake: function () { return board.chestShake(); },
      chestOpen: function () { return board.chestOpen(); },
      boss: function () { return board.boss(); },
      buff: function (fam, grade) { return board.buff(fam, grade); },
      buffOff: function (fam) { return board.buffOff(fam); },
      skill: function (id) { return board.skillCast(id); },
      skillCast: function (id) { return board.skillCast(id); },
      skillLaunch: function () { return board.skillLaunch(); },
      skillHit: function (info) { return board.skillHit(info); },
      skillImpact: function () { return board.skillImpact(); },
      equip: function () { return board.equip(); },
      levelUp: function () { return board.levelUp(); },
      summon: function (tier) { return board.summon(tier); },
      synth: function () { return board.synth(); },
      claim: function () { return board.claim(); },
      golemStep: function (amp) { return board.golemStep(amp); },
      golemCharge: function () { return board.golemCharge(); },
      golemSlam: function () { return board.golemSlam(); },
      golemLand: function () { return board.golemLand(); },
      golemRoar: function () { return board.golemRoar(); },
      enemyStrike: function (theme, boss) { return board.enemyStrike(theme, boss); },
      heroHurt: function () { return board.heroHurt(); },
      // 🎰💥 2026-12-27 도파민 PREVIEW — 드랍 · 승격 · 영웅 사망 · 보스 시간 초과
      drop: function (grade) { return board.drop(grade); },
      promoShake: function (dur) { return board.promoShake(dur); },
      promoUp: function (grade) { return board.promoUp(grade); },
      heroDown: function () { return board.heroDown(); },
      bossTimeout: function () { return board.bossTimeout(); },
      stats: function () { return board.stats(); },
      log: function () { return board.log(); },
      resetStats: function () { return board.resetStats(); },
    };
  })();
  // ───────── DOM ─────────
  const canvas = document.getElementById('game');
  const elStageHud = document.getElementById('stageHud');
  const elStageNum = document.getElementById('stageNum');
  const elStageFill = document.getElementById('stageFill');
  const elStageCount = document.getElementById('stageCount');
  const elGold = document.getElementById('goldNum');
  const elGem = document.getElementById('gemNum');
  const elGemPill = document.getElementById('gemPill');
  const elGemGain = document.getElementById('gemGain');
  const elGemGainNum = document.getElementById('gemGainNum');
  const elGender = document.getElementById('genderBtn');
  // (구 상단 음소거 #soundBtn · 🎵 #bgmBtn 은 ⚙️ 설정 팝업으로 이동 — 아래 ⚙️ 설정 블록에서 제어)
  const elBanner = document.getElementById('stageBanner');
  const elGolemWarn = document.getElementById('golemWarn');
  const elGwGlyph = document.getElementById('gwGlyph');
  const elGwName = document.getElementById('gwName');
  const elThemeBanner = document.getElementById('themeBanner');
  const elBoss = document.getElementById('bossHud');
  const elBossName = document.getElementById('bossName');
  const elBossFill = document.getElementById('bossFill');
  const elBossElem = document.getElementById('bossElem');   // ☀️🌙⭐ 보스 HUD 속성 아이콘 (이름 옆 · ZIP(12) 실제 도트)
  const elBossTimer = document.getElementById('bossTimer');       // ⏱ 스테이지 보스 30.0초 제한 타이머
  const elBossTimerTxt = document.getElementById('bossTimerTxt');
  const elBossDeathHint = document.getElementById('bossDeathHint');   // 💀 v2.8: 타이머 옆 짧은 힌트 “HP 0 시 쓰러짐”
  const elBossPct = document.getElementById('bossPct');           // 🆕 v3.2.3 — 보스 HP 바 남은 % 수치
  const elBossRetry = document.getElementById('bossRetryBtn');   // ⚔ [보스 도전] — 시간 초과·사망(보스층) 뒤 재도전
  const elBossRetryStage = document.getElementById('bossRetryStage');
  const elDropToast = document.getElementById('dropToast');       // 🎰💥 필드 드랍 획득 토스트 (가벼운 톡!/핑! — 번쩍·기둥·큰 배너는 뽑기로 이동)
  const elDeathVeil = document.getElementById('deathVeil');       // 💀 영웅 사망 흑백/붉은 비네트
  const elStatSum = document.getElementById('statSum');   // 🧹 v3.5 — 강화 탭 2줄 요약 바 제거로 보통 null (아래 갱신은 if (elStatSum) 안전 가드)
  const elGoldMulHint = document.getElementById('goldMulHint');   // 강화 탭 아래 스테이지 골드 영구 배수 안내 (10층마다 +0.2×)
  const elClear = document.getElementById('stageClear');
  const elChest = document.getElementById('clearChest');
  const rows = Array.prototype.slice.call(document.querySelectorAll('.up-list .up-row'));
  const spRows = Array.prototype.slice.call(document.querySelectorAll('.sp-row'));
  const bulkBtns = Array.prototype.slice.call(document.querySelectorAll('#upBulkMenu .bulk-btn'));
  // 🆕 v3.7 — 접이식 강화 배수 (MAX 삭제): 저장값 v2.enhanceMul ('100'|'10'|'1') → 재접속해도 선택값 고정
  let upBulk = (function () { try { const v = parseInt(localStorage.getItem('v2.enhanceMul'), 10); return v === 100 ? 100 : (v === 10 ? 10 : 1); } catch (e) { return 1; } })();
  // 레벨/EXP 스트립 · 성장(SP) 탭 DOM
  const elLvStrip = document.getElementById('lvStrip');
  const elLvPortrait = document.getElementById('lvPortrait');
  const elLvNum = document.getElementById('lvNum');
  const elLvPct = document.getElementById('lvPct');
  const elLvFill = document.getElementById('lvFill');
  const elLvUp = document.getElementById('lvUpBtn');
  const elLvMaxBtn = document.getElementById('lvMaxBtn');   // 🛠️ v3.2 — 일괄 레벨업
  // 🛠️ v3.2.7 (#7) — 일괄 레벨업 확인 모달 (Lv 변화 · EXP 소모/잔여 · 획득 SP → [취소] / [레벨업!])
  const elLvConfirm = document.getElementById('lvMaxConfirm');
  const elLvcfSub = document.getElementById('lvmSub');
  const elLvcfLv = document.getElementById('lvmLv');
  const elLvcfExp = document.getElementById('lvmExp');
  const elLvcfLeft = document.getElementById('lvmLeft');
  const elLvcfSp = document.getElementById('lvmSp');
  const elLvcfCancel = document.getElementById('lvmCancel');
  const elLvcfOk = document.getElementById('lvmOk');
  const lvCfSt = { open: false, opened: 0, cancelled: 0, confirmed: 0, lastPreview: null, lastResult: null };
  const elLvExpNum = document.getElementById('lvExpNum');   // 🛠️ v3.2 — 현재/필요 EXP 수치
  const elLvBar = elLvExpNum ? elLvExpNum.parentElement : null;   // 🆕 v3.2.3 — 레벨업 가능 상태(.ready) 에서 바를 살짝 키워 라벨 가독성 확보
  // 🆕 v3.2.3 — '자동' 레벨업 버튼 제거: 자동 레벨업 루프·저장 키(v2.autoLv)는 항상 꺼진 상태로 고정 (읽지도 쓰지도 않는다)
  const elSpBadge = document.getElementById('spBadge');   // 🛠️ v3.1 — SP 보유 가이드 배지
  const elTabStat = document.getElementById('tabStat');
  const elSpDot = document.getElementById('spDot');
  const elEqDot = document.getElementById('eqDot');   // 🆕 v2.5 — 장비 탭 합성 가능 점 (스킬 탭 점과 대칭)
  const elSpBody = document.getElementById('spBody');
  const elSpNum = document.getElementById('spNum');
  const elSpReset = document.getElementById('spReset');
  // 장비(무기 6등급) 드로어 DOM
  const elUpBody = document.getElementById('upBody');
  const elEqBody = document.getElementById('eqBody');
  const elTabUp = document.getElementById('tabUp');
  const elTabEq = document.getElementById('tabEq');
  const elEqGrid = document.getElementById('eqGrid');
  const elEqReveal = document.getElementById('eqReveal');
  const elEqAuto = document.getElementById('eqAuto');
  const elEqSubWeapon = document.getElementById('eqSubWeapon');
  const elEqSumStrip = document.getElementById('eqSumStrip');
  const elEqSubArmor = document.getElementById('eqSubArmor');
  const elEqSubRing = document.getElementById('eqSubRing');
  const elEqSumAtk = document.getElementById('eqSumAtk');
  const elEqSumHp = document.getElementById('eqSumHp');
  const elEqSumAmp = document.getElementById('eqSumAmp');
  const elEqSumDustVal = document.getElementById('eqSumDustVal');   // ✨ 별빛 가루 보유량 (장비 탭 상단 컴팩트 칩)
  const elEqSumDust = document.getElementById('eqSumDust');
  const elEqdDustBar = document.getElementById('eqdDustBar');
  const elEqdDustHave = document.getElementById('eqdDustHave');
  const elEqdDustCost = document.getElementById('eqdDustCost');
  const elDghSub = document.getElementById('dghSub');   // ✨ 별빛 가루 성소 HUD 둘째 줄 (누적 딜 · ✨ +가루)
  // 🆕 2026-12-25 소환 분리: 장비 탭 라이브 스탯 줄(공격력·최대 HP)은 성장 탭 · 장비 상세 팝업에 그대로 있고(최대 HP #hpNum),
  //   장비 탭은 2줄 컴팩트 헤더만 남긴다 (소환 Lv.·1/10/30연차 두 줄 → 상점 → ✨ 소환 서브탭)
  const elEqStatAtk = null, elEqStatHp = null, elEqCatCap = null;
  const elEqOdds = null;   // 확률표 문구 → ✨ 소환 서브탭 [확률표] 팝업으로 일원화
  const elEqBulkSynth = document.getElementById('eqBulkSynth');
  // ───────── ⚔️🛡️💍 장비 상세 팝업 DOM (강화 | 합성 · 장착/보유 효과 · ◀ ▶ · 강화/합성/장착) ─────────
  const elEqd = document.getElementById('eqDetailModal');
  const elEqdCard = document.getElementById('eqdCard');
  const elEqdBody = document.getElementById('eqdBody');
  const elEqTabUp = document.getElementById('eqdTabUp');
  const elEqTabSynth = document.getElementById('eqdTabSynth');
  const elEqdClose = document.getElementById('eqdClose');
  const elEqdPrev = document.getElementById('eqdPrev');
  const elEqdNext = document.getElementById('eqdNext');
  const elEqdGrade = document.getElementById('eqdGrade');
  const elEqdName = document.getElementById('eqdName');
  const elEqdIcoBox = document.getElementById('eqdIcoBox');
  const elEqdIcon = document.getElementById('eqdIcon');
  const elEqdEnh = document.getElementById('eqdEnh');
  const elEqdTnum = document.getElementById('eqdTnum');
  const elEqdSynBar = document.getElementById('eqdSynBar');
  const elEqdSynFill = document.getElementById('eqdSynFill');
  const elEqdSynTxt = document.getElementById('eqdSynTxt');
  const elEqdEqLb = document.getElementById('eqdEqLb');
  const elEqdEqCur = document.getElementById('eqdEqCur');
  const elEqdEqNext = document.getElementById('eqdEqNext');
  const elEqdOwLb = document.getElementById('eqdOwLb');
  const elEqdOwRate = document.getElementById('eqdOwRate');   // '보유 효과 15% 누적' — E3.OWNED_RATE 상수에서 자동 (하드코딩 0)
  const elEqdOwCur = document.getElementById('eqdOwCur');
  const elEqdOwNext = document.getElementById('eqdOwNext');
  const elEqdSynthBox = document.getElementById('eqdSynthBox');
  const elEqdSynthCap = document.getElementById('eqdSynthCap');
  const elEqdSynthName = document.getElementById('eqdSynthName');
  const elEqdSynthFx = document.getElementById('eqdSynthFx');
  const elEqdSynthSub = document.getElementById('eqdSynthSub');
  const elEqdNote = document.getElementById('eqdNote');
  const elEqdBulk = document.getElementById('eqdBulk');
  const elEqdBulkTag = document.getElementById('eqdBulkTag');
  const elEqdMain = document.getElementById('eqdMain');
  const elEqdMainLb = document.getElementById('eqdMainLb');
  const elEqdMainSub = document.getElementById('eqdMainSub');
  const elEqdMainCost = document.getElementById('eqdMainCost');
  const elEqdEquip = document.getElementById('eqdEquip');
  const elHpNum = document.getElementById('hpNum');
  // 상점(Shop) 탭 DOM — 무료 보급 · 광고 보상 · 다이아 패키지 4종(V2IAP) · 안내 모달/토스트
  const elTabShop = document.getElementById('tabShop');
  // 🏰✨ v3.6 — 던전 DOM: 우측 [던전] 버튼(#dgnBtn) → 풀스크린 허브(#dgnModal > #dgHub) · 테마 입장 화면(#dgEntry) · 스토리 팝업(#dgStory)
  const elDgnModal = document.getElementById('dgnModal');
  const elDgnmClose = document.getElementById('dgnmClose');
  const elDgnTitle = document.getElementById('dgnTitle');
  const elDgnBtn = document.getElementById('dgnBtn');
  const elDgnBtnBadge = document.getElementById('dgnBtnBadge');
  const elDgHub = document.getElementById('dgHub');
  const elDgHubStage = document.getElementById('dgHubStage');
  const elDgEntry = document.getElementById('dgEntry');
  const elDgEntryBg = document.getElementById('dgEntryBg');
  const elDgEntryTitle = document.getElementById('dgEntryTitle');
  const elDgRaidBadge = document.getElementById('dgRaidBadge');
  const elDgEntryKeys = document.getElementById('dgEntryKeys');
  const elDgBack = document.getElementById('dgBack');
  const elDgFloorBox = document.getElementById('dgFloorBox');
  const elDgRaidBox = document.getElementById('dgRaidBox');
  const elDgReward = document.getElementById('dgReward');
  const elDgFloorPrev = document.getElementById('dgFloorPrev');
  const elDgFloorNum = document.getElementById('dgFloorNum');
  const elDgFloorNext = document.getElementById('dgFloorNext');
  const elDgSweep = document.getElementById('dgSweep');
  const elDgGo = document.getElementById('dgGo');
  const elDgRaidBest = document.getElementById('dgRaidBest');
  const elDgStory = document.getElementById('dgStory');
  const elDgStoryBtn = document.getElementById('dgStoryBtn');
  const elDgStoryClose = document.getElementById('dgStoryClose');
  const dgHubQs = Array.prototype.slice.call(document.querySelectorAll('#dgHub .hub-q'));
  const elDgh = document.getElementById('dungeonHud');
  const elDghIco = document.getElementById('dghIco');
  const elDghTitle = document.getElementById('dghTitle');
  const elDghStage = document.getElementById('dghStage');
  const elDghTime = document.getElementById('dghTime');
  const elDghFill = document.getElementById('dghFill');
  const elDghHp = document.getElementById('dghHp');           // ✨ 2026-12-29 성소 통합 슬림 HUD — 골렘 HP 바 (성소 전투 중에만)
  const elDghHpFill = document.getElementById('dghHpFill');
  const elDghElem = document.getElementById('dghElem');   // ☀️🌙⭐ 던전 HUD 속성 아이콘 (성소 골렘 15초 변신 때 즉시 교체)
  const elDghQuit = document.getElementById('dghQuit');
  const elDgRes = document.getElementById('dungeonResult');
  const elDgResCard = document.getElementById('dgResCard');
  const elDgResBadge = document.getElementById('dgResBadge');
  const elDgResIco = document.getElementById('dgResIco');
  const elDgResTitle = document.getElementById('dgResTitle');
  const elDgResSub = document.getElementById('dgResSub');
  const elDgResRecord = document.getElementById('dgResRecord');
  const elDgResRewards = document.getElementById('dgResRewards');
  const elDgResOk = document.getElementById('dgResOk');
  // 👑✨ 승급(전직) DOM — 성장 탭 맨 위 카드 · 진행 중 패널 · 결과 팝업
  const elPromoCard = document.getElementById('promoCard');
  const elPromoBadge = document.getElementById('promoBadge');
  const elPromoTierName = document.getElementById('promoTierName');
  const elPromoTierMul = document.getElementById('promoTierMul');
  const elPromoCur = document.getElementById('promoCur');
  const elPromoNext = document.getElementById('promoNext');
  const elPromoReward = document.getElementById('promoReward');
  const elPromoGo = document.getElementById('promoGo');
  const elPromoFight = document.getElementById('promoFight');
  const elPromoFTitle = document.getElementById('promoFTitle');
  const elPromoFSub = document.getElementById('promoFSub');
  const elPromoFMul = document.getElementById('promoFMul');
  // 🆕 PREVIEW 2026-12-26 — 성장 서브탭 [스탯 | 전직] · 전직 10티어 목록 (슬레이어 키우기식)
  const elSpSubtabs = document.getElementById('spSubtabs');
  const elSpSubStat = document.getElementById('spSubStat');
  const elSpSubPromo = document.getElementById('spSubPromo');
  const elSpStatPane = document.getElementById('spStatPane');
  const elSpPromoPane = document.getElementById('spPromoPane');
  const elPromoTierList = document.getElementById('promoTierList');
  const elPromoRes = document.getElementById('promoResult');
  const elPromoResCard = document.getElementById('prResCard');
  const elPromoResBadge = document.getElementById('prResBadge');
  const elPromoResIco = document.getElementById('prResIco');
  const elPromoResFrom = document.getElementById('prResFrom');
  const elPromoResArrow = document.getElementById('prResArrow');
  const elPromoResTo = document.getElementById('prResTo');
  const elPromoResMul = document.getElementById('prResMul');
  const elPromoResSub = document.getElementById('prResSub');
  const elPromoResGain = document.getElementById('prResGain');
  const elPromoResNote = document.getElementById('prResNote');
  const elPromoResAgain = document.getElementById('prResAgain');
  const elPromoResOk = document.getElementById('prResOk');
  const elShopDot = document.getElementById('shopDot');
  const elSubDotSummon = document.getElementById('subDotSummon');   // 🆕 v2.5 — 상점 서브탭 ✨ 소환 점 (무료 소환 5회 남음)
  const elSubDotStore = document.getElementById('subDotStore');     // 🆕 v2.5 — 상점 서브탭 💎 상점 점 (무료 보급 50💎 남음)
  const elShopBody = document.getElementById('shopBody');
  const elShopDaily = document.getElementById('shopDaily');
  const elShopDailyCta = document.getElementById('shopDailyCta');
  const elShopDailySub = document.getElementById('shopDailySub');
  const elShopAd = document.getElementById('shopAd');
  const elShopPacks = document.getElementById('shopPacks');
  const elShopToast = document.getElementById('shopToast');
  const elIapModal = document.getElementById('iapModal');
  const elIapProdName = document.getElementById('iapProdName');
  const elIapProdPrice = document.getElementById('iapProdPrice');
  const elIapOk = document.getElementById('iapOk');
  // 스테이지 클리어 상자 연출 DOM
  const elClearBand = elClear ? elClear.querySelector('.clear-band') : null;
  const elClearText = elClear ? elClear.querySelector('.clear-text') : null;
  const elClearBadges = document.getElementById('clearBadges');
  const elCwGold = document.getElementById('cwGold');
  const elCwGoldNum = document.getElementById('cwGoldNum');
  const elCwGoldMul = document.getElementById('cwGoldMul');   // 스테이지 클리어 골드 배지 안 ×N (스테이지 골드 영구 배수)
  const elCwExp = document.getElementById('cwExp');
  const elCwExpNum = document.getElementById('cwExpNum');
  const elCwGem = document.getElementById('cwGem');
  const elCwGemNum = document.getElementById('cwGemNum');
  const elClearSkipHint = document.getElementById('clearSkipHint');
  const elClearSkip = document.getElementById('clearSkip');
  const elClearTotal = document.getElementById('clearTotal');   // 🆕 v3.2.3 — 클리어 배너 '총 획득' 제목 라벨
  const elClearNote = document.getElementById('clearNote');     // 🆕 v3.2.3 — 보스 처치 이동 안내 / 반복 클리어 안내 (배너 안 작은 글씨)

  // ───────── 통합 스킬 10종 · 6슬롯 도크 · 프리셋 1|2|3 · 스킬 탭 DOM ─────────
  const elSkillBar = document.getElementById('skillBar');
  const elAuto = document.getElementById('autoBtn');
  const elSpeedBtn = document.getElementById('speedBtn');     // ⚡ v3.7.2 — 2× 버튼 삭제(항상 null) · 검증 훅 호환용 참조만 유지
  const elSpeedTxt = document.getElementById('speedTxt');
  const elShop = document.getElementById('shop');
  const elSkillSlots = document.getElementById('skillSlots');
  const elSkBody = document.getElementById('skBody');
  const elTabSkill = document.getElementById('tabSkill');
  const elSkillDot = document.getElementById('skillDot');
  const elS10Grid = document.getElementById('s10Grid');
  const elS10Load = document.getElementById('s10Load');
  const elS10LoadNum = document.getElementById('s10LoadNum');
  // 🔄 교체 선택 모드 안내 바 (6슬롯 가득 참 → [장착하기] → 팝업 닫힘 → 6슬롯 스트립 바로 아래 표시)
  // 🆕 상점 탭 서브탭 [✨ 소환 | 💎 상점] · 소환 4카드 · 장비/스킬 탭의 ✨ 소환 → 바로가기
  const elSumShortcut = document.getElementById('sumShortcut');
  const elShopSubs = [document.getElementById('shopSubSummon'), document.getElementById('shopSubStore')];
  const elSummonPane = document.getElementById('summonPane');
  const elStorePane = document.getElementById('storePane');
  const elSumCards = document.getElementById('sumCards');
  // 🛒 v3.7.1 — 공용 소환 레벨 바(#smSlvNum·#smSlvFill·#smSlvCnt·#smOddsBtn)는 카드별 3행 구조로 바뀌며 삭제 (남긴 이름은 호환용 null)
  const elSmSlvNum = null, elSmSlvFill = null, elSmSlvCnt = null;
  const elSmOddsBtn = null;
  const elSwapBar = document.getElementById('swapBar');
  const elSwapCancel = document.getElementById('swapCancel');
  const elSkPresets = document.getElementById('skPresets');
  const elSkPre = [document.getElementById('skPre0'), document.getElementById('skPre1'), document.getElementById('skPre2')];
  const elSkOdds = null;
  const elSkAuto = document.getElementById('skAuto');
  const elSkReveal = document.getElementById('skReveal');
  const elBuffChips = document.getElementById('buffChips');
  const elChipBatk = document.getElementById('buffChipBatk');
  const elChipBatkTxt = document.getElementById('buffChipBatkTxt');
  const elChipBatkSec = document.getElementById('buffChipBatkSec');
  const elChipBatkFill = document.getElementById('buffChipBatkFill');
  const elChipBspd = document.getElementById('buffChipBspd');
  const elChipBspdTxt = document.getElementById('buffChipBspdTxt');
  const elChipBspdSec = document.getElementById('buffChipBspdSec');
  const elChipBspdFill = document.getElementById('buffChipBspdFill');
  const elChipShield = document.getElementById('buffChipShield');
  const elChipShieldTxt = document.getElementById('buffChipShieldTxt');
  const elChipShieldSec = document.getElementById('buffChipShieldSec');
  const elChipShieldFill = document.getElementById('buffChipShieldFill');
  // ───────── 📖✨ 스킬 상세 팝업 DOM (스킬 카드·장착 슬롯 탭 → 설명 · 데미지 % · 다음 레벨 · 장착/해제 · 합성) ─────────
  const elSkd = document.getElementById('skillDetailModal');
  const elSkdCard = document.getElementById('skdCard');
  const elSkdIcon = document.getElementById('skdIcon');
  const elSkdName = document.getElementById('skdName');
  const elSkdLv = document.getElementById('skdLv');
  const elSkdRole = document.getElementById('skdRole');
  const elSkdGrade = document.getElementById('skdGrade');
  const elSkdOwn = document.getElementById('skdOwn');
  const elSkdSub = document.getElementById('skdSub');
  const elSkdElem = document.getElementById('skdElem');
  const elSkdElemIco = document.getElementById('skdElemIco');
  const elSkdElemName = document.getElementById('skdElemName');
  const elSkdElemAdv = document.getElementById('skdElemAdv');
  const elSkdStats = document.getElementById('skdStats');
  const elSkdFormula = document.getElementById('skdFormula');
  const elSkdDesc = document.getElementById('skdDesc');
  const elSkdNext = document.getElementById('skdNext');
  const elSkdNextCap = document.getElementById('skdNextCap');
  const elSkdNextVal = document.getElementById('skdNextVal');
  const elSkdFoot = document.getElementById('skdFoot');
  const elSkdEquip = document.getElementById('skdEquip');
  const elSkdMerge = document.getElementById('skdMerge');
  const elSkdMergeTag = document.getElementById('skdMergeTag');
  const elSkdEnhance = document.getElementById('skdEnhance');
  const elSkdEnhTag = document.getElementById('skdEnhTag');
  const elSkAwakeBtn = document.getElementById('skAwakeBtn');
  const elSkdClose = document.getElementById('skdClose');
  const S10 = window.V2Skills10;
  // 🆕 v3.8 — 신규 27종(HIT/CD/MYTHIC_CD/BUFF_CD/PASSIVE · 화염/서리/번개/별빛)
  const S27 = window.V2Skills27 || null;
  function s27KindText(tr) { return tr === 'HIT' ? 'HIT' : (tr === 'CD' || tr === 'MYTHIC_CD') ? 'CD' : tr === 'BUFF_CD' ? '버프' : tr === 'PASSIVE' ? '패시브' : ''; }
  function s27KindLong(tr) { return tr === 'HIT' ? '평타 누적 발동' : tr === 'MYTHIC_CD' ? '신화 등급 쿨타임' : tr === 'CD' ? '쿨타임 발동' : tr === 'BUFF_CD' ? '주기 자동 버프' : tr === 'PASSIVE' ? '상시 패시브' : ''; }
  // 🆕 v3.8 — 신규 27종 한 줄 효과 요약(카드 aria·title 용)
  function s27EffText(it, id, lv) {
    const D = S10;
    const v2 = it.v2 != null ? +(it.v2 * D.pctMul(lv)).toFixed(1) : 0;
    if (it.role === 'active') {
      const base = '×' + D.totalMult(id, lv).toFixed(2);
      if (it.trigger === 'HIT') return '평타 ' + it.hitNeed + '회마다 ' + base;
      if (it.trigger === 'MYTHIC_CD') return '신화 · CD ' + it.cd.toFixed(0) + 's ' + base;
      return 'CD ' + it.cd.toFixed(0) + 's ' + base;
    }
    if (it.stat === 'ATK') return 'ATK +' + D.pctText(D.pct(id, lv)) + '%';
    if (it.stat === 'DR') return '받는 피해 −' + D.pctText(D.pct(id, lv)) + '%';
    if (it.stat === 'SPD') return 'SPD +' + D.pctText(D.pct(id, lv)) + '%';
    if (it.stat === 'ATKCRIT') return 'ATK +' + D.pctText(D.pct(id, lv)) + '% · 치피 +' + D.pctText(v2) + '%';
    if (it.stat === 'PHOENIX') return 'HP 재생 ' + D.pctText(D.pct(id, lv)) + '%/s · 부활 ' + D.pctText(v2) + '%';
    if (it.stat === 'CRITDR') return '치확 +' + D.pctText(D.pct(id, lv)) + '% · 받피해 −' + D.pctText(v2) + '%';
    if (it.stat === 'SKILLDMG') return '스킬 피해 +' + D.pctText(D.pct(id, lv)) + '%';
    return '';
  }
  // ══════════════ ☀️🌙⭐ 3원소 상성 (PREVIEW 2026-12-25 · ZIP(12) 실제 도트) ══════════════
  //  · 태양 → 달 → 별 → 태양 · 유리 ×1.30 (+30%) · 동일/무속성 ×1.00 · 불리 ×0.85 (−15%) — 규칙은 engine/combat.js ELEM
  //  · 아이콘 3종(64×64)은 data/pack_equip.js 의 ELEM (data URL · 새 파일 0)
  const ELEM = (window.V2Combat && window.V2Combat.ELEM) || { ORDER: ['sun', 'moon', 'star'], NAME: { sun: '태양', moon: '달', star: '별' }, GLYPH: { sun: '☀️', moon: '🌙', star: '⭐' },
    ADV: { sun: 'moon', moon: 'star', star: 'sun' }, DIS: { sun: 'star', moon: 'sun', star: 'moon' }, MUL_ADV: 1.30, MUL_SAME: 1.00, MUL_DIS: 0.85,
    mult: function () { return 1; } };
  const ELEM_ICONS = (window.V2PackEquip && window.V2PackEquip.ELEM) || {};
  function elemLabel(el) { return el && ELEM.NAME[el] ? (ELEM.GLYPH[el] + ' ' + ELEM.NAME[el]) : ''; }
  function elemMatchLine(el) {
    if (!el || !ELEM.ADV[el]) return '';
    return '유리: ' + elemLabel(ELEM.ADV[el]) + ' +' + Math.round((ELEM.MUL_ADV - 1) * 100) + '% · 불리: ' + elemLabel(ELEM.DIS[el]) + ' −' + Math.round((1 - ELEM.MUL_DIS) * 100) + '%';
  }
  const s10IconImgs = {};   // ZIP(6) 10종 64×64 아이콘 캐시 (data/skill10/)
  const SLOT_MAX = (window.V2Skills10 && window.V2Skills10.SLOT_MAX) || 8;   // 🆕 v3.7.2 — 장착 퀵슬롯 8칸 (6 → 8)
  const s10Slots = [];      // 8슬롯 도크 { btn, cv, sec, rank, pass, id, sig }
  const s10Cards = [];      // 10종 카드 { cell, fam, img, name, role, cnt, lvb, merge, eqb, mergeId }
  const s10LoadCells = [];  // 스킬 탭 장착 6슬롯 스트립 { btn, img, rk }
  const chipCache = { batk: 'off', bspd: 'off', shield: 'off' };

  function loadSkillIcons() {
    if (!S10) return Promise.resolve();
    const seen = {};
    // 계열 대표 아이콘 + 등급별 아이콘 전부 (은하 쇄도는 1 일반 7타 → 6 성좌 20타 6장이 등급마다 다르다)
    const list = S10.FAMILIES.map(function (f) { return f.icon; }).concat(S10.LIST.map(function (it) { return it.icon; }));
    return Promise.all(list.map(function (src) {
      if (!src || seen[src]) return Promise.resolve();
      seen[src] = true;
      return new Promise(function (res) {
        const im = new Image();
        im.onload = function () { s10IconImgs[src] = im; res(); };
        im.onerror = function () { res(); };
        im.src = src;
      });
    }));
  }
  function paintSlotIcon(slot, id) {
    if (!slot.cv) return;
    const it = id && S10 ? S10.byId(id) : null;
    const c = slot.cv.getContext('2d');
    c.clearRect(0, 0, slot.cv.width, slot.cv.height);
    c.imageSmoothingEnabled = false;
    if (it && s10IconImgs[it.icon]) c.drawImage(s10IconImgs[it.icon], 0, 0, slot.cv.width, slot.cv.height);   // v3.7.2 — 캔버스 내부 128×128 (확대 시에도 선명)
    fitSkillIcon(slot.cv, it ? it.icon : null);   // v3.7.2 — 도크 슬롯 아이콘도 투명 여백 보정으로 프레임 안에 꽉 차게
  }
  const dockHold = { slot: -1, timer: 0, x: 0, y: 0, suppress: -1 };
  function dockHoldCancel() { clearTimeout(dockHold.timer); dockHold.timer = 0; dockHold.slot = -1; }
  function buildSkillSlots() {
    if (!elSkillSlots) return;
    elSkillSlots.innerHTML = '';
    s10Slots.length = 0;
    for (let i = 0; i < SLOT_MAX; i++) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'skill'; btn.dataset.slot = String(i);
      btn.innerHTML = '<canvas class="sk-ico" width="128" height="128" aria-hidden="true"></canvas><i class="sk-sweep" aria-hidden="true"></i><b class="sk-sec" aria-hidden="true"></b><i class="sk-rank" aria-hidden="true"></i><i class="sk-pass" aria-hidden="true"></i><img class="sk-elem" alt="" aria-hidden="true" hidden><i class="sk-kind" aria-hidden="true" hidden></i>';   // v3.7.2 — 스킬 이름 줄(.sk-name) 삭제 · 이름은 aria-label/title 에 유지 · v3.8 — HIT/CD/버프/패시브 배지(.sk-kind)
      // 탭 = 스킬 발동(그대로) · 꾹 누르기(460ms) = 스킬 상세 팝업
      btn.addEventListener('pointerdown', function (ev) {
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        dockHold.suppress = -1;
        const id = S.skills.slots[i]; const it = (id && S10) ? S10.byId(id) : null;
        if (!it) return;
        clearTimeout(dockHold.timer);
        dockHold.slot = i; dockHold.x = ev.clientX; dockHold.y = ev.clientY;
        dockHold.timer = setTimeout(function () {
          dockHold.timer = 0; dockHold.slot = -1; dockHold.suppress = i;
          const cur = S.skills.slots[i]; const cit = (cur && S10) ? S10.byId(cur) : null;
          if (cit) { Sound.ui(); openSkillDetail(cit.family); }
        }, 460);
      });
      btn.addEventListener('pointermove', function (ev) {
        if (dockHold.slot !== i || !dockHold.timer) return;
        if (Math.abs(ev.clientX - dockHold.x) > 10 || Math.abs(ev.clientY - dockHold.y) > 10) dockHoldCancel();
      });
      btn.addEventListener('pointerup', function () { if (dockHold.slot === i) dockHoldCancel(); });
      btn.addEventListener('pointercancel', function () { if (dockHold.slot === i) dockHoldCancel(); });
      btn.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
      btn.addEventListener('click', function () {
        if (dockHold.suppress === i) { dockHold.suppress = -1; return; }   // 꾹 누르기 뒤 클릭 = 발동하지 않음
        onSkillSlotClick(i);
      });
      elSkillSlots.appendChild(btn);
      s10Slots.push({ btn: btn, cv: btn.querySelector('.sk-ico'), sec: btn.querySelector('.sk-sec'), rank: btn.querySelector('.sk-rank'), name: null, pass: btn.querySelector('.sk-pass'), elemImg: btn.querySelector('.sk-elem'), kind: btn.querySelector('.sk-kind'), id: undefined, sig: '' });
    }
  }
  function onSkillSlotClick(i) {
    const r = combat.castSlot(i);
    const btn = s10Slots[i] && s10Slots[i].btn;
    if (r.ok) { if (btn) { btn.classList.remove('cast'); void btn.offsetWidth; btn.classList.add('cast'); } }
    else { Sound.deny(); if (btn) { btn.classList.remove('deny'); void btn.offsetWidth; btn.classList.add('deny'); } }
    refreshHud();
    return r;
  }

  // 하단 패널([강화|성장|장비]) 윗변을 영웅 발밑(groundY) + 잔디 한 줄(18px)에 고정한다.
  //  패널은 top/bottom 모두 0으로 고정 높이를 갖고, 내용은 각 탭의 flex 스크롤 영역에서 스크롤된다.
  const PANEL_GRASS_GAP = 18;
  function placeShop() {
    if (!elShop) return;
    const L = renderer.layout();
    let top = Math.round((L && L.groundY ? L.groundY : Math.round(window.innerHeight * 0.622) - 46) + PANEL_GRASS_GAP);
    // 🎯 스킬 도크 플로팅 (PREVIEW 2026-12-26) — 도크는 하단 패널 바로 위에 떠 있고, 패널은 그 높이만큼 아래에서 시작한다.
    //   스택 최상단(top)은 BEFORE 패널 윗변(= groundY + 잔디 18px) 그대로 → 전장 가시 영역·발밑은 1px도 줄지 않는다.
    //   스킬 탭에서는 도크가 숨겨져(display:none) 높이 0. 바 높이는 CSS(54/50/56px)가 정하고 여기서는 실측만 한다.
  //  · 🖼️ v3.7.2 — AUTO 버튼(#autoBtn)은 도크 밖 전투 화면 좌섹 · 도크 바로 위 6px 에 뜨다 (placeShop 이 top 실측)
    const barOn = !!(elSkillBar && getComputedStyle(elSkillBar).display !== 'none');
    const barH = barOn ? elSkillBar.offsetHeight : 0;
    // 🏰 v3.5 — 던전 목록은 전용 모달(#dgnModal)로 분리 · 하단 패널 높이 보정 없음 (data-tab 에 dungeon 없음)
    // 스킬 탭 17종(4열 × 4줄 + 1) — 카드 전체가 한 화면에 들어오도록 패널을 올린다 (화면 위 30% 는 전장으로 남김)
    if (document.body.dataset.tab === 'skill') {
      const needS = skPanelNeedHeight();
      if (needS > 0) {
        // 🛠️ v3.1 — 스킬 탭이 패널을 위로 끌어올려 영웅·몬스터를 덮던 문제: 패널 윗변을 전장 바닥선(기본 top = groundY+18) 아래로만 둔다
        const floorSkill = Math.round((L && L.groundY ? L.groundY : Math.round(window.innerHeight * 0.622) - 46) + PANEL_GRASS_GAP);
        top = Math.min(top, Math.max(Math.round(window.innerHeight - needS), floorSkill));
      }
    }
    const gfEl = document.getElementById('gainFeed');   // 📜 v3.7.2 — 미니 획득 로그는 도크 바로 위 오른쪽에 쌓인다
    if (gfEl) gfEl.style.bottom = Math.max(120, window.innerHeight - top + 8) + 'px';
    if (barOn) {
      elSkillBar.style.top = top + 'px';
      if (elAuto) elAuto.style.top = Math.max(72, top - 6 - 26) + 'px';   // 🤖 v3.7.2 — 26px 높이 · 도크 상단에서 6px 위
      top += barH;
    }   // 바 = [최상단, 최상단+barH] · 패널 top = 최상단+barH (바 아랫변에 딱 붙음)
    elShop.style.top = top + 'px';
    if (typeof placeSkillDetail === 'function') placeSkillDetail();
    if (typeof placeEquipDetail === 'function') placeEquipDetail();
    if (typeof placeMissions === 'function') placeMissions();
  }
  // 스킬 탭 17종 그리드(4열 × 5줄)가 스크롤 없이 다 들어가려면 패널이 얼마나 높아야 하는가
  function skPanelNeedHeight() {
    if (!elShop || !elSkBody || elSkBody.hidden) return 0;
    const cs = getComputedStyle(elShop);
    const padT = parseFloat(cs.paddingTop) || 0, padB = parseFloat(cs.paddingBottom) || 0;
    const head = elShop.querySelector('.shop-head');
    const hh = head ? head.getBoundingClientRect().height : 0;
    const hOf = function (el) { return el ? el.getBoundingClientRect().height : 0; };
    const c0 = (s10Cards[0] && s10Cards[0].cell) ? s10Cards[0].cell.getBoundingClientRect().height : 60;
    const rows = Math.max(1, Math.ceil(s10Cards.length / 4));
    const gridGap = parseFloat(getComputedStyle(elS10Grid).rowGap) || 4;
    const gridNeed = rows * c0 + (rows - 1) * gridGap + 6;
    const bodyGap = parseFloat(getComputedStyle(elSkBody).rowGap) || 3;
    return Math.ceil(padT + padB + hh + hOf(elSkPresets) + hOf(elS10Load) + gridNeed + bodyGap * 2 + 4);
  }
  // 던전 목록 높이(dgnListNeedHeight)는 v3.5 전용 모달 분리로 제거 — 모달 카드가 자체 스크롤로 맞춘다

  // ───────── '스테이지 클리어' 보상 상자 — 3박자 오픈 연출 ─────────
  //  ① 0.00~0.35s 닫힌 상자 흔들림 → ② 팡! 열린 상자 + 금빛·청록 빛살/섬광/별가루(confetti)
  //  → ③ 0.50s~ 보상 배지(+🪙·+EXP·+💎) 팝 & 둥실 → CLEAR_T(1.8s) 뒤 자동 진행 / 탭하면 즉시 건너뛰기.
  //  전부 JS(renderClear)가 S.clearT 로 그린다 — 실시간 rAF 와 고정 dt(__V2.step/run) 캡처가 동일하게 보인다.
  const CHEST_ART = [
    '..........................',
    '....KKKKKKKKKKKKKKKKKK....',
    '...GGGggGGGGGGGGGGggGGG...',
    '..KggggggggggggggggggggK..',
    '..KWHHggWHHWWHHWWWggWWWK..',
    '..KbbbGGbbbbbbbbbbGGbbDK..',
    '..KBBBGGBBBBBBBBBBGGBBDK..',
    '..KDBBGGBBBBBBBBBBGGBBBD..',
    '..KKKKKKKKKKKKKKKKKKKKKK..',
    '..GbbbgobbbbbbbbbbgobbbG..',
    '..GDBBGoDDBBDDDDBBGoDDBG..',
    '..GDBBGoDDKKKKKKBBGoDDBG..',
    '..GDBBGoDDKggggKBBGoDDBG..',
    '..GDBBGoDDKLkkLKBBGoDDBG..',
    '..GDBBGoDDKLkkLKBBGoDDBG..',
    '..GDBBGoDDKLkkLKBBGoDDBG..',
    '..GDBBGoDDKLLLLKBBGoDDBG..',
    '..GDBBGoDDKKKKKKBBGoDDBG..',
    '..GDDDGoDDDDDDDDDDGoDDDG..',
    '..oDDDGoDDDDDDDDDDGoDDDo..',
    '..KKKKKKKKKKKKKKKKKKKKKK..',
  ];
  // 열린 상자 — 같은 26×21 픽셀 그리드·같은 팔레트. 뚜껑이 위로 젖혀지고 안쪽에 별빛(금빛+청록 보석)이 차오른다.
  const CHEST_OPEN_ART = [
    '..........................',
    '....KKKKKKKKKKKKKKKKKK....',
    '...KggGGGGGGGGGGGGGGggK...',
    '..KgGGKKKKKKKKKKKKKKGGgK..',
    '..KgGKyYYCCYYYYCCYYyKGgK..',
    '..KgGKyYYYYYCCYYYYYyKGgK..',
    '..KgGKyCCYYYYYYYYCCyKGgK..',
    '..KgGKyYYYYYcYYYYYYyKGgK..',
    '..KKKKKKKKKKKKKKKKKKKKKK..',
    '..KYYYCCYYYYYYYYYYCCYYYK..',
    '..GbbbgobbbbbbbbbbgobbbG..',
    '..GDBBGoDDBBDDDDBBGoDDBG..',
    '..GDBBGoDDKKKKKKBBGoDDBG..',
    '..GDBBGoDDKggggKBBGoDDBG..',
    '..GDBBGoDDKLkkLKBBGoDDBG..',
    '..GDBBGoDDKLkkLKBBGoDDBG..',
    '..GDBBGoDDKLkkLKBBGoDDBG..',
    '..GDBBGoDDKLLLLKBBGoDDBG..',
    '..GDBBGoDDKKKKKKBBGoDDBG..',
    '..GDDDGoDDDDDDDDDDGoDDDG..',
    '..oDDDGoDDDDDDDDDDGoDDDo..',
    '..KKKKKKKKKKKKKKKKKKKKKK..',
  ];
  const CHEST_COL = {
    K: '#2a1408', D: '#7a4517', B: '#99581e', b: '#b46c28', W: '#cc8234', H: '#e8a654',
    G: '#f2b93b', g: '#ffe58a', o: '#a86c12', L: '#ffe9a0', k: '#3a1e08',
    Y: '#fff6c4', y: '#ffd75e', C: '#7ce9ff', c: '#bff4ff',
  };
  const CLEAR_CV_W = 300, CLEAR_CV_H = 170, CHEST_PX = 4;
  const CHEST_W = 26 * CHEST_PX, CHEST_H = 21 * CHEST_PX;   // 104×84 (4× 정수 배율 — 또렷한 픽셀)
  const CHEST_X = (CLEAR_CV_W - CHEST_W) / 2;               // 98
  const CHEST_Y = 150 - CHEST_H;                            // 66
  const BURST_X = CLEAR_CV_W / 2, BURST_Y = CHEST_Y + 8 * CHEST_PX + 3;   // 상자 입구(빛이 터지는 곳) ≈ (150, 101)
  const SHAKE_T = 0.35;                                    // ① 흔들림 끝 → ② 팡! 오픈
  const BURST_T = 0.50, BURST_T2 = 0.60, BURST_T3 = 0.70;  // ③ 보상 배지 팝 시각 (골드·EXP·💎)

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function easeOutCubic(v) { const p = 1 - v; return 1 - p * p * p; }
  function easeOutBack(v) { const c1 = 1.70158, c3 = c1 + 1, p = v - 1; return 1 + c3 * p * p * p + c1 * p * p; }
  function fract(v) { return v - Math.floor(v); }
  function prand(i, k) { return fract(Math.sin(i * 12.9898 + k * 78.233 + 0.5) * 43758.5453); }

  // 별가루(confetti) — 결정적 고정 목록(22개). 금빛·청록·흰색 픽셀 별/마름모/조각.
  const CONFETTI = [];
  (function () {
    const cols = ['#ffe066', '#fff6c4', '#7ce9ff', '#ffd35c', '#a6f5ff'];
    for (let i = 0; i < 22; i++) {
      const ang = (-160 + 140 * prand(i, 1)) * Math.PI / 180;       // 위쪽 부채꼴(-160°~-20°)
      CONFETTI.push({
        ang: ang,
        sp: 120 + 190 * prand(i, 2),
        g: 430 + 130 * prand(i, 3),
        sz: 2 + Math.floor(prand(i, 4) * 2),                         // 2~3 픽셀(×2 = 4~6 CSS px)
        col: cols[i % cols.length],
        shape: i % 3,                                                // 0 별 · 1 마름모 · 2 조각
        spin: (prand(i, 5) - 0.5) * 11,
        life: 0.82 + 0.34 * prand(i, 6),
        delay: 0.05 * prand(i, 7),
      });
    }
  })();

  function sizeClearCanvas() {
    if (!elChest) return;
    const dpr = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));   // ⚡ v3.2.6 DPR 상한 3 → 2 (픽셀 9배 → 4배)
    const bw = Math.round(CLEAR_CV_W * dpr), bh = Math.round(CLEAR_CV_H * dpr);
    if (elChest.width !== bw || elChest.height !== bh) { elChest.width = bw; elChest.height = bh; }
    clearCvDpr = dpr;
  }
  let clearCvDpr = 1, clearBurstPlayed = false;

  function drawChestArt(ctx, art, x, y) {
    for (let r = 0; r < art.length; r++) {
      const row = art[r];
      for (let c = 0; c < row.length; c++) {
        const col = CHEST_COL[row.charAt(c)];
        if (col) { ctx.fillStyle = col; ctx.fillRect(x + c * CHEST_PX, y + r * CHEST_PX, CHEST_PX, CHEST_PX); }
      }
    }
  }
  function drawPixelStar(ctx, cx, cy, size, col, alpha) {
    ctx.globalAlpha = alpha; ctx.fillStyle = col;
    const s = size;
    ctx.fillRect(Math.round(cx - s / 2), Math.round(cy - s * 2), s, s * 4);      // 세로
    ctx.fillRect(Math.round(cx - s * 2), Math.round(cy - s / 2), s * 4, s);      // 가로
    ctx.globalAlpha = 1;
  }

  // 스테이지 클리어 연출 한 프레임 그리기 — S.clearT(0→CLEAR_T) 기준
  function renderClear() {
    if (!elClear) return;
    if (S.phase !== 'clear') {
      if (elClear.classList.contains('show')) hideClearRibbon();
      return;
    }
    const T = (window.V2Combat && window.V2Combat.CFG.CLEAR_T) || 1.8;
    const t = Math.max(0, S.clearT || 0);
    const endFade = clamp01((T - t) / 0.14);
    const isRepeat = elClear.classList.contains('repeat');   // v3.2.4 — 반복 클리어 = 콤팩트 띠(상자·배지 연출 생략)
    // 띠 등장 (0~0.12s)
    const bp = clamp01(t / 0.12);
    if (elClearBand) {
      elClearBand.style.opacity = String(bp);
      elClearBand.style.transform = isRepeat ? ('translateY(' + ((1 - easeOutCubic(bp)) * -6).toFixed(2) + 'px)') : ('scaleY(' + (0.55 + 0.45 * easeOutBack(bp)).toFixed(3) + ')');
    }
    // '스테이지 클리어' 텍스트 팝 (0.02~0.26s)
    if (elClearText) {
      const tp = clamp01((t - 0.02) / 0.24);
      elClearText.style.opacity = String(clamp01(tp * 2.2));
      elClearText.style.transform = isRepeat ? 'none' : ('scale(' + (0.72 + 0.28 * easeOutBack(tp)).toFixed(3) + ')');
    }
    if (isRepeat) {
      // 🆕 v3.2.4 — 반복 클리어 전용: 얇은 2줄 배너만 (상자 캔버스·총 획득·배지 연출 없음)
      if (elClearNote) elClearNote.style.opacity = String(clamp01((t - 0.05) / 0.16) * endFade);
      if (elClearSkipHint) elClearSkipHint.style.opacity = '0';
      if (elClearBadges) elClearBadges.style.visibility = 'hidden';
      return;
    }
    // 상자 캔버스
    if (elChest) {
      sizeClearCanvas();
      const ctx = elChest.getContext('2d');
      ctx.setTransform(clearCvDpr, 0, 0, clearCvDpr, 0, 0);
      ctx.clearRect(0, 0, CLEAR_CV_W, CLEAR_CV_H);
      ctx.imageSmoothingEnabled = false;
      if (t < SHAKE_T) {
        // ① 흔들림 — 점점 세게, 픽셀 격자에 맞춰 정수 px 로 튀게
        const amp = 1.2 + 3.2 * (t / SHAKE_T);
        const dx = Math.round(Math.sin(t * 96) * amp);
        const dy = Math.round(-Math.abs(Math.sin(t * 63)) * amp * 0.5);
        drawChestArt(ctx, CHEST_ART, CHEST_X + dx, CHEST_Y + dy);
      } else {
        const tb = t - SHAKE_T;
        if (!clearBurstPlayed) { clearBurstPlayed = true; Sound.chestOpen(); }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // 섬광 — 상자 입구에서 터지는 금빛 중심 + 청록 테두리
        const fa = Math.max(0, 1 - tb / 0.30);
        if (fa > 0) {
          const R = 16 + 74 * easeOutCubic(clamp01(tb / 0.22));
          const gr = ctx.createRadialGradient(BURST_X, BURST_Y, 0, BURST_X, BURST_Y, R);
          gr.addColorStop(0, 'rgba(255,252,225,' + (0.95 * fa).toFixed(3) + ')');
          gr.addColorStop(0.35, 'rgba(255,224,102,' + (0.78 * fa).toFixed(3) + ')');
          gr.addColorStop(0.72, 'rgba(124,233,255,' + (0.36 * fa).toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(124,233,255,0)');
          ctx.fillStyle = gr;
          ctx.beginPath(); ctx.arc(BURST_X, BURST_Y, R, 0, Math.PI * 2); ctx.fill();
        }
        // 빛살 — 금빛/청록 번갈아, 길게 뻗으며 서서히 사라짐
        const rayA = clamp01(1 - tb / 1.05);
        if (rayA > 0) {
          const grow = easeOutCubic(clamp01(tb / 0.20));
          const rot = tb * 0.55;
          for (let i = 0; i < 14; i++) {
            const a = rot + (i / 14) * Math.PI * 2;
            const flick = 0.72 + 0.28 * Math.sin(i * 2.7 + tb * 9);
            const L = (44 + 54 * grow) * flick;
            const w = 0.045 + 0.02 * Math.sin(i * 1.7);
            ctx.globalAlpha = rayA * 0.82;
            ctx.fillStyle = (i % 2 === 0) ? '#ffe27a' : '#8cf0ff';
            ctx.beginPath();
            ctx.moveTo(BURST_X + Math.cos(a) * 15, BURST_Y + Math.sin(a) * 15);
            ctx.lineTo(BURST_X + Math.cos(a - w) * L, BURST_Y + Math.sin(a - w) * L);
            ctx.lineTo(BURST_X + Math.cos(a + w) * L, BURST_Y + Math.sin(a + w) * L);
            ctx.closePath(); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        // 충격파 링 2겹 (금빛 → 청록)
        for (let k = 0; k < 2; k++) {
          const rt = tb - k * 0.07;
          if (rt <= 0 || rt >= 0.48) continue;
          const p = rt / 0.48;
          const rr = 10 + 100 * easeOutCubic(p);
          ctx.globalAlpha = (1 - p) * 0.85;
          ctx.strokeStyle = k === 0 ? '#fff0b0' : '#8cf0ff';
          ctx.lineWidth = 3.4 * (1 - p) + 0.6;
          ctx.beginPath(); ctx.arc(BURST_X, BURST_Y + 2, rr, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.restore();
        // 열린 상자 — 빛살·섬광 위에 또렷하게 그린다 (팡! 순간 4px 호핑)
        const hop = tb < 0.07 ? -4 : (tb < 0.12 ? -1 : 0);
        drawChestArt(ctx, CHEST_OPEN_ART, CHEST_X, CHEST_Y + hop);
        // 별가루 — 기본 그리기 모드(픽셀 또렷), 결정적 물리
        for (let i = 0; i < CONFETTI.length; i++) {
          const c = CONFETTI[i];
          const ct = tb - c.delay;
          if (ct <= 0 || ct >= c.life) continue;
          const al = clamp01((c.life - ct) / 0.28) * clamp01(ct * 12);
          const x = BURST_X + Math.cos(c.ang) * c.sp * ct * (1 - 0.18 * ct);
          const y = BURST_Y + Math.sin(c.ang) * c.sp * ct + 0.5 * c.g * ct * ct;
          ctx.globalAlpha = al; ctx.fillStyle = c.col;
          const sz = c.sz;
          if (c.shape === 0) {
            drawPixelStar(ctx, x, y, sz, c.col, al);
          } else if (c.shape === 1) {
            const r = sz * 1.5, sk = Math.abs(Math.sin(c.spin * ct)) * r + 1;
            ctx.beginPath(); ctx.moveTo(x, y - sk); ctx.lineTo(x + r, y); ctx.lineTo(x, y + sk); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
            ctx.globalAlpha = 1;
          } else {
            const w = sz * 2.4, h = sz * (0.8 + 0.7 * Math.abs(Math.cos(c.spin * ct)));
            ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.max(2, Math.round(h)));
            ctx.globalAlpha = 1;
          }
        }
        ctx.globalAlpha = 1;
        // 반짝이 별 — 상자 주변에서 트윙클
        if (tb > 0.05) {
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + 0.4;
            const rr = 56 + 18 * Math.sin(i * 3.1);
            const sx = BURST_X + Math.cos(a) * rr;
            const sy = BURST_Y + Math.sin(a) * rr * 0.7 - 6;
            const tw = Math.max(0, Math.sin(tb * 11 + i * 1.9));
            if (tw > 0.55) drawPixelStar(ctx, sx, sy, 1.5, i % 2 ? '#fff6c4' : '#b8f7ff', (tw - 0.55) / 0.45);
          }
        }
      }
    }
    // ③ 보상 배지 — 팝 후 둥실, 끝에서 살짝 페이드
    function placeBadge(el, t0) {
      if (!el) return;
      const p = clamp01((t - t0) / 0.30);
      if (p <= 0) { el.style.opacity = '0'; el.style.transform = 'translateY(12px) scale(0.7)'; return; }
      const s = p < 1 ? (0.7 + 0.30 * easeOutBack(p)) : 1;
      const floatY = -3.5 * Math.sin(Math.max(0, t - t0 - 0.30) * 3.4);
      const y = 14 * (1 - easeOutCubic(p)) + floatY;
      el.style.opacity = String(clamp01(p * 2.4) * endFade);
      el.style.transform = 'translateY(' + y.toFixed(2) + 'px) scale(' + s.toFixed(3) + ')';
    }
    placeBadge(elCwGold, BURST_T);
    placeBadge(elCwExp, BURST_T2);
    placeBadge(elCwGem, BURST_T3);
    // 🆕 v3.2.3 — '총 획득' 라벨(배지 위) + 배너 안 작은 안내문(보스 이동 / 반복 클리어) — 배지와 같은 타임라인으로 팝
    if (elClearTotal) {
      const pt = clamp01((t - 0.42) / 0.26);
      elClearTotal.style.opacity = String(clamp01(pt * 2.2) * endFade);
      elClearTotal.style.transform = 'translateX(-50%) scale(' + (0.78 + 0.22 * easeOutBack(pt)).toFixed(3) + ')';
    }
    if (elClearNote) elClearNote.style.opacity = String(clamp01((t - 0.48) / 0.2) * endFade);
    if (elClearSkipHint) elClearSkipHint.style.opacity = String(clamp01((t - 0.85) / 0.3) * 0.75 * endFade);
    if (elClearBadges) elClearBadges.style.visibility = t >= BURST_T ? 'visible' : 'hidden';
  }

  // 스테이지에서 획득한 골드·EXP 누적 (상자 보상 배지 표시용)
  let stageGold = 0, stageExp = 0;
  function resetStageRewards() { stageGold = 0; stageExp = 0; }

  function showClearRibbon(ev) {
    if (!elClear) return;
    // 🆕 v3.2.3 — 표시 기준: '이번 스테이지에서 실제로 쌓인 총 획득' (처치 골드 + 클리어 보너스 골드 / 처치 EXP / 첫 클리어 다이아)
    const gVal = bigN(stageGold), eVal = bigN(stageExp), gemVal = (ev && ev.gems) || 0;
    if (elCwGoldNum) elCwGoldNum.textContent = '+' + fmtNum(gVal);
    if (elCwGoldMul) elCwGoldMul.textContent = '×' + ((ev && ev.goldMul != null ? +ev.goldMul : window.V2Combat.stageGoldMult(S.stage))).toFixed(1);
    if (elCwExpNum) elCwExpNum.textContent = '+' + fmtNum(eVal);
    if (elCwGemNum) elCwGemNum.textContent = '+' + fmtNum(gemVal);
    if (elCwGem) elCwGem.classList.toggle('boss', !!(ev && ev.boss));
    // 🆕 v3.2.3 — +0 보상 항목은 아예 표시하지 않는다 (반복 클리어 다이아 0 등)
    if (elCwGold) elCwGold.hidden = !(gVal > 0);
    if (elCwExp) elCwExp.hidden = !(eVal > 0);
    if (elCwGem) elCwGem.hidden = !(gemVal > 0);
    // 🆕 v3.2.3 — 배너 안 작은 안내문: 보스 처치 → 다음 스테이지 이동 안내 / 반복 클리어 → 보상 한 줄
    // 🆕 v3.2.4 — 반복 클리어(firstClear=false)는 2줄 콤팩트 배너(제목 '🔁 반복 클리어' + 보상 한 줄)로 축소 · 최초 클리어/보스 이동 배너와 구분 유지
    const repClear = !!(ev && ev.firstClear === false);
    elClear.classList.toggle('repeat', repClear);
    if (elClearText) elClearText.textContent = repClear ? '🔁 반복 클리어' : '스테이지 클리어';
    if (elClearNote) {
      let note = '', kind = '';
      if (repClear) { note = '🪙 +' + fmtNum(gVal) + ' 골드 · EXP +' + fmtNum(eVal) + (gemVal > 0 ? ' · 💎 +' + fmtNum(gemVal) : ''); kind = 'repeat'; }
      else if (ev && ev.boss && !ev.loop) { note = '▶ 다음 스테이지 STAGE ' + (((ev.stage | 0) || S.stage) + 1) + '로 이동!'; kind = 'next'; }
      elClearNote.textContent = note;
      elClearNote.hidden = !note;
      elClearNote.classList.toggle('next', kind === 'next');
      elClearNote.classList.toggle('repeat', kind === 'repeat');
      elClearNote.style.opacity = '0';
    }
    if (elClearTotal) { elClearTotal.style.opacity = '0'; }
    if (elClearBadges) elClearBadges.style.visibility = 'hidden';
    clearBurstPlayed = false;
    elClear.classList.remove('show'); void elClear.offsetWidth; elClear.classList.add('show');
    elClear.setAttribute('aria-hidden', 'false');
    if (elClearSkip) { elClearSkip.classList.add('on'); elClearSkip.setAttribute('aria-hidden', 'false'); }
    renderClear();
  }
  function hideClearRibbon() {
    if (!elClear) return;
    elClear.classList.remove('show');
    elClear.setAttribute('aria-hidden', 'true');
    if (elClearSkip) { elClearSkip.classList.remove('on'); elClearSkip.setAttribute('aria-hidden', 'true'); }
  }
  function skipClearAnim() {
    if (!clearBurstPlayed) { clearBurstPlayed = true; Sound.chestOpen(); }
    if (elClearSkip) { elClearSkip.classList.remove('on'); elClearSkip.setAttribute('aria-hidden', 'true'); }
    return combat.skipClear();
  }

  // ───────── 🔁 1회성 치명타 확률 비율 환산 (v2.critRescale) ─────────
  //  · 구 눈금(0..24): critRate = min(1, round((0.05 + 0.04 * lv) * 100) / 100) → 5% + 4%×lv (Lv.21 = 89% · Lv.24 = 100%)
  //  · 신 눈금(0..1000): critRate = lv / 1000 → 0.1%×lv (Lv.1000 = 100%)
  //  · 기존 % 를 그대로 유지: newLv = round(oldPct * 10) (21 → 890 · 23 → 970 · 24 → 1000)
  //  · v2.critRescale === '1' 이면 두 번 다시 환산하지 않는다 (새로고침 멱등)
  (function rescaleCritOnce() {
    try {
      if (localStorage.getItem('v2.critRescale') === '1') return;
      const raw = localStorage.getItem(K.lvCrit);
      const oldLv = raw == null ? NaN : parseInt(raw, 10);
      if (!isNaN(oldLv) && oldLv > 0 && oldLv <= 24) {
        const oldRate = Math.min(1, Math.round((0.05 + 0.04 * oldLv) * 100) / 100);   // 구 combat.js critRate 와 동일
        const oldPct = oldRate * 100;                                                 // 0..100 (%)
        const newLv = Math.max(0, Math.min(1000, Math.round(oldPct * 10)));
        localStorage.setItem(K.lvCrit, String(newLv));
        window.__V2CritRescale = { from: oldLv, oldPct: oldPct, to: newLv };
      }
      localStorage.setItem('v2.critRescale', '1');
    } catch (e) { /* 저장소를 못 읽어도 게임은 돌아간다 */ }
  })();

  const saved = readSaved();
  const combat = window.V2Combat.create(saved);
  const renderer = window.V2Renderer.create(canvas);
  const S = combat.S;
  // 👑✨ 승급 티어 저장 키(v2.promoTier) 보장 — 없으면 0(별먼지)으로 1회 생성 (기존 키 불변 · 신규 1키만 추가)
  (function ensurePromoTierKey() {
    try { if (localStorage.getItem(K.promoTier) == null) localStorage.setItem(K.promoTier, String(S.promoTier | 0)); } catch (e) { /* noop */ }
  })();
  // ✨ 별빛 가루 저장 키(v2.dust) 보장 — 키가 없던 첫 부팅에서만 1회 500 지급 · 이후 재로드 중복 0 (기존 46키 불변 · 신규 1키만 추가)
  (function ensureDustKey() {
    try { if (saved.dustStarter) localStorage.setItem(K.dust, String(bigN(S.dust))); } catch (e) { /* noop */ }
  })();
  // 🎰 소환 레벨 상태 (2026-12-30 v2.1 4풀 분리) — weapon · armor · accessory(반지) · skill 풀마다 독립 count / lv / gift
  //  · 누적 소환 횟수로 Lv 를 파생, 저장된 Lv 보다 내려가지 않는다 · 구 공용 키는 readSaved 가 4풀 모두에 복사(무손실 이관)
  const SLV = window.V2Summon;
  const SUMMON_POOLS = ['weapon', 'armor', 'accessory', 'skill'];
  const POOL_LABEL = { weapon: '무기', armor: '방어구', accessory: '반지', skill: '스킬' };
  const POOL_OF_KIND = { weapon: 'weapon', armor: 'armor', ring: 'accessory', accessory: 'accessory', skill: 'skill' };
  function poolOfKind(kind) { return POOL_OF_KIND[kind] || 'weapon'; }
  const SUM = {};
  SUMMON_POOLS.forEach(function (p) {
    const o = (saved.summonPools && saved.summonPools[p]) || {};
    const cnt = Math.max(0, parseInt(o.count, 10) || 0);
    SUM[p] = { count: cnt, lv: Math.min(SLV.MAX_LV, Math.max(1, o.lv | 0, SLV.levelOf(cnt))), gift: Object.assign({}, o.gift || {}) };
  });
  let sumPool = 'weapon';   // ✨ 소환 서브탭 — 현재 고른 풀 탭 (기본 무기)
  // 📺 ▶ 무료 소환 — 하루 공용 5/5 (매일 KST 자정 리셋 · v2.adFreePull = { date, used })
  const AD_FREE_MAX = (window.V2Summon && window.V2Summon.AD_FREE_DAILY) || 5;
  let adFreePull = (function () {
    const o = saved.adFreePull || {};
    return { date: String(o.date || ''), used: Math.max(0, Math.min(AD_FREE_MAX, parseInt(o.used, 10) || 0)) };
  })();
  function adFreeToday() {
    // KST(UTC+9) 자정 기준 오늘 날짜 — 던전 날짜 오버라이드(dgDateOverride)와 독립 (부팅 시점 TDZ 회피)
    const d = new Date(Date.now() + 9 * 3600 * 1000);
    const p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
  }
  function saveAdFree() {
    try { localStorage.setItem(K.adFreePull, JSON.stringify({ date: adFreePull.date, used: adFreePull.used | 0 })); } catch (e) { /* noop */ }
  }
  function adFreeState() {
    const today = adFreeToday();
    if (adFreePull.date !== today) { adFreePull = { date: today, used: 0 }; saveAdFree(); }
    const used = Math.max(0, Math.min(AD_FREE_MAX, adFreePull.used | 0));
    return { date: adFreePull.date, today: today, used: used, max: AD_FREE_MAX, left: AD_FREE_MAX - used };
  }
  const adFreeBtns = { weapon: null, armor: null, ring: null, skill: null };

  // ───────── 🔁 스킬 AUTO 토글 상태 복원 (v2.skillAuto — 재접속해도 켜짐/꺼짐 유지) ─────────
  (function restoreSkillAuto() {
    try {
      const v = localStorage.getItem('v2.skillAuto');
      if (v === '1') combat.setAuto(true);
      else if (v === '0') combat.setAuto(false);
    } catch (e) { /* 저장소를 못 읽어도 게임은 돌아간다 */ }
  })();

  // ───────── Google Play IAP(상점) 자리 — 출시 후 결제 연동용 예약 훅 ─────────
  //  · 상점 탭의 '다이아 패키지 4종'이 이 V2IAP.products 를 그대로 그린다 (실결제 연동 전: ready = false)
  //  · buy(id)는 구글 플레이 결제 연동 예정 안내만 띄운다 — 절대 다이아를 지급하거나 결제를 흉내 내지 않는다
  //  · 무기 소환은 오직 S.gems(💎)만 본다 — 골드는 강화 전용, 소환에 절대 쓰지 않는다
  window.V2IAP = {
    ready: false,
    currency: 'gems',
    products: [
      { id: 'starter_pack', name: '스타터 팩', gems: 120000, price: '₩1,100', priceKrw: 1100, note: '1회 구매' },   // v3.7 다이아 ×100 (₩1,100 = 12만💎 · 30연차 13회분)
      { id: 'star_pouch', name: '별빛 주머니', gems: 360000, price: '₩3,300', priceKrw: 3300, note: '1회 구매' },   // 36만💎 · 30연차 40회분
      { id: 'galaxy_box', name: '은하 상자', gems: 1200000, price: '₩9,900', priceKrw: 9900, best: true, note: '가장 넉넉' },   // 120만💎 · 30연차 133회분
      { id: 'no_ads', name: '광고 제거 평생권', gems: 0, price: '₩5,500', priceKrw: 5500, noAds: true, note: '평생' },
    ],
    // 영수증 검증 뒤 지급되는 단일 입구 (F2P 스테이지 드립도 같은 S.gems 를 쓴다)
    grant: function (amount, productId) {
      const n = Math.max(0, amount | 0);
      if (!n) return { ok: false, reason: 'amount' };
      S.gems += n;
      hudCache.gems = undefined;
      saveProgress();
      refreshHud();
      return { ok: true, gems: S.gems, productId: productId || null };
    },
    // 상품 탭 → '구글 플레이 결제 연동 예정' 안내만 (결제·지급 없음)
    buy: function (productId) { return buyProduct(productId); },
  };

  // ───────── 상점(Shop) — 무료 보급(1일 1회 +50💎) · 광고 보상(연동 예정) · 다이아 패키지 4종 ─────────
  const GEM_SVG_SMALL = '<svg class="gem-ico" viewBox="0 0 16 16" aria-hidden="true"><use href="#icoGem"/></svg>';
  function todayStr() {
    // 🛠️ v2.8.1 #16: 무료 보급 날짜도 무료 소환·광고 스크롤·던전·출석과 같은 KST(UTC+9) 자정 기준 — 해외 기기에서 현지 자정에 따로 리셋되지 않도록 adFreeToday() 와 동일 값 사용
    return adFreeToday();
  }
  function dailyAvailable() { return saved.dailyGemDate !== todayStr(); }
  let shopToastTimer = 0;
  function showShopToast(msg, ms) {
    if (!elShopToast) return;
    elShopToast.textContent = msg;
    elShopToast.classList.add('on');
    elShopToast.setAttribute('aria-hidden', 'false');
    clearTimeout(shopToastTimer);
    shopToastTimer = setTimeout(function () {
      elShopToast.classList.remove('on');
      elShopToast.setAttribute('aria-hidden', 'true');
    }, ms || 2400);
  }
  // 🆕 v2.5 — 상점 탭 점 = '무료 보급 50💎' 또는 '무료 소환 5회' 중 하나라도 남아 있으면 ON.
  //   · 서브탭 점: 💎 상점 = 무료 보급 남음 / ✨ 소환 = 무료 소환 남음 → 어느 서브탭에 받을 게 있는지 표시
  //   · 0.5초 틱(missionsTick)에서도 호출 → 자정(KST) 리셋·무료 소환 소진 즉시 반영 (이전: 상점 탭을 열 때만 갱신 = 누락)
  let shopDotSig = '';
  function refreshShopDot() {
    const daily = dailyAvailable();
    const free = adFreeState().left > 0;
    const sig = (daily ? 1 : 0) + '|' + (free ? 1 : 0);
    if (sig !== shopDotSig) {
      shopDotSig = sig;
      if (elShopDot) elShopDot.hidden = !(daily || free);
      if (elSubDotStore) elSubDotStore.hidden = !daily;
      if (elSubDotSummon) elSubDotSummon.hidden = !free;
      if (elTabShop) elTabShop.setAttribute('aria-label', (daily || free) ? ('상점 · 받을 게 있어요' + (daily ? ' · 무료 보급' : '') + (free ? ' · 무료 소환' : '')) : '상점');
    }
    return daily || free;
  }
  function refreshShop() {
    const avail = dailyAvailable();
    refreshShopDot();
    if (elShopDaily) {
      elShopDaily.classList.toggle('can', avail);
      elShopDaily.classList.toggle('done', !avail);
      elShopDaily.setAttribute('aria-disabled', avail ? 'false' : 'true');
      elShopDaily.setAttribute('aria-label', avail
        ? '무료 보급 별빛 다이아 5,000 받기 · 오늘 받을 수 있어요'
        : '무료 보급 · 오늘 수령 완료 · 내일 다시 받을 수 있어요');
    }
    if (elShopDailyCta) elShopDailyCta.textContent = avail ? '받기' : '완료';
    if (elShopDailySub) elShopDailySub.textContent = avail ? '1일 1회 · 매일 리셋' : '오늘 수령 완료 · 내일 다시';
  }
  function claimDaily() {
    if (!dailyAvailable()) {
      Sound.deny(); denyEl(elShopDaily);
      showShopToast('오늘은 이미 받았어요 · 내일 다시 받을 수 있어요');
      return { ok: false, reason: 'claimed', date: saved.dailyGemDate, gems: S.gems };
    }
    S.gems += 5000;   // 🆕 v3.7 다이아 ×100 (50 → 5,000)
    saved.dailyGemDate = todayStr();
    saveOne('dailyGemDate', saved.dailyGemDate);
    if (Missions) Missions.track('daily', 1);
    hudCache.gems = undefined;
    saveProgress(); refreshHud(); refreshShop();
    if (elShopDaily) { elShopDaily.classList.remove('can'); }
    Sound.claim(); popEl(elShopDaily);
    showGemGain(5000, false);
    showShopToast('무료 보급 +5,000 💎 수령 완료! 내일 또 받아요');
    return { ok: true, gems: S.gems, date: saved.dailyGemDate };
  }
  function onAdClick() {
    Sound.ui(); denyEl(elShopAd);
    showShopToast('광고 연동 예정 · 실제 광고가 아직 연결되지 않았어요 (보상은 지급되지 않습니다)');
    return { ok: false, reason: 'ad_not_ready', gems: S.gems };
  }
  function openIapModal(p) {
    if (!elIapModal || !p) return;
    if (elIapProdName) elIapProdName.textContent = p.name + (p.noAds ? '' : ' · ' + fmtNum(p.gems) + ' 💎');
    if (elIapProdPrice) elIapProdPrice.textContent = p.price;
    elIapModal.classList.add('on');
    elIapModal.setAttribute('aria-hidden', 'false');
  }
  function closeIapModal() {
    if (!elIapModal) return;
    elIapModal.classList.remove('on');
    elIapModal.setAttribute('aria-hidden', 'true');
  }
  function buyProduct(id) {
    if (opsSt.gateOpen) return { ok: false, reason: 'ops_locked' };   // 📡 점검·강제 업데이트 중 결제 입력 차단
    const p = (window.V2IAP.products || []).find(function (x) { return x.id === id; });
    if (!p) return { ok: false, reason: 'unknown' };
    Sound.ui();
    if (elShopPacks) popEl(elShopPacks.querySelector('.pack-card[data-id="' + id + '"]'));
    openIapModal(p);
    // 실결제 연동 전 — 다이아 지급·결제 흉내 없음 (V2IAP.ready === false)
    return { ok: false, reason: 'not_ready', product: p.id, gems: S.gems, modal: true };
  }
  function buildShopPacks() {
    if (!elShopPacks) return;
    elShopPacks.innerHTML = '';
    const list = window.V2IAP.products || [];
    list.forEach(function (p) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pack-card' + (p.best ? ' best' : '') + (p.noAds ? ' noads' : '');
      btn.dataset.id = p.id;
      btn.setAttribute('role', 'listitem');
      btn.setAttribute('aria-label', p.name + ' · ' + (p.noAds ? '광고 제거 평생권' : fmtKor(p.gems) + ' 별빛 다이아') + ' · ' + p.price + ' · 구글 플레이 결제 연동 예정');
      if (p.best) { const b = document.createElement('i'); b.className = 'pack-best'; b.textContent = 'BEST'; btn.appendChild(b); }
      const nm = document.createElement('span'); nm.className = 'pack-name'; nm.textContent = p.name; btn.appendChild(nm);
      const gm = document.createElement('span'); gm.className = 'pack-gem' + (p.noAds ? ' noads-txt' : '');
      if (p.noAds) gm.textContent = '광고 제거 평생';
      else {
        gm.innerHTML = GEM_SVG_SMALL;
        const gb = document.createElement('b'); gb.textContent = fmtKor(p.gems); gm.appendChild(gb);   // 🆕 v3.7 만 단위 축약 (12만 · 36만 · 120만)
      }
      btn.appendChild(gm);
      const buy = document.createElement('span'); buy.className = 'pack-buy';
      const pr = document.createElement('b'); pr.className = 'pack-price'; pr.textContent = p.price;
      const nt = document.createElement('span'); nt.className = 'pack-note'; nt.textContent = (p.note || '') + (p.gems >= 9000 ? ' · 30연차 ' + Math.floor(p.gems / 9000) + '회분' : '');   // 뽑기 횟수 환산 (보고서 7)
      buy.appendChild(pr); buy.appendChild(nt); btn.appendChild(buy);
      btn.addEventListener('click', function () { buyProduct(p.id); });
      elShopPacks.appendChild(btn);
    });
  }

  // ───────── 미리보기/검증용 쿼리 (?stage=1..N&kills=0..99&boss=1) — 게임 진행에는 영향 없음 ─────────
  //  · ?stage=1&kills=12   → 스테이지 1(슬라임) 12/100 (현재 배치 줄의 남은 몹들이 영웅 앞에 줄 서 있음)
  //  · ?stage=2           → 스테이지 2(버섯 요정) 0/100
  //  · ?stage=10&boss=1   → 보스 스테이지 10 (슬라임 킹) · ?stage=40&boss=1 → 드래곤
  //  · boss=1 이 일반 스테이지와 함께 오면 다음 보스 스테이지(10·20·30·40…)로 올린다
  (function () {
    let q = null;
    try { q = new URLSearchParams(window.location.search); } catch (e) { q = null; }
    if (!q) return;
    let touched = false;
    let st = null, kl = null;
    if (q.has('stage')) {
      const v = parseInt(q.get('stage'), 10);
      if (v >= 1) { st = v; kl = 0; touched = true; }
    }
    if (q.get('boss') === '1') {
      const base = st != null ? st : S.stage;
      st = window.V2Combat.isBossStage(base) ? base : Math.ceil(base / window.V2Combat.CFG.BOSS_EVERY) * window.V2Combat.CFG.BOSS_EVERY;
      kl = 0; touched = true;
    }
    if (q.has('kills')) {
      const v = parseInt(q.get('kills'), 10);
      if (v >= 0) { kl = v; touched = true; }
    }
    if (touched) combat.setStage(st != null ? st : S.stage, kl != null ? kl : S.stageKills);
  })();

  let paused = false;
  let lastT = 0;
  let timeSec = 0;
  const hudCache = {};
  let bannerTimer = 0;

  // ───────── 레이아웃 ─────────
  function applyResize() {
    // 🖥️ v3.3 — 넓은 화면(≥560px): style.css PC 컨테이너와 같은 480px 가운데 컬럼으로 레이아웃 고정 (좌우 늘어남 0)
    const w = Math.max(280, window.innerWidth >= 560 ? 480 : window.innerWidth);
    const h = Math.max(420, window.innerHeight);
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));   // ⚡ v3.2.6 DPR 상한 3 → 2 (120Hz·3x OLED 발열/메모리 절감 · 1 미만은 1)
    renderer.resize(w, h, dpr);
    renderer.syncStage(S.stage);
    const L = renderer.layout();
    // 🐉📐 보스 자동 클램프용 상단 UI 한계 실측 — BOSS HP 바 · WARNING 띠 레이아웃 하단 (opacity 0 이어도 offsetTop/Height 유효)
    const bhEl = document.getElementById('bossHud'), gwEl = document.getElementById('golemWarn');
    const uiBottom = Math.max(bhEl ? bhEl.offsetTop + bhEl.offsetHeight : 0, gwEl ? gwEl.offsetTop + gwEl.offsetHeight : 0) || 160;
    combat.setField(L.fieldLeft, L.fieldW, { groundY: L.groundY, vw: w, vh: h, uiBottom: uiBottom });
    sizeClearCanvas();
    placeShop();
  }

  // ───────── HUD ─────────
  function fmtSpd(v) { return v.toFixed(2) + 'x'; }
  function fmtPct1(v) { return (v * 100).toFixed(1) + '%'; }
  function fmtPctInt(v) { return Math.round(v * 100) + '%'; }
  // ── 큰 숫자 알파벳 단위 통일 (2026-12-26) — <1,000 은 정수 그대로 · 1,000+ 부터 K · M · B · T · aa · ab … az · ba … ──
  //   · toFixed(2) 후 trailing zero 정리 → 1.5K · 12.3M · 2.78B · 325.6K · 1.25T · 1.2aa
  //   · 2,775,394,393 → 2.78B · int32 `| 0` 오버플로 없음(Math.floor(+v || 0))
  const BIG_UNITS = ['', 'K', 'M', 'B', 'T'];
  function bigSuffix(step) {
    if (step < 5) return BIG_UNITS[step];
    const n = step - 5;   // 0 = aa, 1 = ab … 25 = az, 26 = ba …
    return String.fromCharCode(97 + Math.floor(n / 26) % 26) + String.fromCharCode(97 + n % 26);
  }
  function fmtBig(v) {
    let n = +v || 0;
    const neg = n < 0; n = Math.abs(n);
    if (n < 1000) return (neg ? '-' : '') + String(Math.round(n));
    let step = Math.min(5 + 26 * 26 - 1, Math.floor(Math.log10(n) / 3));
    let unit = bigSuffix(step), val = n / Math.pow(1000, step);
    let s = val.toFixed(2);
    if (parseFloat(s) >= 1000) { step += 1; unit = bigSuffix(step); val = n / Math.pow(1000, step); s = val.toFixed(2); }
    s = s.replace(/\.?0+$/, '');
    return (neg ? '-' : '') + s + unit;
  }
  function bigN(v) { const n = Math.floor(+v || 0); return n > 0 ? n : 0; }   // 큰 수(골드 등) 안전 정수 — | 0 은 2^31(21.47억)을 넘으면 음수로 넘어간다 (2026-12-26 핫픽스 · fmtBig 병행)
  // 🆕 v3.2.4 — HP 수치 표기: 1,000 미만 정수 · 100 이상은 소수 1자리(293.3K) · 100 미만은 소수 2자리(3.70M)
  function fmtHp(v) {
    let n = Math.abs(+v || 0);
    if (n < 1000) return String(Math.round(n));
    let step = Math.min(5 + 26 * 26 - 1, Math.floor(Math.log10(n) / 3));
    let val = n / Math.pow(1000, step);
    let s = val.toFixed(val >= 100 ? 1 : 2);
    if (parseFloat(s) >= 1000) { step += 1; val = n / Math.pow(1000, step); s = val.toFixed(val >= 100 ? 1 : 2); }
    return ((+v || 0) < 0 ? '-' : '') + s + bigSuffix(step);
  }
  function fmtNum(n) { return fmtBig(n); }
  // 🆕 v3.7 재화 가독성 포매터 (보고서 7) — 10만 미만 쉼표 전체(9,000) · 10만 이상 만/억/조/경/해 축약(12.3만 · 소수 1자리)
  function fmtKor(v) {
    const n0 = +v || 0; const n = Math.floor(Math.abs(n0));
    if (n < 100000) return (n0 < 0 ? '-' : '') + plainNum(n);
    const U = [['해', 1e20], ['경', 1e16], ['조', 1e12], ['억', 1e8], ['만', 1e4]];
    let idx = 0;
    for (let i = 0; i < U.length; i++) { if (n >= U[i][1]) { idx = i; break; } }
    let val = n / U[idx][1];
    if (val >= 1000 && idx > 0 && n >= U[idx - 1][1]) { idx -= 1; val = n / U[idx][1]; }   // 1000배 넘으면 다음 단위로 승격 (1,481만 → 1,481만 유지 · 1.2만 → 그대로)
    let txt;
    if (val >= 1000) txt = Math.round(val).toLocaleString('en-US');
    else txt = (Math.round(val * 10) / 10).toFixed(1).replace(/\.0$/, '');
    return (n0 < 0 ? '-' : '') + txt + U[idx][0];
  }
  // 상단 HUD 숫자 — 🆕 v3.7 만 단위 축약 (다이아 13.2만 · 골드 14.8경)
  function fmtHud(n) { return fmtKor(Math.max(0, Math.floor(+n || 0))); }
  function rowVal(key, s) {
    if (key === 'atk') return fmtBig(s.atk);
    if (key === 'hp') return fmtBig(s.maxHp);
    if (key === 'critDmg') return fmtPctInt(s.critMult);
    if (key === 'crit') return fmtPct1(s.crit);
    if (key === 'nebulaDmg') return fmtPctInt(s.nebulaMult);
    return fmtPct1(s.nebula);
  }
  // 🆕 v3.7 SP 체감 곡선 (보고서 9) — 1~100 100% · 101~300 50% · 301~700 25% · 701+ 12.5% 유효 포인트 기준 표시
  function fmtSpVal(v) { const r = Math.round(v * 10) / 10; return (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : r.toFixed(1); }
  const SP_ROW_CFG = {
    stStr: { k: 'str', cur: function (n) { return '공격 +' + fmtSpVal(combat.effSP(n)) + '%'; } },   // ATK +1.0% × 유효 포인트
    stCrit: { k: 'crit', cur: function (n) { const e = combat.effSP(n); return '치명 피해 +' + fmtSpVal(1.5 * e) + '% · 치확 +' + fmtSpVal(Math.min(10, 0.02 * e)) + '%'; } },
    stGold: { k: 'gold', cur: function (n) { const e = combat.effSP(n); return '골드 +' + fmtSpVal(e) + '% · EXP +' + fmtSpVal(Math.min(50, 0.25 * e)) + '%'; } },
  };

  var dgnBadgeReady = false;   // 🏰 v3.5 — 던전 모듈(DGN_ORDER · dg) 초기화 전에 refreshHud 가 먼저 불려도 안전하도록
  function refreshHud() {
    const st = combat.stats();
    refreshSummonLv();
    refreshOfflineBadge();   // 🆕 v2.1: 방치 보상 배지 (대기 중일 때만 · 상태 변화 없으면 DOM 터치 0)
    refreshDgnBtn();         // 🏰 v3.5: 우측 [던전] 버튼 빨간 입장권 배지 (남은 무료 입장권 1장 이상일 때만 · 변화 없으면 DOM 터치 0)

    if (hudCache.gold !== S.gold) {
      elGold.textContent = fmtHud(S.gold);
      if (hudCache.gold !== undefined) {
        elGold.classList.remove('bump'); void elGold.offsetWidth; elGold.classList.add('bump');
      }
      hudCache.gold = S.gold;
    }
    if (hudCache.gems !== S.gems) {
      if (elGem) elGem.textContent = fmtHud(S.gems);
      if (elGem && hudCache.gems !== undefined) {
        elGem.classList.remove('bump'); void elGem.offsetWidth; elGem.classList.add('bump');
      }
      if (elGemPill) elGemPill.classList.toggle('low', S.gems < (window.V2Equip3 ? window.V2Equip3.COST_ONE : 100));
      hudCache.gems = S.gems;
      refreshSummonCards();   // ✨ 소환 4카드 버튼 [can] 상태 (별빛 다이아 보유량 기준)
    }
    if (hudCache.stage !== S.stage) {
      const info = window.V2Combat.stageInfo(S.stage);
      const th = window.V2Renderer.THEMES[window.V2Renderer.themeIndexForStage(S.stage)];
      elStageNum.textContent = String(S.stage);
      elStageHud.classList.toggle('boss', !!info.boss);
      elStageHud.setAttribute('aria-label', (info.boss ? ('스테이지 ' + S.stage + ' 보스') : ('스테이지 ' + S.stage)) + ' · 탭해서 스테이지 이동');
      if (hudCache.theme !== th.key) {
        document.body.dataset.theme = th.key;
        hudCache.theme = th.key;
        Sound.setTheme(th.key);   // 🎵 배경 테마가 바뀌면 BGM 도 같은 테마로 크로스페이드
        // 구역 첫 스테이지(1·11·21·31·41…)에 들어올 때만 테마 라벨 칩을 1.6s 보여 준다
        if (((S.stage - 1) % 10) === 0) showThemeBanner(th);
      }
      if (elGoldMulHint) {
        const gm = window.V2Combat.stageGoldMult(S.stage);
        const nxt = (Math.floor(S.stage / 10) + 1) * 10;
        const nm = window.V2Combat.stageGoldMult(nxt);
        elGoldMulHint.textContent = '골드 ×' + gm.toFixed(1) + ' · ' + nxt + '스테이지 ×' + nm.toFixed(1);
        elGoldMulHint.setAttribute('aria-label', '스테이지 ' + S.stage + ' 골드 배수 ×' + gm.toFixed(1) + ' · 10스테이지마다 0.2배씩 오르고 ' + nxt + '스테이지에서 ×' + nm.toFixed(1));
      }
      hudCache.stage = S.stage;
      hudCache.sk = undefined;
    }
    if (hudCache.sk !== S.stageKills) {
      const need = window.V2Combat.stageNeed(S.stage);
      if (need > 1) {
        const pct = Math.max(0, Math.min(100, Math.round((S.stageKills / need) * 100)));
        elStageFill.style.width = pct + '%';
        elStageCount.textContent = S.stageKills + '/' + need;
        elStageHud.setAttribute('aria-label', '스테이지 ' + S.stage + ' ' + S.stageKills + '/' + need + ' · 탭해서 스테이지 이동');
      }
      hudCache.sk = S.stageKills;
    }
    // 🧹 v3.5 — 요약 바(#statSum) 제거: 요소가 없으면 계산·갱신 모두 건너뛴다 (null 에러 0 · 성장 탭 스탯에서 같은 수치 확인)
    if (elStatSum) {
      const sum = '공격 ' + fmtBig(st.atk) + ' · 치확 ' + fmtPct1(st.crit) + ' · 치피 ' + fmtPctInt(st.critMult) + (st.nebulaUnlocked ? ' · 성운 ' + fmtPct1(st.nebula) + ' ×' + (st.nebulaMult).toFixed(1) : '');
      if (hudCache.sum !== sum) { elStatSum.textContent = sum; hudCache.sum = sum; }
    }

    // ── Lv · EXP 스트립 (Lv.N · XX.X% · 시안 EXP 바 · LEVEL UP!) ──
    // 🆕 v3.2.3 — '자동' 레벨업 제거: 경험치 자동 소모 루프 없음 (레벨업은 LEVEL UP! · 일괄 버튼으로만)
    const needExp = window.V2Combat.expNeed(S.level);
    const expPct = Math.max(0, Math.min(100, (S.exp / needExp) * 100));
    const lvSig = [S.level, S.exp, needExp].join('|');
    if (hudCache.lv !== lvSig) {
      hudCache.lv = lvSig;
      if (elLvNum) elLvNum.textContent = 'Lv.' + S.level;
      // 🛠️ v3.1 — EXP 가 필요치를 넘으면 '100.0%' 로 고정돼 레벨업 안내가 없던 문제: '레벨업 가능!' + 초과분 표시
      // 🛠️ v3.2.4 — 미리보기는 실제 [일괄] 클릭(levelUpMax)과 같은 단계별 expNeed 차감 루프(levelUpMaxPlan)로 계산 → 결과 100% 일치
      const lvPlan = window.V2Combat.levelUpMaxPlan(S.level, S.exp);
      const overN = lvPlan.count;
      const lvReadyNow = overN > 0;
      // 🆕 v3.2.3 — EXP 가 100% 를 넘으면 지저분한 초과 숫자(EXP 150 / 40) 대신 '레벨업 가능!' 중심으로 깔끔하게
      if (elLvPct) { elLvPct.textContent = lvReadyNow ? '레벨업 가능!' : expPct.toFixed(1) + '%'; elLvPct.classList.toggle('ready', lvReadyNow); }
      if (elLvFill) { elLvFill.style.width = expPct.toFixed(1) + '%'; elLvFill.classList.toggle('ready', lvReadyNow); }
      if (elLvBar) elLvBar.classList.toggle('ready', lvReadyNow);
      // 🛠️ v3.2 — 현재 / 필요 EXP 수치를 바 위에 표시 · 🆕 v3.2.3 — 레벨업 가능할 때는 'Lv.N → Lv.N+overN' 만 표시
      if (elLvExpNum) {
        elLvExpNum.textContent = lvReadyNow ? ('Lv.' + S.level + ' → Lv.' + (S.level + overN) + ' 가능!') : ('EXP ' + fmtBig(S.exp) + ' / ' + fmtBig(needExp));
        elLvExpNum.classList.toggle('ready', lvReadyNow);
        elLvExpNum.setAttribute('aria-label', lvReadyNow ? ('레벨업 가능! ' + overN + '레벨 업 가능 (Lv.' + S.level + ' → Lv.' + (S.level + overN) + ')') : ('현재 경험치 ' + fmtBig(S.exp) + ' / 필요 경험치 ' + fmtBig(needExp)));
      }
      if (elLvUp) {
        const ready = S.exp >= needExp;
        elLvUp.classList.toggle('ready', ready);
        elLvUp.setAttribute('aria-disabled', ready ? 'false' : 'true');
        elLvUp.setAttribute('aria-label', '레벨 업 · Lv.' + S.level + ' → Lv.' + (S.level + 1) + (ready ? '' : ' · 경험치 부족'));
      }
      // 🛠️ v3.2 — 일괄 레벨업 버튼 상태
      if (elLvMaxBtn) {
        const readyM = S.exp >= needExp;
        elLvMaxBtn.classList.toggle('ready', readyM);
        elLvMaxBtn.setAttribute('aria-disabled', readyM ? 'false' : 'true');
        elLvMaxBtn.setAttribute('aria-label', readyM ? ('일괄 레벨업 · ' + overN + '레벨 가능') : '일괄 레벨업 · 경험치 부족');
      }
    }

    // 🛠️ v3.1 — SP 보유 가이드 배지 (SP 가 남아 있으면 LEVEL UP! 옆에 'SP N' 배지 · 레벨업 가능하면 맥동)
    if (elSpBadge) {
      const spN = S.sp | 0;
      const spTxt = 'SP ' + spN;
      if (elSpBadge.textContent !== spTxt) elSpBadge.textContent = spTxt;
      elSpBadge.hidden = !(spN > 0);
      elSpBadge.classList.toggle('pulse', spN > 0 && S.exp >= needExp);
    }

    // ── 강화 행 (슬레이어 키우기식) — 공격력 · 치명타 공격력 · 치명타 확률 · 성운의 일격 · 성운의 일격 확률 ──
    //   · 공격력 미리보기 = 3부위 장비 합계(무기 ATK% · 반지 증폭%) + 성장 SP STR 을 실제 stats() 로 계산
    const eqT0 = combat.equipTotals();
    const pct = eqT0.weapon;
    const mods = { heroLv: S.level, stStr: S.st.str, stCrit: S.st.crit, stGold: S.st.gold, hpPct: eqT0.armor, ampPct: eqT0.ring, mastery: S.mastery | 0 };
    for (const row of rows) {
      const key = row.dataset.key;
      const lv = S.lv[key] | 0;
      const u = combat.upState(key);
      const locked = u.locked, maxed = u.maxed;
      let n = 0, cost = 0, can = false;
      if (!locked && !maxed) {
        // 🆕 v3.7 — MAX 삭제 · 선택한 배수(×1 | ×10 | ×100)만큼만 구매
        const remain = u.maxLv != null ? Math.max(0, u.maxLv - lv) : 999;
        n = Math.min(upBulk, remain);
        cost = combat.costMany(key, lv, n);
        can = n > 0 && S.gold >= cost;
      }
      const nlv = { atk: S.lv.atk, hp: S.lv.hp, critDmg: S.lv.critDmg, crit: S.lv.crit, nebulaDmg: S.lv.nebulaDmg, nebula: S.lv.nebula, spd: 0 };
      nlv[key] = lv + (n || 1);
      // 현재값(st)과 '똑같은 공식'(장비 + 성장 SP + 스킬 패시브·버프)으로 다음 레벨을 계산
      //   — 이전엔 맨 stats() 라 치명타 공격력에 성좌의 집념이 빠져 364% → 270% 처럼 역전됐다
      const ns = (typeof combat.statsWithLv === 'function') ? combat.statsWithLv(nlv) : window.V2Combat.stats(nlv, pct, mods);
      const curTxt = rowVal(key, st);
      const nextTxt = locked ? '' : rowVal(key, ns);
      const cntTxt = locked || maxed ? '' : (upBulk > 1 ? ('+' + n) : '');
      const costTxt = locked ? '잠김' : maxed ? 'MAX' : fmtKor(cost);   // 🆕 v3.7 가격 표기 = 10만 미만 쉼표 전체(9,000) · 이상 만/조/경 축약(269조)
      const sig = [lv, locked ? 1 : 0, maxed ? 1 : 0, n, cost, can ? 1 : 0, curTxt, nextTxt, cntTxt, costTxt].join('|');
      if (row._sig === sig) continue;
      row._sig = sig;
      const q = function (sel) { return row.querySelector(sel); };
      q('[data-lv]').textContent = locked ? '🔒' : ('Lv.' + lv);
      q('[data-cur]').textContent = curTxt;
      q('[data-next]').textContent = nextTxt;
      const cntEl = q('[data-cnt]'); cntEl.textContent = cntTxt; cntEl.style.display = cntTxt ? '' : 'none';
      q('[data-cost]').textContent = costTxt;
      row.classList.toggle('locked', locked);
      row.classList.toggle('maxed', maxed);
      row.classList.toggle('can', can);
      const nm = row.querySelector('.up-name') ? row.querySelector('.up-name').textContent : key;
      row.setAttribute('aria-label', locked ? (nm + ' · 치명타 확률 100.0% 달성 시 해금')
        : maxed ? (nm + ' · 최대 달성')
        : (nm + ' 강화 · Lv.' + lv + ' → ' + nextTxt + ' (' + n + '레벨) · 골드 ' + fmtKor(cost)));
    }

    // ── 성장(SP) 탭 — 보유 SP · 탭 점 배지 · SP 초기화 상태 ──
    const spSum = (S.st.str | 0) + (S.st.crit | 0) + (S.st.gold | 0);
    // 🆕 v2.5 — 승급(전직) 도전 가능 여부는 S.stage·S.promoTier 로 바뀌는데 이전 서명엔 빠져 있었다
    //   → STAGE 15 도달 시 점이 안 켜지고(누락), 승급 성공 후에도 점이 남는(유령) 문제 수정
    // promo-open: 도전은 스테이지 무관 상시 가능. 점은 '권장 CP 도달 = 지금 도전 추천'일 때만 켠다 (상시 점등 방지).
    const spPromoNow = promoReady();
    const spSig = [S.sp, S.st.str, S.st.crit, S.st.gold, spPromoNow ? 1 : 0].join('|');
    if (hudCache.sp !== spSig) {
      hudCache.sp = spSig;
      if (elSpNum) elSpNum.textContent = String(S.sp);
      if (elSpDot) elSpDot.hidden = !(S.sp > 0 || spPromoNow);   // SP 또는 승급 권장 CP 도달 표시
      if (elSpReset) elSpReset.classList.toggle('has', spSum > 0);
    }
    for (const row of spRows) {
      const key = row.dataset.key;
      const cfg = SP_ROW_CFG[key];
      if (!cfg) continue;
      const pts = S.st[cfg.k] | 0;
      const can = S.sp > 0;
      const curTxt = cfg.cur(pts), nextTxt = cfg.cur(pts + 1);
      const sig = [pts, can ? 1 : 0].join('|');
      if (row._sig === sig) continue;
      row._sig = sig;
      row.querySelector('[data-lv]').textContent = 'Lv.' + pts;
      row.querySelector('[data-cur]').textContent = curTxt;
      row.querySelector('[data-next]').textContent = nextTxt;
      row.classList.toggle('can', can);
      const nm = row.querySelector('.up-name').textContent;
      row.setAttribute('aria-label', nm + ' · Lv.' + pts + ' → ' + nextTxt + (can ? ' · SP 1' : ' · SP 부족'));
    }

    // 성장 탭 최대 HP — 방어구 HP% × 반지 증폭% 가 곱해진 실제 maxHp (장비 강화/장착 시 바로 오른다)
    const hpSig = String(st.maxHp);
    if (hudCache.hp !== hpSig) { hudCache.hp = hpSig; if (elHpNum) elHpNum.textContent = fmtNum(st.maxHp); }

    // 장비 드로어가 열려 있으면 소환 버튼 .can 과 카드 상태를 다이아·보유·장착·골드·✨ 별빛 가루 변화에 맞춰 갱신
    if (eqOpen) {
      const sig = (S.gems >= V2Equip3.COST_ONE ? 1 : 0) + '' + (S.gems >= V2Equip3.COST_FIVE ? 1 : 0) + '|' + (S.gold >= 0 ? 1 : 0) + '|' + S.dust + '|' + eqSig();
      if (hudCache.eq !== sig) { hudCache.eq = sig; refreshEq(); }
      if (eqd.open) {
        const dsig = eqSig() + '|' + S.gold + '|' + S.dust + '|' + eqd.tab + '|' + eqd.id;
        if (hudCache.eqd !== dsig) { hudCache.eqd = dsig; refreshEquipDetail(); }
      }
    }

    if (hudCache.gender !== S.gender) {
      if (elGender) elGender.classList.toggle('female', S.gender === 'female');   // 구 상단 남/여 토글은 프로필 팝업(#stMale/#stFemale)으로 이동 — 요소가 없으면 스킵
      hudCache.gender = S.gender;
    }

    // ── 스킬 슬롯: 6칸 아이콘(장착 등급) + 쿨타임 스윕 + 남은 초 + 버프 발동 상태 ──
    refreshSkillBar();
    refreshBuffChips();    // ⚔️⚡ 버프 HUD 칩 (발동 중인 것만 남은 초·줄어드는 바)
    if (document.body.dataset.tab === 'skill') {
      const sig10 = S.skills.slots.join(',') + '|' + S.skills.activePreset + '|' + Object.keys(S.skills.owned).map(function (k) { return k + ':' + S.skills.owned[k]; }).join(',');
      if (hudCache.s10sig !== sig10) { hudCache.s10sig = sig10; refreshSkillGrid(); }
    }
    if (hudCache.auto !== !!S.auto) {
      hudCache.auto = !!S.auto;
      if (elAuto) {
        elAuto.classList.toggle('on', !!S.auto);
        elAuto.setAttribute('aria-pressed', S.auto ? 'true' : 'false');
      }
    }

    // ── 보스 HUD: 보스가 살아 있을 때만 (걸어오는 중~전투 중) ──
    //    ✨ 2026-12-28: 등장 연출(WARNING! · boss-intro) 중에는 잠시 숨기고, 연출이 끝나고 교전이 시작될 때 페이드인
    const mon = S.monster;
    const introOn = !!(elGolemWarn && elGolemWarn.classList.contains('show'));
    const bossAlive = !!(mon && mon.boss && mon.state !== 'dying');
    // ✨ 2026-12-29 성소 통합 슬림 HUD — 성소 전투 중에는 #bossHud 를 띄우지 않고 #dungeonHud 한 장에 골렘 HP 바까지 합친다
    const dustSlim = !!(S.dungeon && S.dungeon.on && S.dungeon.kind === 'dust');
    const bossOn = bossAlive && !introOn && !dustSlim;
    if (hudCache.bossOn !== bossOn) {
      hudCache.bossOn = bossOn;
      elBoss.classList.toggle('on', bossOn);
      elBoss.setAttribute('aria-hidden', bossOn ? 'false' : 'true');
      document.body.classList.toggle('dgn-boss', !!(bossOn && ((S.dungeon && S.dungeon.on) || (S.promo && S.promo.on))));   // 던전·승급 시험 보스 바 아래로 버프 칩·배너를 비켜 둔다
    }
    // ☀️🌙⭐ 보스 속성 배지 — 메인 보스(슬라임 킹·늑대 왕·해골 기사·드래곤) · 승급 보스 · 보스 러시 · 성소 골렘(15초 변신)
    //   🐉📐 1.0.1: 등장 연출(boss-intro) 중에도 숨은 BOSS HP 바의 이름·속성 배지를 미리 채워 둔다
    //     — 빈 이름일 때는 바 높이가 53px, 이름·배지가 채워지면 64px → fitBossScale 이 연출 중 잰 하단과 전투 하단이 달라지던 것 방지
    //     — 성소 골렘 클램프가 연출·전투에서 한 스케일로 유지되고, 바는 연출 뒤 페이드인될 때 내용이 이미 맞다
    const belem = bossAlive ? ((mon.elem || (mon.def && mon.def.elem)) || null) : null;
    if (bossAlive) {
      const bname = mon.name + '|' + mon.id + '|' + (belem || '');   // ✨ 구간 돌파·15초 변신으로 이름/속성이 바뀌면 즉시 갱신
      if (hudCache.bossId !== bname) {
        elBossName.textContent = mon.name; hudCache.bossId = bname;
        if (elBossElem) {
          const bsrc = belem ? (ELEM_ICONS[belem] || '') : '';
          if (bsrc) { if (elBossElem.getAttribute('src') !== bsrc) elBossElem.src = bsrc; elBossElem.hidden = false; elBossElem.dataset.elem = belem; elBossElem.alt = (ELEM.NAME[belem] || '') + ' 속성'; }
          else { elBossElem.hidden = true; elBossElem.removeAttribute('src'); delete elBossElem.dataset.elem; elBossElem.alt = ''; }
        }
      }
    }
    if (bossOn) {
      const pct = Math.max(0, Math.min(100, Math.round((mon.hp / mon.maxHp) * 1000) / 10));
      // 🆕 v3.2.4 — 보스 HP 바: 현재/최대 수치 + 남은 % 를 함께 (예: 1.23M / 3.70M (33%))
      const bossHpTxt = fmtHp(mon.hp) + ' / ' + fmtHp(mon.maxHp) + ' (' + Math.round(pct) + '%)';
      if (hudCache.bossPct !== pct) { elBossFill.style.width = pct + '%'; hudCache.bossPct = pct; }
      if (hudCache.bossHpTxt !== bossHpTxt) { if (elBossPct) elBossPct.textContent = bossHpTxt; hudCache.bossHpTxt = bossHpTxt; }
      elBoss.setAttribute('aria-label', (belem ? ((ELEM.NAME[belem] || '') + ' 속성 · ') : '') + mon.name + ' 체력 ' + bossHpTxt);
      // ⏱ 스테이지 보스 30.0초 제한 — 메인 스테이지 보스(bossTimed)만 · WARNING 걸어오기(ap.on) 중 wait 정지 · 10.0초 이하 warn(붉은 맥박)
      if (elBossTimer) {
        if (mon.bossTimed && mon.bossT != null) {
          const bt = Math.max(0, mon.bossT), r1 = Math.round(bt * 10) / 10;
          const wait = !!(mon.ap && mon.ap.on);
          const warn = !wait && r1 <= 10.0;
          const txt = (r1 < 10 ? '0' : '') + r1.toFixed(1);
          if (hudCache.bossTimerTxt !== txt) { if (elBossTimerTxt) elBossTimerTxt.textContent = txt; hudCache.bossTimerTxt = txt; }
          const cls = wait ? 1 : warn ? 2 : 0;
          if (hudCache.bossTimerCls !== cls) {
            hudCache.bossTimerCls = cls;
            elBossTimer.classList.toggle('wait', wait);
            elBossTimer.classList.toggle('warn', warn);
          }
          if (hudCache.bossTimerShown !== true) { elBossTimer.hidden = false; elBossTimer.setAttribute('aria-hidden', 'false'); if (elBossDeathHint) elBossDeathHint.hidden = false; hudCache.bossTimerShown = true; }
          const tAria = '보스 남은 시간 ' + r1.toFixed(1) + '초' + (wait ? ' · 등장 대기' : '');
          if (hudCache.bossTimerAria !== tAria) { elBossTimer.setAttribute('aria-label', tAria); hudCache.bossTimerAria = tAria; }
        } else if (hudCache.bossTimerShown !== false) {
          hudCache.bossTimerShown = false; hudCache.bossTimerTxt = ''; hudCache.bossTimerCls = -1; hudCache.bossTimerAria = '';
          elBossTimer.hidden = true; elBossTimer.classList.remove('wait', 'warn'); elBossTimer.setAttribute('aria-hidden', 'true'); if (elBossDeathHint) elBossDeathHint.hidden = true;
        }
      }
    } else if (elBossTimer && hudCache.bossTimerShown !== false) {
      hudCache.bossTimerShown = false; hudCache.bossTimerTxt = ''; hudCache.bossTimerCls = -1; hudCache.bossTimerAria = '';
      elBossTimer.hidden = true; elBossTimer.classList.remove('wait', 'warn'); elBossTimer.setAttribute('aria-hidden', 'true'); if (elBossDeathHint) elBossDeathHint.hidden = true;
    }
    // ⚔ [보스 도전] — ⏱ 시간 초과 · 💀 사망(보스층) 뒤 열린 보스 게이트가 있을 때만 (열쇠·재화 소모 0)
    const gate = S.bossGate || null;
    const gateSig = gate ? (gate.stage + '|' + gate.from) : '';
    if (hudCache.bossGate !== gateSig) {
      hudCache.bossGate = gateSig;
      if (elBossRetry) {
        elBossRetry.hidden = !gate;
        elBossRetry.setAttribute('aria-hidden', gate ? 'false' : 'true');
        if (gate) {
          if (elBossRetryStage) elBossRetryStage.textContent = 'STAGE ' + gate.stage;
          elBossRetry.setAttribute('aria-label', '보스 도전 · STAGE ' + gate.stage + ' 다시 도전 (열쇠·재화 소모 0)');
        }
      }
    }
    refreshMissionBadge();   // 📋 받을 보상 개수 배지 (변경 번호가 바뀔 때만 목록 계산)
    refreshDungeonHud();     // 🏰 던전 진행 중이면 남은 시간 게이지·진행 상황 (변경 시에만 DOM 갱신)
    refreshPromotion();      // 👑 성장 탭 승급 카드 (현재 티어 배지 · 다음 티어/권장 CP · [승급 도전]) — 변경 시에만 DOM
    refreshPromotionHud();   // 👑 승급 시험 진행 중이면 상단 바 · 진행 패널 (변경 시에만 DOM)
    refreshMiniProfile();    // 👑 왼쪽 상단 미니 프로필 (Lv · 승급 티어 · 닉네임 · 초상화 — 변경 시에만 DOM)
    refreshAdScrollHud();    // 📜 광고 버프 스크롤 진입 버튼 배지·3색 도트 · 팝업 카운트다운 (1초 단위 갱신)
    if (statsOpen) renderStats(false);   // 📊 종합 능력치 팝업이 열려 있으면 실시간 변경 반영 (변경 시에만 DOM)
    refreshGuideBar();   // 🧭 v2.5: 초보자 가이드 1줄 바 — 맨 끝에서 판정 (보스 HUD·테마 배너·클리어 리본 class 가 이번 프레임에 갱신된 뒤라 1프레임 지연 0)
    toastTick();         // 🆕 v3.2.3 — 토스트 레인 (겹침 0 · 떠 있는 토스트가 있을 때만 기준선 재계산)
  }

  function refreshAudioState() { return Sound.stats ? Sound.stats() : null; }

  function refreshSound() {
    // ⚙️ 설정 팝업 사운드 UI 동기화 — 구 상단 음소거·BGM 버튼은 설정 팝업의 슬라이더·토글로 이동
    syncSettingsAudioUi();
  }

  // ── 스테이지 클리어 💎 드립 토스트 (+10 / 보스 +50) ──
  let gemGainTimer = 0;
  function showGemGain(n, boss) {
    if (!elGemGain || !n) return;
    if (elGemGainNum) elGemGainNum.textContent = '+' + n;
    elGemGain.classList.toggle('boss', !!boss);
    elGemGain.classList.remove('show'); void elGemGain.offsetWidth; elGemGain.classList.add('show');
    elGemGain.setAttribute('aria-hidden', 'false');
    layoutToasts();
    clearTimeout(gemGainTimer);
    gemGainTimer = setTimeout(function () { elGemGain.classList.remove('show'); elGemGain.setAttribute('aria-hidden', 'true'); layoutToasts(); }, 1500);
  }
  function showBanner(text, kind, ms) {
    elBanner.textContent = text;
    elBanner.classList.toggle('boss', kind === 'boss');
    elBanner.classList.toggle('death', kind === 'death');
    elBanner.classList.toggle('warn', kind === 'warn');
    elBanner.classList.add('show');
    layoutToasts();
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { elBanner.classList.remove('show'); layoutToasts(); }, ms || 1100);
  }
  // ═══ 🆕 v3.2.3 — 토스트 레인: 화면 위 토스트(보스 실패 카드 · 💎 획득 · 배너 · 드랍 토스트)가 절대 겹치지 않게 세로로 쌓는다 ═══
  //  · 아래 기준선(86px)에서 시작하되, 지금 떠 있는 [보스 도전 버튼 · 초보자 가이드 바 · 보스 HUD · WARNING 띠 · 테마 배너 · 던전 HUD · 버프 칩]의
  //    가장 아래 끝보다 아래에서 5px 간격으로 차례로 쌓는다 · 하나가 꺼지면 나머지가 바로 당겨진다 · 던전 안에서는 기존 CSS 대역 유지
  const elToastProbe = document.getElementById('toastTopProbe');
  let toastSig = '';
  function toastVisibleList() {
    const out = [];
    const hint = document.getElementById('bossFailHint');
    if (hint && hint.classList.contains('on')) out.push(hint);
    if (elGemGain && elGemGain.classList.contains('show')) out.push(elGemGain);
    if (elBanner && elBanner.classList.contains('show')) out.push(elBanner);
    if (elDropToast && elDropToast.classList.contains('on')) out.push(elDropToast);
    return out;
  }
  function toastChipAnchorOn() {
    if (!elBuffChips) return false;
    const cs = getComputedStyle(elBuffChips);
    return cs.display !== 'none' && !!elBuffChips.querySelector('.buff-chip.on');
  }
  function toastChipBoxes() {
    // 버프 칩 박스 — 등장/퇴장 scale·translate 변형을 무시한 '최종 크기' 박스(레이아웃 기준)로 잡는다
    const out = [];
    if (!elBuffChips) return out;
    const cr = elBuffChips.getBoundingClientRect();
    const kids = elBuffChips.querySelectorAll('.buff-chip.on');
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i];
      const l = cr.left + k.offsetLeft, t = cr.top + k.offsetTop;
      out.push({ l: l, r: l + k.offsetWidth, t: t, b: t + k.offsetHeight });
    }
    return out;
  }
  function toastGuideOn() { return (typeof elGuideBar !== 'undefined') && elGuideBar && !elGuideBar.hidden; }
  function toastAnchors() {
    const out = [];
    const push = function (el, on) {
      if (!el || !on) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push({ l: r.left, r: r.right, t: r.top, b: r.bottom });
    };
    push(elBossRetry, elBossRetry && !elBossRetry.hidden);
    push(elGuideBar, toastGuideOn());
    push(elBoss, elBoss && elBoss.classList.contains('on'));
    push(elGolemWarn, elGolemWarn && elGolemWarn.classList.contains('show'));
    push(elThemeBanner, elThemeBanner && elThemeBanner.classList.contains('show'));
    push(elDgh, elDgh && elDgh.getAttribute('aria-hidden') === 'false');
    if (toastChipAnchorOn()) { const cb = toastChipBoxes(); for (let i = 0; i < cb.length; i++) out.push(cb[i]); }
    return out;
  }
  function toastAnchorSig() {
    return [elBossRetry && !elBossRetry.hidden ? 1 : 0, toastGuideOn() ? 1 : 0, elBoss && elBoss.classList.contains('on') ? 1 : 0,
      elGolemWarn && elGolemWarn.classList.contains('show') ? 1 : 0, elThemeBanner && elThemeBanner.classList.contains('show') ? 1 : 0,
      elDgh && elDgh.getAttribute('aria-hidden') === 'false' ? 1 : 0, toastChipAnchorOn() ? 1 : 0, document.body.classList.contains('in-dungeon') ? 1 : 0].join('');
  }
  function layoutToasts() {
    const shown = toastVisibleList();
    const inDungeon = document.body.classList.contains('in-dungeon');
    if (!shown.length || inDungeon) {
      const all = [document.getElementById('bossFailHint'), elGemGain, elBanner, elDropToast];
      for (let i = 0; i < all.length; i++) if (all[i] && all[i].style.top) all[i].style.top = '';
      toastSig = '';
      return;
    }
    const baseY = elToastProbe ? Math.round(elToastProbe.getBoundingClientRect().top) : 86;
    // 장애물 = 지금 떠 있는 HUD/칩 + 먼저 자리를 잡은 토스트 — 가로로 겹치는 장애물만 피해 아래로 내려 놓는다
    const obstacles = toastAnchors();   // [{l,r,t,b}] 장애물 박스
    for (let i = 0; i < shown.length; i++) {
      const el = shown[i];
      const w = el.offsetWidth || el.getBoundingClientRect().width;
      const h = el.offsetHeight || el.getBoundingClientRect().height || 24;   // 변형(scale) 애니메이션과 무관한 실제 박스 크기
      // 가로 위치: left 50% · translateX(-50%) 가 기본 — 화면 가로 중앙 기준 박스
      const cx = (window.innerWidth >= 560 ? 480 : window.innerWidth) / 2;   // v3.3 PC 컬럼 기준
      const L = cx - w / 2, R = cx + w / 2;
      let y = baseY;
      for (let pass = 0; pass < 8; pass++) {
        let moved = false;
        for (let j = 0; j < obstacles.length; j++) {
          const o = obstacles[j];
          if (o.r <= L + 0.5 || o.l >= R - 0.5) continue;           // 가로로 안 겹침
          if (y + h <= o.t + 0.5 || y >= o.b - 0.5) continue;        // 세로로 안 겹침
          y = Math.ceil(o.b) + 4; moved = true;
        }
        if (!moved) break;
      }
      el.style.top = y + 'px';
      obstacles.push({ l: L, r: R, t: y, b: y + h });
    }
    toastSig = toastAnchorSig() + '|' + shown.length;
  }
  // refreshHud 끝에서 매 프레임 호출 — 떠 있는 토스트가 있을 때만 기준선(버프 칩 등) 변화를 감지해 다시 쌓는다
  function toastTick() {
    if (!toastVisibleList().length) { if (toastSig) layoutToasts(); return; }
    if (toastAnchorSig() !== String(toastSig).split('|')[0]) layoutToasts();
  }
  // ── ✨ 별빛 가루 성소 등장 컷신 — WARNING! 경고 띠 (보스 이름 병기 · 점멸/슬라이드) ──
  function showGolemWarn(e) {
    if (!elGolemWarn) return;
    if (elGwGlyph) elGwGlyph.textContent = (e && e.glyph) || '☀️';
    if (elGwName) elGwName.textContent = (e && e.name) || '태양의 별빛 수호자';
    elGolemWarn.classList.remove('show'); void elGolemWarn.offsetWidth;
    elGolemWarn.classList.add('show');
    elGolemWarn.setAttribute('aria-hidden', 'false');
    // ✨ 2026-12-28 등장 연출(boss-intro) — WARNING! 이 떠 있는 동안 하단 스킬 퀵슬롯·버프 칩을 아래로 숨기고(전장 전체를 보스에게 양보)
    document.body.classList.add('boss-intro');
  }
  function hideGolemWarn() {
    if (!elGolemWarn) return;
    elGolemWarn.classList.remove('show');
    elGolemWarn.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('boss-intro');   // 교전 시작(도착) → 퀵슬롯·BOSS HP 바가 부드럽게 복귀
  }
  // ── 배경 테마 라벨 칩 — 새 10스테이지 구역(1·11·21·31·41층…)에 들어올 때 1.6s 만 살짝 (HUD 는 그대로) ──
  let themeBannerTimer = 0;
  function showThemeBanner(th) {
    if (!elThemeBanner || !th) return;
    elThemeBanner.textContent = th.label;
    elThemeBanner.dataset.theme = th.key;
    elThemeBanner.classList.remove('show');
    void elThemeBanner.offsetWidth;
    elThemeBanner.classList.add('show');
    elThemeBanner.setAttribute('aria-hidden', 'false');
    clearTimeout(themeBannerTimer);
    themeBannerTimer = setTimeout(function () {
      elThemeBanner.classList.remove('show');
      elThemeBanner.setAttribute('aria-hidden', 'true');
    }, 1650);
  }

  // ───────── 스킬 바 갱신 (통합 6슬롯 — 공용 쿨타임 · 버프 발동 상태) ─────────
  function refreshSkillBar() {
    if (!S10 || !s10Slots.length) return;
    for (let i = 0; i < s10Slots.length; i++) {
      const sl = s10Slots[i];
      const id = S.skills.slots[i] || null;
      const it = id ? S10.byId(id) : null;
      if (sl.id !== id) {
        sl.id = id; sl.sig = '';
        sl.btn.dataset.skill = id || '';
        sl.btn.dataset.grade = it ? String(it.grade) : '0';
        sl.btn.dataset.family = it ? it.family : '';
        sl.btn.dataset.role = it ? it.role : '';
        sl.btn.style.setProperty('--tc', it ? S10.gradeInfo(it.grade).col : '#8f92cc');
        sl.btn.style.setProperty('--tg', it ? S10.gradeInfo(it.grade).glow : 'transparent');
        if (sl.rank) sl.rank.textContent = it ? String(it.grade) : '';
        if (sl.name) sl.name.textContent = it ? it.familyName : '';   // v3.7.2 — 도크 이름 줄은 삭제(요소 없음) · 이름은 aria-label/title 에 남는다
        sl.btn.title = it ? (it.familyName + ' · ' + it.fullName) : '';
        sl.btn.classList.toggle('empty', !it);
        sl.btn.classList.toggle('passive-slot', !!(it && (it.role === 'buff' || it.role === 'passive')));
        if (sl.pass) sl.pass.textContent = it ? (it.role === 'buff' ? '∞' : (it.role === 'passive' ? '✦' : (it.role === 'special' ? '⏳' : ''))) : '';
        paintSlotIcon(sl, id);
        if (sl.elemImg) {
          const e = (it && it.elem && ELEM_ICONS[it.elem]) ? it.elem : null;
          if (e) { if (sl.elemImg.getAttribute('src') !== ELEM_ICONS[e]) sl.elemImg.src = ELEM_ICONS[e]; sl.elemImg.hidden = false; sl.elemImg.dataset.elem = e; }
          else { sl.elemImg.hidden = true; sl.elemImg.removeAttribute('src'); delete sl.elemImg.dataset.elem; }
        }
        sl.btn.setAttribute('aria-label', it ? (it.fullName + ' · ' + it.roleName + (it.s27 ? ' · ' + it.elemName + ' · ' + s27KindLong(it.trigger) : '') + (it.hits && it.family === 'galaxy_rush' ? ' · ' + it.hits + '연타' : '') + (it.s27 && it.trigger === 'HIT' ? ' · 평타 ' + it.hitNeed + '회마다 자동 발동' : (it.cd ? ' · 쿨타임 ' + it.cd + '초' : '')) + ' · 등급 ' + it.gradeName) : '빈 스킬 슬롯');
        // 🆕 v3.8 — HIT/CD/버프/패시브 소형 배지 + 신규 27종 속성 색 링
        if (sl.kind) {
          const k = it && it.s27 ? s27KindText(it.trigger) : '';
          if (sl.kind.textContent !== k) sl.kind.textContent = k;
          sl.kind.hidden = !k;
          if (k) { sl.kind.dataset.kind = it.trigger; sl.kind.dataset.e = it.elemKey || ''; } else { delete sl.kind.dataset.kind; delete sl.kind.dataset.e; }
        }
        if (it && it.s27 && it.color) sl.btn.style.setProperty('--e27', it.color); else sl.btn.style.removeProperty('--e27');
        sl.btn.classList.toggle('s27', !!(it && it.s27));
        sl.btn.classList.toggle('hit-skill', !!(it && it.s27 && it.trigger === 'HIT'));
      }
      if (!it) {
        if (sl.sig !== 'empty') { sl.sig = 'empty'; sl.btn.classList.remove('ready', 'cooling', 'casting', 'hit-ready'); sl.btn.style.setProperty('--p', '0'); if (sl.sec) sl.sec.textContent = ''; }
        continue;
      }
      // 🆕 v3.8 — 신규 27종: HIT(평타 누적 H 잔여/필요) · BUFF_CD/PASSIVE(활성 상태) · CD/MYTHIC_CD는 아래 공용 쿨타임 카운트다운
      if (it.s27) {
        const rt27 = S.s27 || {};
        if (it.trigger === 'HIT') {
          const need = it.hitNeed || 1, ch = Math.max(0, Math.min(need, (rt27.charge && rt27.charge[id]) | 0)), rdy = ch >= need;
          const casting = !!(S.skill && S.skill.id === id);
          const txt = rdy ? 'HIT!' : (ch + '/' + need);
          const sig = 'h|' + ch + '|' + (rdy ? 1 : 0) + '|' + (casting ? 1 : 0);
          if (sl.sig === sig) continue;
          sl.sig = sig;
          sl.btn.style.setProperty('--p', (rdy ? 1 : ch / need).toFixed(3));
          sl.btn.classList.toggle('ready', rdy);
          sl.btn.classList.toggle('cooling', !rdy);
          sl.btn.classList.toggle('casting', casting);
          sl.btn.classList.toggle('hit-ready', rdy);
          if (sl.sec) sl.sec.textContent = txt;
          continue;
        }
        if (it.trigger === 'BUFF_CD' || it.trigger === 'PASSIVE') {
          const bt = it.trigger === 'BUFF_CD' ? ((rt27.buffs && rt27.buffs[id]) || null) : null;
          const on = it.trigger === 'PASSIVE' || !!(bt && bt.active);
          const sig = 's|' + (on ? 'on' : 'off') + '|' + (bt ? Math.ceil(bt.left || 0) : '');
          if (sl.sig === sig) continue;
          sl.sig = sig;
          sl.btn.style.setProperty('--p', '0');
          sl.btn.classList.toggle('ready', on);
          sl.btn.classList.toggle('cooling', !on);
          sl.btn.classList.toggle('casting', false);
          sl.btn.classList.remove('hit-ready');
          if (sl.sec) sl.sec.textContent = '';
          continue;
        }
        sl.btn.classList.remove('hit-ready');   // CD · MYTHIC_CD → 아래 공용 카운트다운
      }
      if (!it.s27 && (it.role === 'buff' || it.role === 'passive')) {
        const pb = it.role === 'buff' ? (S.pb[it.fam] || null) : null;
        const on = it.role === 'passive' || !!(pb && pb.active);
        const sig = (on ? 'on' : 'off') + '|' + (pb ? Math.ceil(pb.left || 0) : '');
        if (sl.sig === sig) continue;
        sl.sig = sig;
        sl.btn.style.setProperty('--p', '0');
        sl.btn.classList.toggle('ready', on);
        sl.btn.classList.toggle('cooling', !on);
        sl.btn.classList.toggle('casting', false);
        // 🆕 v3.2.3 — 도크 'ON' 표시 제거: 버프 아이콘 위에 글자를 띄우지 않는다 (활성 상태는 ready/cooling 색·발광으로만)
        if (sl.sec) sl.sec.textContent = '';
        continue;
      }
      const cfg = window.V2Combat.CFG.SKILLS[id];
      if (!cfg) continue;
      const cdv = S.cd[id] || 0;
      const casting = !!(S.skill && S.skill.id === id);
      const p = cdv > 0 ? Math.max(0, Math.min(1, cdv / cfg.cd)) : 0;
      const secTxt = cdv > 0.0001 ? cdv.toFixed(1) : '';
      const sig = p.toFixed(3) + '|' + secTxt + '|' + (cdv <= 0 ? 1 : 0) + '|' + (casting ? 1 : 0);
      if (sl.sig === sig) continue;
      sl.sig = sig;
      sl.btn.style.setProperty('--p', p.toFixed(3));
      sl.btn.classList.toggle('ready', cdv <= 0);
      sl.btn.classList.toggle('cooling', cdv > 0);
      sl.btn.classList.toggle('casting', casting);
      sl.btn.classList.remove('hit-ready');
      if (sl.sec) sl.sec.textContent = secTxt;
    }
  }

  // ───────── 통합 스킬 탭 — 프리셋 1|2|3 · 장착 6슬롯 · 10종 카드(탭=장착/해제) · 합성 · 소환 ─────────
  // 🖼️ v3.7.2 — 스킬 아이콘 '가득 차게' 보정 (원본 PNG 는 그대로 · 투명 여백 bbox 를 읽어 중심 정렬 + 확대)
  //   · 96×96 도트의 실제 그림은 가운데 44~66% 만 차지 → 남는 투명 여백만큼 scale(--zk) 로 키워 프레임의 ~84% 를 채운다
  //   · 결과는 src 별 캐시 (17계열 + 은하 쇄도 6등급) · 측정 전엔 기본 배율 1.5 (최대 66%×1.5=99% 라 잘림 0)
  const skIconFitCache = {};
  const SK_ICON_FILL = 0.84;   // 프레임 안에서 보이는 그림의 최대 변 목표 비율
  function skIconFitApply(img, fit) {
    if (!img) return;
    img.style.setProperty('--zk', fit.k.toFixed(3));
    img.style.setProperty('--tx', ((0.5 - fit.cx) * 100).toFixed(2) + '%');
    img.style.setProperty('--ty', ((0.5 - fit.cy) * 100).toFixed(2) + '%');
  }
  function fitSkillIcon(img, key) {
    if (!img) return;
    if (!key) { delete img.dataset.fitkey; img.style.removeProperty('--zk'); img.style.removeProperty('--tx'); img.style.removeProperty('--ty'); return; }
    img.dataset.fitkey = key;
    const hit = skIconFitCache[key];
    if (hit) { skIconFitApply(img, hit); return; }
    skIconFitCache[key] = { k: 1.5, cx: 0.5, cy: 0.5 };
    skIconFitApply(img, skIconFitCache[key]);
    try {
      const url = (window.__V2PACK && window.__V2PACK[key]) || key;
      const probe = new Image();
      probe.onload = function () {
        const fit = { k: 1.5, cx: 0.5, cy: 0.5 };
        try {
          const W = probe.naturalWidth || 64, H = probe.naturalHeight || 64;
          const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
          const cx2 = cv.getContext('2d', { willReadFrequently: true });
          cx2.drawImage(probe, 0, 0);
          const d = cx2.getImageData(0, 0, W, H).data;
          let x0 = W, y0 = H, x1 = -1, y1 = -1;
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            if (d[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
          if (x1 >= x0 && y1 >= y0) {
            const bw = (x1 - x0 + 1) / W, bh = (y1 - y0 + 1) / H;
            fit.k = Math.max(1, Math.min(2.6, SK_ICON_FILL / Math.max(bw, bh)));
            fit.cx = (x0 + x1 + 1) / 2 / W; fit.cy = (y0 + y1 + 1) / 2 / H;
          }
        } catch (e) { /* noop */ }
        skIconFitCache[key] = fit;
        try {
          document.querySelectorAll('#s10Grid img, #s10Load img, #skillSlots .sk-ico').forEach(function (im) { if (im.dataset.fitkey === key) skIconFitApply(im, fit); });
        } catch (e) { /* noop */ }
      };
      probe.src = url;
    } catch (e) { /* noop */ }
  }
  function buildSkillGrid() {
    if (!elS10Grid || !S10) return;
    elS10Grid.innerHTML = '';
    s10Cards.length = 0;
    S10.FAMILIES.forEach(function (fam) {
      const cell = document.createElement('div');
      cell.className = 's10-card'; cell.dataset.family = fam.id; cell.dataset.role = fam.role;
      cell.setAttribute('role', 'button'); cell.tabIndex = 0;
      const img = document.createElement('img'); img.src = fam.icon; img.alt = ''; img.draggable = false;
      const eqb = document.createElement('i'); eqb.className = 'sk-eqbadge'; eqb.textContent = '장착';
      // ☀️🌙⭐ 속성 배지 — 카드 오른쪽 위 모서리 (ZIP(12) 실제 64px 도트 아이콘)
      const elb = document.createElement('img'); elb.className = 's10-elem'; elb.alt = ''; elb.draggable = false; elb.setAttribute('aria-hidden', 'true');
      if (fam.elem && ELEM_ICONS[fam.elem]) elb.src = ELEM_ICONS[fam.elem];
      elb.dataset.elem = fam.elem || '';
      const role = document.createElement('i'); role.className = 's10-role r-' + fam.role; role.textContent = fam.roleName;   // v3.5.1 카드에서는 숨김(CSS) · aria-label 에 유지
      const nm = document.createElement('b'); nm.className = 's10-name'; nm.textContent = fam.name;
      // 🆕 v3.5.1 — 슬레이어 키우기식 게이지 바: 아이콘 바로 아래 얇은 진행 바 + 숫자 (레벨업·합성 가능 시 민트 강조)
      const gauge = document.createElement('span'); gauge.className = 's10-gauge';
      const gfill = document.createElement('i'); gfill.className = 's10-gfill'; gauge.appendChild(gfill);
      const gtxt = document.createElement('span'); gtxt.className = 's10-gtxt'; gauge.appendChild(gtxt);
      const mg = document.createElement('button'); mg.type = 'button'; mg.className = 'sk-merge'; mg.textContent = '합성'; mg.setAttribute('aria-label', '합성 가능');
      mg.addEventListener('click', function (ev) { ev.stopPropagation(); onSkillMerge(fam.id); });
      cell.addEventListener('click', function () {
        if (swap.on) { exitSwapMode('card'); Sound.ui(); openSkillDetail(fam.id); return; }   // 다른 스킬 카드 탭 = 교체 모드 해제 후 그 카드 상세
        Sound.ui(); openSkillDetail(fam.id);
      });
      cell.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (swap.on) exitSwapMode('card'); Sound.ui(); openSkillDetail(fam.id); } });
      const frm = document.createElement('span'); frm.className = 's10-frm'; frm.appendChild(img);   // v3.7.2 — 흰 테두리 프레임(span) 안에 아이콘(img)을 넣어 카드 프레임과 분리 (아이콘만 확대·클리핑)
      // 🆕 v3.8 — 신규 27종 카드 배지: 아이콘 프레임 안 왼쪽 아래 [HIT/CD/버프/패시브] · 오른쪽 아래 [화염/서리/번개/별빛]
      const kind = document.createElement('i'); kind.className = 's10-kind'; kind.setAttribute('aria-hidden', 'true');
      const eltag = document.createElement('i'); eltag.className = 's10-eltag'; eltag.setAttribute('aria-hidden', 'true');
      if (fam.s27) { kind.textContent = s27KindText(fam.trigger); kind.dataset.kind = fam.trigger || ''; eltag.textContent = fam.elemName || ''; eltag.dataset.elem27 = fam.elemKey || ''; }
      else { kind.hidden = true; eltag.hidden = true; }
      frm.appendChild(kind); frm.appendChild(eltag);
      cell.appendChild(frm); cell.appendChild(eqb); cell.appendChild(elb); cell.appendChild(role); cell.appendChild(gauge); cell.appendChild(nm); cell.appendChild(mg);
      elS10Grid.appendChild(cell);
      s10Cards.push({ cell: cell, fam: fam.id, img: img, name: nm, role: role, gauge: gtxt, gfill: gfill, merge: mg, eqb: eqb, mergeId: null, elemImg: elb, kind: kind, eltag: eltag });
    });
    if (elS10Load) {
      elS10Load.innerHTML = ''; s10LoadCells.length = 0;
      for (let i = 0; i < SLOT_MAX; i++) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 's10-lcell'; b.dataset.slot = String(i); b.setAttribute('role', 'listitem');
        const im = document.createElement('img'); im.alt = ''; im.draggable = false;
        const rk = document.createElement('i'); rk.className = 's10-lrank';
        b.appendChild(im); b.appendChild(rk);
        b.addEventListener('click', function () { onLoadCellClick(i); });
        elS10Load.appendChild(b);
        s10LoadCells.push({ btn: b, img: im, rk: rk });
      }
    }
    if (elSkPre) for (let i = 0; i < 3; i++) { if (elSkPre[i]) { elSkPre[i].addEventListener('click', function () { onPresetClick(i); }); if (!elSkPre[i].getAttribute('aria-label')) elSkPre[i].setAttribute('aria-label', '프리셋 ' + (i + 1) + [' 기본', ' 쇄도·왜곡', ' 수확·가속'][i]); } }   // v3.5.1 숫자 버튼 [1][2][3] — 이름은 aria-label 로 유지
  }
  // 🔄 v3.0 합성 가능한 중복 id — 일반~전설(1~4등급) 중복 5장이면 다음 등급 '전체 풀 무작위 1장' 합성 가능
  //   · 신화(5)→성좌(6) 는 각성 전용이라 절대 합성하지 않는다 (성좌는 어떤 합성으로도 나오지 않음)
  function skillMergeId(fam) {
    for (let g = 1; g <= 4; g++) { const mid = fam + '_' + g; if ((S.skills.owned[mid] | 0) >= S10.MERGE_NEED && S10.canMergeGrade(g)) return mid; }
    return null;
  }
  // 이 계열에 합성은 막혔지만 신화 중복 5장이 모여 '각성 전용' 안내를 띄워야 하는지
  function skillMythBlocked(fam) {
    const mid = fam + '_5';
    return (S.skills.owned[mid] | 0) >= S10.MERGE_NEED && !skillMergeId(fam);
  }
  // 카드·검증 공용 한 줄 효과 요약 — 실제 전투 수식(V2Skills10 · engine/combat.js)과 1:1
  function skillEffText(it, id, lv) {
    if (!it) return '';
    const D = S10;
    if (it.s27) return s27EffText(it, id, lv);   // 🆕 v3.8 신규 27종
    if (it.role === 'active' || it.role === 'special') {
      if (it.family === 'time_distortion') return '쿨 -' + D.pctText(Math.min(60, D.pct(id, lv))) + '%';
      if (it.family === 'galaxy_rush') return it.hits + '연타 ×' + D.totalMult(id, lv).toFixed(2);
      if (it.family === 'sun_spear') return '관통 ×' + D.totalMult(id, lv).toFixed(2) + ' · 화상';
      if (it.family === 'eclipse_slash') return '×' + D.totalMult(id, lv).toFixed(2) + ' · 받피증 +' + D.pctText(D.pct(id, lv)) + '%';
      if (it.family === 'meteor_shower') return it.hits + '파동 ×' + D.totalMult(id, lv).toFixed(2);
      if (it.family === 'moon_weaken') return '받는 피해 +' + D.pctText(D.pct(id, lv)) + '%';
      if (it.family === 'holy_dash') return '돌진 관통 ×' + D.totalMult(id, lv).toFixed(2);
      return it.mult ? ('×' + D.totalMult(id, lv).toFixed(2)) : '';
    }
    if (it.stat === 'SHIELD') return '보호막 ' + D.pctText(D.pct(id, lv)) + '%';
    if (it.stat === 'LIFESTEAL') return '흡혈 ' + D.pctText(D.pct(id, lv)) + '%';
    return (it.stat === 'ATK' ? 'ATK +' : it.stat === 'SPD' ? 'SPD +' : it.stat === 'CRITDMG' ? '치명타 +' : '골드·EXP +') + D.pctText(D.pct(id, lv)) + '%';
  }
  function slotIdOfFamily(fam) {
    for (let i = 0; i < S.skills.slots.length; i++) { const sid = S.skills.slots[i]; if (sid && S10.byId(sid) && S10.byId(sid).family === fam) return sid; }
    return null;
  }
  function refreshSkillGrid() {
    if (!S10) return;
    const sk = S.skills;
    let mergeReady = false;
    for (const c of s10Cards) {
      const fam = S10.familyInfo(c.fam);
      const best = S10.bestOwned(sk.owned, c.fam);
      const it = best ? S10.byId(best) : null;
      const eq = !!slotIdOfFamily(c.fam);
      const n = best ? (sk.owned[best] | 0) : 0;
      const lv = best ? ((sk.lv[best] | 0) || 1) : 1;
      const mergeId = skillMergeId(c.fam);
      if (mergeId) mergeReady = true;
      const g = it ? it.grade : 1, gi = S10.gradeInfo(g);
      c.cell.classList.toggle('owned', !!it);
      c.cell.classList.toggle('locked', !it);
      c.cell.classList.toggle('eq', eq);
      c.cell.classList.toggle('merge-ready', !!mergeId);
      c.cell.dataset.grade = String(it ? g : 0);
      c.cell.style.setProperty('--tc', gi.col); c.cell.style.setProperty('--td', gi.deep); c.cell.style.setProperty('--tg', gi.glow);
      c.eqb.style.display = eq ? '' : 'none';
      // 카드 아이콘 = 보유 최고 등급의 아이콘 (은하 쇄도: 7타 흰색 → 20타 성좌 프리즘 6종)
      const isrc = it ? it.icon : fam.icon;
      if (c.img.getAttribute('src') !== isrc) c.img.src = isrc;
      fitSkillIcon(c.img, isrc);   // v3.7.2 — 투명 여백 보정: 프레임 안에 그림이가득 차게
      c.role.textContent = fam.roleName;
      c.name.textContent = fam.name;
      // 🆕 v3.5.1 — 게이지 바: 중복 카드로 레벨업(강화) 진행도 · 합성·강화 가능하면 민트 강조 · 최고 레벨은 등급색
      let gPct = 0, gHtml = '미보유', gRdy = false, gMax = false;
      if (it) {
        const enhNeed = lv < S10.LV_MAX ? S10.enhNeed(lv) : null;
        const enhHave = Math.max(0, n - 1);          // 기본 카드 1장은 남기고 중복 카드만 소모 (상세 팝업과 같은 식)
        const enhCan = enhNeed != null && enhHave >= enhNeed;
        if (mergeId) { gPct = 100; gHtml = '합성 ' + S10.MERGE_NEED + '/' + S10.MERGE_NEED; gRdy = true; }
        else if (enhNeed == null) { gPct = 100; gHtml = 'Lv' + lv + ' MAX'; gMax = true; }
        else if (enhCan) { gPct = 100; gHtml = '강화 ' + enhNeed + '/' + enhNeed; gRdy = true; }
        else { gPct = Math.round(Math.min(1, enhHave / enhNeed) * 100); gHtml = '<em>Lv' + lv + '</em><b>' + Math.min(enhHave, enhNeed) + '/' + enhNeed + '</b>'; }
      }
      c.cell.classList.toggle('rdy', gRdy);
      c.cell.classList.toggle('maxlv', gMax);
      if (c.gfill) c.gfill.style.width = gPct + '%';
      if (c.gauge && c.gauge._h !== gHtml) { c.gauge.innerHTML = gHtml; c.gauge._h = gHtml; }
      c.merge.style.display = mergeId ? '' : 'none';
      c.merge.disabled = !mergeId;
      const eff = it ? skillEffText(it, best, lv) : '';
      c.cell.setAttribute('aria-pressed', eq ? 'true' : 'false');
      c.cell.setAttribute('aria-label', fam.name + ' · ' + fam.roleName + (fam.s27 ? ' · ' + fam.elemName + ' · ' + s27KindLong(fam.trigger) : '') + ' · ' + (it ? ('보유 ' + gi.name + ' ×' + n + ' Lv.' + lv + ' · ' + eff + (eq ? ' · 장착중' : '') + ' · 탭하여 상세 보기') : '미보유 · 탭하여 상세 보기') + (mergeId ? ' · 합성 가능' : ''));
      c.cell.title = fam.name + ' · ' + fam.sub + (it ? (' · ' + gi.name + ' ×' + n + ' Lv.' + lv + ' · ' + eff) : '');
      c.mergeId = mergeId;
    }
    let used = 0;
    for (let i = 0; i < s10LoadCells.length; i++) {
      const cell = s10LoadCells[i], id = sk.slots[i] || null, it = id ? S10.byId(id) : null;
      cell.btn.classList.toggle('on', !!it);
      cell.btn.dataset.skill = id || '';
      const gi = it ? S10.gradeInfo(it.grade) : null;
      cell.btn.style.setProperty('--tc', gi ? gi.col : 'transparent');
      cell.btn.style.setProperty('--tg', gi ? gi.glow : 'transparent');
      if (it && s10IconImgs[it.icon]) { if (cell.img.getAttribute('src') !== it.icon) cell.img.src = it.icon; fitSkillIcon(cell.img, it.icon); } else { cell.img.removeAttribute('src'); fitSkillIcon(cell.img, null); }
      cell.rk.textContent = it ? String(it.grade) : String(i + 1);
      cell.btn.setAttribute('aria-label', it ? (it.fullName + ' · 장착 중 · 탭하여 상세 보기') : ('빈 슬롯 ' + (i + 1)));
      if (it) used++;
    }
    if (elS10LoadNum) elS10LoadNum.textContent = used + '/' + SLOT_MAX;
    if (elSkPre) for (let i = 0; i < 3; i++) { if (elSkPre[i]) { const on = sk.activePreset === i; elSkPre[i].classList.toggle('on', on); elSkPre[i].setAttribute('aria-selected', on ? 'true' : 'false'); } }
    if (elSkillDot) elSkillDot.hidden = !mergeReady;
    refreshSkillBulkBtn();
    refreshSummonCards();
    refreshSummonLv();
    paintSwapTargets();
    if (awk.on) renderAwake();
  }
  // ───────── 🔄✨ 스킬 6슬롯 선택 교체 UX (PREVIEW 2026-12-25) ─────────
  //  · 빈 슬롯(<6): 상세 [장착하기] → 기존처럼 첫 빈 슬롯에 즉시 장착 (onSkdEquip 그대로)
  //  · 6/6 가득: 상세 [장착하기] → 팝업 닫힘 → 교체 선택 모드(swap.on)
  //      상단 장착 6슬롯(.s10-lcell) 금빛/청록 반짝임 + 바로 아래 안내 바(#swapBar) + [취소]
  //      슬롯 탭 → 그 슬롯 하나만 정확히 교체 + V2Sfx 확인음(Sound.equip) + 토스트 '○○ ↔ △△ 교체!' + 프리셋 저장
  //      [취소] · 다른 탭 · 다른 카드 · ESC · 프리셋/자동/소환/합성 시 즉시 해제
  const swap = { on: false, fam: null, id: null };
  function paintSwapTargets() {
    const on = !!swap.on;
    if (elS10Load) {
      elS10Load.classList.toggle('swapping', on);
      elS10Load.setAttribute('aria-label', on ? '교체할 장착 슬롯 선택 (탭하여 그 슬롯만 교체)' : '장착 ' + SLOT_MAX + '슬롯 (탭하여 해제)');
    }
    if (elSkBody) elSkBody.classList.toggle('swapping', on);
    for (let i = 0; i < s10LoadCells.length; i++) {
      const cell = s10LoadCells[i];
      cell.btn.classList.toggle('swap-target', on);
      cell.btn.style.setProperty('--swap-i', String(i));
      if (on) {
        const id = S.skills.slots[i] || null, it = id ? S10.byId(id) : null;
        cell.btn.setAttribute('aria-label', (i + 1) + '번 슬롯' + (it ? ' · ' + it.familyName : ' · 빈 슬롯') + ' · 탭하여 이 슬롯을 교체');
      }
    }
    if (elSwapBar) {
      elSwapBar.hidden = !on;
      elSwapBar.setAttribute('aria-hidden', on ? 'false' : 'true');
    }
  }
  function enterSwapMode(famId) {
    if (!S10) return { ok: false, reason: 'noskills' };
    const fam = S10.familyInfo(famId);
    const id = fam ? S10.bestOwned(S.skills.owned, famId) : null;
    if (!fam || !id) return { ok: false, reason: 'locked' };
    let used = 0; for (let i = 0; i < SLOT_MAX; i++) if (S.skills.slots[i]) used++;
    if (used < SLOT_MAX) {
      const r = combat.equipSkill(id);
      if (r.ok) { Sound.equip(); saveSkills(); refreshHud(); refreshSkillGrid(); }
      return r;
    }
    if (document.body.dataset.tab !== 'skill') setTab('skill');
    swap.on = true; swap.fam = fam.id; swap.id = id;
    if (skd.open) closeSkillDetail();
    refreshSkillGrid();
    Sound.ui();
    if (elSwapBar) { elSwapBar.classList.remove('pop'); void elSwapBar.offsetWidth; elSwapBar.classList.add('pop'); }
    return { ok: true, swap: true, family: fam.id, id: id };
  }
  function exitSwapMode(reason) {
    if (!swap.on) return { ok: true, was: false };
    swap.on = false; swap.fam = null; swap.id = null;
    if (elSwapBar) elSwapBar.classList.remove('pop');
    refreshSkillGrid();   // paintSwapTargets 포함 — 하이라이트·안내 바 해제 + aria 복원
    return { ok: true, was: true, reason: reason || 'cancel' };
  }
  function performSwapSlot(slot) {
    if (!swap.on || !swap.id || !S10) return { ok: false, reason: 'off' };
    slot = slot | 0;
    const id = swap.id, it = S10.byId(id);
    const cell = s10LoadCells[slot];
    const prevId = S.skills.slots[slot] || null;
    const prevIt = prevId ? S10.byId(prevId) : null;
    if (!prevId) {   // 방어: 빈 슬롯이면 그냥 장착
      const e = combat.equipSkill(id);
      if (e.ok) {
        Sound.equip(); saveSkills(); refreshHud(); exitSwapMode('equip'); popEl(cell && cell.btn);
        showShopToast(it.familyName + ' 장착! · 슬롯 ' + (e.slot + 1));
      }
      return e;
    }
    const r = combat.replaceSkillSlot(slot, id);
    if (r.ok) {
      Sound.equip();   // V2Sfx 확인음
      saveSkills(); refreshHud();
      exitSwapMode('done');
      popEl(cell && cell.btn);
      const c = s10Cards.find(function (x) { return x.fam === it.family; });
      popEl(c && c.cell);
      showShopToast(it.familyName + ' ↔ ' + (prevIt ? prevIt.familyName : '빈 슬롯') + ' 교체!');
      return r;
    }
    if (r.reason === 'casting') { Sound.deny(); denyEl(cell && cell.btn); showShopToast('시전 중인 스킬은 교체할 수 없어요 · 잠시 후 다시'); }
    else if (r.reason === 'duplicate') { Sound.deny(); denyEl(cell && cell.btn); showShopToast('같은 스킬이 이미 다른 슬롯에 있어요'); }
    else { Sound.deny(); denyEl(cell && cell.btn); }
    refreshHud();
    return r;
  }
  function onLoadCellClick(i) {
    if (swap.on) return performSwapSlot(i);   // 교체 선택 모드 — 누른 슬롯 하나만 정확히 교체
    const id = S.skills.slots[i];
    if (!id) return { ok: false, reason: 'empty' };
    const it = S10.byId(id);
    if (!it) return { ok: false, reason: 'unknown' };
    Sound.ui();
    return openSkillDetail(it.family);   // 장착 슬롯 탭 → 상세 팝업 (해제 버튼은 팝업 안에)
  }
  function onPresetClick(i) {
    if (swap.on) exitSwapMode('preset');
    if (S.skills.activePreset === i) { Sound.ui(); return { ok: false, reason: 'same' }; }
    const r = combat.setActivePreset(i);
    if (r.ok) {
      Sound.equip(); saveSkills(); refreshHud(); refreshSkillGrid();
      showShopToast('프리셋 ' + (i + 1) + ' 적용! ' + r.slots.filter(Boolean).map(function (id) { return S10.byId(id).familyName; }).join(' · '));
    }
    return r;
  }
  function onSkillCellClick(famId) {
    const fam = S10.familyInfo(famId), c = s10Cards.find(function (x) { return x.fam === famId; });
    if (!fam) return { ok: false, reason: 'unknown' };
    const best = S10.bestOwned(S.skills.owned, famId);
    if (!best) {
      Sound.deny(); denyEl(c && c.cell);
      showShopToast(fam.name + ' · 아직 미보유예요 · 💎 스킬 소환으로 획득!');
      return { ok: false, reason: 'locked', family: famId };
    }
    const r = combat.equipSkill(best);
    if (r.ok) {
      Sound.equip(); popEl(c && c.cell);
      saveSkills(); refreshHud(); refreshSkillGrid();
      const it = S10.byId(best);
      if (r.action === 'unequip') showShopToast(it.fullName + ' 장착 해제 · 슬롯 ' + (r.slot + 1));
      else if (r.action === 'replace') showShopToast(it.fullName + ' 장착! 슬롯 ' + (r.slot + 1) + ' 교체');
      else showShopToast(it.fullName + ' 장착! 슬롯 ' + (r.slot + 1) + ' (' + it.roleName + ')');
    } else if (r.reason === 'full') {
      Sound.deny(); denyEl(c && c.cell);
      showShopToast(SLOT_MAX + '슬롯 가득! 다른 스킬을 탭해 해제한 뒤 장착하세요');
    } else if (r.reason === 'casting') {
      Sound.deny(); showShopToast('시전 중에는 해제할 수 없어요');
    }
    refreshHud();
    return r;
  }
  function onSkillMerge(famId) {
    if (swap.on) exitSwapMode('merge');
    const c = s10Cards.find(function (x) { return x.fam === famId; });
    const id = c && c.mergeId;
    if (!id) {
      Sound.deny(); denyEl(c && c.cell);
      if (skillMythBlocked(famId)) showShopToast('신화 → 성좌는 합성 불가 · 🔮 각성 전용이에요 (장비 제물 필요)');
      else showShopToast('같은 스킬 중복 5장이 모여야 합성할 수 있어요');
      return { ok: false, reason: skillMythBlocked(famId) ? 'awaken_only' : 'count' };
    }
    const it = S10.byId(id);
    const r = combat.mergeSkill(id);
    if (r.ok) {
      const to = S10.byId(r.to);
      Sound.summon(r.grade); popEl(c && c.cell);
      saveSkills(); refreshHud(); refreshSkillGrid();
      showShopToast('합성 성공! ' + it.familyName + ' ' + it.gradeName + ' 5장 → ' + to.fullName + ' (상위 등급 랜덤!)' + (r.equipped ? ' · 장착 교체' : ''));
    } else {
      Sound.deny(); denyEl(c && c.cell);
      showShopToast(r.reason === 'awaken_only' ? '신화 → 성좌는 합성 불가 · 🔮 각성 전용이에요' : '같은 스킬 중복 5장이 모여야 합성할 수 있어요');
    }
    return r;
  }
  // ───────── 🔄✨ 스킬 일괄합성 (2026-12-30 v2.1) ─────────
  //  · 스킬 탭일 때 shop-head 오른쪽 #skBulk 버튼 · 보유 스킬 중 중복 5장 이상을 낮은 등급(일반→희귀→영웅→전설→신화)부터 연쇄 합성
  //  · 규칙은 기존 개별 합성(combat.mergeSkill)과 100% 동일 — 같은 스킬 5장 → 다음 등급 1장 · 장착 슬롯 자동 진화 · 성좌/신규 고정 등급 제외
  //  · 완료 시 결과 모달(#skBulkModal): 총 N회 합성 · 등급별 건수 · 계열별 획득 목록
  const elSkBulk = document.getElementById('skBulk');
  const elSkBulkTag = document.getElementById('skBulkTag');
  const elSkbModal = document.getElementById('skBulkModal');
  const elSkbBody = document.getElementById('skbBody');
  const elSkbClose = document.getElementById('skbClose');
  const elSkbSub = document.getElementById('skbSub');
  const skb = { open: false };
  function skillBulkCount() {
    if (!S10 || !S10.bulkMergePlan) return 0;
    return S10.bulkMergePlan(S.skills.owned, 100000).length;
  }
  function refreshSkillBulkBtn() {
    if (!elSkBulk) return 0;
    const n = skillBulkCount();
    elSkBulk.classList.toggle('can', n > 0);
    elSkBulk.classList.toggle('off', n === 0);
    elSkBulk.disabled = n === 0;
    elSkBulk.setAttribute('aria-disabled', n === 0 ? 'true' : 'false');
    elSkBulk.setAttribute('aria-label', n > 0 ? ('보유 스킬 일괄 합성 · ' + n + '건 가능') : '보유 스킬 일괄 합성 · 합성할 스킬 없음');
    if (elSkBulkTag) elSkBulkTag.textContent = n > 0 ? (n + '건') : '0건';
    return n;
  }
  function closeSkillBulkResult() {
    if (!elSkbModal || !skb.open) return false;
    skb.open = false;
    elSkbModal.classList.remove('on'); elSkbModal.setAttribute('aria-hidden', 'true');
    return true;
  }
  function skillBulkState() {
    const rc = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
    return {
      count: skillBulkCount(), open: skb.open,
      btn: elSkBulk ? { rect: rc(elSkBulk), text: elSkBulk.textContent.replace(/\s+/g, ' ').trim(), cls: elSkBulk.className, disabled: !!elSkBulk.disabled, aria: elSkBulk.getAttribute('aria-label'), display: getComputedStyle(elSkBulk).display } : null,
      modal: { rect: rc(elSkbModal), on: !!(elSkbModal && elSkbModal.classList.contains('on')), title: (document.getElementById('skbTitle') || {}).textContent || '', sub: elSkbSub ? elSkbSub.textContent : '',
        body: elSkbBody ? elSkbBody.innerText.replace(/\s+/g, ' ').trim() : '', items: Array.prototype.slice.call(document.querySelectorAll('#skbBody .skb-grp li')).map(function (li) { return li.innerText.replace(/\s+/g, ' ').trim(); }) },
      toast: elShopToast ? { on: elShopToast.classList.contains('on'), text: elShopToast.textContent } : null,
      docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  }
  function showSkillBulkResult(r) {
    if (!elSkbBody || !elSkbModal) return false;
    const by = {}, order = [];
    r.results.forEach(function (x) {
      const k = x.from + '>' + x.to;
      if (!by[k]) { by[k] = { from: x.from, to: x.to, n: 0, eq: false, isNew: false, lvMax: 0 }; order.push(k); }
      by[k].n += 1; if (x.equipped) by[k].eq = true; if (x.isNew) by[k].isNew = true; by[k].lvMax = Math.max(by[k].lvMax, x.lv || 1);
    });
    const groups = {}, gOrder = [];
    order.forEach(function (k) {
      const g = S10.gradeOf(by[k].from) + '>' + S10.gradeOf(by[k].to);
      if (!groups[g]) { groups[g] = []; gOrder.push(g); }
      groups[g].push(by[k]);
    });
    let h = '<div class="skb-sum"><b>총 ' + r.count + '회 합성</b><span>' + gOrder.map(function (g) { const ab = g.split('>'); const n = groups[g].reduce(function (a, x) { return a + x.n; }, 0); return S10.gradeInfo(+ab[0]).name + '→' + S10.gradeInfo(+ab[1]).name + ' ' + n + '건'; }).join(' · ') + '</span></div>';
    gOrder.forEach(function (g) {
      const ab = g.split('>');
      const ga = S10.gradeInfo(+ab[0]), gb = S10.gradeInfo(+ab[1]);
      h += '<div class="skb-grp" style="--gc:' + gb.col + ';--gg:' + gb.glow + '"><div class="skb-gh"><i style="color:' + ga.col + '">' + ga.name + '</i> → <b style="color:' + gb.col + '">' + gb.name + '</b></div><ul>';
      groups[g].forEach(function (x) {
        const fromIt = S10.byId(x.from), toIt = S10.byId(x.to);
        h += '<li><span>' + fromIt.familyName + ' ×' + x.n + '</span><em>' + fromIt.gradeName + ' → ' + toIt.familyName + ' ' + toIt.gradeName + (x.lvMax > 1 ? ' Lv.' + x.lvMax : '') + (x.eq ? ' · 장착 교체' : '') + (x.isNew ? ' · NEW' : '') + '</em></li>';
      });
      h += '</ul></div>';
    });
    h += '<div class="skb-note">🔄 v3.0 랜덤 합성 — 같은 스킬 중복 5장 → <b>다음 등급 전체 풀에서 100% 균등 무작위 1장</b> (계열 고정 아님 · 신규 7종 포함) · 신화(5) → 성좌(6) 는 <b>각성 전용</b>이라 합성에서 제외 · 5장을 다 쓴 장착 스킬은 새 카드로 이어져요</div>';
    h += '<div class="skb-foot"><button class="ads-close-btn skb-ok" id="skbOk" type="button">확인</button></div>';
    elSkbBody.innerHTML = h;
    if (elSkbSub) elSkbSub.textContent = '총 ' + r.count + '회 합성 완료 · 장착 스킬도 자동 진화';
    skb.open = true;
    elSkbModal.classList.add('on'); elSkbModal.setAttribute('aria-hidden', 'false');
    const ok = document.getElementById('skbOk'); if (ok) ok.addEventListener('click', function () { Sound.ui(); closeSkillBulkResult(); });
    return true;
  }
  function doSkillBulkSynth() {
    if (swap.on) exitSwapMode('merge');
    if (!S10) return { ok: false, reason: 'noskills' };
    if (!skillBulkCount()) {
      Sound.deny(); denyEl(elSkBulk);
      showShopToast('합성할 스킬이 없어요 · 같은 스킬 중복 5장이 모여야 해요');
      refreshSkillBulkBtn();
      return { ok: false, reason: 'none', count: 0 };
    }
    const r = combat.synthAllSkills();
    if (r.ok && r.count > 0) {
      const best = r.results.reduce(function (a, x) { return Math.max(a, x.grade | 0); }, 1);
      Sound.summon(Math.min(3, best)); popEl(elSkBulk);
      saveSkills(); refreshHud(); refreshSkillGrid();
      showSkillBulkResult(r);
      showShopToast('스킬 일괄합성 ' + r.count + '회 완료!');
    } else {
      Sound.deny(); denyEl(elSkBulk);
      refreshSkillBulkBtn();
    }
    return r;
  }
  if (elSkBulk) elSkBulk.addEventListener('click', function () { doSkillBulkSynth(); });
  if (elSkbClose) elSkbClose.addEventListener('click', function () { Sound.ui(); closeSkillBulkResult(); });
  if (elSkbModal) elSkbModal.addEventListener('click', function (e) { if (e.target === elSkbModal || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) closeSkillBulkResult(); });

  // ───────── 📖✨ 스킬 상세 팝업 — 설명 · 데미지 % · 다음 레벨 · 장착/해제 · 강화(합성) ─────────
  //  · 표시 수치는 전부 실제 전투 수식에서 그대로 계산한다: data/skills10.js(V2Skills10) · engine/combat.js
  //      타격 1회 = round(ATK × it.mult × lvMul × (치명타/성운 배율))  ·  은하 쇄도 막타 = ×finalMul(2.0)
  //      LV_STEP(0.08)·LV_MAX(10)·MERGE_NEED(5)·SPD_CAP(2.5) · 버프/패시브/특수 = D.pct(id, lv) (등급값 × lvMul)
  const skd = { open: false, fam: null, prevFocus: null, model: null };

  function skdNumStr(v) {
    const r = Math.round(v * 10) / 10;
    const s = (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : r.toFixed(1);
    const p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return p.join('.');
  }
  function skdPct(v) { return skdNumStr(v) + '%'; }
  function skdLvMul(lv) { return S10.lvMul(lv); }
  // 액티브 스킬 1회 시전 데미지(%) — combat.js updateSkill: hitMult = cfg.mult × sk.lvMul, 막타는 × finalMul
  function skdDmg(it, lv) {
    const m = it.mult * skdLvMul(lv);
    const isGal = it.family === 'galaxy_rush';
    const fin = isGal ? (it.finalMul || 2) : 0;
    const isCore = (it.family === 'meteor' || it.family === 'crescent' || it.family === 'judgement' || it.family === 'explosion');
    const waveSum = isCore && S10.waveFalloffSum ? S10.waveFalloffSum(it.hits) : it.hits;   // 코어 4종 파동 감쇠 반영
    return {
      isGal: isGal, fin: fin,
      per: m * 100,
      finPer: isGal ? m * fin * 100 : 0,
      total: isGal ? m * ((it.hits - 1) + fin) * 100 : m * waveSum * 100,
    };
  }
  // 장착 중인 시간 왜곡의 실제 쿨타임 감소 % (없으면 0) — combat.js castSkill: min(0.60, D.pct(id, lv)/100)
  function skdTimeDistortPct() {
    if (!S10) return 0;
    for (let i = 0; i < S.skills.slots.length; i++) {
      const sid = S.skills.slots[i]; const it = sid ? S10.byId(sid) : null;
      if (it && it.family === 'time_distortion') return Math.min(60, S10.pct(sid, S.skills.lv[sid] || 1));
    }
    return 0;
  }

  // 🎯 타격 대상 수 한 줄 설명 — data/skills10.js target 메타(실제 전투 판정과 1:1)에서 만든 문장
  //   · 유성 일섬/초승달 검파/별빛 심판/성운 폭발 = 파동 1회 slice(0, cap) · 실측 최대(engine/combat.js fireWave)
  //   · 은하 쇄도 = S.monsters[0] 단일 1마리 · 버프/패시브 = 자기 자신 · 시간 왜곡 = 타격 없음
  function skdTargetLine(it) {
    if (!it || !it.targetKind) return '';
    if (it.targetKind === 'max') {
      if (it.family === 'meteor') return '파동 1회에 앞줄 최대 ' + it.maxTargets + '마리를 꿰뚫어요 (총 ' + it.hits + '파동).';
      if (it.family === 'crescent') return '파동 1회에 앞줄 최대 ' + it.maxTargets + '마리를 베어요 (총 ' + it.hits + '파동).';
      if (it.family === 'judgement') return '착탄 지점 ±' + (46 + 5 * (it.grade - 1)) + 'px 안 최대 ' + it.maxTargets + '마리를 내리쳐요 (총 ' + it.hits + '파동 · 등급 비례 거대 대검).';
      if (it.family === 'explosion') return '폭발 지점 ±' + (80 + 6 * (it.grade - 1)) + 'px 안 최대 ' + it.maxTargets + '마리를 쓸어요 (총 ' + it.hits + '파동).';
      if (it.family === 'sun_spear') return '직선 위 앞줄 최대 ' + it.maxTargets + '마리를 꿰뚫고, 맞은 적에게 4초 화상을 남겨요.';
      if (it.family === 'eclipse_slash') return '앞쪽 최대 ' + it.maxTargets + '마리를 회전 베기로 벤 뒤 3.5초 동안 받는 피해 증가를 걸어요.';
      if (it.family === 'meteor_shower') return '화면 위 최대 ' + it.maxTargets + '마리에게 유성 4파동이 내리꽂혀요.';
      if (it.family === 'holy_dash') return (it.dash || 190) + 'px 돌진 경로 위 최대 ' + it.maxTargets + '마리를 관통하고 강하게 밀쳐 내요.';
      return '한 번에 최대 ' + it.maxTargets + '마리를 타격해요.';
    }
    if (it.targetKind === 'single') return '맨 앞의 적 1마리에게 ' + it.hits + '연타를 퍼붓는 단일 스킬이에요.';
    if (it.targetKind === 'all') return '화면 위 적 최대 12마리에게 8초 동안 받는 피해 증가(방어력↓)를 걸어요.';
    if (it.targetKind === 'self') return '효과는 ' + it.targetLabel + '에게 적용돼요 — 때리는 스킬이 아니에요.';
    return '타격 대상은 없고, 다른 장착 스킬의 쿨타임을 줄여요.';
  }

  // 🆕 v3.8 — 신규 27종 스킬 상세 모델 (HIT/CD/MYTHIC_CD/BUFF_CD/PASSIVE) — 실제 전투 수식(combat.js s27Mods · skillDamage · castSkill) 그대로
  function s27StatLabel(stat) {
    return stat === 'ATK' ? '공격력 증가' : stat === 'DR' ? '받는 피해 감소' : stat === 'SPD' ? '공격 속도 증가' : stat === 'ATKCRIT' ? '공격력 · 치명타 피해' : stat === 'PHOENIX' ? 'HP 재생 · 부활' : stat === 'CRITDR' ? '치명타 확률 · 받는 피해' : stat === 'SKILLDMG' ? '스킬 피해 증가' : '효과';
  }
  function s27StatVal(stat, p, v2) {
    if (stat === 'ATK') return 'ATK +' + skdPct(p);
    if (stat === 'DR') return '−' + skdPct(p);
    if (stat === 'SPD') return 'SPD +' + skdPct(p);
    if (stat === 'ATKCRIT') return 'ATK +' + skdPct(p) + ' · 치피 +' + skdPct(v2);
    if (stat === 'PHOENIX') return '+' + skdPct(p) + '/s · 부활 ' + skdPct(v2);
    if (stat === 'CRITDR') return '치확 +' + skdPct(p) + ' · 피해 −' + skdPct(v2);
    if (stat === 'SKILLDMG') return '+' + skdPct(p);
    return '';
  }
  function buildSkillDetailS27(fam, it, gi, owned, lv, id, eqSlot) {
    const D = S10, tiles = [];
    let formula = '', formulaCls = '', foot = '', nextCap = '', nextVal = '', nextMax = false;
    const pm = D.pctMul(lv);
    const v2 = it.v2 != null ? +(it.v2 * pm).toFixed(1) : 0;
    if (it.role === 'active') {
      const one = it.mult * D.lvMul(lv) * 100;
      const total = one * it.hits;
      tiles.push({ lb: '타당 데미지', val: skdPct(one), sub: '공격력의 ' + skdPct(one), cls: 'hot' });
      tiles.push({ lb: '총 데미지', val: skdPct(total), sub: '한 명에게 최대 · ' + it.hits + (it.hits > 1 ? '파동' : '타'), cls: 'hot' });
      tiles.push({ lb: '타격 대상', val: D.targetText(it), sub: it.targetNote || '', cls: 'tgt' });
      if (it.trigger === 'HIT') {
        tiles.push({ lb: '발동 조건', val: '평타 ' + it.hitNeed + '회', sub: '평타 적중 누적 · 쿨타임 없음', cls: 'cool' });
        formula = '평타 ' + it.hitNeed + '회 적중마다 자동 시전 · 타당 ' + skdPct(one) + (it.hits > 1 ? ' × ' + it.hits + '파동' : '') + ' = 총 ' + skdPct(total);
        foot = '※ 쿨타임이 아니라 내 평타 박자에 맞춰 터져요 · 공격 속도가 빨라질수록 더 자주 나가요';
      } else if (it.trigger === 'MYTHIC_CD') {
        tiles.push({ lb: '쿨타임', val: it.cd.toFixed(1) + 's', sub: '신화 등급 고정 · AUTO/탭 시전', cls: '' });
        formula = 'CD ' + it.cd.toFixed(1) + 's · 타당 ' + skdPct(one) + (it.hits > 1 ? ' × ' + it.hits + '파동' : '') + ' = 총 ' + skdPct(total);
        foot = '※ 신화 등급 전용 스킬 — 신화 확률 풀에서 나와요';
      } else {
        tiles.push({ lb: '쿨타임', val: it.cd.toFixed(1) + 's', sub: '시간 왜곡으로 단축 가능', cls: '' });
        formula = 'CD ' + it.cd.toFixed(1) + 's · 타당 ' + skdPct(one) + (it.hits > 1 ? ' × ' + it.hits + '파동' : '') + ' = 총 ' + skdPct(total);
        foot = '※ AUTO 를 켜면 사거리 안에서 자동으로 시전돼요';
      }
      if (lv < D.LV_MAX) {
        nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1);
        const oneN = it.mult * D.lvMul(lv + 1) * 100;
        nextVal = '타당 ' + skdPct(one) + ' → ' + skdPct(oneN) + ' · 총 ' + skdPct(total) + ' → ' + skdPct(oneN * it.hits);
      } else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · ' + it.gradeName + ' 고정 등급 최고예요'; nextMax = true; }
    } else if (it.role === 'buff') {
      const p = D.pct(id, lv), pn = lv < D.LV_MAX ? D.pct(id, lv + 1) : 0;
      const v2n = it.v2 != null ? +(it.v2 * D.pctMul(lv + 1)).toFixed(1) : 0;
      const up = it.cycle > 0 ? Math.round((it.dur / it.cycle) * 1000) / 10 : 0;
      tiles.push({ lb: s27StatLabel(it.stat), val: s27StatVal(it.stat, p, v2), sub: it.cycle + 's마다 ' + it.dur + 's', cls: 'hot' });
      tiles.push({ lb: '지속 시간', val: it.dur.toFixed(1) + 's', sub: '켜져 있는 동안 적용', cls: '' });
      tiles.push({ lb: '발동 주기', val: it.cycle.toFixed(1) + 's', sub: '전투 시작부터 자동', cls: '' });
      tiles.push({ lb: '적용 대상', val: it.targetLabel || '자기 자신 (버프)', sub: '가동률 ' + skdNumStr(up) + '% · ' + it.dur + 's/' + it.cycle + 's', cls: 'cool tgt txt' });
      formula = s27StatVal(it.stat, p, v2) + ' · ' + it.cycle + 's마다 ' + it.dur + 's 자동 발동' + (it.stat === 'SPD' ? ' · 총 공격속도 상한 ×' + D.SPD_CAP.toFixed(1) : '');
      foot = it.stat === 'SPD' ? '※ 켜진 동안 평타 3연타가 빨라지고, 평타 누적형(HIT) 스킬도 더 자주 터져요' : it.stat === 'DR' ? '※ 불굴의 보호막 피해 감소와는 곱연산으로 합산돼요(상한 75%)' : '※ 켜진 동안 평타와 모든 스킬 데미지가 함께 커져요';
      if (lv < D.LV_MAX) { nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1); nextVal = s27StatVal(it.stat, p, v2) + ' → ' + s27StatVal(it.stat, pn, v2n); }
      else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · ' + it.gradeName + ' 고정 등급 최고예요'; nextMax = true; }
    } else {
      const p = D.pct(id, lv), pn = lv < D.LV_MAX ? D.pct(id, lv + 1) : 0;
      const v2n = it.v2 != null ? +(it.v2 * D.pctMul(lv + 1)).toFixed(1) : 0;
      tiles.push({ lb: s27StatLabel(it.stat), val: s27StatVal(it.stat, p, v2), sub: '상시 적용', cls: 'hot' });
      tiles.push({ lb: '적용 대상', val: it.targetLabel || '자기 자신 (패시브)', sub: '장착만 해 두면 항상', cls: 'cool tgt txt' });
      tiles.push({ lb: '등급', val: it.gradeName + ' 고정', sub: '레벨마다 +7%', cls: '' });
      tiles.push({ lb: 'Lv.' + D.LV_MAX + ' 최대', val: s27StatVal(it.stat, D.pct(id, D.LV_MAX), it.v2 != null ? +(it.v2 * D.pctMul(D.LV_MAX)).toFixed(1) : 0), sub: '상시 적용', cls: 'tgt txt' });
      formula = s27StatVal(it.stat, p, v2) + ' · 상시 적용 (데미지 판정에 그대로 곱해져요)';
      foot = it.stat === 'PHOENIX' ? '※ 쓰러지는 순간 60초에 한 번 부활해요 (던전·승급 포함 · 성소 불사와는 별개)' : it.stat === 'SKILLDMG' ? '※ 평타에는 붙지 않고 스킬 피해에만 곱해져요' : it.stat === 'SPD' ? '※ 총 공격속도 상한 ×' + D.SPD_CAP.toFixed(1) + ' 안에서 적용돼요' : '※ 치명타 확률은 100% 를 넘지 않아요';
      if (lv < D.LV_MAX) { nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1); nextVal = s27StatVal(it.stat, p, v2) + ' → ' + s27StatVal(it.stat, pn, v2n); }
      else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · ' + it.gradeName + ' 고정 등급 최고예요'; nextMax = true; }
    }
    const enhNeed = lv < D.LV_MAX ? D.enhNeed(lv) : null;
    const enhHave = Math.max(0, owned - 1);
    const enhCan = enhNeed != null && enhHave >= enhNeed;
    const enhTag = lv >= D.LV_MAX ? 'MAX' : (enhCan ? '가능! ×' + enhNeed : enhHave + '/' + enhNeed);
    const enhOff = lv >= D.LV_MAX || !enhCan;
    return { fam: fam, it: it, gi: gi, id: id, locked: false, owned: owned, lv: lv, eqSlot: eqSlot, equipped: eqSlot >= 0, elem: it.elem || fam.elem || null, elemName: it.elemName || '',
      tiles: tiles, formula: formula, formulaCls: formulaCls, desc: ((it.desc || fam.desc || '') + ' ' + skdTargetLine(it)).trim(), nextCap: nextCap, nextVal: nextVal, nextMax: nextMax, foot: foot,
      mergeId: null, mergeTag: '고정 등급', mergeOff: true, enhNeed: enhNeed, enhCan: enhCan, enhTag: enhTag, enhOff: enhOff, awakeOk: false };
  }
  function buildSkillDetail(famId) {
    if (!S10) return null;
    const D = S10, sk = S.skills;
    const fam = D.familyInfo(famId);
    if (!fam) return null;
    const id = D.bestOwned(sk.owned, famId);
    const it = id ? D.byId(id) : null;
    if (!it) {
      return { fam: fam, it: null, gi: D.gradeInfo(1), id: null, locked: true, owned: 0, lv: 1, eqSlot: -1, equipped: false, elem: fam.elem || null,
        tiles: [], formula: '', formulaCls: '', desc: ((fam.desc || '') + ' ' + skdTargetLine(D.byId(famId + '_1'))).trim(), nextCap: '', nextVal: '', nextMax: false, foot: '',
        mergeId: null, mergeTag: fam.fixedGrade ? '고정 등급' : '0/5', mergeOff: true, enhNeed: null, enhCan: false, enhTag: '0/1', enhOff: true, awakeOk: false };
    }
    const lv = Math.max(1, Math.min(D.LV_MAX, (sk.lv[id] | 0) || 1));
    const gi = D.gradeInfo(it.grade);
    const owned = sk.owned[id] | 0;
    let eqSlot = -1;
    for (let i = 0; i < sk.slots.length; i++) if (sk.slots[i] === id) { eqSlot = i; break; }
    const tiles = [];
    let formula = '', formulaCls = '', foot = '', nextCap = '', nextVal = '', nextMax = false;
    const role = it.role;

    if (it.s27) return buildSkillDetailS27(fam, it, gi, owned, lv, id, eqSlot);   // 🆕 v3.8 신규 27종 전용 상세

    if (role === 'active') {
      const d = skdDmg(it, lv);
      const td = skdTimeDistortPct();
      tiles.push({ lb: '타당 데미지', val: skdPct(d.per), sub: d.isGal ? ('막타 ' + skdPct(d.finPer) + ' (×' + d.fin.toFixed(1) + ')') : ('공격력의 ' + skdPct(d.per)), cls: 'hot' });
      tiles.push({ lb: '총 데미지', val: skdPct(d.total), sub: d.isGal ? '단일 대상 · 풀히트 합계' : ('한 명에게 최대 · ' + it.hits + '타 전부'), cls: 'hot' });
      tiles.push({ lb: '타격 대상', val: D.targetText(it), sub: (d.isGal ? it.hits + '연타' : it.hits + '파동') + ' · ' + (it.targetNote || ''), cls: 'tgt' });
      tiles.push({ lb: '쿨타임', val: it.cd.toFixed(1) + 's', sub: td > 0 ? ('시간 왜곡 -' + D.pctText(td) + '% 적용 중') : '시간 왜곡으로 단축 가능', cls: '' });
      if (d.isGal) formula = '타당 ' + skdPct(d.per) + ' × ' + (it.hits - 1) + '타 + 막타 ' + skdPct(d.finPer) + ' (×' + d.fin.toFixed(1) + ') = 총 ' + skdPct(d.total);
      else formula = it.hits > 1
        ? '타당 ' + skdPct(d.per) + ' × ' + it.hits + '파동 (감쇠 100/60/40/30/25%) = 총 ' + skdPct(d.total) + ' (한 대상 최대)'
        : '타당 ' + skdPct(d.per) + ' = 총 ' + skdPct(d.total) + ' (한 대상 최대)';
      foot = '※ 치명타 · 성운의 일격 · 공격력 버프는 이 데미지에 곱해져요';
      if (it.family === 'sun_spear') {
        const tickPct = it.burnMult * skdLvMul(lv) * 100, ticks = Math.round(it.burnDur / it.burnTick);
        tiles.push({ lb: '화상 도트', val: skdPct(tickPct) + ' × ' + ticks + '회', sub: it.burnTick + 's마다 · ' + it.burnDur + 's 지속', cls: 'hot' });
        formula = '타당 ' + skdPct(d.per) + ' (최대 ' + it.cap + '마리 관통) + 화상 ' + skdPct(tickPct) + ' × ' + ticks + '회 = ' + skdPct(d.per + tickPct * ticks) + ' (한 명 최대)';
        foot = '※ 화상은 적용 순간의 공격력 기준 확정 피해 · 치명타·성운은 곱해지지 않아요';
      } else if (it.family === 'eclipse_slash') {
        const vp = D.pct(id, lv);
        tiles.push({ lb: '받는 피해 증가', val: '+' + D.pctText(vp) + '%', sub: it.vulnDur + 's · 이 스킬 타격 다음부터', cls: 'tgt' });
        formula = '타당 ' + skdPct(d.per) + ' (앞쪽 최대 ' + it.cap + '마리) → ' + it.vulnDur + 's 동안 받는 피해 +' + D.pctText(vp) + '%';
        foot = '※ 받는 피해 증가는 다음 스킬·평타에 곱해져요 (이 스킬 자체 타격에는 붙지 않아요)';
      } else if (it.family === 'meteor_shower') {
        formula = '파동당 ' + skdPct(d.per) + ' × 최대 ' + it.cap + '마리 × ' + it.hits + '파동 = 대상 1명 최대 ' + skdPct(d.total);
        foot = '※ 파동마다 화면 위 앞쪽 최대 ' + it.cap + '마리를 때려요';
      } else if (it.family === 'holy_dash') {
        tiles.push({ lb: '돌진 거리', val: (it.dash || 170) + 'px', sub: '고속 관통 후 스프링 복귀', cls: 'cool' });
        formula = '돌진 경로 위 최대 ' + it.cap + '마리 관통 · 타당 ' + skdPct(d.per) + ' + 강한 넉백';
        foot = '※ 화면 오른쪽까지 단숨에 꿰뚫고 지나가요 · 액티브 중 가장 긴 이동';
      }
      if (lv < D.LV_MAX) {
        const b = skdDmg(it, lv + 1);
        nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1);
        nextVal = '타당 ' + skdPct(d.per) + ' → ' + skdPct(b.per) + ' · 총 ' + skdPct(d.total) + ' → ' + skdPct(b.total);
      } else {
        const nid = D.nextId(id);
        if (nid) {
          const nit = D.byId(nid), b = skdDmg(nit, 1);
          nextCap = '상위 등급(합성·각성) · ' + it.gradeName + ' → ' + nit.gradeName + ' (Lv.1)';
          nextVal = '타당 ' + skdPct(d.per) + ' → ' + skdPct(b.per) + ' · 총 ' + skdPct(d.total) + ' → ' + skdPct(b.total);
          if (nit.hits !== it.hits) nextVal += ' · ' + it.hits + '타 → ' + nit.hits + '타';
          if (nit.cd !== it.cd) nextVal += ' · 쿨 ' + it.cd.toFixed(1) + 's → ' + nit.cd.toFixed(1) + 's';
        } else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · 성좌 최고 등급이에요'; nextMax = true; }
      }
    } else if (role === 'buff' && it.stat === 'SHIELD') {   // ⑭ 불굴의 보호막 — 최대 HP 비례 보호막 + 받는 피해 감소
      const p = D.pct(id, lv), pn = lv < D.LV_MAX ? D.pct(id, lv + 1) : 0, pmax = D.pct(id, D.LV_MAX);
      const drv = Math.min(50, +(it.dr * D.pctMul(lv)).toFixed(1)), drn = lv < D.LV_MAX ? Math.min(50, +(it.dr * D.pctMul(lv + 1)).toFixed(1)) : 0, drmax = Math.min(50, +(it.dr * D.pctMul(D.LV_MAX)).toFixed(1));
      const up2 = it.cycle > 0 ? Math.round((it.dur / it.cycle) * 1000) / 10 : 0;
      tiles.push({ lb: '보호막 (최대 HP)', val: D.pctText(p) + '%', sub: it.cycle + 's마다 ' + it.dur + 's 지급', cls: 'hot' });
      tiles.push({ lb: '받는 피해 감소', val: '−' + D.pctText(drv) + '%', sub: '받는 피해 ×' + (1 - Math.min(0.5, drv / 100)).toFixed(2), cls: 'cool' });
      tiles.push({ lb: '지속 시간', val: it.dur.toFixed(1) + 's', sub: '보호막을 다 써도 해제', cls: '' });
      tiles.push({ lb: '가동률 · Lv.' + D.LV_MAX, val: skdNumStr(up2) + '%', sub: '보호막 ' + D.pctText(pmax) + '% · 피해 −' + D.pctText(drmax) + '%', cls: 'tgt txt' });
      formula = '최대 HP × ' + D.pctText(p) + '% 보호막 · 받는 피해 ×' + (1 - Math.min(0.5, drv / 100)).toFixed(2) + ' · ' + it.cycle + 's마다 ' + it.dur + 's 자동 발동';
      foot = '※ 보호막이 피해를 먼저 흡수하고, 다 닳으면 그 즉시 깨져요 (해제 순간 분홍 섬광)';
      if (lv < D.LV_MAX) { nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1); nextVal = '보호막 ' + D.pctText(p) + '% → ' + D.pctText(pn) + '% · 받는 피해 −' + D.pctText(drv) + '% → −' + D.pctText(drn) + '%'; }
      else {
        const nid = D.nextId(id);
        if (nid) { const nit = D.byId(nid); nextCap = '상위 등급(합성·각성) · ' + it.gradeName + ' → ' + nit.gradeName + ' (Lv.1)'; nextVal = '보호막 ' + D.pctText(p) + '% → ' + D.pctText(D.pct(nid, 1)) + '%'; }
        else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · ' + it.gradeName + ' 최고 등급이에요'; nextMax = true; }
      }
    } else if (role === 'buff') {
      const p = D.pct(id, lv), pn = lv < D.LV_MAX ? D.pct(id, lv + 1) : 0;
      const statName = it.stat === 'ATK' ? '공격력' : '공격 속도';
      const statTag = it.stat === 'ATK' ? 'ATK' : 'SPD';
      const up = it.cycle > 0 ? Math.round((it.dur / it.cycle) * 1000) / 10 : 0;
      const mult = 1 + p / 100;
      tiles.push({ lb: statName + ' 증가', val: '+' + D.pctText(p) + '%', sub: statTag + ' ×' + mult.toFixed(2), cls: 'hot' });
      tiles.push({ lb: '지속 시간', val: it.dur.toFixed(1) + 's', sub: '켜져 있는 동안 적용', cls: '' });
      tiles.push({ lb: '발동 주기', val: it.cycle.toFixed(1) + 's', sub: '전투 시작부터 자동', cls: '' });
      tiles.push({ lb: '적용 대상', val: it.targetLabel || '자기 자신 (버프)', sub: '가동률 ' + skdNumStr(up) + '% · ' + it.dur + 's/' + it.cycle + 's', cls: 'cool tgt txt' });
      formula = statTag + ' ×' + mult.toFixed(2) + ' · ' + it.cycle + 's마다 ' + it.dur + 's 자동 발동' + (it.stat === 'SPD' ? ' · 총 공격속도 상한 ×' + D.SPD_CAP.toFixed(1) : '');
      foot = it.stat === 'SPD' ? '※ 켜진 동안 평타 3연타가 빨라지고, 총 공격속도는 ×' + D.SPD_CAP.toFixed(1) + ' 까지예요' : '※ 켜진 동안 평타와 모든 스킬 데미지가 함께 커져요';
      if (lv < D.LV_MAX) { nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1); nextVal = statTag + ' +' + D.pctText(p) + '% → +' + D.pctText(pn) + '%'; }
      else {
        const nid = D.nextId(id);
        if (nid) { const nit = D.byId(nid); nextCap = '상위 등급(합성·각성) · ' + it.gradeName + ' → ' + nit.gradeName + ' (Lv.1)'; nextVal = statTag + ' +' + D.pctText(p) + '% → +' + D.pctText(D.pct(nid, 1)) + '%'; }
        else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · 성좌 최고 등급이에요'; nextMax = true; }
      }
    } else if (role === 'passive' && it.stat === 'LIFESTEAL') {   // ⑯ 별빛 흡혈 — 타격 시 최대 HP 비례 회복
      const p = D.pct(id, lv), pn = lv < D.LV_MAX ? D.pct(id, lv + 1) : 0, pmax = D.pct(id, D.LV_MAX);
      const icd = it.leechIcd || 0.75;
      tiles.push({ lb: '회복량 (최대 HP)', val: D.pctText(p) + '%', sub: '타격 1회마다 최대 HP ×' + D.pctText(p) + '%', cls: 'hot' });
      tiles.push({ lb: '발동 간격', val: icd.toFixed(2) + 's', sub: '평타·스킬 가리지 않고 적중 시', cls: '' });
      tiles.push({ lb: '초당 최대 회복', val: '~' + D.pctText(Math.min(1.5, Math.round((p / icd) * 10) / 10)) + '%/s', sub: '끊임없이 칠 때 기준 · 상한 1.5%/s', cls: 'cool' });
      tiles.push({ lb: 'Lv.' + D.LV_MAX + ' 최대', val: D.pctText(pmax) + '%', sub: '레벨마다 +7%', cls: 'tgt txt' });
      formula = '최대 HP × ' + D.pctText(p) + '% 회복 · ' + icd.toFixed(2) + 's 간격 · 상시 적용';
      foot = '※ HP 가 가득 차도 발동은 되지만 회복 숫자는 잃은 체력만큼만 떠요';
      if (lv < D.LV_MAX) { nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1); nextVal = '회복량 ' + D.pctText(p) + '% → ' + D.pctText(pn) + '%'; }
      else {
        const nid = D.nextId(id);
        if (nid) { const nit = D.byId(nid); nextCap = '상위 등급(합성·각성) · ' + it.gradeName + ' → ' + nit.gradeName + ' (Lv.1)'; nextVal = '회복량 ' + D.pctText(p) + '% → ' + D.pctText(D.pct(nid, 1)) + '%'; }
        else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · ' + it.gradeName + ' 최고 등급이에요'; nextMax = true; }
      }
    } else if (role === 'passive') {
      const p = D.pct(id, lv), pn = lv < D.LV_MAX ? D.pct(id, lv + 1) : 0, pmax = D.pct(id, D.LV_MAX);
      if (it.stat === 'CRITDMG') {
        const cm = 1 + p / 100;
        tiles.push({ lb: '치명타 공격력', val: '+' + D.pctText(p) + '%', sub: '치명타 피해에 곱연산', cls: 'hot' });
        tiles.push({ lb: '치명타 배율', val: '×' + cm.toFixed(2), sub: '현재 치명타 공격력 ×' + cm.toFixed(2), cls: 'cool' });
        tiles.push({ lb: '적용 대상', val: it.targetLabel || '자기 자신 (패시브)', sub: '상시 · 장착 중 항상', cls: 'tgt txt' });
        tiles.push({ lb: 'Lv.' + D.LV_MAX + ' 최대', val: '+' + D.pctText(pmax) + '%', sub: '레벨마다 +7%', cls: '' });
        formula = '치명타 공격력 ×' + cm.toFixed(2) + ' (치명타 피해에 곱연산)';
        foot = '※ 치명타 확률을 올려 둘수록 이 효과가 더 자주 터져요';
        if (lv < D.LV_MAX) { nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1); nextVal = '치명타 공격력 +' + D.pctText(p) + '% → +' + D.pctText(pn) + '% (×' + (1 + pn / 100).toFixed(2) + ')'; }
        else {
          const nid = D.nextId(id);
          if (nid) { const nit = D.byId(nid); nextCap = '상위 등급(합성·각성) · ' + it.gradeName + ' → ' + nit.gradeName + ' (Lv.1)'; nextVal = '치명타 공격력 +' + D.pctText(p) + '% → +' + D.pctText(D.pct(nid, 1)) + '%'; }
          else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · 성좌 최고 등급이에요'; nextMax = true; }
        }
      } else {
        const gm = 1 + p / 100;
        tiles.push({ lb: '골드 획득', val: '+' + D.pctText(p) + '%', sub: '처치 골드 ×' + gm.toFixed(2), cls: 'hot' });
        tiles.push({ lb: '경험치 획득', val: '+' + D.pctText(p) + '%', sub: '처치 경험치 ×' + gm.toFixed(2), cls: 'hot' });
        tiles.push({ lb: '적용 대상', val: it.targetLabel || '자기 자신 (패시브)', sub: '상시 · 장착 중 항상', cls: 'cool tgt txt' });
        tiles.push({ lb: 'Lv.' + D.LV_MAX + ' 최대', val: '+' + D.pctText(pmax) + '%', sub: '레벨마다 +7%', cls: '' });
        formula = '처치 골드 ×' + gm.toFixed(2) + ' · 처치 경험치 ×' + gm.toFixed(2);
        foot = '※ 행운(LUK)의 골드 보너스와도 곱해서 붙어요';
        if (lv < D.LV_MAX) { nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1); nextVal = '골드·경험치 +' + D.pctText(p) + '% → +' + D.pctText(pn) + '%'; }
        else {
          const nid = D.nextId(id);
          if (nid) { const nit = D.byId(nid); nextCap = '상위 등급(합성·각성) · ' + it.gradeName + ' → ' + nit.gradeName + ' (Lv.1)'; nextVal = '골드·경험치 +' + D.pctText(p) + '% → +' + D.pctText(D.pct(nid, 1)) + '%'; }
          else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · 성좌 최고 등급이에요'; nextMax = true; }
        }
      }
    } else if (role === 'special' && it.family === 'moon_weaken') {   // ⑮ 달의 약화 — 적 전체 받는 피해 +pct% (8s)
      const p = D.pct(id, lv), pn = lv < D.LV_MAX ? D.pct(id, lv + 1) : 0, pmax = D.pct(id, D.LV_MAX);
      const wd = it.weakenDur || 8;
      tiles.push({ lb: '받는 피해 증가', val: '+' + D.pctText(p) + '%', sub: '방어력↓ · ' + wd + '초 지속', cls: 'hot' });
      tiles.push({ lb: '쿨타임', val: it.cd.toFixed(1) + 's', sub: '가동률 ' + skdNumStr(Math.round((wd / it.cd) * 1000) / 10) + '% · ' + wd + 's/' + it.cd + 's', cls: '' });
      tiles.push({ lb: '타격 대상', val: it.targetLabel || '적 전체', sub: it.targetNote || '방어력↓ · 받는 피해 증가', cls: 'cool tgt txt' });
      tiles.push({ lb: 'Lv.' + D.LV_MAX + ' 최대', val: '+' + D.pctText(pmax) + '%', sub: '레벨마다 +7%', cls: '' });
      formula = '화면 위 적 전체 ' + wd + '초 · 받는 피해 ×' + (1 + p / 100).toFixed(2) + ' · 데미지 없음';
      foot = '※ 다음 스킬·평타에 곱해져요 — 80스테이지 이상 보스·성소 레이드에서 크게 체감돼요';
      if (lv < D.LV_MAX) { nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1); nextVal = '받는 피해 +' + D.pctText(p) + '% → +' + D.pctText(pn) + '%'; }
      else {
        const nid = D.nextId(id);
        if (nid) { const nit = D.byId(nid); nextCap = '상위 등급(합성·각성) · ' + it.gradeName + ' → ' + nit.gradeName + ' (Lv.1)'; nextVal = '받는 피해 +' + D.pctText(p) + '% → +' + D.pctText(D.pct(nid, 1)) + '%'; }
        else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · ' + it.gradeName + ' 최고 등급이에요'; nextMax = true; }
      }
    } else {   // special — 시간 왜곡 (데미지 없음 · 다른 장착 스킬 쿨타임 즉시 감소)
      const raw = D.pct(id, lv), p = Math.min(60, raw);
      const rawN = lv < D.LV_MAX ? D.pct(id, lv + 1) : 0, pn = Math.min(60, rawN);
      const pmax = Math.min(60, D.pct(id, D.LV_MAX));
      tiles.push({ lb: '쿨타임 감소', val: '-' + D.pctText(p) + '%', sub: '남은 쿨타임 즉시 감소', cls: 'hot' });
      tiles.push({ lb: '쿨타임', val: it.cd.toFixed(1) + 's', sub: '시간 왜곡 자체 쿨', cls: '' });
      tiles.push({ lb: '타격 대상', val: it.targetLabel || '타격 없음', sub: it.targetNote || '다른 장착 스킬 쿨타임 감소', cls: 'cool tgt txt' });
      tiles.push({ lb: '최대 감소', val: '-' + D.pctText(pmax) + '%', sub: 'Lv.' + D.LV_MAX + ' 기준 · 상한 60%', cls: '' });
      formula = '남은 쿨타임 ×' + (1 - p / 100).toFixed(2) + ' (−' + D.pctText(p) + '%) 즉시 감소 · 데미지 없음';
      formulaCls = 'cool';
      foot = '※ ' + it.cd + '초마다 한 번, 액티브가 많을수록 스킬이 빨리 돌아와요';
      if (lv < D.LV_MAX) { nextCap = '다음 레벨 · Lv.' + lv + ' → Lv.' + (lv + 1); nextVal = '쿨타임 감소 -' + D.pctText(p) + '% → -' + D.pctText(pn) + '%'; }
      else {
        const nid = D.nextId(id);
        if (nid) { const nit = D.byId(nid); nextCap = '상위 등급(합성·각성) · ' + it.gradeName + ' → ' + nit.gradeName + ' (Lv.1)'; nextVal = '쿨타임 감소 -' + D.pctText(p) + '% → -' + D.pctText(Math.min(60, D.pct(nid, 1))) + '%'; }
        else { nextCap = '최대 성장 완료'; nextVal = 'Lv.' + D.LV_MAX + ' · 성좌 최고 등급이에요'; nextMax = true; }
      }
    }

    // 🔄 v3.0 합성 — 일반~전설 중복 5장 → 다음 등급 전체 풀 무작위 1장 · 신화(5)→성좌(6) 는 각성 전용이라 합성 불가
    // 🌟 v3.0 강화 — 같은 스킬 중복 카드 소모 레벨업 (Lv.n→n+1 필요 카드 1·2·3·5·7·10·14·19·25 · LV_STEP +25%)
    const mergeId = skillMergeId(famId);
    const mergeOff = !mergeId && !D.canMergeGrade(it.grade);
    const mergeTag = mergeId ? '가능!' : (it.grade >= 6 ? '최고 등급' : (!D.canMergeGrade(it.grade) ? '성좌는 각성 전용' : (Math.min(owned, D.MERGE_NEED) + '/' + D.MERGE_NEED)));
    const enhNeed = lv < D.LV_MAX ? D.enhNeed(lv) : null;
    const enhHave = Math.max(0, owned - 1);   // 기본 카드 1장은 남기고 중복 카드만 소모
    const enhCan = enhNeed != null && enhHave >= enhNeed;
    const enhTag = lv >= D.LV_MAX ? 'MAX' : (enhCan ? '가능! ×' + enhNeed : enhHave + '/' + enhNeed);
    const enhOff = lv >= D.LV_MAX || !enhCan;
    const awakeOk = it.grade === 4 || it.grade === 5;

    return { fam: fam, it: it, gi: gi, id: id, locked: false, owned: owned, lv: lv, eqSlot: eqSlot, equipped: eqSlot >= 0, elem: it.elem || fam.elem || null,
      tiles: tiles, formula: formula, formulaCls: formulaCls, desc: ((it.desc || fam.desc || '') + ' ' + skdTargetLine(it)).trim(), nextCap: nextCap, nextVal: nextVal, nextMax: nextMax, foot: foot,
      mergeId: mergeId, mergeTag: mergeTag, mergeOff: mergeOff, enhNeed: enhNeed, enhCan: enhCan, enhTag: enhTag, enhOff: enhOff, awakeOk: awakeOk };
  }

  // ☀️🌙⭐ 스킬 상세 팝업 속성 1줄 — [아이콘] ☀️ 태양 · 유리: 🌙 달 +30% · 불리: ⭐ 별 −15%
  function paintSkillElem(el, nameOverride) {
    const on = !!(el && ELEM.NAME && ELEM.NAME[el]);
    if (elSkdElem) { elSkdElem.hidden = !on; elSkdElem.dataset.elem = on ? el : ''; }
    if (!on) return;
    const src = ELEM_ICONS[el] || '';
    if (elSkdElemIco) { if (src) { if (elSkdElemIco.getAttribute('src') !== src) elSkdElemIco.src = src; elSkdElemIco.hidden = false; } else elSkdElemIco.hidden = true; }
    // 🆕 v3.8 — 신규 27종은 표시 이름을 계열 직관 배지(화염/서리/번개/별빛)로 + 괄호 안에 내부 상성 계열(태양/달/별)을 표기
    if (elSkdElemName) elSkdElemName.textContent = nameOverride ? (nameOverride + ' 속성 (' + (ELEM.GLYPH[el] || '') + ' ' + (ELEM.NAME[el] || '') + ')') : ((ELEM.NAME[el] || '') + ' 속성');
    if (elSkdElemAdv) elSkdElemAdv.textContent = elemMatchLine(el);
  }

  function paintSkillDetail(m) {
    if (!m || !elSkd || !elSkdCard) return;
    const it = m.it, gi = m.gi;
    if (it) {
      elSkdCard.style.setProperty('--tc', gi.col);
      elSkdCard.style.setProperty('--td', gi.deep);
      elSkdCard.style.setProperty('--tg', gi.glow);
      elSkdCard.dataset.grade = String(it.grade);
      elSkdCard.dataset.role = it.role;
      if (elSkdIcon.getAttribute('src') !== it.icon) elSkdIcon.src = it.icon;
      elSkdIcon.alt = it.name + ' 아이콘';
      elSkdName.textContent = it.name;
      elSkdLv.textContent = 'Lv.' + m.lv;
      elSkdRole.textContent = it.roleName;
      elSkdRole.className = 'skd-badge skd-role r-' + it.role;
      elSkdGrade.textContent = gi.name;
      elSkdOwn.textContent = '×' + m.owned;
      elSkdSub.textContent = it.area || it.sub || '';
    } else {
      elSkdCard.style.setProperty('--tc', gi.col);
      elSkdCard.style.setProperty('--td', gi.deep);
      elSkdCard.style.setProperty('--tg', gi.glow);
      elSkdCard.dataset.grade = '0';
      elSkdCard.dataset.role = m.fam.role;
      if (elSkdIcon.getAttribute('src') !== m.fam.icon) elSkdIcon.src = m.fam.icon;
      elSkdIcon.alt = m.fam.name + ' 아이콘';
      elSkdName.textContent = m.fam.name;
      elSkdLv.textContent = '미보유';
      elSkdRole.textContent = m.fam.roleName;
      elSkdRole.className = 'skd-badge skd-role r-' + m.fam.role;
      elSkdGrade.textContent = '일반';
      elSkdOwn.textContent = '×0';
      elSkdSub.textContent = m.fam.area || m.fam.sub || '';
    }
    if (elSkdStats) {
      elSkdStats.innerHTML = '';
      m.tiles.forEach(function (t) {
        const el = document.createElement('div'); el.className = 'skd-tile' + (t.cls ? ' ' + t.cls : '');
        const lb = document.createElement('span'); lb.className = 'skd-tile-lb'; lb.textContent = t.lb;
        const val = document.createElement('b'); val.className = 'skd-tile-val'; val.textContent = t.val;
        const sub = document.createElement('span'); sub.className = 'skd-tile-sub'; sub.textContent = t.sub || '';
        el.appendChild(lb); el.appendChild(val); el.appendChild(sub);
        elSkdStats.appendChild(el);
      });
    }
    paintSkillElem(m.elem || (m.it && m.it.elem) || (m.fam && m.fam.elem), (m.it && m.it.elemName) || (m.fam && m.fam.elemName) || '');
    if (elSkdFormula) { elSkdFormula.textContent = m.formula || ''; elSkdFormula.className = 'skd-formula' + (m.formulaCls ? ' ' + m.formulaCls : ''); elSkdFormula.hidden = !m.formula; }
    if (elSkdDesc) elSkdDesc.textContent = m.desc || '';
    if (elSkdNextCap) elSkdNextCap.textContent = m.nextCap || '';
    if (elSkdNextVal) elSkdNextVal.textContent = m.nextVal || '';
    if (elSkdNext) { elSkdNext.className = 'skd-next' + (m.nextMax ? ' max' : ''); elSkdNext.hidden = !m.nextVal; }
    if (elSkdFoot) elSkdFoot.textContent = m.foot || '';
    if (m.locked) {
      elSkdEquip.textContent = '미보유'; elSkdEquip.disabled = true; elSkdEquip.className = 'skd-btn equip on'; elSkdEquip.setAttribute('aria-pressed', 'false');
      elSkdMerge.className = 'skd-btn merge off'; elSkdMerge.disabled = true; elSkdMergeTag.textContent = '0/' + S10.MERGE_NEED;
      if (elSkdEnhance) { elSkdEnhance.className = 'skd-btn enhance off'; elSkdEnhance.disabled = true; if (elSkdEnhTag) elSkdEnhTag.textContent = '0/1'; }
    } else {
      elSkdEquip.disabled = false;
      elSkdEquip.className = 'skd-btn equip' + (m.equipped ? ' on' : '');
      elSkdEquip.setAttribute('aria-pressed', m.equipped ? 'true' : 'false');
      elSkdEquip.textContent = m.equipped ? '장착 중 · 해제' : '장착하기';
      elSkdEquip.setAttribute('aria-label', m.equipped ? (it.fullName + ' 장착 해제') : (it.fullName + ' 장착하기'));
      elSkdMerge.className = 'skd-btn merge' + (m.mergeId ? ' can' : (m.mergeOff ? ' off' : ''));
      elSkdMerge.disabled = !!m.mergeOff;
      elSkdMergeTag.textContent = m.mergeTag;
      elSkdMerge.setAttribute('aria-label', m.mergeId ? (it.familyName + ' 합성 가능 · 중복 5장으로 상위 등급 랜덤 1장') : (it.familyName + ' 합성'));
      if (elSkdEnhance) {
        elSkdEnhance.className = 'skd-btn enhance' + (m.enhCan ? ' can' : (m.enhOff ? ' off' : ''));
        elSkdEnhance.disabled = !!m.enhOff;
        if (elSkdEnhTag) elSkdEnhTag.textContent = m.enhTag;
        elSkdEnhance.setAttribute('aria-label', m.enhCan ? (it.familyName + ' 강화 가능 · 같은 스킬 카드 ' + m.enhNeed + '장 소모 Lv.' + (m.lv + 1)) : (it.familyName + ' 강화'));
      }
    }
  }

  function placeSkillDetail() {
    if (!elSkd) return;
    const H = window.innerHeight || 0;
    let top = 0;
    if (elShop) top = Math.round(elShop.getBoundingClientRect().top);
    if (!(top > 80)) top = Math.round(H * 0.64);
    const gap = 8;
    elSkd.style.setProperty('--skd-bottom', Math.max(6, H - top + gap) + 'px');
    // v3.0: 하단 패널이 올라온 짧은 화면(예: 378×608)에서도 카드가 화면 위로 잘리지 않게 가용 높이에 맞춘다
    elSkd.style.setProperty('--skd-maxh', Math.max(150, Math.min(H - 16, top - gap - 8)) + 'px');
  }

  function refreshSkillDetail() {
    if (!skd.open || !skd.fam) return null;
    const m = buildSkillDetail(skd.fam);
    skd.model = m;
    paintSkillDetail(m);
    return m;
  }

  function openSkillDetail(famId, opt) {
    if (!elSkd || !S10) return { ok: false, reason: 'nomodal' };
    const fam = S10.familyInfo(famId);
    if (!fam) return { ok: false, reason: 'unknown' };
    if (!skd.open) skd.prevFocus = document.activeElement || null;
    skd.open = true; skd.fam = fam.id;
    refreshSkillDetail();
    placeSkillDetail();
    elSkd.classList.add('on');
    elSkd.setAttribute('aria-hidden', 'false');
    if (elSkdCard) { elSkdCard.classList.remove('pop-ico'); void elSkdCard.offsetWidth; elSkdCard.classList.add('pop-ico'); }
    if (elSkdClose && !(opt && opt.noFocus)) { try { elSkdClose.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
    return { ok: true, family: fam.id, id: skd.model ? skd.model.id : null };
  }

  function closeSkillDetail() {
    if (!elSkd || !skd.open) return { ok: false };
    skd.open = false; skd.fam = null;
    elSkd.classList.remove('on');
    elSkd.setAttribute('aria-hidden', 'true');
    const pf = skd.prevFocus; skd.prevFocus = null;
    if (pf && pf.focus) { try { pf.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
    return { ok: true };
  }

  function onSkdEquip() {
    if (!skd.open || !skd.fam) return { ok: false };
    const famId = skd.fam;
    const c = s10Cards.find(function (x) { return x.fam === skd.fam; });
    const best = S10.bestOwned(S.skills.owned, skd.fam);
    if (!best) { Sound.deny(); denyEl(elSkdEquip); showShopToast(S10.familyInfo(skd.fam).name + ' · 아직 미보유예요 · 💎 스킬 소환으로 획득!'); return { ok: false, reason: 'locked' }; }
    const r = combat.equipSkill(best);
    if (r.ok) {
      Sound.equip(); popEl(elSkdEquip); popEl(c && c.cell);
      saveSkills(); refreshHud(); refreshSkillGrid();
      const it = S10.byId(best);
      if (r.action === 'unequip') showShopToast(it.fullName + ' 장착 해제 · 슬롯 ' + (r.slot + 1));
      else if (r.action === 'replace') showShopToast(it.fullName + ' 장착! 슬롯 ' + (r.slot + 1) + ' 교체');
      else showShopToast(it.fullName + ' 장착! 슬롯 ' + (r.slot + 1) + ' (' + it.roleName + ')');
      refreshSkillDetail();
    } else if (r.reason === 'full') {
      // 🔄✨ 6슬롯 가득 참 → 상세 팝업은 닫히고 교체 선택 모드 진입 (슬레이어 키우기식 직관 교체)
      closeSkillDetail();
      const em = enterSwapMode(famId);
      if (!em.ok) { Sound.deny(); showShopToast('교체 선택 모드를 열 수 없어요'); }
      refreshHud();
      return em;
    } else if (r.reason === 'casting') {
      Sound.deny(); denyEl(elSkdEquip);
      showShopToast('시전 중에는 해제할 수 없어요');
    } else { Sound.deny(); denyEl(elSkdEquip); }
    refreshHud();
    return r;
  }

  function onSkdMerge() {
    if (!skd.open || !skd.fam) return { ok: false };
    const famId = skd.fam;
    const c = s10Cards.find(function (x) { return x.fam === famId; });
    const id = c && c.mergeId;
    if (!id) {
      Sound.deny(); denyEl(elSkdMerge);
      if (skillMythBlocked(famId)) showShopToast('신화 → 성좌는 합성 불가 · 🔮 각성 전용이에요 (장비 제물 필요)');
      else showShopToast('같은 스킬 중복 5장이 모여야 합성할 수 있어요');
      return { ok: false, reason: skillMythBlocked(famId) ? 'awaken_only' : 'count' };
    }
    const it = S10.byId(id);
    const r = combat.mergeSkill(id);
    if (r.ok) {
      const to = S10.byId(r.to);
      Sound.synth(); popEl(elSkdCard);
      saveSkills(); refreshHud(); refreshSkillGrid();
      showShopToast('합성 성공! ' + it.familyName + ' ' + it.gradeName + ' 5장 → ' + to.fullName + ' (상위 등급 랜덤!)' + (r.equipped ? ' · 장착 교체' : ''));
      refreshSkillDetail();
      if (elSkdCard) { elSkdCard.classList.remove('pop-ico'); void elSkdCard.offsetWidth; elSkdCard.classList.add('pop-ico'); }
    } else {
      Sound.deny(); denyEl(elSkdMerge);
      showShopToast(r.reason === 'awaken_only' ? '신화 → 성좌는 합성 불가 · 🔮 각성 전용이에요' : '같은 스킬 중복 5장이 모여야 합성할 수 있어요');
    }
    return r;
  }

  // 🌟 v3.0 [강화] — 같은 스킬 중복 카드를 소모해 Lv +1 (요구 카드 1·2·3·5·7·10·14·19·25 · 레벨당 ×+25%)
  function onSkdEnhance() {
    if (!skd.open || !skd.fam) return { ok: false };
    const m = buildSkillDetail(skd.fam);
    if (!m || !m.id) { Sound.deny(); return { ok: false, reason: 'locked' }; }
    const id = m.id;
    const r = combat.enhanceSkill(id);
    if (r.ok) {
      Sound.upgrade(); popEl(elSkdEnhance); popEl(elSkdCard);
      saveSkills(); refreshHud(); refreshSkillGrid();
      showShopToast('강화 성공! ' + S10.byId(id).familyName + ' Lv.' + r.from + ' → Lv.' + r.to + ' (×' + r.lvMul.toFixed(2) + ' · 카드 ' + r.spent + '장 소모)');
      refreshSkillDetail();
      if (elSkdCard) { elSkdCard.classList.remove('pop-ico'); void elSkdCard.offsetWidth; elSkdCard.classList.add('pop-ico'); }
    } else {
      Sound.deny(); denyEl(elSkdEnhance);
      if (r.reason === 'cards') showShopToast('같은 스킬 중복 카드가 부족해요 · ' + r.have + '/' + r.need + '장 (기본 카드 1장은 보존)');
      else if (r.reason === 'max') showShopToast('최고 레벨(Lv.' + S10.LV_MAX + ') 이에요');
      refreshSkillDetail();
    }
    return r;
  }

  // ══════════ 🔮 v3.0 스킬 각성 (장비 제물 — 성좌 유일 루트) ══════════
  //  · 스킬 탭 상단 [🔮 각성] → #skAwake 패널 (스킬 그리드 대체 · 4열 카드 그대로)
  //  · 신화 각성: 전설 스킬 1장 + 신화 장비 1개 + ✨ 100,000 → 같은 계열 신화 100% 확정
  //  · 성좌 각성: 신화 스킬 1장 + 성좌 장비 1개(또는 신화 장비 2개) + ✨ 500,000 → 같은 계열 성좌 100% 확정
  //  · 장착 장비 · 🔒 잠금 장비는 항상 제외 · 2단계 확인 모달(#awakeModal)에서 제물 장비·획득 스킬 이름을 정확히 명시
  const elSkAwake = document.getElementById('skAwake');
  const elAwakeModal = document.getElementById('awakeModal');
  const elAwakeCard = document.getElementById('awakeCard');
  const awk = { on: false, target: null, picked: [], step: 0, conf: null };

  function awkEscape(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // innerHTML 로 만든 <img> 는 pack shim(src 세터)을 거치지 않으므로 data-src → src 속성 대입으로 data URL 치환을 태운다
  function awkFixImgs(root) { if (!root) return; const ims = root.querySelectorAll('img[data-src]'); for (let i = 0; i < ims.length; i++) { const v = ims[i].getAttribute('data-src'); if (v) ims[i].src = v; } }
  function awkFindTarget(info, id) { for (let i = 0; i < info.targets.length; i++) if (info.targets[i].id === id) return info.targets[i]; return null; }
  function awkTargetOf(info) { return awk.target ? awkFindTarget(info, awk.target) : null; }
  // 현재 고른 대상·제물이 각성 조건을 만족하는지 — 렌더·확인 모달·실행 전 모두 이 함수 하나로 판정
  function awkValidate(info, t, picked) {
    if (!t) return { ok: false, reason: 'no_target', gearOk: false, dustOk: false, dust: 0, have: info.dust, rows: [] };
    const rows = [];
    let bad = false;
    for (let i = 0; i < picked.length; i++) { const g = info.gear.find(function (x) { return x.id === picked[i]; }); if (!g || g.protected) bad = true; else rows.push(g); }
    let gearOk = false, needText = '';
    if (t.kind === 'myth') {
      gearOk = !bad && rows.length === 1 && rows[0].grade === 4;
      needText = '신화 장비 1개';
    } else {
      const hasConst = rows.some(function (g) { return g.grade === 5; });
      if (hasConst) { gearOk = !bad && rows.length === 1 && rows[0].grade === 5; }
      else gearOk = !bad && rows.length === 2 && rows.every(function (g) { return g.grade === 4; });
      needText = '성좌 장비 1개 또는 신화 장비 2개';
    }
    const dustOk = info.dust >= t.dust;
    return { ok: gearOk && dustOk, reason: !gearOk ? 'gear' : (!dustOk ? 'dust' : ''), gearOk: gearOk, dustOk: dustOk, dust: t.dust, have: info.dust, rows: rows, needText: needText };
  }
  function setAwakePanel(on) {
    awk.on = !!on;
    if (awk.on && swap.on) exitSwapMode('awake');
    if (elSkBody) elSkBody.classList.toggle('awake-on', awk.on);
    if (elSkAwake) elSkAwake.hidden = !awk.on;
    if (elSkAwakeBtn) { elSkAwakeBtn.classList.toggle('on', awk.on); elSkAwakeBtn.setAttribute('aria-pressed', awk.on ? 'true' : 'false'); elSkAwakeBtn.textContent = awk.on ? '🔮 각성 ✓' : '🔮 각성'; }
    if (awk.on) { Sound.ui(); renderAwake(); }
    return awk.on;
  }
  function awkRowHtml(g, t, pickedSet) {
    const allowed = !t ? false : (t.kind === 'myth' ? g.grade === 4 : (g.grade === 4 || g.grade === 5));
    const on = pickedSet[g.id] && allowed && !g.protected;
    const cls = 'awk-gear' + (on ? ' on' : '') + (g.protected ? ' prot' : '') + (allowed ? '' : ' dim');
    const tag = g.equipped ? '<i class="awk-tag eq">장착중</i>' : (g.locked ? '<i class="awk-tag lk">🔒 잠금</i>' : '');
    const lockBtn = g.equipped ? '' : ('<button type="button" class="awk-lock' + (g.locked ? ' on' : '') + '" data-awk-lock="' + g.id + '" aria-label="' + awkEscape(g.full) + (g.locked ? ' 잠금 해제' : ' 잠금') + '">' + (g.locked ? '🔓' : '🔒') + '</button>');
    const img = g.img ? ('<img class="awk-gimg" data-src="' + g.img + '" alt="" draggable="false">') : '<span class="awk-gimg ph" aria-hidden="true">✦</span>';
    return '<div class="' + cls + '" data-awk-gear="' + g.id + '" role="button" aria-pressed="' + (on ? 'true' : 'false') + '" data-grade="' + (g.grade + 1) + '" style="--tc:' + g.col + ';--tg:' + g.glow + '">' +
      img + '<span class="awk-gmain"><b>' + awkEscape(g.name) + '</b><em>' + g.gradeName + ' ' + g.sub + ' · ' + g.catName + ' ×' + g.owned + '</em></span>' + tag + lockBtn + '</div>';
  }
  function renderAwake() {
    if (!elSkAwake || !awk.on || !S10) return null;
    const info = combat.awakenInfo();
    if (awk.target && !awkFindTarget(info, awk.target)) { awk.target = null; awk.picked = []; }
    awk.picked = awk.picked.filter(function (id) { const g = info.gear.find(function (x) { return x.id === id; }); return !!(g && !g.protected); });
    const t = awkTargetOf(info);
    const pickedSet = {}; awk.picked.forEach(function (id) { pickedSet[id] = 1; });
    const v = awkValidate(info, t, awk.picked);
    let h = '<div class="awk-head"><b>🔮 스킬 각성</b><span>장비를 제물로 바쳐 <b>신화 · 성좌</b> 스킬을 100% 확정으로 얻어요 · 성좌는 각성 전용!</span></div>';
    h += '<div class="awk-dust"><span>✨ 별빛 가루</span><b>' + fmtNum(info.dust) + '</b><em>신화 각성 ' + fmtNum(info.myth.dust) + ' · 성좌 각성 ' + fmtNum(info.const.dust) + '</em></div>';
    // ① 대상 스킬
    h += '<div class="awk-sec"><div class="awk-sec-h"><i>1</i><b>대상 스킬</b><span>전설 이상 보유 스킬 · 같은 계열 상위 등급으로 각성 (강화 Lv 유지)</span></div>';
    if (!info.targets.length) {
      h += '<div class="awk-empty">각성할 수 있는 <b>전설 · 신화</b> 스킬이 없어요.<br>전설 이상 스킬을 먼저 소환·합성으로 획득하세요.</div>';
    } else {
      h += '<div class="awk-targets" role="listbox" aria-label="각성 대상 스킬">';
      info.targets.forEach(function (x) {
        const sel = awk.target === x.id;
        h += '<button type="button" class="awk-target' + (sel ? ' on' : '') + '" data-awk-target="' + x.id + '" aria-pressed="' + (sel ? 'true' : 'false') + '" data-grade="' + (x.grade + 1) + '" style="--tc:' + S10.gradeInfo(x.grade).col + ';--tg:' + S10.gradeInfo(x.grade).glow + '">' +
          '<img data-src="' + x.icon + '" alt="" draggable="false"><span><b>' + awkEscape(x.name) + '</b><em>' + x.gradeName + ' Lv.' + x.lv + ' ×' + x.count + ' → ' + (x.kind === 'myth' ? '신화' : '성좌') + '</em></span></button>';
      });
      h += '</div>';
    }
    h += '</div>';
    // ② 제물 장비
    if (t) {
      const conf = t.kind === 'myth' ? info.myth : info.const;
      const list = info.gear.filter(function (g) { return t.kind === 'myth' ? true : (g.grade === 4 || g.grade === 5); });
      h += '<div class="awk-sec"><div class="awk-sec-h"><i>2</i><b>제물 장비</b><span>' + v.needText + ' · 🛡️ 장착 장비와 🔒 잠금 장비는 항상 제외</span></div>';
      if (!list.length) h += '<div class="awk-empty">보유한 <b>신화 · 성좌</b> 장비가 없어요.<br>고급 장비를 먼저 획득하세요.</div>';
      else {
        h += '<div class="awk-gears" role="listbox" aria-label="각성 제물 장비 (장착·잠금 장비는 제외)">';
        list.forEach(function (g) { h += awkRowHtml(g, t, pickedSet); });
        h += '</div>';
      }
      h += '</div>';
      // ③ 결과 미리보기 + 실행
      const pickedNames = v.rows.map(function (g) { return g.full; });
      h += '<div class="awk-sec awk-result"><div class="awk-sec-h"><i>3</i><b>' + conf.label + ' 결과</b><span>100% 확정</span></div>';
      h += '<div class="awk-preview"><span class="awk-pv-from">' + awkEscape(t.fullName) + ' Lv.' + t.lv + '</span><i aria-hidden="true">→</i><span class="awk-pv-to" data-grade="' + (conf.toGrade + 1) + '">' + awkEscape(t.nextName) + ' Lv.' + t.lv + '</span></div>';
      h += '<div class="awk-cost"><span>제물 장비 <b>' + (pickedNames.length ? awkEscape(pickedNames.join(' + ')) : '미선택') + '</b></span><span>✨ 별빛 가루 <b class="' + (v.dustOk ? '' : 'lack') + '">' + fmtNum(t.dust) + '</b> / 보유 ' + fmtNum(info.dust) + '</span></div>';
      h += '<button type="button" class="awk-go" id="awkGo"' + (v.ok ? '' : ' disabled') + ' aria-disabled="' + (v.ok ? 'false' : 'true') + '">🔮 ' + conf.label + ' 진행 →</button>';
      h += '<div class="awk-note">' + (v.ok ? '확인을 누르면 2단계 확인 모달에서 제물 장비와 획득 스킬을 정확히 보여 줘요.' : (!v.gearOk ? ('제물 장비 조건: ' + v.needText) : ('✨ 별빛 가루가 부족해요 · ' + fmtNum(t.dust - info.dust) + ' 더 필요'))) + '</div>';
      h += '</div>';
    }
    elSkAwake.innerHTML = h;
    awkFixImgs(elSkAwake);
    elSkAwake.dataset.target = awk.target || '';
    elSkAwake.dataset.can = v.ok ? '1' : '0';
    return { target: awk.target, picked: awk.picked.slice(), ok: v.ok, v: v };
  }
  function awkPickTarget(id) {
    awk.target = (awk.target === id) ? null : id;
    awk.picked = [];
    Sound.ui(); renderAwake();
    return { target: awk.target };
  }
  function awkToggleGear(id) {
    const info = combat.awakenInfo(); const t = awkTargetOf(info); if (!t) return { ok: false, reason: 'no_target' };
    const g = info.gear.find(function (x) { return x.id === id; }); if (!g) return { ok: false, reason: 'unknown' };
    if (g.protected) { Sound.deny(); return { ok: false, reason: g.equipped ? 'gear_equipped' : 'gear_locked', id: id }; }
    const allowed = t.kind === 'myth' ? g.grade === 4 : (g.grade === 4 || g.grade === 5);
    if (!allowed) { Sound.deny(); return { ok: false, reason: 'gear_grade', id: id }; }
    const at = awk.picked.indexOf(id);
    if (at >= 0) awk.picked.splice(at, 1);
    else if (t.kind === 'myth') awk.picked = [id];
    else if (g.grade === 5) awk.picked = [id];
    else { awk.picked = awk.picked.filter(function (x) { return (info.gear.find(function (y) { return y.id === x; }) || {}).grade === 4; }); if (awk.picked.length >= 2) awk.picked.shift(); awk.picked.push(id); }
    Sound.ui(); renderAwake();
    return { ok: true, picked: awk.picked.slice() };
  }
  function awkCloseModal() {
    if (!elAwakeModal) return false;
    awk.step = 0; awk.conf = null;
    elAwakeModal.classList.remove('on'); elAwakeModal.setAttribute('aria-hidden', 'true');
    return true;
  }
  function paintAwakeModal() {
    if (!elAwakeCard || !awk.conf) return false;
    const c = awk.conf, t = c.target;
    const conf = c.kind === 'myth' ? '신화 각성' : '성좌 각성';
    let names = '';
    c.gearRows.forEach(function (g) { names += '<li><b>' + awkEscape(g.full) + '</b><span>' + g.catName + ' ×' + g.owned + (g.locked ? ' · 🔒 잠금' : '') + '</span></li>'; });
    let h = '<div class="awk-m-head"><span class="awk-m-step">' + c.step + ' / 2</span><h3 class="awk-m-title" id="awkTitle">🔮 ' + conf + (c.step === 1 ? ' · 확인' : ' · 최종 확인') + '</h3></div>';
    h += '<div class="awk-m-body">';
    h += '<div class="awk-m-row"><span>대상 스킬</span><b>' + awkEscape(t.fullName) + ' Lv.' + t.lv + ' → ' + awkEscape(t.nextName) + ' Lv.' + t.lv + '</b></div>';
    h += '<div class="awk-m-row"><span>제물 장비 <em>(영구 소멸)</em></span><ul class="awk-m-gear">' + names + '</ul></div>';
    h += '<div class="awk-m-row"><span>소모 ✨ 별빛 가루</span><b>' + fmtNum(t.dust) + ' → 잔여 ' + fmtNum(Math.max(0, c.have - t.dust)) + '</b></div>';
    if (c.step === 1) {
      h += '<p class="awk-m-desc">다음 단계에서 제물 장비와 획득 스킬을 한 번 더 확인합니다. 아직 아무것도 소모되지 않았어요.</p>';
      h += '<div class="awk-m-foot"><button type="button" class="awk-m-btn cancel" id="awkCancel">취소</button><button type="button" class="awk-m-btn next" id="awkNext">다음 단계 →</button></div>';
    } else {
      h += '<p class="awk-m-desc warn">⚠️ 제물 장비 ' + c.gearRows.length + '개와 스킬 카드 1장이 <b>영구 소멸</b>합니다 · 되돌릴 수 없어요!</p>';
      h += '<div class="awk-m-foot"><button type="button" class="awk-m-btn cancel" id="awkBack">← 이전</button><button type="button" class="awk-m-btn go" id="awkConfirm">각성 확정!</button></div>';
    }
    h += '</div>';
    elAwakeCard.innerHTML = h;
    return true;
  }
  function openAwakeConfirm() {
    const info = combat.awakenInfo(); const t = awkTargetOf(info); const v = awkValidate(info, t, awk.picked);
    if (!t || !v.ok) { Sound.deny(); return { ok: false, reason: v.reason || 'no_target' }; }
    awk.conf = { target: t, kind: t.kind, gearIds: awk.picked.slice(), gearRows: v.rows.slice(), have: info.dust, step: 1 };
    awk.step = 1;
    paintAwakeModal();
    if (elAwakeModal) { elAwakeModal.classList.add('on'); elAwakeModal.setAttribute('aria-hidden', 'false'); }
    Sound.ui();
    return { ok: true, step: 1 };
  }
  function awakeModalStep(n) {
    if (!awk.conf) return false;
    awk.conf.step = n; awk.step = n; paintAwakeModal(); Sound.ui(); return true;
  }
  function doAwakeConfirm() {
    if (!awk.conf) return { ok: false, reason: 'noconf' };
    const c = awk.conf;
    const r = combat.awakenSkill(c.target.id, c.gearIds);
    awkCloseModal();
    if (r.ok) {
      Sound.summon(r.grade); Sound.equip();
      saveProgress(); saveEquip(); saveSkills(); refreshHud(); refreshSkillGrid();
      awk.target = null; awk.picked = [];
      renderAwake();
      showShopToast('🔮 각성 성공! ' + S10.byId(r.from).fullName + ' → ' + r.toName + ' (Lv.' + r.lv + ' · 장비 ' + r.gear.length + '개 소멸)', 3200);
    } else {
      Sound.deny();
      const msg = r.reason === 'dust' ? '별빛 가루가 부족해요' : r.reason === 'gear_equipped' ? '장착 중인 장비는 제물이 될 수 없어요' : r.reason === 'gear_locked' ? '잠금 장비는 제물이 될 수 없어요' : r.reason === 'gear_need' ? '제물 장비 조건이 맞지 않아요' : r.reason === 'gear_count' ? '보유 수량이 부족해요' : '각성할 수 없어요';
      showShopToast(msg);
      renderAwake();
    }
    return r;
  }
  if (elSkAwake) elSkAwake.addEventListener('click', function (e) {
    const tEl = e.target.closest ? e.target.closest('[data-awk-target]') : null;
    if (tEl) { awkPickTarget(tEl.getAttribute('data-awk-target')); return; }
    const lEl = e.target.closest ? e.target.closest('[data-awk-lock]') : null;
    if (lEl) {
      e.stopPropagation();
      const id = lEl.getAttribute('data-awk-lock');
      const r = combat.toggleEquipLock(id);
      if (r.ok) { saveEquip(); Sound.equip(); }
      else Sound.deny();
      renderAwake();
      return;
    }
    const gEl = e.target.closest ? e.target.closest('[data-awk-gear]') : null;
    if (gEl) { awkToggleGear(gEl.getAttribute('data-awk-gear')); return; }
    const go = e.target.closest ? e.target.closest('#awkGo') : null;
    if (go) { openAwakeConfirm(); return; }
  });
  if (elAwakeModal) elAwakeModal.addEventListener('click', function (e) {
    if (e.target === elAwakeModal || (e.target && e.target.classList && e.target.classList.contains('awk-pos'))) { Sound.ui(); awkCloseModal(); return; }
    const id = e.target && e.target.id;
    if (id === 'awkCancel') { Sound.ui(); awkCloseModal(); }
    else if (id === 'awkNext') awakeModalStep(2);
    else if (id === 'awkBack') awakeModalStep(1);
    else if (id === 'awkConfirm') doAwakeConfirm();
  });
  if (elSkAwakeBtn) elSkAwakeBtn.addEventListener('click', function (e) { e.stopPropagation(); setAwakePanel(!awk.on); });

  function doSkAuto() {
    if (swap.on) exitSwapMode('auto');
    const r = combat.autoEquipSkills();
    if (r.ok && r.changed && r.changed.length) {
      Sound.equip(); popEl(elSkAuto);
      saveSkills(); refreshHud(); refreshSkillGrid();
      showShopToast('보유 최강 스킬 자동 장착! ' + r.slots.filter(Boolean).map(function (id) { return S10.byId(id).familyName; }).join(' · '));
    } else { Sound.ui(); denyEl(elSkAuto); }
    return r;
  }
  // ══════════════ 🎰 승격(페이크 아웃) 공개 연출 — 실제 당첨 등급은 절대 바꾸지 않는다 ══════════════
  //  · 실제 등급(0-based: 0 일반 … 5 성좌)이 희귀~성좌일 때 일정 확률로 낮은 등급처럼 먼저 등장 → 덜덜덜 → 번쩍 승격
  //  · 영웅 25% · 전설 40% · 신화 60% · 성좌 80% (희귀 12%) · 1~2단 승격(가짜 → [중간] → 실제) — 확률표/추첨 결과는 100% 그대로
  const PROMO_RATE = [0, 0.12, 0.25, 0.40, 0.60, 0.80];
  function promoMakePlan(realIdx) {
    const r = PROMO_RATE[realIdx] || 0;
    if (!r || Math.random() >= r) return null;
    const r2 = Math.random(), r3 = Math.random();
    if (r2 < 0.55) {
      // 1단 승격 (2단계): fake → real
      let fake = Math.max(0, realIdx - 1 - (r3 < 0.35 ? 1 : 0));
      if (realIdx >= 4 && r3 < 0.18) fake = 0;                 // 신화·성좌는 가끔 '일반'부터
      if (fake >= realIdx) fake = Math.max(0, realIdx - 1);
      return { stages: [fake, realIdx], real: realIdx };
    }
    // 2단 승격 (3단계): fake → mid → real (예: 일반 → 영웅 → 성좌)
    let fake = Math.max(0, realIdx - 2 - (r3 < 0.3 ? 1 : 0));
    if (realIdx >= 3 && r3 < 0.16) fake = 0;
    let mid = Math.max(fake + 1, realIdx - 1);
    if (mid >= realIdx) mid = realIdx - 1;
    if (mid <= fake) return { stages: [fake, realIdx], real: realIdx };
    return { stages: [fake, mid, realIdx], real: realIdx };
  }
  let revealPromoTimers = [];
  let revealPromoActive = false;
  let revealItemRefs = [];
  function clearRevealPromo() {
    for (let i = 0; i < revealPromoTimers.length; i++) clearTimeout(revealPromoTimers[i]);
    revealPromoTimers.length = 0; revealPromoActive = false;
  }
  function settleRevealPromo() {
    clearRevealPromo();
    for (let i = 0; i < revealItemRefs.length; i++) { const r = revealItemRefs[i]; if (r) r.settle(true); }
    revealItemRefs = [];
  }
  function runRevealPromo(plan, refs) {
    clearRevealPromo();
    revealPromoActive = true;
    const st = plan.stages;
    let t = 430;   // 가짜 등급으로 잠깐 등장
    for (let si = 1; si < st.length; si++) {
      const gi = st[si], last = si === st.length - 1;
      revealPromoTimers.push(setTimeout(function () {
        if (!revealPromoActive) return;
        Sound.promoShake(0.5);
        refs.forEach(function (r) { r.shake(); });
      }, t));
      t += 540;
      revealPromoTimers.push(setTimeout(function () {
        if (!revealPromoActive) return;
        Sound.promoUp(gi + 1);
        refs.forEach(function (r) { r.setStage(gi, last); });
        if (last) revealPromoActive = false;
      }, t));
      t += last ? 0 : 380;
    }
  }
  function onRevealClick() {
    if (revealPromoActive) { settleRevealPromo(); return; }   // 진행 중 탭 = 승격 즉시 공개 (닫힘 아님)
    revealHold = false; revealHoldSk = false;
    hideReveal(); hideSkReveal();
  }
  let revealHoldSk = false, skRevealTimer = 0;
  function hideSkReveal() {
    clearTimeout(skRevealTimer); clearTimeout(rvFxTimer);
    clearRevealPromo(); revealItemRefs = [];
    if (elSkReveal) { elSkReveal.classList.remove('on', 'fx-title-hide'); elSkReveal.innerHTML = ''; elSkReveal.setAttribute('aria-hidden', 'true'); delete elSkReveal.dataset.fxg; }
  }
  // 스킬 소환 결과 리빌 — 최고 등급 색 플래시 + 카드 순차 팝 (NEW · 장착 진화 배지)
  //  🎰 2026-12-27: 자동으로 닫히지 않는다 (타이머 제거) · [확인] 또는 명시적 탭으로만 닫힘 · 1회는 승격 페이크 아웃
  function showSkReveal(results, count) {
    if (!elSkReveal || !results || !results.length || !S10) return;
    clearTimeout(skRevealTimer);
    clearRevealPromo(); revealItemRefs = [];
    elSkReveal.classList.remove('fx-title-hide');
    const best = results.reduce(function (a, r) { return r.grade > a ? r.grade : a; }, 1);
    const bt = S10.gradeInfo(best);
    elSkReveal.innerHTML = '';
    elSkReveal.style.setProperty('--tc', bt.col);
    elSkReveal.style.setProperty('--tg', bt.glow);
    const flash = document.createElement('div'); flash.className = 'rv-flash'; elSkReveal.appendChild(flash);
    if (count || results.length > 1) {
      const ttl = document.createElement('div'); ttl.className = 'rv-title';
      ttl.textContent = '스킬 소환 ' + (results.length > 1 ? results.length + '연차' : '1회');
      elSkReveal.appendChild(ttl);
    }
    const one = results.length === 1;
    const plan = one ? promoMakePlan(Math.max(0, Math.min(5, (results[0].grade | 0) - 1))) : null;
    const row = document.createElement('div'); row.className = 'rv-row' + (one ? ' one' : '');
    results.forEach(function (r, i) {
      const it = S10.byId(r.id), t = S10.gradeInfo(r.grade);
      const el = document.createElement('div');
      el.className = 'rv-item' + (one ? ' one' : '');
      el.dataset.grade = String(r.grade); el.dataset.id = r.id;
      el.style.setProperty('--tc', t.col); el.style.setProperty('--tg', t.glow);
      el.style.animationDelay = (0.06 + i * 0.09) + 's';
      const im = document.createElement('img'); im.className = 'rv-sword rv-skill-ico'; im.src = it.icon; im.alt = ''; im.draggable = false;
      const bd = document.createElement('i'); bd.className = 'rv-badge'; bd.textContent = t.name;
      const nm = document.createElement('b'); nm.className = 'rv-name'; nm.textContent = it.familyName;
      el.appendChild(im); el.appendChild(bd); el.appendChild(nm);
      if (r.isNew) { const nw = document.createElement('span'); nw.className = 'rv-new'; nw.textContent = 'NEW'; el.appendChild(nw); }
      if (r.equipped) { const eqb = document.createElement('span'); eqb.className = 'rv-eqb'; eqb.textContent = '장착 진화'; el.appendChild(eqb); }
      if (plan) {
        const q = document.createElement('span'); q.className = 'rv-q'; q.setAttribute('aria-hidden', 'true'); q.textContent = '?'; el.appendChild(q);
        const g0 = S10.gradeInfo(plan.stages[0] + 1);
        el.classList.add('promo-fake');
        el.style.setProperty('--tc', g0.col); el.style.setProperty('--tg', g0.glow);
        bd.textContent = g0.name; nm.textContent = '???';
        el.dataset.promo = plan.stages.join('>');
        elSkReveal.style.setProperty('--tc', g0.col); elSkReveal.style.setProperty('--tg', g0.glow);
        revealItemRefs.push({
          shake: function () { el.classList.remove('promo-up'); void el.offsetWidth; el.classList.add('promo-shake'); },
          setStage: function (gi, isLast) {
            const g = S10.gradeInfo(gi + 1);
            el.classList.remove('promo-shake'); el.style.setProperty('--tc', g.col); el.style.setProperty('--tg', g.glow);
            elSkReveal.style.setProperty('--tc', g.col); elSkReveal.style.setProperty('--tg', g.glow);
            if (isLast) {
              el.classList.remove('promo-fake');
              bd.textContent = t.name; nm.textContent = it.familyName;
              el.dataset.promoSettled = '1';
              fireRvBurst(elSkReveal, gi + 1, 'promo');   // 🎰💥 페이크 아웃 승격 — 영웅+ 실제 등급 공개 순간
            } else { bd.textContent = g.name; }
            el.classList.remove('promo-up'); void el.offsetWidth; el.classList.add('promo-up');
          },
          settle: function () { this.setStage(Math.max(0, Math.min(5, (r.grade | 0) - 1)), true); }
        });
      }
      row.appendChild(el);
    });
    elSkReveal.appendChild(row);
    const hint = document.createElement('div'); hint.className = 'rv-hint';
    hint.textContent = '자동으로 닫히지 않아요 · [확인]으로 닫기';
    elSkReveal.appendChild(hint);
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'rv-ok'; ok.textContent = '확인';
    elSkReveal.appendChild(ok);
    delete elSkReveal.dataset.fxg;
    elSkReveal.classList.add('on');
    elSkReveal.setAttribute('aria-hidden', 'false');
    if (plan) runRevealPromo(plan, revealItemRefs);
    else {
      const bestG = results.reduce(function (a, r) { return Math.max(a, r.grade | 0); }, 0);
      if (bestG >= 3) fireRvBurst(elSkReveal, bestG, 'reveal');   // 🎰💥 1연차(스킬) 영웅+ 공개 순간
    }
  }
  function doSkSummon(n) {
    if (swap.on) exitSwapMode('summon');
    const cnt = n >= 30 ? 30 : n >= 10 ? 10 : 1;
    const btn = (sumBtns.skill && sumBtns.skill[cnt]) || null;
    const r = combat.summonSkills(cnt, SUM.skill.lv);
    if (!r.ok) {
      Sound.deny(); denyEl(btn); refreshSkillGrid();
      if (r.reason === 'gems') showShopToast('별빛 다이아가 부족해요 · 💎 ' + fmtNum(r.cost) + ' 필요');
      return r;
    }
    const best = r.results.reduce(function (a, x) { return x.grade > a ? x.grade : a; }, 1);
    Sound.summon(cnt >= 10 ? Math.min(3, best) : best);
    popEl(btn);
    const gifts = addSummonCount(r.results.length, 'skill');   // 누적 소환 +30/+10/+1 · 레벨업 확정 보상
    if (Missions) Missions.track('summons', r.results.length);
    saveSkills(); refreshHud(); refreshSkillGrid();
    if (cnt >= 10) openGacha('skill', r.results, { cat: null, gifts: gifts, cost: r.cost, n: cnt });
    else {
      if (gifts.length) showShopToast('🎁 스킬 소환 Lv.' + SUM.skill.lv + ' 달성! ' + gifts[0].full + ' 지급', 3200);
      showSkReveal(r.results, r.results.length);
    }
    r.gifts = gifts; r.summonLv = SUM.skill.lv; r.pool = 'skill';
    return r;
  }
  // ⚔️⚡ 버프 HUD 칩 — 발동 중인 버프만 표시 (ATK +XX% · 8s + 줄어드는 바)
  function refreshBuffChips() {
    const pb = S.pb || {};
    const list = [['batk', elChipBatk, elChipBatkTxt, elChipBatkSec, elChipBatkFill], ['bspd', elChipBspd, elChipBspdTxt, elChipBspdSec, elChipBspdFill], ['shield', elChipShield, elChipShieldTxt, elChipShieldSec, elChipShieldFill]];
    for (let i = 0; i < list.length; i++) {
      const fam = list[i][0], box = list[i][1], txt = list[i][2], sec = list[i][3], fill = list[i][4];
      if (!box) continue;
      const p = pb[fam];
      const on = !!(p && p.active && p.pct > 0);
      if (!on) {
        if (chipCache[fam] !== 'off') { chipCache[fam] = 'off'; box.classList.remove('on', 'pop'); box.setAttribute('aria-hidden', 'true'); }
        continue;
      }
      const left = Math.max(0, p.left || 0), dur = p.dur || 1;
      const sig = Math.round(p.pct * 10) + '|' + left.toFixed(1) + '|' + dur;
      if (chipCache[fam] === sig) continue;
      const wasOff = chipCache[fam] === 'off';
      chipCache[fam] = sig;
      if (txt) txt.textContent = (fam === 'batk' ? 'ATK +' : fam === 'shield' ? '보호막 ' : 'SPD +') + S10.pctText(p.pct) + '%' + (fam === 'shield' && p.dr ? ' · 피해−' + S10.pctText(p.dr) + '%' : '');
      if (sec) sec.textContent = left.toFixed(1) + 's';
      if (fill) fill.style.width = Math.max(0, Math.min(100, (left / dur) * 100)).toFixed(1) + '%';
      box.classList.add('on'); box.setAttribute('aria-hidden', 'false');
      if (wasOff) { box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); }
    }
  }

  // ───────── 저장 ─────────
  function saveProgress() {
    try {
      const d = combat.serialize();
      localStorage.setItem(K.gold, String(d.gold));
      localStorage.setItem(K.kills, String(d.kills));
      localStorage.setItem(K.stage, String(d.stage));
      localStorage.setItem(K.stageKills, String(d.stageKills));
      localStorage.setItem(K.lvAtk, String(d.lvAtk));
      localStorage.setItem(K.lvHp, String(d.lvHp));
      localStorage.setItem(K.lvSpd, String(d.lvSpd));
      localStorage.setItem(K.lvCritDmg, String(d.lvCritDmg));
      localStorage.setItem(K.lvCrit, String(d.lvCrit));
      localStorage.setItem(K.lvNebulaDmg, String(d.lvNebulaDmg));
      localStorage.setItem(K.lvNebula, String(d.lvNebula));
      localStorage.setItem(K.gems, String(d.gems));
      localStorage.setItem(K.dust, String(d.dust));
      localStorage.setItem(K.lv, String(d.lv));
      localStorage.setItem(K.exp, String(d.exp));
      localStorage.setItem(K.sp, String(d.sp));
      localStorage.setItem(K.stStr, String(d.stStr));
      localStorage.setItem(K.stCrit, String(d.stCrit));
      localStorage.setItem(K.stGold, String(d.stGold));
      localStorage.setItem(K.mastery, String(d.mastery | 0));   // 🆕 v3.7 별빛 숙련도
      localStorage.setItem(K.s10Owned, JSON.stringify(d.s10Owned));
      localStorage.setItem(K.s10Lv, JSON.stringify(d.s10Lv));
      localStorage.setItem(K.s10Presets, JSON.stringify(d.s10Presets));
      localStorage.setItem(K.s10ActivePreset, String(d.s10ActivePreset));
      // 🛠️ v3.2.7 (#9) — 보스 실패 후 파밍 고정(bossGate) 도 세이브에 저장/해제 (재접속 시 자동 보스 진입 방지)
      if (d.bossGate) localStorage.setItem(K.bossGate, JSON.stringify({ stage: d.bossGate.stage | 0, from: d.bossGate.from | 0 }));
      else localStorage.removeItem(K.bossGate);
    } catch (e) { /* 저장 실패해도 플레이는 계속 */ }
  }
  function saveOne(key, value) {
    try { localStorage.setItem(K[key], String(value)); } catch (e) { /* noop */ }
  }
  function saveWeapons() { saveEquip(); }
  // 3부위 장비 저장 — 무기 보유/장착은 기존 키(v2.weapons · v2.eqWeapon) 그대로, 방어구·반지·강화 +N 은 v2.equip3 한 키
  function saveEquip() {
    try {
      localStorage.setItem(K.weapons, JSON.stringify(S.weapons));
      localStorage.setItem(K.eqWeapon, String(S.weapon));
      localStorage.setItem(K.equip3, JSON.stringify({ enh: S.enh, armorOwned: S.armorOwned, armor: S.armor, ringOwned: S.ringOwned, ring: S.ring, lock: S.lock }));
    } catch (e) { /* 저장 실패해도 플레이는 계속 */ }
  }
  function saveSkills() {
    try {
      const d = combat.serialize();
      localStorage.setItem(K.s10Owned, JSON.stringify(d.s10Owned));
      localStorage.setItem(K.s10Lv, JSON.stringify(d.s10Lv));
      localStorage.setItem(K.s10Presets, JSON.stringify(d.s10Presets));
      localStorage.setItem(K.s10ActivePreset, String(d.s10ActivePreset));
    } catch (e) { /* 저장 실패해도 플레이는 계속 */ }
  }

  // ══════════════ ⚔️🛡️💍 3부위 장비 (PREVIEW 2026-12-25 · ZIP (10)) — 무기 24종 · 방어구 24종 · 반지 24종 (6등급 × T1→T4) ══════════════
  //  · 장비 탭: [무기 | 방어구 | 반지] 서브탭 · 총 보유 효과(ATK% / HP% / 증폭%) · 공격력/최대 HP · 최강 자동 장착 · 일괄 합성 · 💎 소환
  //  · 카드 탭 → 상세 팝업 [강화 | 합성]: 장착 효과(현재 ▶ 다음) · 보유 효과(OWNED_RATE 누적 · 15%) · ◀ ▶ 넘김 · ✨ 별빛 가루 강화 · 5개 합성 → 다음 단계
  const E3 = window.V2Equip3;
  const eqCards = [];
  let eqOpen = false;
  let eqCat = 'weapon';

  // ══════════════ 🎰 소환 레벨 · 확률표 · 10/30연차 결과 모달 (2026-12-25 PREVIEW) ══════════════
  //  · 🆕 2026-12-30 v2.1 — 소환 레벨 4풀 분리: weapon · armor · accessory(반지) · skill 각자 누적(v2.summon*_<풀>) → 소환 Lv.1~10(V2Summon)
  //  · 레벨업 시 '그 레벨을 만든 소환의 풀'로 확정 보상 1종 지급(풀마다 gift 기록으로 중복 지급 방지)
  //  · 소환 패널의 컴팩트 진행 바(소환 Lv.N · 현재/다음) + [확률표] 팝업 + #gachaModal(6×5 / 5×2)
  // 🆕 ✨ 소환 서브탭 4카드 버튼 맵 — sumBtns[cat][1|10|30] (buildSummonCards 가 채운다)
  const sumBtns = { weapon: {}, armor: {}, ring: {}, skill: {} };
  const elEqOddsBtn = null, elSkOddsBtn = null;   // 확률표 버튼 → ✨ 소환 서브탭 상단 #smOddsBtn 하나로 통일
  const elGachaModal = document.getElementById('gachaModal');
  const elGcCard = document.getElementById('gcCard');
  const elGcGrid = document.getElementById('gcGrid');
  const elGcSummary = document.getElementById('gcSummary');
  const elGcKicker = document.getElementById('gcKicker');
  const elGachaTitle = document.getElementById('gachaTitle');
  const elGcGift = document.getElementById('gcGift');
  const elGcAgain = document.getElementById('gcAgain');
  const elGcAgainTxt = document.getElementById('gcAgainTxt');
  const elGcAgainCost = document.getElementById('gcAgainCost');
  const elGcOk = document.getElementById('gcOk');
  const elGcSkip = document.getElementById('gcSkip');
  const elGcFlash = document.getElementById('gcFlash');
  const elGcBg = document.getElementById('gcBg');
  const elGcFinale = document.getElementById('gcFinale');
  const elGcCircle = document.getElementById('gcCircle');
  const elGcCircleImg = document.getElementById('gcCircleImg');
  const elGcFeature = document.getElementById('gcFeature');
  const PCK = window.V2PackGacha || null;   // 🎰 ZIP(9) 픽셀 소환 연출 팩 — data/pack_gacha.js
  const elSoModal = document.getElementById('summonOddsModal');
  const elSoBody = document.getElementById('soBody');
  const elSoSub = document.getElementById('soSub');
  let slvSig = '';
  const gca = { open: false, done: true, skipped: false, phase: 'idle', kind: 'equip', cat: 'weapon', n: 30, cost: 90,
    results: [], grades: [], cells: [], cellMeta: [], promos: [], promoCount: 0, chips: {}, gifts: [], timers: [], revealed: 0, lastSfx: 0, endT: 0, lastKind: 'weapon',
    idx: 0, bestIdx: 0, bestG: 0, speed: 1, circleKey: '', revealedCounts: {} };
  // 🆕 v2.6 (클로즈 베타 피드백 "뽑기 스포") — 카드가 실제로 열리기 전에는 최고 등급을 미리 알 수 있는 것을 아무것도 그리지 않는다
  //   · 요약 칩(등급별 획득 수)은 공개된 카드만큼만 단계적으로 등장 (열기 전 0개 · 스킵/완료 시 최종 카운트로 한 번에)
  //   · 닫힌 카드 DOM 에는 data-g(등급)·등급색(--tc/--tg/--aura)·등급 배지·아이콘·이름·aria-label 이 없다 (gcApplyReal 이 공개 순간에 적용)
  //   · 빛기둥(gcBurst)은 기존처럼 실제 공개 순간(gcRevealCell·승격 정산·피날레·스킵)에만
  let gcTimer = 0, gcFinTimer = 0;
  const so = { open: false };

  // ══════════════ 🎰💥 등급별 빛기둥 + 화면 번쩍 + 획득 배너 — 뽑기 전용 (2026-12-27 PREVIEW) ══════════════
  //  · 사용자 피드백: 사냥 드랍에 있던 화면 번쩍·거대한 빛기둥·큰 획득 배너를 뽑기(영웅·전설·신화·성좌) 리빌/승격 순간으로 이동
  //  · 1연차(eqReveal·skReveal) · 10/30연차 그리드(#gachaModal) · 페이크 아웃 승격 — 실제 등급이 공개되는 순간에만 터진다
  //  · 🧹 2026-12-27 색 통일 — 빛기둥·번쩍·배너 색 = 카드 등급 테두리 색(E3/S10 GRADES col)과 100% 동일
  //    영웅 #ff9447(주황) · 전설 #ffd04a(금) · 신화 #c98bff(보라) · 성좌 #7cf5ff(하늘) — CSS .gfx.g3~g6 / #gcBanner / .gc-flash 와 같은 값
  const GACHA_FX = {
    3: { key: 'hero',          name: '영웅', banner: '✨ 영웅 획득!', flash: 'soft',    dur: 1500, stars: 6,  col: '#ff9447' },
    4: { key: 'legend',        name: '전설', banner: '🌟 전설 획득!', flash: 'strong',  dur: 1800, stars: 8,  col: '#ffd04a' },
    5: { key: 'myth',          name: '신화', banner: '💜 신화 획득!', flash: 'strong',  dur: 1800, stars: 10, col: '#c98bff' },
    6: { key: 'constellation', name: '성좌', banner: '🌌 성좌 획득!', flash: 'explode', dur: 2300, stars: 14, col: '#7cf5ff' },
  };
  const gachaFx = { gc: { count: 0, byGrade: { 3: 0, 4: 0, 5: 0, 6: 0 }, last: null, history: [] }, rv: { count: 0, byGrade: { 3: 0, 4: 0, 5: 0, 6: 0 }, last: null, history: [] } };
  let gcFxTimer = 0, rvFxTimer = 0;
  let elGcBurst = null, elGcBanner = null;
  if (elGachaModal) {
    elGcBurst = document.createElement('div');
    elGcBurst.id = 'gcBurst'; elGcBurst.className = 'gfx gc-gfx'; elGcBurst.setAttribute('aria-hidden', 'true');
    elGcBanner = document.createElement('div');
    elGcBanner.id = 'gcBanner'; elGcBanner.className = 'gc-banner'; elGcBanner.setAttribute('role', 'status'); elGcBanner.setAttribute('aria-live', 'polite'); elGcBanner.setAttribute('aria-hidden', 'true');
    elGachaModal.appendChild(elGcBurst); elGachaModal.appendChild(elGcBanner);
  }
  // 빛기둥 + 링 + 별가루 + 번쩍 DOM 구성 (등급 색은 .g3~.g6 CSS 변수)
  function gfxBuild(el, g) {
    const fx = GACHA_FX[g]; if (!el || !fx) return;
    el.className = 'gfx ' + (el.id === 'gcBurst' ? 'gc-gfx ' : 'rv-burst ') + 'g' + g + ' fl-' + fx.flash;
    let h = '<i class="gb-flash"></i><i class="gb-pillar"></i><i class="gb-ring"></i>';
    for (let k = 0; k < fx.stars; k++) {
      const spread = fx.stars >= 10 ? 90 : 62;
      const dx = Math.round(Math.sin(k * 2.3 + g) * spread * (0.35 + 0.65 * (((k * 37) % 11) / 10)));
      const dy = -(54 + ((k * 53) % 130) + fx.stars * 4);
      const sd = (0.03 + (k % 5) * 0.045).toFixed(2);
      h += '<i class="gb-star" style="--dx:' + dx + 'px;--dy:' + dy + 'px;--sd:' + sd + 's"></i>';
    }
    el.innerHTML = h;
  }
  function rvFxEnsure(host) {
    if (!host) return null;
    let b = host.querySelector('.rv-burst');
    if (!b) { b = document.createElement('div'); b.className = 'gfx rv-burst'; b.setAttribute('aria-hidden', 'true'); host.insertBefore(b, host.firstChild); }
    let bn = host.querySelector('.rv-banner');
    if (!bn) { bn = document.createElement('div'); bn.className = 'rv-banner'; bn.setAttribute('role', 'status'); bn.setAttribute('aria-live', 'polite'); bn.setAttribute('aria-hidden', 'true'); host.appendChild(bn); }
    return b;
  }
  // 1연차 리빌(eqReveal / skReveal) — 실제 등급 공개·승격 순간
  function fireRvBurst(host, g, source) {
    g = g | 0; const fx = GACHA_FX[g]; if (!host || !fx) return false;
    const b = rvFxEnsure(host), bn = host.querySelector('.rv-banner');
    gfxBuild(b, g);
    void b.offsetWidth; b.classList.add('on');
    host.dataset.fxg = String(g);
    host.classList.add('fx-title-hide');   // 배너가 상단 제목 줄을 대신한다 (배너 끝나면 제목 복귀)
    if (bn) {
      bn.className = 'rv-banner g' + g + ' on'; bn.dataset.g = String(g); bn.textContent = fx.banner; bn.setAttribute('aria-hidden', 'false');
      clearTimeout(rvFxTimer);
      rvFxTimer = setTimeout(function () { bn.classList.remove('on'); bn.setAttribute('aria-hidden', 'true'); host.classList.remove('fx-title-hide'); }, fx.dur);
    }
    gachaFx.rv.count++; gachaFx.rv.byGrade[g] = (gachaFx.rv.byGrade[g] || 0) + 1;
    gachaFx.rv.last = { g: g, key: fx.key, banner: fx.banner, flash: fx.flash, source: source || '', host: host.id, at: Math.round(performance.now()) };
    gachaFx.rv.history.push(gachaFx.rv.last); if (gachaFx.rv.history.length > 40) gachaFx.rv.history.shift();
    return true;
  }
  // 10·30연차 그리드 / 피날레 — 실제 등급 공개 순간 (rect = 빛기둥 뿌리 기준 카드)
  function fireGcBurst(g, opts) {
    g = g | 0; const fx = GACHA_FX[g]; if (!elGcBurst || !fx) return false;
    opts = opts || {};
    const vw = (window.innerWidth >= 560 ? 480 : window.innerWidth) || 390, vh = window.innerHeight || 844;   // v3.3 PC 컬럼 기준
    let x = Math.round(vw / 2), yBase = Math.round(vh * 0.62);
    const r = opts.rect;
    if (r) { x = Math.round(r.left + r.width / 2); yBase = Math.round(r.bottom - Math.min(10, r.height * 0.12)); }
    elGcBurst.style.setProperty('--bx', x + 'px');
    elGcBurst.style.setProperty('--by', Math.max(0, Math.round(vh - yBase)) + 'px');
    gfxBuild(elGcBurst, g);
    void elGcBurst.offsetWidth; elGcBurst.classList.add('on');
    if (elGcBanner) {
      elGcBanner.className = 'gc-banner g' + g + ' on'; elGcBanner.dataset.g = String(g); elGcBanner.textContent = fx.banner; elGcBanner.setAttribute('aria-hidden', 'false');
      clearTimeout(gcFxTimer);
      gcFxTimer = setTimeout(function () { elGcBanner.classList.remove('on'); elGcBanner.setAttribute('aria-hidden', 'true'); }, fx.dur);
    }
    if (elGcFlash) {
      elGcFlash.dataset.g = String(g);
      elGcFlash.classList.remove('on'); void elGcFlash.offsetWidth; elGcFlash.classList.add('on');
    }
    if (elGachaModal) elGachaModal.dataset.fxg = String(g);
    gachaFx.gc.count++; gachaFx.gc.byGrade[g] = (gachaFx.gc.byGrade[g] || 0) + 1;
    gachaFx.gc.last = { g: g, key: fx.key, banner: fx.banner, flash: fx.flash, source: opts.source || '', x: x, y: yBase, at: Math.round(performance.now()) };
    gachaFx.gc.history.push(gachaFx.gc.last); if (gachaFx.gc.history.length > 60) gachaFx.gc.history.shift();
    return true;
  }
  function gcClearFx() {
    clearTimeout(gcFxTimer);
    if (elGcBurst) { elGcBurst.className = 'gfx gc-gfx'; elGcBurst.innerHTML = ''; elGcBurst.style.removeProperty('--bx'); elGcBurst.style.removeProperty('--by'); }
    if (elGcBanner) { elGcBanner.className = 'gc-banner'; elGcBanner.textContent = ''; elGcBanner.setAttribute('aria-hidden', 'true'); }
    if (elGachaModal) delete elGachaModal.dataset.fxg;
  }

  // ── 🛒 v3.7.1 ✨ 소환 카드 4종 (슬레이어 키우기식 가로 카드) ──
  //   · 상단 풀 서브탭(#sumPools)·공용 레벨 바(.sum-top) 삭제 → 카드 4장을 한 번에 세로로 나열 (카드마다 풀 1개)
  //   · 카드 ↔ 풀: weapon→weapon · armor→armor · ring→accessory · skill→skill (풀마다 count / lv / gift 따로 = v2.summon*_<풀> 그대로)
  //   · 카드 3행: ① 헤더 [P] 확률표 · 제목 · ▶ 무료  ② 아이콘 + [1회 · 10회 · 30회]  ③ Lv. + 게이지 + 진행/필요 (게이지 클릭 = 다음 확정 보상 안내)
  const sumCardRefs = {};   // cat → { card, lv, fill, cnt, pBtn, gage }
  function sumNextInfo(pool) {
    const p = (SUMMON_POOLS.indexOf(pool) >= 0) ? pool : sumPool;
    const st = slvState(p), isSk = p === 'skill';
    if (st.next == null) return { text: 'MAX · 최고 소환 레벨 달성!', gift: '', remain: 0, done: true };
    const nx = SLV.giftFor(st.lv + 1);
    const remain = Math.max(0, st.next - st.count);
    const gift = nx ? (isSk ? nx.skLabel + ' 스킬 확정' : '장비 ' + nx.label) : '';
    const text = gift ? ('다음 Lv.' + (st.lv + 1) + ' 확정 보상 · ' + gift + ' · ' + remain.toLocaleString() + '회 남음')
                      : ('다음 Lv.' + (st.lv + 1) + ' 까지 ' + remain.toLocaleString() + '회');
    return { text: text, gift: gift, remain: remain, done: false };
  }
  function sumGageLabel(pool) {
    const p = (SUMMON_POOLS.indexOf(pool) >= 0) ? pool : sumPool;
    const st = slvState(p), nx = sumNextInfo(p);
    return POOL_LABEL[p] + ' 소환 Lv.' + st.lv + ' · ' + st.text + ' · 누적 ' + st.count.toLocaleString() + '회 · ' + nx.text;
  }
  function setSumPool(pool) {
    const p = (SUMMON_POOLS.indexOf(pool) >= 0) ? pool : 'weapon';
    if (sumPool !== p) { Sound.ui(); sumPool = p; slvSig = ''; hideReveal(); hideSkReveal(); }
    refreshSummonLv(true);
    refreshSummonCards();
    return sumPool;
  }
  function slvSave(pool) {
    const p = (SUMMON_POOLS.indexOf(pool) >= 0) ? pool : sumPool;
    const st = SUM[p];
    saveOne('summonCount_' + p, st.count); saveOne('summonLv_' + p, st.lv);
    try { localStorage.setItem(K['summonGift_' + p], JSON.stringify(st.gift)); } catch (e) { /* noop */ }
  }
  function slvState(pool) {
    const p = (SUMMON_POOLS.indexOf(pool) >= 0) ? pool : sumPool;
    const s = SUM[p];
    const next = SLV.nextNeed(s.lv), base = SLV.needOf(s.lv);
    const cur = Math.max(0, s.count - base);
    const need = next == null ? 0 : Math.max(0, next - base);
    return { pool: p, lv: s.lv, count: s.count, cur: cur, need: need, next: next, base: base,
      pct: next == null ? 100 : (need ? Math.max(0, Math.min(100, (cur / need) * 100)) : 100),
      text: next == null ? 'MAX' : (cur + '/' + need) };
  }
  // 카드 4장의 Lv. · 게이지 · 다음 확정 보상 안내를 한 번에 갱신 (풀 4개 중 하나라도 바뀌면 모두 다시 그린다)
  function refreshSummonLv(force) {
    let sig = '';
    for (let i = 0; i < SUMMON_POOLS.length; i++) sig += SUM[SUMMON_POOLS[i]].lv + ':' + SUM[SUMMON_POOLS[i]].count + '|';
    if (!force && sig === slvSig) return slvState();
    slvSig = sig;
    for (let i = 0; i < SUMMON_KINDS.length; i++) {
      const k = SUMMON_KINDS[i], pool = poolOfKind(k.cat), ref = sumCardRefs[k.cat];
      if (!ref) continue;
      const st = slvState(pool), nx = sumNextInfo(pool);
      if (ref.lv) ref.lv.textContent = 'Lv.' + st.lv;
      if (ref.fill) ref.fill.style.width = st.pct.toFixed(1) + '%';
      if (ref.cnt) ref.cnt.textContent = st.text;
      if (ref.card) {
        ref.card.dataset.lv = String(st.lv);
        ref.card.setAttribute('aria-label', k.name + ' (' + k.stat + ') · 소환 Lv.' + st.lv + ' · 누적 ' + st.count.toLocaleString() + '회 · ' + nx.text);
      }
      if (ref.pBtn) ref.pBtn.setAttribute('aria-label', k.name + ' 확률표 보기 · 현재 Lv.' + st.lv);
      if (ref.gage) { ref.gage.setAttribute('aria-label', sumGageLabel(pool)); ref.gage.title = sumGageLabel(pool); }
    }
    return slvState();
  }
  // 게이지 줄 클릭 — 다음 확정 보상 · 남은 횟수를 토스트로 안내
  function showSumNextToast(kind) {
    const cat = SUMMON_KINDS.filter(function (k) { return k.cat === kind; })[0] ? kind : 'weapon';
    const pool = poolOfKind(cat), st = slvState(pool), nx = sumNextInfo(pool);
    Sound.ui();
    showShopToast('🎁 ' + POOL_LABEL[pool] + ' 소환 Lv.' + st.lv + ' · ' + st.text + ' (누적 ' + st.count.toLocaleString() + '회) · ' + nx.text, 2600);
    return { pool: pool, text: nx.text };
  }
  // 레벨업 확정 보상 지급 — kind: 'weapon' | 'armor' | 'ring' | 'skill' (그 레벨을 만든 소환의 종류)
  function grantSummonGift(lv, kind) {
    const G = SLV.giftFor(lv); if (!G || !E3) return null;
    if (kind === 'skill') {
      const skG = Math.max(1, Math.min(5, G.sk | 0));   // v3.0: 성좌는 뽑기·보상 제외 — 각성 전용 (소환 보상 스킬은 신화 상한)
      const poolS = S10.familiesForGrade(skG);
      const fam = poolS[Math.floor(Math.random() * poolS.length) % poolS.length];
      const id = fam.id + '_' + skG;
      const it = S10.byId(id); if (!it) return null;
      const gi = S10.gradeInfo(skG);
      let r = null;
      try { r = combat.addSkillCopy(id); } catch (e) { r = null; }
      if (!r) { r = { isNew: !((S.skills.owned[id] | 0) > 0) }; combat.grantSkill(id, (S.skills.owned[id] | 0) + 1); }
      try { saveSkills(); } catch (e) { /* noop */ }
      return { lv: lv, kind: 'skill', id: id, grade: skG, gradeName: gi.name, col: gi.col, glow: gi.glow,
        name: it.familyName, full: it.fullName, img: it.icon, isNew: !!r.isNew };
    }
    const cat = (kind === 'armor' || kind === 'ring') ? kind : 'weapon';
    const gi = E3.gradeInfo(G.gr);
    // 무기 normal_1.. · 방어구 a{등급}_{단계} · 반지 r{등급}_{단계} — 레벨업 확정 보상도 새 24종 체인 (등급 × 단계)
    const id = cat === 'weapon' ? (gi.key + '_' + G.stage) : ((cat === 'armor' ? 'a' : 'r') + G.gr + '_' + G.stage);
    const item = E3.byId(id); if (!item) return null;
    const own = eqOwnedMap(cat);
    const isNew = !((own[id] | 0) > 0);
    own[id] = Math.min(9999, (own[id] | 0) + 1);
    try { saveEquip(); } catch (e) { /* noop */ }
    return { lv: lv, kind: cat, id: id, grade: G.gr + 1, gradeName: gi.name, col: item.col, glow: item.glow,
      name: item.name, full: gi.name + ' ' + item.sub + ' · ' + item.name,
      img: item.img, isNew: isNew };
  }
  // 소환 결과 적립 — 그 풀(weapon/armor/accessory/skill)만 누적 +n · 레벨업 시 확정 보상 지급(여러 레벨 동시 가능) · 반환: [{lv, ...gift}]
  function addSummonCount(n, kind) {
    const k = Math.max(0, n | 0); if (!k) return [];
    const pool = poolOfKind(kind);
    const st = SUM[pool];
    const before = st.lv;
    st.count += k;
    const after = Math.max(before, Math.min(SLV.MAX_LV, SLV.levelOf(st.count)));
    const gifts = [];
    for (let lv = before + 1; lv <= after; lv++) {
      if (st.gift[lv]) continue;
      const g = grantSummonGift(lv, kind);
      st.gift[lv] = 1;
      if (g) gifts.push(g);
    }
    st.lv = after;
    slvSave(pool); slvSig = ''; refreshSummonLv(true);
    return gifts;
  }

  // 🎰 ZIP(9) 아트 적용 — 배경(은하수 제단) · 카드 뒷면(card_back) 은 CSS 변수로
  if (PCK && elGachaModal) {
    elGachaModal.style.setProperty('--gcbg', 'url(' + PCK.BG + ')');
    elGachaModal.style.setProperty('--cardback', 'url(' + PCK.BACK + ')');
  }
  // ───────── 📊 소환 확률표 팝업 — 풀 타입별(장비 / 스킬) 등급 확률표 · [P] 를 누른 카드의 풀 Lv·누적 강조 ─────────
  //   · 🛒 v3.7.1 — 카드마다 [P] 확률표: openOdds(cat) 가 그 카드의 풀(무기·방어구·반지·스킬)을 soPool 로 잡고, 타입 탭(장비/스킬)도 그 카드에 맞춰 연다
  let soTab = null;   // 'equip' | 'skill' — 열 때는 [P] 를 누른 카드의 타입으로 시작
  let soPool = null;  // 이 확률표가 강조할 풀 — [P] 를 누른 카드의 풀 (없으면 sumPool 기준)
  function soPoolForType(type) {
    if (type === 'skill') return 'skill';
    if (soPool && soPool !== 'skill') return soPool;
    return sumPool !== 'skill' ? sumPool : 'weapon';
  }
  function buildOdds() {
    if (!elSoBody) return;
    const type = soTab || (soPool === 'skill' ? 'skill' : (soPool ? 'equip' : (sumPool === 'skill' ? 'skill' : 'equip')));
    const isSkill = type === 'skill';
    const pool = soPoolForType(type);
    const st = slvState(pool);
    const T = isSkill ? S10.SKILL_RATES : SLV.RATES;
    const G = isSkill ? S10.GRADES : E3.GRADES;
    const numv = function (v) { return Number(v).toFixed(2) + '%'; };
    // 🆕 v3.7 — 장비 확률표는 소수 최대 4자리(0.5149% · 0.0001%) 표기, 합계는 100.0000% 고정
    const numvEq = function (v) { const t = (Math.round(Number(v) * 10000) / 10000).toFixed(4).replace(/0+$/, '').replace(/\.$/, ''); return t + '%'; };
    const exact = function (n) { return String(Math.round(+n || 0)).replace(/\B(?=(?:\d{3})+(?!\d))/g, ','); };
    if (elSoSub) elSoSub.textContent = '풀마다 Lv·누적 따로 · ' + POOL_LABEL[pool] + ' 소환 Lv.' + st.lv + ' · ' + (isSkill ? '스킬 전용' : '장비') + ' 등급 확률표';
    let h = '';
    h += '<div class="so-tabs" role="tablist" aria-label="확률표 종류 (장비 / 스킬)">' +
      '<button type="button" class="so-tab' + (!isSkill ? ' on' : '') + '" data-so-tab="equip" role="tab" aria-selected="' + (!isSkill) + '">⚔️🛡️💍 장비 확률</button>' +
      '<button type="button" class="so-tab' + (isSkill ? ' on' : '') + '" data-so-tab="skill" role="tab" aria-selected="' + isSkill + '">✨ 스킬 확률</button></div>';
    h += '<div class="so-now"><span>' + POOL_LABEL[pool] + ' <b>소환 Lv.' + st.lv + '</b></span><span>누적 <b>' + exact(st.count) + '회</b></span><span>' +
      (st.next == null ? '최고 레벨 달성!' : ('다음 Lv.' + (st.lv + 1) + '까지 <b>' + exact(Math.max(0, st.next - st.count)) + '회</b>')) + '</span></div>';
    h += '<div class="so-meta">기준일: 2027-01-02 (v3.8) · 변경 시 공지사항 사전 안내</div>';
    h += '<div class="so-note so-unified">📢 ' + oddsNoticeText(pool) + '</div>';
    h += '<table class="so-tbl" aria-label="' + (isSkill ? '스킬' : '장비') + ' 소환 레벨별 등급 확률(%) 및 합계"><colgroup><col class="c-lv"><col><col><col><col><col><col><col class="c-sum"></colgroup><thead><tr><th scope="col">Lv·누적</th><th scope="col">일반</th><th scope="col">희귀</th><th scope="col">영웅</th><th scope="col">전설</th><th scope="col">신화</th><th scope="col">성좌</th><th scope="col" class="sum">합계</th></tr></thead><tbody>';
    for (let lv = 1; lv <= SLV.MAX_LV; lv++) {
      const r = T[lv - 1], on = lv === st.lv;
      const sum = r.reduce(function (a, b) { return a + b; }, 0);
      h += '<tr class="' + (on ? 'cur ' : '') + (lv < st.lv ? 'past' : '') + '"' + (on ? ' aria-current="true"' : '') + '><th scope="row"><b>Lv.' + lv + '</b><i>' + exact(SLV.NEED[lv - 1]) + '회</i></th>' +
        r.map(function (v, i) { return '<td data-c="' + i + '">' + (isSkill ? numv(v) : numvEq(v)) + '</td>'; }).join('') +
        '<td class="so-sum">' + (isSkill ? numv(sum) : sum.toFixed(4) + '%') + '</td></tr>';
    }
    h += '</tbody></table>';
    if (isSkill) {
      const sizes = S10.BY_GRADE.map(function (a) { return a.length; });
      const cur = T[st.lv - 1], ind = S10.individualRates(st.lv);
      h += '<div class="so-indiv"><div class="so-indiv-h"><b>' + POOL_LABEL[pool] + ' Lv.' + st.lv + ' · 스킬 1종 개별 확률</b><span>등급 확률 ÷ 등급 풀 크기 · 같은 등급 안 모든 스킬 100% 균등 추첨(가중치 없음)</span></div><ul>' +
        S10.GRADES.map(function (g, i) {
          if (i === 5) return '<li class="so-const-out"><i style="color:' + g.col + '">' + g.name + '</i> ' + numv(cur[i]) + ' · <b>뽑기 제외 · 장비 각성 전용</b></li>';
          return '<li><i style="color:' + g.col + '">' + g.name + '</i> ' + numv(cur[i]) + ' ÷ ' + sizes[i] + '종 = <b>' + ind[i].toFixed(ind[i] >= 0.01 ? 4 : 5) + '%</b></li>';
        }).join('') + '</ul><em>신화 스킬 1종 = ' + numv(cur[4]) + ' ÷ ' + sizes[4] + '종 = <b>' + (cur[4] / sizes[4]).toFixed(5) + '%</b> · 약 ' + exact(Math.round(100 / (cur[4] / sizes[4]))) + '뽑에 1장</em></div>';
      h += '<div class="so-note so-v3-key"><b>🔮 성좌: 뽑기 제외 · 장비 각성 전용</b> — 스킬 소환 모든 Lv.에서 <b>성좌 0.00%</b> (뽑기로는 절대 나오지 않아요). 성좌 스킬은 <b>🔮 각성 탭</b>에서 신화 스킬 + 성좌 장비(또는 신화 장비 2개) + ✨ 별빛 가루로 100% 확정 각성으로만 얻을 수 있어요.</div>';
      h += '<div class="so-note"><b>스킬</b>(' + S10.FAMILIES.length + '계열 · ' + S10.LIST.length + '종) — 먼저 위 <b>스킬 전용 등급 확률표</b>로 등급을 뽑고 <b>등급별 계열 풀 균등 추첨</b> (일반 ' + S10.BY_GRADE[0].length + ' · 희귀 ' + S10.BY_GRADE[1].length + ' · 영웅 ' + S10.BY_GRADE[2].length + ' · 전설 ' + S10.BY_GRADE[3].length + ' · 신화 ' + S10.BY_GRADE[4].length + ') — <b>같은 등급 안 모든 스킬 확률 100% 동일(가중치 없음)</b>. 개별 확률 = 등급 확률 ÷ 풀 크기 · 기존 10계열은 일반~신화 전 등급 등장 · 신규 7종 + v3.8 신규 27종(HIT 7 · CD 8 · 신화 CD 4 · 버프 4 · 패시브 4)은 고정 등급(영웅 3 · 전설 4 · 신화 5)에만 등장</div>';
      h += '<div class="so-note"><b>스킬 확률표 (v3.0 대개편)</b> — 일반·희귀는 넉넉하게, <b>영웅·전설·신화는 확실히 희귀하게</b> 조인 곡선 · <b>성좌는 모든 Lv. 0.00%</b>. Lv.1 70.00/27.65/1.90/0.37/0.08/0 · Lv.5 62.00/34.05/3.10/0.68/0.17/0 · Lv.10 52.00/41.65/4.60/1.20/0.55/0</div>';
      h += '<div class="so-note"><b>🔄 랜덤 합성 · 🌟 카드 강화</b> — 같은 스킬 중복 5장을 합성하면 <b>다음 등급 전체 풀에서 100% 균등 무작위 1장</b>(계열 고정 아님!). <b>신화 → 성좌 합성은 불가(각성 전용)</b>. 같은 스킬 중복 카드는 [강화]로 소모해 Lv.1→10 (레벨당 ×+25% · 필요 카드 1·2·3·5·7·10·14·19·25장)</div>';
    } else {
      h += '<div class="so-note"><b>장비</b>(무기·방어구·반지 각 24종 · 72종 · v3.7 확률표 Lv.1~Lv.10 · 각 레벨 합계 100.0000%) — 슬레이어 키우기식 등급 확률표로, 소환 Lv.이 오를수록 상위 등급(전설·신화·성좌) 확률이 단계적으로 상승해요. 등급 내 <b>T1 40.00% · T2 30.00% · T3 20.00% · T4 10.00%</b> 가중 추첨. 부위마다 해당 등급 4단계 중 위 가중치로 1종 추첨하며 개별 확률 = 등급 확률 × 단계 가중치 (예: Lv.1 일반 T1 = 68.58% × 40.00% = 27.432% · Lv.10 성좌 T4 = 0.15% × 10.00% = 0.015%)</div>';
    }
    if (isSkill) {
      h += '<div class="so-note so-pity"><b>🎁 확정 보상 조건 (v3.2.7 · 스킬 소환)</b> — 스킬 소환에는 <b>천장(추가 보정)이 없어요</b>. 대신 소환 Lv. 에 도달하면 그 레벨을 만든 풀로 <b>확정 보상 1회</b>가 지급돼요: <b>Lv.5 · Lv.9 · Lv.10 도달 시 신화 스킬 1종</b>. 스킬 확정 보상은 <b>신화 상한</b> — 성좌 스킬은 소환 <b>0.00% · 각성 전용</b>이라 확정 보상으로도 나오지 않아요. 누적 소환 횟수가 풀의 Lv. 기준(아래 목록의 회수)에 도달하면 100% 지급하며, 10연차·30연차는 그 외 추가 보정 없는 독립 추첨이에요. 누적 소환 횟수와 소환 Lv. 는 <b>무기 · 방어구 · 반지 · 스킬 4풀 각자 따로</b> 계산해요.</div>';
    } else {
      h += '<div class="so-note so-pity"><b>🎁 천장 · 확정 보상 조건 (v3.2.7 · 장비 소환)</b> — <b>Lv.5 도달 시 신화 T1 확정</b> · <b>Lv.9 도달 시 성좌 T2 확정</b> · <b>Lv.10 도달 시 성좌 T3 확정</b>. 누적 소환 횟수가 각 풀의 Lv. 기준(아래 확정 보상 목록의 회수)에 도달하면 그 풀에서 100% 1회 지급하며, 10연차·30연차는 그 외 추가 보정 없는 독립 추첨이에요. 누적 소환 횟수와 소환 Lv. 는 <b>무기 · 방어구 · 반지(악세서리) · 스킬 4풀 각자 따로</b> 계산 (기존 세이브는 4풀 모두 같은 Lv 로 무손실 이관). 장비 확정 보상은 그 등급·단계 1종이 각 부위에 지급돼요. <em class="so-pity-x">스킬 소환은 별도 기준 — 성좌 0.00% · 각성 전용 · 신화 상한 ([✨ 스킬 확률] 탭)</em></div>';
    }
    // 🎁 필드 장비 드랍 확률 — 실제 코드(CFG.FIELD_DROP.normal × paceRewardMul(stage))에서 구간별로 계산해 표기 (v2.8 · 구 고정 3.00% 표기 오류 정정)
    const FDN = (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.FIELD_DROP) || { normal: 0.03, boss: 0.30, grades: [0.78, 0.18, 0.04], tiers: [60, 32, 8, 0] };
    const fdPct = function (st) { return (FDN.normal * window.V2Combat.paceRewardMul(st) * 100).toFixed(2) + '%'; };
    const fdRanges = '1~50스테이지 ' + fdPct(1) + ' · 51~100스테이지 ' + fdPct(51) + ' · 101~150스테이지 ' + fdPct(101) + ' · 151~200스테이지 ' + fdPct(151) + ' · 201스테이지~ ' + fdPct(201);
    const fdGrades = FDN.grades.map(function (v) { return Math.round(v * 100) + '%'; });
    const fdBossG = (FDN.gradesBoss || FDN.grades).map(function (v) { return Math.round(v * 100) + '%'; });
    h += '<div class="so-note"><b>🎁 필드 장비 드랍</b>: 일반몹 <b>' + fdRanges + '</b> · 보스 ' + (FDN.boss * 100).toFixed(2) + '% (스테이지가 오르면 필요 처치 수가 줄어 처치당 확률로 환산 — 스테이지당 기대 드랍 수는 동일 / 등급 일반 ' + fdGrades[0] + ' · 희귀 ' + fdGrades[1] + ' · 영웅 ' + fdGrades[2] + ' / 단계 T1 ' + FDN.tiers[0] + '% · T2 ' + FDN.tiers[1] + '% · T3 ' + FDN.tiers[2] + '% · T4 ' + FDN.tiers[3] + '%, 부위 균등 · <b>v3.1</b> 일반몹은 일반/희귀만(영웅 0%)이고 영웅은 보스 드랍으로 이동 — 보스 등급 일반 ' + fdBossG[0] + ' · 희귀 ' + fdBossG[1] + ' · 영웅 ' + fdBossG[2] + ')</div>';
    h += '<div class="so-note">📺 ▶ 무료 소환: 하루 공용 <b>5회</b> (매일 자정 KST 리셋 · 무기·방어구·반지·스킬 카드 각각 0💎 1회). <b>출시 전 테스트 상태</b>라 광고는 아직 연동 전이고, 지금은 <b>광고 시청 없이 바로 지급</b>돼요. 💎 다이아 패키지도 실결제 연동 전이라 결제·지급되지 않아요.</div>';
    h += '<div class="so-note">⏱ 스테이지 보스(10·20·30…스테이지)는 <b>30.0초</b> 제한 · 시간 초과 시 그전 파밍 스테이지로 복귀 후 <b>[보스 도전]</b> 재도전 · 💀 영웅 HP 0 이면 쓰러짐 뒤 그전 스테이지 풀피 복귀</div>';
    h += '<div class="so-gift-h">🎁 소환 레벨 달성 확정 보상 ' + (isSkill ? '<span>스킬 풀 전용 · Lv.5·Lv.9·Lv.10 도달 시 신화 스킬 확정 (※ 성좌 스킬은 각성 전용 · 소환 0%) · 그 레벨을 만든 스킬 풀로 1회 지급 · 해당 등급 계열 중 균등 무작위</span>' : '<span>장비 풀(무기·방어구·반지 각각) 전용 · 그 레벨을 만든 풀로 1회 지급 · 등급·단계 1종이 각 부위에 지급</span>') + '</div><ul class="so-gifts">';
    for (let lv = 2; lv <= SLV.MAX_LV; lv++) {
      const g = SLV.GIFT[lv]; if (!g) continue;
      const got = !!SUM[pool].gift[lv];
      // 🛠️ v3.2.7 (#8) — 스킬 확정 보상 문구 명확화: "스킬 신화 성좌 0%" 처럼 붙어 읽히던 태그 제거
      //   → "Lv.5 도달 시 신화 스킬 확정 (※ 성좌 스킬은 각성 전용 · 소환 0%)"
      h += '<li class="' + (got ? 'got' : '') + (isSkill && lv >= 5 ? ' skg' : '') + '"><b>Lv.' + lv + '</b><span>' + (isSkill ? ('도달 시 <i>' + g.skLabel + ' 스킬</i> 확정' + (lv >= 5 ? ' <em class="so-cap">※ 성좌 스킬은 각성 전용 · 소환 0%</em>' : '')) : ('장비 <i>' + g.label + '</i>')) + '</span><em>' + (got ? '획득 ✓' : '도달 시') + '</em></li>';
    }
    h += '</ul>';
    elSoBody.innerHTML = h;
    const tabs = elSoBody.querySelectorAll('.so-tab');
    for (let i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () { const t = tabs[i].getAttribute('data-so-tab'); if (t !== type) { soTab = t; Sound.ui(); buildOdds(); } });
    }
  }
  // cat: 'weapon' | 'armor' | 'ring' | 'skill' — 그 카드의 풀로 확률표를 연다 (인자 없으면 지금 sumPool 기준 = 기존 호출 호환)
  function openOdds(cat) {
    if (!elSoModal) return;
    const valid = cat && (cat === 'skill' || (E3 && E3.catInfo(cat)));
    soPool = valid ? poolOfKind(cat) : null;
    soTab = valid ? (cat === 'skill' ? 'skill' : 'equip') : null;
    buildOdds();
    so.open = true;
    elSoModal.classList.add('on'); elSoModal.setAttribute('aria-hidden', 'false');
    Sound.ui();
  }
  function closeOdds() {
    if (!elSoModal) return;
    so.open = false;
    elSoModal.classList.remove('on'); elSoModal.setAttribute('aria-hidden', 'true');
  }

  // ───────── 🎰 10·30연차 결과 모달 — 순차 공개 · 탭 스킵 · 다시 뽑기 ─────────
  function gcGradeInfo(g) { return gca.kind === 'skill' ? S10.gradeInfo(g) : E3.gradeInfo(g - 1); }
  function gcFullName(g, item) {
    const gi = gcGradeInfo(g);
    if (gca.kind === 'skill') return item.familyName + ' · ' + gi.name;
    return gi.name + ' ' + (item.sub || '') + ' · ' + item.name;   // 무기·방어구·반지 모두 '등급 T# · 이름'
  }
  function gcShortLabel(g, item) {
    const gi = gcGradeInfo(g);
    if (gca.kind === 'equip' && item && item.sub) return gi.name + ' ' + item.sub;   // '일반 T1' · '성좌 T4'
    return gi.name;
  }
  function gcClearTimers() { for (let i = 0; i < gca.timers.length; i++) clearTimeout(gca.timers[i]); gca.timers.length = 0; }
  function gcKickerText(kind, cat) {
    if (kind === 'skill') return '✨ 스킬 소환';
    const c = E3 && E3.catInfo(cat);
    return (c ? c.glyph : '⚔️') + ' ' + (c ? c.name : '장비') + ' 소환';
  }
  function gcBoom(g) {
    if (elGcFlash) {
      elGcFlash.dataset.g = String(g);
      elGcFlash.classList.remove('on'); void elGcFlash.offsetWidth; elGcFlash.classList.add('on');
    }
    if (elGcCard) {
      elGcCard.classList.remove('shake4', 'shake5', 'shake6'); void elGcCard.offsetWidth;
      elGcCard.classList.add(g >= 6 ? 'shake6' : g >= 5 ? 'shake5' : 'shake4');
    }
    if (g >= 5) setTimeout(function () { Sound.claim(); }, 170);
  }
  // 🆕 v2.6 스포 방지 — 칩은 '실제로 열린 카드'의 등급만. 처음 보는 등급이면 그 순간 칩을 만들고(높은 등급이 왼쪽) +1.
  function gcMakeChip(g, n) {
    const gi = gcGradeInfo(g);
    const chip = document.createElement('span');
    chip.className = 'gc-chip'; chip.dataset.g = String(g);
    chip.style.setProperty('--tc', gi.col); chip.style.setProperty('--tg', gi.glow);
    const nm = document.createElement('i'); nm.textContent = gi.name;
    const ct = document.createElement('b'); ct.textContent = String(n);
    chip.appendChild(nm); chip.appendChild(ct);
    return chip;
  }
  function gcBumpChip(g) {
    if (!elGcSummary) return;
    if (!gca.revealedCounts) gca.revealedCounts = {};
    gca.revealedCounts[g] = (gca.revealedCounts[g] | 0) + 1;
    let chip = gca.chips[g];
    if (!chip || !chip.parentNode) {
      chip = gcMakeChip(g, 0);
      gca.chips[g] = chip;
      let before = null;   // 높은 등급이 앞으로 — 자기보다 낮은 등급 칩 중 가장 높은 것 앞에 끼운다
      for (let k = g - 1; k >= 1; k--) { if (gca.chips[k] && gca.chips[k].parentNode === elGcSummary) { before = gca.chips[k]; break; } }
      elGcSummary.insertBefore(chip, before);
    }
    const b = chip.querySelector('b'); b.textContent = String(gca.revealedCounts[g]);
    chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump');
  }
  // 스킵·완료 — 모든 카드가 공개되는 순간이므로 등급별 칩을 최종 카운트로 한 번에 다시 그린다 (칩은 높은 등급 → 낮은 등급)
  function gcRenderSummaryFinal(counts) {
    if (!elGcSummary) return;
    elGcSummary.innerHTML = ''; gca.chips = {}; gca.revealedCounts = {};
    for (let g = 6; g >= 1; g--) {
      if (!counts[g]) continue;
      const chip = gcMakeChip(g, counts[g]);
      elGcSummary.appendChild(chip);
      gca.chips[g] = chip; gca.revealedCounts[g] = counts[g];
    }
  }
  // 🆕 v2.6 스포 방지 — 닫힌 카드는 중립 상태. 실제 등급·등급색·오라·아이콘·등급 배지·NEW·이름을 이 함수 한 곳에서 '공개 순간'에 적용
  function gcApplyReal(i) {
    const m = gca.cellMeta[i]; if (!m || m.realApplied) return false;
    m.realApplied = true;
    const cell = m.cell;
    cell.dataset.g = String(m.realG);
    cell.style.setProperty('--tc', m.realTc); cell.style.setProperty('--tg', m.realTg); if (m.realTd) cell.style.setProperty('--td', m.realTd);
    if (m.realAura) cell.style.setProperty('--aura', m.realAura);
    if (m.img && m.imgSrc) m.img.src = m.imgSrc;
    m.badge.textContent = m.realLabel;
    if (m.isNew && !m.newEl) {
      const nw = document.createElement('span'); nw.className = 'gc-new'; nw.textContent = 'NEW';
      m.front.insertBefore(nw, m.qm || null); m.newEl = nw;
    }
    cell.setAttribute('aria-label', m.realAria);
    cell.title = m.realTitle;
    return true;
  }
  function gcRevealCell(i) {
    const cell = gca.cells[i]; if (!cell || cell.classList.contains('open')) return;
    gcApplyReal(i);                        // 🆕 v2.6: 실제 등급·아이콘·배지를 공개되는 이 순간에 적용 (그 전엔 스포 0)
    cell.classList.add('open');
    gca.revealed++;
    const g = gca.grades[i];
    gcBumpChip(g);
    const now = performance.now();
    if (g >= 4) { Sound.summon(3 + (g >= 5 ? 1 : 0)); gca.lastSfx = now; }
    else if (now - gca.lastSfx >= 105) { Sound.summon(g); gca.lastSfx = now; }
    gcMaybeBurst(i, 'cascade');   // 🎰💥 영웅+ 공개 순간 — 등급별 빛기둥·번쩍·배너 (최고 등급 4+ 카드는 피날레에서)
  }
  // 🎰💥 그리드 카드 실제 공개 순간 버스트 — 최고 등급(4+) 카드는 피날레 스포트라이트가 그 순간을 맡는다
  function gcMaybeBurst(i, source) {
    const g = gca.grades[i]; if (!(g >= 3)) return false;
    if (g >= 4 && i === gca.bestIdx) return false;
    let rect = null;
    try { rect = gca.cells[i] ? gca.cells[i].getBoundingClientRect() : null; } catch (e) { /* noop */ }
    return fireGcBurst(g, { rect: rect, source: source });
  }
  // 🎰 승격(페이크 아웃) — 카드가 실제 등급 대신 낮은 등급(? 카드)처럼 열렸다가, 덜덜덜 → 번쩍 실제 등급으로
  function gcSetCellFake(i, fakeIdx) {
    const m = gca.cellMeta[i]; if (!m) return;
    const gi = gcGradeInfo(fakeIdx + 1);
    m.cell.classList.add('promo-fake');
    for (let k = 1; k <= 5; k++) m.cell.classList.toggle('fg-' + k, k === fakeIdx + 1);
    m.badge.textContent = gi.name;
    m.cell.setAttribute('aria-label', gi.name + ' · ???');
    m.cell.title = gi.name + ' · ???';
  }
  function gcSettleCellReal(i) {
    const m = gca.cellMeta[i]; if (!m) return;
    m.cell.classList.remove('promo-fake', 'promo-shake', 'fg-1', 'fg-2', 'fg-3', 'fg-4', 'fg-5');
    gcApplyReal(i);                        // 🆕 v2.6: 페이크 아웃이 실제 등급으로 '번쩍' 하는 순간 실제 값 적용
  }
  function gcStartPromo(i, plan) {
    const st = plan.stages, cell = gca.cells[i], m = gca.cellMeta[i];
    if (!cell) { gcNext(); return; }
    // ① 실제 등급 대신 낮은 등급 '?' 카드로 열기
    gcSetCellFake(i, st[0]);
    cell.classList.add('open');
    Sound.summon(st[0] + 1);
    gca.lastSfx = performance.now();
    let t = 400;
    for (let si = 1; si < st.length; si++) {
      const sg = st[si], isLast = si === st.length - 1;
      // ② 덜덜덜 — 강한 shake + 두구두구/찌릿
      gca.timers.push(setTimeout(function () {
        if (!gca.open || gca.done) return;
        Sound.promoShake(0.52);
        cell.classList.remove('promo-up'); void cell.offsetWidth; cell.classList.add('promo-shake');
      }, t));
      t += 540;
      // ③ 번쩍! — 실제(또는 다음 중간) 등급으로 승격 (백색/황금 섬광 균열 + 빵!)
      gca.timers.push(setTimeout(function () {
        if (!gca.open || gca.done) return;
        const g1 = sg + 1;
        cell.classList.remove('promo-shake');
        if (isLast) {
          gcSettleCellReal(i);
          gca.revealed++;
          gcBumpChip(gca.grades[i]);
        } else {
          gcSetCellFake(i, sg);
        }
        cell.classList.remove('promo-up'); void cell.offsetWidth; cell.classList.add('promo-up');
        Sound.promoUp(g1); Sound.summon(g1);
        if (isLast) gcMaybeBurst(i, 'promo');   // 🎰💥 페이크 아웃 승격 — 실제 등급이 드러나는 순간
      }, t));
      t += isLast ? 0 : 420;
    }
    // ④ 승격 끝 → 다음 카드
    gca.timers.push(setTimeout(function () { if (gca.open && !gca.done) gcNext(); }, t + 280));
  }
  // 순차 공개 — 카드 1장 → (고등급 텀) → 다음 장 … 전부 열리면 피날레(전설/신화/성좌) 또는 완료
  function gcNext() {
    if (!gca.open || gca.done) return;
    if (gca.idx >= gca.n) { gcAfterCascade(); return; }
    const i = gca.idx++;
    const plan = gca.promos[i];
    if (plan && plan.stages && plan.stages.length >= 2) { gcStartPromo(i, plan); return; }
    gcRevealCell(i);
    const g = gca.grades[i];
    const delay = (46 + (g >= 6 ? 110 : g === 5 ? 80 : g === 4 ? 40 : 0)) * gca.speed;
    gcTimer = setTimeout(gcNext, delay);
  }
  // 피날레 종료 — 탭했을 때만 전체 결과 그리드로 (자동 종료 타이머 없음 · 모달은 닫히지 않음)
  function gcEndFinale() {
    if (!gca.open || gca.done || gca.phase !== 'finale') return;
    clearTimeout(gcFinTimer);
    if (elGcFinale) elGcFinale.classList.remove('on');
    if (elGachaModal) elGachaModal.classList.remove('finale');
    gcComplete();
  }
  function gcAfterCascade() {
    if (!gca.open || gca.done) return;
    if (gca.bestG >= 4 && !gca.skipped) gcStartFinale(gca.bestIdx);
    else gcComplete();
  }
  // 피날레 — 12F 마법진 회전·점등 + 중앙 피처드 카드 + 섬광·흔들림 + V2Sfx 고급 차임
  function gcStartFinale(idx) {
    const g = gca.grades[idx]; if (g == null) { gcComplete(); return; }
    const r = gca.results[idx], gi = gcGradeInfo(g);
    const item = gca.kind === 'skill' ? S10.byId(r.id) : E3.byId(r.id);
    gca.phase = 'finale';
    gca.circleKey = g >= 6 ? 'constellation' : g === 5 ? 'myth' : 'legend';
    if (elGcCircleImg) {
      const src = (PCK && PCK.CIRCLE && PCK.CIRCLE[gca.circleKey]) || '';
      elGcCircleImg.src = src;
      elGcCircleImg.style.animation = 'none'; void elGcCircleImg.offsetWidth;
      elGcCircleImg.style.animation = '';
    }
    if (elGcFinale) { elGcFinale.dataset.g = String(g); elGcFinale.style.setProperty('--fg', gi.glow); elGcFinale.classList.add('on'); }
    if (elGcFeature) {
      elGcFeature.innerHTML = '';
      elGcFeature.dataset.g = String(g);
      elGcFeature.style.setProperty('--tc', gi.col); elGcFeature.style.setProperty('--tg', gi.glow);
      elGcFeature.style.setProperty('--aura', 'url(' + ((PCK && PCK.AURA && PCK.AURA[g]) || '') + ')');
      const card = document.createElement('div'); card.className = 'gc-feature-card';
      const img = document.createElement('img'); img.className = 'gc-feature-img' + (gca.kind === 'skill' ? ' sk' : '');
      img.src = item ? (gca.kind === 'skill' ? item.icon : item.img) : ''; img.alt = ''; img.draggable = false;
      const gr = document.createElement('i'); gr.className = 'gc-feature-gr'; gr.textContent = gcShortLabel(g, item);
      card.appendChild(img); card.appendChild(gr);
      if (r.isNew) { const nw = document.createElement('span'); nw.className = 'gc-new'; nw.textContent = 'NEW'; card.appendChild(nw); }
      const nm = document.createElement('b'); nm.className = 'gc-feature-nm'; nm.textContent = item ? gcFullName(g, item) : gi.name;
      elGcFeature.appendChild(card); elGcFeature.appendChild(nm);
    }
    if (elGachaModal) elGachaModal.classList.add('finale');
    if (elGcSkip) elGcSkip.hidden = true;
    gcBoom(g);
    Sound.summon(g);
    // 🎰💥 전설(황금)·신화(진홍/주황)·성좌(은하/무지개) — 피날레 카드에서 빛기둥 + 화면 번쩍 + 획득 배너
    try {
      const fcard = elGcFeature ? elGcFeature.querySelector('.gc-feature-card') : null;
      const fr = fcard ? fcard.getBoundingClientRect() : null;
      fireGcBurst(g, { rect: fr ? { left: fr.left, width: fr.width, bottom: fr.bottom, height: fr.height } : null, source: 'finale' });
    } catch (e) { /* noop */ }
    // 🎰 2026-12-27: 피날레 자동 종료 타이머 제거 — 사용자가 탭([전체 결과 보기])해야만 그리드로 넘어간다 (모달은 [확인] 전까지 유지)
  }
  function gcComplete() {
    clearTimeout(gcTimer); clearTimeout(gcFinTimer);
    if (!gca.open) return;
    gca.phase = 'done'; gca.done = true;
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < gca.grades.length; i++) counts[gca.grades[i]]++;
    gcRenderSummaryFinal(counts);          // 🆕 v2.6: 전부 공개(스킵 포함) 시점 = 등급별 칩 최종 카운트
    gca.revealed = gca.cells.length;
    if (elGcFinale) elGcFinale.classList.remove('on');
    if (elGachaModal) { elGachaModal.classList.remove('finale'); elGachaModal.classList.add('done'); elGachaModal.setAttribute('aria-hidden', 'false'); }
    if (elGcAgain) elGcAgain.classList.toggle('can', S.gems >= gca.cost);
    if (elGcSkip) elGcSkip.hidden = true;
  }
  function gcFinish(skipped) {
    if (!gca.open) return;
    clearTimeout(gcTimer); clearTimeout(gcFinTimer); gcClearTimers();
    if (skipped) {
      gca.skipped = true;
      if (elGcGrid) elGcGrid.classList.add('fast');
      for (let i = 0; i < gca.cells.length; i++) {
        gcSettleCellReal(i);                                  // 스킵 시 승격 연출은 생략하고 실제 등급으로 바로 공개 (모든 카드 실제값 적용)
        gca.cells[i].classList.remove('promo-shake', 'promo-up');
        gca.cells[i].classList.add('open');
      }
      if (gca.bestG >= 3) fireGcBurst(gca.bestG, { source: 'skip' });   // 스킵해도 실제 최고 등급(영웅+)의 빛기둥·번쩍·배너는 한 번 보여준다
    }
    gcComplete();
  }
  function gcSkipNow() { if (gca.open && !gca.done) gcFinish(true); }
  function openGacha(kind, results, opts) {
    if (!elGachaModal || !results || !results.length) return;
    opts = opts || {};
    gcClearTimers();
    gcClearFx();
    gca.open = true; gca.done = false; gca.skipped = false; gca.phase = 'reveal'; gca.kind = kind;
    gca.cat = kind === 'equip' ? (opts.cat || eqCat) : null;
    gca.lastKind = kind === 'skill' ? 'skill' : gca.cat;
    gca.n = results.length; gca.results = results; gca.gifts = opts.gifts || []; gca.cost = opts.cost || 0;
    gca.revealed = 0; gca.lastSfx = 0; gca.chips = {}; gca.revealedCounts = {}; gca.cellMeta = []; gca.promos = []; gca.promoCount = 0;
    gca.grades = results.map(function (r) { return kind === 'skill' ? (r.grade | 0) : ((r.tier | 0) + 1); });
    // 🎰 승격(페이크 아웃) 계획 — 실제 당첨 등급(gca.grades)은 그대로, 공개 연출만 낮게 → 덜덜덜 → 번쩍
    for (let i = 0; i < results.length; i++) { const pl = promoMakePlan(Math.max(0, Math.min(5, gca.grades[i] - 1))); gca.promos.push(pl); if (pl) gca.promoCount++; }
    if (elGcKicker) elGcKicker.textContent = gcKickerText(kind, gca.cat);
    if (elGachaTitle) elGachaTitle.textContent = results.length + '회 소환 결과';
    // 등급별 획득 수 뱃지 — 🆕 v2.6 스포 방지: 열기 전에는 칩 0개 (비워 둠 · min-height 로 레이아웃 고정).
    //   카드가 실제로 열릴 때마다 gcBumpChip 이 그 등급 칩을 처음 만들고 카운트를 올린다.
    if (elGcSummary) elGcSummary.innerHTML = '';
    // 레벨업 확정 보상 리본
    if (elGcGift) {
      if (gca.gifts.length) {
        elGcGift.hidden = false; elGcGift.innerHTML = '';
        gca.gifts.forEach(function (gf) {
          const row = document.createElement('div'); row.className = 'gc-gift-row';
          row.style.setProperty('--tc', gf.col); row.style.setProperty('--tg', gf.glow);
          const cap = document.createElement('span'); cap.className = 'gc-gift-cap'; cap.textContent = '🎁 소환 Lv.' + gf.lv + ' 달성 보상';
          const im = document.createElement('img'); im.className = 'gc-gift-img'; im.src = gf.img; im.alt = ''; im.draggable = false;
          const nm = document.createElement('b'); nm.className = 'gc-gift-name'; nm.textContent = gf.full;
          row.appendChild(cap); row.appendChild(im); row.appendChild(nm);
          if (gf.isNew) { const nw = document.createElement('span'); nw.className = 'gc-new'; nw.textContent = 'NEW'; row.appendChild(nw); }
          elGcGift.appendChild(row);
        });
      } else { elGcGift.hidden = true; elGcGift.innerHTML = ''; }
    }
    // 그리드 — 30연차 6×5 · 10연차 5×2
    if (elGcGrid) {
      elGcGrid.innerHTML = '';
      elGcGrid.className = 'gc-grid ' + (results.length > 10 ? 'n30' : 'n10');
      elGcGrid.setAttribute('aria-label', '소환 결과 카드 ' + results.length + '장');
      gca.cells = [];
      results.forEach(function (r, i) {
        const g = gca.grades[i], gi = gcGradeInfo(g);
        const item = kind === 'skill' ? S10.byId(r.id) : E3.byId(r.id);
        const cell = document.createElement('div');
        cell.className = 'gc-cell'; cell.setAttribute('role', 'listitem');
        cell.dataset.i = String(i);
        // 🆕 v2.6 스포 방지 — 닫힌 카드는 중립 상태: data-g(등급)·등급색·아우라·아이콘·등급 배지·NEW·실제 이름을 DOM 에 넣지 않는다.
        //   실제 값은 공개 순간 gcApplyReal(i) 이 한 번에 적용 (data-g 가 붙기 전에는 등급 CSS 도 적용되지 않는다).
        cell.setAttribute('aria-label', '뽑기 카드 ' + (i + 1) + ' · 아직 안 열림');
        cell.title = '뽑기 카드 ' + (i + 1) + ' · 아직 안 열림';
        const inr = document.createElement('div'); inr.className = 'gc-in';
        const back = document.createElement('div'); back.className = 'gc-face gc-back'; back.innerHTML = '<span aria-hidden="true">✦</span>';
        const front = document.createElement('div'); front.className = 'gc-face gc-front';
        const img = document.createElement('img'); img.className = 'gc-img' + (kind === 'skill' ? ' sk' : '');
        img.alt = ''; img.draggable = false;   // src 는 공개 순간에 (열기 전엔 아이콘조차 넣지 않는다)
        const badge = document.createElement('i'); badge.className = 'gc-gr'; badge.textContent = '?';
        front.appendChild(img); front.appendChild(badge);
        // 🎰 승격 페이크용 '?' + 번쩍 버스트 (평소엔 CSS 로 숨김)
        const qm = document.createElement('span'); qm.className = 'gc-q'; qm.setAttribute('aria-hidden', 'true'); qm.textContent = '?'; front.appendChild(qm);
        const burst = document.createElement('span'); burst.className = 'gc-burst'; burst.setAttribute('aria-hidden', 'true');
        const full = item ? gcFullName(g, item) : gi.name;
        const realAria = full + (r.isNew ? ' · NEW' : '');
        elGcGrid.appendChild(cell);
        inr.appendChild(back); inr.appendChild(front); cell.appendChild(inr); cell.appendChild(burst);
        gca.cells.push(cell);
        gca.cellMeta.push({ cell: cell, front: front, img: img, badge: badge, qm: qm,
          realG: g, realTc: gi.col, realTg: gi.glow, realTd: gi.deep, realAura: (PCK && PCK.AURA && PCK.AURA[g]) ? ('url(' + PCK.AURA[g] + ')') : '',
          imgSrc: item ? (kind === 'skill' ? item.icon : item.img) : '', isNew: !!r.isNew,
          realLabel: item ? gcShortLabel(g, item) : gi.name, realAria: realAria, realTitle: realAria, realApplied: false, newEl: null });
      });
    }
    // 순차 공개 타임라인 — 46ms 간격(+고등급 텀) · 전체 ≈1.6~1.9s 로 압축 → 끝나면 피날레/완료
    const n = results.length;
    let bestG = 0, bestIdx = 0, raw = 0;
    for (let i = 0; i < n; i++) {
      const g = gca.grades[i];
      if (g > bestG) { bestG = g; bestIdx = i; }
      raw += 46 + (g >= 6 ? 110 : g === 5 ? 80 : g === 4 ? 40 : 0);
    }
    gca.bestG = bestG; gca.bestIdx = bestIdx;
    gca.speed = raw > 1450 ? 1450 / raw : 1;
    gca.idx = 0;
    gca.endT = 240 + raw * gca.speed + 300;
    if (elGcGrid) elGcGrid.classList.remove('fast');
    if (elGcFinale) elGcFinale.classList.remove('on');
    if (elGachaModal) elGachaModal.classList.remove('finale');
    if (elGcSkip) elGcSkip.hidden = false;
    gcTimer = setTimeout(gcNext, 240);
    if (elGcAgainTxt) elGcAgainTxt.textContent = '다시 ' + n + '연차';
    if (elGcAgainCost) elGcAgainCost.textContent = fmtNum(gca.cost);
    if (elGcAgain) elGcAgain.classList.toggle('can', S.gems >= gca.cost);
    if (elGcCard) elGcCard.classList.remove('shake4', 'shake5', 'shake6');
    elGachaModal.classList.add('on'); elGachaModal.classList.remove('done');
    elGachaModal.setAttribute('aria-hidden', 'false');
    elGachaModal.dataset.kind = kind; elGachaModal.dataset.n = String(n);
  }
  function closeGacha() {
    clearTimeout(gcTimer); clearTimeout(gcFinTimer);
    if (!gca.open) { if (elGachaModal) { elGachaModal.classList.remove('on', 'done', 'finale'); elGachaModal.setAttribute('aria-hidden', 'true'); } return; }
    gcClearTimers();
    gcClearFx();
    gca.open = false; gca.done = true; gca.phase = 'idle';
    if (elGcFinale) elGcFinale.classList.remove('on');
    if (elGcGrid) elGcGrid.classList.remove('fast');
    if (elGachaModal) { elGachaModal.classList.remove('on', 'done', 'finale'); elGachaModal.setAttribute('aria-hidden', 'true'); }
    if (elGcGrid) elGcGrid.innerHTML = '';
    if (elGcSummary) elGcSummary.innerHTML = '';   // 🆕 v2.6: 닫을 때 요약 칩도 비운다 (다음에 열 때 스포 0 부터)
    gca.chips = {}; gca.revealedCounts = {};
    gca.cells = []; gca.cellMeta = []; gca.promos = []; gca.promoCount = 0; gca.results = []; gca.grades = []; gca.gifts = [];
    refreshHud();
  }
  let revealTimer = 0;
  let revealHold = false;
  const eqd = { open: false, cat: null, id: null, tab: 'upgrade', model: null, prevFocus: null };

  function eqCatName(cat) { const c = E3 && E3.catInfo(cat); return c ? c.name : '장비'; }
  function eqOwnedMap(cat) { return cat === 'armor' ? S.armorOwned : cat === 'ring' ? S.ringOwned : S.weapons; }
  function eqEquippedId(cat) { return cat === 'weapon' ? S.weapon : cat === 'armor' ? S.armor : S.ring; }
  function eqSig() {
    let s = eqCat + '|' + S.weapon + '|' + S.armor + '|' + S.ring;
    ['weapon', 'armor', 'ring'].forEach(function (c) {
      const m = eqOwnedMap(c);
      for (const id in m) s += id + ':' + (m[id] | 0) + ',';
    });
    for (const id in S.enh) s += id + '+' + (S.enh[id] | 0) + ',';
    return s;
  }
  function eqCatCap(cat) {
    if (cat === 'weapon') return '무기 24종 · 일반 T1 → 성좌 T4';
    if (cat === 'armor') return '방어구 24종 · 일반 T1 → 성좌 T4 · HP%';
    return '반지 24종 · 일반 T1 → 성좌 T4 · ATK·HP 증폭%';
  }
  function eqOddsText() {
    if (!E3) return '';
    const pool = poolOfKind(eqCat); const lv = SUM[pool].lv;
    const rates = E3.ratesFor ? E3.ratesFor(lv) : E3.RATES;
    return POOL_LABEL[pool] + ' 소환 Lv.' + lv + ' 확률 · ' + E3.GRADES.map(function (g, i) { return g.name + ' ' + rates[i] + '%'; }).join(' · ');
  }
  // 일괄 합성 미리보기 — 실제 상태는 건드리지 않고 몇 건이 합성되는지 계산
  function eqBulkPlan(cat) {
    const own = Object.assign({}, eqOwnedMap(cat));
    const arr = E3.list(cat), res = [];
    let guard = 0, changed = true;
    while (changed && guard++ < 200) {
      changed = false;
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        while ((own[it.id] | 0) >= E3.MERGE_NEED) {
          const nid = E3.nextId(it.id);
          if (!nid) break;
          own[it.id] = (own[it.id] | 0) - E3.MERGE_NEED; if (own[it.id] <= 0) delete own[it.id];
          own[nid] = (own[nid] | 0) + 1;
          res.push({ from: it.id, to: nid });
          changed = true;
        }
      }
    }
    return res;
  }

  function popEl(el) { if (!el) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  function denyEl(el) { if (!el) return; el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny'); }

  function buildEqCards() {
    if (!elEqGrid || !E3) return;
    elEqGrid.innerHTML = '';
    eqCards.length = 0;
    elEqGrid.dataset.cat = eqCat;
    const sq = eqCat !== 'weapon';   // 방어구·반지 = 정사각(ZIP (10) 128×128) 아이콘 칸
    // 무기·방어구·반지 모두 6등급 × 4단계(T1→T4) = 24칸 — 등급 헤더 + 4칸 한 줄 (좌→우 T1 약 → T4 강)
    E3.GRADES.forEach(function (g) {
      const sec = document.createElement('section');
      sec.className = 'eq3-grp'; sec.dataset.grade = String(g.ix);
      sec.style.setProperty('--tc', g.col); sec.style.setProperty('--td', g.deep); sec.style.setProperty('--tg', g.glow);
      const hd = document.createElement('header'); hd.className = 'eq3-ghead';
      const b = document.createElement('b'); b.textContent = g.name;
      // 등급별 강화 상한도 헤더에 함께 — 일반 +50 / 희귀 +100 … 성좌 +300 (E3.maxEnhOfGrade 하나에서 온다 · 하드코딩 0)
      const cap = E3.maxEnhOfGrade ? E3.maxEnhOfGrade(g.ix) : E3.MAX_ENH;
      const sp = document.createElement('span'); sp.textContent = 'T1 → T4 · 최대 +' + cap;
      hd.appendChild(b); hd.appendChild(sp); sec.appendChild(hd);
      const row = document.createElement('div'); row.className = 'eq3-row4';
      E3.list(eqCat).filter(function (it) { return it.grade === g.ix; }).forEach(function (it) {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'eq3-cell' + (sq ? ' sq' : ''); btn.dataset.id = it.id; btn.dataset.tier = String(g.ix);
        btn.setAttribute('role', 'listitem');
        const th = document.createElement('span'); th.className = 'eq3-wthumb' + (sq ? ' sq' : '');
        const img = document.createElement('img'); img.src = it.img; img.alt = ''; img.draggable = false; th.appendChild(img);
        const enh = document.createElement('i'); enh.className = 'eq3-enh'; enh.textContent = '+0'; th.appendChild(enh);
        btn.appendChild(th);
        let fx = null;
        if (sq) { fx = document.createElement('i'); fx.className = 'eq3-cellfx'; fx.textContent = ''; btn.appendChild(fx); }
        // 🎨 v3.4 — 카드 아래 합성 게이지 줄: [N/5 채움 바] + 보유 N/5 + T등급 (E3.MERGE_NEED = 5개 → 다음 단계)
        const ft = document.createElement('span'); ft.className = 'eq3-foot';
        const syn = document.createElement('i'); syn.className = 'eq3-syn'; const synFill = document.createElement('b'); syn.appendChild(synFill);
        const cnt = document.createElement('i'); cnt.className = 'eq3-cnt'; cnt.textContent = '';
        const sb = document.createElement('i'); sb.className = 'eq3-sublb'; sb.textContent = it.sub;
        ft.appendChild(syn); ft.appendChild(cnt); ft.appendChild(sb); btn.appendChild(ft);
        // 🆕 v3.7.2 — '더 좋은 장비 미장착' 배지 (같은 부위 장착 장비보다 효과가 높은 보유 장비에만 표시)
        const upb = document.createElement('i'); upb.className = 'eq3-up'; upb.setAttribute('aria-hidden', 'true'); upb.textContent = '▲'; upb.hidden = true; btn.appendChild(upb);
        btn.addEventListener('click', function () { openEquipDetail(it.id); });
        row.appendChild(btn);
        eqCards.push({ el: btn, id: it.id, st: null, cnt: cnt, enh: enh, fx: fx, syn: synFill, synBox: syn, img: img, name: it.name, cap: cap, upb: upb, better: false });
      });
      sec.appendChild(row); elEqGrid.appendChild(sec);
    });
  }

  function eqCardUpdate(c) {
    const it = E3.byId(c.id);
    const owned = (eqOwnedMap(it.cat)[c.id] | 0);
    const enh = E3.clampEnh(c.id, S.enh[c.id] | 0);
    const cap = E3.maxEnhOf ? E3.maxEnhOf(c.id) : E3.MAX_ENH;
    const atMax = enh >= cap;
    const on = owned > 0 && eqEquippedId(it.cat) === c.id;
    const efx = E3.equipEffect(c.id, enh);
    c.el.classList.toggle('owned', owned > 0);
    c.el.classList.toggle('locked', owned <= 0);
    c.el.classList.toggle('on', on);
    // +N 배지 — 상한에 닿으면 금빛 MAX (상한 숫자는 같은 줄 등급 헤더의 '최대 +300' 이 보여 준다)
    if (c.enh) {
      c.enh.textContent = owned > 0 ? (atMax ? 'MAX' : ('+' + enh)) : '';
      c.enh.classList.toggle('zero', enh <= 0 && !atMax);
      c.enh.classList.toggle('max', owned > 0 && atMax);
    }
    // 🎨 v3.4 — 아래 합성 게이지: 보유 N/5 (5개 = 다음 단계 1개 합성) · 채움 = min(보유,5)/5
    {
      const need = (window.V2Equip3 && window.V2Equip3.MERGE_NEED) || 5;
      const have = Math.max(0, owned | 0), k = Math.min(need, have) / need;
      if (c.cnt) c.cnt.textContent = have + '/' + need;
      if (c.syn) c.syn.style.width = (k * 100).toFixed(1) + '%';
      if (c.synBox) c.synBox.classList.toggle('full', have >= need);
    }
    if (c.st) c.st.textContent = on ? '장착 중' : (owned > 0 ? '장착' : '미보유');
    if (c.fx) c.fx.textContent = it.statShort + ' +' + E3.numStr(efx) + '%';
    // 🛠️ v3.1 — 장비 비교 툴팁: 같은 부위 장착 장비와의 효과 차이를 title(툴팁)·aria-label 에 표기
    (function () {
      const curId = eqEquippedId(it.cat), cur = curId ? E3.byId(curId) : null;
      const curFx = cur ? E3.equipEffect(curId, E3.clampEnh(curId, S.enh[curId] | 0)) : 0;
      const d = +(efx - curFx).toFixed(1);
      c.cmp = { curId: curId, curFx: +curFx.toFixed(1), delta: d };
      const cmpTxt = on ? '현재 장착 중' : ('장착 중인 ' + (cur ? cur.name : '없음') + ' ' + (cur ? ('+' + E3.numStr(curFx) + '%') : '') + ' 대비 ' + (d > 0 ? '+' : '') + E3.numStr(d) + '%' + (d > 0 ? ' ▲' : (d < 0 ? ' ▼' : ' =')));
      c.el.title = it.full + ' · ' + it.statName + ' +' + E3.numStr(efx) + '% (장착 대비 ' + (d > 0 ? '+' : '') + E3.numStr(d) + '%)' + ' · 보유 ' + owned + '개' + (on ? ' · 장착 중' : '');
      c.el.dataset.cmp = (d > 0 ? '+' : '') + d;
      c.el.setAttribute('aria-description', cmpTxt);
      // 🆕 v3.7.2 — 보유 중이면서 아직 장착 전이고, 지금 장착한 것보다 효과가 높으면 '더 좋음' 배지
      const better = owned > 0 && !on && d > 0;
      c.better = !!better;
      c.el.classList.toggle('up', c.better);
      if (c.upb) c.upb.hidden = !c.better;
    })();
    c.el.setAttribute('aria-label', it.full + ' · +' + enh + '/' + cap + ' · ' + it.statName + ' ' + E3.numStr(efx) + '% · ' + (on ? '장착 중' : (owned > 0 ? '장착 가능 · ' + owned + '개' : '미보유')) + (c.better ? ' · 더 좋은 장비' : ''));
    c.el.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  // 🆕 v2.5 — 장비 탭 합성 점: 무기·방어구·반지 중 하나라도 같은 장비 5개가 모이면 ON (스킬 탭 합성 점 #skillDot 과 대칭)
  //   · eqBulkPlan(연쇄 합성 포함) > 0 = 실제 [일괄 합성] 으로 합칠 수 있는 상태 → 합성 후 refreshEq 에서 자동 소등
  let eqDotSig = '';
  function eqSynthAnyCount() {
    let n = 0;
    const cats = ['weapon', 'armor', 'ring'];
    try { for (let i = 0; i < cats.length; i++) n += eqBulkPlan(cats[i]).length; } catch (e) { return 0; }
    return n;
  }
  // 🆕 v3.7.2 — '더 좋은 장비 미장착' 알림: 부위별로 지금 장착한 것보다 효과가 높은 보유 장비 수
  function eqBetterCounts() {
    const out = { weapon: 0, armor: 0, ring: 0 };
    try {
      if (!E3) return out;
      ['weapon', 'armor', 'ring'].forEach(function (cat) {
        const curId = eqEquippedId(cat);
        const curFx = curId ? E3.equipEffect(curId, E3.clampEnh(curId, S.enh[curId] | 0)) : 0;
        const own = eqOwnedMap(cat) || {};
        for (const id in own) {
          if ((own[id] | 0) <= 0 || id === curId) continue;
          const it = E3.byId(id); if (!it) continue;
          const fx = E3.equipEffect(id, E3.clampEnh(id, S.enh[id] | 0));
          if (fx > curFx + 1e-9) out[cat] = (out[cat] | 0) + 1;
        }
      });
    } catch (e) { /* noop */ }
    return out;
  }
  function refreshEqUpDots(bet) {
    bet = bet || eqBetterCounts();
    const map = [[eqSubWeapon, 'weapon', '무기'], [eqSubArmor, 'armor', '방어구'], [eqSubRing, 'ring', '반지']];
    const dotEl = [document.getElementById('eqUpWeapon'), document.getElementById('eqUpArmor'), document.getElementById('eqUpRing')];
    for (let i = 0; i < map.length; i++) {
      const b = map[i][0], cat = map[i][1], nm = map[i][2], n = bet[cat] | 0;
      if (dotEl[i]) dotEl[i].hidden = !(n > 0);
      if (b) {
        b.classList.toggle('up', n > 0);
        b.setAttribute('aria-label', nm + (n > 0 ? ' · 더 좋은 장비 ' + n + '개 보유' : ''));
      }
    }
    return bet;
  }
  function refreshEqDot() {
    const n = eqSynthAnyCount();
    const bet = refreshEqUpDots();
    const nb = (bet.weapon | 0) + (bet.armor | 0) + (bet.ring | 0);
    if (!elEqDot) return n;
    const sig = (n > 0 ? 1 : 0) + '|' + n + '|' + (nb > 0 ? 1 : 0) + '|' + nb;
    if (sig === eqDotSig) return n;
    eqDotSig = sig;
    elEqDot.hidden = !(n > 0 || nb > 0);
    if (elTabEq) elTabEq.setAttribute('aria-label', '장비' + (n > 0 ? ' · 합성 가능 ' + n + '건' : '') + (nb > 0 ? ' · 더 좋은 장비 ' + nb + '개 보유' : ''));
    return n;
  }
  function refreshEq() {
    if (!E3) return;
    [[eqSubWeapon, 'weapon'], [eqSubArmor, 'armor'], [eqSubRing, 'ring']].forEach(function (p) {
      const b = p[0]; if (!b) return;
      const on = eqCat === p[1];
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    for (const c of eqCards) eqCardUpdate(c);
    const t = combat.equipTotals();
    const st = combat.stats();
    if (elEqSumAtk) elEqSumAtk.textContent = '+' + E3.numStr(t.weapon) + '%';
    if (elEqSumHp) elEqSumHp.textContent = '+' + E3.numStr(t.armor) + '%';
    if (elEqSumAmp) elEqSumAmp.textContent = '+' + E3.numStr(t.ring) + '%';
    if (elEqSumDustVal) elEqSumDustVal.textContent = fmtNum(S.dust);
    if (elEqSumDust) elEqSumDust.setAttribute('aria-label', '✨ 별빛 가루 ' + fmtNum(S.dust) + ' 보유 · 장비 강화 재화');
    if (elEqStatAtk) elEqStatAtk.textContent = fmtNum(st.atk);
    if (elEqStatHp) elEqStatHp.textContent = fmtNum(st.maxHp);
    if (elEqCatCap) elEqCatCap.textContent = eqCatCap(eqCat);
    refreshSummonCards();
    if (elEqBulkSynth) {
      const n = eqBulkPlan(eqCat).length;
      elEqBulkSynth.classList.toggle('can', n > 0);
      elEqBulkSynth.setAttribute('aria-label', '일괄 합성 · ' + eqCatName(eqCat) + ' ' + n + '건 가능');
    }
    refreshEqDot();   // 🆕 v2.5 — 장비 탭 합성 가능 점 (무기·방어구·반지 전체)
  }

  function hideReveal() {
    clearTimeout(revealTimer); clearTimeout(rvFxTimer);
    clearRevealPromo(); revealItemRefs = [];
    if (elEqReveal) { elEqReveal.classList.remove('on', 'fx-title-hide'); elEqReveal.innerHTML = ''; elEqReveal.setAttribute('aria-hidden', 'true'); delete elEqReveal.dataset.fxg; }
  }

  // 소환 결과 퀵 티어 플래시 리빌 — 가장 높은 등급 색으로 한 번 번쩍이고 카드가 차례로 튀어나온다
  //  🎰 2026-12-27: 자동으로 닫히지 않는다 (타이머 제거) · [확인] 또는 명시적 탭으로만 닫힘 · 1회는 승격 페이크 아웃
  function showReveal(results, count, cat) {
    if (!elEqReveal || !results || !results.length || !E3) return;
    clearTimeout(revealTimer);
    clearRevealPromo(); revealItemRefs = [];
    elEqReveal.classList.remove('fx-title-hide');
    const best = results.reduce(function (a, r) { return r.tier > a ? r.tier : a; }, 0);
    const bt = E3.gradeInfo(best);
    elEqReveal.innerHTML = '';
    elEqReveal.style.setProperty('--tc', bt.col);
    elEqReveal.style.setProperty('--tg', bt.glow);
    const flash = document.createElement('div'); flash.className = 'rv-flash'; elEqReveal.appendChild(flash);
    const one = results.length === 1;
    if (count || results.length > 1) {
      const ttl = document.createElement('div'); ttl.className = 'rv-title';
      ttl.textContent = eqCatName(cat || eqCat) + ' 소환 ' + (results.length > 1 ? results.length + '연차' : '1회');
      elEqReveal.appendChild(ttl);
    }
    const plan = one ? promoMakePlan(Math.max(0, Math.min(5, results[0].tier | 0))) : null;
    const row = document.createElement('div'); row.className = 'rv-row' + (one ? ' one' : '');
    results.forEach(function (r, i) {
      const it = E3.byId(r.id), t = E3.gradeInfo(r.tier);
      const el = document.createElement('div');
      el.className = 'rv-item' + (one ? ' one' : '');
      el.dataset.tier = String(r.tier);
      el.dataset.id = r.id;
      el.style.setProperty('--tc', t.col); el.style.setProperty('--tg', t.glow);
      el.style.animationDelay = (0.06 + i * 0.09) + 's';
      const im = document.createElement('img'); im.className = 'rv-sword' + (it.cat === 'weapon' ? '' : ' ico'); im.src = it.img; im.alt = ''; im.draggable = false;
      const bd = document.createElement('i'); bd.className = 'rv-badge'; bd.textContent = t.name + ' ' + it.sub;
      const nm = document.createElement('b'); nm.className = 'rv-name'; nm.textContent = it.name;
      el.appendChild(im); el.appendChild(bd); el.appendChild(nm);
      if (r.isNew) { const nw = document.createElement('span'); nw.className = 'rv-new'; nw.textContent = 'NEW'; el.appendChild(nw); }
      if (plan) {
        const q = document.createElement('span'); q.className = 'rv-q'; q.setAttribute('aria-hidden', 'true'); q.textContent = '?'; el.appendChild(q);
        const g0 = E3.gradeInfo(plan.stages[0]);
        el.classList.add('promo-fake');
        el.style.setProperty('--tc', g0.col); el.style.setProperty('--tg', g0.glow);
        bd.textContent = g0.name; nm.textContent = '???';
        el.dataset.promo = plan.stages.join('>');
        el.dataset.tier = String(plan.stages[0]);   // 🆕 v2.6 스포 방지: 페이크 동안엔 실제 tier·id 도 DOM 에 남기지 않는다
        delete el.dataset.id; im.removeAttribute('src'); im.hidden = true;   // 실제 아이콘도 승격(번쩍) 순간에 넣는다
        elEqReveal.style.setProperty('--tc', g0.col); elEqReveal.style.setProperty('--tg', g0.glow);
        revealItemRefs.push({
          shake: function () { el.classList.remove('promo-up'); void el.offsetWidth; el.classList.add('promo-shake'); },
          setStage: function (gi, isLast) {
            const g = E3.gradeInfo(gi);
            el.classList.remove('promo-shake'); el.style.setProperty('--tc', g.col); el.style.setProperty('--tg', g.glow);
            elEqReveal.style.setProperty('--tc', g.col); elEqReveal.style.setProperty('--tg', g.glow);
            if (isLast) {
              el.classList.remove('promo-fake');
              bd.textContent = t.name + ' ' + it.sub; nm.textContent = it.name;
              el.dataset.promoSettled = '1';
              el.dataset.tier = String(r.tier | 0); el.dataset.id = r.id; im.src = it.img; im.hidden = false;   // 🆕 v2.6: 실제 등급·아이콘은 이 순간에

              fireRvBurst(elEqReveal, gi + 1, 'promo');   // 🎰💥 페이크 아웃 승격 — 영웅+ 실제 등급 공개 순간
            } else { bd.textContent = g.name; }
            el.classList.remove('promo-up'); void el.offsetWidth; el.classList.add('promo-up');
          },
          settle: function () { this.setStage(Math.max(0, Math.min(5, results[0].tier | 0)), true); }
        });
      }
      row.appendChild(el);
    });
    elEqReveal.appendChild(row);
    const hint = document.createElement('div'); hint.className = 'rv-hint';
    hint.textContent = '자동으로 닫히지 않아요 · [확인]으로 닫기';
    elEqReveal.appendChild(hint);
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'rv-ok'; ok.textContent = '확인';
    elEqReveal.appendChild(ok);
    delete elEqReveal.dataset.fxg;
    elEqReveal.classList.add('on');
    elEqReveal.setAttribute('aria-hidden', 'false');
    if (plan) runRevealPromo(plan, revealItemRefs);
    else {
      const bestG = results.reduce(function (a, r) { return Math.max(a, (r.tier | 0) + 1); }, 0);
      if (bestG >= 3) fireRvBurst(elEqReveal, bestG, 'reveal');   // 🎰💥 1연차 영웅+ 공개 순간
    }
  }

  // ✨ 소환 서브탭 → 장비 3부위(무기·방어구·반지) 소환 — cat 을 직접 받는다 (예전엔 장비 탭의 eqCat 을 썼다)
  function doSummon(n, cat) {
    if (!E3) return { ok: false };
    const c = (cat && E3.catInfo(cat)) ? cat : eqCat;
    const cnt = n >= 30 ? 30 : n >= 10 ? 10 : 1;
    const btn = (sumBtns[c] && sumBtns[c][cnt]) || null;
    const pool = poolOfKind(c);
    const r = combat.summonEquip(c, cnt, SUM[pool].lv);
    if (!r.ok) {
      Sound.deny(); denyEl(btn);
      if (r.reason === 'gems') showShopToast('별빛 다이아가 부족해요 · 💎 ' + fmtNum(r.cost) + ' 필요');
      return r;
    }
    const best = r.results.reduce(function (a, x) { return x.tier > a ? x.tier : a; }, 0);
    Sound.summon(cnt >= 10 ? Math.min(3, best) : best);
    popEl(btn);
    const gifts = addSummonCount(r.results.length, c);   // 누적 소환 +30/+10/+1 · 레벨업 확정 보상
    if (Missions) Missions.track('summons', r.results.length);
    saveProgress(); saveEquip(); refreshHud(); refreshEq();
    if (cnt >= 10) openGacha('equip', r.results, { cat: c, gifts: gifts, cost: r.cost, n: cnt });
    else {
      if (gifts.length) showShopToast('🎁 ' + POOL_LABEL[pool] + ' 소환 Lv.' + SUM[pool].lv + ' 달성! ' + gifts[0].full + ' 지급', 3200);
      showReveal(r.results, r.results.length, c);
    }
    r.gifts = gifts; r.summonLv = SUM[pool].lv; r.cat = c; r.pool = pool;
    return r;
  }

  // ══════════════ ✨ 소환 서브탭 (상점 탭 → [✨ 소환 | 💎 상점]) — 🆕 2026-12-25 소환 분리 ══════════════
  //  · 소환 Lv.(장비·스킬 공용) + 게이지 + [확률표] 한 줄 · 그 아래 소환 4카드: ⚔️ 무기 · 🛡️ 방어구 · 💍 반지 · ✨ 스킬
  //  · 카드마다 [1회 10] [10연차 100] [30연차 270 −10%] — 10·30연차는 ZIP(9) 마법진 결과 모달 그대로
  // 🛒 v3.7.1 — 카드 4종 메타: 이름 · 괄호 안 능력치 · 왼쪽 큰 아이콘 · 카드 강조색(k-<cat>)
  //   · item: 장비는 그 등급 아이콘 id(E3) · 스킬은 스킬 id(S10) → summonEmblemUrl 이 도트로 바꾼다 (v3.7.2 부터 카드 아이콘은 심플 SVG 4종)
  const SUMMON_KINDS = [
    { cat: 'weapon', glyph: '⚔️', name: '무기 소환',   stat: '공격력', sub: '무기 24종 · T1→T4', kind: 'equip', item: 'myth_4' },
    { cat: 'armor',  glyph: '🛡️', name: '방어구 소환', stat: 'HP',     sub: '방어구 24종 · HP%', kind: 'equip', item: 'a3_4' },
    { cat: 'ring',   glyph: '💍', name: '반지 소환',   stat: '증폭',   sub: '반지 24종 · 증폭%', kind: 'equip', item: 'r5_4' },
    { cat: 'skill',  glyph: '✨', name: '스킬 소환',   stat: '44종',   sub: '스킬 44종 · HIT/CD 분리', kind: 'skill', item: 'galaxy_rush_5' },
  ];
  // 🧹 v3.7.2 — 카드 왼쪽 아이콘: 복잡한 고퀄 PNG 도트 → 한눈에 알아보는 심플 인라인 SVG 4종 (파일 추가 0 · 56파일 유지)
  //   · 무기 = 검 · 방어구 = 방패 · 반지 = 보석 반지 · 스킬 = 스킬북(마법책)
  //   · 색: 메인 선 = 카드 강조색(--sc) · 포인트 선 = 밝은 흰색(.smi-2) · 면 채움 = 강조색 반투명(.smi-f)
  const SUM_ICON_SVG = {
    weapon: '<svg class="smi" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path class="smi-2" d="m16 16 4 4"/><path class="smi-2" d="m19 21 2-2"/></svg>',
    armor: '<svg class="smi" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path class="smi-2" d="m9 12 2 2 4-4"/></svg>',
    ring: '<svg class="smi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="15" r="5.4"/><path class="smi-f" d="M8.4 2.6h7.2L18.4 6.6 12 11.4 5.6 6.6z"/><path class="smi-2" d="M9.7 2.6 12 6.6l2.3-4M12 6.6v4.8"/></svg>',
    skill: '<svg class="smi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path class="smi-f" d="M12 6.4l1.1 2.5 2.5 1.1-2.5 1.1L12 13.6l-1.1-2.5-2.5-1.1 2.5-1.1z"/></svg>',
  };
  // 1회 버튼 내용 — 무료 횟수가 남았으면 [1회 / ▶ 무료 5/5], 다 쓰면 [1회 / 💎 400]
  function sumOneHtml(free, st, costs) {
    if (free) return '<span class="sb-t">1회</span><span class="sb-c"><i class="sf-play" aria-hidden="true">▶</i><span class="sf-t">무료</span><b class="sf-n">' + st.left + '/' + st.max + '</b><i class="sum-free-dot" aria-hidden="true"></i></span>';
    return '<span class="sb-t">1회</span><span class="sb-c"><svg class="gem-ico" viewBox="0 0 16 16" aria-hidden="true"><use href="#icoGem"/></svg><b class="sf-n">' + plainNum(costs[1]) + '</b></span>';
  }
  function sumOneAria(k, free, st, costs) {
    return free
      ? (k.name + ' 1회 무료 소환 · 오늘 남은 ' + st.left + '/' + st.max + ' · 광고 연동 예정 (출시 전 테스트 모드 · 지금은 광고 없이 지급)')
      : (k.name + ' 1회 · 별빛 다이아 ' + plainNum(costs[1]));
  }
  // 카드 왼쪽 큰 아이콘 URL — 장비는 그 등급 도트(pack_equip 데이터 URL) · 스킬은 스킬 논리 경로(pack_skill10 → img.src 대입 시 shim 이 데이터 URL 로 치환). 없으면 '' → 글리프
  function summonEmblemUrl(k) {
    let url = '';
    try {
      if (k.kind === 'skill') { const sk = S10 && S10.byId ? S10.byId(k.item) : null; url = sk ? (sk.icon || '') : ''; }
      else if (E3) { const it = E3.byId(k.item); url = it ? (it.img || '') : ''; }
    } catch (e) { url = ''; }
    return url || '';
  }
  function summonCosts(kind) {
    if (kind === 'skill') return S10 ? { 1: S10.COST_ONE, 10: S10.COST_TEN, 30: S10.COST_THIRTY } : { 1: 4, 10: 35, 30: 90 };
    return E3 ? { 1: E3.COST_ONE, 10: E3.COST_TEN, 30: E3.COST_THIRTY } : { 1: 4, 10: 35, 30: 90 };
  }
  // 할인 배지(%) — 1회 단가 × 30 대비 30연차 절약률 (400/3500/9000 → 25%)
  function summonSalePct(costs) { return Math.max(0, Math.round((1 - costs[30] / (costs[1] * 30)) * 100)); }
  // 카드 1장 = 3행 고정 구조 (절대위치 0 · flex 정상 흐름)
  //   ① .sum-head  [P 확률표] · 제목(능력치)            ← v3.7.2: 따로 있던 [▶ 무료 5/5] 버튼 삭제
  //   ② .sum-main  심플 아이콘(.sum-ic) + [1회(무료 통합) · 10회 · 30회] (.sum-btns 3열 그리드)
  //   ③ .sum-gage  Lv. + 게이지(.sum-bar) + 진행/필요(.sum-cnt) — 누르면 다음 확정 보상 안내
  function buildSummonCards() {
    if (!elSumCards) return;
    elSumCards.innerHTML = '';
    const st0 = adFreeState();
    SUMMON_KINDS.forEach(function (k) {
      const costs = summonCosts(k.kind);
      const sale = summonSalePct(costs);
      const free0 = st0.left > 0;
      const card = document.createElement('div');
      card.className = 'sum-card k-' + k.cat; card.dataset.kind = k.cat; card.dataset.pool = poolOfKind(k.cat); card.setAttribute('role', 'listitem');
      card.title = k.name + ' (' + k.stat + ') · ' + k.sub;
      card.innerHTML =
        '<div class="sum-head">' +
          '<button class="sum-p" type="button" data-odds="' + k.cat + '" aria-label="' + k.name + ' 확률표 보기" title="' + k.name + ' 확률표"><i aria-hidden="true">P</i><span>확률표</span></button>' +
          '<b class="sum-title">' + k.name + '<em> (' + k.stat + ')</em></b>' +
        '</div>' +
        '<div class="sum-main">' +
          '<span class="sum-ic" aria-hidden="true">' + (SUM_ICON_SVG[k.cat] || '') + '</span>' +
          '<div class="sum-btns">' +
            '<button class="sum-btn one' + (free0 ? ' free' : '') + '" type="button" data-n="1" data-mode="' + (free0 ? 'free' : 'gem') + '" aria-label="' + sumOneAria(k, free0, st0, costs) + '">' + sumOneHtml(free0, st0, costs) + '</button>' +
            '<button class="sum-btn ten" type="button" data-n="10" aria-label="' + k.name + ' 10연차 · 별빛 다이아 ' + plainNum(costs[10]) + '"><span class="sb-t">10회</span><span class="sb-c"><svg class="gem-ico" viewBox="0 0 16 16" aria-hidden="true"><use href="#icoGem"/></svg><b>' + plainNum(costs[10]) + '</b></span></button>' +
            '<button class="sum-btn thirty" type="button" data-n="30" aria-label="' + k.name + ' 30연차 · 별빛 다이아 ' + plainNum(costs[30]) + ' (' + sale + '% 할인)"><span class="sb-t">30회' + (sale > 0 ? '<i class="eq-sale" aria-hidden="true">-' + sale + '%</i>' : '') + '</span><span class="sb-c"><svg class="gem-ico" viewBox="0 0 16 16" aria-hidden="true"><use href="#icoGem"/></svg><b>' + plainNum(costs[30]) + '</b></span></button>' +
          '</div>' +
        '</div>' +
        '<button class="sum-gage" type="button" data-gage="' + k.cat + '" aria-label="' + k.name + ' 소환 레벨 · 다음 확정 보상 안내">' +
          '<b class="sum-glv">Lv.1</b><span class="sum-bar" aria-hidden="true"><i></i></span><span class="sum-cnt">0/0</span>' +
        '</button>';
      [1, 10, 30].forEach(function (n) {
        const b = card.querySelector('[data-n="' + n + '"]');
        sumBtns[k.cat][n] = b;
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          // v3.7.2 — 1회 버튼: 오늘 무료 소환 횟수가 남아 있으면 0💎 무료 소환, 다 쓰면 일반 1회(💎)
          if (n === 1 && adFreeState().left > 0) { doAdFreePull(k.cat); return; }
          if (k.kind === 'skill') doSkSummon(n); else doSummon(n, k.cat);
        });
      });
      adFreeBtns[k.cat] = sumBtns[k.cat][1];   // 무료 소환 상태 표시·pop 대상 = [1회] 버튼 (하루 횟수는 4장 공용)
      const pb = card.querySelector('.sum-p');
      if (pb) pb.addEventListener('click', function (e) { e.stopPropagation(); openOdds(k.cat); });
      const gb = card.querySelector('.sum-gage');
      if (gb) gb.addEventListener('click', function (e) { e.stopPropagation(); showSumNextToast(k.cat); });
      sumCardRefs[k.cat] = { card: card, lv: card.querySelector('.sum-glv'), fill: card.querySelector('.sum-bar i'), cnt: card.querySelector('.sum-cnt'), pBtn: pb, gage: gb };
      elSumCards.appendChild(card);   // 🛒 v3.7.1 — 4장 모두 항상 보인다 (풀 탭으로 숨기지 않음)
    });
    refreshSummonCards();
    refreshSummonLv(true);
  }
  // v3.7.2 — 무료 소환을 [1회] 버튼에 통합: 남으면 [1회 ▶ 무료 5/5] · 다 쓰면 [1회 💎 400](다이아 충분 시 앰버 / 부족 시 회색)
  function refreshAdFreeBtns() {
    const st = adFreeState();
    const free = st.left > 0;
    SUMMON_KINDS.forEach(function (k) {
      const b = sumBtns[k.cat] && sumBtns[k.cat][1]; if (!b) return;
      const costs = summonCosts(k.kind);
      const canBuy = S.gems >= costs[1];
      const html = sumOneHtml(free, st, costs);
      b.classList.toggle('free', free);
      b.classList.toggle('can', !free && canBuy);
      b.dataset.mode = free ? 'free' : 'gem';
      b.setAttribute('aria-label', sumOneAria(k, free, st, costs));
      b.setAttribute('aria-disabled', (!free && !canBuy) ? 'true' : 'false');
      if (b._oneHtml !== html) { b.innerHTML = html; b._oneHtml = html; }
    });
    refreshShopDot();   // 🆕 v2.5 — 무료 소환 횟수 변화 = 상점 탭 점 즉시 갱신
  }
  function refreshSummonCards() {
    SUMMON_KINDS.forEach(function (k) {
      const costs = summonCosts(k.kind);
      const b = sumBtns[k.cat]; if (!b) return;
      [10, 30].forEach(function (n) { if (b[n]) b[n].classList.toggle('can', S.gems >= costs[n]); });
    });
    refreshAdFreeBtns();   // 1회 버튼 = 무료(▶ 무료 N/5) 또는 유료(💎 400) 상태까지 함께 갱신
  }
  // 📺 ▶ 무료 소환 — 원하는 카드(무기·방어구·반지·스킬)에서 0💎 1회 즉시 소환 (하루 공용 5/5 · 소환 Lv 누적 정상 반영)
  function doAdFreePull(kind) {
    if (!E3) return { ok: false };
    const isSkill = kind === 'skill';
    const c = isSkill ? 'skill' : ((kind && E3.catInfo(kind)) ? kind : eqCat);
    const st = adFreeState();
    const btn = adFreeBtns[c] || null;
    if (st.left <= 0) {
      Sound.deny(); denyEl(btn); refreshAdFreeBtns();
      showShopToast('오늘 무료 소환 5회를 다 썼어요 · 내일 자정(KST)에 다시 충전!');
      return { ok: false, reason: 'limit', state: st };
    }
    let r;
    if (isSkill) {
      if (swap.on) exitSwapMode('summon');
      r = combat.summonSkills(1, SUM.skill.lv, { free: true });
    } else {
      r = combat.summonEquip(c, 1, SUM[poolOfKind(c)].lv, { free: true });
    }
    if (!r.ok) return r;
    adFreePull.date = adFreeToday(); adFreePull.used = Math.min(AD_FREE_MAX, st.used + 1); saveAdFree();
    const best = isSkill ? r.results.reduce(function (a, x) { return x.grade > a ? x.grade : a; }, 1)
                         : r.results.reduce(function (a, x) { return x.tier > a ? x.tier : a; }, 0);
    Sound.summon(best);
    popEl(btn);
    const gifts = addSummonCount(r.results.length, c);   // 누적 소환 +1 · 레벨업 확정 보상
    if (Missions) Missions.track('summons', r.results.length);
    if (isSkill) { saveSkills(); refreshSkillGrid(); } else { saveEquip(); refreshEq(); }
    saveProgress(); refreshHud(); refreshAdFreeBtns();
    const fpool = poolOfKind(c);
    if (gifts.length) showShopToast('🎁 ' + POOL_LABEL[fpool] + ' 소환 Lv.' + SUM[fpool].lv + ' 달성! ' + gifts[0].full + ' 지급', 3200);
    if (isSkill) showSkReveal(r.results, r.results.length); else showReveal(r.results, r.results.length, c);
    r.gifts = gifts; r.summonLv = SUM[fpool].lv; r.cat = c; r.pool = fpool; r.free = true; r.adFree = adFreeState();
    return r;
  }
  // 상점 탭 서브탭 — 'summon'(기본 ✨ 소환) | 'store'(💎 상점)
  let shopSub = 'summon';
  function setShopSub(sub) {
    const v = sub === 'store' ? 'store' : 'summon';
    shopSub = v;
    if (elSummonPane) elSummonPane.hidden = v !== 'summon';
    if (elStorePane) elStorePane.hidden = v !== 'store';
    elShopSubs.forEach(function (b) {
      if (!b) return;
      const on = b.dataset.sub === v;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (v === 'store') refreshShop(); else { refreshSummonLv(); refreshSummonCards(); }
    return shopSub;
  }

  function doAutoEquip(cat) {
    const c = cat && E3.catInfo(cat) ? cat : eqCat;
    const r = combat.autoEquipBest(c);
    if (r.ok) {
      Sound.equip(); popEl(elEqAuto); saveEquip(); refreshHud(); refreshEq(); if (eqd.open) refreshEquipDetail();
      const it = E3.byId(r.id);
      showShopToast('최강 ' + eqCatName(c) + ' 장착! ' + it.full + ' (' + it.statName + ' +' + E3.numStr(r.equip) + '%)');
    } else {
      Sound.ui(); denyEl(elEqAuto);
      if (r.reason === 'same') showShopToast('이미 최강 ' + eqCatName(c) + '을(를) 장착 중이에요');
    }
    return r;
  }

  function doBulkSynth(cat) {
    const c = (cat && E3.catInfo(cat)) ? cat : eqCat;
    const r = combat.synthAll(c);
    if (r.ok && r.count > 0) {
      const last = E3.byId(r.results[r.results.length - 1].to);
      Sound.synth(); popEl(elEqBulkSynth); popEl(elEqdBulk);
      if (Missions) Missions.track('merges', r.count);
      saveEquip(); refreshHud(); refreshEq(); if (eqd.open) refreshEquipDetail();
      showShopToast('일괄 합성 ' + r.count + '건! → ' + last.full);
    } else {
      Sound.deny(); denyEl(elEqBulkSynth);
      showShopToast('합성할 ' + eqCatName(c) + '이 없어요 · 같은 장비 5개가 모여야 해요');
    }
    return r;
  }

  function setEqCat(cat) {
    if (!E3 || !E3.catInfo(cat) || eqCat === cat) return eqCat;
    eqCat = cat;
    hideReveal();
    buildEqCards(); refreshEq();
    return eqCat;
  }

  // ───────── ⚔️🛡️💍 장비 상세 팝업 [강화 | 합성] ─────────
  function eqdOwn(it) { return eqOwnedMap(it.cat)[it.id] | 0; }
  function eqdEquipped(it) { return (eqOwnedMap(it.cat)[it.id] | 0) > 0 && eqEquippedId(it.cat) === it.id; }

  function buildEquipDetail(id) {
    if (!E3) return null;
    const it = E3.byId(id); if (!it) return null;
    const enh = E3.clampEnh(id, S.enh[id] | 0);
    const count = eqdOwn(it);
    const equipped = eqdEquipped(it);
    const maxEnh = E3.maxEnhOf ? E3.maxEnhOf(id) : E3.MAX_ENH;   // 등급별 상한 (일반 +50 … 성좌 +300 · 각성 시 extraCap)
    const eqCur = E3.equipEffect(id, enh);
    const eqNext = enh < maxEnh ? E3.equipEffect(id, enh + 1) : eqCur;
    const owCur = E3.ownedEffect(id, enh);
    const owNext = enh < maxEnh ? E3.ownedEffect(id, enh + 1) : owCur;
    const cost = E3.enhanceCost(id, enh);
    const nextId = E3.nextId(id), nxt = nextId ? E3.byId(nextId) : null;
    const need = E3.MERGE_NEED;
    const plan = eqBulkPlan(it.cat);
    return {
      id: id, cat: it.cat, it: it, grade: it.grade, gradeName: it.gradeName, col: it.col, deep: it.deep, glow: it.glow,
      enh: enh, maxEnh: maxEnh, atMaxEnh: enh >= maxEnh, count: count, owned: count > 0, equipped: equipped,
      statName: it.statName, eqCur: eqCur, eqNext: eqNext, owCur: owCur, owNext: owNext, cost: cost,
      canEnh: count > 0 && enh < maxEnh && S.dust >= cost, canAfford: S.dust >= cost, dust: S.dust,
      need: need, canSynth: count >= need && !!nxt,
      nextId: nextId, nextIt: nxt,
      nextName: nxt ? (nxt.gradeName + ' ' + nxt.sub + ' · ' + nxt.name) : '',
      nextStatName: nxt ? nxt.statName : '', nextEq: nxt ? E3.equipEffect(nxt.id, S.enh[nxt.id] | 0) : 0, nextOwn: nxt ? E3.ownedEffect(nxt.id, S.enh[nxt.id] | 0) : 0,
      bulkCount: plan.length, gold: S.gold, tab: eqd.tab,
    };
  }

  function paintEquipDetail(m) {
    if (!m || !elEqd) return;
    const it = m.it;
    if (elEqdCard) {
      elEqdCard.style.setProperty('--tc', m.col); elEqdCard.style.setProperty('--td', m.deep); elEqdCard.style.setProperty('--tg', m.glow);
      elEqdCard.dataset.grade = String(m.grade); elEqdCard.dataset.cat = m.cat; elEqdCard.dataset.tab = eqd.tab;
      elEqdCard.classList.toggle('unowned', !m.owned);
    }
    if (elEqdIcon) {
      if (elEqdIcon.getAttribute('src') !== it.img) elEqdIcon.src = it.img;
      elEqdIcon.alt = it.name + ' 아이콘';
      elEqdIcon.className = 'eqd-ico' + (m.cat === 'weapon' ? ' sword' : ' item');
    }
    if (elEqdGrade) elEqdGrade.textContent = m.gradeName + ' · ' + it.sub;
    if (elEqdName) elEqdName.textContent = it.name;
    if (elEqdEnh) {
      // +N / 등급 상한 — '+12/100' · 상한에 닿으면 '+50 MAX' (상한은 maxEnhOf 하나에서 온다 · 하드코딩 0)
      elEqdEnh.textContent = '+' + m.enh + (m.atMaxEnh ? ' MAX' : '/' + m.maxEnh);
      elEqdEnh.classList.toggle('zero', m.enh <= 0);
      elEqdEnh.classList.toggle('max', m.atMaxEnh);
      elEqdEnh.setAttribute('aria-label', '강화 +' + m.enh + ' / 최대 +' + m.maxEnh + (m.atMaxEnh ? ' · 최대 강화' : ''));
    }
    if (elEqdTnum) { elEqdTnum.textContent = it.sub || ''; elEqdTnum.hidden = !it.sub; }
    if (elEqdSynTxt) elEqdSynTxt.textContent = Math.min(m.count, m.need) + ' / ' + m.need;
    if (elEqdSynFill) elEqdSynFill.style.width = Math.round(Math.min(1, m.count / m.need) * 100) + '%';
    if (elEqdSynBar) elEqdSynBar.classList.toggle('full', m.count >= m.need);
    // ── 장착 효과 · 보유 효과(30%) ──
    if (elEqdEqLb) elEqdEqLb.textContent = m.statName;
    if (elEqdEqCur) elEqdEqCur.textContent = E3.pctText(m.eqCur);
    if (elEqdEqNext) { elEqdEqNext.textContent = m.atMaxEnh ? 'MAX' : E3.pctText(m.eqNext); elEqdEqNext.classList.toggle('max', m.atMaxEnh); }
    if (elEqdOwLb) elEqdOwLb.textContent = m.statName;
    if (elEqdOwRate) elEqdOwRate.textContent = E3.numStr(E3.OWNED_RATE * 100) + '% 누적';
    if (elEqdOwCur) elEqdOwCur.textContent = '+' + E3.pctText(m.owCur);
    if (elEqdOwNext) { elEqdOwNext.textContent = m.atMaxEnh ? 'MAX' : '+' + E3.pctText(m.owNext); elEqdOwNext.classList.toggle('max', m.atMaxEnh); }
    // ── 탭 [강화 | 합성] ──
    const syn = eqd.tab === 'synth';
    if (elEqTabUp) { elEqTabUp.classList.toggle('on', !syn); elEqTabUp.setAttribute('aria-selected', syn ? 'false' : 'true'); }
    if (elEqTabSynth) { elEqTabSynth.classList.toggle('on', syn); elEqTabSynth.setAttribute('aria-selected', syn ? 'true' : 'false'); }
    if (elEqdSynthBox) {
      elEqdSynthBox.hidden = !syn;
      if (syn) {
        if (elEqdSynthCap) elEqdSynthCap.textContent = '합성 결과 미리보기';
        if (m.nextIt) {
          if (elEqdSynthName) elEqdSynthName.textContent = m.nextName;
          if (elEqdSynthFx) elEqdSynthFx.textContent = m.nextStatName + ' +' + E3.numStr(m.nextEq) + '%';
          if (elEqdSynthSub) elEqdSynthSub.textContent = m.count >= m.need
            ? ('5 / 5 · 합성 가능! · 다음 단계 ' + m.nextName)
            : ('같은 장비 ' + m.count + ' / ' + m.need + '개 · ' + (m.need - m.count) + '개 더 모으면 ' + m.nextName);
        } else {
          if (elEqdSynthName) elEqdSynthName.textContent = '최고 등급';
          if (elEqdSynthFx) elEqdSynthFx.textContent = '더 합성할 수 없어요';
          if (elEqdSynthSub) elEqdSynthSub.textContent = '성좌 T4 · 최고 등급이에요';
        }
      }
    }
    // ── 하단 버튼 ──
    if (elEqdMain) {
      elEqdMain.classList.toggle('synth', syn);
      if (!syn) {
        elEqdMain.classList.toggle('can', m.canEnh);
        elEqdMain.classList.toggle('off', !m.canEnh);
        if (elEqdMainLb) elEqdMainLb.textContent = '강화';
        if (elEqdMainCost) elEqdMainCost.textContent = m.atMaxEnh ? 'MAX' : fmtNum(m.cost);
        if (elEqdMainSub) elEqdMainSub.classList.remove('synth-sub');
        elEqdMain.setAttribute('aria-label', '강화 · +' + m.enh + ' → +' + (m.enh + 1) + ' · ✨ 별빛 가루 ' + fmtNum(m.cost));
      } else {
        elEqdMain.classList.toggle('can', m.canSynth);
        elEqdMain.classList.toggle('off', !m.canSynth);
        if (elEqdMainLb) elEqdMainLb.textContent = '합성';
        if (elEqdMainCost) elEqdMainCost.textContent = Math.min(m.count, m.need) + ' / ' + m.need + ' → ' + (m.nextIt ? (m.nextIt.gradeName + ' ' + m.nextIt.sub) : 'MAX');
        elEqdMain.setAttribute('aria-label', '합성 · ' + Math.min(m.count, m.need) + '/' + m.need + ' → ' + (m.nextName || '최고 등급'));
      }
    }
    if (elEqdBulk) {
      elEqdBulk.hidden = !syn;
      elEqdBulk.classList.toggle('can', m.bulkCount > 0);
      if (elEqdBulkTag) elEqdBulkTag.textContent = m.bulkCount + '건 가능';
    }
    if (elEqdEquip) {
      if (!m.owned) { elEqdEquip.textContent = '미보유'; elEqdEquip.className = 'eqd-btn equip off'; elEqdEquip.setAttribute('aria-pressed', 'false'); elEqdEquip.setAttribute('aria-disabled', 'true'); }
      else if (m.equipped) { elEqdEquip.textContent = '장착 중'; elEqdEquip.className = 'eqd-btn equip on'; elEqdEquip.setAttribute('aria-pressed', 'true'); elEqdEquip.setAttribute('aria-disabled', 'false'); }
      else { elEqdEquip.textContent = '장착'; elEqdEquip.className = 'eqd-btn equip'; elEqdEquip.setAttribute('aria-pressed', 'false'); elEqdEquip.setAttribute('aria-disabled', 'false'); }
      elEqdEquip.setAttribute('aria-label', m.equipped ? (it.full + ' 장착 중') : (m.owned ? (it.full + ' 장착') : (it.full + ' 미보유')));
    }
    // ── ✨ 별빛 가루 잔액·강화 비용 잔액 줄 ──
    if (elEqdDustBar) {
      const lack = !syn && !m.atMaxEnh && !m.canAfford;
      elEqdDustBar.classList.toggle('lack', lack);
      if (elEqdDustHave) elEqdDustHave.textContent = fmtNum(m.dust);
      if (elEqdDustCost) elEqdDustCost.textContent = syn ? (m.owned ? '보유 중' : '미보유') : (m.atMaxEnh ? 'MAX' : ('필요 ' + fmtNum(m.cost)));
    }
    // ── 안내 한 줄 (상태 메시지) ──
    if (elEqdNote) {
      let note = '';
      if (!m.owned) note = '미보유 · 💎 ' + eqCatName(m.cat) + ' 소환으로 획득할 수 있어요';
      else if (!syn && m.atMaxEnh) note = m.enh > m.maxEnh
        ? ('+' + m.maxEnh + ' 최대 강화 · 기존 +' + m.enh + ' 효과는 그대로예요')   // 상한이 내려간 옛 세이브 — 수치 보존 안내
        : ('+' + m.maxEnh + ' 최대 강화 달성!');
      else if (!syn && !m.canAfford) note = '✨ 별빛 가루가 부족해요 · 던전 → 별빛 가루 성소';
      else if (syn && !m.nextIt) note = '성좌 T4 최고 등급 · 더 합성할 수 없어요';
      else if (syn && !m.canSynth) note = '같은 장비 ' + m.need + '개가 모이면 다음 단계로 합성!';
      elEqdNote.textContent = note; elEqdNote.hidden = !note;
    }
  }

  function placeEquipDetail() {
    if (!elEqd) return;
    const H = window.innerHeight || 0;
    let top = 0;
    if (elShop) top = Math.round(elShop.getBoundingClientRect().top);
    if (!(top > 80)) top = Math.round(H * 0.64);
    const gap = 8;
    elEqd.style.setProperty('--eqd-bottom', Math.max(6, H - top + gap) + 'px');
    elEqd.style.setProperty('--eqd-maxh', Math.max(220, top - gap - 6) + 'px');
  }

  function refreshEquipDetail() {
    if (!eqd.open || !eqd.id) return null;
    const m = buildEquipDetail(eqd.id);
    eqd.model = m;
    paintEquipDetail(m);
    return m;
  }

  function openEquipDetail(id, opt) {
    if (!elEqd || !E3) return { ok: false, reason: 'nomodal' };
    const it = E3.byId(id);
    if (!it) return { ok: false, reason: 'unknown' };
    if (!eqd.open) eqd.prevFocus = document.activeElement || null;
    eqd.open = true; eqd.cat = it.cat; eqd.id = it.id;
    if (opt && opt.tab) eqd.tab = opt.tab; else if (!(opt && opt.keepTab)) eqd.tab = 'upgrade';
    refreshEquipDetail(); placeEquipDetail();
    elEqd.classList.add('on'); elEqd.setAttribute('aria-hidden', 'false');
    if (elEqdCard) { elEqdCard.classList.remove('pop-ico'); void elEqdCard.offsetWidth; elEqdCard.classList.add('pop-ico'); }
    if (elEqdClose && !(opt && opt.noFocus)) { try { elEqdClose.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
    return { ok: true, id: eqd.id, cat: eqd.cat, tab: eqd.tab };
  }

  function closeEquipDetail() {
    if (!elEqd || !eqd.open) return { ok: false };
    eqd.open = false; eqd.id = null; eqd.model = null;
    elEqd.classList.remove('on'); elEqd.setAttribute('aria-hidden', 'true');
    const pf = eqd.prevFocus; eqd.prevFocus = null;
    if (pf && pf.focus) { try { pf.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
    return { ok: true };
  }

  function setEqdTab(tab) {
    if (!eqd.open) return eqd.tab;
    eqd.tab = tab === 'synth' ? 'synth' : 'upgrade';
    refreshEquipDetail();
    return eqd.tab;
  }

  // ◀ ▶ — 같은 부위의 옆 장비로 넘김 (체인 순서 · 양 끝에서 되돌아옴)
  function cycleEquipDetail(dir) {
    if (!eqd.open || !eqd.id || !E3) return null;
    const it = E3.byId(eqd.id); if (!it) return null;
    const arr = E3.list(it.cat);
    const i = (it.chainIdx + (dir < 0 ? -1 : 1) + arr.length) % arr.length;
    eqd.id = arr[i].id;
    refreshEquipDetail();
    if (elEqdCard) { elEqdCard.classList.remove('pop-ico'); void elEqdCard.offsetWidth; elEqdCard.classList.add('pop-ico'); }
    Sound.ui();
    return eqd.id;
  }

  function onEqdEnhance() {
    if (!eqd.open || !eqd.id) return { ok: false };
    const id = eqd.id, it = E3.byId(id);
    const r = combat.enhanceItem(id);
    if (r.ok) {
      Sound.upgrade(); popEl(elEqdMain);
      if (Missions) Missions.track('enh', 1);
      saveProgress(); saveEquip(); refreshHud(); refreshEq(); refreshEquipDetail();
      showShopToast('강화 성공! +' + r.enh + ' · ' + it.statName + ' ' + E3.pctText(r.equip) + ' (보유 +' + E3.pctText(r.owned) + ')');
      if (elEqdCard) { elEqdCard.classList.remove('pop-ico'); void elEqdCard.offsetWidth; elEqdCard.classList.add('pop-ico'); }
    } else {
      Sound.deny(); denyEl(elEqdMain);
      if (r.reason === 'dust') showShopToast('✨ 별빛 가루가 부족해요! (던전 → 별빛 가루 성소)');
      else if (r.reason === 'max') showShopToast('+' + (r.maxEnh || E3.maxEnhOf(id)) + ' 최대 강화예요');
      else if (r.reason === 'locked') showShopToast('미보유 장비는 강화할 수 없어요');
    }
    return r;
  }

  function onEqdSynth() {
    if (!eqd.open || !eqd.id) return { ok: false };
    const id = eqd.id, from = E3.byId(id);
    const r = combat.synthItem(id);
    if (r.ok) {
      Sound.synth(); popEl(elEqdMain);
      if (Missions) Missions.track('merges', 1);
      saveEquip(); refreshHud(); refreshEq();
      eqd.id = r.to; eqd.cat = from.cat;   // 팝업이 합성으로 얻은 새 등급/단계로 넘어간다
      refreshEquipDetail();
      const to = E3.byId(r.to);
      showShopToast('합성 성공! ' + from.full + ' ×5 → ' + to.full);
      if (elEqdCard) { elEqdCard.classList.remove('pop-ico'); void elEqdCard.offsetWidth; elEqdCard.classList.add('pop-ico'); }
    } else {
      Sound.deny(); denyEl(elEqdMain);
      if (r.reason === 'max') showShopToast('성좌 최고 등급이에요 · 더 합성할 수 없어요');
      else showShopToast('같은 장비 5개가 모여야 합성할 수 있어요 (' + (r.have || 0) + '/' + E3.MERGE_NEED + ')');
    }
    return r;
  }

  function onEqdEquip() {
    if (!eqd.open || !eqd.id) return { ok: false };
    const id = eqd.id, it = E3.byId(id);
    const r = combat.equipItem(id);
    if (r.ok) {
      Sound.equip(); popEl(elEqdEquip);
      saveEquip(); refreshHud(); refreshEq(); refreshEquipDetail();
      showShopToast(it.full + ' 장착! ' + it.statName + ' +' + E3.numStr(r.equip) + '%');
    } else if (r.reason === 'locked') {
      Sound.deny(); denyEl(elEqdEquip);
      showShopToast('아직 미보유예요 · 💎 ' + eqCatName(it.cat) + ' 소환으로 획득!');
    } else {
      Sound.ui(); denyEl(elEqdEquip);
      if (r.reason === 'same') showShopToast('이미 장착 중인 ' + eqCatName(it.cat) + '이에요');
    }
    return r;
  }

  function onEqdMain() { return eqd.tab === 'synth' ? onEqdSynth() : onEqdEnhance(); }

  // 탭: 'upgrade'(강화) | 'stat'(성장) | 'skill'(스킬) | 'equip'(장비) | 'shop'(상점)   · 🏰 v3.5: 던전은 하단 탭이 아니라 우측 [던전] 버튼 → 전용 모달(#dgnModal)
  function setTab(mode) {
    // 🏰 v3.5 하위 호환 — setTab('dungeon') · __V2.openTab('dungeon') · __V2.tab('dungeon') 은 전용 던전 모달을 연다 (하단 탭 상태는 그대로)
    if (mode === 'dungeon') { if (typeof openDungeonModal === 'function') openDungeonModal(); return; }
    if (swap.on) exitSwapMode('tab');   // 다른 탭 이동 = 교체 모드 깔끔하게 해제
    const m = (mode === 'stat' || mode === 'skill' || mode === 'equip' || mode === 'shop') ? mode : 'upgrade';
    eqOpen = m === 'equip';
    document.body.classList.toggle('eq-open', eqOpen);
    document.body.dataset.tab = m;
    if (elUpBody) elUpBody.hidden = m !== 'upgrade';
    if (elSpBody) elSpBody.hidden = m !== 'stat';
    if (skd.open) closeSkillDetail();
    if (eqd.open) closeEquipDetail();
    if (elSkBody) elSkBody.hidden = m !== 'skill';
    if (elEqBody) elEqBody.hidden = m !== 'equip';
    if (elShopBody) elShopBody.hidden = m !== 'shop';
    if (elTabUp) { elTabUp.classList.toggle('on', m === 'upgrade'); elTabUp.setAttribute('aria-selected', m === 'upgrade' ? 'true' : 'false'); }
    if (elTabStat) { elTabStat.classList.toggle('on', m === 'stat'); elTabStat.setAttribute('aria-selected', m === 'stat' ? 'true' : 'false'); }
    if (elTabSkill) { elTabSkill.classList.toggle('on', m === 'skill'); elTabSkill.setAttribute('aria-selected', m === 'skill' ? 'true' : 'false'); }
    if (elTabEq) { elTabEq.classList.toggle('on', m === 'equip'); elTabEq.setAttribute('aria-selected', m === 'equip' ? 'true' : 'false'); }
    if (elTabShop) { elTabShop.classList.toggle('on', m === 'shop'); elTabShop.setAttribute('aria-selected', m === 'shop' ? 'true' : 'false'); }
    hideReveal(); hideSkReveal();
    if (eqOpen) { if (!eqCards.length) buildEqCards(); refreshEq(); } else refreshHud();
    if (m === 'skill') refreshSkillGrid();
    if (m === 'shop') { refreshShop(); setShopSub(shopSub); }
    if (m === 'stat') refreshPromotion(true);
    placeShop();
  }
  function setEqTab(open) { setTab(open ? 'equip' : 'upgrade'); }

  // ───────── 입력 ─────────
  if (elTabUp) elTabUp.addEventListener('click', function () { if (document.body.dataset.tab !== 'upgrade') { Sound.ui(); setTab('upgrade'); } });
  if (elTabStat) elTabStat.addEventListener('click', function () { if (document.body.dataset.tab !== 'stat') { Sound.ui(); setTab('stat'); } });
  if (elTabSkill) elTabSkill.addEventListener('click', function () { if (document.body.dataset.tab !== 'skill') { Sound.ui(); setTab('skill'); } });
  if (elTabEq) elTabEq.addEventListener('click', function () { if (document.body.dataset.tab !== 'equip') { Sound.ui(); setTab('equip'); } });
  if (elTabShop) elTabShop.addEventListener('click', function () { if (document.body.dataset.tab !== 'shop') { Sound.ui(); setTab('shop'); } });
  // 🔄 교체 선택 모드 — [취소] 버튼 · ESC 로 해제 (슬롯 변화 0)
  if (elSwapCancel) elSwapCancel.addEventListener('click', function (e) { e.stopPropagation(); Sound.ui(); exitSwapMode('cancel'); });
  if (elShopDaily) elShopDaily.addEventListener('click', function () { claimDaily(); });
  if (elShopAd) elShopAd.addEventListener('click', function () { onAdClick(); });
  if (elIapOk) elIapOk.addEventListener('click', function () { Sound.ui(); closeIapModal(); });
  if (elIapModal) elIapModal.addEventListener('click', function (e) { if (e.target === elIapModal) closeIapModal(); });
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (typeof dgnModalOpen !== 'undefined' && dgnModalOpen) { if (typeof dgnEscape === 'function') { Sound.ui(); dgnEscape(); return; } Sound.ui(); closeDungeonModal(); return; } if (sg.open) { Sound.ui(); closeStageModal(); return; } if (swap.on) { Sound.ui(); exitSwapMode('esc'); return; } closeIapModal(); if (gca.open) { if (gca.phase === 'finale' && !gca.done) gcEndFinale(); else if (!gca.done) gcFinish(true); else closeGacha(); } if (so.open) closeOdds(); if (skd.open) closeSkillDetail(); if (eqd.open) closeEquipDetail(); if (skb.open) closeSkillBulkResult(); if (typeof awkCloseModal === 'function' && awk.step) awkCloseModal(); if (typeof closeMissions === 'function') closeMissions(); } });
  // 📖✨ 스킬 상세 팝업 — 바깥 탭(딤 배경) · ✕ · 장착/해제 · 강화(합성)
  if (elSkd) elSkd.addEventListener('click', function (e) { if (e.target === elSkd || (e.target && e.target.classList && e.target.classList.contains('skd-pos'))) closeSkillDetail(); });
  if (elSkdClose) elSkdClose.addEventListener('click', function () { Sound.ui(); closeSkillDetail(); });
  if (elSkdEquip) elSkdEquip.addEventListener('click', function () { onSkdEquip(); });
  if (elSkdEnhance) elSkdEnhance.addEventListener('click', function () { onSkdEnhance(); });
  if (elSkdMerge) elSkdMerge.addEventListener('click', function () { onSkdMerge(); });
  if (elClearSkip) elClearSkip.addEventListener('pointerdown', function (e) { e.preventDefault(); skipClearAnim(); });
  if (elEqAuto) elEqAuto.addEventListener('click', function () { doAutoEquip(); });
  if (elEqBulkSynth) elEqBulkSynth.addEventListener('click', function () { doBulkSynth(); });
  // 🛠️ v3.1 — 여분 장비 일괄 분해: 장착 중·1개 보호(잠금 유지) · 여분(N−1)을 ✨ 별빛 가루로 (등급·단계 비례)
  const elEqBulkDis = document.getElementById('eqBulkDis');
  function doBulkDismantle() {
    if (!E3) return { ok: false, reason: 'noequip' };
    const V = [6, 15, 40, 100, 260, 600];
    let total = 0, kinds = 0, n = 0, dust = 0;
    ['weapon', 'armor', 'ring'].forEach(function (cat) {
      const own = eqOwnedMap(cat), cur = eqEquippedId(cat);
      for (const id in own) {
        const c = own[id] | 0; if (c <= 1 || id === cur) continue;
        const it = E3.byId(id); if (!it) continue;
        const ex = c - 1;
        total += V[Math.max(0, Math.min(5, it.grade | 0))] * Math.max(1, it.stage | 0) * ex;
        own[id] = 1; kinds += 1; n += ex;
      }
    });
    if (n <= 0) { Sound.deny(); showShopToast('분해할 여분 장비가 없어요 (장착·1개 보호)'); return { ok: false, reason: 'none', count: 0 }; }
    dust = Math.round(total);
    S.dust = Math.floor((S.dust || 0) + dust);
    try { saveEquip(); } catch (e) { /* noop */ }
    try { saveProgress(); } catch (e) { /* noop */ }
    try { if (Sound.synth) Sound.synth(); } catch (e) { /* noop */ }
    showShopToast('♻ 여분 장비 ' + n + '개 분해 · ✨ 별빛 가루 +' + fmtNum(dust) + ' (장착·1개 보호)');
    refreshEq(); refreshHud();
    return { ok: true, count: n, kinds: kinds, dust: dust };
  }
  if (elEqBulkDis) elEqBulkDis.addEventListener('click', function () { doBulkDismantle(); });
  if (elEqReveal) elEqReveal.addEventListener('click', onRevealClick);
  // ⚔️🛡️💍 장비 탭 서브탭 [무기 | 방어구 | 반지] · 상세 팝업 [강화 | 합성] · ◀ ▶ · 강화/합성/장착
  if (elEqSubWeapon) elEqSubWeapon.addEventListener('click', function () { if (eqCat !== 'weapon') { Sound.ui(); setEqCat('weapon'); } });
  if (elEqSubArmor) elEqSubArmor.addEventListener('click', function () { if (eqCat !== 'armor') { Sound.ui(); setEqCat('armor'); } });
  if (elEqSubRing) elEqSubRing.addEventListener('click', function () { if (eqCat !== 'ring') { Sound.ui(); setEqCat('ring'); } });
  if (elEqd) elEqd.addEventListener('click', function (e) { if (e.target === elEqd || (e.target && e.target.classList && e.target.classList.contains('eqd-pos'))) closeEquipDetail(); });
  if (elEqdClose) elEqdClose.addEventListener('click', function () { Sound.ui(); closeEquipDetail(); });
  if (elEqTabUp) elEqTabUp.addEventListener('click', function () { if (eqd.tab !== 'upgrade') { Sound.ui(); setEqdTab('upgrade'); } });
  if (elEqTabSynth) elEqTabSynth.addEventListener('click', function () { if (eqd.tab !== 'synth') { Sound.ui(); setEqdTab('synth'); } });
  if (elEqdPrev) elEqdPrev.addEventListener('click', function () { cycleEquipDetail(-1); });
  if (elEqdNext) elEqdNext.addEventListener('click', function () { cycleEquipDetail(1); });
  if (elEqdMain) elEqdMain.addEventListener('click', function () { onEqdMain(); });
  if (elEqdBulk) elEqdBulk.addEventListener('click', function () { doBulkSynth(eqd.cat || eqCat); });
  if (elEqdEquip) elEqdEquip.addEventListener('click', function () { onEqdEquip(); });
  if (elSkReveal) elSkReveal.addEventListener('click', onRevealClick);
  if (elSkAuto) elSkAuto.addEventListener('click', function () { doSkAuto(); });
  // 🆕 상점 서브탭 [✨ 소환 | 💎 상점] · 장비/스킬 탭의 ✨ 소환 → 바로가기 · 소환 서브탭 [확률표]
  elShopSubs.forEach(function (b) { if (b) b.addEventListener('click', function () { if (shopSub !== b.dataset.sub) { Sound.ui(); setShopSub(b.dataset.sub); } }); });
  if (elSumShortcut) elSumShortcut.addEventListener('click', function () { Sound.ui(); setTab('shop'); setShopSub('summon'); });
  if (elSmOddsBtn) elSmOddsBtn.addEventListener('click', function (e) { e.stopPropagation(); openOdds(); });
  // 🎰 10·30연차 결과 모달 — 진행 중 탭 = 즉시 전체 스킵 · 피날레 탭 = 전체 결과로 · 완료 후엔 [확인] 버튼으로만 닫힘
  //  (2026-12-27: 자동 종료 0 · 바깥(배경) 탭으로는 절대 닫히지 않는다)
  if (elGachaModal) elGachaModal.addEventListener('click', function (e) {
    if (!gca.open) return;
    if (gca.phase === 'finale' && !gca.done) { Sound.ui(); gcEndFinale(); return; }
    if (!gca.done) { gcSkipNow(); return; }
    // done 상태: 배경 탭으로 닫지 않음 — [확인] 버튼(elGcOk)만 closeGacha()
  });
  if (elGcAgain) elGcAgain.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!gca.open || !gca.done) return;
    if (S.gems < gca.cost) {
      Sound.deny(); denyEl(elGcAgain);
      showShopToast('별빛 다이아가 부족해요 · 💎 ' + fmtNum(gca.cost) + ' 필요');
      return;
    }
    Sound.ui();
    if (gca.kind === 'skill') doSkSummon(gca.n); else doSummon(gca.n, gca.cat);
  });
  if (elGcOk) elGcOk.addEventListener('click', function (e) { e.stopPropagation(); Sound.ui(); closeGacha(); });
  // ⚔ [보스 도전] — 보스 게이트를 소비해 보스층으로 재도전 (열쇠·재화 소모 0 · 보스 등장 WARNING 은 bossIn 이벤트가 띄운다)
  if (elBossRetry) elBossRetry.addEventListener('click', function () {
    Sound.ui();
    const r = combat.bossRetry();
    if (!r.ok) { Sound.deny(); refreshHud(); return; }
    saveProgress(); refreshHud();
  });
  if (elGcSkip) elGcSkip.addEventListener('click', function (e) { e.stopPropagation(); gcSkipNow(); });
  // 📊 확률표 팝업
  if (elSoModal) elSoModal.addEventListener('click', function (e) { if (e.target === elSoModal) { Sound.ui(); closeOdds(); } });
  const elSoCloseBtn = document.getElementById('soClose');
  if (elSoCloseBtn) elSoCloseBtn.addEventListener('click', function () { Sound.ui(); closeOdds(); });
  // ───────── 강화 행 — 탭 & 꾹 누르기 연속 강화 · ×1 | ×10 | MAX ─────────
  const hold = { key: null, delay: 0, iv: 0, x: 0, y: 0, moved: false, fired: false };
  function rowOf(key) { return rows.find(function (r) { return r.dataset.key === key; }) || spRows.find(function (r) { return r.dataset.key === key; }); }
  // 🆕 v3.7 접이식 배수 버튼 — 평소엔 작은 현재값 버튼 1개(#upBulkCur)만, 탭하면 [×100 | ×10 | ×1] 펼침 → 선택 시 접힘 + v2.enhanceMul 저장
  const elUpBulk = document.getElementById('upBulk');
  const elUpBulkCur = document.getElementById('upBulkCur');
  const elUpBulkMenu = document.getElementById('upBulkMenu');
  function paintBulk() {
    if (elUpBulkCur) { elUpBulkCur.textContent = '×' + upBulk; elUpBulkCur.setAttribute('aria-label', '강화 배수 선택 · 현재 ×' + upBulk + ' (누르면 ×100 · ×10 · ×1 펼침)'); }
    for (const b of bulkBtns) {
      const bv = parseInt(b.dataset.bulk, 10);
      const on = bv === upBulk;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function bulkMenuOpen(open) {
    if (!elUpBulk || !elUpBulkMenu) return false;
    const on = open == null ? !elUpBulk.classList.contains('open') : !!open;
    elUpBulk.classList.toggle('open', on);
    elUpBulkMenu.hidden = !on;
    if (elUpBulkCur) elUpBulkCur.setAttribute('aria-expanded', on ? 'true' : 'false');
    return on;
  }
  function setBulk(v, opts) {
    upBulk = (v | 0) >= 100 ? 100 : ((v | 0) >= 10 ? 10 : 1);
    paintBulk();
    if (!(opts && opts.silent)) { bulkMenuOpen(false); try { localStorage.setItem(K.enhanceMul, String(upBulk)); } catch (e) { /* noop */ } }
    refreshHud();
    return upBulk;
  }
  // 강화 행 = 골드 강화 / 성장 행 = SP 1 소비
  function rowAction(key) {
    const row = rowOf(key);
    let r;
    if (key.indexOf('st') === 0) {
      r = combat.spendSP(key);
      if (r.ok) { Sound.buy(); popEl(row); saveProgress(); refreshHud(); }
      else {
        Sound.deny(); denyEl(row);
        if (r.reason === 'sp') showShopToast('SP가 부족해요 · 레벨 업(LEVEL UP!)으로 SP를 받아요');   // 🆕 v2.5: 비활성 이유 안내
      }
    } else {
      r = combat.buyMany(key, upBulk);
      if (r.ok) { Sound.buy(); popEl(row); if (Missions) Missions.track('upLv', r.count || 1); saveProgress(); refreshHud(); }
      else {
        Sound.deny(); denyEl(row);
        // 🆕 v2.5: 실패는 흔들림뿐이던 것 → 이유를 한 줄 토스트로 (골드 부족 · 성운 잠김)
        if (r.reason === 'gold') showShopToast('골드가 부족해요 · ' + fmtKor(r.cost) + ' 골드 필요');
        else if (r.reason === 'locked') showShopToast('치명타 확률 100.0% 달성 시 해금돼요');
      }
    }
    return r;
  }
  function stopHold() {
    clearTimeout(hold.delay); clearInterval(hold.iv);
    hold.delay = 0; hold.iv = 0; hold.key = null;
  }
  // 탭(짧게 누름) = 1회 · 꾹 누르기(360ms 뒤) = 연속 구매 · 스크롤 드래그(9px 이상) = 취소
  function startHold(key, e) {
    stopHold();
    hold.key = key; hold.x = (e && e.clientX) || 0; hold.y = (e && e.clientY) || 0; hold.moved = false; hold.fired = false;
    hold.delay = setTimeout(function () {
      if (!hold.key || hold.moved) return;
      hold.fired = true;
      rowAction(key);
      hold.iv = setInterval(function () {
        if (!hold.key) return stopHold();
        const r = rowAction(hold.key);
        if (!r.ok) stopHold();
      }, 90);
    }, 360);
  }
  function moveHold(e) {
    if (!hold.key) return;
    if (Math.hypot(((e && e.clientX) || 0) - hold.x, ((e && e.clientY) || 0) - hold.y) > 9) { hold.moved = true; stopHold(); }
  }
  function endHold(key) {
    const fire = hold.key === key && !hold.moved && !hold.fired;
    stopHold();
    if (fire) rowAction(key);
  }
  for (const row of rows.concat(spRows)) {
    const key = row.dataset.key;
    row.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      startHold(key, e);
    });
    row.addEventListener('pointermove', moveHold);
    row.addEventListener('pointerup', function () { endHold(key); });
    row.addEventListener('pointercancel', stopHold);
    row.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // 키보드 Enter/Space(click detail 0)만 여기서 — 포인터 입력은 pointerup 에서 처리
    row.addEventListener('click', function (e) { if (e.detail === 0) rowAction(key); });
  }
  for (const b of bulkBtns) b.addEventListener('click', function (e) { e.stopPropagation(); Sound.ui(); setBulk(parseInt(b.dataset.bulk, 10)); });
  if (elUpBulkCur) elUpBulkCur.addEventListener('click', function (e) { e.stopPropagation(); Sound.ui(); bulkMenuOpen(); });
  if (elUpBulkMenu) elUpBulkMenu.addEventListener('click', function (e) { e.stopPropagation(); });
  document.addEventListener('pointerdown', function (e) { if (elUpBulk && elUpBulk.classList.contains('open') && !elUpBulk.contains(e.target)) bulkMenuOpen(false); });
  paintBulk();
  window.addEventListener('pointerup', function () { if (hold.key) stopHold(); if (lvHold.on) lvHoldStop(); });
  window.addEventListener('blur', function () { stopHold(); if (lvHold.on) lvHoldStop(); });

  // ───────── LEVEL UP! · SP 초기화 ─────────
  // 🆕 v2.6 (클로즈 베타 피드백 "강화쪽 본캐릭 레벨도 꾹 눌러서") — 성장 탭 행 꾹 누르기와 같은 규칙을 LEVEL UP! 버튼에도 연결
  //   · 짧게 탭 = 1회 · 꾹 누르기(360ms 뒤) = 연속 레벨업(90ms 간격) · 손을 떼면(pointerup) 멈춤
  //   · EXP 부족(levelUp 실패) · pointercancel · 바깥으로 나감(pointerleave) · 드래그(9px) · blur 시 즉시 정지
  //   · 터치·마우스 공통 Pointer Events · 키보드(Enter/Space → click detail 0)는 기존처럼 1회
  // 🆕 v3.7 — 레벨 100 마일스톤 보상 (보고서 9): 100레벨마다 다이아(100,000 × 단계) + 칭호 · v2.lvMile 마지막 수령 레벨
  const LV_MILE_TITLES = { 100: '별빛 견습', 200: '별빛 기사', 300: '별빛 수호자', 400: '별빛 현자', 500: '별빛 영웅', 600: '성운 탐험가', 700: '성운 기사', 800: '성운 수호자', 900: '은하의 별', 1000: '전설의 별빛 용사' };
  let lvMile = (function () { try { const v = parseInt(localStorage.getItem(K.lvMile), 10); return isNaN(v) ? 0 : Math.max(0, Math.min(1000, v)); } catch (e) { return 0; } })();
  function lvMileReward(m) { return 100000 * (m / 100); }
  function checkLvMilestone() {
    const cur = Math.min(1000, S.level | 0);
    const m = Math.floor(cur / 100) * 100;
    if (m < 100 || m <= lvMile) return 0;
    let total = 0, last = lvMile;
    for (let t = lvMile + 100; t <= m; t += 100) { total += lvMileReward(t); last = t; }
    lvMile = last;
    try { localStorage.setItem(K.lvMile, String(lvMile)); } catch (e) { /* noop */ }
    if (total > 0) {
      S.gems += total; hudCache.gems = undefined;
      saveProgress();
      try { showGemGain(total, false); } catch (e) { /* noop */ }
      showShopToast('⭐ Lv.' + last + ' 달성 보상 +' + plainNum(total) + ' 💎 · 칭호 «' + (LV_MILE_TITLES[last] || '별빛 용사') + '»', 2600);
    }
    return total;
  }
  setTimeout(function () { try { checkLvMilestone(); } catch (e) { /* noop */ } }, 0);
  const lvHold = { on: false, delay: 0, iv: 0, x: 0, y: 0, fired: false, moved: false, sndAt: 0, count: 0 };
  function lvHoldStop() { clearTimeout(lvHold.delay); clearInterval(lvHold.iv); lvHold.delay = 0; lvHold.iv = 0; lvHold.on = false; lvHold.moved = false; }
  function lvUpOnce() {
    const r = combat.levelUp();
    if (r.ok) {
      lvHold.count++;
      const now = performance.now();
      if (!lvHold.sndAt || now - lvHold.sndAt >= 220) { Sound.levelUp(); lvHold.sndAt = now; }   // 연속 구간 사운드 폭주 방지(약 4.5회/초 상한)
      popEl(elLvUp);
      if (elLvStrip) { elLvStrip.classList.remove('flash'); void elLvStrip.offsetWidth; elLvStrip.classList.add('flash'); }
      checkLvMilestone();
      saveProgress(); refreshHud();
    } else { Sound.deny(); denyEl(elLvUp); }
    return r;
  }
  function lvHoldStart(e) {
    lvHoldStop();
    lvHold.on = true; lvHold.fired = false; lvHold.sndAt = 0;
    lvHold.x = (e && e.clientX) || 0; lvHold.y = (e && e.clientY) || 0;
    lvHold.delay = setTimeout(function () {
      if (!lvHold.on || lvHold.moved) return;
      lvHold.fired = true;
      const r = lvUpOnce();
      if (!r || !r.ok) { lvHoldStop(); return; }        // EXP 부족이면 첫 발동에서 바로 정지
      lvHold.iv = setInterval(function () {
        if (!lvHold.on) { lvHoldStop(); return; }
        const rr = lvUpOnce();
        if (!rr || !rr.ok) lvHoldStop();                  // EXP 부족(또는 그 외 실패) → 즉시 정지
      }, 90);
    }, 360);
  }
  function lvHoldMove(e) {
    if (!lvHold.on) return;
    if (Math.hypot(((e && e.clientX) || 0) - lvHold.x, ((e && e.clientY) || 0) - lvHold.y) > 9) { lvHold.moved = true; lvHoldStop(); }
  }
  function lvHoldEnd() {
    const fire = lvHold.on && !lvHold.moved && !lvHold.fired;   // 짧은 탭 = 여기서 1회
    lvHoldStop();
    if (fire) lvUpOnce();
  }
  if (elLvUp) {
    elLvUp.addEventListener('pointerdown', function (e) { if (e.button != null && e.button !== 0) return; lvHoldStart(e); });
    elLvUp.addEventListener('pointermove', lvHoldMove);
    elLvUp.addEventListener('pointerup', function () { lvHoldEnd(); });
    elLvUp.addEventListener('pointercancel', function () { lvHoldStop(); });
    elLvUp.addEventListener('pointerleave', function () { if (lvHold.on) { lvHold.moved = true; lvHoldStop(); } });   // 마우스가 버튼 밖으로 나가면 정지
    elLvUp.addEventListener('contextmenu', function (e) { e.preventDefault(); });   // 모바일 길게 누르기 컨텍스트 메뉴 방지
    elLvUp.addEventListener('click', function (e) {
      if (e.detail === 0) lvUpOnce();                       // 키보드 Enter/Space 전용 (포인터 입력은 pointerup 에서 처리)
    });
    if (elLvUp.setPointerCapture) elLvUp.addEventListener('pointerdown', function (e) { /* noop — 캡처 없이도 window pointerup 이 안전망 */ });
  }
  if (elSpReset) elSpReset.addEventListener('click', function () {
    const r = combat.resetSP();
    if (r.ok) { Sound.equip(); popEl(elSpReset); saveProgress(); refreshHud(); }
    else { Sound.deny(); denyEl(elSpReset); }
  });
  // 🛠️ v3.2 — 일괄 레벨업 (가능한 만큼 한 번에 소모 · 레벨업 적체 해소)
  function lvMaxOnce() {
    const r = combat.levelUpMax();
    if (r && r.ok) {
      Sound.levelUp(); popEl(elLvMaxBtn);
      if (elLvStrip) { elLvStrip.classList.remove('flash'); void elLvStrip.offsetWidth; elLvStrip.classList.add('flash'); }
      checkLvMilestone();
      saveProgress(); refreshHud();
    } else { Sound.deny(); denyEl(elLvMaxBtn); }
    return r;
  }
  // 🛠️ v3.2.7 (#7) — [일괄] 클릭: 바로 소모하지 않고 확인 모달을 먼저 연다 (Lv.X → Lv.Y · EXP 소모/잔여 EXP · 획득 SP)
  //   · 미리보기·실행 모두 window.V2Combat.levelUpMaxPlan / combat.levelUpMax 한 곳을 그대로 쓴다 (값 100% 일치 · autoLv 없음)
  function lvMaxPreview() {
    const p = window.V2Combat.levelUpMaxPlan(S.level, S.exp);
    const spent = Math.max(0, S.exp - p.exp);
    return { ok: p.count > 0, count: p.count, from: S.level, to: p.level, exp0: S.exp, expAfter: p.exp, spent: spent, sp: p.sp, spNow: S.sp };
  }
  function openLvMaxConfirm() {
    const p = lvMaxPreview();
    if (!p.ok) { Sound.deny(); denyEl(elLvMaxBtn); lvCfSt.lastPreview = p; return p; }
    if (elLvcfSub) elLvcfSub.textContent = p.count + '레벨분 경험치를 한 번에 소모해요 · 취소하면 소모되지 않아요';
    if (elLvcfLv) elLvcfLv.textContent = 'Lv.' + p.from + ' → Lv.' + p.to;
    if (elLvcfExp) elLvcfExp.textContent = fmtBig(p.spent);
    if (elLvcfLeft) elLvcfLeft.textContent = fmtBig(p.expAfter);
    if (elLvcfSp) elLvcfSp.textContent = '+' + p.sp;
    if (elLvConfirm) { elLvConfirm.classList.add('on'); elLvConfirm.setAttribute('aria-hidden', 'false'); }
    lvCfSt.open = true; lvCfSt.opened++; lvCfSt.lastPreview = p;
    try { Sound.ui(); } catch (e) {}
    return p;
  }
  function closeLvMaxConfirm() {
    if (!elLvConfirm || !elLvConfirm.classList.contains('on')) return false;
    elLvConfirm.classList.remove('on'); elLvConfirm.setAttribute('aria-hidden', 'true');
    lvCfSt.open = false;
    return true;
  }
  function lvMaxConfirmCancel() {
    if (!closeLvMaxConfirm()) return false;
    lvCfSt.cancelled++;
    try { Sound.ui(); } catch (e) {}
    return true;
  }
  function lvMaxConfirmOk() {
    if (!elLvConfirm || !elLvConfirm.classList.contains('on')) return { ok: false, reason: 'closed' };
    closeLvMaxConfirm();
    lvCfSt.confirmed++;
    const r = lvMaxOnce();
    lvCfSt.lastResult = r ? { ok: !!r.ok, count: r.count, level: r.level, exp: r.exp, sp: r.sp, gained: r.gained } : null;
    return r;
  }
  if (elLvMaxBtn) elLvMaxBtn.addEventListener('click', function () { openLvMaxConfirm(); });
  if (elLvcfCancel) elLvcfCancel.addEventListener('click', function () { lvMaxConfirmCancel(); });
  if (elLvcfOk) elLvcfOk.addEventListener('click', function () { lvMaxConfirmOk(); });
  if (elLvConfirm) elLvConfirm.addEventListener('click', function (e) { if (e.target === elLvConfirm || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) lvMaxConfirmCancel(); });
  // 🆕 v3.2.3 — '자동' 레벨업 토글·저장 키 제거 (버튼 없음 · autoLv 항상 꺼짐)

  // 👑 남/여 토글은 왼쪽 상단 미니 프로필 → 📊 종합 능력치 팝업 헤더(#stMale / #stFemale)로 이동됨 (아래 새 블록에서 바인딩)
  //    기존 상단 #genderBtn 은 HTML에서 제거 — setGenderFromUi 가 combat.setGender + v2.gender 저장 + 초상화 갱신을 그대로 수행한다

  // (구 상단 🔊/🔇 음소거 · 🎵 BGM 개별 토글 버튼 핸들러 → ⚙️ 설정 팝업 블록(#setMute · #setBgmVol · #setSfxVol)으로 이동)

  // ───────── AUTO 토글 ─────────
  if (elAuto) {
    elAuto.addEventListener('click', function () {
      combat.setAuto(!S.auto);
      saveOne('skillAuto', S.auto ? '1' : '0');   // 🔁 AUTO 상태 저장 — 재접속해도 유지
      Sound.ui();
      refreshHud();
    });
  }

  // ───────── ⚡ 1× ↔ 2× 무료 상시 배속 토글 ─────────
  if (elSpeedBtn) {
    elSpeedBtn.addEventListener('click', function () { toggleSpeed(); });
  }

  // 연타 처치(스킬 다중 처치) 때 킬 사운드가 겹치지 않게 살짝 띄운다
  let lastKillSfxT = -1;
  function pushKillSfx() {
    if (timeSec - lastKillSfxT < 0.055) return;
    lastKillSfxT = timeSec;
    Sound.kill();
  }

  window.addEventListener('pointerdown', function () { Sound.unlock(); }, { passive: true });

  // 🎬🔥 ZIP(30) 보스 등장 연출( WARNING! + entrance_1..8 약 3.0초) 탭 스킵 — 화면(#game) / 경고 띠(#golemWarn) 탭 시 즉시 종료
  //   · 초반 0.35초 가드(실수 탭 방지) — combat.skipBossIntro 가 판단 · 연출 중이 아니면 아무 일도 없다
  //   · 스킵하면 다음 틱에 bossArrive/golemArrive 이벤트로 hideGolemWarn → 퀵슬롯·BOSS HP 바 복귀 → 정식 교전 시작
  function onBossIntroTap(e) {
    const r = combat.skipBossIntro && combat.skipBossIntro();
    if (r && r.ok && e && e.cancelable) e.preventDefault();
    return r;
  }
  if (canvas) canvas.addEventListener('pointerdown', onBossIntroTap, { passive: false });
  if (elGolemWarn) elGolemWarn.addEventListener('pointerdown', onBossIntroTap, { passive: false });

  // ───────── 전투 이벤트 처리 (실시간 frame · 고정 dt step/run 공용) ─────────
  // ════════════════════════════════════════════════════════════════════
  //  📜 v3.7.2 — 화면 오른쪽 미니 획득 로그(#gainFeed): 골드 · EXP
  //   · 몬스터 머리 위 큰 '+1.8K' 월드 플로팅(renderer nums) 제거 → 오른쪽 작은 반투명 알약이 아래→위로 올라오며 페이드아웃
  //   · 위치는 placeShop 이 도크 바로 위(bottom = innerHeight − 도크 top + 8)로 실측 · 최대 5줄 · pointer-events none
  //   · 숫자: 10만 미만은 쉼표 전체(+1,800) · 10만 이상은 만/억/조/경 축약(fmtKor, +12.3만) — K/M 영문 축약 없음
  //   · transform/opacity 만 사용 (backdrop-filter 0 · shadowBlur 0) · 200ms 묶음 합산 + 같은 줄 0.9초 안이면 숫자 누적
  // ════════════════════════════════════════════════════════════════════
  const GAIN_FEED_MAX = 5;
  const GAIN_FEED_MS = 1900;
  const GAIN_FEED_MERGE_MS = 900;
  const gainFeedRows = [];
  const gainPend = { gold: 0, exp: 0, timer: 0 };
  function gainFeedEl() { return document.getElementById('gainFeed'); }
  function gainFeedText(v) { return '+' + fmtKor(Math.round(v)); }
  function gainFeedDropRow(row) {
    clearTimeout(row.hideT); clearTimeout(row.rmT);
    if (row.el && row.el.parentNode) row.el.parentNode.removeChild(row.el);
    const i = gainFeedRows.indexOf(row); if (i >= 0) gainFeedRows.splice(i, 1);
  }
  function gainFeedArm(row) {
    clearTimeout(row.hideT); clearTimeout(row.rmT);
    row.el.classList.remove('out'); row.el.classList.add('in');
    row.hideT = setTimeout(function () { row.el.classList.remove('in'); row.el.classList.add('out'); }, GAIN_FEED_MS);
    row.rmT = setTimeout(function () { gainFeedDropRow(row); }, GAIN_FEED_MS + 320);
  }
  function gainFeedAdd(kind, val) {
    const host = gainFeedEl();
    if (!host || !(val > 0)) return null;
    const now = (window.performance && performance.now) ? performance.now() : Date.now();
    const last = gainFeedRows[gainFeedRows.length - 1];
    if (last && last.kind === kind && last.el === host.lastElementChild && (now - last.at) < GAIN_FEED_MERGE_MS) {
      last.val += val; last.at = now;
      const num = last.el.querySelector('.gf-num'); if (num) num.textContent = gainFeedText(last.val);
      last.el.dataset.val = String(Math.round(last.val));
      gainFeedArm(last);
      return last.el;
    }
    while (host.children.length >= GAIN_FEED_MAX) {
      const f = gainFeedRows[0]; if (f) gainFeedDropRow(f); else host.removeChild(host.firstElementChild);
    }
    const el = document.createElement('div');
    el.className = 'gf-row ' + kind;
    el.dataset.kind = kind; el.dataset.val = String(Math.round(val));
    el.innerHTML = kind === 'gold'
      ? '<i class="gf-dot" aria-hidden="true"></i><b class="gf-num">' + gainFeedText(val) + '</b>'
      : '<span class="gf-lb" aria-hidden="true">EXP</span><b class="gf-num">' + gainFeedText(val) + '</b>';
    host.appendChild(el);
    const row = { el: el, kind: kind, val: val, at: now, hideT: 0, rmT: 0 };
    gainFeedRows.push(row);
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(function () { gainFeedArm(row); }); else gainFeedArm(row);
    return el;
  }
  function gainFeedFlush() {
    gainPend.timer = 0;
    const g = gainPend.gold, x = gainPend.exp; gainPend.gold = 0; gainPend.exp = 0;
    if (g > 0) gainFeedAdd('gold', g);
    if (x > 0) gainFeedAdd('exp', x);
  }
  function noteGainFeed(gold, exp) {
    if (!gainFeedEl()) return;
    if (gold > 0) gainPend.gold += gold;
    if (exp > 0) gainPend.exp += exp;
    if ((gainPend.gold > 0 || gainPend.exp > 0) && !gainPend.timer) gainPend.timer = setTimeout(gainFeedFlush, 200);
  }

  //  ※ 사운드는 순수 사이드이펙트 — 여기서 Sound.* 를 불러도 전투 상태·RNG 는 전혀 변하지 않는다.
  function handleCombatEvent(e) {
    if (e.type === 'swing') Sound.swing(e.kind || 1);
    else if (e.type === 'hit') Sound.hit(e.crit, e.nebula, e.kind || 1);
    else if (e.type === 'kill') {
      noteGainFeed(e.gold || 0, e.exp || 0);   // 📜 v3.7.2 — 오른쪽 미니 로그(골드 · EXP)
      if (e.dgn) {
        // 🏰 던전 처치 — 보상은 S.dungeon.earn 에만 쌓이고 메인 저장·미션은 건드리지 않는다
        pushKillSfx(); refreshDungeonFight();
      } else {
        pushKillSfx(); stageGold += e.gold || 0; stageExp += e.exp || 0; if (Missions) { Missions.track('kills', 1); if (e.boss) Missions.track('boss', 1); } saveProgress(); refreshHud();
      }
    }
    else if (e.type === 'stageClear') { noteGainFeed(e.gold || 0, e.exp || 0); stageGold += e.gold || 0; showClearRibbon(e); if (e.gems > 0) showGemGain(e.gems, e.boss); Sound.chestShake(); if (Missions) Missions.track('clears', 1); saveProgress(); refreshHud(); }   // 🆕 v3.2.3 — 반복 클리어 안내는 별도 토스트 대신 클리어 배너 안 작은 글씨로
    else if (e.type === 'stageUp') { hideClearRibbon(); resetStageRewards(); hideGolemWarn(); showBanner('STAGE ' + e.stage); Sound.stageUp(); if (Missions) Missions.refresh(); saveProgress(); refreshHud(); if (sg.open) renderStageModal(true); }   // 🗺️ 새 최고층 도달 즉시 v2.missions.all.maxStage 반영 (이동 직전 최고 기록 유실 방지)
    else if (e.type === 'stageMove') {
      // 🗺️✨ 스테이지 이동 완료 — 배너 + 상승음 + 즉시 저장 · 최고 도달 기록(maxStage)은 절대 내려가지 않는다
      hideClearRibbon(); hideGolemWarn();
      showBanner('🗺️ STAGE ' + e.stage, e.boss ? 'boss' : null, 1500);   // 2026-12-28: 몹 이름 나열 제거 — 보스 이름은 등장 WARNING 띠가 표시
      Sound.stageUp();
      if (Missions) Missions.refresh();
      saveProgress(); refreshHud();
      if (sg.open) renderStageModal(true);
    }
    else if (e.type === 'bossIn') {
      // 🐉✨ 4테마 대표 보스 등장 — 메인 스테이지(또는 승급 시험) 테마 보스는 WARNING! 경고 띠 + 짧은 걸어오기, 도착(bossArrive) 시 해제
      if (e.main && e.glyph) {
        showGolemWarn({ glyph: e.glyph, name: (e.dgn === 'promo' ? '승급 시험 · ' : (e.stage ? 'STAGE ' + e.stage + ' · ' : '')) + e.name });
        Sound.boss();
      } else { showBanner('BOSS · ' + e.name, 'boss', 1500); Sound.boss(); }
    }
    else if (e.type === 'bossArrive') { hideGolemWarn(); Sound.golemStep(2.2); }   // 🐉✨ 보스 등장 연출 종료(bossArrive) → WARNING 해제·정식 교전
    // 🎬🔥 ZIP(30) 보스 등장 연출 프레임별 SFX — 5컷 기 모음(충전) · 6컷 폭발/브레스/내려찍기(강타) · 8컷 위협(포효)
    else if (e.type === 'bossIntroCharge') Sound.golemCharge();
    else if (e.type === 'bossIntroBurst') Sound.golemSlam();
    else if (e.type === 'bossIntroRoar') Sound.golemRoar();
    else if (e.type === 'enemyStrike') {
      // 🐉✨ 보스·일반몹 타격 프레임 — 테마별 타격음 + 영웅 피격음 (VFX·셰이크·HP 감소는 combat/renderer 담당)
      Sound.enemyStrike(e.theme, e.boss);
      if (e.heroHit) Sound.heroHurt();
    }
    else if (e.type === 'enemyBurst') Sound.enemyStrike(e.theme, e.boss);
    else if (e.type === 'enemyCharge') { if (e.boss) Sound.golemCharge(); }
    else if (e.type === 'enemyStep') Sound.golemStep(e.amp);
    else if (e.type === 'dungeonStage') {
      // 광산 단계 격파 / 보스 러시 격파 — 배너 + 상승음 (보상은 종료 시 1회 정산)
      if (e.kind === 'gem') showBanner('💎 ' + e.stage + '단계 격파! +' + e.gems + '💎', 'boss', 1200);
      else if (e.kind === 'boss') {
        // 👹 v3.7 — 보스 1체 처치 = 그 층 클리어 → 즉시 다음 층! 최고 기록도 처치 즉시 저장 (실패·시간 종료·나가기여도 보존)
        const cf = Math.max(1, e.clearedFloor | 0), nf = e.floor | 0 || (cf + 1);
        showBanner('👹 보스 러시 ' + cf + '층 격파! → ' + nf + '층', 'boss', 1200);
        if (cf > (dg.bestFloor.boss | 0)) dg.bestFloor.boss = Math.min(9999, cf);
        dg.date = kstTodayStr(); saveDungeon();
      }
      Sound.stageUp();
      refreshDungeonFight(true);
    }
    else if (e.type === 'dungeonTime') {
      // ⏱ v3.2.6 — 보스 러시·별빛 광산: 보스 격파 보너스 시간 — '+Ns' 플로팅 숫자·링은 renderer 가 그리고(HUD 남은 시간은 다음 프레임 즉시 반영), 여기선 HUD 캐시만 비운다
      dgHudSig = '';
      refreshDungeonHud();
    }
    else if (e.type === 'dustPhase') {
      // ✨ 별빛 가루 성소 — 구간 돌파! 다음 HP 게이지가 꽉 차고 실시간 ✨ 가루 칩이 올라간다
      showBanner('PHASE UP! ×' + e.phase + ' · ✨ +' + fmtNum(e.dust), 'boss', 1100);
      Sound.stageUp();
      dgHudSig = '';
      refreshDungeonFight(true);
    }
    else if (e.type === 'dustMorph') {
      // ☀️🌙⭐ 별빛 가루 성소 20초 변환 — switch frame 4(백색 섬광) 순간: 배너("☀️ → 🌙 달 속성 변환!") + 변환음 + HUD(속성 아이콘·이름) 즉시 교체
      showBanner(e.banner || ((ELEM.GLYPH[e.to] || '') + ' ' + (ELEM.NAME[e.to] || '') + ' 속성 변환!'), 'boss', 1200);
      Sound.boss();
      dgHudSig = ''; hudCache.bossId = undefined;
      refreshDungeonFight(true);
    }
    // ✨ 별빛 가루 성소 96F 골렘 — 등장 컷신/걸음/공격/변환 사운드 (전투 상태와 무관 · 사이드이펙트만)
    else if (e.type === 'golemLand') Sound.golemLand();
    else if (e.type === 'golemRoar') Sound.golemRoar();
    else if (e.type === 'golemCharge') Sound.golemCharge();
    else if (e.type === 'golemSlam') Sound.golemSlam();
    else if (e.type === 'golemStep') Sound.golemStep(e.amp);
    else if (e.type === 'golemArrive') { hideGolemWarn(); Sound.golemStep(e.amp); }   // 🦖🚶 도착 쿵 → WARNING 해제·정식 전투 시작
    else if (e.type === 'dustDeath') { Sound.golemSlam(); }   // ☀️🌙⭐ 성소 60초 종료 — 골렘 death_1..6 폭발 소멸 시작
    else if (e.type === 'bossDeath') { if (e.boss) Sound.golemSlam(); }   // 🐉☠️ ZIP(27) 보스 사망 모션 시작 (보상·진행은 2.38s 뒤 kill/stageClear 이벤트로)
    else if (e.type === 'dustCineEnd') { /* 🦖🚶 줌 아웃 끝 → 걸어오기 시작 (WARNING! 띠는 도착까지 유지) */ }
    else if (e.type === 'dungeonEnd') { onDungeonEnd(e.result); }
    else if (e.type === 'promotionEnd') { onPromotionEnd(e.result); }   // 👑 승급 시험 종료 — 성공/실패 결과 팝업
    else if (e.type === 'buffOn') Sound.buff(e.fam, e.grade);
    else if (e.type === 'buffOff') Sound.buffOff(e.fam);
    else if (e.type === 'cooldownCut') { if (e.reduced && e.reduced.some(function (x) { return x.to < x.from - 1e-6; })) Sound.ui(); }
    else if (e.type === 'skillCast') { Sound.skillCast(e.id); if (Missions && !(S.dungeon && S.dungeon.on)) Missions.track('casts', 1); }
    else if (e.type === 'skillHit') { Sound.skillHit(e); }
    else if (e.type === 'skillFx') {
      if (e.sub === 'launch') Sound.skillLaunch();
      else if (e.sub === 'feel' && (e.grade || 0) >= 4) Sound.skillImpact();
      else if (e.sub === 'impact') Sound.skillImpact();
    }
    // 🎰💥 2026-12-27 도파민 PREVIEW — 필드 드랍 · 보스 30초 초과 · 영웅 사망/복귀 · 파밍 반복 · 보스 재도전
    else if (e.type === 'drop') { onFieldDrop(e); }
    else if (e.type === 'bossTimeout') { onBossFail(e, 'timeout'); }
    else if (e.type === 'heroDown') { onHeroDown(e); }
    else if (e.type === 'heroRevive') { onHeroRevive(e); }
    else if (e.type === 'stageLoop') { hideClearRibbon(); saveProgress(); refreshHud(); }
    else if (e.type === 'bossRetry') { showBanner('⚔ STAGE ' + e.stage + ' 보스 재도전!', 'warn', 1200); Sound.boss(); refreshHud(); }
  }

  // ══════════════ 🎰💥 2026-12-27 도파민 — 필드 드랍 · ⏱ 보스 시간 초과 · 💀 영웅 사망 ══════════════
  let dropToastTimer = 0;
  function showDropToast(e) {
    if (!elDropToast) return;
    const gi = E3 ? E3.gradeInfo(e.grade | 0) : { name: '' };
    const it = E3 ? E3.byId(e.id) : null;
    // 🎰💥 2026-12-27 사용자 피드백: 사냥 화면은 눈 편하게 — 가벼운 '톡!'/'핑!' 토스트만 (큰 배너·번쩍·기둥 없음)
    const pre = e.grade >= 1 ? '핑!' : '톡!';
    const col = e.grade >= 2 ? '#ddb6ff' : e.grade === 1 ? '#8ad2ff' : '#e6ecff';
    elDropToast.className = 'on' + (e.grade === 1 ? ' g1' : e.grade >= 2 ? ' g2' : '');
    elDropToast.style.setProperty('--dtc', col);
    elDropToast.innerHTML = '<b>' + pre + '</b> ' + gi.name + ' ' + ((it && it.sub) || ('T' + (e.stage || 1))) + ' · ' + (e.name || '') + (e.isNew ? ' <em>NEW</em>' : '');
    elDropToast.setAttribute('aria-hidden', 'false');
    layoutToasts();
    clearTimeout(dropToastTimer);
    dropToastTimer = setTimeout(function () { elDropToast.classList.remove('on'); elDropToast.setAttribute('aria-hidden', 'true'); layoutToasts(); }, e.grade >= 2 ? 1700 : e.grade === 1 ? 1400 : 1100);
  }
  // 🎰 필드 장비 드랍 — 인벤토리 +1 은 combat 이 이미 반영 · 여기는 저장 + 가벼운 토스트 + 사운드만
  //  · 화면 번쩍·거대한 빛기둥·상단 큰 획득 배너는 사냥에서 제거 → 뽑기(영웅·전설·신화·성좌) 리빌/승격 순간으로 이동
  function onFieldDrop(e) {
    saveEquip();
    refreshHud();
    if (eqOpen) refreshEq();
    Sound.drop(e.grade);
    showDropToast(e);
  }
  // ⏱ 보스 30.0초 시간 초과 — 실패 카드 · 효과음 · [보스 도전] 게이트는 combat(S.bossGate) → refreshHud 가 버튼 표시
  // 🆕 v3.2.3 — 보스 실패 카드(최소 3초 유지 · 5.2초): 권장 CP + 내 CP + 남은 보스 HP + 바로 할 다음 행동을 한 카드에 선명하게 · × 닫기 유지
  //   · 별도 배너(#stageBanner)를 함께 띄우지 않는다 (토스트 겹침 0) — 실패 안내는 이 카드 하나로 통합
  function hideBossHint() {
    const el = document.getElementById('bossFailHint');
    if (!el) return;
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true');
    clearTimeout(el._t);
    layoutToasts();
  }
  // 🛠️ v3.2.7 (#6) — 권장 CP 계수 재보정: 1.15 → 0.45
  //   · 감사 실측: STAGE 10 보스(HP 358,400) 첫 클리어 CP 3,577~6,117 (15회 시뮬 · 중앙 4,874) 인데 1.15 공식은 13,739 로 2.6~2.9배 과대
  //   · 0.45 → STAGE 10 5,376 (실제 클리어 상위권) · STAGE 50 159,756 · STAGE 140 62,687,614 · STAGE 260 2.05e12
  //   · 실세이브(STAGE 139 CP 582.6M)가 STAGE 140 보스를 5.25초에 잡은 실측(DPS/CP ≈ 3.3)과도 맞아떨어짐 — 30초 필요 CP ≈ 42.7M
  //  · v3.3 — 계수의 단일 진원은 combat.js REC_CP_K (권장 CP 산식 통일 · 같은 값 0.45)
  const BOSS_REC_CP_K = (window.V2Combat && window.V2Combat.REC_CP_K) || 0.45;
  function bossRecommendedCp(bossMaxHp) {
    // v3.3 web-fix: 권장 CP 산식을 combat.recommendedCp 하나로 통일 (보스 HP ÷ 30초 × 0.45 — v3.2.7 보정 계수 유지)
    return window.V2Combat.recommendedCp(bossMaxHp || 0, 30);
  }
  function showBossHint(html) {
    let el = document.getElementById('bossFailHint');
    if (!el) {
      el = document.createElement('div'); el.id = 'bossFailHint'; el.className = 'boss-fail-hint'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
      el.innerHTML = '<div class="bfh-body"></div><button class="bfh-x" type="button" aria-label="보스 실패 안내 닫기">×</button>';
      document.body.appendChild(el);
      const bx = el.querySelector('.bfh-x');
      if (bx) bx.addEventListener('click', function (ev) { ev.stopPropagation(); hideBossHint(); Sound.ui(); });
    }
    const bd = el.querySelector('.bfh-body');
    if (bd) bd.innerHTML = html; else el.textContent = html;
    el.setAttribute('aria-hidden', 'false');
    el.classList.add('on');
    layoutToasts();
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); layoutToasts(); }, 5200);
  }
  function onBossFail(e, kind) {
    Sound.bossTimeout();
    hideGolemWarn();
    let html = '';
    try {
      const bossStage = e && e.bossStage != null ? e.bossStage : (e && e.stage != null ? e.stage : '');
      const farmStage = e && e.stage != null ? e.stage : '';
      const bname = (e && e.name) || '';
      const leftPct = e && e.bossLeftPct != null ? Math.max(0, Math.min(100, +e.bossLeftPct)) : null;
      const left = leftPct == null ? 1 : leftPct / 100;
      const myCp = heroCpNow();
      const recCp = bossRecommendedCp((e && e.bossMaxHp) || 0);
      const etaSec = window.V2Combat.expectedClearSec((e && e.bossMaxHp) || 0, combat.stats());
      const cpPct = recCp > 0 ? Math.round(myCp / recCp * 100) : 100;
      const cpOk = myCp >= recCp;
      // 바로 할 다음 행동 — 남은 HP · 내 CP 와 권장 CP 관계로 분기
      let next;
      if (left <= 0.06) next = '공격력·스킬을 딱 1~2번만 더 강화하고 <b>[보스 도전]</b> 재도전!';
      else if (cpOk) next = '스킬·공격력 강화로 딜을 조금 더 올린 뒤 <b>[보스 도전]</b> 재도전!';
      else if (left <= 0.25) next = '장비 강화·스킬 카드 강화로 딜을 더 올린 뒤 <b>[보스 도전]</b> 재도전!';
      else next = '강화 탭에서 공격력·장비·스킬을 올린 뒤 위 <b>[보스 도전]</b>을 다시 누르기!';
      const lpTxt = leftPct == null ? '' : ('보스 HP <b>' + Math.round(leftPct) + '%</b> 남음');
      html =
        '<div class="bfh-head"><b class="bfh-t">⏱ 보스 시간 초과!</b><span class="bfh-sub">STAGE ' + bossStage + (bname ? ' · ' + bname : '') + (farmStage ? ' → STAGE ' + farmStage + ' 복귀' : '') + '</span></div>' +
        '<div class="bfh-cps">' +
          '<span class="bfh-cp rec">권장 CP <b>' + fmtBig(recCp) + '</b></span>' +
          '<span class="bfh-cp mine' + (cpOk ? ' ok' : ' low') + '">내 CP <b>' + fmtBig(myCp) + '</b> (권장의 ' + cpPct + '%)</span>' +
          '<span class="bfh-lp">예상 처치 <b>' + (etaSec >= 99 ? '99초+' : etaSec.toFixed(0) + '초') + '</b> / 제한 30초</span>' +
          (lpTxt ? '<span class="bfh-lp">' + lpTxt + '</span>' : '') +
        '</div>' +
        '<div class="bfh-next"><i aria-hidden="true">👉</i> 다음 행동: ' + next + '</div>';
    } catch (err) {
      html = '<div class="bfh-head"><b class="bfh-t">⏱ 보스 시간 초과!</b></div><div class="bfh-next"><i aria-hidden="true">👉</i> 다음 행동: 장비·스킬을 강화한 뒤 <b>[보스 도전]</b>으로 다시 도전해 보세요!</div>';
    }
    showBossHint(html);
    saveProgress(); refreshHud();
    if (sg.open) renderStageModal(true);
  }
  // 💀 영웅 HP 0 → ZIP(23) 6프레임 쓰러짐 (1.75s · 부활 카운트다운 ×) — 흑백/붉은 비네트 + 배너
  function onHeroDown(e) {
    Sound.heroDown();
    if (elDeathVeil) elDeathVeil.classList.add('on');
    showBanner('💀 쓰러졌습니다…', 'death', 1600);
    refreshHud();
  }
  // 💀 사망 연출 끝 → 즉시 Math.max(1, S.stage − 1) 일반 사냥으로 풀피 복귀 (보스층이었으면 [보스 도전] 노출)
  function onHeroRevive(e) {
    if (elDeathVeil) elDeathVeil.classList.remove('on');
    hideGolemWarn(); hideClearRibbon(); resetStageRewards();
    showBanner('STAGE ' + e.stage + ' 복귀 · HP FULL', 'warn', 1900);
    Sound.stageUp();
    saveProgress(); refreshHud();
    if (eqOpen) refreshEq();
    if (sg.open) renderStageModal(true);
  }

  // ───────── ⚡ 1× ↔ 2× 무료 상시 배속 토글 (2026-12-25) ─────────
  //  · 시뮬레이션은 언제나 고정 틱(SIM_DT = 1/60s)으로만 전진한다:
  //      실시간 dt × 배속 → 누적기(simAcc) → 1/60 이 넘을 때마다 combat.update(1/60) 1틱 (한 프레임 최대 SIM_MAX_TICKS 틱)
  //    → 2× 는 같은 1/60 틱을 두 배로 돌릴 뿐이라 히트박스·비트 루프를 건너뛰지 않고,
  //      같은 틱 수를 돌리면 1× 와 2× 의 이벤트 열이 이벤트 하나까지 같다 (1× === 2× 결정성).
  //  · 스킬 쿨타임·버프 지속·상자 자동 오픈(CLEAR_T)·스테이지 전환·히트스톱·플로팅 숫자/이펙트
  //    (renderer 에 넘기는 dt 도 전진한 틱 합) 가 전부 이 게임 시간을 따라 2× 로 흐른다.
  //  · ⚡ v3.7.2 — 2× 배속 버튼 삭제: 기본 배속을 상시 FIXED_SPEED(1.25×) 로 고정한다 (기존 세이브에 '1'/'2' 가 있어도 무시).
  //  · 스킬 쿨타임·버프 지속·상자 자동 오픈(CLEAR_T)·스테이지 전환·히트스톱·플로팅 숫자/이펙트
  //    (renderer 에 넣는 dt 도 전진한 틱 합) 가 전부 이 게임 시간을 따라 1.25× 로 흐른다.
  //  · 저장: v2.speedMode 는 '1.25' 로 1회 덮어쓴다 (예전 '1'/'2' 저장값과의 충돌 0).
  const SIM_DT = 1 / 60;
  const FRAME_MAX_DT = 0.06;   // 한 프레임에 받는 실시간 상한 (기존과 같음 → 1.25× 에서도 빠리감기 방지)
  const SIM_MAX_TICKS = 8;     // 0.06s × 1.25배속 = 4.5틱 → 8틱이면 전부 소화 (초과분은 버린다)
  const FIXED_SPEED = 1.25;    // ⚡ v3.7.2 기본 배속 (상시 고정)
  let speedMode = FIXED_SPEED;
  let simAcc = 0;
  let simTicksTotal = 0;
  let speedPopTimer = 0;

  function applySpeedUi() {
    speedMode = FIXED_SPEED;
    if (elSpeedTxt) elSpeedTxt.textContent = '1.25×';
    if (!elSpeedBtn) return;
    elSpeedBtn.classList.remove('on'); elSpeedBtn.classList.add('off');
    elSpeedBtn.setAttribute('aria-pressed', 'false');
    elSpeedBtn.setAttribute('aria-label', '배속 1.25× 고정');
  }
  function setSpeedMode(m, opts) {
    speedMode = FIXED_SPEED;   // v3.7.2 — 어떤 값이 들어와도 1.25× 고정
    simAcc = 0;
    applySpeedUi();
    saved.speedMode = speedMode;
    if (!opts || opts.save !== false) saveOne('speedMode', String(speedMode));
    return speedMode;
  }
  function toggleSpeed() { return setSpeedMode(FIXED_SPEED); }
  applySpeedUi();
  try { saveOne('speedMode', String(FIXED_SPEED)); } catch (e) { /* noop */ }

  // 실시간 프레임 dt 하나(또는 __V2.step/run 의 고정 dt)를 고정 틱으로 소화한다.
  //  → { events, ticks, dt } — dt 는 이번에 실제로 전진한 게임 시간(히트스톱 정지 틱 제외 · renderer 용)
  //  🌙 v2.9: onEvent 를 넘기면 그 핸들러로 이벤트를 소화한다 (절전 중 psHandleEvent — 연출·사운드 없이 상태만)
  function simAdvance(realDt, onEvent) {
    const emit = onEvent || handleCombatEvent;
    const events = [];
    let ticks = 0, vdt = 0;
    if (realDt > FRAME_MAX_DT) realDt = FRAME_MAX_DT;   // 실시간 한 프레임 상한 (step/run 에 큰 dt 가 와도 빨리감기 없음)
    if (realDt > 0) {
      // 🎬🔥 1.0.1 — 보스 등장 연출(WARNING! 3.0초)은 배속과 무관하게 '실제 시간(real dt)'으로 흐른다
      //   · 틱은 여전히 고정 1/60 · 연출이 끝나면 다시 speedMode(1.25×) 배속
      //   · ⚡ v3.7.2 — 2× 토글 삭제로 speedMode 는 항상 1.25
      simAcc += realDt * (combat.introActive() ? 1 : speedMode);
      while (simAcc + 1e-9 >= SIM_DT && ticks < SIM_MAX_TICKS) {
        simAcc = Math.max(0, simAcc - SIM_DT);
        ticks++; simTicksTotal++;
        timeSec += SIM_DT;
        const frozen = S.hitstop > 0;
        const ev = combat.update(SIM_DT);
        if (ev.length) { for (let i = 0; i < ev.length; i++) { emit(ev[i]); events.push(ev[i]); } }
        if (!frozen) vdt += SIM_DT;
      }
      if (ticks >= SIM_MAX_TICKS) simAcc = Math.min(simAcc, SIM_DT);
    }
    return { events: events, ticks: ticks, dt: vdt };
  }

  // ───────── 루프 ─────────
  //  ⚡ v3.2.6 — 목표 FPS 상한 (기본 60fps · 설정 30fps = 발열·배터리 절약)
  //   · 120Hz OLED 폰에서도 초당 목표 횟수만 렌더한다. vsync(rAF)는 그대로 받고, 목표 간격이 안 된 프레임은 통째로 건너뛴다
  //     → 건너뛴 프레임의 시간은 다음 통과 프레임의 raw dt 에 그대로 합쳐져 simAdvance 고정 1/60 틱 누적기가 같은 틱 수를 소화.
  //   · 그래서 30fps 에서도 전투·보상·DPS·오프라인 계산 결과는 60fps 와 100% 동일 (렌더 횟수만 절반).
  //   · 절전 모드(psSt.on → rAF 정지) · document.hidden(renderer 차단) 정지는 기존 그대로.
  //   · 저장: v2.fpsCap = '60' | '30' (신규 키 1개 · 기본 60 · 누르는 즉시 저장)
  let fpsCap = saved.fpsCap === 30 ? 30 : 60;
  let fpsAcc = 0, fpsPrevNow = 0, fpsSkippedTotal = 0, fpsDrawnTotal = 0;
  function fpsSyncUi() {
    const seg = document.getElementById('setFpsSeg');
    if (!seg) return;
    const btns = seg.querySelectorAll('[data-fps]');
    for (let i = 0; i < btns.length; i++) btns[i].setAttribute('aria-checked', parseInt(btns[i].getAttribute('data-fps'), 10) === fpsCap ? 'true' : 'false');
  }
  function setFpsCap(v, opts) {
    const n = parseInt(v, 10) === 30 ? 30 : 60;
    fpsCap = n; fpsAcc = 0; fpsPrevNow = 0; lastT = 0;   // 다음 프레임부터 새 간격으로 깨끗하게 시작
    saved.fpsCap = n;
    fpsSyncUi();
    if (!opts || opts.save !== false) saveOne('fpsCap', String(n));
    return fpsCap;
  }
  let rafId = 0;
  function frame(now) {
    if (psSt.on) { rafId = 0; return; }   // 🌙 v2.9 절전 중에는 rAF 루프 정지 (setInterval 50ms 경량 로직 틱만)
    rafId = requestAnimationFrame(frame);
    // ⚡ v3.2.6 — 목표 FPS 상한 게이트: 아직 목표 간격 전이면 이 vsync 는 시뮬·렌더 없이 통째로 건너뛴다
    if (!fpsPrevNow) fpsPrevNow = now;
    const fpsElapsed = now - fpsPrevNow;
    fpsPrevNow = now;
    fpsAcc += fpsElapsed > 0 ? fpsElapsed : 0;
    const fpsGap = 1000 / fpsCap;
    if (fpsAcc < fpsGap - 2) { fpsSkippedTotal++; return; }
    if (fpsAcc > fpsGap * 3) fpsAcc = fpsGap;   // 탭 복귀 등 오래 쉬었으면 몰아 그리지 않고 1프레임만 소화
    fpsAcc = Math.max(0, fpsAcc - fpsGap);
    fpsDrawnTotal++;
    psSt.frames++;
    if (psAutoIdleDue()) return;   // 🌙 v2.9 유휴 자동 절전 진입 (끄기/1분/3분/5분 · 기본 3분)
    if (!lastT) lastT = now;
    let raw = (now - lastT) / 1000;
    lastT = now;
    // 🧹 v3.2.2 — 어떤 팝업(모달)이든 열려 있는 동안 전투·보스 30초 타이머 정지 (설정·공지·우편·확률표·소환 결과·제보 등)
    const modalOpen = !!document.querySelector('[id$="Modal"].show, [id$="Modal"].on, .modal.show');
    if (paused || uiPause || opsSt.paused || modalOpen) raw = 0;   // 📡 원격 게이트(점검·강제 업데이트) 열림 중에는 게임 루프 정지
    if (raw > FRAME_MAX_DT) raw = FRAME_MAX_DT;
    if (raw < 0) raw = 0;
    const r = simAdvance(raw);
    refreshHud();
    if (timeSec - msLastTick > 0.5) { msLastTick = timeSec; missionsTick(); }   // 📋 미션: 날짜·주 리셋 확인 + 누적 업적 반영
    renderClear();
    renderer.render(r.dt, S, r.events, timeSec);
    pkFrameProbe(now);   // ✨ v2.7 — 메인 안정 화면이면 패치 안내 팝업 1회 자동 오픈 (0.25초 간격 · seenPatchId 와 같으면 즉시 반환)
  }

  // ════════════════════════════════════════════════════════════════════
  //  🌙 v2.9 절전 모드 — OLED 번인 · 배터리 · 발열 절약
  //   · 순검정 #000000 전체 화면(z 100 = HUD·모달 위 · 원격 운영 게이트 z 120 아래) · touch-action: none
  //   · 하는 일: rAF 정지(cancelAnimationFrame) + 캔버스/VFX/HUD DOM 갱신·renderClear·refreshHud 생략 + 사운드 정숙
  //   · 사냥은 그대로: setInterval 50ms 마다 같은 simAdvance(고정 1/60 틱 × 배속) 만 돌린다 → 보상 속도가 깨어있을 때와 같다
  //   · 절전 중 이벤트는 상태에 중요한 것만(처치/클리어/스테이지/미션/드랍 저장) 처리하고 SFX·배너·연출은 생략 → 깨어날 때 한 번에 다시 그림
  //   · 정보 블록(#psInfo)은 45초마다 8각 궤도로 ±18px 이동 — 번인 방지 · 밀어서 잠금 해제(#psSlide) + 키보드(→ 25%씩 · Enter/Space)
  //   · 저장 키 v2.sleepIdleMin 하나만 추가 (끄기 0 / 1분 / 3분 / 5분 · 기본 3분 · 기존 v2.* 키·밸런스 변화 0)
  // ════════════════════════════════════════════════════════════════════
  const PS = { OPTS: [0, 1, 3, 5], DEF: 3, TICK_MS: 50, UI_MS: 1000, SHIFT_MS: 45000, SHIFT_PX: 18, SAVE_MS: 5000, MAX_DT: 0.06 };
  const psEl = {
    overlay: document.getElementById('sleepOverlay'), info: document.getElementById('psInfo'), clock: document.getElementById('psClock'),
    stage: document.getElementById('psStage'), elapsed: document.getElementById('psElapsed'), gold: document.getElementById('psGold'),
    exp: document.getElementById('psExp'), gem: document.getElementById('psGem'), kill: document.getElementById('psKill'),
    slide: document.getElementById('psSlide'), fill: document.getElementById('psSlideFill'), knob: document.getElementById('psKnob'),
    seg: document.getElementById('setSleepSeg'),
  };
  function psReadIdleMin() {
    var raw = null; try { raw = lsGet(K.sleepIdleMin); } catch (e) {}
    var v = parseInt(raw, 10);
    if (PS.OPTS.indexOf(v) >= 0) return v;
    if (raw == null || raw === '') { try { localStorage.setItem(K.sleepIdleMin, String(PS.DEF)); } catch (e) {} }   // 기본 3분을 저장
    return PS.DEF;
  }
  const psSt = {
    on: false, idleMin: psReadIdleMin(), lastInputAt: Date.now(), enteredAt: 0, clockOffset: 0,
    timer: 0, uiTimer: 0, lastTickAt: 0, ticks: 0, uiTicks: 0, saves: 0, saveDirty: false, lastSaveAt: 0, frames: 0,
    base: { gold: 0, exp: 0, gems: 0, kills: 0, level: 1, stage: 1 }, earned: { gold: 0, exp: 0, gems: 0, kills: 0 },
    shift: -1, off: { x: 0, y: 0 }, enterCount: 0, unlockCount: 0, lastEnter: null, lastUnlock: null, prevMuted: null,
    slide: { dragging: false, pid: null, startX: 0, dx: 0, max: 0, pct: 0, keys: 0, done: false },
  };
  function psNow() { return Date.now() + psSt.clockOffset; }
  function psResetSlideUi() {
    psSt.slide.dragging = false; psSt.slide.pid = null; psSt.slide.dx = 0; psSt.slide.pct = 0; psSt.slide.keys = 0; psSt.slide.done = false;
    if (psEl.knob) psEl.knob.style.transform = 'translateX(0px)';
    if (psEl.fill) psEl.fill.style.width = '0px';
    if (psEl.slide) psEl.slide.setAttribute('aria-valuenow', '0');
    if (psEl.overlay) psEl.overlay.classList.remove('dragging', 'done');
  }
  function psSlideMax() {
    const w = psEl.slide ? psEl.slide.clientWidth : 316, k = psEl.knob ? psEl.knob.offsetWidth : 44;
    return Math.max(1, w - k - 10);
  }
  function psSlideSet(dx) {
    const max = psSt.slide.max || psSlideMax();
    const x = Math.max(0, Math.min(max, dx));
    psSt.slide.dx = x; psSt.slide.max = max; psSt.slide.pct = Math.round((x / max) * 100);
    if (psEl.knob) psEl.knob.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
    if (psEl.fill) psEl.fill.style.width = (x + (psEl.knob ? psEl.knob.offsetWidth : 44)).toFixed(1) + 'px';
    if (psEl.slide) psEl.slide.setAttribute('aria-valuenow', String(psSt.slide.pct));
    return psSt.slide.pct;
  }
  function psSlideDown(clientX, pid) {
    if (!psSt.on || psSt.slide.done) return false;
    psSt.slide.dragging = true; psSt.slide.pid = pid == null ? null : pid; psSt.slide.startX = clientX; psSt.slide.max = psSlideMax();
    if (psEl.overlay) psEl.overlay.classList.add('dragging');
    return true;
  }
  function psSlideMove(clientX) {
    if (!psSt.slide.dragging || psSt.slide.done) return psSt.slide.pct;
    const pct = psSlideSet(clientX - psSt.slide.startX);
    if (pct >= 88) { psSt.slide.done = true; psSt.slide.dragging = false; psSt.slide.pct = 100; psExit('slide'); return 100; }
    return pct;
  }
  function psSlideRelease() {
    if (!psSt.slide.dragging) return false;
    psSt.slide.dragging = false; psSt.slide.pid = null;
    if (psEl.overlay) psEl.overlay.classList.remove('dragging');
    if (psSt.on && !psSt.slide.done) psSlideSet(0);   // 미완료 → 제자리로 복귀 (실수 방지)
    return true;
  }
  function psOffsetFor(index) {
    // 8각 궤도 — 45초마다 한 칸씩 ±18px 이동 (정지한 픽셀 번인 방지 · 궤도 반지름 18px)
    const n = Math.max(0, index | 0), a = (n % 8) * (Math.PI / 4);
    return { x: Math.round(Math.cos(a) * PS.SHIFT_PX), y: Math.round(Math.sin(a) * PS.SHIFT_PX) };
  }
  function psShiftFor(elapsedMs) { return Math.floor(Math.max(0, elapsedMs) / PS.SHIFT_MS); }

  function psSetIdleMin(n) {
    const v = parseInt(n, 10);
    if (PS.OPTS.indexOf(v) < 0) return psSt.idleMin;
    psSt.idleMin = v;
    try { localStorage.setItem(K.sleepIdleMin, String(v)); } catch (e) {}
    psSt.lastInputAt = Date.now();
    psSyncIdleUi();
    return psSt.idleMin;
  }
  function psSyncIdleUi() {
    if (!psEl.seg) return;
    const btns = psEl.seg.querySelectorAll('[data-sleep-min]');
    for (let i = 0; i < btns.length; i++) btns[i].setAttribute('aria-checked', parseInt(btns[i].getAttribute('data-sleep-min'), 10) === psSt.idleMin ? 'true' : 'false');
  }

  // 절전 중 이벤트 — 상태에 중요한 것만 처리 (SFX·배너·연출·보스 컷신 생략 → 깨어날 때 화면이 현재 상태로 다시 그려진다)
  function psHandleEvent(e) {
    const t = e && e.type;
    if (t === 'kill') {
      if (e.dgn) return;
      stageGold += e.gold || 0; stageExp += e.exp || 0;
      if (Missions) { Missions.track('kills', 1); if (e.boss) Missions.track('boss', 1); }
      psSt.saveDirty = true;
    } else if (t === 'stageClear') {
      stageGold += e.gold || 0;
      if (Missions) Missions.track('clears', 1);
      psSt.saveDirty = true;
    } else if (t === 'stageUp' || t === 'stageMove') {
      resetStageRewards(); if (Missions) Missions.refresh(); psSt.saveDirty = true;
    } else if (t === 'skillCast') {
      if (Missions && !(S.dungeon && S.dungeon.on)) Missions.track('casts', 1);
    } else if (t === 'drop') {
      try { saveEquip(); } catch (err) {}
    } else if (t === 'heroRevive') {
      resetStageRewards(); psSt.saveDirty = true;
    } else if (t === 'heroDown' || t === 'stageLoop' || t === 'bossTimeout' || t === 'bossRetry') {
      psSt.saveDirty = true;
    }
  }

  // 절전 중 경량 로직 틱 (setInterval 50ms) — 같은 simAdvance 고정 1/60 틱 누적기 · 같은 배속 → 보상 속도 동일
  function psTick() {
    if (!psSt.on) return;
    const pnow = performance.now();
    let realDt = (pnow - psSt.lastTickAt) / 1000;
    psSt.lastTickAt = pnow;
    if (!(realDt > 0)) realDt = 0;
    if (realDt > PS.MAX_DT) realDt = PS.MAX_DT;
    // 같은 고정 틱 누적기·같은 배속으로 전진하되, 이벤트는 절전용 경량 핸들러(psHandleEvent)로만 소화한다
    const r = simAdvance(realDt, psHandleEvent);
    psSt.ticks += r.ticks;
    // 미션·배지 DOM 갱신은 절전 중 생략(missionDirty) → 깨우자마자 missionsTick() 으로 한 번에 따라잡는다
    if (psSt.saveDirty && pnow - psSt.lastSaveAt >= PS.SAVE_MS) {
      psSt.saveDirty = false; psSt.lastSaveAt = pnow; psSt.saves++;
      try { saveProgress(); } catch (e) {}
      try { persistLastActive(Date.now()); } catch (e) {}
    }
  }

  function psUiRefresh() {
    const now = psNow();
    const elapsed = psSt.on ? Math.max(0, now - psSt.enteredAt) : 0;
    const idx = psShiftFor(elapsed);
    psSt.shift = idx;
    const off = psOffsetFor(idx);
    psSt.off = off;
    if (psEl.info) psEl.info.style.transform = 'translate(-50%, -50%) translate(' + off.x + 'px,' + off.y + 'px)';
    const d = new Date(now), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    if (psEl.clock) psEl.clock.textContent = p2(d.getHours()) + ':' + p2(d.getMinutes());
    const stg = Math.max(1, S.stage | 0);
    const info = (window.V2Combat && typeof window.V2Combat.stageInfo === 'function') ? window.V2Combat.stageInfo(stg) : null;
    let mode = (info && info.boss) ? '👑 보스 도전' : '일반 사냥';
    if (combat && typeof combat.introActive === 'function' && combat.introActive()) mode = '⚠ 보스 등장';
    if (psEl.stage) psEl.stage.textContent = 'STAGE ' + stg + ' · ' + mode + ' · ' + (S.auto ? 'AUTO ON' : 'AUTO OFF');
    const sec = Math.floor(elapsed / 1000), hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
    if (psEl.elapsed) psEl.elapsed.textContent = '절전 ' + p2(hh) + ':' + p2(mm) + ':' + p2(ss);
    const dg = Math.max(0, bigN(S.gold) - psSt.base.gold), de = Math.max(0, bigN(S.exp) - psSt.base.exp);
    const dgem = Math.max(0, (+S.gems || 0) - psSt.base.gems), dk = Math.max(0, bigN(S.kills) - psSt.base.kills);
    psSt.earned = { gold: dg, exp: de, gems: dgem, kills: dk };
    if (psEl.gold) psEl.gold.textContent = fmtNum(dg);
    if (psEl.exp) psEl.exp.textContent = fmtNum(de);
    if (psEl.gem) psEl.gem.textContent = fmtNum(dgem);
    if (psEl.kill) psEl.kill.textContent = fmtNum(dk);
  }
  function psUiTick() { if (!psSt.on) return; psSt.uiTicks++; psUiRefresh(); }

  function psCanEnter() {
    if (titleOn || pro) return false;
    if (opsSt.gateOpen || opsSt.paused) return false;
    if (elOff && elOff.classList.contains('show')) return false;
    if (S.dungeon && S.dungeon.on) return false;
    if (S.promo && S.promo.on) return false;
    return true;
  }
  function psAutoIdleDue() {
    if (psSt.on || psSt.idleMin <= 0) return false;
    if (!psSt.lastInputAt) { psSt.lastInputAt = Date.now(); return false; }
    if (Date.now() - psSt.lastInputAt < psSt.idleMin * 60000) return false;
    if (!psCanEnter()) return false;
    return psEnter('auto');
  }

  // 절전 모드 진입 (manual: ≡ 메뉴·설정 버튼 · auto: 유휴 타이머)
  function psEnter(source) {
    if (psSt.on) return true;
    if (!psCanEnter()) {
      if (source !== 'auto') { try { showShopToast('지금은 절전 모드를 켤 수 없어요 · 던전·승급 시험·타이틀 중에는 잠시 후에 켜 주세요', 2400); } catch (e) {} }
      return false;
    }
    psSt.on = true; psSt.enterCount++; psSt.lastEnter = { source: source || 'manual', at: Date.now() };
    psSt.enteredAt = psNow();
    psSt.base = { gold: bigN(S.gold), exp: bigN(S.exp), gems: +S.gems || 0, kills: bigN(S.kills), level: S.level | 0, stage: S.stage | 0 };
    psSt.earned = { gold: 0, exp: 0, gems: 0, kills: 0 };
    psSt.shift = -1; psSt.off = { x: 0, y: 0 }; psSt.ticks = 0; psSt.uiTicks = 0; psSt.saves = 0; psSt.saveDirty = false;
    psSt.lastSaveAt = 0; psSt.lastTickAt = performance.now();
    // 1) 사운드 정숙 — 원래 상태는 기억해 두고 깨어날 때 그대로 복원
    psSt.prevMuted = (Sound.board && typeof Sound.board.isMuted === 'function') ? !!Sound.board.isMuted() : !!saved.mute;
    try { Sound.setMuted(true); } catch (e) {}
    // 2) 캔버스·VFX·HUD 렌더 정지 (rAF 취소 · setInterval 로직 틱만)
    if (rafId) { try { cancelAnimationFrame(rafId); } catch (e) {} rafId = 0; }
    lastT = 0;
    // 3) 오버레이 표시 · 열려 있던 메뉴/설정은 닫고 들어간다
    try { if (menuSt.open) closeMenu(); } catch (e) {}
    try { if (setSt.open) closeSettings(); } catch (e) {}
    document.body.classList.add('ps-on');
    if (psEl.overlay) { psEl.overlay.classList.add('on'); psEl.overlay.setAttribute('aria-hidden', 'false'); }
    psResetSlideUi();
    psUiRefresh();
    // 4) 가벼운 로직 틱(50ms) + 1초 UI 갱신
    clearInterval(psSt.timer); psSt.timer = setInterval(psTick, PS.TICK_MS);
    clearInterval(psSt.uiTimer); psSt.uiTimer = setInterval(psUiTick, PS.UI_MS);
    return true;
  }

  // 절전 모드 해제 (slide: 밀어서 잠금 해제 · key: 키보드/접근성 · api: 검증 훅)
  function psExit(reason) {
    if (!psSt.on) return false;
    psSt.on = false; psSt.unlockCount++;
    psSt.lastUnlock = { reason: reason || 'slide', at: Date.now(), afterMs: Math.max(0, psNow() - psSt.enteredAt), ticks: psSt.ticks };
    clearInterval(psSt.timer); psSt.timer = 0;
    clearInterval(psSt.uiTimer); psSt.uiTimer = 0;
    // 남은 진행 저장 + 마지막 활동 시각
    try { saveProgress(); saveEquip(); saveSkills(); } catch (e) {}
    try { persistLastActive(Date.now()); } catch (e) {}
    if (psEl.overlay) { psEl.overlay.classList.add('done'); psEl.overlay.classList.remove('on', 'dragging'); psEl.overlay.setAttribute('aria-hidden', 'true'); }
    document.body.classList.remove('ps-on');
    // 사운드 복원 — 절전 중 무음이었을 뿐, 깨우고 나서 원래 mute/BGM 상태 그대로
    try { Sound.setMuted(psSt.prevMuted == null ? !!saved.mute : !!psSt.prevMuted); Sound.setBgm(saved.bgm !== false && saved.bgmVol > 0); } catch (e) {}
    // 화면·전투 렌더 재개 — 깨어나자마자 현재 상태로 한 번 다시 그린다 (dt 0 → 화면 튐 없음)
    lastT = 0;
    hudCache.stage = undefined; hudCache.sk = undefined; hudCache.bossOn = undefined; hudCache.bossId = undefined;
    psSt.lastInputAt = Date.now();
    try { refreshHud(); } catch (e) {}
    try { missionsTick(); } catch (e) {}   // 절전 중 미뤄 둔 미션·배지 갱신을 깨어날 때 한 번에
    psSt.missionDirty = false;
    try { renderClear(); } catch (e) {}
    try { renderer.render(0, S, [], timeSec); } catch (e) {}
    fpsPrevNow = 0; fpsAcc = 0;   // ⚡ v3.2.6 — 깨어난 첫 프레임은 상한과 무관하게 바로 그린다
    if (!rafId) rafId = requestAnimationFrame(frame);
    return true;
  }

  // ── 절전 모드 조작 연결 — 슬라이드 바(포인터) · 키보드(→ 25%씩 · Enter/Space) · 메뉴/설정 버튼 · 유휴 리셋 · 설정 세그먼트 ──
  (function () {
    const resetIdle = function () { psSt.lastInputAt = Date.now(); };
    window.addEventListener('pointerdown', resetIdle, true);
    window.addEventListener('keydown', resetIdle, true);
    window.addEventListener('touchstart', resetIdle, { capture: true, passive: true });

    if (psEl.slide) {
      psEl.slide.addEventListener('pointerdown', function (e) {
        if (!psSt.on) return;
        try { e.preventDefault(); } catch (err) {}
        psSlideDown(e.clientX, e.pointerId);
        try { psEl.slide.setPointerCapture(e.pointerId); } catch (err) {}
      });
      psEl.slide.addEventListener('pointermove', function (e) {
        if (!psSt.on || !psSt.slide.dragging) return;
        if (psSt.slide.pid != null && e.pointerId !== psSt.slide.pid) return;
        try { e.preventDefault(); } catch (err) {}
        psSlideMove(e.clientX);
      });
      const up = function (e) {
        if (!psSt.on || !psSt.slide.dragging) return;
        if (e && e.pointerId != null && psSt.slide.pid != null && e.pointerId !== psSt.slide.pid) return;
        psSlideRelease();
      };
      psEl.slide.addEventListener('pointerup', up);
      psEl.slide.addEventListener('pointercancel', up);
      psEl.slide.addEventListener('lostpointercapture', up);
      psEl.slide.addEventListener('keydown', function (e) {
        if (!psSt.on) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault(); psSt.slide.keys++; psSt.slide.max = psSlideMax();
          if (psSt.slide.done) return;
          const p = Math.min(100, psSt.slide.pct + 25);
          psSlideSet((p / 100) * psSt.slide.max);
          if (psSt.slide.pct >= 88) { psSt.slide.done = true; psExit('key'); }
        } else if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault(); psSt.slide.keys++; psSt.slide.done = true; psExit('key');
        }
      });
    }
    const elMenuSleep = document.getElementById('menuSleep');
    if (elMenuSleep) elMenuSleep.addEventListener('click', function () {
      try { Sound.unlock(); if (!saved.mute) Sound.ui(); } catch (e) {}
      try { closeMenu(); } catch (e) {}
      psEnter('menu');
    });
    const elSetSleepNow = document.getElementById('setSleepNow');
    if (elSetSleepNow) elSetSleepNow.addEventListener('click', function () {
      try { Sound.unlock(); if (!saved.mute) Sound.ui(); } catch (e) {}
      try { popEl(elSetSleepNow); } catch (e) {}
      psEnter('settings');
    });
    if (psEl.seg) psEl.seg.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('[data-sleep-min]') : null;
      if (!b) return;
      try { Sound.unlock(); if (!saved.mute) Sound.ui(); } catch (err) {}
      psSetIdleMin(b.getAttribute('data-sleep-min'));
    });
    psSyncIdleUi();
  })();


  // ════════════════════════════════════════════════════════════════════
  //  🎬 타이틀 · 📖 공식 8컷 프롤로그 «여행의 시작» · 💤 오프라인 방치 보상 (PREVIEW)
  //   · 프롤로그 아트/대본: ZIP(29) prologue_anim (720×1536 8컷 · prologue.json 대본)
  //   · 타이틀 표지: ZIP(28) 움직이는 표지 title_art.webp (48F 심리스 루프)
  //   · 저장: v2.prologueSeen · v2.lastActiveAt · v2.offlinePending (기존 v2.* 키 불변)
  // ════════════════════════════════════════════════════════════════════
  const elTitle = document.getElementById('v2Title');
  const elTtStart = document.getElementById('ttStart');
  const elStoryBtn = document.getElementById('storyBtn');
  const elPro = document.getElementById('v2Pro');
  const elPlLayers = document.getElementById('plLayers');
  const elPlDialogue = document.getElementById('plDialogue');
  const elPlSpeaker = document.getElementById('plSpeaker');
  const elPlLines = document.getElementById('plLines');
  const elPlFlash = document.getElementById('plFlash');
  const elPlBlack = document.getElementById('plBlack');
  const elPlEnd = document.getElementById('plEnd');
  const elPlSkip = document.getElementById('plSkip');
  const elPlCount = document.getElementById('plCount');
  const elOff = document.getElementById('offlineModal');
  const elOffCard = document.getElementById('offCard');
  const elOffTime = document.getElementById('offTime');
  const elOffGold = document.getElementById('offGold');
  const elOffExp = document.getElementById('offExp');
  const elOffGem = document.getElementById('offGem');
  const elOffDust = document.getElementById('offDust');   // ✨ 별빛 가루 (오프라인 방치 보상 소량)
  const elOffDustRow = document.getElementById('offDustRow');
  const elOffClaim = document.getElementById('offClaim');
  const elOffAd = document.getElementById('offAd');
  const elOffToast = document.getElementById('offToast');
  // 🆕 2026-12-30 v2.1 — 방치 보상은 자동 팝업 대신 작은 배지(#offBadge) · 배지를 눌렀을 때만 #offlineModal 열림
  const elOffBadge = document.getElementById('offBadge');
  const elOffBadgeTxt = document.getElementById('offBadgeTxt');
  const elOffLater = document.getElementById('offLater');
  let offlineBadgeSig = '';

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { /* noop */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* noop */ } }

  let uiPause = true;      // 타이틀·프롤로그·방치 보상 모달이 떠 있는 동안 전투 정지
  let titleOn = true;
  let titleLeaving = false;   // 🚀🌌 타이틀 닫힘 연출 중 재입력 락 (전체 화면 탭 시작이 여러 번 들어와도 1회만)
  let pro = null;          // 프롤로그 플레이어 상태
  let claimingOffline = false;

  // ───────── 🎬 타이틀 ─────────
  function isReturningPlayer() { return (saved.stage > 1) || (saved.kills > 0); }
  function hideStoryBtn() { if (elStoryBtn) elStoryBtn.classList.add('hidden'); }
  function showStoryBtn() { if (elStoryBtn) elStoryBtn.classList.remove('hidden'); }

  function showTitle() {
    titleOn = true; titleLeaving = false; uiPause = true;
    document.body.classList.add('title-on');   // 🛠️ v3.1 — 타이틀 뒤에 초기 HUD(Lv.1 · 골드 0)가 비치던 문제 차단
    if (elTitle) { elTitle.classList.remove('leaving'); elTitle.classList.add('show'); }
    hideStoryBtn();
    refreshOfflineBadge();
    refreshGuideBar();   // 🧭 v2.5: 타이틀 중에는 가이드 바 숨김
  }
  function hideTitleInstant() {
    if (elTitle) elTitle.classList.remove('show', 'leaving');
    titleOn = false; titleLeaving = false;
    document.body.classList.remove('title-on');
  }
  function dismissTitleThen(cb) {
    if (!titleOn || titleLeaving) return false;
    if (!elTitle) { titleOn = false; if (cb) cb(); return true; }
    titleLeaving = true;
    elTitle.classList.add('leaving');
    setTimeout(function () {
      elTitle.classList.remove('show', 'leaving');
      titleOn = false; titleLeaving = false;
      document.body.classList.remove('title-on');
      if (cb) cb();
    }, 460);
    return true;
  }
  function startBattleUi() {
    showStoryBtn();
    // 🆕 v2.1: 방치 보상이 있어도 자동 팝업 없음 — 전투는 바로 흐르고, HUD 옆 작은 배지(#offBadge)만 띄운다
    uiPause = false; lastT = 0;
    refreshOfflineBadge();
    refreshGuideBar();   // 🧭 v2.5: 전투 시작 = 가이드 바 등장 판정
    pkMaybeAuto();       // ✨ v2.7: 기존 유저면 메인 안정 화면에서 패치 안내 팝업 1회 (신규는 조용히 넘어감)
    flushOfflineCapNotice();   // 🛠️ v3.5.1 핫픽스: 타이틀 뒤에 보류된 방치 한도 소진 안내를 게임 화면에서 표시
  }
  function onTitleStart() {
    if (!titleOn || titleLeaving || pro) return false;
    Sound.unlock(); Sound.ui();
    const returning = isReturningPlayer();
    const seen = lsGet(K.prologueSeen) === '1';
    if (!returning && !seen) {
      // 첫 모험: 공식 8컷 프롤로그 → 전투
      dismissTitleThen(function () { openPrologue('title-start'); });
    } else {
      // 기존 유저(또는 이미 본 유저): 프롤로그 강제 없이 바로 전투로 → 방치 보상 확인
      dismissTitleThen(function () { startBattleUi(); });
    }
    return true;
  }
  // 🚀🌌 타이틀 화면 아무 데나 탭하면 시작 — 표지 위 어디든 100% 게임 시작 (📖 스토리 버튼 제거)
  function onTitleTap() {
    if (!titleOn || titleLeaving || pro) return;
    onTitleStart();
  }
  function skipTitleInstant() {
    hideTitleInstant();
    startBattleUi();
  }

  // ───────── 📖 공식 8컷 프롤로그 «여행의 시작» (ZIP(29) prologue.json 대본) ─────────
  const PROLOGUE_IMG = function (n) { return 'title/prologue/cut' + n + '.webp'; };
  const PROLOGUE_FINAL = {
    title: '별빛 용사 키우기 — 프롤로그: 여행의 시작',
    hero: '아스테르',
    typewriterMsPerChar: 28, autoAdvanceAfterMs: 900, transitionMs: 650, endCardMs: 2200,
    cuts: [
      { id: 1, title: '흑백의 세상', autoDurationMs: 4200,
        camera: { fromScale: 1.0, toScale: 1.08, origin: '38% 66%', pan: 'none' }, transitionIn: 'fade_from_black',
        speaker: null,
        lines: [ '태어날 때부터, 세상은 흑백이었다. 아스테르는 아무것도 기대하지 않았다.' ] },
      { id: 2, title: '떨어진 별빛', autoDurationMs: 4000,
        camera: { fromScale: 1.0, toScale: 1.10, origin: '48% 26%', pan: 'none' }, transitionIn: 'crossfade',
        speaker: null,
        lines: [ '그러던 어느 밤, 하늘에서 빛 하나가 떨어졌다.' ] },
      { id: 3, title: '별빛이 말을 걸다', autoDurationMs: 4500,
        camera: { fromScale: 1.0, toScale: 1.10, origin: '54% 50%', pan: 'none' }, transitionIn: 'crossfade',
        speaker: '별빛',
        lines: [ '「아스테르, 들리니? 나를 주워줘. 나는 떨어진 별빛의 조각이야.」' ] },
      { id: 4, title: '별빛을 줍다', autoDurationMs: 4000,
        camera: { fromScale: 1.02, toScale: 1.11, origin: '50% 42%', pan: 'none' }, transitionIn: 'crossfade',
        speaker: '아스테르',
        lines: [ '“…따뜻해. 이게, 색이라는 거야?”' ] },
      { id: 5, title: '색이 번지다', autoDurationMs: 4200,
        camera: { fromScale: 1.12, toScale: 1.02, origin: '44% 52%', pan: 'none' }, transitionIn: 'white_flash_then_crossfade',
        speaker: '아스테르',
        lines: [ '“보여… 전부 보여! 내 스카프가, 빨개…!”' ] },
      { id: 6, title: '암흑의 별세계', autoDurationMs: 5000,
        camera: { fromScale: 1.0, toScale: 1.09, origin: '50% 26%', pan: 'none' }, transitionIn: 'crossfade',
        speaker: '별빛',
        lines: [ '「암흑의 별세계가 색을 삼키고 있어. 흩어진 별빛을 찾지 못하면, 세상도 다시 흑백이 돼.」' ] },
      { id: 7, title: '여행을 결심하다', autoDurationMs: 4500,
        camera: { fromScale: 1.0, toScale: 1.10, origin: '40% 54%', pan: 'none' }, transitionIn: 'crossfade',
        speaker: '아스테르',
        lines: [ '“그럼 내가 찾을게. 흩어진 별빛을 모아, 색을 되돌려줄게.”' ] },
      { id: 8, title: '여행의 시작', autoDurationMs: 4200,
        camera: { fromScale: 1.10, toScale: 1.02, origin: '48% 44%', pan: 'none' }, transitionIn: 'crossfade',
        speaker: null,
        lines: [ '그렇게 아스테르의 여행이 시작됐다. 별빛을 되찾는, 긴 여행이.' ] },
    ],
  };
  const PROLOGUE_SPEAKER_KEY = { '나레이션': 'nar', '아스테르': 'aster', '별빛': 'starlight', '불꽃 병아리': 'chick' };
  function prologuePreload() {
    try { for (const c of PROLOGUE_FINAL.cuts) { const im = new Image(); im.src = PROLOGUE_IMG(c.id); } } catch (e) { /* noop */ }
  }
  function plLineDefs(cut) {
    return (cut.lines || []).map(function (l) {
      if (typeof l === 'string') return { prefix: '', text: l, gap: false };
      return { prefix: l.prefix || '', text: l.text || '', gap: !!l.gap };
    });
  }
  function plLineFull(def) { return def.prefix ? (def.prefix + ' ' + def.text) : def.text; }
  function plStopType() { if (pro && pro.typeToken) { pro.typeToken.dead = true; pro.typeToken = null; } }
  function plBuildStack(cut) {
    const defs = plLineDefs(cut);
    pro.stack = [];
    pro.totalChars = 0;
    if (!elPlLines) return;
    elPlLines.innerHTML = '';
    defs.forEach(function (d, k) {
      const p = document.createElement('p');
      p.className = 'pl-line' + (d.gap ? ' gap' : '');
      p.dataset.k = String(k);
      if (d.prefix) { const pre = document.createElement('span'); pre.className = 'pl-prefix'; pre.textContent = d.prefix + ' '; p.appendChild(pre); }
      const body = document.createElement('span'); body.className = 'pl-body'; p.appendChild(body);
      p.style.display = 'none';
      elPlLines.appendChild(p);
      const full = d.text || '';
      pro.stack.push({ def: d, el: p, body: body, full: full, shown: false });
      pro.totalChars += full.length;   // 이름표(prefix)는 타이핑 길이에서 제외 — 본문만 찍는다
    });
  }
  function plPaintStack(n) {
    if (!pro || !pro.stack) return;
    let left = n;
    for (let k = 0; k < pro.stack.length; k++) {
      if (left <= 0) break;
      const s = pro.stack[k];
      const take = Math.min(s.full.length, left);
      if (!s.shown) { s.shown = true; s.el.style.display = ''; }
      s.body.textContent = s.full.slice(0, take);
      left -= take;
    }
  }
  function plCompleteType() {
    if (!pro) return;
    plStopType();
    pro.typing = false; pro.done = true;
    if (pro.stack) pro.stack.forEach(function (s) { if (!s.shown) { s.shown = true; s.el.style.display = ''; } s.body.textContent = s.full; });
    pro.i = pro.totalChars || 0;
    if (elPlDialogue) { elPlDialogue.classList.remove('typing'); elPlDialogue.classList.add('done'); }
  }
  function plStartType() {
    if (!pro) return;
    plStopType();
    pro.typing = true; pro.done = false; pro.i = 0;
    if (pro.stack) pro.stack.forEach(function (s) { s.shown = false; s.body.textContent = ''; s.el.style.display = 'none'; });
    if (elPlDialogue) { elPlDialogue.classList.remove('done'); elPlDialogue.classList.add('typing'); }
    const total = pro.totalChars || 0;
    if (total <= 0) { plCompleteType(); return; }
    const ms = PROLOGUE_FINAL.typewriterMsPerChar || 28;
    const token = { dead: false }; pro.typeToken = token;
    const t0 = performance.now();
    function step(now) {
      if (!pro || token.dead) return;
      const n = Math.min(total, Math.floor(Math.max(0, now - t0) / ms) + 1);
      if (n !== pro.i) { pro.i = n; plPaintStack(n); }
      if (n >= total) { plCompleteType(); return; }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function plStartCamera(img, cut) {
    const cam = cut.camera || { fromScale: 1, toScale: 1, pan: 'none' };
    const vw = window.innerWidth || 390, vh = window.innerHeight || 844;
    const isWide = (vw / vh) > (48 / 100);   // CSS contain 브레이크포인트(48/100)와 동일 — 390×844·360×800 같은 세로 폰만 cover, 360×720·378×608·378×664·390×660·390×700·412×732 는 contain
    let fs = Number(cam.fromScale) || 1, ts = Number(cam.toScale) || 1;
    let fx = 0, fy = 0, tx = 0, ty = 0;
    const pan = cam.pan || 'none';
    let origin = cam.origin || '50% 48%';
    if (!cam.origin) {
      if (pan === 'toward_face') origin = '50% 33%';
      else if (pan === 'toward_grey_storm') origin = '64% 24%';
      else if (pan === 'down_toward_village') origin = '54% 47%';
      else if (pan === 'down_to_star') origin = '50% 60%';
    }
    if (isWide) { fs = Math.max(fs, 1.03); ts = Math.max(ts, 1.03); }
    else if (cam.origin) { /* 8컷: 컷별 origin + 살짝 줌/패닝(0) */ }
    else if (pan === 'up') { fy = -1.6; ty = 1.6; }
    else if (pan === 'down_to_star') { fy = 1.6; ty = -1.7; fx = 1.0; tx = -1.1; }
    else if (pan === 'toward_grey_storm') { fx = 0.9; tx = -1.3; fy = -0.6; ty = 1.0; }
    else if (pan === 'down_toward_village') { fy = 1.6; ty = -1.6; fx = 1.0; tx = -1.2; }
    if (!isWide && (fx || fy || tx || ty)) { const head = 1 + 2 * 1.6 / 100 + 0.006; fs *= head; ts *= head; }
    img.style.transformOrigin = origin;
    const from = 'translate3d(' + fx.toFixed(2) + '%,' + fy.toFixed(2) + '%,0) scale(' + fs.toFixed(4) + ')';
    const to = 'translate3d(' + tx.toFixed(2) + '%,' + ty.toFixed(2) + '%,0) scale(' + ts.toFixed(4) + ')';
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof img.animate !== 'function') { img.style.transform = to; return; }
    try {
      pro.camAnim = img.animate([{ transform: from }, { transform: to }], { duration: Math.max(1200, cut.autoDurationMs || 5000), easing: 'cubic-bezier(.25,.35,.4,1)', fill: 'forwards' });
    } catch (e) { img.style.transform = to; }
  }
  function plShowSpeaker(cut) {
    const named = cut && cut.speaker ? cut.speaker : '';
    const key = named ? (PROLOGUE_SPEAKER_KEY[named] || 'nar') : 'none';
    if (elPlDialogue) elPlDialogue.setAttribute('data-sp', key);
    if (elPlSpeaker) {
      if (named) { elPlSpeaker.hidden = false; elPlSpeaker.textContent = named; }
      else { elPlSpeaker.hidden = true; elPlSpeaker.textContent = ''; }
    }
  }
  function plEnterCut(i) {
    if (!pro) return;
    const cuts = PROLOGUE_FINAL.cuts;
    if (i >= cuts.length) { plShowEnd(); return; }
    pro.idx = i; pro.typing = false; pro.done = false; pro.endShown = false;
    if (elPlEnd) elPlEnd.classList.remove('show');
    plStopType();
    if (pro.endTimer) { clearTimeout(pro.endTimer); pro.endTimer = 0; }
    if (pro.camAnim) { try { pro.camAnim.cancel(); } catch (e) { /* noop */ } pro.camAnim = null; }
    const cut = cuts[i];
    if (elPlLayers) {
      const olds = elPlLayers.querySelectorAll('.pl-img.pl-cur');
      for (let k = 0; k < olds.length; k++) {
        const o = olds[k];
        o.classList.remove('pl-cur', 'pl-in'); o.classList.add('pl-out');
        setTimeout(function () { if (o && o.parentNode) o.parentNode.removeChild(o); }, 760);
      }
      const img = document.createElement('img');
      img.className = 'pl-img pl-cur';
      img.alt = cut.title || '';
      img.draggable = false;
      img.dataset.cut = String(cut.id);
      img.decoding = 'async';
      img.src = PROLOGUE_IMG(cut.id);
      elPlLayers.appendChild(img);
      void img.offsetWidth;
      img.classList.add('pl-in');
      plStartCamera(img, cut);
    }
    if (cut.transitionIn === 'fade_from_black' && elPlBlack) {
      elPlBlack.style.transition = 'none'; elPlBlack.style.opacity = '1'; void elPlBlack.offsetWidth;
      elPlBlack.style.transition = 'opacity ' + (PROLOGUE_FINAL.transitionMs || 650) + 'ms ease';
      elPlBlack.style.opacity = '0';
    }
    if (cut.transitionIn === 'white_flash_then_crossfade' && elPlFlash) {
      elPlFlash.classList.remove('on'); void elPlFlash.offsetWidth; elPlFlash.classList.add('on');
      setTimeout(function () { if (elPlFlash) elPlFlash.classList.remove('on'); }, 720);
    }
    plShowSpeaker(cut);
    plBuildStack(cut);
    plStartType();
    if (elPlCount) elPlCount.textContent = (i + 1) + ' / ' + cuts.length;
  }
  function plShowEnd() {
    if (!pro || pro.closing || pro.endShown) return;
    pro.endShown = true;
    plStopType(); pro.typing = false; pro.done = true;
    if (elPlDialogue) elPlDialogue.classList.remove('done', 'typing');
    if (elPlEnd) elPlEnd.classList.add('show');
    pro.endTimer = setTimeout(function () { if (pro && !pro.closing) plFinish(false); }, PROLOGUE_FINAL.endCardMs || 2200);
  }
  function plNext() {
    if (!pro || pro.closing) return;
    if (pro.endShown) { plFinish(false); return; }
    if (pro.typing) { plCompleteType(); return; }
    if (pro.idx < PROLOGUE_FINAL.cuts.length - 1) { Sound.coin(0); plEnterCut(pro.idx + 1); }
    else plShowEnd();
  }
  function plTap() {
    if (!pro || pro.closing) return;
    if (pro.endShown) { plFinish(false); return; }
    if (pro.typing) { plCompleteType(); Sound.ui(); return; }
    plNext();
  }
  function openPrologue(origin) {
    if (pro) return false;
    prologuePreload();
    hideStoryBtn();
    uiPause = true;
    pro = { origin: origin || 'game', idx: -1, typing: false, done: false, endShown: false, closing: false, stack: [], totalChars: 0, i: 0, typeToken: null, camAnim: null, endTimer: 0 };
    if (elPlLayers) elPlLayers.innerHTML = '';
    if (elPlLines) elPlLines.innerHTML = '';
    if (elPlEnd) elPlEnd.classList.remove('show');
    if (elPlDialogue) { elPlDialogue.classList.remove('done', 'typing'); elPlDialogue.setAttribute('data-sp', 'none'); }
    if (elPlSpeaker) { elPlSpeaker.hidden = true; elPlSpeaker.textContent = ''; }
    if (elPlFlash) elPlFlash.classList.remove('on');
    if (elPlBlack) { elPlBlack.style.transition = 'none'; elPlBlack.style.opacity = '0'; }
    if (elPro) { elPro.classList.remove('closing'); elPro.classList.add('show'); }
    plEnterCut(0);
    return true;
  }
  function startAfterPrologue() {
    showStoryBtn();
    showBanner('모험 시작! · 별빛을 모아라!', '', 1700);
    Sound.levelUp();
    // 🆕 v2.1: 자동 팝업 없음 — 방치 보상은 배지로만 알린다
    uiPause = false; lastT = 0;
    refreshOfflineBadge();
    refreshGuideBar();   // 🧭 v2.5: 신규 유저 프롤로그 직후 = 첫 가이드 단계 표시
    pkMaybeAuto();       // ✨ v2.7: 신규 유저(가이드 1/5 진행 중)는 자동 노출 0 — seenPatchId 만 조용히 기록
    flushOfflineCapNotice();   // 🛠️ v3.5.1 핫픽스: 프롤로그 뒤에 보류된 방치 한도 소진 안내
  }
  function plFinish(skipped) {
    if (!pro || pro.closing) return;
    const origin = pro.origin;
    pro.closing = true;
    plStopType();
    if (pro.endTimer) { clearTimeout(pro.endTimer); pro.endTimer = 0; }
    if (pro.camAnim) { try { pro.camAnim.cancel(); } catch (e) { /* noop */ } pro.camAnim = null; }
    lsSet(K.prologueSeen, '1');   // v2.prologueSeen = 1
    const ms = skipped ? 30 : 640;
    if (elPro) elPro.classList.add('closing');
    setTimeout(function () {
      if (elPro) elPro.classList.remove('show', 'closing');
      if (elPlLayers) elPlLayers.innerHTML = '';
      if (elPlLines) elPlLines.innerHTML = '';
      if (elPlEnd) elPlEnd.classList.remove('show');
      pro = null;
      if (origin === 'title-start') { startAfterPrologue(); }
      else if (origin === 'title-replay') { showTitle(); }
      else { showStoryBtn(); uiPause = false; lastT = 0; refreshOfflineBadge(); refreshGuideBar(); pkMaybeAuto(); flushOfflineCapNotice(); }   // 🆕 v2.1: 자동 팝업 없음 — 배지로만 · 🧭 v2.5 가이드 복귀 · ✨ v2.7 패치 팝업 판정
    }, ms);
  }
  function onStoryBtnClick() {
    if (titleOn || pro) return;
    Sound.unlock(); Sound.ui();
    openPrologue('game');
  }

  // ───────── 💤 오프라인 방치 보상 ─────────
  //  · 🛠️ v2.8 감사 핫픽스: killsPerMin 상한 37 → 75 (온라인 실측 77.5~80.8킬/분의 ~95%) · MULT 0.6 → 0.65 → 오프라인 실효 48.75킬/분 ≈ 온라인의 60~63%
  //  · 일일 합계 상한: KST 하루 최대 12시간(OFF.DAY_MS) — v2.offlineDay { date, ms } 에 저장 → 기기 시계 +12h 반복 수령(무한 수령) 차단 · KST 자정 넘기면 재충전
  const OFF = { MIN_MS: 5 * 60 * 1000, CAP_MS: 12 * 3600 * 1000, DAY_MS: 12 * 3600 * 1000, MULT: 0.65, EXP_MULT: 0.25, KILLS_CAP: 75, GEM_EVERY_MS: 2 * 3600 * 1000, GEM_EACH: 500, GEM_MAX: 3000 };   // 🆕 v3.7 — 다이아 ×100(500/3,000) · 오프라인 EXP 효율 25%

  // 현재 스테이지의 '실제 사냥' 분당 획득량 추정 — 공격력·치명·몬스터 HP(18×stage²) 기반
  //  · 3연타 콤보 1.25초(3.0×ATK) + 스킬 평균 기여(1.2×ATK) → 치명 기대값 반영 DPS
  //  · 실측 온라인 77.5~80.8킬/분(1~201층) → 상한 75 · MULT 0.65 → 오프라인 실효 48.75킬/분 (약 60~63%)
  function offlineRates() {
    const st = combat.stats();
    const stage = Math.max(1, S.stage | 0);
    // 2026-12-26 A+B안 C1: 성운의 일격 기대 배율까지 반영 — 실전 avgHit 과 같은 기대 배수
    //   extra = 치명 기대(치명타로 오르는 몫) + 성운 기대(성운이 치명을 대체하며 더 오르는 몫)
    const critAvg = 1 + (st.crit || 0) * ((st.critMult || 1) - 1) + (st.crit || 0) * (st.nebula || 0) * ((st.nebulaMult || 1) - (st.critMult || 1));
    const dps = st.atk * (2.4 * critAvg + 1.2);
    const hp = window.V2Combat.monsterMaxHp(stage);
    const killsPerMin = Math.min(OFF.KILLS_CAP, (60 * 0.45 * dps) / hp);
    // ✨ 별빛 가루 소량 — 메인 STAGE 비례 · 성소 단위 U(stage)/40 (115층까지 0.2×1.10^(s-1) 그대로 · 116층부터 U(115)×1.045^(s-115)/40)
    const DU = combat.DUNGEON.dust;
    const uRaw = stage <= DU.anchor
      ? DU.unit0 * Math.pow(DU.unitGrow, stage - 1)
      : DU.unit0 * Math.pow(DU.unitGrow, DU.anchor - 1) * Math.pow(DU.anchorGrow, stage - DU.anchor);
    return {
      killsPerMin: killsPerMin,
      goldPerMin: combat.goldGain(stage, false) * killsPerMin,   // 🆕 v3.7 골드 ×10 반영
      expPerMin: combat.expPerMinAtStage(stage) * combat.expMul(false),   // 🆕 v3.7 — 보고서 9 분당 EXP 표 × 부스트(수확+행운) · 오프라인은 여기에 25%
      dustPerMin: Math.max(1, Math.round(uRaw / 40)),
    };
  }
  function calcOffline(elapsedMs) {
    const raw = Math.max(0, Number(elapsedMs) || 0);
    // 🛠️ v2.8: 한 번 12h 캡 + KST 하루 누적 12h 캡 — ms = 실제로 지급할 자리비움 시간
    const dayRemain = offlineDayRemainMs();
    const ms = Math.max(0, Math.min(OFF.CAP_MS, raw, dayRemain));
    const mins = ms / 60000;
    const r = offlineRates();
    return {
      elapsedMs: ms, rawMs: raw, capped: raw > OFF.CAP_MS, dayCapped: raw > dayRemain, dayRemainMs: dayRemain,
      gold: Math.max(0, Math.floor(r.goldPerMin * mins * OFF.MULT)),
      exp: Math.max(0, Math.floor(r.expPerMin * mins * OFF.EXP_MULT)),   // 🆕 v3.7 오프라인 EXP 효율 25%
      gems: Math.min(OFF.GEM_MAX, Math.floor(ms / OFF.GEM_EVERY_MS) * OFF.GEM_EACH),   // 2시간마다 500💎 · 최대 3,000💎 (×100)
      dust: Math.max(0, Math.floor(r.dustPerMin * mins * OFF.MULT)),
      stage: S.stage,
    };
  }
  function fmtAway(ms) {
    const totalMin = Math.max(1, Math.floor(ms / 60000));
    const h = Math.floor(totalMin / 60), m = totalMin % 60;
    if (h > 0) return h + '시간' + (m > 0 ? ' ' + m + '분' : '');
    return m + '분';
  }
  let lastActiveAt = 0;
  let pendingOffline = null;
  let offlineToastTimer = 0;
  // 🛠️ v3.5.1 핫픽스 — KST 하루 12h 방치 한도 소진 안내 (타이틀·프롤로그 위에선 보류 → 게임 화면에서 1줄 토스트)
  let offlineCapNoticePending = false;
  const OFF_CAP_NOTICE = '오늘 방치 한도(12시간)를 모두 받았어요 · 자정에 충전';

  // 💤 v2.8 오프라인 방치 일일 합계(KST 하루 최대 12h) — 기기 시계 +12h 반복 치트 차단
  let offlineDay = { date: '', ms: 0 };
  let offDayOverride = null;   // 검증용 KST 날짜 오버라이드 (attendance/adScroll 과 같은 패턴 · 평소 null)
  (function loadOfflineDay() {
    try {
      const raw = lsGet(K.offlineDay);
      if (!raw) return;
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') offlineDay = { date: String(o.date || '').slice(0, 10), ms: Math.max(0, Math.min(OFF.DAY_MS, Math.floor(Number(o.ms) || 0))) };
    } catch (e) { offlineDay = { date: '', ms: 0 }; }
  })();
  function offDayToday() { return offDayOverride || adFreeToday(); }   // KST(UTC+9) 자정 기준 YYYY-MM-DD
  function saveOfflineDay() { try { localStorage.setItem(K.offlineDay, JSON.stringify({ date: offlineDay.date, ms: offlineDay.ms | 0 })); } catch (e) { /* noop */ } }
  function ensureOfflineDay() {
    const t = offDayToday();
    if (!offlineDay || offlineDay.date !== t) { offlineDay = { date: t, ms: 0 }; saveOfflineDay(); }
  }
  function offlineDayRemainMs() { ensureOfflineDay(); return Math.max(0, OFF.DAY_MS - (offlineDay.ms | 0)); }
  function offlineDayState() {
    ensureOfflineDay();
    const remain = Math.max(0, OFF.DAY_MS - (offlineDay.ms | 0));
    return { date: offlineDay.date, ms: offlineDay.ms | 0, capMs: OFF.DAY_MS, remainMs: remain, remainH: Math.round(remain / 360000) / 10, override: offDayOverride || null, stored: lsGet(K.offlineDay) };
  }

  function persistLastActive(t) {
    lastActiveAt = t || Date.now();
    lsSet(K.lastActiveAt, lastActiveAt);
  }
  function savePendingOffline() {
    if (pendingOffline) lsSet(K.offlinePending, JSON.stringify({ at: pendingOffline.at || Date.now(), elapsedMs: pendingOffline.elapsedMs, gold: pendingOffline.gold, exp: pendingOffline.exp, gems: pendingOffline.gems, dust: bigN(pendingOffline.dust), stage: pendingOffline.stage }));
    else lsDel(K.offlinePending);
  }
  function queueOfflineFromLast(now) {
    if (!lastActiveAt || !isFinite(lastActiveAt)) { persistLastActive(now); return null; }
    const delta = now - lastActiveAt;
    if (delta < OFF.MIN_MS) return null;
    const p = calcOffline(delta);
    p.at = now;
    persistLastActive(now);   // 같은 자리비움 구간을 두 번 세지 않는다
    if (p.elapsedMs < OFF.MIN_MS) {   // 🛠️ v2.8: 오늘 방치 한도 소진 → 대기 보상 없음 (다음 KST 자정 재충전)
      noteOfflineDayCap();   // 🛠️ v3.5.1 핫픽스: 조용히 증발하지 않게 1줄 안내 표시 (보상을 주지 않으므로 오염 0)
      return null;
    }
    pendingOffline = p;
    savePendingOffline();
    return p;
  }
  // 🛠️ v3.5.1 핫픽스 — 오프라인 방치 1줄 안내 토스트 (기존 하단 토스트 #shopToast 재사용 · 타이틀·프롤로그 위에선 게임 화면 뜰 때까지 보류)
  let offToastWideTimer = 0;
  function paintOffToast(msg, ms) {
    const dur = ms || 2800;
    showShopToast(msg, dur);
    if (elShopToast) {   // 기본 #shopToast 는 left:50% shrink-to-fit 로 50vw 폭에 갤려 두 줄이 된다 → 이 안내만 내용 폭(max-content)으로 1줄 표시 (max-width 88vw 유지)
      elShopToast.style.width = 'max-content';
      clearTimeout(offToastWideTimer);
      offToastWideTimer = setTimeout(function () { try { elShopToast.style.width = ''; } catch (e) { /* noop */ } }, dur + 150);
    }
  }
  function showOffToast(msg, ms) {
    if (titleOn || pro) { offlineCapNoticePending = true; return false; }
    offlineCapNoticePending = false;
    paintOffToast(msg, ms || 2800);
    return true;
  }
  function noteOfflineDayCap() { return showOffToast(OFF_CAP_NOTICE, 2800); }
  function flushOfflineCapNotice() {
    if (!offlineCapNoticePending || titleOn || pro) return false;
    offlineCapNoticePending = false;
    paintOffToast(OFF_CAP_NOTICE, 2800);
    return true;
  }
  // 🛠️ v3.5.1 핫픽스 — 미수령(pendingOffline) 상태에서 추가로 자리비운 시간 합산
  //   · 앱이 보이는 동안은 10초 틱이 lastActiveAt 을 계속 최신화 → hidden/pagehide 가 남긴 시각부터의 delta 만 '추가 자리비움'
  //   · 기존 보상 + 추가분 합산 (1회 OFF.CAP_MS · KST 하루 OFF.DAY_MS 한도 유지) · 이미 상한이면 lastActiveAt 만 갱신하고 기존 pending 유지
  function accruePendingOffline(now) {
    if (!pendingOffline) return null;
    const t = (now == null) ? Date.now() : now;
    if (!lastActiveAt || !isFinite(lastActiveAt)) { persistLastActive(t); return pendingOffline; }
    const delta = t - lastActiveAt;
    if (delta < OFF.MIN_MS) { persistLastActive(t); return pendingOffline; }   // 5분 미만은 자리비움 아님
    const cur = Math.max(0, Math.floor(+pendingOffline.elapsedMs || 0));
    const dayRemain = offlineDayRemainMs();
    const room = Math.max(0, Math.min(OFF.CAP_MS - cur, dayRemain - cur));
    if (room < OFF.MIN_MS) {   // 이미 12h 상한(또는 오늘 한도) → 시간만 최신화 · 기존 pending 유지
      persistLastActive(t);
      if (dayRemain - cur < OFF.MIN_MS) noteOfflineDayCap();
      return pendingOffline;
    }
    const add = calcOffline(Math.min(delta, room));
    if (add.elapsedMs < OFF.MIN_MS) { persistLastActive(t); return pendingOffline; }
    const newElapsed = cur + add.elapsedMs;
    const totalGems = Math.min(OFF.GEM_MAX, Math.floor(newElapsed / OFF.GEM_EVERY_MS) * OFF.GEM_EACH);   // 누적 시간 기준 보석 정산 (경계 넘어도 정확)
    pendingOffline = {
      elapsedMs: newElapsed,
      rawMs: Math.max(cur, Math.floor(+pendingOffline.rawMs || 0)) + delta,
      capped: newElapsed >= OFF.CAP_MS,
      dayCapped: newElapsed >= dayRemain,
      dayRemainMs: dayRemain,
      gold: Math.max(0, Math.floor(+pendingOffline.gold || 0)) + add.gold,
      exp: Math.max(0, Math.floor(+pendingOffline.exp || 0)) + add.exp,
      gems: Math.max(Math.min(OFF.GEM_MAX, Math.max(0, Math.floor(+pendingOffline.gems || 0))), totalGems),
      dust: bigN(pendingOffline.dust) + bigN(add.dust),
      stage: pendingOffline.stage || S.stage,
      at: t,
    };
    persistLastActive(t);
    savePendingOffline();
    refreshOfflineBadge();
    return pendingOffline;
  }
  function paintOfflineModal(p) {
    if (!p) return;
    if (elOffTime) elOffTime.textContent = fmtAway(p.elapsedMs);
    if (elOffGold) elOffGold.textContent = '+' + fmtNum(p.gold);
    if (elOffExp) elOffExp.textContent = '+' + fmtNum(p.exp);
    if (elOffGem) elOffGem.textContent = '+' + fmtNum(p.gems);
    if (elOffDust) elOffDust.textContent = '+' + fmtNum(bigN(p.dust));
    if (elOffDustRow) elOffDustRow.hidden = !(p.dust > 0);   // ✨ 별빛 가루 0 이면 줄 숨김 (짧은 자리비움)
  }
  function showOfflineModal(p) {
    if (!p || !elOff) return;
    pendingOffline = p;
    uiPause = true;          // 정산 전까지 전투 정지
    hideStoryBtn();
    paintOfflineModal(p);
    if (elOffToast) elOffToast.classList.remove('show');
    if (elOffCard) elOffCard.classList.remove('claiming');
    if (elOffClaim) elOffClaim.disabled = false;
    elOff.classList.add('show');
    refreshOfflineBadge();   // 배지 숨김 (팝업이 열린 동안)
    if (!saved.mute) { try { Sound.unlock(); Sound.stageUp(); } catch (e) { /* noop */ } }
  }
  // 🆕 v2.1 — 방치 보상 팝업 [나중에] 닫기: 받지 않고 그대로 두면 배지가 다시 보인다 (전투 재개)
  function closeOfflineModal() {
    if (!elOff || !elOff.classList.contains('show') || claimingOffline) return { ok: false };
    elOff.classList.remove('show');
    if (elOffCard) elOffCard.classList.remove('claiming');
    if (!titleOn && !pro) { uiPause = false; lastT = 0; }
    showStoryBtn();
    refreshOfflineBadge();
    refreshGuideBar();   // 🧭 v2.5: 방치 보상 팝업을 닫으면 가이드 바 복귀
    return { ok: true, pending: offlineInfo() };
  }
  // 🆕 v2.1 — 배지 클릭 = 그때만 기존 방치 보상 팝업 열기
  function openOfflineFromBadge() {
    if (!pendingOffline || titleOn || pro) return { ok: false, reason: 'none' };
    Sound.unlock(); Sound.ui();
    showOfflineModal(pendingOffline);
    return { ok: true, pending: offlineInfo() };
  }
  // 배지 표시/숨김 — 수령할 방치 보상이 있고 타이틀·프롤로그·팝업이 없을 때만 HUD 오른쪽(보스 HUD 위)에 작게 표시
  function offlineAwayCompact(ms) {
    const totalMin = Math.max(1, Math.floor(ms / 60000));
    const h = Math.floor(totalMin / 60), m = totalMin % 60;
    if (h > 0) return h + 'h' + (m > 0 ? ' ' + m + 'm' : '');
    return m + 'm';
  }
  function refreshOfflineBadge() {
    if (!elOffBadge) return false;
    const modalOn = !!(elOff && elOff.classList.contains('show'));
    const show = !!pendingOffline && !titleOn && !pro && !modalOn && !claimingOffline;
    const sig = show ? ('1|' + pendingOffline.elapsedMs + '|' + pendingOffline.gold + '|' + pendingOffline.exp + '|' + pendingOffline.gems + '|' + bigN(pendingOffline.dust)) : '0';
    if (sig === offlineBadgeSig) return show;
    offlineBadgeSig = sig;
    elOffBadge.hidden = !show;
    elOffBadge.classList.toggle('on', show);
    if (show) {
      if (elOffBadgeTxt) elOffBadgeTxt.textContent = offlineAwayCompact(pendingOffline.elapsedMs);
      elOffBadge.setAttribute('aria-label', '방치 보상 도착 · ' + fmtAway(pendingOffline.elapsedMs) + ' · 골드 +' + fmtNum(pendingOffline.gold) + ' · 탭하여 받기');
    }
    return show;
  }
  function offlineBadgeState() {
    const rc = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
    return { hidden: elOffBadge ? !!elOffBadge.hidden : null, on: elOffBadge ? elOffBadge.classList.contains('on') : null, rect: rc(elOffBadge), text: elOffBadge ? elOffBadge.textContent.replace(/\s+/g, ' ').trim() : '', aria: elOffBadge ? elOffBadge.getAttribute('aria-label') : '',
      modalOpen: !!(elOff && elOff.classList.contains('show')), pending: offlineInfo(), uiPause: uiPause, titleOn: titleOn, proOpen: !!pro,
      hud: rc(document.getElementById('hud')), stageHud: rc(document.getElementById('stageHud')), bossHud: rc(document.getElementById('bossHud')), golemWarn: rc(document.getElementById('golemWarn')),
      docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  }
  function claimOffline() {
    if (!pendingOffline || claimingOffline) return { ok: false, reason: pendingOffline ? 'busy' : 'none' };
    claimingOffline = true;
    const p = pendingOffline;
    pendingOffline = null;          // 즉시 비움 — 더블 클레임 불가
    savePendingOffline();
    // 🛠️ v2.8: 오프라인 일일 누적 12h 기록 (KST 날짜 · 자정에 자동 초기화)
    ensureOfflineDay();
    offlineDay.ms = Math.min(OFF.DAY_MS, (offlineDay.ms | 0) + Math.max(0, Math.floor(p.elapsedMs || 0)));
    saveOfflineDay();
    S.gold += p.gold; S.exp += p.exp; S.gems += p.gems; S.dust += bigN(p.dust);
    persistLastActive(Date.now());  // v2.lastActiveAt = Date.now()
    saveProgress();
    hudCache.gold = undefined; hudCache.gems = undefined; hudCache.lv = undefined; hudCache.eq = undefined;
    refreshHud();
    const need = window.V2Combat.expNeed(S.level);
    const lvReady = S.exp >= need;
    if (elOffClaim) elOffClaim.disabled = true;
    if (elOffCard) elOffCard.classList.add('claiming');
    setTimeout(function () {
      if (elOff) elOff.classList.remove('show');
      if (elOffCard) elOffCard.classList.remove('claiming');
      if (elOffClaim) elOffClaim.disabled = false;
      claimingOffline = false;
      showStoryBtn();
      if (!titleOn && !pro) { uiPause = false; lastT = 0; }
      refreshOfflineBadge();   // 🆕 v2.1: 수령 완료 → 배지 사라짐
      if (lvReady) { showBanner('LEVEL UP! · 레벨 업 가능', '', 1700); Sound.levelUp(); }
      else { Sound.coin(0); Sound.coin(0.08); Sound.coin(0.16); }
    }, 380);
    return { ok: true, gold: p.gold, exp: p.exp, gems: p.gems, dust: bigN(p.dust), lvReady: lvReady, totalGold: S.gold, totalExp: S.exp, totalGems: S.gems, totalDust: S.dust, elapsedMs: p.elapsedMs };
  }
  function checkOfflineOnReturn() {
    // 🆕 v2.1: 돌아왔을 때도 자동 팝업 없음 — 대기 중인 방치 보상은 배지로만 알린다 (누르면 그때 팝업)
    const now = Date.now();
    if (pendingOffline) {
      // 🛠️ v3.5.1 핫픽스 — 미수령 상태에서도 추가로 자리비운 시간을 합산 (하루 12h 상한 유지)
      const before = pendingOffline.elapsedMs;
      accruePendingOffline(now);
      if (pendingOffline.elapsedMs !== before && elOff && elOff.classList.contains('show') && !claimingOffline) paintOfflineModal(pendingOffline);   // 모달을 열어 둔 채 돌아오면 숫자 갱신
      refreshOfflineBadge();
      return pendingOffline;
    }
    const p = queueOfflineFromLast(now);
    if (p) refreshOfflineBadge();
    flushOfflineCapNotice();
    return p;
  }
  function simulateOffline(minutes) {
    const mins = Math.max(0, Number(minutes) || 0);
    const now = Date.now();
    if (elOff) elOff.classList.remove('show');
    if (elOffCard) elOffCard.classList.remove('claiming');
    hideTitleInstant();
    if (pro) {
      plStopType();
      if (pro.endTimer) clearTimeout(pro.endTimer);
      if (pro.camAnim) { try { pro.camAnim.cancel(); } catch (e) { /* noop */ } }
      if (elPro) elPro.classList.remove('show', 'closing');
      if (elPlLayers) elPlLayers.innerHTML = '';
      pro = null;
    }
    if (mins * 60000 < OFF.MIN_MS) {
      // 5분 미만: 방치 보상 없음 (모달도 뜨지 않는다) — 기준 검증용
      pendingOffline = null;
      persistLastActive(now);
      savePendingOffline();
      if (elOff) elOff.classList.remove('show');
      uiPause = false; lastT = 0; showStoryBtn();
      return { showing: false, elapsedMs: mins * 60000, time: fmtAway(mins * 60000), gold: 0, exp: 0, gems: 0, dust: 0, stage: S.stage, capped: false };
    }
    const p = calcOffline(mins * 60000);
    p.at = now;
    pendingOffline = (p.elapsedMs >= OFF.MIN_MS) ? p : null;   // 🛠️ v2.8: 오늘 방치 한도 소진 시 대기 없음
    persistLastActive(now);
    savePendingOffline();
    // 🆕 v2.1: 재접속 재현 — 자동 팝업 없이 배지만 뜬다 (팝업은 배지 클릭/offline.open() 때만)
    uiPause = false; lastT = 0; showStoryBtn();
    refreshOfflineBadge();
    return { showing: false, queued: !!pendingOffline, badge: !!(elOffBadge && !elOffBadge.hidden), elapsedMs: p.elapsedMs, time: fmtAway(p.elapsedMs), gold: p.gold, exp: p.exp, gems: p.gems, dust: p.dust, stage: S.stage, capped: p.capped, dayCapped: p.dayCapped, dayRemainMs: p.dayRemainMs };
  }
  function offlineInfo() {
    return pendingOffline ? { elapsedMs: pendingOffline.elapsedMs, time: fmtAway(pendingOffline.elapsedMs), gold: pendingOffline.gold, exp: pendingOffline.exp, gems: pendingOffline.gems, dust: bigN(pendingOffline.dust), stage: pendingOffline.stage, capped: pendingOffline.capped } : null;
  }
  function offlineDayDebugSet(dateStr) { offDayOverride = dateStr ? String(dateStr) : null; return offlineDayState(); }

  // ───────── 이벤트 연결 ─────────
  // 🚀🌌 타이틀 전체 탭 = 시작 (한 번의 위임 리스너 — 📖 스토리 버튼 제거로 예외 0)
  if (elTitle) elTitle.addEventListener('click', onTitleTap);
  if (elStoryBtn) elStoryBtn.addEventListener('click', onStoryBtnClick);
  if (elPlSkip) elPlSkip.addEventListener('click', function (e) { e.stopPropagation(); Sound.ui(); plFinish(true); });
  if (elPro) elPro.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('#plSkip')) return;
    plTap();
  });
  if (elOffClaim) elOffClaim.addEventListener('click', function () { claimOffline(); });
  if (elOffBadge) elOffBadge.addEventListener('click', function (e) { e.stopPropagation(); openOfflineFromBadge(); });
  if (elOffLater) elOffLater.addEventListener('click', function () { Sound.ui(); closeOfflineModal(); });
  if (elOffAd) elOffAd.addEventListener('click', function () {
    Sound.deny();
    if (!elOffToast) return;
    elOffToast.textContent = '광고 연동 예정이에요 · 지금은 지급되지 않아요';
    elOffToast.classList.add('show');
    clearTimeout(offlineToastTimer);
    offlineToastTimer = setTimeout(function () { elOffToast.classList.remove('show'); }, 1700);
  });
  window.addEventListener('keydown', function (e) {
    // 🚀🌌 타이틀: Enter / Space 로도 시작
    if (titleOn && !titleLeaving && !pro && (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar')) {
      e.preventDefault(); onTitleStart(); return;
    }
    if (pro) {
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); plTap(); }
      else if (e.key === 'Escape') plFinish(true);
    }
    if (elOff && elOff.classList.contains('show') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!claimingOffline) claimOffline(); }
  });

  // 10초마다 v2.lastActiveAt 저장 · 탭 전환/종료 시 저장 · 돌아오면 방치 보상 확인
  // 🛠️ v3.5.1 핫픽스: 미수령 pendingOffline 이 있어도 활동 시각을 계속 최신화 → 추가 자리비움 시간이 증발하지 않는다 (pendingOffline 자체는 보존)
  setInterval(function () {
    if (document.visibilityState === 'hidden') return;
    if (claimingOffline) return;
    persistLastActive(Date.now());
  }, 10000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      persistLastActive(Date.now());
    } else {
      checkOfflineOnReturn();
    }
  });
  window.addEventListener('pagehide', function () {
    persistLastActive(Date.now());
  });

  // ───────── 부팅: 저장된 lastActiveAt·pending 복원 → 타이틀 표시 ─────────
  (function bootTitleOffline() {
    const bootNow = Date.now();
    let storedPending = null;
    try { const raw = lsGet(K.offlinePending); if (raw) storedPending = JSON.parse(raw); } catch (e) { storedPending = null; }
    const storedLast = parseInt(lsGet(K.lastActiveAt), 10);
    if (storedPending && storedPending.elapsedMs >= OFF.MIN_MS) {
      pendingOffline = {
        elapsedMs: Math.min(OFF.CAP_MS, storedPending.elapsedMs | 0), rawMs: storedPending.elapsedMs | 0, capped: storedPending.elapsedMs > OFF.CAP_MS,
        gold: Math.max(0, Math.floor(+storedPending.gold || 0)), exp: Math.max(0, Math.floor(+storedPending.exp || 0)), gems: Math.min(OFF.GEM_MAX, Math.max(0, Math.floor(+storedPending.gems || 0))), dust: bigN(storedPending.dust), stage: storedPending.stage || S.stage, at: storedPending.at || bootNow,
      };
      lastActiveAt = isFinite(storedLast) ? storedLast : bootNow;
      // 🛠️ v3.5.1 핫픽스 — 미수령 보상이 있어도 그 사이 자리비운 시간을 합산 (5분 미만이면 lastActiveAt 만 최신화)
      if (isFinite(storedLast) && storedLast > 0) accruePendingOffline(bootNow); else persistLastActive(bootNow);
    } else if (isFinite(storedLast) && storedLast > 0) {
      lastActiveAt = storedLast;
      queueOfflineFromLast(bootNow);
    } else {
      persistLastActive(bootNow);   // 첫 실행: 지금부터 기록
    }
    prologuePreload();
    showTitle();
  })();


  // ───────── 시작 ─────────
  buildEqCards();
  buildSummonCards();
  buildShopPacks();
  refreshEq();
  refreshShop();
  setShopSub('summon');
  buildSkillSlots();
  buildSkillGrid();
  if (document.body.dataset.tab == null) document.body.dataset.tab = 'upgrade';
  // 강화 탭 Lv 스트립의 작은 히어로 초상 (남/여 idle 프레임 크롭 → 40×40 픽셀)
  function paintPortrait() {
    if (elLvPortrait && renderer.portrait) renderer.portrait(elLvPortrait, S.gender);
    paintProfilePortraits();   // 👑 미니 프로필 + 📊 종합 능력치 팝업 헤더 초상화도 같은 남/여 초상으로 즉시 갱신
  }
  Promise.all([renderer.load(), loadSkillIcons()]).then(function () {
    applyResize();
    placeShop();
    paintPortrait();
    for (let i = 0; i < s10Slots.length; i++) paintSlotIcon(s10Slots[i], s10Slots[i].id);
    document.body.dataset.ready = '1';
    Sound.setSfxVolume((+saved.sfxVol || 0) / 100);          // 🔊 설정 팝업 SFX 볼륨 (v2.audioCfg)
    Sound.setBgmVolume((+saved.bgmVol || 0) / 100);          // 🔊 설정 팝업 BGM 볼륨 (v2.audioCfg)
    Sound.setMuted(!!saved.mute);
    Sound.setBgm(saved.bgm !== false && saved.bgmVol > 0);
    Sound.setTheme(window.V2Renderer ? window.V2Renderer.THEMES[window.V2Renderer.themeIndexForStage(S.stage)].key : 'forest');
    refreshHud();
    refreshSkillGrid();
    refreshSound();
    if (typeof missionsTick === 'function') missionsTick();
    rafId = requestAnimationFrame(frame);
  }).catch(function (err) {
    document.body.dataset.error = String(err && err.message || err);
  });

  window.addEventListener('resize', function () { applyResize(); placeShop(); });
  window.addEventListener('orientationchange', function () { setTimeout(applyResize, 60); });
  window.addEventListener('pagehide', function () { saveProgress(); saveEquip(); saveSkills(); });

  // ───────── 검증용 훅 (게임 동작과 무관) ─────────
  // ════════════════════════════════════════════════════════════════════
  //  📋💎 미션 · 고유 업적 (PREVIEW 2026-12-25) — 별빛 다이아 수급처
  //   · 데이터·진행·수령 로직: data/missions.js(V2Missions) · 저장 v2.missions.* 5키 (기존 v2.* 불변)
  //   · 상단 📋 버튼(받을 보상 개수 배지) → #missionModal [일일 | 주간 | 업적] · 모두 받기 · +💎 플로팅
  // ════════════════════════════════════════════════════════════════════
  const elMissionBtn = document.getElementById('menuMission') || document.getElementById('missionBtn');   // ≡ 메뉴 드로어 안 📋 일일 미션 항목 (구 상단 📋 버튼 이동)
  const elMissionBadge = document.getElementById('missionBadge');
  const elMs = document.getElementById('missionModal');
  const elMsCard = document.getElementById('msCard');
  const elMsSub = document.getElementById('msSub');
  const elMsBody = document.getElementById('msBody');
  const elMsTabs = Array.prototype.slice.call(document.querySelectorAll('.ms-tab'));
  const elMsDotDaily = document.getElementById('msDotDaily');
  const elMsDotWeekly = document.getElementById('msDotWeekly');
  const elMsDotAch = document.getElementById('msDotAch');
  const elMsTotal = document.getElementById('msTotal');
  const elMsClaimAll = document.getElementById('msClaimAll');
  const elMsClose = document.getElementById('msClose');
  const elMsGain = document.getElementById('msGain');
  const ms = { open: false, tab: 'daily', prevFocus: null, sig: '' };
  let msClockNow = null;     // 검증용 가짜 시계 (null = 실제 Date.now)
  let msLastTick = -1;
  const MS_GEM_SVG = '<svg class="gem-ico" viewBox="0 0 16 16" aria-hidden="true"><use href="#icoGem"/></svg>';

  function missionSnapshot() {
    let best = 0;
    for (const id in S.weapons) {
      if (!((S.weapons[id] | 0) > 0)) continue;
      const it = window.V2Equip3 && window.V2Equip3.byId(id);
      if (it && it.cat === 'weapon' && it.grade > best) best = it.grade;
    }
    let enhSum = 0;
    for (const id in S.enh) enhSum += Math.max(0, S.enh[id] | 0);
    return { kills: bigN(S.kills), stage: Math.max(1, S.stage | 0 || 1), level: S.level | 0, lvCrit: S.lv.crit | 0, bestWeapon: best, enhSum: enhSum };
  }
  const Missions = window.V2Missions ? window.V2Missions.create({
    snapshot: missionSnapshot,
    now: function () { return msClockNow != null ? msClockNow : Date.now(); },
    onReward: function (n) {
      const amt = Math.max(0, n | 0);
      if (!amt) return 0;
      S.gems += amt;
      hudCache.gems = undefined;
      saveProgress();
      return amt;
    },
    onChange: function () {
      if (Missions) missionsChanged();
    },
  }) : null;

  function msSubText() {
    if (!Missions) return '';
    if (ms.tab === 'daily') return '일일 미션 · 매일 자정 리셋 · ' + Missions.day();
    if (ms.tab === 'weekly') return '주간 미션 · 매주 월요일 리셋 · ' + Missions.week();
    const g = Missions.listAch();
    let got = 0, tot = 0;
    g.forEach(function (x) { x.tiers.forEach(function (t) { tot++; if (t.claimed) got++; }); });
    return '고유 업적 · 영구 1회 수령 · ' + got + ' / ' + tot + ' 수령';
  }
  function msRowHtml(r, bonus) {
    const cls = 'ms-row' + (bonus ? ' bonus' : '') + (r.claimed ? ' claimed' : (r.can ? ' can' : (r.done ? ' done' : '')));
    const prog = bonus ? (r.cur + ' / ' + r.goal + ' 미션 수령') : (fmtNum(Math.min(r.cur, r.goal)) + ' / ' + fmtNum(r.goal));
    const cta = r.claimed ? '완료' : (r.can ? '받기' : (Math.round(r.pct) + '%'));
    return '<button class="' + cls + '" type="button" data-msid="' + r.id + '"' + (r.can ? '' : ' disabled') +
      ' aria-label="' + r.name + ' · ' + prog + ' · 별빛 다이아 ' + r.reward + (r.can ? ' 받기' : (r.claimed ? ' 수령 완료' : '')) + '">' +
      '<span class="ms-row-main"><span class="ms-row-top"><b class="ms-row-name">' + r.name + '</b><i class="ms-row-prog">' + prog + '</i></span>' +
      '<span class="ms-row-bar" aria-hidden="true"><i style="width:' + r.pct + '%"></i></span></span>' +
      '<span class="ms-reward">' + MS_GEM_SVG + '<b>+' + r.reward + '</b></span>' +
      '<span class="ms-cta">' + cta + '</span></button>';
  }
  function refreshMsDots() {
    if (!Missions) return;
    const d = Missions.claimables('daily').length > 0;
    const w = Missions.claimables('weekly').length > 0;
    const a = Missions.claimables('ach').length > 0;
    if (elMsDotDaily) elMsDotDaily.hidden = !d;
    if (elMsDotWeekly) elMsDotWeekly.hidden = !w;
    if (elMsDotAch) elMsDotAch.hidden = !a;
    for (const b of elMsTabs) {
      const t = b.dataset.mtab;
      b.classList.toggle('on', t === ms.tab);
      b.setAttribute('aria-selected', t === ms.tab ? 'true' : 'false');
      b.classList.toggle('has', t === 'daily' ? d : t === 'weekly' ? w : a);
    }
  }
  function renderMissions(force) {
    if (!Missions || !elMsBody || !ms.open) return null;
    let model;
    if (ms.tab === 'ach') {
      model = { tab: 'ach', groups: Missions.listAch(), claimables: Missions.claimables('ach') };
    } else {
      const l = Missions.listTab(ms.tab);
      model = { tab: ms.tab, rows: l.rows, bonus: l.bonus, claimables: Missions.claimables(ms.tab) };
    }
    const gems = model.claimables.reduce(function (a, x) { return a + x.reward; }, 0);
    const sig = ms.tab + '|' + JSON.stringify(model) + '|' + msSubText() + '|' + S.gems;
    if (!force && ms.sig === sig) return model;
    ms.sig = sig;
    if (elMsSub) elMsSub.textContent = msSubText();
    refreshMsDots();
    let html = '';
    if (model.tab === 'ach') {
      // 🧹 2026-12-27 — 누적 처치·스테이지·레벨 업적은 ≡ → 🏆 업적으로 일원화 (중복 제거 · 고유 업적만 표시)
      html += '<div class="ms-ach-note" role="note">' +
        '<span class="ms-ach-note-t">누적 처치·스테이지·레벨 업적은 ≡ → 🏆 업적에서 받을 수 있어요!</span>' +
        '<button class="ms-ach-go" type="button" data-ms-goach="1" aria-label="업적 팝업으로 이동">🏆 업적 보기</button></div>';
      model.groups.forEach(function (grp) {
        let curTxt;
        if (grp.unit === '등급') curTxt = (window.V2Missions.GRADE_NAMES[Math.max(0, Math.min(5, grp.cur))] || '일반');
        else if (grp.unit === 'Lv') curTxt = 'Lv.' + fmtNum(grp.cur);
        else curTxt = fmtNum(grp.cur) + grp.unit;
        html += '<div class="ms-group" data-g="' + grp.id + '">' +
          '<div class="ms-group-head"><span class="ms-group-ico" aria-hidden="true">' + grp.icon + '</span><b class="ms-group-name">' + grp.name + '</b><span class="ms-group-cur">' + curTxt + '</span></div>' +
          '<div class="ms-tiers">' + grp.tiers.map(function (t) {
            const cls = 'ms-tier' + (t.claimed ? ' claimed' : (t.can ? ' can' : (t.done ? ' done' : '')));
            const st = t.claimed ? '완료' : (t.can ? '받기' : (Math.round(t.pct) + '%'));
            return '<button class="' + cls + '" type="button" data-msid="' + t.id + '"' + (t.can ? '' : ' disabled') +
              ' aria-label="' + grp.name + ' ' + t.label + ' · ' + (t.claimed ? '수령 완료' : (t.can ? ('보상 받기 별빛 다이아 ' + t.reward) : ('진행 ' + Math.round(t.pct) + '%'))) + '">' +
              '<span class="ms-tier-top"><b class="ms-tier-lb">' + t.label + '</b><i class="ms-tier-rw">💎+' + t.reward + '</i></span>' +
              '<span class="ms-tier-bar" aria-hidden="true"><i style="width:' + t.pct + '%"></i></span>' +
              '<span class="ms-tier-st">' + st + '</span></button>';
          }).join('') + '</div></div>';
      });
    } else {
      model.rows.forEach(function (r) { html += msRowHtml(r, false); });
      html += msRowHtml(model.bonus, true);
    }
    elMsBody.innerHTML = html;
    elMsBody.scrollTop = 0;
    if (elMsTotal) elMsTotal.innerHTML = '받을 보상 <b>' + model.claimables.length + '</b>개 · ' + MS_GEM_SVG + '<b>' + fmtNum(gems) + '</b>';
    if (elMsClaimAll) {
      elMsClaimAll.disabled = !model.claimables.length;
      elMsClaimAll.classList.toggle('can', model.claimables.length > 0);
      elMsClaimAll.setAttribute('aria-label', model.claimables.length ? ('모두 받기 · 별빛 다이아 ' + fmtNum(gems)) : '모두 받기 · 받을 보상 없음');
    }
    return model;
  }
  function placeMissions() {
    if (!elMs) return;
    const H = window.innerHeight || 0;
    let top = 0;
    if (elShop) top = Math.round(elShop.getBoundingClientRect().top);
    if (!(top > 80)) top = Math.round(H * 0.64);
    const gap = 8;
    elMs.style.setProperty('--ms-bottom', Math.max(6, H - top + gap) + 'px');
    elMs.style.setProperty('--ms-maxh', Math.max(220, top - gap - 6) + 'px');
  }
  function openMissions(tab) {
    if (!elMs || !Missions) return { ok: false, reason: 'nomodal' };
    closeAttend(); closeAch();   // 📅 출석 · 🏆 업적 팝업과 서로 배타 (PREVIEW 2026-12-27)
    if (tab === 'daily' || tab === 'weekly' || tab === 'ach') ms.tab = tab;
    else {
      // 🆕 v2.5 — 탭을 지정하지 않고 열면 '받을 보상이 있는 첫 탭'으로: 배지 N인데 일일 탭이 비어 보이던 혼란 제거
      Missions.refresh();
      ms.tab = Missions.claimables('daily').length ? 'daily' : (Missions.claimables('weekly').length ? 'weekly' : (Missions.claimables('ach').length ? 'ach' : 'daily'));
    }
    if (!ms.open) ms.prevFocus = document.activeElement || null;
    ms.open = true; ms.sig = '';
    Missions.refresh();
    placeMissions();
    elMs.classList.add('on'); elMs.setAttribute('aria-hidden', 'false');
    renderMissions(true);
    if (elMsCard) { elMsCard.classList.remove('pop'); void elMsCard.offsetWidth; elMsCard.classList.add('pop'); }
    refreshHud();
    return { ok: true, tab: ms.tab };
  }
  function closeMissions() {
    if (!elMs || !ms.open) return { ok: false };
    ms.open = false;
    elMs.classList.remove('on'); elMs.setAttribute('aria-hidden', 'true');
    const pf = ms.prevFocus; ms.prevFocus = null;
    if (pf && pf.focus) { try { pf.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
    return { ok: true };
  }
  function setMsTab(tab) {
    if (tab !== 'daily' && tab !== 'weekly' && tab !== 'ach') return ms.tab;
    if (ms.tab === tab) return ms.tab;
    ms.tab = tab; ms.sig = '';
    Missions.refresh();
    renderMissions(true);
    return ms.tab;
  }
  function showMsGain(n) {
    if (!elMsGain || !n) return;
    elMsGain.textContent = '+' + fmtNum(n) + ' 💎';
    elMsGain.classList.remove('show'); void elMsGain.offsetWidth; elMsGain.classList.add('show');
    elMsGain.setAttribute('aria-hidden', 'false');
    clearTimeout(showMsGain.timer);
    showMsGain.timer = setTimeout(function () { elMsGain.classList.remove('show'); elMsGain.setAttribute('aria-hidden', 'true'); }, 1500);
  }
  function onMsClaim(tab, id) {
    if (!Missions) return { ok: false };
    const t = (tab === 'daily' || tab === 'weekly' || tab === 'ach') ? tab : ms.tab;
    const r = Missions.claim(t, id);
    if (!r.ok) { Sound.deny(); return r; }
    showGemGain(r.reward, false);
    showMsGain(r.reward);
    Sound.claim();
    refreshHud();
    return r;
  }
  function onMsClaimAll() {
    if (!Missions) return { ok: false };
    const r = Missions.claimAll(ms.tab);
    if (!r.ok) { Sound.deny(); denyEl(elMsClaimAll); return r; }
    showGemGain(r.gems, false);
    showMsGain(r.gems);
    Sound.claim(); popEl(elMsClaimAll);
    refreshHud();
    return r;
  }
  let msBadgeVer = -1;
  function refreshMissionBadge() {
    if (!Missions || !elMissionBadge) return;
    const v = Missions.version();
    if (msBadgeVer === v) return;
    msBadgeVer = v;
    const n = Missions.badge();
    hudCache.msBadge = n;
    elMissionBadge.hidden = !(n > 0);
    elMissionBadge.textContent = n > 99 ? '99+' : String(n);
    if (elMissionBtn) {
      elMissionBtn.classList.toggle('has', n > 0);
      elMissionBtn.setAttribute('aria-label', n > 0 ? ('일일 미션 · 받을 보상 ' + n + '개') : '일일 미션 · 받을 보상 없음');
    }
    syncMenuDot();   // ≡ 버튼 빨간 점 = 일일 미션 + 📅 출석 + 🏆 업적 수령 가능 합산 (PREVIEW 2026-12-27)
  }
  function missionsChanged() {
    if (psSt.on) { psSt.missionDirty = true; return; }   // 🌙 v2.9 절전 중에는 배지·모달 DOM 갱신 생략 (깨어날 때 missionsTick 으로 따라잡음)
    refreshMissionBadge();
    if (ms.open) renderMissions();
  }
  // 0.5초마다: 날짜·주 리셋 확인 + 최고 스테이지·레벨·치확·무기 등급 등 누적값 반영 + 배지/모달 갱신
  function missionsTick() {
    ensureDungeonDay();      // 🏰 던전 열쇠 KST 자정 리셋 확인
    if (typeof achAttendTick === 'function') achAttendTick();   // 📅 출석 · 🏆 업적 배지/모달 갱신 (PREVIEW 2026-12-27)
    if (typeof refreshShopDot === 'function') refreshShopDot();   // 🆕 v2.5 — 상점 탭 점: 자정 리셋·무료 소환 잔여 반영
    if (typeof refreshGuideBar === 'function') refreshGuideBar();  // 🧭 v2.5 — 초보자 가이드 진행·표시 갱신 (숨김 상태면 즉시 반환)
    if (!Missions) return;
    Missions.refresh();
    refreshMissionBadge();
    if (ms.open) renderMissions();
  }
  if (elMissionBtn) elMissionBtn.addEventListener('click', function () {
    Sound.ui();
    if (ms.open) closeMissions(); else openMissions();   // 🆕 v2.5: 받을 보상이 있는 첫 탭으로 자동 선택
  });
  if (elMsClose) elMsClose.addEventListener('click', function () { Sound.ui(); closeMissions(); });
  if (elMs) elMs.addEventListener('click', function (e) { if (e.target === elMs || (e.target && e.target.classList && e.target.classList.contains('ms-pos'))) closeMissions(); });
  for (const b of elMsTabs) b.addEventListener('click', function () { Sound.ui(); setMsTab(b.dataset.mtab); });
  if (elMsBody) elMsBody.addEventListener('click', function (e) {
    const go = e.target && e.target.closest ? e.target.closest('[data-ms-goach]') : null;
    if (go) { Sound.ui(); openAch(); return; }   // ≡ → 🏆 업적 팝업으로 바로 이동 (openAch 가 미션 모달 닫기 처리)
    const b = e.target && e.target.closest ? e.target.closest('[data-msid]') : null;
    if (!b || b.disabled) return;
    onMsClaim(ms.tab, b.dataset.msid);
  });
  if (elMsClaimAll) elMsClaimAll.addEventListener('click', function () { if (!elMsClaimAll.disabled) onMsClaimAll(); });

  // ══════════════ 🏰 일일 던전 4종 (PREVIEW 2026-12-25) — 황금 금고 · 별빛 광산 · 보스 러시 · ✨ 별빛 가루 성소 ══════════════
  //  · 하루 무료 열쇠 2/2 (던전별) · KST 자정 자동 리셋 · v2.dungeon 한 키에 안전 저장(기존 v2.* 키 불변)
  //  · 클리어 최고 기록(최고 처치/단계/보스 Lv/최고 구간)은 유지되고 [소탕]으로 열쇠 1개 → 최고 기록 보상 즉시 지급
  //  · ✨ 별빛 가루 성소(dust) — 60초 죽지 않는 보스 오래치기 · 무한 구간 게이지 ×1,×2,×3… · 보상 = 기본+구간 돌파+누적 딜 비례
  //      · 0~20s ☀️ 태양 → 20~40s 🌙 달 → 40~60s ⭐ 별 · 등장 컷신(WARNING! + 클로즈업 3.14s) 동안 60.0초 타이머 완전 정지
  //      · 열쇠는 '시간 종료' 시에만 1 차감 — [나가기] 포기 시 열쇠·재화 소모 0 + 메인 100% 복원
  //  · 광고 +1회 버튼은 상점의 광고 훅과 같은 스타일로 '연동 예정' 안내만 (지급 없음 · window.V2AD.ready = false)
  //  · 진행 중 던전은 저장하지 않는다 — 새로고침해도 메인 스테이지 저장값은 던전 입장 전 그대로
  // ══════════════ 🏰 일일 던전 4종 (v3.6 — 차원문 허브 + 4테마 풀스크린 입장 화면 + 무제한 층수 + 성소 레이드) ══════════════
  //  · 하루 무료 열쇠 2/2 (던전별) · KST 자정 자동 리셋 · v2.dungeon 한 키(JSON)에 안전 저장 (신규 저장 키 0 · 기존 v2.* 67키 불변)
  //  · 허브(#dgHub): hub_portals.webp 풀스크린 · 4사분면 탭 → 입장 화면(#dgEntry) · 상단 [스토리] 세계관 팝업 · [✕] 닫기
  //  · 황금 금고 · 별빛 광산(gem) · 보스 러시(boss) — 무제한 층수 ◀ N층 ▶ (1 ~ 최고 클리어층+1) · 1층 보상 = 기존 라이브 기본 보상 그대로
  //      · 골드: 층당 보상 ×1.40 · 적 HP ×1.25 · 60마리 처치 = 층 클리어
  //      · 광산·보스: 다이아 ×floor^0.55 (완만) · 적 HP ×1.12^(층-1) · 광산 10단계 / 보스 20체 올클리어 = 층 클리어
  //  · 별빛 가루 성소(dust) — 60초 레이드 · 최고 피해량 기록(bestDmg.dust) · 기존 성소 메커니즘 100% 유지
  //  · [소탕]: 열쇠 1개 → 최고 클리어 층(성소는 최고 피해량 기록) 보상 즉시 1회 지급 + 토스트
  //  · 진행 중 던전은 저장하지 않는다 — 새로고침해도 메인 스테이지 저장값은 던전 입장 전 그대로
  const DGN_UI = {
    gold: { key: 'gold', name: '황금 금고', short: '골드', floorKey: 'gold', bg: 'assets/dungeon/bg_gold.webp', ico: '👑', theme: 'temple', themeIdx: 3, dur: 30,
            sub: '30초 · 황금 웨이브 → 대량 골드' },
    gem:  { key: 'gem', name: '별빛 광산', short: '다이아', floorKey: 'mine', bg: 'assets/dungeon/bg_mine.webp', ico: '💎', theme: 'snow', themeIdx: 1, dur: 30,
            sub: '30초 · 광물 보스 격파 → 별빛 다이아' },
    boss: { key: 'boss', name: '보스 러시', short: '보스', floorKey: 'boss', bg: 'assets/dungeon/bg_boss.webp', ico: '👹', theme: 'volcano', themeIdx: 2, dur: 45,
            sub: '45초 · 연속 보스 격파 → 골드+💎+대량 EXP' },
    dust: { key: 'dust', name: '별빛 가루 성소', short: '가루', floorKey: null, bg: 'assets/dungeon/bg_shrine.webp', ico: '✨', icoImg: true, theme: 'temple', themeIdx: 3, dur: 60,
            sub: '60초 · 보스 오래치기 → ✨ 별빛 가루' },
  };
  const DGN_ORDER = ['gold', 'gem', 'boss', 'dust'];
  const DGN_FLOOR_KEYS = ['gold', 'mine', 'boss'];
  const DGN_FLOOR_KEY = { gold: 'gold', gem: 'mine', boss: 'boss' };
  const DGN_STORY = [
    { cls: 'gold', name: '황금 금고', txt: '용사들의 연금이 잠든 금고. 수호자들은 지금도 이자를 세느라 바쁘다.' },
    { cls: 'mine', name: '별빛 광산', txt: '별이 떨어진 자리에 솟은 수정 광산. 삽 대신 기도로 캐는 곳.' },
    { cls: 'boss', name: '보스 러시', txt: '전설의 보스들 동창회. 1번부터 순서대로 나와서 한 번에 맞는다.' },
    { cls: 'dust', name: '별빛 가루 성소', txt: '60초 동안 쉬지 않고 때리는 단련장. 수호 골렘은 앉아 있어도 체력이 넘친다.' },
  ];
  const DGN_SWEEP_PARTS = [];
  // ✨ 별빛 가루 유리병 픽셀 아이콘 (data/pack_equip.js DUST data URL · 새 파일 0)
  const DUST_ICON = (window.V2PackEquip && window.V2PackEquip.DUST) || '';
  function dustImg(cls) { return '<img class="dust-bottle' + (cls ? ' ' + cls : '') + '" data-dust-ico alt="" aria-hidden="true">'; }
  function setDustIcons(root) {
    if (!DUST_ICON) return;
    const host = root || document;
    const list = host.querySelectorAll ? host.querySelectorAll('img[data-dust-ico]') : [];
    for (let i = 0; i < list.length; i++) if (list[i].getAttribute('src') !== DUST_ICON) list[i].src = DUST_ICON;
  }
  window.V2AD = { ready: false };   // 광고 훅 예약 — 지금은 입장권 지급 없음
  let dgDateOverride = null;        // 검증용 날짜 오버라이드 (자정 리셋 실측) — 평소 null
  function kstTodayStr() {
    if (dgDateOverride) return dgDateOverride;
    const d = new Date(Date.now() + 9 * 3600 * 1000);
    const p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
  }
  function loadDungeonSave() {
    const out = { date: '', keys: {}, best: {}, bestFloor: { gold: 0, mine: 0, boss: 0 }, selFloor: { gold: 1, mine: 1, boss: 1 }, bestDmg: { dust: 0 } };
    for (const k of DGN_ORDER) { out.keys[k] = 2; out.best[k] = 0; }
    try {
      const raw = lsGet(K.dungeon);
      if (raw) {
        const o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          out.date = typeof o.date === 'string' ? o.date : '';
          for (const k of DGN_ORDER) {
            const kk = o.keys ? parseInt(o.keys[k], 10) : NaN;
            out.keys[k] = isNaN(kk) ? 2 : Math.max(0, Math.min(99, kk));
            const bb = o.best ? parseInt(o.best[k], 10) : NaN;
            out.best[k] = isNaN(bb) ? 0 : Math.max(0, bb);
          }
          // 🆕 v3.6 — 기존 세이브에 bestFloor/selFloor/bestDmg 가 없으면 기본값(bestFloor 0 · selFloor 1 · bestDmg 0) 으로 안전 마이그레이션
          //   · 기존 date·keys·best(처치/단계/보스 Lv/구간) 는 한 글자도 바꾸지 않는다 (기록·열쇠·자정 리셋 손실 0)
          for (const fk of DGN_FLOOR_KEYS) {
            const bf = o.bestFloor ? parseInt(o.bestFloor[fk], 10) : NaN;
            out.bestFloor[fk] = isNaN(bf) || bf < 0 ? 0 : Math.min(9999, bf);
            const sf = o.selFloor ? parseInt(o.selFloor[fk], 10) : NaN;
            out.selFloor[fk] = isNaN(sf) || sf < 1 ? 1 : Math.min(9999, sf);
          }
          const bd = o.bestDmg ? parseInt(o.bestDmg.dust, 10) : NaN;
          out.bestDmg.dust = isNaN(bd) || bd < 0 ? 0 : bd;
        }
      }
    } catch (e) { /* 깨진 저장은 기본 2/2 로 시작 */ }
    return out;
  }
  const dg = loadDungeonSave();
  dgnBadgeReady = true;   // 🏰 이제 refreshDgnBtn 이 dg/DGN_ORDER 를 읽어도 된다
  function saveDungeon() {
    try { localStorage.setItem(K.dungeon, JSON.stringify({ date: dg.date, keys: dg.keys, best: dg.best, bestFloor: dg.bestFloor, selFloor: dg.selFloor, bestDmg: dg.bestDmg })); } catch (e) { /* noop */ }
  }
  function ensureDungeonDay() {
    const t = kstTodayStr();
    if (dg.date === t) return false;
    dg.date = t;
    for (const k of DGN_ORDER) dg.keys[k] = 2;   // KST 자정 리셋 — 던전별 무료 열쇠 2/2 (최고 기록·층수는 유지)
    saveDungeon();
    if (dgnModalOpen) refreshDungeonView();
    return true;
  }

  let dgHudSig = '';
  let dgResultOpen = false;
  let dgPausePrev = false;
  let dgLastRes = null;

  // ════════════════════════════════════════════════════════════════════
  //  🏰✨ v3.6 — 풀스크린 던전 허브(#dgHub) · 테마 입장 화면(#dgEntry) · 스토리 팝업(#dgStory)
  //   · #dgnModal 이 .on 이면 프레임 루프의 modalOpen 규칙([id$="Modal"].on)으로 전투·보스 30초·던전 타이머가 그대로 정지
  //   · 허브: 4사분면(.hub-q) 탭 → 입장 화면 · 상단 [스토리] · [✕] 닫기 · Escape: 스토리 → 허브 → 닫기 순서로 되돌아간다
  //   · 입장 화면: ← 뒤로(허브 복귀) · 열쇠 X/2 · ◀ N층 ▶ · [소탕] · [입장/레이드 도전]
  //   · 입장권 데이터는 dg.keys 그대로 — 열쇠 차감·자정 리셋 로직은 기존과 동일
  // ════════════════════════════════════════════════════════════════════
  let dgnModalOpen = false;
  let dgnBtnSig = '';
  let dgnScreen = 'hub';          // 'hub' | 'entry'
  let dgnEntryKind = null;
  let dgStoryOn = false;
  let dgEntrySig = '';
  function dgnFreeKeys() { let n = 0; for (const k of DGN_ORDER) n += (dg.keys[k] | 0); return n; }
  function refreshDgnBtn() {
    if (!elDgnBtn || !dgnBadgeReady) return;
    const n = dgnFreeKeys();
    const sig = n + (dgnModalOpen ? '|m' : '');
    if (dgnBtnSig === sig) return;
    dgnBtnSig = sig;
    if (elDgnBtnBadge) { elDgnBtnBadge.hidden = n <= 0; elDgnBtnBadge.textContent = n > 9 ? '9+' : String(n); }
    elDgnBtn.classList.toggle('has', n > 0);
    elDgnBtn.classList.toggle('empty', n <= 0);
    elDgnBtn.setAttribute('aria-label', n > 0 ? ('월드맵 열기 · 오늘 남은 무료 입장권 ' + n + '장') : '월드맵 열기 · 오늘 남은 무료 입장권 없음 (매일 자정에 2장씩 리셋)');
  }
  function openDungeonModal(opts) {
    if (!elDgnModal) return false;
    closeMenu(); closeSettings(); closeNotice(); closeMail(); closeAdScroll();
    try { if (ms && ms.open) closeMissions(); } catch (e) { /* noop */ }
    ensureDungeonDay();
    const was = dgnModalOpen;
    dgnModalOpen = true;
    document.body.classList.add('dgnm-open');
    elDgnModal.classList.add('on');
    elDgnModal.setAttribute('aria-hidden', 'false');
    dgHudSig = ''; dgEntrySig = '';
    if (dgStoryOn) closeStory(true);
    showHub(true);
    refreshDgnBtn();
    if (!was) {
      if (!(opts && opts.silent)) { try { Sound.ui(); } catch (e) { /* noop */ } }
      if (elDgHub) { elDgHub.classList.remove('in'); void elDgHub.offsetWidth; elDgHub.classList.add('in'); }
    }
    return true;
  }
  function closeDungeonModal(quiet) {
    if (!elDgnModal || !dgnModalOpen) return false;
    if (dgStoryOn) closeStory(true);
    dgnModalOpen = false;
    dgnScreen = 'hub'; dgnEntryKind = null;
    elDgnModal.classList.remove('on');
    elDgnModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('dgnm-open');
    refreshDgnBtn();
    if (!quiet) { try { Sound.ui(); } catch (e) { /* noop */ } }
    return true;
  }
  function dgnModalOpenNow() { return !!dgnModalOpen && !!elDgnModal && elDgnModal.classList.contains('on'); }
  function dgnEscape() {
    if (dgStoryOn) { closeStory(); return 'story'; }
    if (dgnScreen === 'entry') { showHub(); try { Sound.ui(); } catch (e) { /* noop */ } return 'entry'; }
    closeDungeonModal(true);
    return 'modal';
  }
  function openStory() {
    if (!elDgStory) return false;
    dgStoryOn = true;
    elDgStory.hidden = false;
    elDgStory.setAttribute('aria-hidden', 'false');
    elDgStory.classList.add('on');
    try { Sound.ui(); } catch (e) { /* noop */ }
    return true;
  }
  function closeStory(quiet) {
    if (!elDgStory || !dgStoryOn) return false;
    dgStoryOn = false;
    elDgStory.classList.remove('on');
    elDgStory.setAttribute('aria-hidden', 'true');
    elDgStory.hidden = true;
    if (!quiet) { try { Sound.ui(); } catch (e) { /* noop */ } }
    return true;
  }
  function showHub(rise) {
    dgnScreen = 'hub'; dgnEntryKind = null;
    if (elDgEntry) elDgEntry.hidden = true;
    if (elDgHub) { elDgHub.hidden = false; if (rise) { elDgHub.classList.remove('in'); void elDgHub.offsetWidth; elDgHub.classList.add('in'); } }
    refreshHub();
    return dgnScreen;
  }
  function openDungeonEntry(kind) {
    const ck = DGN_UI[kind]; if (!ck) return false;
    if (S.dungeon && S.dungeon.on) { try { Sound.deny(); } catch (e) { /* noop */ } showShopToast('던전 진행 중에는 입장 화면을 열 수 없어요'); return false; }
    ensureDungeonDay();
    dgnScreen = 'entry'; dgnEntryKind = kind; dgEntrySig = '';
    if (dgStoryOn) closeStory(true);
    if (elDgHub) elDgHub.hidden = true;
    if (elDgEntry) {
      elDgEntry.hidden = false; elDgEntry.dataset.kind = kind;
      elDgEntry.classList.remove('in'); void elDgEntry.offsetWidth; elDgEntry.classList.add('in');
    }
    refreshEntry(true);
    try { Sound.ui(); } catch (e) { /* noop */ }
    return true;
  }
  function refreshHub() {
    for (let i = 0; i < dgHubQs.length; i++) {
      const b = dgHubQs[i], k = b.dataset.kind, ck = DGN_UI[k];
      if (!ck) continue;
      const n = dg.keys[k] | 0;
      const sub = b.querySelector('.hub-sub');
      if (sub) sub.textContent = '열쇠 ' + n + '/2 · ' + ck.short;
      b.classList.toggle('zero', n <= 0);
      b.setAttribute('aria-label', ck.name + ' 입장 화면 열기 · 오늘 남은 열쇠 ' + n + '개');
    }
  }
  // 층수 밸런스 — combat.DUNGEON.floor 설정을 그대로 읽는다 (1층 = 기존 라이브 기본 보상)
  function dgnQuota() { const F = combat.DUNGEON.floor || {}; return F.quota || 60; }
  function dgnFloorMax(kind) { return Math.max(1, (dg.bestFloor[DGN_FLOOR_KEY[kind]] | 0) + 1); }
  function dgnSelFloor(kind) {
    const fk = DGN_FLOOR_KEY[kind];
    const mx = dgnFloorMax(kind);
    let s = dg.selFloor[fk] | 0;
    if (!(s >= 1)) s = 1;
    if (s > mx) s = mx;
    dg.selFloor[fk] = s;
    return s;
  }
  function dgnFloorReward(kind, floor) {
    // 층 1회 클리어(= 목표 달성) 보상 — 1층은 기존 라이브 기본 보상과 동일 (황금 60마리 · 광산 3단계 · 보스 5체)
    const F = combat.DUNGEON.floor || {};
    floor = Math.max(1, floor | 0 || 1);
    if (kind === 'gold') return combat.dungeonReward('gold', { kills: dgnQuota(), floor: floor });
    if (kind === 'gem') return combat.dungeonReward('gem', { stages: F.gemClear || 3, floor: floor });
    if (kind === 'boss') return combat.dungeonReward('boss', { lv: F.bossClear || 5, floor: floor });
    return { gold: 0, gems: 0, exp: 0, dust: 0 };
  }
  function dgnBig(v) { const n = +v; return isFinite(n) && n > 0 ? Math.floor(n) : 0; }
  function dgnRewardLine(kind, floor) {
    const r = dgnFloorReward(kind, floor);
    return kind === 'gold' ? ('보상 · 골드 +' + fmtNum(r.gold)) : ('보상 · 다이아 +' + fmtNum(r.gems));
  }
  function dgnSweepReady(kind) {
    if ((dg.keys[kind] | 0) <= 0) return false;
    if (kind === 'dust') return (dgnBig(dg.bestDmg.dust)) > 0;
    return (dg.bestFloor[DGN_FLOOR_KEY[kind]] | 0) >= 1;
  }
  function refreshEntry(force) {
    if (dgnScreen !== 'entry' || !dgnEntryKind) return;
    const kind = dgnEntryKind, ck = DGN_UI[kind];
    const keys = dg.keys[kind] | 0;
    const isDust = kind === 'dust';
    const fl = isDust ? 1 : dgnSelFloor(kind);
    const r = isDust ? null : dgnFloorReward(kind, fl);
    const sig = [kind, keys, fl, isDust ? (dgnBig(dg.bestDmg.dust)) : (r.gold + '|' + r.gems), isDust ? '' : dgnFloorMax(kind)].join('|');
    if (!force && sig === dgEntrySig) return;
    dgEntrySig = sig;
    if (elDgEntry) { elDgEntry.dataset.kind = kind; elDgEntry.dataset.floor = String(fl); }
    if (elDgEntryBg) { const want = ck.bg; if (elDgEntryBg.getAttribute('src') !== want) elDgEntryBg.setAttribute('src', want); }
    if (elDgEntryTitle) elDgEntryTitle.textContent = ck.name;
    if (elDgRaidBadge) elDgRaidBadge.hidden = !isDust;
    if (elDgEntryKeys) elDgEntryKeys.textContent = '열쇠 ' + keys + '/2';
    if (elDgFloorBox) elDgFloorBox.hidden = isDust;
    if (elDgRaidBox) elDgRaidBox.hidden = !isDust;
    if (elDgGo) {
      elDgGo.textContent = isDust ? '레이드 도전' : '입장';
      elDgGo.classList.toggle('off', keys <= 0);
      elDgGo.setAttribute('aria-disabled', keys <= 0 ? 'true' : 'false');
      elDgGo.setAttribute('aria-label', isDust ? ('별빛 가루 성소 레이드 도전 · 열쇠 ' + keys + '개 남음') : (ck.name + ' ' + fl + '층 입장 · 열쇠 ' + keys + '개 남음'));
    }
    if (isDust) {
      const bd = dgnBig(dg.bestDmg.dust);
      if (elDgRaidBest) { elDgRaidBest.textContent = bd > 0 ? fmtNum(bd) : '기록 없음'; elDgRaidBest.classList.toggle('none', bd <= 0); }
    } else {
      const mx = dgnFloorMax(kind);
      if (elDgFloorNum) elDgFloorNum.textContent = fl + '층';
      if (elDgFloorPrev) { const off = fl <= 1; elDgFloorPrev.classList.toggle('off', off); elDgFloorPrev.setAttribute('aria-disabled', off ? 'true' : 'false'); elDgFloorPrev.setAttribute('aria-label', off ? '이전 층 · 1층이 최저 층' : ('이전 층 · ' + (fl - 1) + '층')); }
      if (elDgFloorNext) { const off = fl >= mx; elDgFloorNext.classList.toggle('off', off); elDgFloorNext.setAttribute('aria-disabled', off ? 'true' : 'false'); elDgFloorNext.setAttribute('aria-label', off ? ('다음 층 · ' + mx + '층이 최고 층') : ('다음 층 · ' + (fl + 1) + '층')); }
      if (elDgReward) elDgReward.textContent = kind === 'gold' ? ('보상 · 골드 +' + fmtNum(r.gold)) : ('보상 · 다이아 +' + fmtNum(r.gems));
    }
    if (elDgSweep) {
      const ok = dgnSweepReady(kind);
      elDgSweep.classList.toggle('off', !ok);
      elDgSweep.setAttribute('aria-disabled', ok ? 'false' : 'true');
      elDgSweep.setAttribute('aria-label', ck.name + ' 소탕 · 열쇠 1개로 ' + (isDust ? '최고 피해량 기록 보상' : '최고 클리어 층 보상') + ' 즉시 획득' + (ok ? '' : ' · 기록 또는 열쇠 없음'));
    }
  }
  function dgnStepFloor(d) {
    if (dgnScreen !== 'entry' || !dgnEntryKind || dgnEntryKind === 'dust') return 0;
    const kind = dgnEntryKind, fk = DGN_FLOOR_KEY[kind];
    const cur = dgnSelFloor(kind), mx = dgnFloorMax(kind);
    const nx = Math.max(1, Math.min(mx, cur + d));
    if (nx === cur) { try { Sound.deny(); } catch (e) { /* noop */ } return cur; }
    dg.selFloor[fk] = nx;
    dg.date = kstTodayStr();
    saveDungeon();
    dgEntrySig = '';
    refreshEntry(true);
    try { Sound.ui(); } catch (e) { /* noop */ }
    return nx;
  }
  function dgnBestLabel(kind, n) {
    if (kind === 'gold') return '최고 ' + fmtNum(n) + '마리';
    if (kind === 'gem') return '최고 ' + n + '단계';
    if (kind === 'dust') return '최고 구간 ×' + n;
    return '최고 ' + fmtNum(n) + '층';   // 👹 v3.7 보스 러시 최고 기록 = 도달 층
  }
  function dgnStageText(D) {
    if (D.kind === 'gold') return '처치 ' + fmtNum(D.kills) + '마리';
    if (D.kind === 'gem') return D.stage + '단계 도전 · 격파 ' + D.bosses;
    if (D.kind === 'dust') return '구간 ×' + D.phase + ' · 누적 딜 ' + fmtNum(Math.round(D.dmg));
    return '보스 Lv.' + (D.floor | 0 || 1) + ' 도전 · 격파 ' + D.bosses + (D.kind === 'boss' ? ' · 연속 등반' : '');
  }
  function refreshDungeonFight() { /* v3.6 — 전투 중에는 입장 화면이 닫히므로 별도 진행 패널 없음 (#dungeonHud 가 담당) */ }
  function refreshDungeonView() {
    const on = !!(S.dungeon && S.dungeon.on);
    if (elDgh) elDgh.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (!on && elDghSub) elDghSub.hidden = true;
    if (!on && elDghHp) elDghHp.hidden = true;
    if (!on && elDghElem) { elDghElem.hidden = true; delete elDghElem.dataset.elem; }
    if (dgnModalOpen) {
      if (dgnScreen === 'entry') refreshEntry(true); else refreshHub();
    }
    if (typeof placeShop === 'function') placeShop();
  }
  // 매 프레임(refreshHud) — 던전 중일 때만 상단 바(제목 · 남은 시간 게이지)를 갱신 (변경 시에만 DOM)
  function refreshDungeonHud() {
    const D = S.dungeon;
    if (!D || !D.on) return;
    const ck = DGN_UI[D.kind];
    const left = Math.max(0, D.dur - D.t);
    const dustOn = D.kind === 'dust';
    const bd = dustOn ? combat.dustBreakdown(D.phase, D.dmg, D.avgHit) : null;
    // ☀️🌙⭐ 성소 골렘 현재 속성 (20초마다 태양 → 달 → 별) — HUD 속성 아이콘 즉시 교체
    const dustElem = dustOn ? ((S.monsters[0] && S.monsters[0].elem) || (combat.DUNGEON.dust.golems[Math.max(0, Math.min(2, D.morph | 0))] || {}).elem || null) : null;
    const dustMon = dustOn ? (S.monsters[0] || null) : null;
    const dustHpPct = (dustMon && dustMon.maxHp > 0) ? Math.max(0, Math.min(100, Math.round((dustMon.hp / dustMon.maxHp) * 1000) / 10)) : null;
    const floorN = D.floor | 0 || 1;
    const sig = D.kind + '|' + left.toFixed(1) + '|' + D.kills + '|' + D.bosses + '|' + D.stage + '|' + floorN + (dustOn ? ('|' + D.phase + '|' + bd.total + '|' + Math.round(D.dmg) + '|' + (D.morph | 0) + '|' + dustElem + '|' + (dustMon ? dustMon.name : '') + '|' + (dustHpPct == null ? '' : dustHpPct)) : '');
    if (dgHudSig !== sig) {
      dgHudSig = sig;
      if (elDgh) { elDgh.dataset.kind = D.kind; elDgh.classList.toggle('urgent', left <= 5); }
      if (elDghIco) { if (ck.icoImg) { if (!elDghIco.querySelector('img')) elDghIco.innerHTML = dustImg(); setDustIcons(elDghIco); } else elDghIco.textContent = ck.ico; }
      if (elDghElem) {
        const esrc = dustElem ? (ELEM_ICONS[dustElem] || '') : '';
        if (esrc) { if (elDghElem.getAttribute('src') !== esrc) elDghElem.src = esrc; elDghElem.hidden = false; elDghElem.dataset.elem = dustElem; elDghElem.alt = (ELEM.NAME[dustElem] || '') + ' 속성'; }
        else { elDghElem.hidden = true; elDghElem.removeAttribute('src'); delete elDghElem.dataset.elem; elDghElem.alt = ''; }
      }
      // 🏰 v3.6 — HUD 제목: 층수 던전은 '황금 금고 3층' · 성소는 '성소 레이드' (골렘 이름은 둘째 줄에)
      if (elDghTitle) elDghTitle.textContent = dustOn ? '성소 레이드' : (ck.name + ' ' + floorN + '층');
      if (elDghStage) {
        if (dustOn) {
          const gl = (combat.DUNGEON.dust.golems[Math.max(0, Math.min(combat.DUNGEON.dust.golems.length - 1, D.morph | 0))] || {});
          elDghStage.textContent = (gl.name || '수호 골렘') + ' · 구간 ×' + D.phase;
        } else elDghStage.textContent = dgnStageText(D);
      }
      if (elDghHp) elDghHp.hidden = !dustOn;
      if (elDghHpFill) elDghHpFill.style.width = (dustOn && dustHpPct != null) ? dustHpPct + '%' : '100%';
      if (elDghHp && dustOn) elDghHp.setAttribute('aria-label', '골렘 체력 ' + Math.round(dustHpPct || 0) + '%');
      if (elDghSub) {
        elDghSub.hidden = !dustOn;
        if (dustOn) {
          elDghSub.innerHTML = '<span class="dgh-k">누적 딜</span><b class="dgh-v">' + fmtNum(Math.round(D.dmg)) + '</b><i class="dgh-dot">·</i><span class="dgh-k">예상</span>' + dustImg('xs') + '<b class="dgh-v gold">+' + fmtNum(bd.total) + '</b>'
            + (dustHpPct != null ? '<span class="dgh-hp-t"><em>HP</em><b>' + Math.round(dustHpPct) + '%</b></span>' : '');
          setDustIcons(elDghSub);
        }
      }
      if (elDghTime) elDghTime.textContent = left.toFixed(1) + '초';
      if (elDghFill) elDghFill.style.width = Math.max(0, Math.min(100, (left / D.dur) * 100)).toFixed(1) + '%';
    }
  }

  // 입장 — 열쇠 1개 소모(입장 시점 · 성소는 시간 종료 시) · 메인 스테이지 진행도/몬스터는 combat 스냅샷으로 100% 복원
  function enterDungeonFromUi(kind, opts) {
    const ck = DGN_UI[kind];
    if (!ck) return { ok: false, reason: 'kind' };
    ensureDungeonDay();
    if (S.dungeon && S.dungeon.on) {
      Sound.deny(); showShopToast('이미 던전 진행 중이에요 · [나가기] 후 다시 도전!');
      return { ok: false, reason: 'active' };
    }
    if (dgResultOpen) return { ok: false, reason: 'result' };
    if ((dg.keys[kind] | 0) <= 0) {
      Sound.deny();
      if (elDgGo) denyEl(elDgGo);
      showShopToast('오늘 열쇠를 다 썼어요 · 매일 자정(KST)에 2개로 리셋!');
      dgEntrySig = ''; refreshEntry(true);
      return { ok: false, reason: 'key', keys: 0 };
    }
    // 메인 스테이지 클리어 리본 연출 중이면 먼저 정산(다음 스테이지로) 후 입장 — 메인 진행 손실 0
    if (S.phase === 'clear') {
      skipClearAnim();
      const evs = combat.update(0);
      for (let i = 0; i < evs.length; i++) handleCombatEvent(evs[i]);
    }
    const isDust = kind === 'dust';
    const eopts = {};
    if (opts) for (const k in opts) eopts[k] = opts[k];
    let fl = 1;
    if (!isDust) {
      const fk = DGN_FLOOR_KEY[kind];
      const mx = dgnFloorMax(kind);
      fl = (opts && opts.floor != null) ? (opts.floor | 0) : dgnSelFloor(kind);
      if (!(fl >= 1)) fl = 1;
      if (fl > mx) fl = mx;
      dg.selFloor[fk] = fl;
      eopts.floor = fl;
    }
    const consumeAtEnter = !isDust;   // ✨ 별빛 가루 성소는 '시간 종료' 시에만 차감 — 입장 시에는 그대로
    if (consumeAtEnter) { dg.keys[kind] -= 1; dg.date = kstTodayStr(); saveDungeon(); }
    const r = combat.enterDungeon(kind, eopts);
    if (!r.ok) { if (consumeAtEnter) { dg.keys[kind] += 1; saveDungeon(); } return r; }
    // ✨ 별빛 가루 성소 — 등장 연출 WARNING! 경고 띠 (보스 글리프·이름 병기) · 연출 종료(golemArrive) 때 숨김
    if (isDust) {
      const dc = (combat.DUNGEON && combat.DUNGEON.dust && combat.DUNGEON.dust.cine) || {};
      const G0 = (combat.DUNGEON && combat.DUNGEON.dust && combat.DUNGEON.dust.golems) || [];
      const gl0 = (opts && opts.morph != null) ? G0[Math.max(0, Math.min(G0.length - 1, opts.morph | 0))] : null;
      showGolemWarn({ glyph: gl0 ? gl0.glyph : (dc.glyph || '☀️'), name: gl0 ? gl0.name : (dc.name || '태양의 별빛 수호자') });
      Sound.boss();
    } else hideGolemWarn();
    S.themeOverride = ck.themeIdx;
    document.body.classList.add('in-dungeon');
    document.body.dataset.dungeon = kind;
    document.body.dataset.theme = ck.theme;
    Sound.setTheme(ck.theme);
    Sound.stageUp();
    hideClearRibbon();
    if (elThemeBanner) { elThemeBanner.classList.remove('show'); elThemeBanner.setAttribute('aria-hidden', 'true'); }
    renderer.clearFx();
    hudCache.bossOn = undefined; hudCache.bossId = undefined; hudCache.bossPct = undefined;
    dgHudSig = '';
    refreshDungeonView();
    if (dgnModalOpen) closeDungeonModal(true);   // 입장 성공 = 입장 화면(모달)을 닫고 전투 화면으로 (열린 채면 일시정지라 진행 0)
    refreshHud();
    return { ok: true, keys: dg.keys[kind], floor: fl, dungeon: combat.dungeonState() };
  }
  // [나가기] — 즉시 종료. 그때까지 쌓인 보상은 1회만 정산하고 메인 전장으로 복귀
  function quitDungeon() {
    if (!S.dungeon || !S.dungeon.on) return null;
    const res = combat.endDungeon('quit');
    if (!res) return null;
    Sound.deny();
    finishDungeonUi(res);
    return res;
  }
  // 던전 종료(시간 종료 · 클리어 · 중도 종료 · 💀 HP 0 쓰러짐) — combat 이 이미 메인 상태 복원 + 보상 1회 지급 완료
  function finishDungeonUi(res) {
    hideGolemWarn();
    if (elDeathVeil) elDeathVeil.classList.remove('on');   // 던전에서 쓰러진 뒤 결과 창 — 사망 비네트 해제
    const isDust = res.kind === 'dust';
    const quit = res.reason === 'quit';
    const perfN = res.kind === 'gold' ? res.kills : (res.kind === 'gem' ? res.stages : (isDust ? res.phases : (res.reachedFloor | 0)));   // 👹 v3.7 보스 러시 = 도달 층
    let newBest = false;
    if (isDust) {
      if (!quit) {
        // ✨ 시간 종료일 때만 열쇠 1 차감 + 정산 · 포기(quit)는 열쇠·재화 소모 0 · 기록도 그대로
        dg.keys.dust = Math.max(0, (dg.keys.dust | 0) - 1);
        if (perfN > (dg.best.dust | 0)) { dg.best.dust = perfN; newBest = true; }
        if (dgnBig(res.dmg) > dgnBig(dg.bestDmg.dust)) dg.bestDmg.dust = dgnBig(res.dmg);   // 🆕 최고 피해량 기록 (큰 수 비트연산 금지)
      }
    } else if (perfN > (dg.best[res.kind] | 0)) { dg.best[res.kind] = perfN; newBest = true; }
    // 🆕 v3.6 — 층 클리어 갱신 + 다음 층 해금 (포기·실패·쓰러짐은 해금 없음)
    let newFloor = false, bestFloor = 0, unlockFloor = 0;
    if (!isDust) {
      const fk = DGN_FLOOR_KEY[res.kind];
      bestFloor = dg.bestFloor[fk] | 0;
      const fl = res.floor | 0 || 1;
      if (res.kind === 'boss') {
        // 👹 v3.7 — 보스 러시: 처치한 층은 이벤트에서 이미 bestFloor 에 즉시 반영 · 결과의 도달 층으로 한 번 더 보정
        //   · selFloor.boss = 도달한 최고 다음 층(= 최고 기록 + 1)으로 맞춰 다음 입장 화면이 자연스럽게 이어져요
        const rf = res.reachedFloor | 0;
        if (rf > bestFloor) { bestFloor = Math.min(9999, rf); dg.bestFloor.boss = bestFloor; newFloor = true; }
        else if (rf > 0 && newBest) newFloor = true;   // 이벤트에서 bestFloor 를 즉시 올렸어도 이번 판이 신기록이면 신기록 표시
        dg.selFloor[fk] = Math.min(9999, bestFloor + 1);
        unlockFloor = bestFloor + 1;
      } else {
        if (!quit && res.reason === 'clear' && fl > bestFloor) { bestFloor = fl; dg.bestFloor[fk] = bestFloor; newFloor = true; }
        if (dg.selFloor[fk] > bestFloor + 1) dg.selFloor[fk] = bestFloor + 1;
        if (newFloor) dg.selFloor[fk] = Math.min(9999, bestFloor + 1);   // 해금된 다음 층을 다음 입장 화면에 미리 선택
        unlockFloor = bestFloor + 1;
      }
    }
    dg.date = kstTodayStr();
    saveDungeon();
    // 메인 전장 복귀 — 테마·배경·보스 HUD 갱신
    document.body.classList.remove('in-dungeon');
    delete document.body.dataset.dungeon;
    S.themeOverride = null;
    const th = window.V2Renderer.THEMES[window.V2Renderer.themeIndexForStage(S.stage)];
    document.body.dataset.theme = th.key;
    Sound.setTheme(th.key);
    renderer.clearFx();
    hudCache.bossOn = undefined; hudCache.bossId = undefined; hudCache.bossPct = undefined;
    dgHudSig = '';
    refreshDungeonView();
    saveProgress();
    refreshHud();
    showDungeonResult(res, newBest, { newFloor: newFloor, bestFloor: bestFloor, unlockFloor: unlockFloor });
    return { newBest: newBest, best: dg.best[res.kind] | 0, newFloor: newFloor, bestFloor: bestFloor, unlockFloor: unlockFloor };
  }
  function onDungeonEnd(res) {
    if (!res) return;
    // 시간 종료 = 실패음(deny) · 클리어 = 상승 팡파레(levelUp) → 결과 팝업의 claim 음은 showDungeonResult 가 낸다
    if (res.reason === 'clear' || (res.kind === 'boss' && (res.reachedFloor | 0) > 0)) Sound.levelUp(); else Sound.deny();   // 👹 v3.7 보스 러시는 한 층이라도 오르면 상승음
    finishDungeonUi(res);
  }
  function showDungeonResult(res, newBest, floorInfo) {
    if (!elDgRes) return;
    const ck = DGN_UI[res.kind];
    const isDust = res.kind === 'dust';
    const quit = res.reason === 'quit';
    const fi = floorInfo || {};
    dgLastRes = res;
    elDgResCard.className = 'dgr-card ' + res.kind;
    const death = res.reason === 'death';   // HP 0 쓰러져 던전 실패
    const bossRush = res.kind === 'boss';   // 👹 v3.7 — 보스 러시는 처치할 때마다 층이 오르는 연속 등반
    const reached = res.reachedFloor | 0;
    const startFl = res.startFloor | 0 || 1;
    elDgResBadge.textContent = bossRush ? (reached > 0 ? ('도달 ' + reached + '층') : (quit ? 'RETIRED' : (death ? '💀 쓰러짐' : 'TIME UP')))
      : (res.reason === 'clear' ? 'ALL CLEAR!' : (res.reason === 'quit' ? 'RETIRED' : (death ? '💀 쓰러짐' : 'TIME UP')));
    if (isDust) { elDgResIco.innerHTML = dustImg(); setDustIcons(elDgResIco); } else elDgResIco.textContent = ck.ico;
    elDgResTitle.textContent = bossRush ? (ck.name + ' ' + (reached > 0 ? (reached + '층 도달') : (startFl + '층 도전'))) : (ck.name + (isDust ? '' : (' ' + (res.floor | 0 || 1) + '층')));
    const perfTxt = res.kind === 'gold' ? ('처치 ' + fmtNum(res.kills) + '마리')
      : (res.kind === 'gem' ? (res.stages + '단계 격파') : (isDust ? ('최종 구간 ×' + res.phases + ' · 누적 딜 ' + fmtNum(res.dmg)) : ('보스 ' + res.bossLv + '체 격파 · ' + startFl + '층 → ' + (reached > 0 ? reached + '층' : startFl + '층') + (reached > 0 ? ' 등반' : ''))));
    const reasonTxt = bossRush ? (quit ? '중도 종료' : (reached > 0 ? (reached + '층 클리어! · ' + (death ? 'HP 0 쓰러짐' : '제한시간 종료')) : (death ? 'HP 0 · 쓰러짐(실패)' : '제한시간 종료')))
      : (res.reason === 'clear' ? (isDust ? '전 단계 클리어!' : ((res.floor | 0 || 1) + '층 클리어!')) : (res.reason === 'quit' ? '중도 종료' : (death ? 'HP 0 · 쓰러짐(실패)' : '제한시간 종료')));
    elDgResSub.textContent = isDust ? (quit ? '중도 종료 · 열쇠·별빛 가루 소모 0' : perfTxt) : (reasonTxt + ' · ' + perfTxt);
    const best = dg.best[res.kind] | 0;
    if (!isDust && (fi.bestFloor | 0) > 0) {
      elDgResRecord.hidden = false;
      elDgResRecord.textContent = fi.newFloor ? ('🏆 신기록! ' + fi.bestFloor + '층 클리어 · ' + fi.unlockFloor + '층 해금!') : ('최고 기록 · ' + fi.bestFloor + '층 클리어');
    } else if (best > 0) {
      elDgResRecord.hidden = false;
      elDgResRecord.textContent = (newBest ? '🏆 신기록! ' : '최고 기록 · ') + dgnBestLabel(res.kind, best);
    } else {
      elDgResRecord.hidden = true;
    }
    const rows = [];
    if (res.reward.gold > 0) rows.push('<div class="dgr-row gold"><span class="dgr-ri coin" aria-hidden="true"></span><span class="dgr-rname">골드</span><b class="dgr-ramt">+' + fmtKor(res.reward.gold) + '</b></div>');
    if (res.reward.gems > 0) rows.push('<div class="dgr-row gem"><span class="dgr-ri gemico" aria-hidden="true"></span><span class="dgr-rname">별빛 다이아</span><b class="dgr-ramt">+' + fmtKor(res.reward.gems) + '</b></div>');   // 🆕 v3.7 다이아 표기 = 10만 미만 쉼표 전체 · 이상 만 단위 축약
    if (res.reward.exp > 0) rows.push('<div class="dgr-row exp"><span class="dgr-ri expico" aria-hidden="true">EXP</span><span class="dgr-rname">경험치</span><b class="dgr-ramt">+' + fmtNum(res.reward.exp) + '</b></div>');
    if (isDust && res.reward.dust > 0) {
      rows.push('<div class="dgr-row dust"><span class="dgr-ri dustico" aria-hidden="true">' + dustImg('ri-bottle') + '</span><span class="dgr-rname">별빛 가루</span><b class="dgr-ramt">+' + fmtNum(res.reward.dust) + '</b></div>');
      if (res.breakdown) rows.push('<div class="dgr-dustbreak">기본 ' + fmtNum(res.breakdown.base) + ' · 구간 돌파 +' + fmtNum(res.breakdown.phase) + ' · 누적 딜 +' + fmtNum(res.breakdown.dmgBonus) + '</div>');
    }
    elDgResRewards.innerHTML = rows.length ? rows.join('') : '<div class="dgr-empty">' + (isDust && quit ? '열쇠·별빛 가루 소모 0 · 보상 없음' : '획득한 보상이 없어요') + '</div>';
    if (isDust) setDustIcons(elDgResRewards);
    const anyReward = !!(res.reward.gold > 0 || res.reward.gems > 0 || res.reward.exp > 0 || (res.reward.dust || 0) > 0);
    if (elDgResOk) elDgResOk.textContent = (isDust || (death && !anyReward)) ? '확인' : '보상 받기';
    dgResultOpen = true;
    dgPausePrev = uiPause;
    uiPause = true;
    elDgRes.classList.add('on');
    elDgRes.setAttribute('aria-hidden', 'false');
    Sound.claim();
  }
  function closeDungeonResult(quiet) {
    if (!elDgRes || !dgResultOpen) return false;
    elDgRes.classList.remove('on');
    elDgRes.setAttribute('aria-hidden', 'true');
    dgResultOpen = false;
    uiPause = dgPausePrev;
    lastT = 0;
    if (!quiet) Sound.ui();
    return true;
  }
  // [소탕] — 열쇠 1개 → 최고 클리어 층(성소는 최고 피해량 기록) 보상 즉시 1회 지급
  function sweepDungeon(kind) {
    const ck = DGN_UI[kind];
    if (!ck) return { ok: false, reason: 'kind' };
    ensureDungeonDay();
    if (S.dungeon && S.dungeon.on) { Sound.deny(); showShopToast('던전 진행 중에는 소탕할 수 없어요'); return { ok: false, reason: 'active' }; }
    if ((dg.keys[kind] | 0) <= 0) {
      Sound.deny(); if (elDgSweep) denyEl(elDgSweep);
      showShopToast('오늘 열쇠를 다 썼어요 · 매일 자정(KST)에 2개로 리셋!');
      return { ok: false, reason: 'key' };
    }
    const isDust = kind === 'dust';
    const bestFloor = isDust ? 0 : (dg.bestFloor[DGN_FLOOR_KEY[kind]] | 0);
    if (isDust ? ((dgnBig(dg.bestDmg.dust)) <= 0) : (bestFloor <= 0)) {
      Sound.deny(); if (elDgSweep) denyEl(elDgSweep);
      showShopToast(isDust ? '아직 레이드 기록이 없어요 · 먼저 레이드에 도전해 보세요!' : '아직 클리어 기록이 없어요 · 먼저 1층에 도전해 보세요!');
      return { ok: false, reason: 'nobest' };
    }
    const r = isDust ? combat.dungeonReward('dust', { phase: dg.best.dust | 0 }) : dgnFloorReward(kind, bestFloor);
    dg.keys[kind] -= 1;
    dg.date = kstTodayStr();
    saveDungeon();
    S.gold += r.gold; S.gems += r.gems; S.exp += r.exp; S.dust += r.dust || 0;
    saveProgress(); refreshHud();
    dgEntrySig = '';
    refreshDungeonView();
    Sound.claim();
    if (elDgSweep) popEl(elDgSweep);
    const parts = [];
    if (r.gold > 0) parts.push('+' + fmtNum(r.gold) + ' 골드');
    if (r.gems > 0) parts.push('+' + fmtNum(r.gems) + ' 💎');
    if (r.exp > 0) parts.push('+' + fmtNum(r.exp) + ' EXP');
    if (r.dust > 0) parts.push('+' + fmtNum(r.dust) + ' ✨ 별빛 가루');
    showShopToast('⚡ 소탕 완료! ' + parts.join(' · ') + ' (열쇠 -1)');
    if (r.gems > 0) showGemGain(r.gems, false);
    return { ok: true, reward: r, keys: dg.keys[kind], best: isDust ? (dg.best.dust | 0) : bestFloor, floor: bestFloor };
  }
  function adDungeon(kind) {
    Sound.ui();
    showShopToast('광고 연동 예정 · 실제 광고가 아직 연결되지 않았어요 (열쇠는 지급되지 않습니다)');
    return { ok: false, reason: 'ad_not_ready', keys: dg.keys[kind] | 0, ready: !!window.V2AD.ready };
  }
  // ── 이벤트 연결: 허브 4사분면 · [스토리] · [✕] · ← 뒤로 · ◀▶ 층 · [소탕] · [입장/레이드 도전] ──
  for (let i = 0; i < dgHubQs.length; i++) {
    (function (b) { b.addEventListener('click', function () { openDungeonEntry(b.dataset.kind); }); })(dgHubQs[i]);
  }
  if (elDgnBtn) elDgnBtn.addEventListener('click', function (e) { e.stopPropagation(); try { Sound.unlock(); } catch (e2) { /* noop */ } openDungeonModal(); });
  if (elDgnmClose) elDgnmClose.addEventListener('click', function () { closeDungeonModal(); });
  if (elDgBack) elDgBack.addEventListener('click', function () { try { Sound.ui(); } catch (e) { /* noop */ } showHub(); });
  if (elDgStoryBtn) elDgStoryBtn.addEventListener('click', function () { openStory(); });
  if (elDgStoryClose) elDgStoryClose.addEventListener('click', function () { closeStory(); });
  if (elDgStory) elDgStory.addEventListener('click', function (e) { if (e.target === elDgStory) closeStory(); });
  if (elDgFloorPrev) elDgFloorPrev.addEventListener('click', function () { dgnStepFloor(-1); });
  if (elDgFloorNext) elDgFloorNext.addEventListener('click', function () { dgnStepFloor(1); });
  if (elDgSweep) elDgSweep.addEventListener('click', function () { if (dgnEntryKind) sweepDungeon(dgnEntryKind); });
  if (elDgGo) elDgGo.addEventListener('click', function () { if (dgnEntryKind) enterDungeonFromUi(dgnEntryKind); });
  // 스토리 팝업 문구 (짧고 위트 있는 4던전 세계관)
  (function buildStory() {
    const list = document.getElementById('dgStoryList');
    if (!list) return;
    list.innerHTML = DGN_STORY.map(function (s) { return '<li class="' + s.cls + '"><b>' + s.name + '</b><span>' + s.txt + '</span></li>'; }).join('');
  })();
  if (elDghQuit) elDghQuit.addEventListener('click', function () { if (S.promo && S.promo.on) quitPromotion(); else quitDungeon(); });
  if (elDgResOk) elDgResOk.addEventListener('click', function () {
    Sound.claim(); popEl(elDgResOk);
    closeDungeonResult(true);
    if (dgLastRes && dgLastRes.reward.gems > 0) showGemGain(dgLastRes.reward.gems, false);
    refreshHud();
  });
  if (elDgRes) elDgRes.addEventListener('click', function (e) { if (e.target === elDgRes) closeDungeonResult(); });
  ensureDungeonDay();
  refreshHub();
  setDustIcons();   // ✨ 별빛 가루 유리병 픽셀 아이콘(ZIP11) — 정적 DOM 에 data URL 주입
  setDustIcons();   // ✨ 별빛 가루 유리병 픽셀 아이콘(ZIP11) — 정적 DOM(장비 칩 · 팝업 비용 줄/버튼 · 오프라인 보상 줄)에 data URL 주입


  // ══════════════ 👑✨ 승급(전직) 10티어 (PREVIEW 2026-12-25) ══════════════
  //  · 성장 탭 맨 위 승급 카드: 현재 티어 배지 + 영구 ATK·HP 배수 + 다음 티어/권장 CP + [승급 도전]
  //  · [승급 도전] → 30초 승급 시험 보스 1:1 (던전 상단 바 #dungeonHud · 보스 HP 바 #bossHud · 결과 팝업 재사용)
  //  · 실패/포기 소모 0 · 성공 시에만 v2.promoTier 상승 + 💎 1회 지급 + 영구 배수 즉시 적용 (combat.curStats)
  //  · promo-open: 스테이지 해금 조건 제거 — 다음 티어는 언제든 도전 가능. 권장 CP·내 CP 대비 %를 보여주고
  //      권장 미만이면 경고 문구만 띄운다 (도전 자체는 막지 않음 · 초반 진행 속도는 보스 난이도가 자연 조절).
  //  · 7번째 탭 없음 — 성장 탭 점 배지(권장 CP 도달 시)로 발견성 보강
  const PR = (window.V2Combat && window.V2Combat.PROMO) || { dur: 30, tiers: [{ name: '별먼지', mul: 1, stage: 0, gems: 0, hpMul: 0 }] };
  let promoHudSig = '';
  let promoFightSig = '';
  let promoCardSig = '';
  let promoResultOpen = false;
  let promoPausePrev = false;
  let promoLastRes = null;

  function promoTierAt(i) { return PR.tiers[Math.max(0, Math.min(PR.tiers.length - 1, i | 0))]; }
  function promoFmtMul(m) { const n = Number(m); return '×' + (n < 10 ? n.toFixed(1) : String(Math.round(n * 100) / 100)); }
  // promo-open: 티어별 권장 CP — combat.promoRecommendedCp(시험 보스 HP ÷ 30초 × REC_CP_K 0.45) 재사용. 표시·경고 전용.
  function promoRecCp(tier) {
    try {
      const C = window.V2Combat;
      if (C.promoRecommendedCp) return C.promoRecommendedCp(tier);
      return C.recommendedCp(C.promoBossHp(tier), PR.dur || 30);
    } catch (e) { return 0; }
  }
  function promoNextInfo() {
    const cur = S.promoTier | 0;
    if (cur >= PR.tiers.length - 1) return null;
    const nx = PR.tiers[cur + 1];
    const recCp = promoRecCp(cur + 1);
    const myCp = heroCpNow();   // 함수 선언 호이스팅 — 아래쪽 정의와 같은 식 (combat.cpFromStats)
    return { tier: cur + 1, name: nx.name, mul: nx.mul, stage: nx.stage, gems: nx.gems,
      canChallenge: true,   // promo-open: 스테이지와 무관하게 항상 도전 가능 (순서만 유지)
      recCp: recCp, myCp: myCp,
      cpPct: recCp > 0 ? Math.round(myCp / recCp * 100) : 100,
      cpOk: recCp <= 0 || myCp >= recCp };
  }
  // 성장 탭 점 배지용 — 도전은 상시 가능하므로 '권장 CP 도달 = 지금 도전 추천'일 때만 true
  function promoReady() {
    if ((S.dungeon && S.dungeon.on) || (S.promo && S.promo.on) || promoResultOpen) return false;
    const nx = promoNextInfo();
    return !!(nx && nx.cpOk);
  }
  function savePromotionTier() { try { localStorage.setItem(K.promoTier, String(S.promoTier | 0)); } catch (e) { /* noop */ } }

  function refreshPromotion(force) {
    if (!elPromoCard) return;
    const cur = promoTierAt(S.promoTier), nx = promoNextInfo();
    const inP = !!(S.promo && S.promo.on);
    const sig = [S.promoTier, inP ? 1 : 0, nx ? (nx.cpPct + '|' + fmtBig(nx.myCp) + '|' + (nx.cpOk ? 1 : 0)) : 2].join('|');
    if (!force && promoCardSig === sig) return;
    promoCardSig = sig;
    if (elPromoTierName) elPromoTierName.textContent = cur.name;
    if (elPromoTierMul) elPromoTierMul.textContent = promoFmtMul(cur.mul);
    if (elPromoBadge) elPromoBadge.setAttribute('aria-label', '현재 승급 티어 ' + cur.name + ' · 영구 공격력·HP ' + promoFmtMul(cur.mul));
    if (elPromoCur) elPromoCur.textContent = '영구 공격력·HP ' + promoFmtMul(cur.mul);
    if (!nx) {
      elPromoCard.dataset.state = 'max';
      if (elPromoNext) {
        elPromoNext.innerHTML = '<img id="promoNextEmblem" class="pr-emblem next" alt="" aria-hidden="true" draggable="false">✦ 최고 티어! <b>' + cur.name + '</b> ' + promoFmtMul(cur.mul);
        elPromoNext.setAttribute('title', '최고 승급 티어 달성 · 영구 공격력·HP ' + promoFmtMul(cur.mul));
      }
      if (elPromoReward) elPromoReward.textContent = '';
      if (elPromoGo) { elPromoGo.textContent = 'MAX'; elPromoGo.classList.add('off'); elPromoGo.setAttribute('aria-disabled', 'true'); elPromoGo.setAttribute('aria-label', '최고 승급 티어 달성'); }
    } else {
      elPromoCard.dataset.state = nx.cpOk ? 'ready' : 'open';   // open = 권장 미만이지만 도전 가능
      if (elPromoNext) {
        const nxtEm = '<img id="promoNextEmblem" class="pr-emblem next" alt="" aria-hidden="true" draggable="false">';
        // 🧹 v3.5.1 — 승급 카드 1줄 초깔끔: 다음 티어만 표시 · 권장 CP·내 CP·% 는 title/aria 에만 남긴다
        elPromoNext.innerHTML = nxtEm + '→ <b>' + nx.name + '</b> ' + promoFmtMul(nx.mul);
        elPromoNext.setAttribute('title', '다음 ' + nx.name + ' ' + promoFmtMul(nx.mul) + ' · 권장 CP ' + fmtBig(nx.recCp) + ' · 내 CP ' + fmtBig(nx.myCp) + ' (' + nx.cpPct + '%)' + (nx.cpOk ? '' : ' · 권장 미만이지만 도전 가능'));
      }
      if (elPromoReward) elPromoReward.textContent = '+' + fmtNum(nx.gems) + '💎';
      if (elPromoGo) {
        elPromoGo.textContent = '⚔️ 승급 도전';
        elPromoGo.classList.remove('off');
        elPromoGo.classList.toggle('warn', !nx.cpOk);
        elPromoGo.setAttribute('aria-disabled', 'false');
        elPromoGo.setAttribute('aria-label', '승급 도전 · ' + nx.name + ' ' + promoFmtMul(nx.mul) + ' · 제한 30초 · 권장 CP ' + fmtBig(nx.recCp) + ' · 내 CP ' + fmtBig(nx.myCp) + ' (권장의 ' + nx.cpPct + '%)' + (nx.cpOk ? '' : ' · 권장 미만이지만 도전 가능, 실패해도 소모 없음'));
      }
    }
    refreshTierEmblems();   // 🏅 승급 10티어 엠블럼 — #promoCard 현재 티어 · 다음 티어 (AI 문장 64×64 인라인)
    refreshPromoTierList(); // 👑 전직 전용 보기 10티어 목록 (변경 시에만 DOM)
    refreshPromotionView();
  }

  // ══════════════════════════════════════════════════════════════════════════════
  //  👑 전직 전용 보기 (PREVIEW 2026-12-26 · 슬레이어 키우기식 10티어 목록) — 성장 탭 [스탯 | 전직] 서브탭
  //   · 10티어 전체를 2열×5줄 그리드로 한눈에: 엠블럼 + 번호 + 이름 + 배수 + 권장 CP + 완료/현재/도전 가능/순서 대기 + [승급 도전]
  //   · promo-open: 다음 티어는 스테이지 무관 도전 가능. 그 뒤 티어는 순서(이전 승급 먼저)만 대기한다.
  //   · 전투·수치·저장키 변경 0 — 기존 enterPromotionFromUi(tier) 를 그대로 호출한다 (열쇠·재화 소모 0)
  // ══════════════════════════════════════════════════════════════════════════════
  let spSub = 'stat';
  let promoTierSig = '';
  function setSpSub(sub, opts) {
    let s = sub === 'promo' ? 'promo' : 'stat';
    if (s === 'promo' && S.promo && S.promo.on) s = 'stat';   // 승급 시험 중에는 진행 패널(스탯 보기)을 벗어나지 않는다
    spSub = s;
    if (elSpStatPane) elSpStatPane.hidden = s !== 'stat';
    if (elSpPromoPane) elSpPromoPane.hidden = s !== 'promo';
    if (elSpSubStat) { elSpSubStat.classList.toggle('on', s === 'stat'); elSpSubStat.setAttribute('aria-selected', s === 'stat' ? 'true' : 'false'); }
    if (elSpSubPromo) { elSpSubPromo.classList.toggle('on', s === 'promo'); elSpSubPromo.setAttribute('aria-selected', s === 'promo' ? 'true' : 'false'); }
    if (s === 'promo') { refreshPromoTierList(true); promoScrollToFocus(); }
    if (!(opts && opts.quiet)) { try { if (typeof placeShop === 'function') placeShop(); } catch (e) { /* noop */ } }
    return spSub;
  }
  function promoRowState(i) {
    const cur = S.promoTier | 0;
    if (i < cur) return 'done';
    if (i === cur) return 'cur';
    if (i === cur + 1) return 'next-can';   // promo-open: 스테이지 조건 없음
    return 'locked';   // 순서 대기 (이전 티어 승급 먼저) — 스테이지 잠금이 아님
  }
  // 🆕 PREVIEW 2026-12-27 — 1열 대형 보석 리스트: 열 때 현재·다음 티어가 바로 보이게 내부 스크롤을 맞춘다 (열쇠·재화 0 · 표시만)
  function promoScrollToFocus() {
    const list = elPromoTierList;
    if (!list) return;
    const curEl = list.querySelector('.pt-row[data-state="cur"]');
    const nxtEl = list.querySelector('.pt-row[data-state="next-can"]');
    const focus = nxtEl || curEl;
    if (!focus) return;
    const lr = list.getBoundingClientRect(), fr = focus.getBoundingClientRect();
    const cr = curEl ? curEl.getBoundingClientRect() : fr;
    if (!lr.height) return;
    // 현재·다음 티어가 이미 다 보이면 스크롤을 건드리지 않는다
    if (fr.top >= lr.top + 1 && fr.bottom <= lr.bottom - 1 && cr.top >= lr.top + 1 && cr.bottom <= lr.bottom - 1) return;
    const max = Math.max(0, list.scrollHeight - list.clientHeight);
    // 도전 대상(다음 티어)의 아랫변이 보이도록 + 14px → 그 아래 다음 줄이 살짝 보여 '더 스크롤' 힌트
    const top = list.scrollTop + (fr.bottom - lr.bottom) + 14;
    list.scrollTop = Math.max(0, Math.min(max, Math.round(top)));
  }
  function refreshPromoTierList(force) {
    if (!elPromoTierList) return;
    const nxInfo = promoNextInfo();
    const sig = [S.promoTier, nxInfo ? nxInfo.cpPct : -1].join('|');   // %가 바뀔 때만 다시 그림
    if (!force && promoTierSig === sig) return;
    promoTierSig = sig;
    const prevTop = elPromoTierList.scrollTop;   // 다시 그려도 보던 위치 유지
    let h = '';
    for (let i = 0; i < PR.tiers.length; i++) {
      const t = PR.tiers[i], st = promoRowState(i);
      const stTxt = st === 'done' ? '완료' : (st === 'cur' ? '현재' : (st === 'next-can' ? '도전 가능' : '순서 대기'));
      const recCp = i === 0 ? 0 : promoRecCp(i);
      const needTxt = i === 0 ? '시작 티어'
        : ('권장 CP ' + fmtBig(recCp) + (st === 'next-can' && nxInfo ? ' · 내 ' + nxInfo.cpPct + '%' + (nxInfo.cpOk ? '' : ' ⚠️') : ''));
      const needOk = i === 0 || st === 'done' || (st === 'next-can' && nxInfo && nxInfo.cpOk);
      const claim = (i > (S.promoTier | 0)) && t.gems > 0;   // 아직 안 받은 보상 — 다음·순서 대기 티어 모두 표시
      h += '<div class="pt-row pt-' + st + '" data-tier="' + i + '" data-state="' + st + '" role="listitem" aria-label="' + (i + 1) + '티어 ' + t.name + ' ' + promoFmtMul(t.mul) + ' · ' + needTxt + ' · ' + stTxt + '">' +
        '<span class="pt-emblem-wrap"><img class="pt-emblem" data-tier-i="' + i + '" alt="" aria-hidden="true" draggable="false"></span>' +
        '<span class="pt-body">' +
          '<span class="pt-line1"><em class="pt-no">' + (i + 1) + '</em><b class="pt-name">' + t.name + '</b><i class="pt-mul">' + promoFmtMul(t.mul) + '</i></span>' +
          '<span class="pt-line2"><span class="pt-need">' + needTxt + (needOk ? ' ✓' : '') + '</span>' + (claim ? '<span class="pt-reward">+' + fmtNum(t.gems) + '💎</span>' : '') + '</span>' +
        '</span>' +
        (st === 'next-can'
          ? '<button class="pt-go can' + (nxInfo && !nxInfo.cpOk ? ' warn' : '') + '" type="button" data-tier="' + i + '" aria-label="승급 도전 · ' + t.name + ' ' + promoFmtMul(t.mul) + ' · 제한 30초 · 권장 CP ' + fmtBig(recCp) + (nxInfo ? ' · 내 CP ' + fmtBig(nxInfo.myCp) + ' (권장의 ' + nxInfo.cpPct + '%)' + (nxInfo.cpOk ? '' : ' · 권장 미만이지만 도전 가능, 실패해도 소모 없음') : '') + '"><i aria-hidden="true">⚔️</i><span>승급 도전</span></button>'
          : '<span class="pt-st ' + st + '">' + (st === 'cur' ? '현재' : (st === 'done' ? '완료' : '순서 대기')) + '</span>') +
      '</div>';
    }
    elPromoTierList.innerHTML = h;
    if (prevTop > 0) elPromoTierList.scrollTop = prevTop;
    const rows = elPromoTierList.querySelectorAll('.pt-row');
    for (let i = 0; i < rows.length; i++) {
      applyTierLook(rows[i], i);
      const im = rows[i].querySelector('img.pt-emblem');
      if (im) setEmblem(im, i);
    }
    const gos = elPromoTierList.querySelectorAll('.pt-go');
    for (let i = 0; i < gos.length; i++) {
      gos[i].addEventListener('click', function (e) {
        e.stopPropagation();
        const r = enterPromotionFromUi(+this.dataset.tier);
        if (r && r.ok) { popEl(this); }
      });
    }
  }
  if (elSpSubStat) elSpSubStat.addEventListener('click', function () { if (spSub !== 'stat') { try { Sound.ui(); } catch (e) { /* noop */ } setSpSub('stat'); } });
  if (elSpSubPromo) elSpSubPromo.addEventListener('click', function () { if (spSub !== 'promo') { try { Sound.ui(); } catch (e) { /* noop */ } setSpSub('promo'); } });
  function refreshPromotionView() {
    const on = !!(S.promo && S.promo.on);
    if (elPromoCard) elPromoCard.hidden = on;
    if (elPromoFight) elPromoFight.hidden = !on;
    if (on && spSub !== 'stat') setSpSub('stat', { quiet: true });   // 승급 시험 시작 = 진행 패널이 보이는 스탯 보기로
    refreshPromotionHud();
  }
  // 매 프레임(refreshHud) — 승급 시험 중일 때만 상단 바(남은 시간 게이지)와 진행 패널을 갱신 (변경 시에만 DOM)
  function refreshPromotionHud() {
    const D = S.promo;
    if (!D || !D.on) return;
    const t = promoTierAt(D.tier), b = S.monsters[0] || null;
    const left = Math.max(0, D.dur - D.t);
    const pct = b ? Math.max(0, Math.round((b.hp / b.maxHp) * 100)) : 0;
    const sig = [D.tier, left.toFixed(1), pct].join('|');
    if (promoHudSig !== sig) {
      promoHudSig = sig;
      if (elDgh) { elDgh.dataset.kind = 'promo'; elDgh.classList.toggle('urgent', left <= 5); }
      if (elDghIco) elDghIco.textContent = '👑';
      if (elDghElem) { elDghElem.hidden = true; delete elDghElem.dataset.elem; }
      if (elDghTitle) elDghTitle.textContent = '승급 시험 · ' + t.name;
      if (elDghStage) elDghStage.textContent = b ? ('보스 HP ' + pct + '%') : '격파!';
      if (elDghTime) elDghTime.textContent = left.toFixed(1) + '초';
      if (elDghFill) elDghFill.style.width = Math.max(0, Math.min(100, (left / D.dur) * 100)).toFixed(1) + '%';
    }
    const fSig = [D.tier, pct, left.toFixed(1)].join('|');
    if (promoFightSig !== fSig) {
      promoFightSig = fSig;
      if (elPromoFTitle) elPromoFTitle.textContent = '승급 시험 · ' + t.name;
      if (elPromoFSub) elPromoFSub.textContent = b ? ('보스 체력 ' + pct + '% · 남은 시간 ' + left.toFixed(1) + '초') : '보스 격파!';
      if (elPromoFMul) elPromoFMul.textContent = promoFmtMul(t.mul);
    }
  }

  // [승급 도전] — 열쇠·재화 소모 0 · 30초 승급 시험 보스 1:1 시작 · 메인 스테이지 진행/몬스터는 스냅샷으로 100% 복원
  function enterPromotionFromUi(tierArg) {
    if (S.dungeon && S.dungeon.on) { Sound.deny(); showShopToast('던전 진행 중에는 승급에 도전할 수 없어요 · [나가기] 후 도전!'); return { ok: false, reason: 'dungeon' }; }
    if (S.promo && S.promo.on) return { ok: false, reason: 'active' };
    if (promoResultOpen) return { ok: false, reason: 'result' };
    const cur = promoTierAt(S.promoTier);
    if (S.promoTier >= PR.tiers.length - 1) {
      Sound.deny(); if (elPromoGo) denyEl(elPromoGo);
      showShopToast('이미 최고 티어예요 · ✦ ' + cur.name + ' ' + promoFmtMul(cur.mul));
      return { ok: false, reason: 'max' };
    }
    const ti = S.promoTier + 1, nx = promoTierAt(ti);
    if (tierArg != null && (tierArg | 0) !== ti) return { ok: false, reason: 'order', tier: ti, cur: S.promoTier };
    // promo-open: 스테이지 해금 조건 없음. 권장 CP 미만이면 경고만 띄우고 도전은 그대로 진행한다.
    const nxInfo = promoNextInfo();
    if (nxInfo && !nxInfo.cpOk) {
      showShopToast('⚠️ 권장 CP의 ' + nxInfo.cpPct + '%예요 · 그래도 도전! 실패해도 소모 0', 2600);
    }
    // 메인 스테이지 클리어 리본 연출 중이면 먼저 정산(다음 스테이지로) 후 입장 — 메인 진행 손실 0
    if (S.phase === 'clear') {
      skipClearAnim();
      const evs = combat.update(0);
      for (let i = 0; i < evs.length; i++) handleCombatEvent(evs[i]);
    }
    const r = combat.enterPromotion(ti);
    if (!r.ok) { Sound.deny(); return r; }
    S.themeOverride = 3;   // 별빛 신전 — 승급 시험 무대
    document.body.classList.add('in-dungeon', 'in-promotion');
    document.body.dataset.dungeon = 'promo';
    const th = window.V2Renderer.THEMES[3];
    document.body.dataset.theme = th.key;
    Sound.setTheme(th.key);
    Sound.stageUp(); Sound.boss();
    hideClearRibbon();
    if (elThemeBanner) { elThemeBanner.classList.remove('show'); elThemeBanner.setAttribute('aria-hidden', 'true'); }
    renderer.clearFx();
    hudCache.bossOn = undefined; hudCache.bossId = undefined; hudCache.bossPct = undefined;
    promoHudSig = ''; promoFightSig = '';
    showBanner('👑 승급 시험 · ' + nx.name, 'boss', 1500);
    refreshPromotionView();
    refreshHud();
    return { ok: true, promo: combat.promoState(), tier: ti };
  }
  // [나가기] — 즉시 종료. 실패/포기 = 소모 0 · 티어 유지 · 메인 100% 복원
  function quitPromotion() {
    if (!S.promo || !S.promo.on) return null;
    const res = combat.endPromotion('quit');
    if (!res) return null;
    Sound.deny();
    promotionFinishUi(res);
    return res;
  }
  // 승급 시험 종료(격파 성공 · 시간 종료 · 중도 포기 · 💀 HP 0 쓰러짐) — combat 이 이미 메인 상태 복원 + (성공 시) 티어·💎 1회 지급 완료
  function promotionFinishUi(res) {
    if (elDeathVeil) elDeathVeil.classList.remove('on');   // ⚔️🛡️ 승급 시험에서 쓰러진 뒤 결과 창 — 사망 비네트 해제
    document.body.classList.remove('in-dungeon', 'in-promotion');
    delete document.body.dataset.dungeon;
    S.themeOverride = null;
    const th = window.V2Renderer.THEMES[window.V2Renderer.themeIndexForStage(S.stage)];
    document.body.dataset.theme = th.key;
    Sound.setTheme(th.key);
    renderer.clearFx();
    hudCache.bossOn = undefined; hudCache.bossId = undefined; hudCache.bossPct = undefined;
    promoHudSig = ''; promoFightSig = '';
    if (res.reason === 'clear') savePromotionTier();
    saveProgress();
    promoCardSig = '';
    refreshPromotionView();
    refreshHud();
    showPromotionResult(res);
    return { cleared: res.cleared, tier: S.promoTier };
  }
  function onPromotionEnd(res) {
    if (!res) return;
    if (res.reason === 'clear') { Sound.levelUp(); Sound.summon(5); }   // 화려한 승급 성공 연출 (2종 합성)
    else Sound.deny();
    promotionFinishUi(res);
  }
  function showPromotionResult(res) {
    if (!elPromoRes) return;
    promoLastRes = res;
    const ok = res.reason === 'clear';
    const death = res.reason === 'death';   // ⚔️🛡️ 2026-12-28 생존 난이도 — HP 0 쓰러져 승급 시험 실패
    if (elPromoResCard) elPromoResCard.className = 'prr-card ' + (ok ? 'success' : 'fail');
    if (elPromoResBadge) elPromoResBadge.textContent = ok ? '👑 승급 성공!' : (res.reason === 'quit' ? 'RETIRED' : (death ? '💀 쓰러짐' : 'TIME UP'));
    if (elPromoResIco) elPromoResIco.textContent = ok ? '✦' : '💫';
    if (elPromoResFrom) elPromoResFrom.textContent = res.prevName + ' ' + promoFmtMul(res.prevMul);
    if (elPromoResArrow) elPromoResArrow.hidden = !ok;
    if (elPromoResTo) elPromoResTo.textContent = ok ? res.name : (res.name + ' 도전 실패');
    if (elPromoResMul) { elPromoResMul.hidden = !ok; elPromoResMul.textContent = promoFmtMul(res.mul); }
    // promo-open: 실패 시 부족분 표시 — 권장 CP 대비 내 CP %
    const resRecCp = res.recommendedCp || promoRecCp(res.tier);
    const resMyCp = heroCpNow();
    const resCpPct = resRecCp > 0 ? Math.round(resMyCp / resRecCp * 100) : 100;
    if (elPromoResSub) elPromoResSub.textContent = ok
      ? ('영구 공격력·최대 HP ' + promoFmtMul(res.mul) + ' 적용!')
      : ('보스 체력 ' + Math.round(res.bossPctLeft) + '% 남음 · ' + (res.reason === 'quit' ? '중도 포기' : (death ? 'HP 0 · 쓰러짐(실패)' : '제한시간 30초 종료')) +
         ' · 내 CP는 권장의 ' + resCpPct + '%');
    if (elPromoResGain) { elPromoResGain.hidden = !(ok && res.gems > 0); elPromoResGain.textContent = '+' + fmtNum(res.gems) + '💎'; }
    if (elPromoResNote) elPromoResNote.textContent = ok
      ? ('승급 티어 영구 저장 · ' + res.name + ' ' + promoFmtMul(res.mul))
      : ('권장 CP ' + fmtBig(resRecCp) + ' · 내 CP ' + fmtBig(resMyCp) + ' · 열쇠·재화 소모 0 · 티어 유지 · 언제든 다시 도전!');
    if (elPromoResAgain) elPromoResAgain.hidden = ok;
    if (elPromoResOk) elPromoResOk.textContent = ok ? '확인' : '닫기';
    promoResultOpen = true;
    promoPausePrev = uiPause;
    uiPause = true;
    elPromoRes.classList.add('on');
    elPromoRes.setAttribute('aria-hidden', 'false');
    Sound.claim();
  }
  function closePromotionResult(quiet) {
    if (!elPromoRes || !promoResultOpen) return false;
    elPromoRes.classList.remove('on');
    elPromoRes.setAttribute('aria-hidden', 'true');
    promoResultOpen = false;
    uiPause = promoPausePrev;
    lastT = 0;
    if (!quiet) Sound.ui();
    promoCardSig = '';
    refreshPromotion();
    return true;
  }
  if (elPromoGo) elPromoGo.addEventListener('click', function () {
    const r = enterPromotionFromUi();
    if (r && r.ok) { popEl(elPromoGo); }
  });
  if (elPromoResOk) elPromoResOk.addEventListener('click', function () {
    Sound.ui(); if (elPromoResOk) popEl(elPromoResOk);
    const r = promoLastRes;
    closePromotionResult(true);
    if (r && r.reason === 'clear' && r.gems > 0) showGemGain(r.gems, false);
    refreshHud();
  });
  if (elPromoResAgain) elPromoResAgain.addEventListener('click', function () {
    Sound.ui();
    closePromotionResult(true);
    enterPromotionFromUi();
  });
  if (elPromoRes) elPromoRes.addEventListener('click', function (e) { if (e.target === elPromoRes) closePromotionResult(); });
  // ══════════════════════════════════════════════════════════════════════════════
  //  👑 왼쪽 상단 미니 프로필 · 📊 종합 능력치 올인원 팝업 · 🏅 승급 10티어 엠블럼 (PREVIEW 2026-12-26)
  //   · 신규 저장 키 1개: v2.nickname (기본 '별빛 용사') — 기존 키 변경/삭제 0
  //   · 모든 수치는 combat.stats() · equipTotals() · goldGain() · V2Skills10 / V2Equip3 실계산값 그대로 바인딩
  //   · 남/여 토글은 이 팝업 헤더(#stMale/#stFemale)로 이동 — 기존 v2.gender 키 그대로 저장
  //   · 승급 엠블럼: tier10-ai-concept-sheet.png 2행×5열 → 64×64 투명 PNG 10장 → data/pack_skill10.js 인라인 (28파일 유지)
  // ══════════════════════════════════════════════════════════════════════════════
  const TIER_LOOK = [
    { c: '#c9d2ea', g: 'rgba(190, 200, 235, 0.50)' },   // 0 별먼지
    { c: '#ffe6a8', g: 'rgba(255, 224, 150, 0.50)' },   // 1 새벽별
    { c: '#8fe6ff', g: 'rgba(120, 220, 255, 0.50)' },   // 2 반짝임
    { c: '#4fd1ff', g: 'rgba(60, 200, 255, 0.55)' },    // 3 혜성
    { c: '#ffb24a', g: 'rgba(255, 160, 70, 0.55)' },    // 4 유성
    { c: '#a8c4ff', g: 'rgba(140, 180, 255, 0.55)' },   // 5 월광
    { c: '#ffd35c', g: 'rgba(255, 200, 80, 0.55)' },    // 6 일식
    { c: '#6ef0c8', g: 'rgba(90, 240, 200, 0.55)' },    // 7 오로라
    { c: '#c490ff', g: 'rgba(180, 130, 255, 0.55)' },   // 8 성운
    { c: '#ffe27a', g: 'rgba(255, 220, 120, 0.60)' },   // 9 은하
  ];
  const NICK_DEFAULT = '별빛 용사';
  const NICK_MAX = 12;
  let nickName = saved.nickname || NICK_DEFAULT;

  // 👑 미니 프로필 DOM
  const elMiniProfile = document.getElementById('miniProfile');
  const elMpFrame = document.getElementById('mpFrame');
  const elMpPortrait = document.getElementById('mpPortrait');
  const elMpTierIco = document.getElementById('mpTierIco');
  const elMpLv = document.getElementById('mpLv');
  const elMpTierName = document.getElementById('mpTierName');
  const elMpNick = document.getElementById('mpNick');
  // 📊 종합 능력치 팝업 DOM
  const elSt = document.getElementById('statsModal');
  const elStCard = document.getElementById('stCard');
  const elStAvatar = document.getElementById('stAvatar');
  const elStPortrait = document.getElementById('stPortrait');
  const elStTierIco = document.getElementById('stTierIco');
  const elStNick = document.getElementById('stNick');
  const elStEdit = document.getElementById('stEdit');
  const elStNameRow = elSt ? elSt.querySelector('.st-name-row') : null;
  const elStNickEdit = document.getElementById('stNickEdit');
  const elStNickInput = document.getElementById('stNickInput');
  const elStNickOk = document.getElementById('stNickOk');
  const elStNickCancel = document.getElementById('stNickCancel');
  const elStLv = document.getElementById('stLv');
  const elStExpFill = document.getElementById('stExpFill');
  const elStExpPct = document.getElementById('stExpPct');
  const elStTierChip = document.getElementById('stTierChip');
  const elStTierName = document.getElementById('stTierName');
  const elStTierMul = document.getElementById('stTierMul');
  const elStMale = document.getElementById('stMale');
  const elStFemale = document.getElementById('stFemale');
  const elStClose = document.getElementById('stClose');
  const elStCpBox = document.getElementById('stCpBox');
  const elStCp = document.getElementById('stCp');
  const elStCpSub = document.getElementById('stCpSub');
  const elStBody = document.getElementById('stBody');
  const elPromoTierEmblem = document.getElementById('promoTierEmblem');

  let statsOpen = false;
  let stSig = '';
  const mpCache = { sig: '' };
  let skillFamTotalCache = 0;

  // ── 🏅 승급 10티어 엠블럼 ──
  function tierEmblemSrc(tier) {
    const T = window.V2TierEmblem;
    const n = (T && T.COUNT) ? T.COUNT : 10;
    const i = Math.max(0, Math.min(n - 1, tier | 0));
    return (T && T.SRC && T.SRC[i]) ? T.SRC[i] : '';
  }
  function applyTierLook(el, tier) {
    if (!el) return;
    const L = TIER_LOOK[Math.max(0, Math.min(TIER_LOOK.length - 1, tier | 0))];
    el.style.setProperty('--tier', L.c);
    el.style.setProperty('--tier-glow', L.g);
  }
  function setEmblem(img, tier) {
    if (!img) return;
    const src = tierEmblemSrc(tier);
    if (src && img.getAttribute('src') !== src) img.src = src;
    img.alt = '';
  }
  // #promoCard — 현재 승급 티어(#promoTierEmblem) + 다음 승급 티어(#promoNextEmblem, refreshPromotion 이 innerHTML 로 생성)
  function refreshTierEmblems() {
    const tiers = window.V2Combat.PROMO.tiers;
    const tierIx = Math.max(0, Math.min(tiers.length - 1, S.promoTier | 0));
    applyTierLook(elPromoCard, tierIx);
    setEmblem(elPromoTierEmblem, tierIx);
    const nxEm = document.getElementById('promoNextEmblem');
    if (nxEm) setEmblem(nxEm, Math.min(tiers.length - 1, tierIx + 1));
  }

  // ── 👑 미니 프로필 초상화 (남/여 idle 프레임 크롭 → renderer.portrait · 미니 36px / 팝업 58px 공용) ──
  function paintProfilePortraits() {
    if (!renderer || !renderer.portrait) return;
    if (elMpPortrait) renderer.portrait(elMpPortrait, S.gender);
    if (elStPortrait) renderer.portrait(elStPortrait, S.gender);
  }

  function refreshMiniProfile(force) {
    if (!elMiniProfile) return;
    const tiers = window.V2Combat.PROMO.tiers;
    const tierIx = Math.max(0, Math.min(tiers.length - 1, S.promoTier | 0));
    const tier = tiers[tierIx];
    const sig = [S.level, tierIx, nickName, S.gender].join('|');
    if (!force && mpCache.sig === sig) return;
    mpCache.sig = sig;
    applyTierLook(elMiniProfile, tierIx);
    if (elMpLv) elMpLv.textContent = 'Lv.' + S.level;
    if (elMpTierName) elMpTierName.textContent = tier.name;
    if (elMpNick) elMpNick.textContent = nickName;
    setEmblem(elMpTierIco, tierIx);
    elMiniProfile.setAttribute('aria-label', nickName + ' · Lv.' + S.level + ' · 승급 ' + tier.name + ' · 종합 능력치 열기');
  }

  // ── 📊 종합 능력치 모델 (모든 값 = 실제 라이브 계산값) ──
  function numStr1(v) { const r = Math.round((+v || 0) * 10) / 10; return (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : r.toFixed(1); }
  function signedPctStr(v) { const n = +v || 0; return (n < 0 ? '−' : '+') + numStr1(Math.abs(n)) + '%'; }
  function mulStr(v, digits) { const d = digits == null ? 2 : digits; const r = Math.round((+v || 0) * Math.pow(10, d)) / Math.pow(10, d); return '×' + String(r); }
  function commaStr(n) { try { return Math.round(+n || 0).toLocaleString('en-US'); } catch (e) { return String(Math.round(+n || 0)); } }
  function missionsBestStage() {
    try { const o = JSON.parse(localStorage.getItem('v2.missions.all') || '{}'); const n = parseInt(o && o.maxStage, 10); return isFinite(n) ? n : 0; } catch (e) { return 0; }
  }
  function skillFamilyTotal() {
    if (skillFamTotalCache) return skillFamTotalCache;
    const m = {}; (S10 ? S10.LIST : []).forEach(function (it) { m[it.family] = 1; });
    skillFamTotalCache = Object.keys(m).length || 0;
    return skillFamTotalCache;
  }

  function statsModel() {
    const C = window.V2Combat, E = window.V2Equip3, D = S10;
    const st = combat.stats();
    const tot = combat.equipTotals();
    const tiers = C.PROMO.tiers;
    const tierIx = Math.max(0, Math.min(tiers.length - 1, S.promoTier | 0));
    const tier = tiers[tierIx];
    const expNeed = Math.max(1, C.expNeed(S.level));
    const expBarPct = Math.max(0, Math.min(100, (S.exp / expNeed) * 100));
    const expOver = S.exp >= expNeed;

    // ── 종합 전투력(CP) = 공격 지수[ATK × 기대 배율 × 공속] + 생존 지수[최대 HP × 0.5] ──
    //    기대 배율 = 1 + 치확×(치피−1) + 성운확률×(성운배율−치피)   (성운은 치명타 위에 추가되는 배수)
    const critAdd = st.crit * Math.max(0, st.critMult - 1);
    const nebAdd = st.nebulaUnlocked ? st.nebula * Math.max(0, st.nebulaMult - st.critMult) : 0;
    const expectMul = 1 + critAdd + nebAdd;
    const atkIndex = st.atk * expectMul * st.spd;
    const hpIndex = st.maxHp * 0.5;
    const cp = Math.round(atkIndex + hpIndex);

    // ── 장착 스킬에서 나오는 값: 불굴의 보호막 / 황금 수확 ──
    let shieldId = null, shieldIt = null, harvestId = null;
    for (let i = 0; i < S.skills.slots.length; i++) {
      const sid = S.skills.slots[i]; if (!sid) continue;
      const it = D.byId(sid); if (!it) continue;
      if (it.family === 'sun_shield') { shieldId = sid; shieldIt = it; }
      if (it.family === 'golden_harvest') harvestId = sid;
    }
    let shieldPct = 0, shieldDr = 0, shieldDur = 0, shieldVal = 0;
    if (shieldId && shieldIt) {
      const slv = S.skills.lv[shieldId] || 1;
      shieldPct = D.pct(shieldId, slv);
      shieldDr = Math.min(50, +((shieldIt.dr || 0) * D.pctMul(slv)).toFixed(1));
      shieldDur = shieldIt.dur || 0;
      shieldVal = Math.round(st.maxHp * shieldPct / 100);
    }
    const harvestPct = +st.harvestPct || 0;
    const luckPct = Math.max(0, (+st.goldPct || 0) - harvestPct);
    const expMulPct = +st.expPct || 0;

    // ── 골드 배수: 영구 층 배수(stageGoldMult) + 현재 스테이지 최종 배수(goldGain / 기본 처치골드) ──
    const floorMul = C.stageGoldMult(S.stage);
    const nxtFloorStage = (Math.floor(S.stage / 10) + 1) * 10;
    const nxtFloorMul = C.stageGoldMult(nxtFloorStage);
    const baseKill = Math.max(1, Math.round(5 * Math.pow(1.16, S.stage - 1)));
    const killGoldNow = combat.goldGain(S.stage, false);
    const paceMulNow = (C.paceRewardMul ? C.paceRewardMul(S.stage) : 1);
    const goldFinalMul = Math.max(0, killGoldNow / (baseKill * paceMulNow));   // 🚀🌌 paceRewardMul(100/N) 은 배수 표기에서 제외 — 기존 ‘층 배수×운·수확’ 그대로

    // ── 도감: 스킬 계열 보유 / 장비 보유 ──
    const famSeen = {};
    for (const id in S.skills.owned) { if ((S.skills.owned[id] | 0) > 0) { const it = D.byId(id); if (it) famSeen[it.family] = 1; } }
    const skillFams = Object.keys(famSeen).length;
    const skillFamAll = skillFamilyTotal();
    const eqCount = { weapon: 0, armor: 0, ring: 0 };
    for (const id in S.weapons) if ((S.weapons[id] | 0) > 0) { const it = E.byId(id); if (it && it.cat === 'weapon') eqCount.weapon++; }
    for (const id in S.armorOwned) if ((S.armorOwned[id] | 0) > 0) { const it = E.byId(id); if (it && it.cat === 'armor') eqCount.armor++; }
    for (const id in S.ringOwned) if ((S.ringOwned[id] | 0) > 0) { const it = E.byId(id); if (it && it.cat === 'ring') eqCount.ring++; }
    const eqTotal = E.ITEMS.weapon.length + E.ITEMS.armor.length + E.ITEMS.ring.length;
    const eqOwn = eqCount.weapon + eqCount.armor + eqCount.ring;

    // ── 현재 장착 스킬 8개 미니 아이콘 ──
    const eqSkills = [];
    for (let i = 0; i < SLOT_MAX; i++) {
      const sid = S.skills.slots[i] || null;
      const it = sid ? D.byId(sid) : null;
      if (!it) { eqSkills.push(null); continue; }
      const gi = D.gradeInfo(it.grade);
      eqSkills.push({ id: sid, name: it.name, grade: it.grade, gradeName: gi.name, col: gi.col, glow: gi.glow, icon: it.icon, lv: S.skills.lv[sid] || 1 });
    }

    const bestStage = Math.max(S.stage | 0, missionsBestStage());
    const slv = slvState();
    const heroHpNow = Math.max(0, Math.round(S.heroHp == null ? st.maxHp : S.heroHp));
    const SV_ROOM = (window.V2Combat && window.V2Combat.CFG && window.V2Combat.CFG.SURVIVAL) || { regenPerSec: 0.008 };
    const SV_NOW = (combat.survivalInfo ? combat.survivalInfo() : null);   // 🍼 1~15층 초반 완화 반영 — 지금 층의 실제 초당 회복
    const regenNow = SV_NOW ? SV_NOW.regenPerSec : SV_ROOM.regenPerSec;
    const needStage = C.stageNeed(S.stage);

    const atkTiles = [
      { k: 'atk', lb: '공격력', val: fmtBig(st.atk), cls: 'gold', sub: '기본 ' + fmtBig(st.baseAtk) + ' × ' + st.atkMult.toFixed(3) + '× · STR +' + (2 * (S.st.str | 0)) + '%' },
      { k: 'crit', lb: '치명타 확률', val: fmtPct1(st.crit), cls: 'cyan', sub: 'Lv.' + (S.lv.crit | 0) + ' / ' + C.CRIT_MAX_LV + ' · 0.1% × Lv' },
      { k: 'critDmg', lb: '치명타 피해', val: fmtPctInt(st.critMult), cls: 'gold', sub: '×' + st.critMult.toFixed(2) + ' · CRI +' + (5 * (S.st.crit | 0)) + '%' + (st.critDmgPct ? ' · 성좌 +' + numStr1(st.critDmgPct) + '%' : '') },
      { k: 'nebulaRate', lb: '성운의 일격 확률', val: fmtPct1(st.nebula), cls: 'violet', sub: st.nebulaUnlocked ? ('Lv.' + (S.lv.nebula | 0) + ' / ' + C.NEBULA_MAX_LV + ' · 0.1% × Lv') : '치명타 확률 100% 달성 시 해금' },
      { k: 'nebulaMul', lb: '성운 피해 배율', val: '×' + st.nebulaMult.toFixed(1), cls: 'violet', sub: '치명 ×' + st.critMult.toFixed(2) + ' 위에 추가되는 배수' },
      { k: 'atkSpd', lb: '공격 속도 / 배속', val: '×' + (+st.spd || 1).toFixed(2), cls: 'cyan', sub: '배속 ' + speedMode + '× · 상한 ' + (st.spdCap || 2.5) + '×' },
    ];

    const survTiles = [
      { k: 'maxHp', lb: '최대 HP', val: fmtBig(st.maxHp), cls: 'green', sub: '기본 ' + fmtBig(st.baseHp) + ' × HP·증폭 ' + st.hpMult.toFixed(3) + '×' },
      { k: 'curHp', lb: '현재 HP', val: fmtBig(heroHpNow), cls: 'green', sub: '최대 ' + fmtBig(st.maxHp) + '의 ' + (st.maxHp ? ((heroHpNow / st.maxHp) * 100).toFixed(1) : '100.0') + '%' + (S.heroHp <= 0 ? ' · 쓰러짐' : '') },
      { k: 'regen', lb: '초당 회복', val: fmtBig(Math.round(st.maxHp * regenNow)), cls: 'green', sub: '최대 HP의 ' + (regenNow * 100).toFixed(1) + '% / 초 (자연 회복)' + (regenNow > SV_ROOM.regenPerSec ? ' · 초반 완화' : '') },
      shieldId
        ? { k: 'shield', lb: '보호막 (불굴의 보호막)', val: fmtBig(shieldVal), cls: 'cyan', sub: '최대 HP ' + numStr1(shieldPct) + '% · 받는 피해 −' + numStr1(shieldDr) + '% · ' + numStr1(shieldDur) + '초' }
        : { k: 'shield', lb: '보호막 (불굴의 보호막)', val: '미장착', cls: 'muted', sub: '불굴의 보호막 장착 시 최대 HP 비례' },
      { k: 'shieldDr', lb: '보호막 피해 감소', val: shieldId ? ('−' + numStr1(shieldDr) + '%') : '—', cls: shieldId ? 'cyan' : 'muted', sub: shieldId ? '보호막 활성 중 받는 피해 감소' : '장착 시 표시' },
    ];

    // ── 👑 총 보유 효과 (PREVIEW 2026-12-26 UI 정리) — 장비 3부위 + 성장 STR·CRI·LUK 보유 효과를 프로필 팝업 안 한 섹션에 통합 ──
    //    · '장비 보유 효과' wide 타일 3칸: 무기 ATK / 방어구 HP / 반지 증폭 (보유 누적 % · 장착 %)
    //    · '성장 보유 효과' wide 타일 3칸: STR 공격력 / CRI 치명타 피해 / LUK 골드
    const ownedTiles = [
      { k: 'equipOwned', lb: '장비 보유 효과', wide: true, chips: [
        { key: 'weaponOwned', tag: '무기', name: 'ATK', val: signedPctStr(tot.weaponOwned), cls: 'gold', sub: '총 +' + numStr1(tot.weapon) + '% · 장착 +' + numStr1(tot.weaponEquip) + '%' },
        { key: 'armorOwned', tag: '방어구', name: 'HP', val: signedPctStr(tot.armorOwned), cls: 'green', sub: '총 +' + numStr1(tot.armor) + '% · 장착 +' + numStr1(tot.armorEquip) + '%' },
        { key: 'ringAmp', tag: '반지', name: '증폭', val: signedPctStr(tot.ring), cls: 'cyan', sub: '장착 +' + numStr1(tot.ringEquip) + '% · 보유 +' + numStr1(tot.ringOwned) + '%' },
      ] },
      { k: 'growthOwned', lb: '성장 보유 효과', wide: true, chips: [
        { key: 'strOwned', tag: 'STR', name: '공격', val: signedPctStr(2 * (S.st.str | 0)), cls: 'gold', sub: 'Lv.' + (S.st.str | 0) + ' · +2% / P' },
        { key: 'criOwned', tag: 'CRI', name: '치명타 피해', val: signedPctStr(5 * (S.st.crit | 0)), cls: 'violet', sub: 'Lv.' + (S.st.crit | 0) + ' · +5% / P' },
        { key: 'lukOwned', tag: 'LUK', name: '골드', val: signedPctStr(4 * (S.st.gold | 0)), cls: 'green', sub: 'Lv.' + (S.st.gold | 0) + ' · +4% / P' },
      ] },
    ];

    const recTiles = [
      { k: 'bestStage', lb: '최고 스테이지', val: String(bestStage), cls: 'gold', sub: '업적 최고 기록' },
      { k: 'stageNow', lb: '현재 스테이지', val: String(S.stage), cls: 'gold', sub: S.stageKills + ' / ' + needStage + (C.isBossStage(S.stage) ? ' · BOSS' : ' 처치') },
      { k: 'kills', lb: '총 처치 수', val: fmtBig(S.kills), cls: 'cyan', sub: commaStr(S.kills) + '마리' },
      { k: 'skillDex', lb: '스킬 도감', val: skillFams + '/' + skillFamAll, cls: 'violet', sub: '보유 계열 ' + skillFams + ' · 전체 ' + skillFamAll + '계열' },
      { k: 'eqDex', lb: '장비 도감', val: eqOwn + '/' + eqTotal, cls: 'gold', sub: '무기 ' + eqCount.weapon + ' · 방어구 ' + eqCount.armor + ' · 반지 ' + eqCount.ring + ' (각 24종)' },
      { k: 'goldHave', lb: '보유 재화', val: fmtBig(S.gold), cls: 'gold', sub: '💎 ' + fmtBig(S.gems) + ' · ✨ 가루 ' + fmtBig(S.dust) },
    ];

    return {
      tierIx: tierIx, tierName: tier.name, tierMul: tier.mul, tierMulText: promoFmtMul(tier.mul),
      level: S.level, expBarPct: +expBarPct.toFixed(1), expNeed: expNeed, expOver: expOver,
      cp: cp, cpSub: '공격 지수 ' + fmtBig(atkIndex) + ' + 생존 지수 ' + fmtBig(hpIndex) + ' · 기대 배율 ×' + expectMul.toFixed(2),
      atkIndex: Math.round(atkIndex), hpIndex: Math.round(hpIndex), expectMul: +expectMul.toFixed(3),
      gender: S.gender, nickname: nickName,
      sections: [
        { id: 'atk',  ico: '⚔️', title: '공격', note: '', items: atkTiles },
        { id: 'surv', ico: '🛡️', title: '생존', note: '', items: survTiles },
        { id: 'own',  ico: '👑', title: '총 보유 효과', note: '장비 3부위 + 성장 STR·CRI·LUK', items: ownedTiles },
        { id: 'rec',  ico: '🏆', title: '기록·도감', note: '', items: recTiles, skills: eqSkills },
      ],
      raw: { atk: st.atk, maxHp: st.maxHp, crit: st.crit, critMult: st.critMult, nebula: st.nebula, nebulaMult: st.nebulaMult, spd: st.spd,
        tot: tot, floorMul: floorMul, goldFinalMul: +goldFinalMul.toFixed(3), killGoldNow: killGoldNow, harvestPct: harvestPct, luckPct: luckPct,
        shieldPct: shieldPct, shieldDr: shieldDr, shieldVal: shieldVal, skillFams: skillFams, skillFamAll: skillFamAll, eqOwn: eqOwn, eqTotal: eqTotal, kills: S.kills, bestStage: bestStage },
    };
  }

  function tileHtml(it) {
    if (it.chips) {
      let c = '<div class="st-tile wide st-own" data-k="' + it.k + '"><span class="st-tile-lb">' + it.lb + '</span><div class="st-own-row">';
      for (let i = 0; i < it.chips.length; i++) {
        const q = it.chips[i];
        c += '<div class="st-own-chip" data-k="' + q.key + '">' +
          '<span class="st-own-cap"><i>' + q.tag + '</i>' + q.name + '</span>' +
          '<b class="st-own-val ' + (q.cls || '') + '" data-v>' + q.val + '</b>' +
          '<span class="st-own-sub">' + (q.sub || '') + '</span></div>';
      }
      return c + '</div></div>';
    }
    return '<div class="st-tile' + (it.wide ? ' wide' : '') + '" data-k="' + it.k + '">' +
      '<span class="st-tile-lb">' + it.lb + '</span>' +
      '<b class="st-tile-val ' + (it.cls || '') + '" data-v>' + it.val + '</b>' +
      '<span class="st-tile-sub">' + (it.sub || '') + '</span></div>';
  }
  function skillsTileHtml(slots) {
    const eqN = (slots || []).slice(0, SLOT_MAX).filter(function (v) { return !!v; }).length;
    let h = '<div class="st-tile wide" data-k="equippedSkills"><span class="st-tile-lb">현재 장착 스킬 ' + eqN + '/' + SLOT_MAX + '</span><div class="st-skills">';
    for (let i = 0; i < SLOT_MAX; i++) {
      const s = slots[i];
      if (!s) { h += '<div class="st-sk empty" data-id=""><span class="st-sk-ico" aria-hidden="true">—</span><span class="st-sk-nm">빈 슬롯</span></div>'; continue; }
      h += '<div class="st-sk" data-id="' + s.id + '" title="' + s.name + ' · ' + s.gradeName + ' Lv.' + s.lv + '" style="--gc:' + s.col + ';--gg:' + s.glow + '">' +
        '<span class="st-sk-ico"><img class="st-sk-img" data-icon="' + s.icon + '" alt="' + s.name + '" draggable="false"><i class="st-sk-lv">Lv.' + s.lv + '</i></span>' +
        '<span class="st-sk-nm">' + s.name + '</span></div>';
    }
    h += '</div></div>';
    return h;
  }

  function renderStatsHeader(m) {
    applyTierLook(elSt, m.tierIx);
    if (elStNick) elStNick.textContent = nickName;
    if (elStLv) elStLv.textContent = 'Lv.' + m.level;
    if (elStExpFill) elStExpFill.style.width = m.expBarPct.toFixed(1) + '%';
    if (elStExpPct) elStExpPct.textContent = m.expBarPct.toFixed(1) + '%';
    if (elStTierName) elStTierName.textContent = m.tierName;
    if (elStTierMul) elStTierMul.textContent = 'ATK ' + m.tierMulText;
    if (elStTierChip) elStTierChip.setAttribute('aria-label', '승급 티어 ' + m.tierName + ' · ATK ' + m.tierMulText);
    setEmblem(elStTierIco, m.tierIx);
    if (elStCp) elStCp.textContent = fmtBig(m.cp);
    if (elStCpSub) elStCpSub.textContent = m.cpSub;
    if (elStCpBox) elStCpBox.setAttribute('aria-label', '종합 전투력 ' + fmtBig(m.cp) + ' · ' + m.cpSub);
    if (elStCpBox) elStCpBox.title = 'CP = ATK × (1 + 치확×(치피−1) + 성운확률×(성운배율−치피)) × 공속 + 최대 HP × 0.5';
    if (elStMale) { const on = S.gender !== 'female'; elStMale.classList.toggle('on', on); elStMale.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    if (elStFemale) { const on = S.gender === 'female'; elStFemale.classList.toggle('on', on); elStFemale.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    if (elStExpFill && elStExpFill.parentNode) elStExpFill.parentNode.setAttribute('aria-valuenow', String(m.expBarPct));
  }

  function renderStats(force) {
    if (!elSt) return;
    const m = statsModel();
    const sig = JSON.stringify(m);
    if (!force && sig === stSig) return;
    stSig = sig;
    renderStatsHeader(m);
    if (!elStBody) return;
    let h = '';
    for (let i = 0; i < m.sections.length; i++) {
      const sec = m.sections[i];
      h += '<div class="st-sec"><span class="st-sec-ico" aria-hidden="true">' + sec.ico + '</span><h3 class="st-sec-h">' + sec.title + '</h3><i class="st-sec-line" aria-hidden="true"></i>' + (sec.note ? '<span class="st-sec-note">' + sec.note + '</span>' : '') + '</div><div class="st-grid" data-sec="' + sec.id + '">';
      for (let j = 0; j < sec.items.length; j++) h += tileHtml(sec.items[j]);
      if (sec.skills) h += skillsTileHtml(sec.skills);
      h += '</div>';
    }
    elStBody.innerHTML = h;
    // 스킬 미니 아이콘 — pack shim 경유 (img.src 대입 → __V2PACK data URL 치환)
    const imgs = elStBody.querySelectorAll('img.st-sk-img');
    for (let i = 0; i < imgs.length; i++) { const k = imgs[i].getAttribute('data-icon') || ''; if (k) imgs[i].src = k; }
  }

  function openStats() {
    if (!elSt) return false;
    statsOpen = true;
    cancelNickEdit();
    stSig = '';
    elSt.classList.add('on');
    elSt.setAttribute('aria-hidden', 'false');
    if (elStBody) elStBody.scrollTop = 0;
    paintProfilePortraits();
    renderStats(true);
    try { Sound.ui(); } catch (e) { /* noop */ }
    return true;
  }
  function closeStats() {
    if (!elSt || !elSt.classList.contains('on')) return false;
    statsOpen = false;
    cancelNickEdit();
    elSt.classList.remove('on');
    elSt.setAttribute('aria-hidden', 'true');
    try { Sound.ui(); } catch (e) { /* noop */ }
    return true;
  }

  // ── 닉네임 인라인 편집 (연필 버튼 → input · 저장 = v2.nickname · 최대 12자 · 빈 값은 기본값) ──
  function startNickEdit() {
    if (!elStNickEdit || !elStNickInput) return false;
    if (elStNameRow) elStNameRow.hidden = true;
    elStNickEdit.hidden = false;
    elStNickInput.value = nickName;
    try { elStNickInput.focus(); elStNickInput.select(); } catch (e) { /* noop */ }
    return true;
  }
  function cancelNickEdit() {
    if (elStNickEdit) elStNickEdit.hidden = true;
    if (elStNameRow) elStNameRow.hidden = false;
  }
  function commitNickEdit() {
    if (!elStNickInput) return false;
    const raw = String(elStNickInput.value || '').replace(/\s+/g, ' ').trim().slice(0, NICK_MAX);
    const next = raw || NICK_DEFAULT;
    const changed = next !== nickName;
    nickName = next;
    saved.nickname = nickName;
    try { localStorage.setItem(K.nickname, nickName); } catch (e) { /* noop */ }
    cancelNickEdit();
    mpCache.sig = '';
    refreshMiniProfile(true);
    stSig = '';
    renderStats(true);
    try { if (changed) Sound.claim(); else Sound.ui(); } catch (e) { /* noop */ }
    return true;
  }
  function cancelNickEditUi() { cancelNickEdit(); try { Sound.ui(); } catch (e) { /* noop */ } }

  // ── 남/여 전환 (팝업 헤더) — combat.setGender + v2.gender 저장 + 초상화(미니·팝업·Lv 스트립) 즉시 갱신 ──
  function setGenderFromUi(g) {
    const ng = g === 'female' ? 'female' : 'male';
    if (S.gender === ng) return false;
    combat.setGender(ng);
    saveOne('gender', S.gender);
    try { Sound.ui(); } catch (e) { /* noop */ }
    paintPortrait();
    hudCache.gender = undefined;
    mpCache.sig = '';
    refreshMiniProfile(true);
    refreshHud();
    stSig = '';
    renderStats(true);
    return true;
  }

  if (elMiniProfile) elMiniProfile.addEventListener('click', function () { openStats(); });
  if (elStClose) elStClose.addEventListener('click', function () { closeStats(); });
  if (elSt) elSt.addEventListener('click', function (e) {
    if (e.target === elSt || (e.target && e.target.classList && e.target.classList.contains('st-pos'))) closeStats();
  });
  if (elStEdit) elStEdit.addEventListener('click', function () { startNickEdit(); });
  if (elStNickOk) elStNickOk.addEventListener('click', function () { commitNickEdit(); });
  if (elStNickCancel) elStNickCancel.addEventListener('click', function () { cancelNickEditUi(); });
  if (elStNickInput) elStNickInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); commitNickEdit(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelNickEditUi(); }
  });
  if (elStMale) elStMale.addEventListener('click', function () { setGenderFromUi('male'); });
  if (elStFemale) elStFemale.addEventListener('click', function () { setGenderFromUi('female'); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !statsOpen) return;
    if (elStNickEdit && !elStNickEdit.hidden) { cancelNickEditUi(); return; }
    closeStats();
  });

  refreshMiniProfile(true);
  paintProfilePortraits();

  refreshPromotion(true);

  // 검증 훅 공용 — 요소 사각형(정수 px)
  function rcOf(el) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
  }

  // ════════════════════════════════════════════════════════════════════
  //  ⚙️ 설정 팝업 · ≡ 메뉴 드로어 (PREVIEW 2026-12-27)
  //   · 상단 우측 정리: 🔊/🔇 음소거 · 🎵 BGM · 📖 스토리 · 📋 미션 버튼 → ⚙️ 설정 + ≡ 메뉴(접힘 기본)
  //   · 🔊 사운드: BGM·SFX 볼륨 슬라이더(0~100%) → engine/sfx.js GainNode 실시간 · v2.audioCfg JSON 1키 저장
  //   · 전체 음소거 ↔ v2.mute 완전 동기화 · 📖 [프롤로그 다시 보기] → 8컷 프롤로그 openPrologue('game') · 설정 자동 닫힘
  //   · ≡ 메뉴: 📢 공지사항(#noticeModal) · 📬 우편함(#mailModal · 빈 상태) · 📋 일일 미션(기존 #missionModal)
  //   · 볼륨·UI 는 렌더/FX 사이드이펙트 전용 — 게임 상태·전투 RNG·기존 세이브 키에 영향 0
  // ════════════════════════════════════════════════════════════════════
  const elSettingsBtn = document.getElementById('settingsBtn');
  const elSettingsModal = document.getElementById('settingsModal');
  const elSetCard = document.getElementById('setCard');
  const elSetClose = document.getElementById('setClose');
  const elSetBody = document.getElementById('setBody');
  const elSetSound = document.getElementById('setSound');
  const elSetBgmVol = document.getElementById('setBgmVol');
  const elSetSfxVol = document.getElementById('setSfxVol');
  const elSetBgmVal = document.getElementById('setBgmVal');
  const elSetSfxVal = document.getElementById('setSfxVal');
  const elSetMute = document.getElementById('setMute');
  const elSetStory = document.getElementById('setStory');
  const elSetProgress = document.getElementById('setProgress');
  const elMenuBtn = document.getElementById('menuBtn');
  const elMenuDrawer = document.getElementById('menuDrawer');
  const elMenuNotice = document.getElementById('menuNotice');
  const elMenuNoticeBadge = document.getElementById('menuNoticeBadge');   // 🆕 v2.7 — 읽지 않은 공지 N 배지
  const elMenuMail = document.getElementById('menuMail');
  const elNoticeModal = document.getElementById('noticeModal');
  const elNtClose = document.getElementById('ntClose');
  const elMailModal = document.getElementById('mailModal');
  const elMlClose = document.getElementById('mlClose');
  const elMlList = document.getElementById('mlList');
  const elMlEmpty = document.getElementById('mlEmpty');
  const elMlSub = document.getElementById('mlSub');
  const elMenuMailDot = document.getElementById('menuMailDot');
  const elMlCard = document.getElementById('mlCard');
  const elMlBody = document.getElementById('mlBody');
  const elMlGain = document.getElementById('mlGain');
  const setSt = { open: false };
  const menuSt = { open: false };

  // ════════════════════════════════════════════════════════════════════
  //  📡 원격 운영(Live-Ops) — GitHub Pages status.json 1개로 원격 제어 (PREVIEW 2026-12-28)
  //   · STATUS_URL: https://sksmasla15-debug.github.io/star-hero-privacy/status.json (GitHub Pages · 서버비 0원)
  //   · CURRENT_VERSION_CODE 는 android-release/star-hero-v2/version.json 의 versionCode 와 같은 값(4 · v2.8 에서 1→4 로 동기화 · 1.0.3 = 1.0.3/4)
  //   · 앱 시작 + visibilitychange(포그라운드 복귀 · 60초 쿨다운) + [다시 확인] 에서 fetch
  //   · 타임아웃 3.0초(AbortController) · 오프라인/실패/파싱 오류는 완전 무음 무시 (정상 플레이)
  //   · 상태 변수는 우편 병합(mailList)보다 먼저 초기화돼야 해서 우편함 섹션 위에 둔다
  // ════════════════════════════════════════════════════════════════════
  const OPS = {
    STATUS_URL: 'https://sksmasla15-debug.github.io/star-hero-privacy/status.json',
    CURRENT_VERSION_CODE: 4,   // 🛠️ v2.8: android-release/star-hero-v2/version.json versionCode(4) 와 동기화 (구 1 → minVersionCode 2~4 한 줄로 최신 앱까지 잠기던 문제 해결)
    TIMEOUT_MS: 3000,
    COOLDOWN_MS: 60000,
    DEFAULT_STORE_URL: 'https://play.google.com/store/apps/details?id=com.bassakgames.starhero',
  };
  const opsSt = {
    gate: null,              // null | 'maintenance' | 'update'
    gateOpen: false,
    paused: false,           // 게이트 열림 중 게임 루프 정지 (frame() 에서 raw = 0)
    fetching: false,
    lastFetchAt: 0,          // 마지막 fetch 시각 (visibilitychange 60초 쿨다운 기준)
    lastOkAt: 0,             // 마지막 정상 파싱 시각
    lastError: null,         // null | 'timeout' | 'network' | 'parse' | 'http' (검증용 · 콘솔 출력 없음)
    data: null,              // 마지막으로 적용한 status.json (정규화본)
    remoteNotices: [],       // status.json notices 병합분 (최신 상단)
    remoteMails: [],         // status.json mails 병합분 (최신 상단)
    noticeSig: '[]',         // 원격 공지 서명 (바뀔 때만 공지 DOM 재구성)
    retrying: false,
  };

  // ════════════════════════════════════════════════════════════════════
  //  📬 우편함 — 출시 오픈 기념 우편 2통 (PREVIEW 2026-12-27)
  //   · 영구 1회 수령: v2.mail = { claimed: { '<우편 id>': 1 } } — 기존 수령 id·알 수 없는 필드는 그대로 보존
  //   · 이미 받은 id 와 절대 충돌하지 않는 고유 id (open_gift_20261227 · open_attend_ach_20261227)
  //   · 미수령 시 ≡ 메뉴 → 📬 우편함 빨간 점 + ≡ 총 보상 합산, 수령 시 소등 · 토스트 + gain + SFX claim
  // ════════════════════════════════════════════════════════════════════
  const MAIL_ITEMS = [
    { id: 'open_v37_gift_20270102', icon: '🎉', tag: '전환 기념', title: 'v3.7 통합 개편 기념 선물',
      desc: '다이아 ×100 · 골드 ×10 · 레벨 1000 개편을 기념해 드려요. 전환 보상 100,000💎 + 30연차권 1장(9,000💎 상당) = 109,000💎! 기존 투자 SP 는 그대로 남아 있어요.',
      gems: 109000, dust: 0 },
    { id: 'open_gift_20261227', icon: '🎁', tag: '오픈 기념', title: '오픈 기념 선물',
      desc: '별빛 용사 키우기 정식 오픈을 기념해 드리는 선물이에요. 지금 바로 받아 두세요! (v3.7 다이아 ×100 적용)',
      gems: 30000, dust: 10000 },
    { id: 'open_attend_ach_20261227', icon: '📅', tag: '보상', title: '매일 7일 출석 & 업적 보상 안내',
      desc: '≡ 메뉴의 7일 출석 체크와 누적 업적에서도 매일 별빛 다이아와 별빛 가루를 받을 수 있어요.',
      gems: 5000, dust: 0 },
  ];
  const mailSt = { open: false, sig: '' };
  let mailData = { claimed: {} };
  (function loadMail() {
    try {
      const raw = lsGet(K.mail);
      if (!raw) return;
      const o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      const c = o.claimed;
      if (Array.isArray(c)) c.forEach(function (id) { if (id) mailData.claimed[String(id)] = 1; });
      else if (c && typeof c === 'object') for (const id in c) if (c[id]) mailData.claimed[id] = 1;
      for (const k in o) if (k !== 'claimed') mailData[k] = o[k];   // 기존 알 수 없는 필드도 보존
    } catch (e) { mailData = { claimed: {} }; }
  })();
  function saveMail() {
    try { localStorage.setItem(K.mail, JSON.stringify(mailData)); } catch (e) { /* noop */ }
  }
  // 기본 우편 + 원격 우편(status.json mails) 병합 — id 기준 중복 제거 (원격이 먼저 · 최신 상단)
  function allMailDefs() {
    const out = [];
    const seen = {};
    const add = function (m) { if (!m || !m.id || seen[m.id]) return; seen[m.id] = 1; out.push(m); };
    for (let i = 0; i < opsSt.remoteMails.length; i++) add(opsSt.remoteMails[i]);
    for (let i = 0; i < MAIL_ITEMS.length; i++) add(MAIL_ITEMS[i]);
    return out;
  }
  function mailEsc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function mailList() {
    return allMailDefs().map(function (m) {
      const got = !!mailData.claimed[m.id];
      return { id: m.id, icon: m.icon, tag: m.tag, title: m.title, desc: m.desc, gems: m.gems | 0, dust: m.dust | 0, claimed: got, can: !got, remote: !!m.remote };
    });
  }
  function mailUnclaimed() { return mailList().filter(function (m) { return m.can; }).length; }
  function mailRewardHtml(m) {
    let h = '';
    if (m.gems) h += '<span class="ml-rw gem">' + MS_GEM_SVG + '<b>' + plainNum(m.gems) + '</b></span>';
    if (m.dust) h += '<span class="ml-rw dust">' + dustImg('ml-dust') + '<b>' + plainNum(m.dust) + '</b></span>';
    return h;
  }
  function mailRewardShort(m) {
    const p = [];
    if (m.gems) p.push('💎 ' + plainNum(m.gems));
    if (m.dust) p.push('✨ ' + plainNum(m.dust));
    return p.join(' + ');
  }
  function mailRowHtml(m) {
    const rw = mailRewardShort(m);
    const esc = mailEsc;
    const aria = esc(m.title + ' · ' + (rw || '보상 없음') + (m.claimed ? ' · 수령 완료' : ' · 받기'));
    return '<button class="ml-item' + (m.claimed ? ' claimed' : ' can') + (m.remote ? ' ml-remote' : '') + '" type="button" role="listitem" data-mailid="' + esc(m.id) + '"' + (m.can ? '' : ' disabled') + ' aria-label="' + aria + '">' +
      '<span class="ml-ico" aria-hidden="true">' + esc(m.icon) + '</span>' +
      '<span class="ml-main">' +
        '<span class="ml-top"><b class="ml-title">' + esc(m.title) + '</b><i class="ml-tag">' + esc(m.tag) + '</i></span>' +
        '<span class="ml-desc">' + esc(m.desc) + '</span>' +
        '<span class="ml-rw-row">' + mailRewardHtml(m) + '</span>' +
      '</span>' +
      '<span class="ml-cta">' + (m.claimed ? '✓ 완료' : '받기') + '</span>' +
    '</button>';
  }

  function syncSettingsAudioUi() {
    const bv = Math.max(0, Math.min(100, Math.round(+saved.bgmVol || 0)));
    const sv = Math.max(0, Math.min(100, Math.round(+saved.sfxVol || 0)));
    if (elSetBgmVol) { elSetBgmVol.value = String(bv); elSetBgmVol.style.setProperty('--p', bv + '%'); elSetBgmVol.setAttribute('aria-valuetext', bv + '%'); }
    if (elSetSfxVol) { elSetSfxVol.value = String(sv); elSetSfxVol.style.setProperty('--p', sv + '%'); elSetSfxVol.setAttribute('aria-valuetext', sv + '%'); }
    if (elSetBgmVal) elSetBgmVal.textContent = bv + '%';
    if (elSetSfxVal) elSetSfxVal.textContent = sv + '%';
    if (elSetMute) elSetMute.setAttribute('aria-checked', saved.mute ? 'true' : 'false');
    if (elSetSound) elSetSound.classList.toggle('muted', !!saved.mute);
  }

  function persistAudioCfg() {
    saved.bgmVol = Math.max(0, Math.min(100, Math.round(+saved.bgmVol || 0)));
    saved.sfxVol = Math.max(0, Math.min(100, Math.round(+saved.sfxVol || 0)));
    saved.bgm = saved.bgmVol > 0;   // v2.bgm('1'/'0') 은 BGM 볼륨 > 0 과 항상 동기
    try { localStorage.setItem(K.audioCfg, JSON.stringify({ bgm: saved.bgmVol, sfx: saved.sfxVol })); } catch (e) { /* 저장 실패해도 이번 세션 볼륨은 적용 */ }
    saveOne('bgm', saved.bgm ? '1' : '0');
  }

  function settingsProgressText() {
    const tiers = (window.V2Combat && window.V2Combat.PROMO) ? window.V2Combat.PROMO.tiers : null;
    const tier = tiers ? tiers[Math.max(0, Math.min(tiers.length - 1, S.promoTier | 0))] : null;
    return 'STAGE ' + Math.max(1, S.stage | 0) + ' · Lv.' + Math.max(1, S.level | 0) + (tier ? ' · ' + tier.name : '');
  }

  function openSettings() {
    if (!elSettingsModal) return false;
    closeMenu(); closeNotice(); closeMail(); closeFeedback(); closeAdScroll(); closeAttend(); closeAch();
    if (elSetProgress) elSetProgress.textContent = settingsProgressText();
    setSt.open = true;
    refreshSound();
    try { bkRefreshLast(); } catch (e) {}
    try { psSyncIdleUi(); } catch (e) {}
    try { fpsSyncUi(); } catch (e) {}
    document.body.classList.add('set-open');
    elSettingsModal.classList.add('on');
    elSettingsModal.setAttribute('aria-hidden', 'false');
    if (elSettingsBtn) elSettingsBtn.classList.add('open');
    if (elSetCard) { elSetCard.classList.remove('pop'); void elSetCard.offsetWidth; elSetCard.classList.add('pop'); }
    return true;
  }
  function closeSettings() {
    if (!elSettingsModal || !setSt.open) return false;
    setSt.open = false;
    document.body.classList.remove('set-open');
    elSettingsModal.classList.remove('on');
    elSettingsModal.setAttribute('aria-hidden', 'true');
    if (elSettingsBtn) elSettingsBtn.classList.remove('open');
    return true;
  }

  function openMenu() {
    if (!elMenuDrawer) return false;
    closeAdScroll();
    menuSt.open = true;
    elMenuDrawer.classList.add('open');
    elMenuDrawer.setAttribute('aria-hidden', 'false');
    if (elMenuBtn) elMenuBtn.setAttribute('aria-expanded', 'true');
    return true;
  }
  function closeMenu() {
    if (!elMenuDrawer || !menuSt.open) return false;
    menuSt.open = false;
    elMenuDrawer.classList.remove('open');
    elMenuDrawer.setAttribute('aria-hidden', 'true');
    if (elMenuBtn) elMenuBtn.setAttribute('aria-expanded', 'false');
    return true;
  }
  function toggleMenu() { if (menuSt.open) closeMenu(); else openMenu(); }

  function openNotice() {
    if (!elNoticeModal) return false;
    closeMenu(); closeMail(); closeSettings(); closeFeedback(); closeAdScroll(); closeAttend(); closeAch();
    // 🆕 v2.7 — 공지사항을 열어 확인하는 순간 현재 공지 전부를 읽음 처리(v2.seenNotices) → ≡ 배지·N 태그 즉시 소등
    markNoticesSeen(noticeAllIds());
    ntDecorate();
    elNoticeModal.classList.add('on');
    elNoticeModal.setAttribute('aria-hidden', 'false');
    syncMenuDot();
    return true;
  }
  function closeNotice() {
    if (!elNoticeModal || !elNoticeModal.classList.contains('on')) return false;
    elNoticeModal.classList.remove('on');
    elNoticeModal.setAttribute('aria-hidden', 'true');
    return true;
  }
  function renderMail(force) {
    if (!elMlList || !elMlEmpty) return null;
    const list = mailList();
    const n = list.length;
    const unclaimed = list.filter(function (m) { return m.can; }).length;
    const sig = list.map(function (m) { return m.id + ':' + (m.claimed ? '1' : '0'); }).join(',') + '|' + n;
    if (!force && mailSt.sig === sig) return list;
    mailSt.sig = sig;
    if (elMlSub) elMlSub.textContent = '받은 우편 ' + n + '통 · 받을 보상 ' + unclaimed + '통';
    elMlEmpty.hidden = n > 0;
    elMlList.hidden = n === 0;
    elMlList.innerHTML = list.map(mailRowHtml).join('');
    setDustIcons(elMlList);
    return list;
  }
  function mailDebugState() {
    const list = mailList();
    const md = document.getElementById('menuDot');
    const rows = Array.prototype.slice.call(document.querySelectorAll('#mlList [data-mailid]')).map(function (b) {
      const r = b.getBoundingClientRect();
      return { id: b.dataset.mailid, cls: b.className, disabled: !!b.disabled, text: b.innerText.replace(/\s+/g, ' ').trim(), aria: b.getAttribute('aria-label'),
        rect: { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) },
        clip: { title: (function () { const t = b.querySelector('.ml-title'); return t ? t.scrollWidth - t.clientWidth : null; })(), desc: (function () { const t = b.querySelector('.ml-desc'); return t ? t.scrollWidth - t.clientWidth : null; })() } };
    });
    const c = elMlCard ? elMlCard.getBoundingClientRect() : null;
    return {
      open: mailSt.open, modalOn: !!(elMailModal && elMailModal.classList.contains('on')), aria: elMailModal ? elMailModal.getAttribute('aria-hidden') : null,
      sub: elMlSub ? elMlSub.textContent : null, items: list, unclaimed: list.filter(function (m) { return m.can; }).length,
      stored: lsGet(K.mail), gems: S.gems, dust: bigN(S.dust),
      dom: {
        rows: rows, rowCount: rows.length, emptyShown: elMlEmpty ? !elMlEmpty.hidden : null, listHidden: elMlList ? elMlList.hidden : null,
        card: c ? { l: Math.round(c.left), r: Math.round(c.right), t: Math.round(c.top), b: Math.round(c.bottom), w: Math.round(c.width), h: Math.round(c.height) } : null,
        bodyScroll: elMlBody ? { sh: elMlBody.scrollHeight, ch: elMlBody.clientHeight, sw: elMlBody.scrollWidth, cw: elMlBody.clientWidth } : null,
        gain: elMlGain ? { text: elMlGain.textContent, on: elMlGain.classList.contains('show') } : null,
        toast: elShopToast ? { text: elShopToast.textContent, on: elShopToast.classList.contains('on') } : null,
        docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      },
      dots: { mail: elMenuMailDot ? !elMenuMailDot.hidden : null, menu: md ? !md.hidden : null,
        menuLabel: elMenuBtn ? elMenuBtn.getAttribute('aria-label') : null,
        mailLabel: elMenuMail ? elMenuMail.getAttribute('aria-label') : null, mailHas: elMenuMail ? elMenuMail.classList.contains('has') : null },
    };
  }
  // 우편 1통 수령 — 즉시 지급(💎·✨) + 저장 v2.mail + 토스트 + gain + SFX claim · 중복 수령 완전 차단
  function claimMail(id) {
    const def = allMailDefs().find(function (m) { return m.id === id; }) || null;
    if (!def) return { ok: false, reason: 'unknown', id: id, gems: S.gems, dust: bigN(S.dust) };
    if (mailData.claimed[id]) {
      Sound.deny(); showShopToast('이미 수령한 우편이에요');
      return { ok: false, reason: 'claimed', id: id, gems: S.gems, dust: bigN(S.dust) };
    }
    mailData.claimed[id] = 1;
    saveMail();
    const gems = def.gems | 0, dust = def.dust | 0;
    if (gems) S.gems += gems;
    if (dust) S.dust = bigN(S.dust) + dust;
    hudCache.gems = undefined;
    saveProgress();
    refreshHud();
    if (dust) refreshEq();   // ✨ 별빛 가루 표시 즉시 갱신
    Sound.claim();
    if (gems) showGemGain(gems, false);
    const gt = [];
    if (gems) gt.push('+' + plainNum(gems) + ' 💎');
    if (dust) gt.push('+' + plainNum(dust) + ' ✨');
    flashGain(elMlGain, gt.join('  '));
    showShopToast('📬 ' + def.title + ' 수령! ' + mailRewardShort(def), 2600);
    mailSt.sig = '';
    renderMail(true);
    syncMenuDot();
    return { ok: true, id: id, gems: gems, dust: dust, gemsAfter: S.gems, dustAfter: bigN(S.dust) };
  }
  function openMail() {
    if (!elMailModal) return false;
    closeMenu(); closeNotice(); closeSettings(); closeFeedback(); closeAdScroll(); closeAttend(); closeAch(); closeMissions();
    mailSt.open = true; mailSt.sig = '';
    document.body.classList.add('ml-open');
    renderMail(true);
    elMailModal.classList.add('on');
    elMailModal.setAttribute('aria-hidden', 'false');
    if (elMlCard) { elMlCard.classList.remove('pop'); void elMlCard.offsetWidth; elMlCard.classList.add('pop'); }
    syncMenuDot();
    return true;
  }
  function closeMail() {
    if (!elMailModal || !elMailModal.classList.contains('on')) return false;
    mailSt.open = false;
    document.body.classList.remove('ml-open');
    elMailModal.classList.remove('on');
    elMailModal.setAttribute('aria-hidden', 'true');
    return true;
  }

  // ── ⚙️ 설정 버튼 · 닫기 · 바깥 탭 · ESC ──
  if (elSettingsBtn) elSettingsBtn.addEventListener('click', function () {
    Sound.unlock(); Sound.ui();
    if (setSt.open) closeSettings(); else openSettings();
  });
  if (elSetClose) elSetClose.addEventListener('click', function () { Sound.ui(); closeSettings(); });
  if (elSettingsModal) elSettingsModal.addEventListener('click', function (e) {
    if (e.target === elSettingsModal || (e.target && e.target.classList && e.target.classList.contains('set-pos'))) closeSettings();
  });

  // ── 🔊 BGM 볼륨 슬라이더 (0~100% → sfx.js bgmBus GainNode 실시간) ──
  if (elSetBgmVol) elSetBgmVol.addEventListener('input', function () {
    saved.bgmVol = Math.max(0, Math.min(100, Math.round(+elSetBgmVol.value || 0)));
    Sound.unlock();
    Sound.setBgmVolume(saved.bgmVol / 100);
    Sound.setBgm(saved.bgmVol > 0);
    persistAudioCfg();
    refreshSound();
  });
  if (elSetBgmVol) elSetBgmVol.addEventListener('change', function () { refreshAudioState(); });

  // ── 🔔 SFX 볼륨 슬라이더 (0~100% → sfx.js sfxBus GainNode 실시간 · 손을 뗈을 때 샘플 효과음 1회) ──
  if (elSetSfxVol) elSetSfxVol.addEventListener('input', function () {
    saved.sfxVol = Math.max(0, Math.min(100, Math.round(+elSetSfxVol.value || 0)));
    Sound.unlock();
    Sound.setSfxVolume(saved.sfxVol / 100);
    persistAudioCfg();
    refreshSound();
  });
  if (elSetSfxVol) elSetSfxVol.addEventListener('change', function () {
    refreshAudioState();
    if (saved.sfxVol > 0 && !saved.mute) { Sound.unlock(); Sound.ui(); }
  });

  // ── ⚡ v3.2.6 프레임 세그먼트 (60fps 부드럽게 / 30fps 발열·배터리 절약 · v2.fpsCap) ──
  (function () {
    const seg = document.getElementById('setFpsSeg');
    if (!seg) return;
    seg.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('[data-fps]') : null;
      if (!b) return;
      try { Sound.unlock(); if (!saved.mute) Sound.ui(); } catch (err) {}
      setFpsCap(b.getAttribute('data-fps'));
    });
    fpsSyncUi();
  })();

  // ── 🔇 전체 음소거 토글 (기존 음소거 상태 v2.mute 와 완전 동기화) ──
  if (elSetMute) elSetMute.addEventListener('click', function () {
    saved.mute = !saved.mute;
    Sound.unlock(); Sound.setMuted(saved.mute);
    if (!saved.mute) Sound.ui();
    saveOne('mute', saved.mute ? '1' : '0');
    refreshSound();
    refreshAudioState();
  });

  // ── 📖 [프롤로그 다시 보기] → 설정 자동 닫힘 + 8컷 프롤로그 «여행의 시작» 즉시 실행 ──
  if (elSetStory) elSetStory.addEventListener('click', function () {
    Sound.unlock(); if (!saved.mute) Sound.ui();
    closeSettings();
    if (titleOn) { openPrologue('title-replay'); return; }
    if (!pro) openPrologue('game');
  });

  // ── ≡ 메뉴 버튼(접힘 기본) · 바깥 클릭/재클릭 닫힘 · 드로어 항목 ──
  if (elMenuBtn) elMenuBtn.addEventListener('click', function () {
    Sound.unlock(); if (!saved.mute) Sound.ui();
    toggleMenu();
  });
  if (elMenuDrawer) elMenuDrawer.addEventListener('click', function (e) {
    const it = e.target && e.target.closest ? e.target.closest('.menu-item') : null;
    if (it) closeMenu();   // #menuMission 은 기존 미션 클릭 리스너가 openMissions('daily') 를 처리
  });
  if (elMenuNotice) elMenuNotice.addEventListener('click', function () { Sound.ui(); closeMenu(); openNotice(); });
  if (elMenuMail) elMenuMail.addEventListener('click', function () { Sound.ui(); closeMenu(); openMail(); });
  document.addEventListener('pointerdown', function (e) {
    if (!menuSt.open) return;
    const t = e.target;
    if (t && t.closest && (t.closest('#menuDrawer') || t.closest('#menuBtn'))) return;
    closeMenu();
  }, true);

  if (elNtClose) elNtClose.addEventListener('click', function () { Sound.ui(); closeNotice(); });
  if (elNoticeModal) elNoticeModal.addEventListener('click', function (e) {
    if (e.target === elNoticeModal || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) closeNotice();
  });
  if (elMlClose) elMlClose.addEventListener('click', function () { Sound.ui(); closeMail(); });
  if (elMailModal) elMailModal.addEventListener('click', function (e) {
    if (e.target === elMailModal || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) closeMail();
  });
  if (elMlList) elMlList.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-mailid]') : null;
    if (!b || b.disabled) return;
    Sound.unlock();
    claimMail(b.dataset.mailid);
  });

  // ════════════════════════════════════════════════════════════════════
  //  🐞 버그 제보 / 건의하기 (v2.6) — ⚙️ 설정 팝업 · ≡ 메뉴 양쪽에서 여는 작은 다크 모달(#fbModal)
  //   · 제보 채널 설정: 아래 4개 상수만 바꾸면 모달 버튼·링크가 바뀐다
  //     - FEEDBACK_FORM_URL: 구글 폼 주소를 넣으면 맨 위 [📝 온라인 폼으로 제보하기] 버튼이 보인다 (빈 값 '' = 숨김)
  //     - FEEDBACK_MAIL_TO / FEEDBACK_MAIL_SUBJECT: ✉️ 이메일 보내기(mailto) 주소·제목
  //     - FEEDBACK_VERSION: 진단 정보에 적히는 앱 버전 표기 (릴리즈마다 1줄 갱신)
  //   · 진단 정보 = 비개인 5줄만: 앱 버전 · 현재 STAGE · 용사 Lv · 성별 · 화면 크기
  //     (이메일·기기 고유 ID·광고 ID·닉네임·세이브 코드 등 개인정보 절대 미포함)
  //   · [📋 진단 정보 복사]: navigator.clipboard.writeText → 실패 시 textarea + execCommand fallback → "복사 완료!" 토스트
  //   · [✉️ 이메일 보내기]: mailto:sksmasla15@gmail.com?subject=...[별빛 용사 키우기] 버그 제보/건의&body=... (encodeURIComponent)
  //   · 게임 상태·전투 로직·기존 세이브 키 변경 0 (신규 저장 키 0 · 열 때마다 진단 정보만 새로 계산)
  // ════════════════════════════════════════════════════════════════════
  const FEEDBACK_FORM_URL = '';                                       // ← 구글 폼 URL (예: 'https://forms.gle/...') · 빈 값 = 버튼 숨김
  const FEEDBACK_MAIL_TO = 'sksmasla15@gmail.com';
  const FEEDBACK_MAIL_SUBJECT = '[별빛 용사 키우기] 버그 제보/건의';
  const FEEDBACK_VERSION = 'v3.7.1';   // 🆕 v3.7.1 상점(소환) 가로 카드 개편에 맞춰 갱신
  const elFeedbackModal = document.getElementById('fbModal');
  const elFbCard = document.getElementById('fbCard');
  const elFbClose = document.getElementById('fbClose');
  const elFbDiag = document.getElementById('fbDiag');
  const elFbCopy = document.getElementById('fbCopy');
  const elFbMail = document.getElementById('fbMail');
  const elFbForm = document.getElementById('fbForm');
  const elSetFeedback = document.getElementById('setFeedback');
  const elMenuFeedback = document.getElementById('menuFeedback');
  const fbSt = { open: false, copyMethod: null, copied: 0, mailClicks: 0, lastHref: '' };

  function fbDiagLines() {
    const dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100;
    return [
      '앱 버전: ' + FEEDBACK_VERSION + ' (스토어 코드 ' + OPS.CURRENT_VERSION_CODE + ')',
      '현재 STAGE: ' + Math.max(1, S.stage | 0),
      '용사 Lv: ' + Math.max(1, S.level | 0),
      '성별: ' + (S.gender === 'female' ? '여' : '남'),
      '화면 크기: ' + (window.innerWidth | 0) + '×' + (window.innerHeight | 0) + (dpr && dpr !== 1 ? ' (×' + dpr + ')' : ''),
    ];
  }
  function fbDiagText() { return fbDiagLines().join('\n'); }
  function fbMailBody() {
    return [
      '겪은 문제나 건의할 내용을 아래에 적어 주세요.',
      '(어떤 상황에서 생겼는지 함께 적어 주시면 큰 도움이 돼요)',
      '',
      '',
      '───────── 진단 정보 (자동) ─────────',
      fbDiagText(),
    ].join('\n');
  }
  function fbMailHref() {
    return 'mailto:' + FEEDBACK_MAIL_TO + '?subject=' + encodeURIComponent(FEEDBACK_MAIL_SUBJECT) + '&body=' + encodeURIComponent(fbMailBody());
  }
  function fbFormUrl() {
    const u = String((fbSt.formPreview !== undefined ? fbSt.formPreview : FEEDBACK_FORM_URL) == null ? '' : (fbSt.formPreview !== undefined ? fbSt.formPreview : FEEDBACK_FORM_URL)).trim();
    return /^https?:\/\//i.test(u) ? u : '';
  }
  function fbRefresh() {
    if (elFbDiag) elFbDiag.textContent = fbDiagText();
    fbSt.lastHref = fbMailHref();
    if (elFbMail) elFbMail.setAttribute('href', fbSt.lastHref);
    const form = fbFormUrl();
    if (elFbForm) {
      elFbForm.hidden = !form;
      if (form) elFbForm.setAttribute('href', form);
      else elFbForm.removeAttribute('href');
    }
  }
  function openFeedback() {
    if (!elFeedbackModal) return false;
    closeMenu(); closeSettings(); closeNotice(); closeMail(); closeAdScroll(); closeAttend(); closeAch(); closeMissions();
    fbRefresh();
    fbSt.open = true;
    document.body.classList.add('fb-open');
    elFeedbackModal.classList.add('on');
    elFeedbackModal.setAttribute('aria-hidden', 'false');
    if (elFbCard) { elFbCard.classList.remove('pop'); void elFbCard.offsetWidth; elFbCard.classList.add('pop'); }
    return true;
  }
  function closeFeedback() {
    if (!elFeedbackModal || !elFeedbackModal.classList.contains('on')) return false;
    fbSt.open = false;
    document.body.classList.remove('fb-open');
    elFeedbackModal.classList.remove('on');
    elFeedbackModal.setAttribute('aria-hidden', 'true');
    return true;
  }
  function fbCopyFallback(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(ta);
      ta.focus({ preventScroll: true });
      ta.select();
      try { ta.setSelectionRange(0, text.length); } catch (e) { /* noop */ }
      const ok = !!(document.execCommand && document.execCommand('copy'));
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function fbCopyDone(how) {
    fbSt.copyMethod = how;
    fbSt.copied++;
    if (elFbCopy) {
      elFbCopy.classList.add('ok');
      setTimeout(function () { if (elFbCopy) elFbCopy.classList.remove('ok'); }, 1100);
    }
    try { Sound.claim(); } catch (e) { /* noop */ }
    showShopToast('📋 복사 완료! 커뮤니티·카톡 제보에 그대로 붙여넣어 주세요', 2400);
  }
  function fbCopyDiag() {
    const text = fbDiagText();   // 복사 시점의 최신 진단 정보 (미리보기와 같은 함수)
    fbSt.copyMethod = null;
    try { Sound.unlock(); if (!saved.mute) Sound.ui(); } catch (e) { /* noop */ }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(function () { fbCopyDone('clipboard'); }, function () {
          if (fbCopyFallback(text)) fbCopyDone('execCommand');
          else showShopToast('복사가 막혀 있어요 · 진단 정보를 길게 눌러 직접 복사해 주세요', 2600);
        });
        return { ok: true, pending: true, method: 'clipboard', text: text };
      }
    } catch (e) { /* fallback 으로 */ }
    if (fbCopyFallback(text)) { fbCopyDone('execCommand'); return { ok: true, method: 'execCommand', text: text }; }
    showShopToast('복사가 막혀 있어요 · 진단 정보를 길게 눌러 직접 복사해 주세요', 2600);
    return { ok: false, method: null, text: text };
  }
  function fbState() {
    const r = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; };
    const cs = elFbDiag ? getComputedStyle(elFbDiag) : null;
    return {
      open: !!(elFeedbackModal && elFeedbackModal.classList.contains('on')), stOpen: fbSt.open, aria: elFeedbackModal ? elFeedbackModal.getAttribute('aria-hidden') : null,
      bodyCls: document.body.classList.contains('fb-open'), diagShown: elFbDiag ? elFbDiag.textContent : null, diagLines: fbDiagLines(),
      diagHref: fbSt.lastHref, diagText: fbDiagText(), diagBody: fbMailBody(),
      href: elFbMail ? elFbMail.getAttribute('href') : null, mailTag: elFbMail ? elFbMail.tagName : null,
      formHidden: elFbForm ? elFbForm.hidden : null, formUrl: fbFormUrl(), formHref: elFbForm ? elFbForm.getAttribute('href') : null,
      copyMethod: fbSt.copyMethod, copied: fbSt.copied, mailClicks: fbSt.mailClicks,
      toast: elShopToast ? { text: elShopToast.textContent, on: elShopToast.classList.contains('on'), z: getComputedStyle(elShopToast).zIndex } : null,
      card: r(elFbCard), diag: r(elFbDiag), copy: r(elFbCopy), mail: r(elFbMail), close: r(elFbClose),
      diagStyle: cs ? { fs: cs.fontSize, lh: cs.lineHeight, overflowX: elFbDiag.scrollWidth - elFbDiag.clientWidth, overflowY: elFbDiag.scrollHeight - elFbDiag.clientHeight } : null,
      body: elFbCard ? (function () { const b = elFbCard.querySelector('.fb-body'); return b ? { sh: b.scrollHeight, ch: b.clientHeight, sw: b.scrollWidth, cw: b.clientWidth } : null; })() : null,
      cardOverflowX: elFbCard ? elFbCard.scrollWidth - elFbCard.clientWidth : null,
      docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      setBtn: !!elSetFeedback, menuBtn: !!elMenuFeedback,
      menuBtnText: elMenuFeedback ? elMenuFeedback.innerText.trim() : null,
      menuBtnClipX: elMenuFeedback ? (function () { const lb = elMenuFeedback.querySelector('.menu-lb'); return lb ? lb.scrollWidth - lb.clientWidth : null; })() : null,
      mm: { config: { formUrl: FEEDBACK_FORM_URL, mailTo: FEEDBACK_MAIL_TO, subject: FEEDBACK_MAIL_SUBJECT, version: FEEDBACK_VERSION }, modalId: elFeedbackModal ? elFeedbackModal.id : null },
    };
  }
  if (elSetFeedback) elSetFeedback.addEventListener('click', function () { try { Sound.ui(); } catch (e) { /* noop */ } openFeedback(); });
  if (elMenuFeedback) elMenuFeedback.addEventListener('click', function () { try { Sound.ui(); } catch (e) { /* noop */ } closeMenu(); openFeedback(); });
  if (elFbClose) elFbClose.addEventListener('click', function () { try { Sound.ui(); } catch (e) { /* noop */ } closeFeedback(); });
  if (elFeedbackModal) elFeedbackModal.addEventListener('click', function (e) {
    if (e.target === elFeedbackModal || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) closeFeedback();
  });
  if (elFbCopy) elFbCopy.addEventListener('click', function () { fbCopyDiag(); });
  if (elFbMail) elFbMail.addEventListener('click', function () {
    // mailto: 기본 동작은 그대로 두고 클릭 횟수만 기록 (WebView 에서 안 열릴 땐 사용자가 📋 복사로 제보)
    fbSt.mailClicks++;
    try { Sound.ui(); } catch (e) { /* noop */ }
  });

  // ════════════════════════════════════════════════════════════════════
  //  ✨ 인게임 업데이트(패치) 안내 팝업 (v2.7) — #patchModal · PATCH_NOTE 상수 1곳
  //   · 저장: v2.seenPatchId — 마지막으로 확인(또는 조용히 넘긴) 패치 id (신규 키 1개)
  //   · 기존 유저(진행 흔적 + 초보자 가이드 진행 중이 아님)에게 메인 안정 화면에서 딱 1회 자동 오픈
  //   · 완전 신규 유저(초보자 가이드 진행 중 · 첫 진입 직후)에게는 자동 오픈 0 — v2.seenPatchId 만 조용히 기록
  //   · [확인] 닫기 + v2.seenPatchId 저장 · [🐞 버그 제보하기] 저장 + 닫기 + #fbModal 바로 오픈
  //   · 새 패치로 재사용: PATCH_NOTE.id · title · sub · items 만 바꾸면 seenPatchId 불일치 → 다시 1회 노출
  // ════════════════════════════════════════════════════════════════════
  const PATCH_NOTE = {
    id: 'v38-patch',
    version: 'v3.8',
    title: '🌟 v3.8 — 신규 스킬 27종 · HIT / CD 분리 개방',
    sub: '총 44종 스킬(기존 17 + 신규 27) · 평타 누적 발동(HIT) · 쿨타임 발동(CD) · 화염 / 서리 / 번개 / 별빛',
    ok: '확인',
    fb: '🐞 버그 제보하기',
    foot: '≡ → 📢 공지사항에서 언제든 다시 볼 수 있어요',
    items: [
      { icon: '🌟', title: '스킬 44종 — 기존 17종 + 신규 27종', desc: '기존 17종은 이름 · 아이콘 · 등급 · 연출 · 밸런스 그대로예요. 여기에 화염 · 서리 · 번개 · 별빛 4계열 신규 27종이 더해져 스킬 탭 카드가 44장으로 늘어났어요.' },
      { icon: '⚡', title: 'HIT 7종 — 평타를 쌓으면 저절로 터져요', desc: '불꽃 베기 · 홍련 일격 · 서리 송곳 · 빙하 붕괴 · 번개 베기 · 연쇄 방전 · 별가루 산탄은 쿨타임이 없어요. 평타가 4~6번 적중할 때마다 자동으로 나가고, 도크에는 남은 타수(예: 2/4)가 보여요.' },
      { icon: '⏱️', title: 'CD 8종 + 신화 4종 — 쿨타임마다 크게 터져요', desc: '작열의 폭발 · 용암 균열 · 빙결 파동 · 만년설 폭풍 · 뇌격 · 천둥 강타 · 공허의 틈 · 중력 붕괴는 쿨타임 카운트다운 그대로예요. 태양신 강림 · 절대영도 · 성역의 벼락 · 종말의 성운은 신화 등급 고정이에요.' },
      { icon: '✨', title: '버프 4종 · 패시브 4종', desc: '태양의 분노(ATK↑) · 달빛 장막(받피해↓) · 폭풍 가호(SPD↑) · 어둠의 서약(ATK·치피↑)은 주기 자동 버프, 불사조의 날개(재생·부활) · 겨울의 심장(치확·방어) · 뇌신의 걸음(SPD↑) · 천체 공명(스킬 피해↑)은 상시 패시브예요.' },
      { icon: '🏷️', title: '화염 · 서리 · 번개 · 별빛 배지', desc: '카드에는 HIT / CD / 버프 / 패시브 배지와 속성 배지가 붙고, 전투 도크에도 같은 배지가 보여요. 상성은 기존 태양 ☀️ → 달 🌙 → 별 ⭐ 순환을 그대로 따라요 (화염=태양 · 서리=달 · 번개·별빛=별).' },
      { icon: '🎲', title: '스킬 소환 확률표 — 등급 확률은 그대로', desc: '등급 확률(Lv.1 70/27.65/1.90/0.37/0.08 ~ Lv.10 52/41.65/4.60/1.20/0.55)은 한 글자도 바뀌지 않았어요. 같은 등급 안에서 100% 균등 추첨이라 풀 크기만 커졌어요 (영웅 24 · 전설 25 · 신화 15).' },
    ],
  };

  const elPatchModal = document.getElementById('patchModal');
  const elPkCard = document.getElementById('pkCard');
  const elPkTitle = document.getElementById('pkTitle');
  const elPkSub = document.getElementById('pkSub');
  const elPkList = document.getElementById('pkList');
  const elPkOk = document.getElementById('pkOk');
  const elPkFb = document.getElementById('pkFb');
  const elPkClose = document.getElementById('pkClose');
  const elPkFoot = document.getElementById('pkFoot');
  const pkSt = { open: false, auto: false, opened: 0, autoOpened: 0, lastOpenAt: 0 };

  function pkSeenId() { return lsGet(K.seenPatchId) || ''; }
  function pkRender() {
    if (elPkTitle) elPkTitle.textContent = PATCH_NOTE.title;
    if (elPkSub) elPkSub.textContent = PATCH_NOTE.sub;
    if (elPkOk) elPkOk.textContent = PATCH_NOTE.ok;
    if (elPkFb) elPkFb.textContent = PATCH_NOTE.fb;
    if (elPkFoot) elPkFoot.textContent = PATCH_NOTE.foot;
    if (elPkList) {
      let h = '';
      for (let i = 0; i < PATCH_NOTE.items.length; i++) {
        const it = PATCH_NOTE.items[i];
        h += '<li class="pk-item" data-pki="' + i + '">' +
             '<span class="pk-ico" aria-hidden="true">' + mailEsc(it.icon) + '</span>' +
             '<span class="pk-txt"><b class="pk-t">' + mailEsc(it.title) + '</b><span class="pk-d">' + mailEsc(it.desc) + '</span></span>' +
             '</li>';
      }
      elPkList.innerHTML = h;
    }
  }
  function pkProgressedSave() {
    // guideInit() 의 '이미 진행한 세이브' 판정과 같은 기준 (새 전투 카운터 0)
    return (S.stage | 0) > 1 || Number(bigN(S.kills)) > 0 || (S.lv.atk | 0) > 0 || (S.lv.hp | 0) > 0 || (S.lv.crit | 0) > 0 || (S.lv.critDmg | 0) > 0
      || guideSummonTotal() > 0 || guideMergeCount() > 0 || guideSynthCount() > 0 || (S.level | 0) > 1
      || !!(S.weapon && S.weapon !== 'normal_1') || !!(S.armor && S.armor !== 'a0_1') || !!(S.ring && S.ring !== 'r0_1');
  }
  function pkEligibleExisting() {
    if (!guideReady) guideInit();
    if (!guide) return false;
    if (guide.auto === 1) return true;                           // v2.5 이전부터 진행하던 세이브 (가이드 자동 완료)
    if (guide.fin || guide.skip) return pkProgressedSave();     // 가이드를 끝냈거나 건너뛴 세이브 — 진행 흔적이 있으면 기존 유저
    return false;                                                // 가이드 진행 중 = 완전 신규 유저
  }
  // 메인 진입 뒤 — 타이틀·프롤로그·방치 보상·보스 WARNING/보스전·던전·다른 모달이 끝난 안정된 화면인가?
  function pkStableScreen() {
    if (titleOn || pro) return false;
    if (opsSt.gateOpen || opsSt.paused) return false;
    if (elOff && elOff.classList.contains('show')) return false;
    if (elGolemWarn && elGolemWarn.classList.contains('show')) return false;
    if (elThemeBanner && elThemeBanner.classList.contains('show')) return false;
    if (elClear && elClear.classList.contains('show')) return false;
    if (elBoss && elBoss.classList.contains('on')) return false;
    if (document.body.classList.contains('in-dungeon')) return false;
    if (combat && typeof combat.introActive === 'function' && combat.introActive()) return false;
    const dlg = document.querySelectorAll('[role="dialog"].on, [role="dialog"].show');
    for (let i = 0; i < dlg.length; i++) {
      const id = dlg[i].id;
      if (id === 'patchModal' || id === 'v2Title' || id === 'v2Pro') continue;
      return false;   // 다른 모달(설정·공지·우편·제보·출석 등)이 열려 있으면 그 위에 겹치지 않게 대기
    }
    if (document.querySelector('#menuDrawer.open')) return false;
    return true;
  }
  function pkMaybeAuto() {
    if (pkSt.open) return false;
    if (titleOn || pro) return false;
    if (pkSeenId() === PATCH_NOTE.id) return false;
    if (!guideReady) guideInit();
    if (!guide) return false;
    if (!pkEligibleExisting()) {
      // 완전 신규 유저 — 자동 노출 0 · 현재 패치는 조용히 넘어간 것으로만 기록 (≡ → 📢 공지사항에서 언제든 열람)
      lsSet(K.seenPatchId, PATCH_NOTE.id);
      return false;
    }
    if (!pkStableScreen()) return false;
    return openPatch(true);
  }
  function openPatch(auto) {
    if (!elPatchModal || pkSt.open) return false;
    pkSt.open = true;
    pkSt.auto = !!auto;
    pkSt.opened++;
    if (auto) pkSt.autoOpened++;
    pkSt.lastOpenAt = Date.now();
    pkRender();
    document.body.classList.add('pk-open');
    elPatchModal.classList.add('on');
    elPatchModal.setAttribute('aria-hidden', 'false');
    if (elPkCard) { elPkCard.classList.remove('pop'); void elPkCard.offsetWidth; elPkCard.classList.add('pop'); }
    uiPause = true;   // 팝업을 읽는 동안 전투 정지
    refreshGuideBar();
    return true;
  }
  function closePatch(mark) {
    if (!elPatchModal || !elPatchModal.classList.contains('on')) return false;
    pkSt.open = false;
    if (mark !== false) lsSet(K.seenPatchId, PATCH_NOTE.id);   // 확인 = 다시 안 보이게 저장
    document.body.classList.remove('pk-open');
    elPatchModal.classList.remove('on');
    elPatchModal.setAttribute('aria-hidden', 'true');
    uiPause = (titleOn || !!pro || (elOff && elOff.classList.contains('show'))) ? true : false;
    lastT = 0;
    refreshGuideBar();
    return true;
  }
  function pkDebugState() {
    const rc = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    const items = elPkList ? Array.prototype.slice.call(elPkList.querySelectorAll('.pk-item')) : [];
    const body = elPkCard ? elPkCard.querySelector('.pk-body') : null;
    return {
      open: pkSt.open, modalOn: !!(elPatchModal && elPatchModal.classList.contains('on')), aria: elPatchModal ? elPatchModal.getAttribute('aria-hidden') : null,
      bodyCls: document.body.classList.contains('pk-open'), auto: pkSt.auto, opened: pkSt.opened, autoOpened: pkSt.autoOpened,
      seenStored: lsGet(K.seenPatchId), seenId: pkSeenId(), noteId: PATCH_NOTE.id, version: PATCH_NOTE.version,
      eligible: pkEligibleExisting(), stable: pkStableScreen(), uiPause: uiPause,
      title: elPkTitle ? elPkTitle.textContent : null, sub: elPkSub ? elPkSub.textContent : null,
      ok: elPkOk ? elPkOk.textContent : null, fb: elPkFb ? elPkFb.textContent : null, foot: elPkFoot ? elPkFoot.textContent : null,
      itemCount: items.length,
      items: items.map(function (el) { return { ico: ((el.querySelector('.pk-ico') || {}).textContent || ''), title: ((el.querySelector('.pk-t') || {}).textContent || ''), desc: ((el.querySelector('.pk-d') || {}).textContent || '') }; }),
      note: JSON.parse(JSON.stringify(PATCH_NOTE)),
      card: rc(elPkCard), body: rc(body), okRect: rc(elPkOk), fbRect: rc(elPkFb), closeRect: rc(elPkClose),
      bodyScroll: body ? { sh: body.scrollHeight, ch: body.clientHeight, sw: body.scrollWidth, cw: body.clientWidth } : null,
      cardOverflowX: elPkCard ? elPkCard.scrollWidth - elPkCard.clientWidth : null,
      docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  }
  let pkProbeAt = 0;
  function pkFrameProbe(now) {
    if (pkSt.open) return false;
    if (now - pkProbeAt < 250) return false;
    pkProbeAt = now;
    return pkMaybeAuto();
  }
  if (elPkOk) elPkOk.addEventListener('click', function () { try { Sound.unlock(); Sound.ui(); } catch (e) { /* noop */ } closePatch(); });
  if (elPkClose) elPkClose.addEventListener('click', function () { try { Sound.ui(); } catch (e) { /* noop */ } closePatch(); });
  if (elPatchModal) elPatchModal.addEventListener('click', function (e) {
    if (e.target === elPatchModal || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) closePatch();
  });
  if (elPkFb) elPkFb.addEventListener('click', function () {
    try { Sound.ui(); } catch (e) { /* noop */ }
    closePatch();           // 확인과 똑같이 v2.seenPatchId 저장 + 닫기 (재노출 0)
    openFeedback();         // 🐞 버그 제보 / 건의 모달(#fbModal) 바로 오픈
  });

  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (pkSt.open) { closePatch(); return; }
    if (elFeedbackModal && elFeedbackModal.classList.contains('on')) { closeFeedback(); return; }
    if (menuSt.open) { closeMenu(); return; }
    if (adSt.open) { closeAdScroll(); return; }
    if (elNoticeModal && elNoticeModal.classList.contains('on')) { closeNotice(); return; }
    if (elMailModal && elMailModal.classList.contains('on')) { closeMail(); return; }
    if (atSt.open) { closeAttend(); return; }
    if (acSt.open) { closeAch(); return; }
    if (setSt.open) closeSettings();
  });

  // ════════════════════════════════════════════════════════════════════
  //  📜 광고 버프 스크롤 (PREVIEW 2026-12-27 · 2026-12-30 v2.1 개편) — 순수 파밍 보너스 3종
  //   · 🪙 골드 획득 +100% · ⭐ 경험치 획득 +100% · ✨ 별빛 가루 +100% (각 ×2.0)
  //   · 🆕 v2.1: 1회 = +60분(3600초) · KST 자정 리셋 · 최대 120분(7200초) 누적 · 저장 키 v2.adScrolls + v2.adScrollDaily
  //   · 🆕 v2.9: 공용 2회 → 스크롤 종류마다 각각 하루 2회(골드 2 · 경험치 2 · 별빛 가루 2 독립 카운터 · KST 자정 리셋 · 같은 v2.adScrollDaily 키의 used:{gold,exp,dust})
  //     (구 버프 남은 시간 v2.adScrolls 는 그대로 · 일일 횟수는 새 키 v2.adScrollDaily = { date: 'YYYY-MM-DD', used: 0 })
  //   · 전투 스펙(ATK·HP·치확·치피·성운·공속·스킬 계수) 영향 0 — 실제 획득량(처치·클리어·던전·성소)에만 곱
  //   · 남은 시간 = expiryMs − Date.now() 실시간 계산 → 새로고침·재접속에도 그대로 유지/차감
  //   · 출시 전 테스트 모드: 0.6s '광고 불러오는 중…(테스트)' 연출 뒤 즉시 +60분 (거짓 광고 시청 연출 0)
  // ════════════════════════════════════════════════════════════════════
  const AD_SCROLL = { DUR_MS: 60 * 60 * 1000, MAX_MS: 120 * 60 * 1000, MAX_SEC: 7200, DAILY_MAX: 2, MUL: 2.0, LOAD_MS: 600, SNAP_MS: 5000 };
  const AD_KINDS = ['gold', 'exp', 'dust'];
  const AD_LABEL = { gold: '골드 획득', exp: '경험치 획득', dust: '별빛 가루' };
  const elAdBtn = document.getElementById('adScrollBtn');
  const elAdBadge = document.getElementById('adScrollBadge');
  const elAdDots = document.getElementById('adScrollDots');
  const elAdModal = document.getElementById('adScrollModal');
  const elAdCard = document.getElementById('adsCard');
  const elAdBody = document.getElementById('adsBody');
  const elAdClose = document.getElementById('adsClose');
  const elAdCloseBtn = document.getElementById('adsCloseBtn');
  const elAdTestNote = document.getElementById('adsTestNote');
  const elAdSum = document.getElementById('adsSum');
  const elAdDailyCnt = document.getElementById('adsDailyCnt');
  const elAdCnt = { gold: document.getElementById('adsCntGold'), exp: document.getElementById('adsCntExp'), dust: document.getElementById('adsCntDust') };
  const elAdLeft = { gold: document.getElementById('adsLeftGold'), exp: document.getElementById('adsLeftExp'), dust: document.getElementById('adsLeftDust') };   // v2.9 — 카드별 남은 횟수
  const adUi = {};
  AD_KINDS.forEach(function (k) {
    const kc = k.charAt(0).toUpperCase() + k.slice(1);
    adUi[k] = {
      row: document.getElementById('adsRow' + kc),
      timer: document.getElementById('adsTimer' + kc),
      fill: document.getElementById('adsFill' + kc),
      btn: document.getElementById('adsAdd' + kc),
    };
  });
  const adSt = { open: false, busy: {} };
  // 📜 v2.9 — 스크롤 종류마다 각각 하루 2회 (KST 자정 리셋 · v2.adScrollDaily: { date, used: { gold, exp, dust } }) — 종류별 이상 값은 0~2 로 클램프
  function adDailyUsedNorm(u) {
    let out = { gold: 0, exp: 0, dust: 0 };
    if (u && typeof u === 'object' && !Array.isArray(u)) {
      AD_KINDS.forEach(function (k) { out[k] = Math.max(0, Math.min(AD_SCROLL.DAILY_MAX, parseInt(u[k], 10) || 0)); });
    } else if (u != null) {
      // 구 v2.1 공용 카운터(숫자) — 오늘 어떤 스크롤을 썼는지 알 수 없으므로 당일은 모두 소진으로 안전 이관 (KST 자정에 0/0/0 리셋)
      const n = Math.max(0, Math.min(AD_SCROLL.DAILY_MAX, parseInt(u, 10) || 0));
      out = { gold: n, exp: n, dust: n };
    }
    return out;
  }
  let adScrollDaily = (function () {
    const o = saved.adScrollDaily || {};
    return { date: String(o.date || ''), used: adDailyUsedNorm(o.used) };
  })();
  let adScrollDayOverride = null;   // 검증용 — KST 날짜 강제 (dungeons.setDate 와 같은 패턴)
  function saveAdScrollDaily() {
    try { localStorage.setItem(K.adScrollDaily, JSON.stringify({ date: adScrollDaily.date, used: { gold: adScrollDaily.used.gold | 0, exp: adScrollDaily.used.exp | 0, dust: adScrollDaily.used.dust | 0 } })); } catch (e) { /* noop */ }
  }
  // kind 를 주면 그 종류의 { used, left, max } 가 위에도 오고, 항상 kinds.{gold,exp,dust} 에 각각 다 들어 있다
  function adScrollDailyState(kind) {
    const today = adScrollDayOverride || adFreeToday();
    if (adScrollDaily.date !== today) { adScrollDaily = { date: today, used: { gold: 0, exp: 0, dust: 0 } }; saveAdScrollDaily(); }
    const kinds = {};
    AD_KINDS.forEach(function (k) {
      const used = Math.max(0, Math.min(AD_SCROLL.DAILY_MAX, adScrollDaily.used[k] | 0));
      kinds[k] = { used: used, max: AD_SCROLL.DAILY_MAX, left: AD_SCROLL.DAILY_MAX - used };
    });
    const out = { date: adScrollDaily.date, today: today, max: AD_SCROLL.DAILY_MAX, kinds: kinds, perKind: true };
    if (kind && kinds[kind]) { out.kind = kind; out.used = kinds[kind].used; out.left = kinds[kind].left; }
    return out;
  }

  function adScrollsState() {
    if (!S.adScrolls) S.adScrolls = { gold: 0, exp: 0, dust: 0 };
    return S.adScrolls;
  }
  function adRemainMs(kind, nowMs) {
    const a = adScrollsState();
    return Math.max(0, (+a[kind] || 0) - (nowMs == null ? Date.now() : nowMs));
  }
  // 남은 시간(초) — 브리프 공식 그대로 Math.max(0, Math.floor((expiryMs − Date.now()) / 1000)) (활성·만료 판정·검증 상태용)
  function adRemainSec(kind, nowMs) {
    return Math.floor(adRemainMs(kind, nowMs) / 1000);
  }
  // 화면 카운트다운 표시용(초) — 남은 ms 가 있으면 올림(최소 0:01) → 적립 직후 정확히 20:00/40:00/60:00 이 보인다
  function adShownSec(kind, nowMs) {
    const ms = adRemainMs(kind, nowMs);
    return ms > 0 ? Math.ceil(ms / 1000) : 0;
  }
  function adActiveCount(nowMs) {
    let n = 0;
    for (const k of AD_KINDS) if (adRemainMs(k, nowMs) > 0) n += 1;
    return n;
  }
  function adFmtTimer(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
  function saveAdScrolls() {
    const a = adScrollsState();
    try {
      localStorage.setItem(K.adScrolls, JSON.stringify({ gold: Math.max(0, Math.floor(+a.gold || 0)), exp: Math.max(0, Math.floor(+a.exp || 0)), dust: Math.max(0, Math.floor(+a.dust || 0)) }));
    } catch (e) { /* 저장 실패해도 이번 세션은 적용 */ }
  }
  // 만료된 항목 정리 — 남은 시간 0 이면 0 으로 (저장값도 정리 · 남은 시간은 expiryMs − Date.now() 기준)
  function adPruneExpired(nowMs) {
    const a = adScrollsState();
    let changed = false;
    for (const k of AD_KINDS) {
      const v = +a[k] || 0;
      if (v > 0 && v <= nowMs) { a[k] = 0; changed = true; }
    }
    if (changed) saveAdScrolls();
    return changed;
  }
  // +20분 적립 — 남은 시간 있으면 그 끝에 이어 붙이고(누적), 없으면 지금부터 20분 · 최대 60분 캡
  //   · [▶ +20분] 로딩 0.6s 등 UI 지연으로 20/40분 경계에서 몇 초 모자라는 경우엔 그 경계로 스냅(20:00 → 40:00 → 60:00 MAX)
  //   · 그 외(예: 6:40 남았을 때)는 정확히 +20분(→ 26:40)
  function adApplyScroll(kind) {
    if (AD_KINDS.indexOf(kind) < 0) return { ok: false, reason: 'kind' };
    const a = adScrollsState();
    const now = Date.now();
    const cur = Math.max(0, +a[kind] || 0);
    const beforeMs = Math.max(0, cur - now);
    const before = Math.floor(beforeMs / 1000);
    let addMs = beforeMs + AD_SCROLL.DUR_MS;
    const kk = Math.round(addMs / AD_SCROLL.DUR_MS);
    if (kk >= 1 && kk <= AD_SCROLL.DAILY_MAX && Math.abs(addMs - kk * AD_SCROLL.DUR_MS) <= AD_SCROLL.SNAP_MS) addMs = kk * AD_SCROLL.DUR_MS;
    const nextMs = Math.min(AD_SCROLL.MAX_MS, addMs);
    const next = now + nextMs;
    a[kind] = next;
    saveAdScrolls();
    const after = Math.floor(nextMs / 1000);
    return { ok: true, kind: kind, expiry: next, before: before, after: after, added: after - before, capped: nextMs >= AD_SCROLL.MAX_MS };
  }

  // 1초 단위로 진입 버튼(배지·3색 도트)과 팝업 카드 3장(남은 시간·게이지·버튼 상태)을 갱신
  function refreshAdScrollUi(force) {
    const now = Date.now();
    const sec = Math.floor(now / 1000);
    if (!force && hudCache.adSec === sec) return;
    hudCache.adSec = sec;
    adPruneExpired(now);
    const adDaily = adScrollDailyState();
    // v2.9 — 종류별 남은 횟수 (띠 3카운터 · 카드별 "남은 N/2") — 아이콘으로 어느 스크롤 카운터인지 구분
    const adIco = { gold: '🪙', exp: '⭐', dust: '✨' };
    AD_KINDS.forEach(function (k) {
      const kd = adDaily.kinds[k];
      if (elAdCnt[k]) elAdCnt[k].textContent = adIco[k] + ' ' + kd.left + '/' + kd.max;
      if (elAdLeft[k]) elAdLeft[k].textContent = '남은 ' + kd.left + '/' + kd.max;
    });
    if (elAdDailyCnt) elAdDailyCnt.textContent = '각각 ' + AD_KINDS.map(function (k) { return adDaily.kinds[k].left + '/' + adDaily.kinds[k].max; }).join(' · ');
    const active = {};
    let act = 0;
    AD_KINDS.forEach(function (k) {
      active[k] = adRemainSec(k, now) > 0;
      if (active[k]) act += 1;
    });
    // ── 진입 버튼: 비활성 = 차분한 다크 네이비 · 활성 = 은은한 금빛 테두리 + N/3 배지 + 3색 미니 도트 ──
    if (elAdBtn) {
      elAdBtn.classList.toggle('on', act > 0);
      elAdBtn.setAttribute('aria-label', '광고 버프 스크롤 열기 · 활성 ' + act + '/3');
      if (elAdBadge) { elAdBadge.hidden = act === 0; elAdBadge.textContent = act + '/3'; }
      if (elAdDots) AD_KINDS.forEach(function (k) {
        const d = elAdDots.querySelector('[data-ad-dot="' + k + '"]');
        if (d) d.classList.toggle('lit', !!active[k]);
      });
    }
    // ── 팝업 카드 3장 — 남은 시간(m:ss) 또는 비활성 · MAX(60:00 도달 시 비활성) · 0.6s 불러오는 중(테스트) ──
    AD_KINDS.forEach(function (k) {
      const u = adUi[k]; if (!u || !u.row) return;
      const ms = adRemainMs(k, now);
      const rem = adShownSec(k, now);
      const isBusy = !!adSt.busy[k];
      const on = ms > 0;
      u.row.classList.toggle('on', on);
      u.row.classList.toggle('busy', isBusy);
      if (u.timer) u.timer.textContent = isBusy ? '광고 불러오는 중…(테스트)' : (on ? adFmtTimer(rem) : '비활성');
      if (u.fill) u.fill.style.width = Math.max(0, Math.min(100, (ms / AD_SCROLL.MAX_MS) * 100)).toFixed(1) + '%';
      if (u.btn) {
        const kd = adDaily.kinds[k];
        const maxed = rem >= AD_SCROLL.MAX_SEC;
        const noLeft = kd.left <= 0;   // v2.9 — 이 스크롤 종류의 오늘 남은 횟수만 본다 (다른 종류와 독립)
        u.btn.disabled = isBusy || maxed || noLeft;
        u.btn.classList.toggle('max', maxed && !isBusy);
        u.btn.classList.toggle('done', noLeft && !maxed && !isBusy);
        u.btn.classList.toggle('busy', isBusy);
        u.btn.textContent = isBusy ? '불러오는 중…' : (maxed ? 'MAX' : (noLeft ? '오늘 완료' : '▶ +60분'));
        u.btn.setAttribute('aria-label', AD_LABEL[k] + ' 스크롤 · ' + (isBusy ? '광고 불러오는 중 (테스트)' : (maxed ? '최대 120분 도달' : (noLeft ? '오늘 이 스크롤 2회 완료 · 내일 자정(KST) 다시 충전' : '광고 보고 60분 추가 (테스트 · 이 스크롤 오늘 남은 ' + kd.left + '/' + kd.max + '회)'))));
      }
    });
    if (elAdSum) {
      const sig = String(act);
      if (elAdSum.dataset.act !== sig) {
        elAdSum.dataset.act = sig;
        elAdSum.classList.toggle('none', act === 0);
        elAdSum.innerHTML = '현재 적용 중: <b>' + act + ' / 3</b>';
      }
    }
  }
  // 매 프레임 refreshHud 에서 호출 — 1초에 한 번만 실제 DOM 갱신 (hudCache.adSec)
  function refreshAdScrollHud() { refreshAdScrollUi(false); }

  function openAdScroll() {
    if (!elAdModal) return false;
    closeMenu(); closeNotice(); closeMail(); closeSettings(); closeAttend(); closeAch();
    adSt.open = true;
    document.body.classList.add('ads-open');
    elAdModal.classList.add('on');
    elAdModal.setAttribute('aria-hidden', 'false');
    refreshAdScrollUi(true);
    if (elAdCard) { elAdCard.classList.remove('pop'); void elAdCard.offsetWidth; elAdCard.classList.add('pop'); }
    return true;
  }
  function closeAdScroll() {
    if (!elAdModal || !adSt.open) return false;
    adSt.open = false;
    document.body.classList.remove('ads-open');
    elAdModal.classList.remove('on');
    elAdModal.setAttribute('aria-hidden', 'true');
    return true;
  }
  // [▶ +60분] 클릭 → 그 종류의 오늘 남은 횟수(각각 하루 2회) 확인 → 0.6s '광고 불러오는 중…(테스트)' 연출 → +60분 적립 · 그 종류 횟수 1 소모 + 토스트 + 효과음
  function onAdAddClick(kind) {
    if (AD_KINDS.indexOf(kind) < 0) return { ok: false, reason: 'kind' };
    const now = Date.now();
    if (adSt.busy[kind]) return { ok: false, reason: 'busy' };
    const adDaily = adScrollDailyState(kind);   // v2.9 — 그 스크롤 종류만 본다
    if (adDaily.left <= 0) { Sound.deny(); refreshAdScrollUi(true); showShopToast(AD_LABEL[kind] + ' 스크롤은 오늘 2회를 다 썼어요 · 다른 스크롤은 그대로 쓸 수 있어요 · 내일 자정(KST) 다시 충전!', 2400); return { ok: false, reason: 'daily', kind: kind, daily: adDaily }; }
    if (adShownSec(kind, now) >= AD_SCROLL.MAX_SEC) return { ok: false, reason: 'max' };
    Sound.unlock(); if (!saved.mute) Sound.ui();
    adSt.busy[kind] = true;
    refreshAdScrollUi(true);
    setTimeout(function () {
      adSt.busy[kind] = false;
      const dz = adScrollDailyState(kind);
      if (dz.left <= 0) { refreshAdScrollUi(true); return; }
      const r = adApplyScroll(kind);
      adScrollDaily.used[kind] = Math.min(AD_SCROLL.DAILY_MAX, dz.used + 1); saveAdScrollDaily();   // 그 종류만 1회 소모 (자정 리셋)
      Sound.claim();
      const after = adScrollDailyState(kind);
      showShopToast('📜 ' + AD_LABEL[kind] + ' +100% (×2.0) · +60분 적용! · 남은 시간 ' + adFmtTimer(r.after) + (r.capped ? ' (최대 120분)' : '') + ' · 이 스크롤 오늘 남은 횟수 ' + after.left + '/' + after.max, 2600);
      refreshAdScrollUi(true);
      refreshHud();
    }, AD_SCROLL.LOAD_MS);
    return { ok: true, pending: true, kind: kind, loadMs: AD_SCROLL.LOAD_MS, daily: adDaily };
  }
  // 검증 훅용 상태 스냅샷 — 남은 초 · 적용 배수(1|2) · 저장값 · 버튼/카드/모달 레이아웃
  function adScrollState() {
    const now = Date.now();
    const a = adScrollsState();
    const remain = {};
    AD_KINDS.forEach(function (k) { remain[k] = adRemainSec(k, now); });
    const rc = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
    return {
      open: adSt.open, busy: Object.assign({}, adSt.busy),
      adScrolls: { gold: +a.gold || 0, exp: +a.exp || 0, dust: +a.dust || 0 },
      remain: remain, active: adActiveCount(now),
      daily: adScrollDailyState(), dailyCntText: elAdCnt ? AD_KINDS.map(function (k) { return elAdCnt[k] ? elAdCnt[k].textContent : ''; }).join(' / ') : null, dailyCnts: { gold: elAdCnt.gold ? elAdCnt.gold.textContent : null, exp: elAdCnt.exp ? elAdCnt.exp.textContent : null, dust: elAdCnt.dust ? elAdCnt.dust.textContent : null },
      dailyLefts: { gold: elAdLeft.gold ? elAdLeft.gold.textContent : null, exp: elAdLeft.exp ? elAdLeft.exp.textContent : null, dust: elAdLeft.dust ? elAdLeft.dust.textContent : null },
      dailyStored: lsGet(K.adScrollDaily),
      cfg: { DUR_MS: AD_SCROLL.DUR_MS, MAX_MS: AD_SCROLL.MAX_MS, MAX_SEC: AD_SCROLL.MAX_SEC, DAILY_MAX: AD_SCROLL.DAILY_MAX, DUR_MIN: AD_SCROLL.DUR_MS / 60000, MAX_MIN: AD_SCROLL.MAX_MS / 60000 },
      mul: { gold: combat.adScroll.mul('gold'), exp: combat.adScroll.mul('exp'), dust: combat.adScroll.mul('dust') },
      stored: lsGet(K.adScrolls),
      btn: { rect: rc(elAdBtn), cls: elAdBtn ? elAdBtn.className : null, aria: elAdBtn ? elAdBtn.getAttribute('aria-label') : null, badgeText: elAdBadge ? elAdBadge.textContent : null, badgeHidden: elAdBadge ? elAdBadge.hidden : null, rectBadge: rc(elAdBadge), rectDots: rc(elAdDots) },
      dots: elAdDots ? AD_KINDS.map(function (k) { const d = elAdDots.querySelector('[data-ad-dot="' + k + '"]'); return { kind: k, lit: !!(d && d.classList.contains('lit')) }; }) : [],
      rows: AD_KINDS.map(function (k) { const u = adUi[k] || {}; const kd = adScrollDailyState(k); return { kind: k, cls: u.row ? u.row.className : null, timer: u.timer ? u.timer.textContent : null, fill: u.fill ? u.fill.style.width : null, btnText: u.btn ? u.btn.textContent : null, btnDisabled: u.btn ? !!u.btn.disabled : null, btnAria: u.btn ? u.btn.getAttribute('aria-label') : null, left: kd.left, max: kd.max, used: kd.used, leftText: elAdLeft[k] ? elAdLeft[k].textContent : null, rect: rc(u.row), btnRect: rc(u.btn) }; }),
      sum: elAdSum ? elAdSum.textContent : null,
      modal: { rect: rc(elAdModal), on: !!(elAdModal && elAdModal.classList.contains('on')), card: rc(elAdCard), body: rc(elAdBody), bodyScroll: elAdBody ? { sh: elAdBody.scrollHeight, ch: elAdBody.clientHeight, sw: elAdBody.scrollWidth, cw: elAdBody.clientWidth } : null },
      testNote: elAdTestNote ? elAdTestNote.textContent : null,
      docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      toast: elShopToast ? { text: elShopToast.textContent, on: elShopToast.classList.contains('on') } : null,
    };
  }

  // ── 📜 진입 버튼 · 닫기 · 바깥 탭 · [▶ +20분] ──
  if (elAdBtn) elAdBtn.addEventListener('click', function () {
    Sound.unlock(); if (!saved.mute) Sound.ui();
    if (adSt.open) closeAdScroll(); else openAdScroll();
  });
  if (elAdClose) elAdClose.addEventListener('click', function () { Sound.ui(); closeAdScroll(); });
  if (elAdCloseBtn) elAdCloseBtn.addEventListener('click', function () { Sound.ui(); closeAdScroll(); });
  if (elAdModal) elAdModal.addEventListener('click', function (e) {
    if (e.target === elAdModal || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) closeAdScroll();
  });
  AD_KINDS.forEach(function (k) {
    const u = adUi[k];
    if (u && u.btn) u.btn.addEventListener('click', function () { onAdAddClick(k); });
  });

  // ════════════════════════════════════════════════════════════════════
  //  📅 7일 출석 체크 · 🏆 업적(누적 다이아) (PREVIEW 2026-12-27)
  //   · ≡ 메뉴 드로어 5항목 (공지사항 · 우편함 · 일일 미션 · 📅 출석 체크 · 🏆 업적) + 빨간 점 배지
  //   · 📅 v2.attendance = { day: 0..7, lastDate: 'YYYY-MM-DD' } — KST 자정 기준 하루 1회 · 누적 7일 순환
  //      (연속이 끊겨도 리셋 0 · 7일차 수령 다음 날 1일차 재시작) · 1일 💎30 · 2일 ✨5,000 · 3일 💎50
  //      · 4일 ✨10,000 · 5일 💎80 · 6일 ✨20,000 · 7일 스페셜 💎150 + ✨30,000
  //   · 🏆 v2.achievements = { claimed: {} } — 기존 실세이브 통계만 사용(새 전투 카운터 0)
  //      ⚔️ 몬스터 처치 · 🗺️ 최고 스테이지 · ⭐ 영웅 레벨 · 👑 승급 티어 · ✨ 소환 누적(전 부위 합 = v2.summonCount)
  //      받을 수 있는 항목 맨 위 → 진행 중 → 완료(수령) 맨 아래 · 상단 [모두 받기] 일괄 수령
  //   · 전투 스펙·결정성 영향 0 · 기존 저장 키 변경 0 (신규 저장 키 2개만 추가) · 새 에셋 파일 0
  // ════════════════════════════════════════════════════════════════════
  const ATT_REWARDS = [
    { day: 1, gems: 3000,  dust: 0 },
    { day: 2, gems: 0,     dust: 5000 },
    { day: 3, gems: 5000,  dust: 0 },
    { day: 4, gems: 0,     dust: 10000 },
    { day: 5, gems: 8000,  dust: 0 },
    { day: 6, gems: 0,     dust: 20000 },
    { day: 7, gems: 15000, dust: 30000, special: true },   // 🆕 v3.7 다이아 ×100
  ];
  const ACH_GROUPS = [
    { id: 'kills',  icon: '⚔️', name: '몬스터 처치', unit: '마리', metric: 'kills',
      tiers: [{ g: 100, r: 2000 }, { g: 500, r: 3000 }, { g: 1500, r: 5000 }, { g: 5000, r: 8000 }, { g: 15000, r: 15000 }] },
    { id: 'stage',  icon: '🗺️', name: '최고 스테이지', unit: '', metric: 'stage',
      tiers: [{ g: 10, r: 2000 }, { g: 30, r: 3000 }, { g: 50, r: 5000 }, { g: 80, r: 8000 }, { g: 100, r: 12000 }, { g: 130, r: 20000 }] },
    { id: 'level',  icon: '⭐', name: '영웅 레벨', unit: '', metric: 'lv',
      tiers: [{ g: 10, r: 2000 }, { g: 30, r: 3000 }, { g: 50, r: 5000 }, { g: 80, r: 8000 }, { g: 100, r: 12000 }] },
    { id: 'promo',  icon: '👑', name: '승급 티어', unit: '', metric: 'promoTier',
      tiers: [{ g: 1, r: 3000 }, { g: 3, r: 5000 }, { g: 5, r: 8000 }, { g: 7, r: 12000 }, { g: 9, r: 20000 }] },
    { id: 'summon', icon: '✨', name: '소환 누적', unit: '회', metric: 'summons',
      tiers: [{ g: 50, r: 2000 }, { g: 200, r: 4000 }, { g: 500, r: 6000 }, { g: 1500, r: 10000 }, { g: 5000, r: 20000 }] },
  ];
  const ACH_PROMO_NAMES = (function () {
    try { return ((window.V2Combat && window.V2Combat.PROMO && window.V2Combat.PROMO.tiers) || []).map(function (t) { return t.name; }); } catch (e) { return []; }
  })();
  // 숫자 표기 — 업적·출석은 1,500 · 15,000 같은 정확한 자릿수 (전투 HUD 의 1.5K 축약 fmtBig 과 분리)
  function plainNum(n) {
    const s = String(Math.floor(+n || 0));
    let out = '';
    for (let i = 0; i < s.length; i++) { if (i > 0 && (s.length - i) % 3 === 0 && s[0] !== '-') out += ','; out += s[i]; }
    return out;
  }
  function achTitle(grp, g) {
    if (grp.id === 'kills') return '몬스터 ' + plainNum(g) + '마리 처치';
    if (grp.id === 'stage') return '최고 스테이지 ' + plainNum(g);
    if (grp.id === 'level') return '영웅 Lv.' + plainNum(g) + ' 달성';
    if (grp.id === 'promo') return '승급 ' + (ACH_PROMO_NAMES[g] || ('티어 ' + g)) + ' 달성';
    if (grp.id === 'summon') return '누적 소환 ' + plainNum(g) + '회';
    return grp.name + ' ' + g;
  }

  const elMenuAttend = document.getElementById('menuAttend');
  const elMenuAch = document.getElementById('menuAch');
  const elMenuAttendDot = document.getElementById('menuAttendDot');
  const elMenuAchDot = document.getElementById('menuAchDot');
  const elAtModal = document.getElementById('attendModal');
  const elAtCard = document.getElementById('atCard');
  const elAtSub = document.getElementById('atSub');
  const elAtBody = document.getElementById('atBody');
  const elAtGrid = document.getElementById('atGrid');
  const elAtDay7 = document.getElementById('atDay7Wrap');
  const elAtProgBar = document.getElementById('atProgBar');
  const elAtProgFill = document.getElementById('atProgFill');
  const elAtProgTxt = document.getElementById('atProgTxt');
  const elAtStatus = document.getElementById('atStatus');
  const elAtFine = document.getElementById('atFine');
  const elAtClose = document.getElementById('atClose');
  const elAtGain = document.getElementById('atGain');
  const elAcModal = document.getElementById('achModal');
  const elAcCard = document.getElementById('acCard');
  const elAcSub = document.getElementById('acSub');
  const elAcBody = document.getElementById('acBody');
  const elAcTotal = document.getElementById('acTotal');
  const elAcClaimAll = document.getElementById('acClaimAll');
  const elAcClose = document.getElementById('acClose');
  const elAcGain = document.getElementById('acGain');
  const atSt = { open: false, sig: '' };
  const acSt = { open: false, sig: '', struct: '' };
  let attDateOverride = null;   // 검증용 KST 날짜 오버라이드 (null = 실제 KST 오늘) — 평소 null
  var menuNotifyReady = false;  // 초기화 전 refreshMissionBadge → syncMenuDot 호출 시 TDZ 가드

  // ── 📅 7일 출석 상태 (v2.attendance) ──
  let att = { day: 0, lastDate: '' };
  (function loadAtt() {
    try {
      const raw = lsGet(K.attendance);
      if (raw) {
        const o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          const d = parseInt(o.day, 10);
          att.day = isNaN(d) ? 0 : Math.max(0, Math.min(7, d));
          att.lastDate = typeof o.lastDate === 'string' ? o.lastDate.slice(0, 10) : '';
        }
      }
    } catch (e) { att = { day: 0, lastDate: '' }; }
  })();
  function saveAtt() {
    try { localStorage.setItem(K.attendance, JSON.stringify({ day: att.day | 0, lastDate: att.lastDate || '' })); } catch (e) { /* noop */ }
  }
  function attToday() { return attDateOverride || adFreeToday(); }   // KST(UTC+9) 자정 기준 YYYY-MM-DD
  // 7일차까지 받은 다음 날 → 새 주기 1일차부터 (연속이 끊겨도 day 는 그대로 유지 · 리셋 0)
  function attNormalize() {
    if (att.day >= 7 && att.lastDate !== attToday()) { att.day = 0; saveAtt(); return true; }
    if (att.day < 0) { att.day = 0; }
    return false;
  }
  function attendState() {
    const today = attToday();
    const day = Math.max(0, Math.min(7, att.day | 0));
    const canClaim = att.lastDate !== today;
    const nextDay = day >= 7 ? 1 : day + 1;
    return { day: day, lastDate: att.lastDate || '', today: today, canClaim: canClaim, nextDay: nextDay };
  }
  function atRewardHtml(rw) {
    let h = '';
    if (rw.gems) h += '<span class="at-rw gem">' + MS_GEM_SVG + '<b>' + plainNum(rw.gems) + '</b></span>';
    if (rw.dust) h += '<span class="at-rw dust">' + dustImg('at-dust') + '<b>' + plainNum(rw.dust) + '</b></span>';
    return h;
  }
  function atRewardLabel(rw) {
    if (rw.gems && rw.dust) return '별빛 다이아 ' + plainNum(rw.gems) + ' + 별빛 가루 ' + plainNum(rw.dust);
    if (rw.gems) return '별빛 다이아 ' + plainNum(rw.gems);
    return '별빛 가루 ' + plainNum(rw.dust);
  }
  function atRewardShort(rw) {
    if (rw.gems && rw.dust) return '💎 ' + plainNum(rw.gems) + ' + ✨ ' + plainNum(rw.dust);
    if (rw.gems) return '💎 ' + plainNum(rw.gems);
    return '✨ ' + plainNum(rw.dust);
  }
  function atStatusOf(st) {
    if (st.canClaim) return { cls: 'can', text: '오늘 ' + st.nextDay + '일차! ' + atRewardShort(ATT_REWARDS[st.nextDay - 1]) + ' 받을 수 있어요' };
    if (st.day >= 7) return { cls: 'done', text: '7일 주기 완주! 내일 1일차부터 새로 시작해요' };
    return { cls: 'done', text: '오늘 ' + st.day + '일차 수령 완료 · 내일 0시(KST)에 ' + (st.day + 1) + '일차!' };
  }
  function atDayCardHtml(d, st) {
    const rw = ATT_REWARDS[d - 1];
    const claimed = d <= st.day;
    const can = st.canClaim && d === st.nextDay;
    const cls = 'at-day' + (d === 7 ? ' at-day7' : '') + (claimed ? ' claimed' : (can ? ' can' : ' locked'));
    const aria = d + '일차 출석 · ' + atRewardLabel(rw) + (claimed ? ' · 수령 완료' : (can ? ' · 오늘 받기' : ' · 아직 잠김'));
    const stHtml = claimed ? '<i class="at-chk" aria-hidden="true">✓</i>' : (can ? '<b class="at-cta">받기</b>' : '<i class="at-lock" aria-hidden="true">잠금</i>');
    let h;
    if (d === 7) {
      h = '<span class="at-d7-l"><i class="at-special" aria-hidden="true">SPECIAL</i><b class="at-day-no">7일차</b></span>' +
          '<span class="at-rw-row">' + atRewardHtml(rw) + '</span>' +
          '<span class="at-st">' + stHtml + '</span>';
    } else {
      h = '<span class="at-day-head"><b class="at-day-no">' + d + '일차</b></span>' +
          '<span class="at-rw-row">' + atRewardHtml(rw) + '</span>' +
          '<span class="at-rw-lb">' + (rw.gems ? '별빛 다이아' : '별빛 가루') + '</span>' +
          '<span class="at-st">' + stHtml + '</span>';
    }
    return '<button class="' + cls + '" type="button" role="listitem" data-atday="' + d + '"' + (can ? '' : ' disabled') + ' aria-label="' + aria + '">' + h + '</button>';
  }
  function renderAttend(force) {
    if (!elAtModal) return null;
    attNormalize();
    const st = attendState();
    const sig = st.day + '|' + st.lastDate + '|' + st.today + '|' + (st.canClaim ? 1 : 0) + '|' + st.nextDay;
    if (!force && atSt.sig === sig) return st;
    atSt.sig = sig;
    if (elAtGrid) elAtGrid.innerHTML = [1, 2, 3, 4, 5, 6].map(function (d) { return atDayCardHtml(d, st); }).join('');
    if (elAtDay7) elAtDay7.innerHTML = atDayCardHtml(7, st);
    if (elAtProgFill) elAtProgFill.style.width = Math.round((st.day / 7) * 100) + '%';
    if (elAtProgTxt) elAtProgTxt.textContent = st.day + ' / 7';
    if (elAtProgBar) { elAtProgBar.setAttribute('aria-valuenow', String(st.day)); elAtProgBar.setAttribute('aria-valuetext', '이번 주기 ' + st.day + ' / 7'); }
    const sst = atStatusOf(st);
    if (elAtStatus) { elAtStatus.className = 'at-status ' + sst.cls; elAtStatus.textContent = sst.text; }
    setDustIcons(elAtBody);
    return st;
  }
  function flashGain(el, text) {
    if (!el || !text) return;
    el.textContent = text;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    el.setAttribute('aria-hidden', 'false');
    clearTimeout(el.__gainTimer);
    el.__gainTimer = setTimeout(function () { el.classList.remove('show'); el.setAttribute('aria-hidden', 'true'); }, 1500);
  }
  function attGainText(rw) {
    const p = [];
    if (rw.gems) p.push('+' + plainNum(rw.gems) + ' 💎');
    if (rw.dust) p.push('+' + plainNum(rw.dust) + ' ✨');
    return p.join('  ');
  }
  function attToastText(day, rw) {
    return '📅 ' + day + '일차 출석' + (rw.special ? ' 스페셜' : '') + '! ' + atRewardShort(rw) + ' 지급!';
  }
  // 오늘의 출석 1회 수령 — 즉시 지급 + 토스트 + SFX(claim) + 저장 (하루 1회 · 재클릭·중복 수령 차단)
  function claimAttend() {
    attNormalize();
    const st = attendState();
    if (!st.canClaim) {
      Sound.deny();
      showShopToast('오늘 출석은 이미 받았어요 · 내일 0시(KST)에 다시 열려요');
      return { ok: false, reason: 'claimed', day: st.day, lastDate: st.lastDate, today: st.today, gems: S.gems, dust: bigN(S.dust) };
    }
    const day = st.nextDay;
    const rw = ATT_REWARDS[day - 1];
    if (rw.gems) S.gems += rw.gems;
    if (rw.dust) S.dust = bigN(S.dust) + rw.dust;
    att.day = day; att.lastDate = st.today;
    saveAtt();
    hudCache.gems = undefined;
    saveProgress();
    refreshHud();
    Sound.claim();
    if (rw.gems) showGemGain(rw.gems, false);
    flashGain(elAtGain, attGainText(rw));
    showShopToast(attToastText(day, rw), 2600);
    atSt.sig = '';
    if (atSt.open) renderAttend(true);
    syncMenuDot();
    return { ok: true, day: day, gems: rw.gems, dust: rw.dust, special: !!rw.special, gemsAfter: S.gems, dustAfter: bigN(S.dust), lastDate: att.lastDate };
  }
  function openAttend() {
    if (!elAtModal) return false;
    closeMenu(); closeNotice(); closeMail(); closeSettings(); closeAdScroll();
    if (ms.open) closeMissions();
    if (acSt.open) closeAch();
    attNormalize();
    atSt.open = true;
    atSt.sig = '';
    document.body.classList.add('at-open');
    elAtModal.classList.add('on');
    elAtModal.setAttribute('aria-hidden', 'false');
    renderAttend(true);
    if (elAtCard) { elAtCard.classList.remove('pop'); void elAtCard.offsetWidth; elAtCard.classList.add('pop'); }
    syncMenuDot();
    return true;
  }
  function closeAttend() {
    if (!elAtModal || !atSt.open) return false;
    atSt.open = false;
    document.body.classList.remove('at-open');
    elAtModal.classList.remove('on');
    elAtModal.setAttribute('aria-hidden', 'true');
    return true;
  }

  // ── 🏆 업적 상태 (v2.achievements = { claimed: {} }) ──
  let ach = { claimed: {} };
  (function loadAch() {
    try {
      const raw = lsGet(K.achievements);
      if (raw) {
        const o = JSON.parse(raw);
        if (o && typeof o === 'object' && o.claimed && typeof o.claimed === 'object') {
          for (const id in o.claimed) if (o.claimed[id]) ach.claimed[id] = 1;
        }
      }
    } catch (e) { ach = { claimed: {} }; }
  })();
  function saveAch() {
    try { localStorage.setItem(K.achievements, JSON.stringify({ claimed: ach.claimed })); } catch (e) { /* noop */ }
  }
  // 기존 실제 세이브 통계만 읽는다 (새 전투 카운터 0) — kills · 최고 스테이지(현재 스테이지 + 기존 미션 누적 최고) · Lv · 승급 티어 · 소환 누적(4풀 합 = v2.summonCount_weapon+armor+accessory+skill)
  function achSnapshot() {
    let maxStage = Math.max(1, S.stage | 0);
    try {
      if (Missions) {
        const mst = Missions.state();
        const ms0 = (mst && mst.all) ? (parseInt(mst.all.maxStage, 10) || 0) : 0;
        if (ms0 > maxStage) maxStage = ms0;
      }
    } catch (e) { /* 미션 모듈을 못 읽으면 현재 스테이지로만 */ }
    // 누적 소환(업적) = 4풀 합 — 단, 공용 세이브에서 이관된 기준값(summonLegacy.count)은 4번이 아니라 한 번만 센다
    //   (이관만으로 업적 진행도가 4배 뛰지 않게 · 이관 후 각 풀이 기준값을 넘긴 횟수만 더한다 · 새 세이브는 기준값 0 → 4풀 합 그대로)
    const legacyBase = (function () { try { const v = parseInt(localStorage.getItem(K.summonCount), 10); return (!isNaN(v) && v > 0) ? v : 0; } catch (e) { return 0; } })();   // 구 공용 키는 수정하지 않고 기준값으로만 읽음
    const summonTotal = SUMMON_POOLS.reduce(function (a, p) { const c = SUM[p].count | 0; return a + (legacyBase > 0 ? Math.max(0, c - legacyBase) : c); }, legacyBase > 0 ? legacyBase : 0);
    return { kills: bigN(S.kills), stage: maxStage, lv: Math.max(1, S.level | 0), promoTier: Math.max(0, S.promoTier | 0), summons: Math.max(0, summonTotal) };
  }
  function achList() {
    const sn = achSnapshot();
    const out = [];
    ACH_GROUPS.forEach(function (grp, gi) {
      grp.tiers.forEach(function (t, ti) {
        const id = grp.id + '_' + ti;
        const cur = sn[grp.metric] | 0;
        const done = cur >= t.g;
        const claimed = !!ach.claimed[id];
        const can = done && !claimed;
        out.push({
          id: id, gi: gi, ti: ti, grpId: grp.id, icon: grp.icon, grpName: grp.name, title: achTitle(grp, t.g),
          cur: cur, goal: t.g, reward: t.r,
          pct: Math.max(0, Math.min(100, Math.round((Math.min(cur, t.g) / t.g) * 100))),
          done: done, claimed: claimed, can: can, state: claimed ? 'claimed' : (can ? 'can' : 'prog'),
        });
      });
    });
    const rank = { can: 0, prog: 1, claimed: 2 };
    out.sort(function (a, b) { return (rank[a.state] - rank[b.state]) || (a.gi - b.gi) || (a.ti - b.ti); });
    return out;
  }
  function achClaimable() { return achList().filter(function (x) { return x.can; }); }
  function acRowHtml(x) {
    const progTxt = plainNum(Math.min(x.cur, x.goal)) + ' / ' + plainNum(x.goal);
    const cta = x.claimed ? '✓' : (x.can ? '받기' : x.pct + '%');
    const aria = x.title + ' · ' + plainNum(x.cur) + ' / ' + plainNum(x.goal) + ' · 별빛 다이아 ' + x.reward +
      (x.claimed ? ' · 수령 완료' : (x.can ? ' · 받기' : ' · 진행 ' + x.pct + '%'));
    return '<button class="ac-row ' + x.state + '" type="button" data-achid="' + x.id + '"' + (x.can ? '' : ' disabled') + ' aria-label="' + aria + '">' +
      '<span class="ac-ico" aria-hidden="true">' + x.icon + '</span>' +
      '<span class="ac-main">' +
        '<b class="ac-name">' + x.title + '</b>' +
        '<span class="ac-sub"><span class="ac-bar" aria-hidden="true"><i style="width:' + x.pct + '%"></i></span><em class="ac-prog">' + progTxt + '</em></span>' +
      '</span>' +
      '<span class="ac-rw">' + MS_GEM_SVG + '<b>+' + plainNum(x.reward) + '</b></span>' +
      '<span class="ac-cta">' + cta + '</span>' +
    '</button>';
  }
  function renderAch(force) {
    if (!elAcBody) return null;
    const list = achList();
    const claimables = list.filter(function (x) { return x.can; });
    const gems = claimables.reduce(function (a, x) { return a + x.reward; }, 0);
    const claimedN = list.filter(function (x) { return x.claimed; }).length;
    // 구조 서명(항목 순서·상태)이 바뀔 때만 목록을 다시 그리고, 진행률만 바뀐 경우엔 바·숫자만 제자리 갱신 (탭 도중 DOM 교체 0)
    const struct = list.map(function (x) { return x.id + ':' + x.state; }).join(',');
    const sig = struct + '|' + list.map(function (x) { return x.pct; }).join(',') + '|' + gems;
    const model = { open: acSt.open, list: list, claimables: claimables, gems: gems, claimedN: claimedN, total: list.length };
    if (!force && acSt.sig === sig) return model;
    const rebuild = force || acSt.struct !== struct || !elAcBody.children.length;
    acSt.sig = sig;
    acSt.struct = struct;
    const sc = elAcBody.scrollTop;
    if (elAcSub) elAcSub.textContent = '누적 다이아 업적 · 영구 1회 수령 · ' + claimedN + ' / ' + list.length + ' 수령';
    if (elAcTotal) elAcTotal.innerHTML = '받을 보상 <b>' + claimables.length + '</b>개 · ' + MS_GEM_SVG + '<b>' + plainNum(gems) + '</b>';
    if (elAcClaimAll) {
      elAcClaimAll.disabled = !claimables.length;
      elAcClaimAll.classList.toggle('can', claimables.length > 0);
      elAcClaimAll.setAttribute('aria-label', claimables.length ? ('모두 받기 · 별빛 다이아 ' + plainNum(gems) + ' 일괄 수령') : '모두 받기 · 받을 보상 없음');
    }
    if (rebuild) {
      elAcBody.innerHTML = list.map(acRowHtml).join('');
      elAcBody.scrollTop = sc;
    } else {
      list.forEach(function (x) {
        const row = elAcBody.querySelector('[data-achid="' + x.id + '"]');
        if (!row) return;
        const bar = row.querySelector('.ac-bar > i'); if (bar) bar.style.width = x.pct + '%';
        const pr = row.querySelector('.ac-prog'); if (pr) pr.textContent = plainNum(Math.min(x.cur, x.goal)) + ' / ' + plainNum(x.goal);
        const cta = row.querySelector('.ac-cta'); if (cta && x.state === 'prog') cta.textContent = x.pct + '%';
        row.setAttribute('aria-label', x.title + ' · ' + plainNum(x.cur) + ' / ' + plainNum(x.goal) + ' · 별빛 다이아 ' + x.reward +
          (x.claimed ? ' · 수령 완료' : (x.can ? ' · 받기' : ' · 진행 ' + x.pct + '%')));
      });
    }
    return model;
  }
  function claimAch(id) {
    const item = achList().find(function (x) { return x.id === id; }) || null;
    if (!item) return { ok: false, reason: 'unknown', id: id, gems: S.gems };
    if (item.claimed) {
      Sound.deny(); showShopToast('이미 수령한 업적이에요');
      return { ok: false, reason: 'claimed', id: id, gems: S.gems };
    }
    if (!item.can) {
      Sound.deny(); showShopToast('아직 달성하지 못한 업적! · ' + plainNum(item.cur) + ' / ' + plainNum(item.goal));
      return { ok: false, reason: 'locked', id: id, gems: S.gems };
    }
    ach.claimed[id] = 1;
    saveAch();
    S.gems += item.reward;
    hudCache.gems = undefined;
    saveProgress();
    refreshHud();
    Sound.claim();
    showGemGain(item.reward, false);
    flashGain(elAcGain, '+' + plainNum(item.reward) + ' 💎');
    showShopToast('🏆 업적 달성! ' + item.title + ' · +' + plainNum(item.reward) + ' 💎', 2400);
    renderAch(true);
    syncMenuDot();
    return { ok: true, id: id, reward: item.reward, gemsAfter: S.gems };
  }
  function claimAllAch() {
    const list = achClaimable();
    if (!list.length) {
      Sound.deny();
      showShopToast('지금 받을 수 있는 업적 보상이 없어요');
      return { ok: false, reason: 'none', gems: S.gems };
    }
    let sum = 0;
    const ids = [];
    list.forEach(function (x) { ach.claimed[x.id] = 1; sum += x.reward; ids.push(x.id); });
    saveAch();
    S.gems += sum;
    hudCache.gems = undefined;
    saveProgress();
    refreshHud();
    Sound.claim();
    showGemGain(sum, false);
    flashGain(elAcGain, '+' + plainNum(sum) + ' 💎');
    showShopToast('🏆 업적 보상 ' + list.length + '건 일괄 수령! · +' + plainNum(sum) + ' 💎', 2600);
    renderAch(true);
    syncMenuDot();
    return { ok: true, count: list.length, gems: sum, ids: ids, gemsAfter: S.gems };
  }
  function openAch() {
    if (!elAcModal) return false;
    closeMenu(); closeNotice(); closeMail(); closeSettings(); closeAdScroll();
    if (ms.open) closeMissions();
    if (atSt.open) closeAttend();
    acSt.open = true;
    acSt.sig = '';
    document.body.classList.add('ac-open');
    elAcModal.classList.add('on');
    elAcModal.setAttribute('aria-hidden', 'false');
    renderAch(true);
    if (elAcCard) { elAcCard.classList.remove('pop'); void elAcCard.offsetWidth; elAcCard.classList.add('pop'); }
    syncMenuDot();
    return true;
  }
  function closeAch() {
    if (!elAcModal || !acSt.open) return false;
    acSt.open = false;
    document.body.classList.remove('ac-open');
    elAcModal.classList.remove('on');
    elAcModal.setAttribute('aria-hidden', 'true');
    return true;
  }

  // ── ≡ 버튼 빨간 점 · 드로어 항목 빨간 점 배지 — 일일 미션 + 📅 출석 + 🏆 업적 + 📬 우편 + 📢 읽지 않은 공지 합산 ──
  var menuDotParts = { mission: 0, attend: 0, ach: 0, mail: 0, notice: 0, total: 0 };   // v2.7 — 합산 내역 검증용(중복·누락 0)
  function syncMenuDot() {
    const md = document.getElementById('menuDot');
    const m = hudCache.msBadge | 0;
    let attN = 0, achN = 0, mailN = 0, ntN = 0;
    if (menuNotifyReady) {
      attNormalize();
      attN = attendState().canClaim ? 1 : 0;
      achN = achClaimable().length;
      mailN = mailUnclaimed();
      ntN = noticeUnreadCount();   // 🆕 v2.7 — 읽지 않은 공지 수(원격 + 기본 · v2.seenNotices 에 없는 id)
    }
    if (elMenuAttendDot) elMenuAttendDot.hidden = !attN;
    if (elMenuAchDot) elMenuAchDot.hidden = !(achN > 0);
    if (elMenuMailDot) elMenuMailDot.hidden = !(mailN > 0);
    if (elMenuNoticeBadge) { elMenuNoticeBadge.hidden = !(ntN > 0); elMenuNoticeBadge.textContent = String(ntN); }
    if (elMenuNotice) {
      elMenuNotice.classList.toggle('has', ntN > 0);
      elMenuNotice.setAttribute('aria-label', ntN > 0 ? ('공지사항 · 읽지 않은 공지 ' + ntN + '개') : '공지사항 · 새 공지 없음');
    }
    if (elMenuMail) {
      elMenuMail.classList.toggle('has', mailN > 0);
      elMenuMail.setAttribute('aria-label', mailN > 0 ? ('우편함 · 받을 보상 ' + mailN + '개') : '우편함 · 받을 보상 없음');
    }
    if (elMenuAttend) {
      elMenuAttend.classList.toggle('has', attN > 0);
      elMenuAttend.setAttribute('aria-label', attN ? '출석 체크 · 오늘 받을 수 있어요' : '출석 체크 · 오늘 수령 완료');
    }
    if (elMenuAch) {
      elMenuAch.classList.toggle('has', achN > 0);
      elMenuAch.setAttribute('aria-label', achN > 0 ? ('업적 · 받을 보상 ' + achN + '개') : '업적 · 받을 보상 없음');
    }
    const total = m + attN + achN + mailN + ntN;
    menuDotParts.mission = m; menuDotParts.attend = attN; menuDotParts.ach = achN; menuDotParts.mail = mailN; menuDotParts.notice = ntN; menuDotParts.total = total;
    if (md) md.hidden = !(total > 0);
    if (elMenuBtn) elMenuBtn.setAttribute('aria-label', total > 0 ? ('메뉴 열기 · 받을 보상 ' + total + '개') : '메뉴 열기');
    return total;
  }
  // 0.5초 틱(미션 tick)과 열기/수령 시 확인 — KST 자정이 지나면 출석 카드·배지가 자동으로 다음 날로 이동
  function achAttendTick() {
    if (!menuNotifyReady) return false;
    if (attNormalize()) atSt.sig = '';
    syncMenuDot();
    if (atSt.open) renderAttend(false);
    if (acSt.open) renderAch(false);
    return true;
  }

  function rcOf4(el) { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; }
  function attendDebugState() {
    attNormalize();
    const st = attendState();
    const cards = Array.prototype.slice.call(document.querySelectorAll('#atGrid [data-atday], #atDay7Wrap [data-atday]')).map(function (b) {
      return { day: +(b.dataset.atday || 0), cls: b.className, disabled: !!b.disabled, text: b.innerText.replace(/\s+/g, ' ').trim(), aria: b.getAttribute('aria-label'), rect: rcOf4(b),
        kids: Array.prototype.slice.call(b.querySelectorAll('.at-day-no, .at-rw, .at-rw-lb, .at-cta, .at-chk, .at-lock, .at-special')).map(function (k) { return { cls: k.className, clip: k.scrollWidth - k.clientWidth }; }) };
    });
    const md = document.getElementById('menuDot');
    return {
      open: atSt.open, modalOn: !!(elAtModal && elAtModal.classList.contains('on')), aria: elAtModal ? elAtModal.getAttribute('aria-hidden') : null,
      day: st.day, lastDate: st.lastDate, today: st.today, canClaim: st.canClaim, nextDay: st.nextDay,
      stored: lsGet(K.attendance), gems: S.gems, dust: bigN(S.dust),
      sub: elAtSub ? elAtSub.textContent : null,
      prog: elAtProgTxt ? elAtProgTxt.textContent : null, progFill: elAtProgFill ? elAtProgFill.style.width : null,
      status: elAtStatus ? elAtStatus.textContent : null, statusCls: elAtStatus ? elAtStatus.className : null,
      fine: elAtFine ? elAtFine.textContent : null,
      gain: elAtGain ? { text: elAtGain.textContent, on: elAtGain.classList.contains('show') } : null,
      cards: cards,
      card: rcOf4(elAtCard), body: rcOf4(elAtBody),
      bodyScroll: elAtBody ? { sh: elAtBody.scrollHeight, ch: elAtBody.clientHeight, sw: elAtBody.scrollWidth, cw: elAtBody.clientWidth } : null,
      toast: elShopToast ? { text: elShopToast.textContent, on: elShopToast.classList.contains('on') } : null,
      dots: { attend: elMenuAttendDot ? !elMenuAttendDot.hidden : null, ach: elMenuAchDot ? !elMenuAchDot.hidden : null, menu: md ? !md.hidden : null },
      docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  }
  function achDebugState() {
    const list = achList();
    const claimables = list.filter(function (x) { return x.can; });
    const md = document.getElementById('menuDot');
    const rows = Array.prototype.slice.call(document.querySelectorAll('#acBody [data-achid]')).map(function (b) {
      return { id: b.dataset.achid, cls: b.className, disabled: !!b.disabled, text: b.innerText.replace(/\s+/g, ' ').trim(), aria: b.getAttribute('aria-label'), rect: rcOf4(b) };
    });
    return {
      open: acSt.open, modalOn: !!(elAcModal && elAcModal.classList.contains('on')), aria: elAcModal ? elAcModal.getAttribute('aria-hidden') : null,
      gems: S.gems, stored: lsGet(K.achievements), claimedIds: Object.keys(ach.claimed).sort(),
      snapshot: achSnapshot(), total: list.length, claimedN: list.filter(function (x) { return x.claimed; }).length,
      claimableN: claimables.length, claimableGems: claimables.reduce(function (a, x) { return a + x.reward; }, 0),
      list: list.map(function (x) { return { id: x.id, state: x.state, cur: x.cur, goal: x.goal, reward: x.reward, pct: x.pct, title: x.title }; }),
      dom: {
        sub: elAcSub ? elAcSub.textContent : null,
        total: elAcTotal ? elAcTotal.innerText.replace(/\s+/g, ' ').trim() : null,
        claimAllDisabled: elAcClaimAll ? !!elAcClaimAll.disabled : null, claimAllCls: elAcClaimAll ? elAcClaimAll.className : null, claimAllText: elAcClaimAll ? elAcClaimAll.textContent : null,
        rows: rows, rowCount: rows.length, card: rcOf4(elAcCard), body: rcOf4(elAcBody),
        bodyScroll: elAcBody ? { sh: elAcBody.scrollHeight, ch: elAcBody.clientHeight, sw: elAcBody.scrollWidth, cw: elAcBody.clientWidth, top: elAcBody.scrollTop } : null,
        gain: elAcGain ? { text: elAcGain.textContent, on: elAcGain.classList.contains('show') } : null,
        toast: elShopToast ? { text: elShopToast.textContent, on: elShopToast.classList.contains('on') } : null,
        docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      },
      dots: { ach: elMenuAchDot ? !elMenuAchDot.hidden : null, attend: elMenuAttendDot ? !elMenuAttendDot.hidden : null, menu: md ? !md.hidden : null },
    };
  }

  // ── 📅🏆 진입(≡ 메뉴) · 닫기 · 바깥 탭 · 수령 클릭 ──
  if (elMenuAttend) elMenuAttend.addEventListener('click', function () { Sound.unlock(); if (!saved.mute) Sound.ui(); closeMenu(); openAttend(); });
  if (elMenuAch) elMenuAch.addEventListener('click', function () { Sound.unlock(); if (!saved.mute) Sound.ui(); closeMenu(); openAch(); });
  if (elAtClose) elAtClose.addEventListener('click', function () { Sound.ui(); closeAttend(); });
  if (elAtModal) elAtModal.addEventListener('click', function (e) {
    if (e.target === elAtModal || (e.target && e.target.classList && (e.target.classList.contains('um-pos') || e.target.classList.contains('at-pos')))) closeAttend();
  });
  if (elAtBody) elAtBody.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-atday]') : null;
    if (!b || b.disabled) return;
    claimAttend();
  });
  if (elAcClose) elAcClose.addEventListener('click', function () { Sound.ui(); closeAch(); });
  if (elAcModal) elAcModal.addEventListener('click', function (e) {
    if (e.target === elAcModal || (e.target && e.target.classList && (e.target.classList.contains('um-pos') || e.target.classList.contains('ac-pos')))) closeAch();
  });
  if (elAcBody) elAcBody.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-achid]') : null;
    if (!b || b.disabled) return;
    Sound.unlock();
    claimAch(b.dataset.achid);
  });
  if (elAcClaimAll) elAcClaimAll.addEventListener('click', function () {
    if (elAcClaimAll.disabled) return;
    Sound.unlock();
    const r = claimAllAch();
    if (r.ok) popEl(elAcClaimAll); else denyEl(elAcClaimAll);
  });

  // ════════════════════════════════════════════════════════════════════
  //  🧭 초보자 가이드 (v2.5 PREVIEW) — 신규 세이브 첫 5분 1줄 미션 바
  //   · 저장: v2.onboard 한 키 — { v:1, skip, fin, auto, done:{atk,summon,equip,up,boss}, paid:{...}, sk0:'초기 6슬롯 서명' }
  //   · 5단계 (전부 실제 게임 상태로만 판정 · 새 전투 카운터 0)
  //       ① atk    골드로 공격력 강화 1회              — v2.lvAtk ≥ 1
  //       ② summon 소환 1회                            — 4풀 소환 누적 합 ≥ 1
  //       ③ equip  획득한 장비 또는 스킬 장착           — eqWeapon ≠ normal_1 · 방어구/반지 장착 · 스킬 6슬롯이 초기(sk0)에서 바뀜
  //       ④ up     최대 체력·치명타 강화 1회 (또는 합성) — v2.lvHp ≥ 1 · v2.lvCrit ≥ 1 · 누적 합성 ≥ 1
  //       ⑤ boss   스테이지 보스 도전 또는 던전 입장    — 최고 도달 STAGE ≥ 10 · 보스 게이트 · 던전 입장/열쇠 사용
  //   · 단계 완료마다 +3💎 (총 15💎 · 1회 한정 — paid 로 중복 지급 원천 차단 · 재로드 지급 0)
  //   · 5/5 완료 → fin=1 자동 숨김 / ✕ → skip=1 영구 숨김
  //   · v2.onboard 가 없는 세이브가 이미 진행 상태면 기존 유저로 보고 자동 완료(보상 0 · auto=1 · 미노출)
  //   · 위치: top = safe-area + 90px · 높이 28px (테마 배너·보스 HUD·던전 HUD·WARNING 띠와 같은 컨텍스트 밴드)
  //       → 그 연출이 떠 있는 동안에는 잠시 숨겨 겹침 0px. #hud(0~58)·#stageWrap(52~80)·#gemGain(58~88) 위 ·
  //         #buffChips/#stageBanner(156~)·#skillBar·#shop 아래. 탭하면 대상 탭으로 이동 + 대상 반짝임(.gb-hi).
  // ════════════════════════════════════════════════════════════════════
  var guideReady = false;
  let guide = null;
  let guideSig = '';
  let guideHiTimer = 0;
  const GUIDE_KEY = 'v2.onboard';
  const GUIDE_REWARD = 300;   // 🆕 v3.7 다이아 ×100 (3 → 300)
  //   · 🆕 v3.7.2 — 6단계: 신규 유저는 스킬이 잠긴 채 시작 → [스킬 소환 1회] 단계에서 첫 스킬 해금 (무료 5/5 통합으로 0💎 체험)
  const GUIDE_ORDER = ['atk', 'summon', 'skill', 'equip', 'up', 'boss'];
  const GUIDE_TXT = {
    atk: '강화 탭에서 공격력 1회 강화',
    summon: '소환 1회 해보기',
    skill: '상점에서 스킬 소환 1회 (무료!)',
    equip: '획득한 스킬·장비 1개 장착',
    up: '최대 체력·치명타 강화 1회',
    upSynth: '최대 체력·치명타 강화 또는 합성',
    boss: '보스 도전 또는 던전 입장',
  };
  function guideSkillOwned() {
    let n = 0;
    try { for (const id in S.skills.owned) n += (S.skills.owned[id] | 0); } catch (e) { /* noop */ }
    return n;
  }
  var elGuideBar = document.getElementById('guideBar');     // var: 부팅 초기 showTitle()→refreshGuideBar() 호출 시 TDZ 안전 (선언 전 undefined → guard)
  var elGuideGo = document.getElementById('guideGo');
  var elGuideSkip = document.getElementById('guideSkip');   // v3.7.2 — 화면의 × 버튼은 제거(최소화 토글 #guideMin 으로 교체) · 검증 훅 guideSkipNow() 전용
  var elGuideMin = document.getElementById('guideMin');
  var elGuideOpen = document.getElementById('guideOpen');
  var elGuideStep = document.getElementById('guideStep');
  var elGuideStepMini = document.getElementById('guideStepMini');
  var elGuideTxt = document.getElementById('guideTxt');
  const GUIDE_MIN_KEY = 'v2.guideMin';   // v3.7.2 — 최소화(접힘) 상태 '1'/'0' · 새로고침 유지
  let guideMin = false;
  function guideMinLoad() { try { guideMin = lsGet(GUIDE_MIN_KEY) === '1'; } catch (e) { guideMin = false; } }
  function guideMinSave() { try { lsSet(GUIDE_MIN_KEY, guideMin ? '1' : '0'); } catch (e) { /* noop */ } }
  function guideSetMin(v) {
    guideMin = !!v; guideMinSave(); guideSig = '';
    refreshGuideBar();
    try { Sound.ui(); } catch (e) { /* noop */ }
    return guideMin;
  }

  function guideSaveState() { try { localStorage.setItem(GUIDE_KEY, JSON.stringify(guide)); } catch (e) { /* noop */ } }
  function guideSlotsSig() { try { return (S.skills && S.skills.slots ? S.skills.slots : []).join(','); } catch (e) { return ''; } }
  function guideSummonTotal() { let n = 0; for (let i = 0; i < SUMMON_POOLS.length; i++) n += (SUM[SUMMON_POOLS[i]].count | 0); return n; }
  function guideSynthCount() {
    if (!E3) return 0;
    let n = 0;
    try { const cats = ['weapon', 'armor', 'ring']; for (let i = 0; i < 3; i++) n += eqBulkPlan(cats[i]).length; } catch (e) { return 0; }
    return n;
  }
  function guideMergeCount() {
    try { if (Missions) { const st = Missions.state(); return (st && st.all ? (st.all.merges | 0) : 0); } } catch (e) { /* noop */ }
    return 0;
  }
  function guideDungeonUsed() {
    if (S.dungeon && S.dungeon.on) return true;
    try {
      if (dg && dg.keys) for (let i = 0; i < DGN_ORDER.length; i++) { const k = DGN_ORDER[i]; if ((dg.keys[k] | 0) < 2 || (dg.best[k] | 0) > 0) return true; }
    } catch (e) { /* noop */ }
    return false;
  }
  function guideCond() {
    return {
      atk: (S.lv.atk | 0) >= 1,
      summon: guideSummonTotal() >= 1,
      skill: guideSkillOwned() >= 1,
      equip: !!(S.weapon && S.weapon !== 'normal_1') || !!(S.armor && S.armor !== 'a0_1') || !!(S.ring && S.ring !== 'r0_1') || (!!guide.sk0 && guideSlotsSig() !== guide.sk0),
      up: ((S.lv.hp | 0) >= 1 || (S.lv.crit | 0) >= 1 || guideMergeCount() >= 1),
      boss: (stageBestReached() >= 10 || !!S.bossGate || guideDungeonUsed()),
    };
  }
  function guideCurKey() {
    if (!guide) return null;
    for (let i = 0; i < GUIDE_ORDER.length; i++) if (!guide.done[GUIDE_ORDER[i]]) return GUIDE_ORDER[i];
    return null;
  }
  function guideInit() {
    if (guideReady) return;
    let o = null;
    try { const raw = lsGet(GUIDE_KEY); if (raw) { const p = JSON.parse(raw); if (p && typeof p === 'object') o = p; } } catch (e) { o = null; }
    if (o) {
      guide = { v: 1, skip: o.skip ? 1 : 0, fin: o.fin ? 1 : 0, auto: o.auto ? 1 : 0, done: {}, paid: {}, sk0: typeof o.sk0 === 'string' ? o.sk0 : '' };
      for (let i = 0; i < GUIDE_ORDER.length; i++) { const k = GUIDE_ORDER[i]; if (o.done && o.done[k]) guide.done[k] = 1; if (o.paid && o.paid[k]) guide.paid[k] = 1; }
    } else {
      // 첫 등장 — 이미 진행한 세이브(기존 유저)인가? (완전 초기 세이브 = STAGE 1 · 처치 0 · 강화 0 · 소환 0 · 합성 0 · 기본 무기 그대로)
      const progressed = (S.stage | 0) > 1 || Number(bigN(S.kills)) > 0 || (S.lv.atk | 0) > 0 || (S.lv.hp | 0) > 0 || (S.lv.crit | 0) > 0 || (S.lv.critDmg | 0) > 0
        || guideSummonTotal() > 0 || guideMergeCount() > 0 || guideSynthCount() > 0 || (S.level | 0) > 1
        || !!(S.weapon && S.weapon !== 'normal_1') || !!(S.armor && S.armor !== 'a0_1') || !!(S.ring && S.ring !== 'r0_1');
      guide = { v: 1, skip: 0, fin: 0, auto: 0, done: {}, paid: {}, sk0: guideSlotsSig() };
      if (progressed) {
        // 기존 유저 — 자동 완료 처리 (보상 0 · 미노출 · 다시 계산하지 않도록 저장)
        for (let i = 0; i < GUIDE_ORDER.length; i++) { guide.done[GUIDE_ORDER[i]] = 1; guide.paid[GUIDE_ORDER[i]] = 1; }
        guide.fin = 1; guide.auto = 1;
      }
      guideSaveState();
    }
    guideReady = true;
    guideSig = '';
    guideMinLoad();   // v3.7.2 — 접힘 상태 복원 (새로고침 유지)
  }
  // 같은 상단 대역(90~118)을 쓰는 연출·HUD 가 떠 있으면 잠시 숨긴다 → 겹침 0px
  function guideVisible() {
    if (!guide || guide.fin || guide.skip) return false;
    if (titleOn || pro) return false;
    if (pkSt.open) return false;   // ✨ v2.7: 패치 안내 팝업이 떠 있으면 가이드 바 숨김
    if (elOff && elOff.classList.contains('show')) return false;
    if (elBoss && elBoss.classList.contains('on')) return false;
    if (document.body.classList.contains('in-dungeon')) return false;
    if (elThemeBanner && elThemeBanner.classList.contains('show')) return false;
    if (elGolemWarn && elGolemWarn.classList.contains('show')) return false;
    if (elClear && elClear.classList.contains('show')) return false;
    return true;
  }
  function refreshGuideBar() {
    if (!elGuideBar || !elGuideGo) return false;
    if (!guideReady) {
      if (titleOn || pro) return false;   // 타이틀·프롤로그 중에는 판정 시작 안 함
      guideInit();
    }
    if (!guide) return false;
    let dirty = false, gained = 0;
    // 1) 단계 완료 판정 + 단계당 보상 (1회 한정 · paid 로 중복 차단)
    const cond = guideCond();
    for (let i = 0; i < GUIDE_ORDER.length; i++) {
      const k = GUIDE_ORDER[i];
      if (guide.done[k] || !cond[k]) continue;
      guide.done[k] = 1; dirty = true;
      if (!guide.paid[k]) { guide.paid[k] = 1; if (!guide.auto && !guide.skip && !guide.fin) gained += GUIDE_REWARD; }
    }
    if (dirty) {
      const curKeys = GUIDE_ORDER.filter(function (k) { return !guide.done[k]; });
      if (gained > 0) {
        S.gems += gained; hudCache.gems = undefined;
        saveProgress();
        try { Sound.claim(); } catch (e) { /* noop */ }
        showGemGain(gained, false);   // +3💎 플로팅 (가이드 바가 떠 있으면 body.guide-on 으로 바 아래 122px 에 표시)
        elGuideBar.classList.remove('gb-flash'); void elGuideBar.offsetWidth; elGuideBar.classList.add('gb-flash');
      }
      if (!curKeys.length) {
        guide.fin = 1;
        showBanner('🧭 초보자 가이드 완료!', '', 1600);
      }
      guideSaveState();
    }
    // 2) 표시 (완료·건너뛰기·연출 중이면 숨김)
    const cur = guideCurKey();
    const vis = guideVisible();
    const txt = cur ? (cur === 'up' && guideSynthCount() > 0 ? GUIDE_TXT.upSynth : GUIDE_TXT[cur]) : '';
    const idx = cur ? (GUIDE_ORDER.indexOf(cur) + 1) : GUIDE_ORDER.length;
    const stepMax = GUIDE_ORDER.length;
    const sig = [vis ? 1 : 0, cur || '-', txt, idx, guideMin ? 1 : 0].join('|');
    if (sig !== guideSig) {
      guideSig = sig;
      elGuideBar.hidden = !vis;
      elGuideBar.classList.toggle('min', !!guideMin);   // v3.7.2 — 접힘 = 작은 '1/5 가이드 ▾' 미니 알약
      document.body.classList.toggle('guide-on', !!vis);   // +💎 플로팅·CSS 자리 조정용
      if (elGuideMin) { elGuideMin.hidden = !!guideMin; elGuideMin.setAttribute('aria-expanded', guideMin ? 'false' : 'true'); }
      if (elGuideOpen) { elGuideOpen.hidden = !guideMin; elGuideOpen.setAttribute('aria-expanded', guideMin ? 'true' : 'false'); }
      if (vis) {
        if (elGuideStep) elGuideStep.textContent = idx + '/' + stepMax;
        if (elGuideStepMini) elGuideStepMini.textContent = idx + '/' + stepMax;
        if (elGuideTxt) elGuideTxt.textContent = txt;
        elGuideGo.setAttribute('aria-label', '초보자 가이드 ' + idx + '/' + stepMax + ' · ' + txt + ' · 탭하면 해당 화면으로 이동');
        if (elGuideOpen) elGuideOpen.setAttribute('aria-label', '초보자 가이드 ' + idx + '/' + stepMax + ' · ' + txt + ' · 탭하여 가이드 펼치기');
        elGuideBar.setAttribute('aria-label', '초보자 가이드 ' + idx + '/' + stepMax + (guideMin ? ' (최소화됨)' : ''));
      }
    }
    return vis;
  }
  function guidePulse(sels) {
    clearTimeout(guideHiTimer);
    const old = document.querySelectorAll('.gb-hi');
    for (let i = 0; i < old.length; i++) old[i].classList.remove('gb-hi');
    const els = [];
    (sels || []).forEach(function (sel) {
      let list = [];
      try { list = document.querySelectorAll(sel); } catch (e) { list = []; }
      for (let i = 0; i < list.length; i++) if (list[i].offsetParent !== null) els.push(list[i]);
    });
    for (let i = 0; i < els.length; i++) els[i].classList.add('gb-hi');
    if (els.length) guideHiTimer = setTimeout(function () { for (let i = 0; i < els.length; i++) els[i].classList.remove('gb-hi'); }, 2400);
    return els.length;
  }
  function guideEquipTab() {
    // 방금 얻은 상위 등급 스킬이 아직 미장착이면 스킬 탭, 아니면 장비 탭으로
    try {
      const eq = {}; (S.skills.slots || []).forEach(function (id) { if (id) eq[id] = 1; });
      for (const id in S.skills.owned) {
        if ((S.skills.owned[id] | 0) > 0 && !eq[id] && S10 && S10.gradeOf(id) >= 1) return 'skill';   // v3.7.2 — 등급 무관: 보유 스킬이 아직 장착 전이면 스킬 탭 [최강 자동] 안내
      }
    } catch (e) { /* noop */ }
    return 'equip';
  }
  function guideGo() {
    if (!guideReady) guideInit();
    const k = guideCurKey();
    if (!k) return { ok: false, reason: 'done' };
    try { Sound.ui(); } catch (e) { /* noop */ }
    closeMenu(); closeSettings(); closeNotice(); closeMail(); closeAdScroll(); closeAttend(); closeAch(); if (ms && ms.open) closeMissions();
    let tab = 'upgrade', hi = [];
    if (k === 'atk') { tab = 'upgrade'; hi = ['.up-list .up-row[data-key="atk"]']; }
    else if (k === 'summon') { tab = 'shop'; hi = ['#sumCards .sum-card:not([hidden]) .sum-btn.one']; }
    else if (k === 'skill') { tab = 'shop'; hi = ['#sumCards .sum-card[data-kind="skill"] .sum-btn.one']; }
    else if (k === 'equip') { tab = guideEquipTab(); hi = [tab === 'skill' ? '#skAuto' : '.eq3-sub.on']; }   // v3.7.2 — 최강 자동 장착 버튼 삭제로 장비 탭은 부위 탭을 반짝임
    else if (k === 'up') { tab = 'upgrade'; hi = ['.up-list .up-row[data-key="hp"]', '.up-list .up-row[data-key="crit"]']; }
    else if (k === 'boss') { tab = 'dungeon'; hi = ['#dgHub .hub-q[data-kind="gold"]']; }
    if (tab === 'dungeon') { openDungeonModal({ silent: true }); }   // 🏰 v3.5 — 던전은 하단 탭이 아닌 전용 모달로 안내
    else if (document.body.dataset.tab !== tab) setTab(tab);
    if ((k === 'summon' || k === 'skill') && shopSub !== 'summon') setShopSub('summon');
    if (k === 'skill') { try { const c = document.querySelector('#sumCards .sum-card[data-kind="skill"]'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest' }); } catch (e) { /* noop */ } }
    const n = guidePulse(hi);
    return { ok: true, step: k, tab: tab, pulse: n };
  }
  function guideSkipNow() {
    if (!guideReady) guideInit();
    if (!guide) return false;
    guide.skip = 1; guide.fin = 1;
    guideSaveState();
    guideSig = '';
    refreshGuideBar();
    try { Sound.ui(); } catch (e) { /* noop */ }
    showShopToast('🧭 초보자 가이드를 숨겼어요', 2000);
    return true;
  }
  if (elGuideGo) elGuideGo.addEventListener('click', function (e) { e.stopPropagation(); guideGo(); });
  if (elGuideSkip) elGuideSkip.addEventListener('click', function (e) { e.stopPropagation(); guideSkipNow(); });
  if (elGuideMin) elGuideMin.addEventListener('click', function (e) { e.stopPropagation(); guideSetMin(true); });
  if (elGuideOpen) elGuideOpen.addEventListener('click', function (e) { e.stopPropagation(); guideSetMin(false); });

  menuNotifyReady = true;
  attNormalize();
  syncMenuDot();

  // ════════════════════════════════════════════════════════════════════
  //  📡 원격 운영(Live-Ops) — 기능 본체 (PREVIEW 2026-12-28)
  //   · fetch(STATUS_URL + '?t=' + Date.now(), { cache: 'no-store' }) · AbortController 타임아웃 3.0초
  //   · 오프라인/실패/파싱 오류는 완전 무음 무시 (console.* 호출 0 · 정상 플레이)
  //   · maintenance.enabled === true → 서버 점검 게이트 · minVersionCode > CURRENT_VERSION_CODE → 업데이트 게이트 (둘 다면 업데이트 우선)
  //   · 게이트 열림 = 게임 루프 정지(opsSt.paused) + 열려 있던 모달 닫힘 + 전체 오버레이(z 120)로 입력·결제 차단
  //   · [다시 확인] 즉시 재조회 → 풀리면 게이트 닫고 게임 계속 · 아직 막혀 있으면 안내 문구
  //   · notices → 공지사항 맨 위 병합(id 중복 제거) · mails → 우편함 병합(id 기준 기존 중복 수령 차단 그대로)
  // ════════════════════════════════════════════════════════════════════
  const elOpsGate = document.getElementById('opsGate');
  const elOpsCard = document.getElementById('opsCard');
  const elOpsIco = document.getElementById('opsIco');
  const elOpsChip = document.getElementById('opsChip');
  const elOpsTitle = document.getElementById('opsTitle');
  const elOpsMsg = document.getElementById('opsMsg');
  const elOpsEnd = document.getElementById('opsEnd');
  const elOpsEndVal = document.getElementById('opsEndVal');
  const elOpsStore = document.getElementById('opsStore');
  const elOpsRetry = document.getElementById('opsRetry');
  const elOpsNote = document.getElementById('opsNote');
  const elNtBody = document.getElementById('ntBody');
  // 기본 공지(HTML 원본) — 첫 렌더 전에 원본 노드·순서를 그대로 보관 (원격 공지가 없으면 100% 그대로)
  const opsNoticeBase = [];
  let opsNoticeFoot = null;
  (function captureBaseNotices() {
    if (!elNtBody) return;
    const kids = Array.prototype.slice.call(elNtBody.children);
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i];
      if (k.classList && k.classList.contains('nt-item')) {
        if (!k.getAttribute('data-nid')) k.setAttribute('data-nid', 'base_' + (opsNoticeBase.length + 1));
        opsNoticeBase.push(k);
      } else if (k.classList && k.classList.contains('nt-foot')) {
        opsNoticeFoot = k;
      }
    }
  })();

  // ════════════════════════════════════════════════════════════════════
  //  📢 v2.7 공지사항 N 배지 — 읽음 추적 (v2.seenNotices · 신규 저장 키 1개)
  //   · 읽은 공지 id 배열(최신이 뒤) · 최대 80개 (오래된 것부터 제거 · 비대화 방지) · 알 수 없는 값 무시
  //   · 미확인 = 현재 공지 목록(원격 + 기본 · id 중복 제거) 중 seen 에 없는 id
  //       → ① ≡ 메뉴 총계(syncMenuDot total · aria-label 숫자)에 합산
  //       → ② ≡ → 📢 공지사항 항목에 빨간 N 배지(#menuNoticeBadge) + .has
  //       → ③ 공지 목록 제목 옆 작은 N 태그(.nt-n)
  //   · 공지 모달(#noticeModal)을 열어 확인하는 순간 현재 목록 전부 읽음 처리 → 배지·N 태그 즉시 소등
  //   · 원격 status.json 에 새 id 가 내려오면(seen 에 없음) 자동으로 다시 ON
  // ════════════════════════════════════════════════════════════════════
  const NOTICE_SEEN_MAX = 80;
  var noticeReady = false;
  var seenNoticeList = [];
  var seenNoticeSet = {};
  (function loadSeenNotices() {
    try {
      const raw = lsGet(K.seenNotices);
      if (!raw) return;
      const a = JSON.parse(raw);
      const arr = Array.isArray(a) ? a : (a && typeof a === 'object' ? Object.keys(a).filter(function (k) { return a[k]; }) : []);
      for (let i = 0; i < arr.length; i++) {
        const id = String(arr[i] == null ? '' : arr[i]).trim().slice(0, 64);
        if (id && !seenNoticeSet[id]) { seenNoticeSet[id] = 1; seenNoticeList.push(id); }
      }
      if (seenNoticeList.length > NOTICE_SEEN_MAX) {
        seenNoticeList = seenNoticeList.slice(seenNoticeList.length - NOTICE_SEEN_MAX);
        seenNoticeSet = {};
        for (let i = 0; i < seenNoticeList.length; i++) seenNoticeSet[seenNoticeList[i]] = 1;
      }
    } catch (e) { seenNoticeList = []; seenNoticeSet = {}; }
  })();
  function seenNoticeSave() {
    if (seenNoticeList.length > NOTICE_SEEN_MAX) {
      seenNoticeList = seenNoticeList.slice(seenNoticeList.length - NOTICE_SEEN_MAX);
      seenNoticeSet = {};
      for (let i = 0; i < seenNoticeList.length; i++) seenNoticeSet[seenNoticeList[i]] = 1;
    }
    try { localStorage.setItem(K.seenNotices, JSON.stringify(seenNoticeList)); } catch (e) { /* noop */ }
  }
  function markNoticesSeen(ids) {
    let changed = false;
    if (!ids) return false;
    for (let i = 0; i < ids.length; i++) {
      const id = String(ids[i] == null ? '' : ids[i]);
      if (id && !seenNoticeSet[id]) { seenNoticeSet[id] = 1; seenNoticeList.push(id); changed = true; }
    }
    if (changed) seenNoticeSave();
    return changed;
  }
  // 현재 공지 목록 id (원격이 먼저 · 기본 공지 순 · id 중복 제거)
  function noticeAllIds() {
    const out = [], hit = {};
    if (!noticeReady) return out;
    for (let i = 0; i < opsSt.remoteNotices.length; i++) { const id = opsSt.remoteNotices[i].id; if (id && !hit[id]) { hit[id] = 1; out.push(id); } }
    for (let i = 0; i < opsNoticeBase.length; i++) {
      const id = opsNoticeBase[i].getAttribute('data-nid') || '';
      if (id && !hit[id]) { hit[id] = 1; out.push(id); }
    }
    return out;
  }
  function noticeUnreadIds() {
    if (!noticeReady) return [];
    const ids = noticeAllIds(), out = [];
    for (let i = 0; i < ids.length; i++) if (!seenNoticeSet[ids[i]]) out.push(ids[i]);
    return out;
  }
  function noticeUnreadCount() { return noticeUnreadIds().length; }
  // 공지 목록 DOM — 제목 줄(.nt-head)로 감싸고 읽지 않은 공지 제목 옆에만 작은 N 태그(.nt-n)를 붙인다
  function ntDecorate() {
    if (!elNtBody) return 0;
    const items = elNtBody.querySelectorAll('.nt-item');
    let unread = 0;
    for (let i = 0; i < items.length; i++) {
      const el = items[i];
      const nid = el.getAttribute('data-nid') || '';
      const txt = el.querySelector('.nt-txt');
      if (!txt) continue;
      let head = el.querySelector('.nt-head');
      if (!head) {
        head = document.createElement('span');
        head.className = 'nt-head';
        txt.insertBefore(head, txt.firstChild);
        const tt = txt.querySelector('.nt-t');
        if (tt) head.appendChild(tt);
      }
      const on = !!(nid && !seenNoticeSet[nid]);
      let n = head.querySelector('.nt-n');
      if (on) {
        unread++;
        el.classList.add('nt-unread');
        if (!n) { n = document.createElement('i'); n.className = 'nt-n'; n.textContent = 'N'; n.setAttribute('aria-label', '새 공지'); head.appendChild(n); }
      } else {
        el.classList.remove('nt-unread');
        if (n && n.parentNode) n.parentNode.removeChild(n);
      }
    }
    return unread;
  }
  function noticeDebugState() {
    const ids = noticeAllIds();
    const unread = noticeUnreadIds();
    const items = elNtBody ? Array.prototype.slice.call(elNtBody.querySelectorAll('.nt-item')) : [];
    const md = document.getElementById('menuDot');
    syncMenuDot();
    return {
      ready: noticeReady, ids: ids, unread: unread, unreadN: unread.length, total: ids.length,
      seen: seenNoticeList.slice(), seenStored: lsGet(K.seenNotices), seenMax: NOTICE_SEEN_MAX,
      dom: items.map(function (el) {
        const tt = el.querySelector('.nt-t');
        return { nid: el.getAttribute('data-nid'), remote: el.classList.contains('nt-remote'), title: tt ? tt.textContent : '', nTag: !!el.querySelector('.nt-n'), unreadCls: el.classList.contains('nt-unread') };
      }),
      nTagCount: elNtBody ? elNtBody.querySelectorAll('.nt-n').length : 0,
      modalOn: !!(elNoticeModal && elNoticeModal.classList.contains('on')), aria: elNoticeModal ? elNoticeModal.getAttribute('aria-hidden') : null,
      parts: { mission: menuDotParts.mission, attend: menuDotParts.attend, ach: menuDotParts.ach, mail: menuDotParts.mail, notice: menuDotParts.notice, total: menuDotParts.total },
      dot: {
        noticeBadgeHidden: elMenuNoticeBadge ? elMenuNoticeBadge.hidden : null, noticeBadgeText: elMenuNoticeBadge ? elMenuNoticeBadge.textContent : null,
        noticeHas: elMenuNotice ? elMenuNotice.classList.contains('has') : null, noticeAria: elMenuNotice ? elMenuNotice.getAttribute('aria-label') : null,
        menuDotHidden: md ? md.hidden : null, menuAria: elMenuBtn ? elMenuBtn.getAttribute('aria-label') : null,
        mailDotHidden: elMenuMailDot ? elMenuMailDot.hidden : null, attendDotHidden: elMenuAttendDot ? elMenuAttendDot.hidden : null, achDotHidden: elMenuAchDot ? elMenuAchDot.hidden : null,
      },
    };
  }
  // 🛠️ v2.8 감사 핫픽스 — 완전 신규 세이브 첫 진입: 기본 시스템 공지(patch_v27·오픈 안내·확률·저장 안내)를 자동 읽음 처리
  //   · 첫 화면 ≡ 배지 홍수 완화 (공지 4 + 출석 1 + 우편 2 = 7 → 출석 1 + 우편 2 = 3)
  //   · v2.seenNotices 기록이 아예 없고 진행 흔적 0 인 새 세이브에서만 1회 — 기존 유저·이후 원격 status.json 새 공지·패치 업데이트는 정상 N 배지 ON
  function isBrandNewSaveForNotices() {
    if (lsGet(K.seenNotices) != null) return false;
    if (typeof S !== 'object' || !S) return false;
    if ((S.stage | 0) > 1) return false;
    if (Number(bigN(S.kills)) > 0) return false;
    if ((S.level | 0) > 1) return false;
    if (S.lv && ((S.lv.atk | 0) + (S.lv.hp | 0) + (S.lv.crit | 0) + (S.lv.critDmg | 0) + (S.lv.nebula | 0) + (S.lv.nebulaDmg | 0)) > 0) return false;
    if (S.weapon && S.weapon !== 'normal_1') return false;
    if (S.armor && S.armor !== 'a0_1') return false;
    if (S.ring && S.ring !== 'r0_1') return false;
    return true;
  }
  function ntAutoReadForNewSave() {
    if (!isBrandNewSaveForNotices()) return false;
    const ids = noticeAllIds();
    if (!ids.length) return false;
    return markNoticesSeen(ids);
  }
  noticeReady = true;
  ntAutoReadForNewSave();
  ntDecorate();
  syncMenuDot();

  function opsStr(v, max) { return String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim().slice(0, max || 400); }
  function opsId(v) { const s = String(v == null ? '' : v).trim(); return /^[A-Za-z0-9_.-]{1,64}$/.test(s) ? s : ''; }
  function opsNum(v, max) { const n = Math.floor(Number(v)); return (Number.isFinite(n) && n > 0) ? Math.min(n, max || 1e9) : 0; }

  function opsSanitizeNotices(arr) {
    const out = [];
    const seen = {};
    if (!Array.isArray(arr)) return out;
    for (let i = 0; i < arr.length && out.length < 20; i++) {
      const n = arr[i];
      if (!n || typeof n !== 'object') continue;
      const id = opsId(n.id) || ('remote_' + (i + 1));
      if (seen[id]) continue;
      const title = opsStr(n.title, 120);
      const desc = opsStr(n.desc != null ? n.desc : (n.body != null ? n.body : n.message), 800);
      if (!title && !desc) continue;
      seen[id] = 1;
      out.push({ id: id, tag: opsStr(n.tag, 8) || '공지', title: title || '공지사항', desc: desc, date: opsStr(n.date, 20), isNew: n.isNew === true || n.new === true });
    }
    return out;
  }

  function opsSanitizeMails(arr) {
    const out = [];
    const seen = {};
    if (!Array.isArray(arr)) return out;
    for (let i = 0; i < arr.length && out.length < 30; i++) {
      const m = arr[i];
      if (!m || typeof m !== 'object') continue;
      const id = opsId(m.id);
      if (!id || seen[id]) continue;
      const gems = opsNum(m.gems, 1000000);
      const dust = opsNum(m.dust, 1e12);
      const title = opsStr(m.title, 80) || '우편';
      const desc = opsStr(m.desc, 300);
      if (!gems && !dust && !desc) continue;   // 보상도 설명도 없는 빈 우편은 무시
      seen[id] = 1;
      out.push({ id: id, icon: opsStr(m.icon, 8) || '🎁', tag: opsStr(m.tag, 12) || '우편', title: title, desc: desc, gems: gems, dust: dust, remote: true });
    }
    return out;
  }

  // ── 원격 공지 → 공지사항(#noticeModal) 맨 위 병합 · id 중복 제거 (DOM 노드는 textContent 로만 만들어 안전) ──
  function opsRenderNotices() {
    if (!elNtBody) return;
    const list = opsSt.remoteNotices;
    const sig = JSON.stringify(list);
    if (sig === opsSt.noticeSig) return;
    opsSt.noticeSig = sig;
    const kids = Array.prototype.slice.call(elNtBody.children);
    for (let i = 0; i < kids.length; i++) {
      if (kids[i].classList && kids[i].classList.contains('nt-remote')) elNtBody.removeChild(kids[i]);
    }
    for (let i = 0; i < opsNoticeBase.length; i++) {
      if (opsNoticeBase[i].parentNode === elNtBody) elNtBody.removeChild(opsNoticeBase[i]);
    }
    const foot = (opsNoticeFoot && opsNoticeFoot.parentNode === elNtBody) ? opsNoticeFoot : null;
    if (!list.length) {
      // 원격 공지 없음 → 기본 공지·푸터를 원래 순서 그대로 복원 (기본 공지 100% 그대로)
      for (let i = 0; i < opsNoticeBase.length; i++) elNtBody.insertBefore(opsNoticeBase[i], foot);
      ntDecorate();
      return;
    }
    const remoteIds = {};
    const frag = document.createDocumentFragment();
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      remoteIds[n.id] = 1;
      const item = document.createElement('div');
      item.className = 'nt-item nt-remote';
      item.setAttribute('data-nid', n.id);
      const tag = document.createElement('span');
      tag.className = 'nt-tag ' + ((n.tag === '오픈' || n.isNew) ? 'new' : 'live');
      tag.textContent = n.tag;
      const txt = document.createElement('div');
      txt.className = 'nt-txt';
      const t = document.createElement('b');
      t.className = 'nt-t';
      t.textContent = n.title;
      txt.appendChild(t);
      if (n.desc) { const d = document.createElement('span'); d.className = 'nt-d'; d.textContent = n.desc; txt.appendChild(d); }
      if (n.date) { const dt = document.createElement('span'); dt.className = 'nt-date'; dt.textContent = n.date; txt.appendChild(dt); }
      item.appendChild(tag);
      item.appendChild(txt);
      frag.appendChild(item);
    }
    elNtBody.insertBefore(frag, elNtBody.firstChild);
    for (let i = 0; i < opsNoticeBase.length; i++) {
      const b = opsNoticeBase[i];
      if (!remoteIds[b.getAttribute('data-nid') || '']) elNtBody.insertBefore(b, foot);
    }
    ntDecorate();   // 🆕 v2.7 — 원격 공지에도 읽지 않은 항목은 제목 옆 N 태그
  }

  function opsCloseTopModals() {
    // 🚪💾 뒤로가기 모달(게임 종료 확인 · 백업 코드 · 복원 확인)도 함께 닫는다 — 점검/업데이트 게이트가 항상 최상위
    try { if (typeof closeExitConfirm === 'function') closeExitConfirm(); } catch (e) { /* noop */ }
    try { if (typeof bkCloseModal === 'function') bkCloseModal(); } catch (e) { /* noop */ }
    try { closeMenu(); } catch (e) { /* noop */ }
    try { closeSettings(); } catch (e) { /* noop */ }
    try { closeNotice(); } catch (e) { /* noop */ }
    try { closeMail(); } catch (e) { /* noop */ }
    try { closeAdScroll(); } catch (e) { /* noop */ }
    try { closeAttend(); } catch (e) { /* noop */ }
    try { closeAch(); } catch (e) { /* noop */ }
    try { closeMissions(); } catch (e) { /* noop */ }
    try { closePatch(); } catch (e) { /* noop */ }
    try { closeEquipDetail(); } catch (e) { /* noop */ }
    try { closeSkillDetail(); } catch (e) { /* noop */ }
    try { closeGacha(); } catch (e) { /* noop */ }
    try { closeOdds(); } catch (e) { /* noop */ }
    try { closeIapModal(); } catch (e) { /* noop */ }
  }

  function opsShowGate(mode, src) {
    if (!elOpsGate) return;
    const upd = mode === 'update';
    opsSt.gate = mode;
    elOpsCard.setAttribute('data-mode', mode);
    if (elOpsIco) elOpsIco.textContent = upd ? '📲' : '🛠️';
    if (elOpsChip) elOpsChip.textContent = upd ? '필수 업데이트' : '서버 점검';
    if (upd) {
      if (elOpsTitle) elOpsTitle.textContent = '업데이트 안내';
      if (elOpsMsg) elOpsMsg.textContent = '새로운 버전이 출시되었어요.\n원활한 플레이를 위해 최신 버전으로 업데이트해 주세요.';
      if (elOpsEnd) elOpsEnd.hidden = true;
      if (elOpsStore) {
        elOpsStore.hidden = false;
        const su = opsStr(src && src.storeUrl, 300);
        elOpsStore.setAttribute('href', /^https:\/\//.test(su) ? su : OPS.DEFAULT_STORE_URL);
      }
    } else {
      const mt = (src && src.maintenance && typeof src.maintenance === 'object') ? src.maintenance : {};
      if (elOpsTitle) elOpsTitle.textContent = opsStr(mt.title, 60) || '서버 점검 안내';
      if (elOpsMsg) elOpsMsg.textContent = opsStr(mt.message, 600) || '더 나은 서비스를 위해 점검 중입니다.\n잠시 후 다시 접속해 주세요.';
      const et = opsStr(mt.endTime, 40);
      if (elOpsEndVal) elOpsEndVal.textContent = et;
      if (elOpsEnd) elOpsEnd.hidden = !et;
      if (elOpsStore) elOpsStore.hidden = true;
    }
    if (elOpsNote) { elOpsNote.textContent = ''; elOpsNote.className = 'ops-note'; }
    if (elOpsRetry && !opsSt.retrying) { elOpsRetry.disabled = false; elOpsRetry.classList.remove('busy'); elOpsRetry.textContent = '다시 확인'; }
    if (!elOpsGate.classList.contains('on')) {
      opsCloseTopModals();
      document.body.classList.add('ops-open');
      elOpsGate.classList.add('on');
      elOpsGate.setAttribute('aria-hidden', 'false');
    }
    opsSt.gateOpen = true;
    opsSt.paused = true;
  }

  function opsCloseGate() {
    opsSt.gate = null;
    opsSt.gateOpen = false;
    opsSt.paused = false;
    if (elOpsGate) { elOpsGate.classList.remove('on'); elOpsGate.setAttribute('aria-hidden', 'true'); }
    document.body.classList.remove('ops-open');
    if (elOpsNote) { elOpsNote.textContent = ''; elOpsNote.className = 'ops-note'; }
    if (elOpsRetry) { elOpsRetry.disabled = false; elOpsRetry.classList.remove('busy'); elOpsRetry.textContent = '다시 확인'; }
  }

  // status.json 적용 — 점검/업데이트 게이트 + 원격 공지·우편 병합을 한 번에
  function opsApply(raw) {
    const d = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const mt = (d.maintenance && typeof d.maintenance === 'object') ? d.maintenance : {};
    const minV = Math.floor(Number(d.minVersionCode));
    const data = {
      updatedAt: opsStr(d.updatedAt, 40),
      maintenance: { enabled: mt.enabled === true, title: opsStr(mt.title, 60), message: opsStr(mt.message, 600), endTime: opsStr(mt.endTime, 40) },
      minVersionCode: Number.isFinite(minV) ? minV : 0,
      storeUrl: opsStr(d.storeUrl, 300),
    };
    opsSt.data = data;
    opsSt.remoteNotices = opsSanitizeNotices(d.notices);
    opsSt.remoteMails = opsSanitizeMails(d.mails);
    opsRenderNotices();
    // 🆕 v2.7 — 공지사항을 보고 있는 중에 새 공지가 내려오면 목록에 바로 보이므로 그 자리에서 읽음 처리
    if (elNoticeModal && elNoticeModal.classList.contains('on')) { markNoticesSeen(noticeAllIds()); ntDecorate(); }
    mailSt.sig = '';
    renderMail(false);
    syncMenuDot();
    if (data.minVersionCode > OPS.CURRENT_VERSION_CODE) opsShowGate('update', data);
    else if (data.maintenance.enabled) opsShowGate('maintenance', data);
    else opsCloseGate();
    return data;
  }

  // status.json 1회 조회 — 비차단 · 실패는 완전 무음 (호출부는 결과 boolean 만 받는다)
  function opsFetch(force) {
    if (opsSt.fetching) return Promise.resolve(false);
    const now = Date.now();
    if (!force && opsSt.lastFetchAt && (now - opsSt.lastFetchAt) < OPS.COOLDOWN_MS) return Promise.resolve(false);   // 60초 쿨다운
    if (typeof fetch !== 'function' || typeof AbortController !== 'function') return Promise.resolve(false);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(false);   // 오프라인 → 요청 자체를 하지 않음 (콘솔 에러 0)
    if (typeof location !== 'undefined' && !/^https?:$/.test(location.protocol)) return Promise.resolve(false);
    opsSt.fetching = true;
    opsSt.lastFetchAt = now;
    let ctrl = null;
    let timer = 0;
    try {
      ctrl = new AbortController();
      timer = setTimeout(function () { try { ctrl.abort(); } catch (e) { /* noop */ } }, OPS.TIMEOUT_MS);
    } catch (e) { ctrl = null; }
    return fetch(OPS.STATUS_URL + '?t=' + Date.now(), { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) {
        if (!res || !res.ok) { opsSt.lastError = 'http'; return null; }
        return res.json().catch(function (e) { opsSt.lastError = (e && e.name === 'AbortError') ? 'timeout' : 'parse'; return null; });
      })
      .then(function (data) {
        clearTimeout(timer);
        opsSt.fetching = false;
        if (data == null) return false;
        opsSt.lastError = null;
        opsSt.lastOkAt = Date.now();
        opsApply(data);
        return true;
      })
      .catch(function (err) {
        clearTimeout(timer);
        opsSt.fetching = false;
        opsSt.lastError = (err && err.name === 'AbortError') ? 'timeout' : 'network';
        return false;   // 완전 무음 — 콘솔 출력 0 · 정상 플레이
      });
  }

  function opsOnRetry() {
    if (opsSt.retrying) return;
    opsSt.retrying = true;
    if (elOpsRetry) { elOpsRetry.disabled = true; elOpsRetry.classList.add('busy'); elOpsRetry.textContent = '확인 중…'; }
    if (elOpsNote) { elOpsNote.textContent = '서버 상태를 확인하고 있어요…'; elOpsNote.className = 'ops-note'; }
    opsFetch(true).then(function (ok) {
      opsSt.retrying = false;
      if (elOpsRetry) { elOpsRetry.disabled = false; elOpsRetry.classList.remove('busy'); elOpsRetry.textContent = '다시 확인'; }
      if (ok) {
        if (!opsSt.gateOpen) return;   // 게이트가 닫혔으면 말없이 게임 계속
        if (elOpsNote) {
          elOpsNote.textContent = (opsSt.gate === 'update') ? '아직 최신 버전이 아니에요 · 업데이트 후 다시 이용해 주세요' : '아직 점검 중이에요 · 잠시 후 다시 확인해 주세요';
          elOpsNote.className = 'ops-note';
        }
      } else if (elOpsNote) {
        elOpsNote.textContent = '지금은 상태를 확인할 수 없어요 · 잠시 후 다시 시도해 주세요';
        elOpsNote.className = 'ops-note err';
      }
    });
  }

  function opsState() {
    const g = function (id) { return document.getElementById(id); };
    const rc = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
    const ntItems = elNtBody ? Array.prototype.slice.call(elNtBody.querySelectorAll('.nt-item')) : [];
    const md = g('menuDot');
    return {
      gateOpen: !!opsSt.gateOpen, mode: opsSt.gate, paused: !!opsSt.paused, fetching: !!opsSt.fetching,
      lastFetchAt: opsSt.lastFetchAt, lastOkAt: opsSt.lastOkAt, lastError: opsSt.lastError,
      title: elOpsTitle ? elOpsTitle.textContent : null, chip: elOpsChip ? elOpsChip.textContent : null, ico: elOpsIco ? elOpsIco.textContent : null,
      message: elOpsMsg ? elOpsMsg.textContent : null,
      endShown: elOpsEnd ? !elOpsEnd.hidden : null, endTime: elOpsEndVal ? elOpsEndVal.textContent : null,
      storeShown: elOpsStore ? !elOpsStore.hidden : null, storeHref: elOpsStore ? elOpsStore.getAttribute('href') : null,
      retryLabel: elOpsRetry ? elOpsRetry.textContent : null, retryBusy: elOpsRetry ? elOpsRetry.classList.contains('busy') : null, retryDisabled: elOpsRetry ? !!elOpsRetry.disabled : null,
      note: elOpsNote ? elOpsNote.textContent : null, noteCls: elOpsNote ? elOpsNote.className : null,
      data: opsSt.data,
      notices: opsSt.remoteNotices.map(function (n) { return n.id; }),
      mails: opsSt.remoteMails.map(function (m) { return m.id; }),
      noticeDom: ntItems.map(function (el) {
        return { nid: el.getAttribute('data-nid'), remote: el.classList.contains('nt-remote'), tag: ((el.querySelector('.nt-tag') || {}).textContent || ''), title: ((el.querySelector('.nt-t') || {}).textContent || ''), desc: ((el.querySelector('.nt-d') || {}).textContent || ''), date: ((el.querySelector('.nt-date') || {}).textContent || ''), nTag: !!el.querySelector('.nt-n') };
      }),
      mailDom: Array.prototype.slice.call(document.querySelectorAll('#mlList [data-mailid]')).map(function (b) { return { id: b.dataset.mailid, cls: b.className, disabled: !!b.disabled, text: b.innerText.replace(/\s+/g, ' ').trim() }; }),
      mailSub: elMlSub ? elMlSub.textContent : null,
      dots: { mail: elMenuMailDot ? !elMenuMailDot.hidden : null, menu: md ? !md.hidden : null },
      sim: { timeSec: timeSec, ticks: simTicksTotal, stage: S.stage | 0, kills: bigN(S.kills), gold: bigN(S.gold), gems: S.gems, dust: bigN(S.dust) },
      gateClass: elOpsGate ? elOpsGate.className : null, gateAria: elOpsGate ? elOpsGate.getAttribute('aria-hidden') : null,
      modeAttr: elOpsCard ? elOpsCard.getAttribute('data-mode') : null,
      cardRect: rc(elOpsCard), gateRect: rc(elOpsGate), vw: window.innerWidth, vh: window.innerHeight,
      docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  }

  // ── [다시 확인] · 키보드 가드 · 앱 시작/가시성 복귀/온라인 복귀 시 조회 ──
  if (elOpsRetry) elOpsRetry.addEventListener('click', function () {
    if (!saved.mute) { try { Sound.ui(); } catch (e) { /* noop */ } }
    opsOnRetry();
  });
  window.addEventListener('keydown', function (e) {
    if (!opsSt.gateOpen) return;
    const t = e.target;
    if (t && t.closest && t.closest('#opsGate')) return;   // [다시 확인] 등 게이트 안 버튼 키보드 조작은 허용
    e.stopPropagation();   // 게임 ESC 닫기 등 뒤쪽 단축키 차단
  }, true);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') opsFetch(false);   // 포그라운드 복귀 (60초 쿨다운)
  });
  window.addEventListener('online', function () { opsFetch(false); });
  opsFetch(true);   // 앱 시작 — 비차단 (게임은 그대로 부팅·플레이)

  // ════════════════════════════════════════════════════════════════════
  //  💾 세이브 백업/복원 + ⬅️ 안드로이드 뒤로가기 (PREVIEW 2026-12-28 · Android 체감 완성도 · v2.9 강화)
  //   · 백업: localStorage 의 모든 'v2.*' 키 → JSON → UTF-8 안전 Base64 + FNV-1a 체크섬 'V2S1.<b64>.<chk>' / 또는 같은 JSON 을 .json 파일로 저장
  //   · 복원: 형식·체크섬·JSON 구조·앱(star-hero-v2)·버전·v2. 키 검증 → 잘못된 코드·파일은 절대 덮어쓰지 않음(한국어 에러 토스트) → 현재/백업 비교 확인 모달 → 덮어쓰기 → 리로드
  //   · v2.9: 마지막 백업 시각(v2.lastBackupAt) · 백업 코드 복사(clipboard + textarea fallback) · 백업 파일(.json) 다운로드/불러오기
  //           · Lv.10+ 또는 STAGE 10+ 인데 한 번도 / 7일 넘게 백업 안 했으면 설정 안에만 조용한 백업 권장 힌트(메인 HUD 배지 변화 0)
  //   · 뒤로가기: 열린 최상위 창(모달·드로어·교체모드·프롤로그)만 닫기 → 메인에서 '게임을 종료할까요?' 확인
  //   · Capacitor App.addListener('backButton') + 브라우저 history.pushState/popstate 둘 다 지원 (window.Capacitor 없어도 에러 0)
  //   · 기존 세이브 키·밸런스·전투 로직 변경 0 (신규 저장 키 2개: v2.sleepIdleMin · v2.lastBackupAt)
  // ════════════════════════════════════════════════════════════════════
  const BK_PREFIX = 'V2S1';
  const elBkCopy = document.getElementById('setBkCopy');
  const elBkLoad = document.getElementById('setBkLoad');
  const elBkStatus = document.getElementById('setBkStatus');
  const elBkModal = document.getElementById('bkModal');
  const elBkCard = document.getElementById('bkCard');
  const elBkTitle = document.getElementById('bkTitle');
  const elBkSub = document.getElementById('bkSub');
  const elBkText = document.getElementById('bkText');
  const elBkMsg = document.getElementById('bkMsg');
  const elBkNote = document.getElementById('bkNote');
  const elBkClose = document.getElementById('bkClose');
  const elBkCancel = document.getElementById('bkCancel');
  const elBkApply = document.getElementById('bkApply');
  const elBkConfirm = document.getElementById('bkConfirm');
  const elBkCfSummary = document.getElementById('bkCfSummary');
  const elBkCfCancel = document.getElementById('bkCfCancel');
  const elBkCfOk = document.getElementById('bkCfOk');
  // v2.9 — 마지막 백업 · 안전 힌트 · .json 파일 저장/불러오기 · 비교 모달
  const elBkLast = document.getElementById('setBkLast');
  const elBkLastVal = document.getElementById('setBkLastVal');
  const elBkHint = document.getElementById('setBkHint');
  const elBkDot = document.getElementById('setBkDot');
  const elBkFileDown = document.getElementById('setBkFileDown');
  const elBkFileUp = document.getElementById('setBkFileUp');
  const elBkFileInput = document.getElementById('bkFileInput');
  const elBkOutFile = document.getElementById('bkOutFile');
  const elBkCmp = document.getElementById('bkCfCmp');
  const elBkCfCurLv = document.getElementById('bkCfCurLv'), elBkCfCurStage = document.getElementById('bkCfCurStage'), elBkCfCurGem = document.getElementById('bkCfCurGem');
  const elBkCfNewLv = document.getElementById('bkCfNewLv'), elBkCfNewStage = document.getElementById('bkCfNewStage'), elBkCfNewGem = document.getElementById('bkCfNewGem'), elBkCfNewWhen = document.getElementById('bkCfNewWhen');
  const elExitModal = document.getElementById('exitModal');
  const elExitCancel = document.getElementById('exitCancel');
  const elExitOk = document.getElementById('exitOk');
  const BK_HINT_DAYS = 7, BK_HINT_LV = 10, BK_HINT_STAGE = 10, BK_MAX_BYTES = 2000000;
  const bkSt = { mode: null, pending: null, lastCode: null, lastInfo: null, applied: null, copyFallback: false, copyMethod: null, reloadAt: 0,
    lastBackupAt: 0, lastMethod: null, lastFile: null, downloads: 0, copies: 0, importName: null };
  bkSt.lastBackupAt = Math.max(0, parseInt(lsGet(K.lastBackupAt), 10) || 0);
  const backSt = { count: 0, last: null, source: null, capRegistered: false, historyGuard: false, exitMethod: null, log: [] };
  let exitArmed = false;

  // ── 💾 백업 코드 인코딩/디코딩 ──
  function bkStripWs(s) { return String(s == null ? '' : s).replace(/\s+/g, ''); }
  function bkHash(s) {
    var h = 0x811c9dc5 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function bkB64Enc(str) {
    var bytes = new TextEncoder().encode(str), bin = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(bin);
  }
  function bkB64Dec(b64) {
    var bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
  function bkV2Keys() {
    var keys = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (typeof k === 'string' && k.indexOf('v2.') === 0) keys.push(k); } } catch (e) {}
    keys.sort();
    return keys;
  }
  function bkEncode() {
    var keys = bkV2Keys(), d = {};
    for (var i = 0; i < keys.length; i++) { try { var v = localStorage.getItem(keys[i]); if (v != null) d[keys[i]] = String(v); } catch (e) {} }
    var n = Object.keys(d).length;
    if (!n) return { ok: false, reason: 'empty', msg: '내보낼 세이브 기록이 없어요' };
    var payload = { app: 'star-hero-v2', v: 1, at: Date.now(), n: n, d: d };
    var json = JSON.stringify(payload);
    var b64 = bkB64Enc(json);
    var chk = bkHash(b64);
    var code = BK_PREFIX + '.' + b64 + '.' + chk;
    return { ok: true, code: code, count: n, jsonBytes: json.length, codeLen: code.length, chk: chk, at: payload.at };
  }
  // v2.9 — 백업 payload(JSON 객체) 엄격 검증 — 코드(V2S1)와 .json 파일 불러오기 둘 다 같은 관문을 쓴다
  function bkValidatePayload(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, reason: 'shape', msg: '백업 내용이 올바른 구조가 아니에요' };
    if (obj.app !== 'star-hero-v2') return { ok: false, reason: 'app', msg: (typeof obj.app === 'string' && obj.app ? '다른 게임의 백업이에요' : '백업 파일에 앱 정보가 없어요') + ' (별빛 용사 키우기 v2 백업만 복원할 수 있어요)' };
    if (obj.v !== 1) return { ok: false, reason: 'version', msg: '지원하지 않는 백업 버전이에요' };
    if (!obj.d || typeof obj.d !== 'object' || Array.isArray(obj.d)) return { ok: false, reason: 'shape', msg: '백업 구조가 올바르지 않아요 (기록 묶음이 없어요)' };
    var d = obj.d, keys = Object.keys(d);
    if (!keys.length) return { ok: false, reason: 'nokeys', msg: '백업에 복원할 기록이 없어요' };
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      if (k.indexOf('v2.') !== 0 || k.length > 80 || typeof d[k] !== 'string' || d[k].length > BK_MAX_BYTES) return { ok: false, reason: 'key', msg: '백업에 복원할 수 없는 항목이 있어요 (' + String(k).slice(0, 24) + ')' };
    }
    if (obj.n != null && obj.n !== keys.length) return { ok: false, reason: 'count', msg: '백업 항목 수가 맞지 않아요 (내용이 잘렸을 수 있어요)' };
    if (obj.at != null && !(typeof obj.at === 'number' && isFinite(obj.at) && obj.at > 0)) return { ok: false, reason: 'at', msg: '백업 일시가 올바르지 않아요' };
    return { ok: true, data: obj, keys: keys, count: keys.length };
  }
  function bkDecode(raw) {
    var s = bkStripWs(raw);
    if (!s) return { ok: false, reason: 'empty', msg: '백업 코드를 먼저 붙여넣어 주세요' };
    if (s.length > BK_MAX_BYTES * 1.6) return { ok: false, reason: 'too_big', msg: '백업 코드가 너무 길어요 (손상됐을 수 있어요)' };
    var parts = s.split('.');
    if (parts.length !== 3 || parts[0] !== BK_PREFIX) return { ok: false, reason: 'format', msg: '백업 코드 형식이 올바르지 않아요 (V2S1. 으로 시작해야 해요)' };
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(parts[1]) || (parts[1].length % 4) !== 0) return { ok: false, reason: 'format', msg: '백업 코드가 손상됐어요 (인코딩 형식 오류)' };
    if (parts[2].length !== 8 || parts[2].toLowerCase() !== bkHash(parts[1])) return { ok: false, reason: 'checksum', msg: '백업 코드가 손상됐어요 (체크섬 불일치)' };
    var json;
    try { json = bkB64Dec(parts[1]); } catch (e) { return { ok: false, reason: 'decode', msg: '백업 코드를 해독할 수 없어요 (UTF-8 오류)' }; }
    var obj;
    try { obj = JSON.parse(json); } catch (e) { return { ok: false, reason: 'json', msg: '백업 코드 내용이 올바른 JSON 이 아니에요' }; }
    return bkValidatePayload(obj);
  }
  // v2.9 — .json 백업 파일 본문 검증 (BOM·공백 허용 · 2MB 상한)
  function bkDecodeJson(raw) {
    var s = String(raw == null ? '' : raw).replace(/^\uFEFF/, '').trim();
    if (!s) return { ok: false, reason: 'empty', msg: '백업 파일이 비어 있어요' };
    if (s.length > BK_MAX_BYTES) return { ok: false, reason: 'too_big', msg: '백업 파일이 너무 커요 (2MB 이하)' };
    var obj;
    try { obj = JSON.parse(s); } catch (e) { return { ok: false, reason: 'json', msg: '백업 파일이 손상됐어요 (올바른 JSON 이 아니에요)' }; }
    return bkValidatePayload(obj);
  }
  // KST 'YYYY-MM-DD HH:MM' — 백업 일시 · 마지막 백업 표시용 (기기 시간대와 무관하게 KST 기준)
  function bkKstStamp(ms) {
    var t = Number(ms); if (!isFinite(t) || t <= 0) return '';
    var d = new Date(t + 9 * 3600 * 1000), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes());
  }
  function bkFileName(ms) { return 'byeolbit-v2-save-' + bkKstStamp(ms).replace(/[-:]/g, '').replace(' ', '-') + '.json'; }
  function bkApplyPending() {
    var p = bkSt.pending;
    if (!p || !p.ok || !p.data || !p.data.d) return { ok: false, reason: 'nopending', msg: '먼저 백업 코드를 확인해 주세요' };
    try {
      var old = bkV2Keys();
      for (var i = 0; i < old.length; i++) localStorage.removeItem(old[i]);
      for (var j = 0; j < p.keys.length; j++) localStorage.setItem(p.keys[j], p.data.d[p.keys[j]]);
    } catch (e) { return { ok: false, reason: 'storage', msg: '저장 공간에 접근할 수 없어요' }; }
    bkSt.applied = { count: p.count, at: Date.now() };
    return { ok: true, count: p.count };
  }

  // ── 💾 설정 팝업 안 상태 문구 · 백업 모달 문구 ──
  function setBkStatus(text, cls) { if (!elBkStatus) return; elBkStatus.textContent = text || ''; elBkStatus.className = 'set-bk-status' + (cls ? ' ' + cls : ''); }
  function bkSetMsg(text, cls) { if (!elBkMsg) return; elBkMsg.textContent = text || ''; elBkMsg.className = 'bk-msg' + (cls ? ' ' + cls : ''); }

  // ── 💾 v2.9 — 마지막 백업 시각 · 백업 권장 힌트 · .json 파일 저장/불러오기 · 비교 모달 ──
  function bkNeedHint() {
    var lvl = Math.max(1, S.level | 0), stg = Math.max(1, S.stage | 0);
    if (!(lvl >= BK_HINT_LV || stg >= BK_HINT_STAGE)) return false;
    var at = bkLastAt();
    return !at || (Date.now() - at > BK_HINT_DAYS * 24 * 3600 * 1000);
  }
  function bkLastAt() { return bkSt.lastBackupAt || 0; }
  function bkRefreshLast() {
    var at = bkLastAt();
    var txt = at ? bkKstStamp(at) : '아직 백업 안 함';
    if (elBkLastVal) elBkLastVal.textContent = txt;
    if (elBkLast) elBkLast.classList.toggle('none', !at);
    var hint = bkNeedHint();
    if (elBkHint) elBkHint.hidden = !hint;
    if (elBkDot) elBkDot.hidden = !hint;
    return { at: at, text: txt, hint: hint };
  }
  function bkMarkBackup(method) {
    var now = Date.now();
    bkSt.lastBackupAt = now; bkSt.lastMethod = method || 'copy';
    try { localStorage.setItem(K.lastBackupAt, String(now)); } catch (e) { /* 저장 실패해도 이번 세션 표시는 갱신 */ }
    bkRefreshLast();
    return now;
  }
  function bkExportJson() {
    var keys = bkV2Keys(), d = {};
    for (var i = 0; i < keys.length; i++) { try { var v = localStorage.getItem(keys[i]); if (v != null) d[keys[i]] = String(v); } catch (e) {} }
    var n = Object.keys(d).length;
    if (!n) return { ok: false, reason: 'empty', msg: '내보낼 세이브 기록이 없어요' };
    var payload = { app: 'star-hero-v2', v: 1, at: Date.now(), n: n, d: d };
    var json = JSON.stringify(payload, null, 1);
    return { ok: true, name: bkFileName(payload.at), json: json, count: n, at: payload.at, bytes: json.length };
  }
  // [⬇️ .json 저장] — Blob + <a download> · 성공하면 v2.lastBackupAt 기록 · 설정이 닫혀 있어도(열린 창) 동작
  function bkFileDownload() {
    try { Sound.unlock(); if (!saved.mute) Sound.ui(); } catch (e) {}
    try { if (elBkFileDown) popEl(elBkFileDown); } catch (e) {}
    var r = bkExportJson();
    if (!r.ok) { setBkStatus(r.msg, 'err'); return r; }
    try {
      var blob = new Blob([r.json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = r.name; a.rel = 'noopener'; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 1200);
      bkSt.lastFile = { name: r.name, count: r.count, bytes: r.bytes, at: r.at }; bkSt.downloads++;
      bkMarkBackup('file');
      setBkStatus('✓ 백업 파일을 저장했어요 · ' + r.name + ' · ' + r.count + '개 항목', 'ok');
      return { ok: true, name: r.name, count: r.count, bytes: r.bytes, at: r.at };
    } catch (e) { setBkStatus('백업 파일을 저장하지 못했어요', 'err'); return { ok: false, reason: 'blob', msg: '백업 파일을 만들 수 없어요' }; }
  }
  // 오류 거절 공통 — 모달 안내 + 한국어 에러 토스트 (현재 세이브는 절대 건드리지 않는다)
  function bkReject(r, where) {
    var msg = (r && r.msg) ? r.msg : '백업을 불러올 수 없어요';
    try { Sound.deny(); } catch (e) {}
    if (where === 'modal') bkSetMsg('❌ ' + msg, 'err');
    setBkStatus('❌ ' + msg, 'err');
    try { showShopToast('❌ ' + msg, 2800); } catch (e) {}
    return r;
  }
  function bkImportError(result, name) {
    bkSt.lastImportError = { reason: result && result.reason, msg: result && result.msg, name: name || null, at: Date.now() };
    return bkReject(result, 'settings');
  }
  // [⬆️ .json 불러오기] — 파일 본문 → 엄격 검증 → 같은 비교 확인 모달 (실패 시 에러 토스트만 · 저장값 변화 0)
  function bkImportFileText(text, name) {
    var r = bkDecodeJson(text);
    if (!r.ok) return bkImportError(r, name);
    bkSt.importName = name || null;
    r.source = 'file'; r.sourceName = name || null;
    setBkStatus('✓ 백업 파일 확인 완료 · ' + name + ' · ' + r.count + '개 항목', 'ok');
    bkOpenConfirm(r);
    return r;
  }
  function onBkFileChange() {
    var f = elBkFileInput && elBkFileInput.files && elBkFileInput.files[0];
    if (!f) return;
    var name = f.name || 'backup.json';
    if (f.size > BK_MAX_BYTES) { bkImportError({ reason: 'too_big', msg: '백업 파일이 너무 커요 (2MB 이하)' }, name); elBkFileInput.value = ''; return; }
    try {
      var reader = new FileReader();
      reader.onload = function () { bkImportFileText(String(reader.result == null ? '' : reader.result), name); try { elBkFileInput.value = ''; } catch (e) {} };
      reader.onerror = function () { bkImportError({ reason: 'read', msg: '백업 파일을 읽지 못했어요' }, name); try { elBkFileInput.value = ''; } catch (e) {} };
      reader.readAsText(f);
    } catch (e) { bkImportError({ reason: 'read', msg: '백업 파일을 읽지 못했어요' }, name); try { elBkFileInput.value = ''; } catch (e2) {} }
  }

  // ── 💾 [💾 백업 코드 복사] — 클립보드 API 우선 · 실패 시 코드 텍스트창 자동 선택 fallback ──
  function onBkCopyClick() {
    try { Sound.unlock(); if (!saved.mute) Sound.ui(); } catch (e) {}
    try { if (elBkCopy) popEl(elBkCopy); } catch (e) {}
    var r = bkEncode();
    if (!r.ok) { setBkStatus(r.msg, 'err'); bkSt.lastInfo = null; return r; }
    bkSt.lastCode = r.code; bkSt.lastInfo = { count: r.count, codeLen: r.codeLen, chk: r.chk, at: r.at };
    bkSt.copyFallback = false; bkSt.copyMethod = null;
    var fail = function () {
      bkSt.copyFallback = true; bkSt.copyMethod = 'fallback'; bkSt.copies++;
      bkMarkBackup('fallback');
      setBkStatus('자동 복사가 막혀 있어요 · 열린 창에서 코드를 직접 복사해 주세요', 'err');
      bkShowOut(r.code, '자동 복사가 막혀 있어요 · 아래 코드를 길게 눌러 전체 선택 → 복사해 주세요');
    };
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(r.code).then(function () {
          bkSt.copyMethod = 'clipboard'; bkSt.copies++;
          bkMarkBackup('copy');
          setBkStatus('✓ 백업 코드를 복사했어요 · ' + r.count + '개 항목 · ' + r.codeLen + '자', 'ok');
        }, fail);
        return r;
      }
    } catch (e) {}
    fail();
    return r;
  }
  function bkShowOut(code, why) {
    bkSt.mode = 'out';
    if (elBkTitle) elBkTitle.textContent = '백업 코드';
    if (elBkSub) elBkSub.textContent = '직접 복사하거나 파일로 저장해 안전한 곳에 보관하세요';
    if (elBkText) { elBkText.readOnly = true; elBkText.value = code; elBkText.placeholder = ''; }
    if (elBkApply) { elBkApply.hidden = true; elBkApply.disabled = false; }
    if (elBkOutFile) elBkOutFile.hidden = false;
    if (elBkCancel) elBkCancel.textContent = '닫기';
    if (elBkNote) elBkNote.textContent = '코드에는 이 기기의 세이브(v2.*)가 들어 있어요. 다른 사람과 공유하지 마세요.';
    bkSetMsg(why || '아래 코드를 길게 눌러 전체 선택 → 복사해 주세요', '');
    elBkModal.classList.add('on'); elBkModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('bk-open');
    if (elBkCard) { elBkCard.classList.remove('pop'); void elBkCard.offsetWidth; elBkCard.classList.add('pop'); }
    setTimeout(function () {
      if (!elBkText) return;
      try { elBkText.focus({ preventScroll: true }); elBkText.select(); elBkText.setSelectionRange(0, elBkText.value.length); } catch (e) {}
      try { if (document.execCommand && document.execCommand('copy')) { bkSt.copyMethod = 'execCommand'; bkSetMsg('✓ 복사했어요! 메모장에 붙여넣어 보관하세요', 'ok'); } } catch (e) {}
    }, 30);
  }

  // ── 💾 [📂 백업 코드 불러오기] — 붙여넣기 모달 → 검증 → 덮어쓰기 확인 → 복원 & 리로드 ──
  function bkOpenLoad() {
    bkSt.mode = 'load'; bkSt.pending = null;
    if (elBkTitle) elBkTitle.textContent = '백업 코드 불러오기';
    if (elBkSub) elBkSub.textContent = '붙여넣은 코드로 기록 복원';
    if (elBkText) { elBkText.readOnly = false; elBkText.value = ''; elBkText.placeholder = 'V2S1. … 백업 코드를 여기에 붙여넣어 주세요'; }
    if (elBkApply) { elBkApply.hidden = false; elBkApply.disabled = false; elBkApply.textContent = '복원'; }
    if (elBkOutFile) elBkOutFile.hidden = true;
    if (elBkCancel) elBkCancel.textContent = '취소';
    if (elBkNote) elBkNote.textContent = '복원하면 지금 이 기기의 기록을 덮어써요. 잘못된 코드는 적용되지 않아요.';
    bkSetMsg('');
    elBkModal.classList.add('on'); elBkModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('bk-open');
    if (elBkCard) { elBkCard.classList.remove('pop'); void elBkCard.offsetWidth; elBkCard.classList.add('pop'); }
    setTimeout(function () { try { if (elBkText) elBkText.focus({ preventScroll: true }); } catch (e) {} }, 40);
  }
  function bkCloseConfirm() {
    if (!elBkConfirm || !elBkConfirm.classList.contains('on')) return false;
    elBkConfirm.classList.remove('on'); elBkConfirm.setAttribute('aria-hidden', 'true');
    return true;
  }
  function bkCloseModal() {
    if (elBkConfirm && elBkConfirm.classList.contains('on')) bkCloseConfirm();
    if (!elBkModal || !elBkModal.classList.contains('on')) return false;
    elBkModal.classList.remove('on'); elBkModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('bk-open');
    bkSt.mode = null; bkSt.pending = null;
    if (elBkText) elBkText.value = '';
    if (elBkApply) { elBkApply.disabled = false; }
    if (elBkOutFile) elBkOutFile.hidden = true;
    return true;
  }
  // v2.9 — 복원 비교 요약: 현재 세이브(Lv · STAGE · 다이아) vs 불러올 백업(Lv · STAGE · 다이아 · 백업 일시)
  function bkConfirmModel(r) {
    var d = (r && r.data && r.data.d) || {};
    var num = function (v, def) { var n = parseInt(v, 10); return isFinite(n) ? n : def; };
    var cur = { lv: Math.max(1, S.level | 0), stage: Math.max(1, S.stage | 0), gems: Math.max(0, Math.floor(+S.gems || 0)) };
    var nw = { lv: num(d['v2.lv'], null), stage: num(d['v2.stage'], null), gems: d['v2.gems'] != null ? Math.max(0, num(d['v2.gems'], 0)) : null };
    var atMs = (r && r.data && typeof r.data.at === 'number' && isFinite(r.data.at) && r.data.at > 0) ? r.data.at : 0;
    var when = atMs ? ('백업 ' + bkKstStamp(atMs)) : '백업 일시 정보 없음';
    return { cur: cur, next: nw, at: atMs, when: when, count: r ? r.count : 0, source: r && r.source ? r.source : 'code', sourceName: r && r.sourceName ? r.sourceName : null };
  }
  function bkOpenConfirm(r) {
    bkSt.pending = r;
    var m = bkConfirmModel(r);
    var bits = ['복원 항목 ' + r.count + '개'];
    if (m.next.lv != null) bits.push('Lv.' + m.next.lv);
    if (m.next.stage != null) bits.push('STAGE ' + m.next.stage);
    if (m.next.gems != null) bits.push('💎 ' + fmtHud(m.next.gems));
    if (r.data.d['v2.nickname']) bits.push(String(r.data.d['v2.nickname']).slice(0, 12));
    if (m.at) bits.push('백업 ' + bkKstStamp(m.at));
    if (elBkCfSummary) elBkCfSummary.textContent = bits.join(' · ');
    if (elBkCfCurLv) elBkCfCurLv.textContent = 'Lv.' + m.cur.lv;
    if (elBkCfCurStage) elBkCfCurStage.textContent = 'STAGE ' + m.cur.stage;
    if (elBkCfCurGem) elBkCfCurGem.textContent = '💎 ' + fmtHud(m.cur.gems);
    if (elBkCfNewLv) elBkCfNewLv.textContent = m.next.lv != null ? ('Lv.' + m.next.lv) : '-';  
    if (elBkCfNewStage) elBkCfNewStage.textContent = m.next.stage != null ? ('STAGE ' + m.next.stage) : '-';
    if (elBkCfNewGem) elBkCfNewGem.textContent = m.next.gems != null ? ('💎 ' + fmtHud(m.next.gems)) : '-';
    if (elBkCfNewWhen) elBkCfNewWhen.textContent = m.when;
    if (elBkCfOk) { elBkCfOk.disabled = false; elBkCfOk.textContent = '덮어쓰기 복원'; }
    elBkConfirm.classList.add('on'); elBkConfirm.setAttribute('aria-hidden', 'false');
    try { Sound.unlock(); if (!saved.mute) Sound.ui(); } catch (e) {}
    return true;
  }
  function onBkApplyClick() {
    if (bkSt.mode === 'out') return { ok: false, reason: 'out' };
    try { Sound.unlock(); if (!saved.mute) Sound.ui(); } catch (e) {}
    var r = bkDecode(elBkText ? elBkText.value : '');
    if (!r.ok) {
      bkSt.lastImportError = { reason: r.reason, msg: r.msg, name: null, at: Date.now() };
      bkReject(r, 'modal');
      return r;
    }
    bkSetMsg('✓ 백업 코드 확인 완료 · ' + r.count + '개 항목', 'ok');
    r.source = 'code';
    bkOpenConfirm(r);
    return r;
  }
  function onBkConfirmOk() {
    var res = bkApplyPending();
    if (!res.ok) {
      bkCloseConfirm();
      bkSetMsg(res.msg || '복원에 실패했어요', 'err');
      try { Sound.deny(); } catch (e) {}
      return res;
    }
    try { Sound.claim(); } catch (e) {}
    if (elBkCfOk) { elBkCfOk.disabled = true; elBkCfOk.textContent = '복원 완료! 새로고침 중…'; }
    if (elBkCfSummary) elBkCfSummary.textContent = '✓ ' + res.count + '개 항목을 복원했어요. 곧 새로고침됩니다…';
    bkSt.reloadAt = Date.now();
    // 리로드 직전 pagehide 저장(saveProgress · saveEquip · saveSkills)이 복원한 저장값을 되덮지 않게 잠금
    try { saveProgress = function () {}; saveEquip = function () {}; saveSkills = function () {}; } catch (e) {}
    setTimeout(function () { try { location.reload(); } catch (e) {} }, 320);
    return res;
  }

  // ── ⬅️ 뒤로가기 — 열린 최상위 창만 닫기 / 메인에서 종료 확인 ──
  function showExitConfirm(source) {
    if (!elExitModal || elExitModal.classList.contains('on')) return false;
    elExitModal.classList.add('on'); elExitModal.setAttribute('aria-hidden', 'false');
    try { if (!saved.mute) Sound.ui(); } catch (e) {}
    return true;
  }
  function closeExitConfirm() {
    if (!elExitModal || !elExitModal.classList.contains('on')) return false;
    elExitModal.classList.remove('on'); elExitModal.setAttribute('aria-hidden', 'true');
    return true;
  }
  function getCapApp() {
    try {
      var C = window.Capacitor;
      if (!C) return null;
      if (C.Plugins && C.Plugins.App) return C.Plugins.App;
      if (typeof C.registerPlugin === 'function' && typeof C.isPluginAvailable === 'function' && C.isPluginAvailable('App')) return C.registerPlugin('App');
    } catch (e) {}
    return null;
  }
  function doExitApp() {
    var app = getCapApp(), method = 'none';
    closeExitConfirm();
    if (app && typeof app.exitApp === 'function') {
      try { var p = app.exitApp(); if (p && typeof p.catch === 'function') p.catch(function () {}); method = 'capacitor'; } catch (e) {}
    }
    backSt.exitMethod = method;
    if (method === 'capacitor') return method;
    if (backSt.historyGuard) {
      exitArmed = true; backSt.historyGuard = false;
      try { history.back(); method = 'history'; backSt.exitMethod = method; } catch (e) {}
      setTimeout(function () { try { showShopToast('한 번 더 뒤로가기를 누르면 종료돼요', 2200); } catch (e) {} }, 80);
      return method;
    }
    try { window.close(); } catch (e) {}
    return 'window.close';
  }
  function backCloseTop() {
    // 0) 📡 원격 운영 게이트(점검 · 강제 업데이트) — 열려 있으면 뒤로가기로 절대 우회할 수 없다 (blocked)
    if (opsSt.gateOpen || opsSt.paused || document.body.classList.contains('ops-open') || (elOpsGate && elOpsGate.classList.contains('on'))) return 'opsGate';
    // 🌙 v2.9 절전 중에는 뒤로가기로 잠금 해제되지 않는다 (밀어서 잠금 해제 / 키보드만)
    if (psSt.on) return 'sleepBlocked';
    // 1) 앱 자체 확인/입력 모달 (가장 위)
    if (elLvConfirm && elLvConfirm.classList.contains('on')) { lvMaxConfirmCancel(); return 'lvMaxConfirm'; }   // 🛠️ v3.2.7 (#7)
    if (elExitModal && elExitModal.classList.contains('on')) { closeExitConfirm(); return 'exitModal'; }
    if (elBkConfirm && elBkConfirm.classList.contains('on')) { bkCloseConfirm(); return 'bkConfirm'; }
    if (elBkModal && elBkModal.classList.contains('on')) { bkCloseModal(); return 'bkModal'; }
    if (sg.open) { closeStageModal(); return 'stageModal'; }   // 🗺️ 스테이지 이동 팝업 — 뒤로가기(popstate/Android Back)로 닫기
    // 2) 패널 위에 뜨는 연출·상세 팝업
    if (gca.open) { closeGacha(); return 'gacha'; }
    if (skd.open) { closeSkillDetail(); return 'skillDetail'; }
    if (eqd.open) { closeEquipDetail(); return 'equipDetail'; }
    if (elSkReveal && elSkReveal.classList.contains('on')) { if (revealPromoActive) { settleRevealPromo(); return 'skRevealPromo'; } revealHoldSk = false; hideSkReveal(); return 'skReveal'; }
    if (elEqReveal && elEqReveal.classList.contains('on')) { if (revealPromoActive) { settleRevealPromo(); return 'eqRevealPromo'; } revealHold = false; hideReveal(); return 'eqReveal'; }
    if (so.open) { closeOdds(); return 'odds'; }
    if (elIapModal && elIapModal.classList.contains('on')) { closeIapModal(); return 'iap'; }
    if (dgResultOpen) { closeDungeonResult(); return 'dungeonResult'; }
    if (promoResultOpen) { closePromotionResult(); return 'promoResult'; }
    // 3) 메뉴/설정/우편/공지/출석/업적/미션/프로필
    if (statsOpen) { closeStats(); return 'stats'; }
    if (ms.open) { closeMissions(); return 'missions'; }
    if (adSt.open) { closeAdScroll(); return 'adScroll'; }
    if (atSt.open) { closeAttend(); return 'attend'; }
    if (acSt.open) { closeAch(); return 'ach'; }
    if (mailSt.open || (elMailModal && elMailModal.classList.contains('on'))) { closeMail(); return 'mail'; }
    if (elNoticeModal && elNoticeModal.classList.contains('on')) { closeNotice(); return 'notice'; }
    if (fbSt.open || (elFeedbackModal && elFeedbackModal.classList.contains('on'))) { closeFeedback(); return 'feedback'; }
    if (setSt.open) { closeSettings(); return 'settings'; }
    if (menuSt.open) { closeMenu(); return 'menu'; }
    // 4) 스킬 교체 모드 · 프롤로그
    if (swap.on) { exitSwapMode('back'); return 'swap'; }
    if (pro) { plFinish(true); return 'prologue'; }
    // 5) 방치 보상 모달은 수령 전 닫지 않음 (보상 보호)
    if (elOff && elOff.classList.contains('show')) return 'offlineBlocked';
    return null;
  }
  function v2OnBack(source) {
    backSt.count++;
    backSt.source = source || 'unknown';
    var layer = null;
    try { layer = backCloseTop(); } catch (e) { layer = null; }
    if (layer === 'offlineBlocked' || layer === 'opsGate' || layer === 'sleepBlocked') backSt.last = { action: 'blocked', layer: layer, source: backSt.source };
    else if (layer) backSt.last = { action: 'close', layer: layer, source: backSt.source };
    else { showExitConfirm(backSt.source); backSt.last = { action: 'exitConfirm', layer: 'exitModal', source: backSt.source }; }
    backSt.log.push(backSt.last); if (backSt.log.length > 40) backSt.log.shift();
    return backSt.last;
  }

  // ── 브라우저 history 가드 — pushState 1칸 유지, popstate(뒤로가기)마다 v2OnBack ──
  function installHistoryGuard() {
    try {
      var st = (history.state && typeof history.state === 'object') ? history.state : {};
      st.__v2back = 1;
      history.replaceState(st, '');
      history.pushState({ __v2backGuard: 1 }, '');
      backSt.historyGuard = true;
    } catch (e) { backSt.historyGuard = false; }
  }
  function rearmHistoryGuard() {
    if (exitArmed) return;
    try { history.pushState({ __v2backGuard: 1 }, ''); backSt.historyGuard = true; } catch (e) {}
  }
  window.addEventListener('popstate', function () {
    if (exitArmed) { exitArmed = false; backSt.historyGuard = false; return; }
    v2OnBack('history');
    rearmHistoryGuard();
  });
  installHistoryGuard();

  // ── Capacitor App.addListener('backButton') — @capacitor/app 있을 때만 안전 등록 (없으면 history 가드로 동작) ──
  (function () {
    var app = getCapApp();
    if (!app || typeof app.addListener !== 'function') return;
    try {
      var sub = app.addListener('backButton', function () { v2OnBack('capacitor'); });
      if (sub && typeof sub.catch === 'function') sub.catch(function () { backSt.capRegistered = false; });
      backSt.capRegistered = true;
    } catch (e) { backSt.capRegistered = false; }
  })();

  // ── 이벤트 연결 ──
  if (elBkCopy) elBkCopy.addEventListener('click', onBkCopyClick);
  if (elBkLoad) elBkLoad.addEventListener('click', function () { try { Sound.unlock(); if (!saved.mute) Sound.ui(); popEl(elBkLoad); } catch (e) {} bkOpenLoad(); });
  // v2.9 — 백업 파일(.json) 저장/불러오기 · 열린 창에서도 파일 저장
  if (elBkFileDown) elBkFileDown.addEventListener('click', function () { bkFileDownload(); });
  if (elBkFileUp) elBkFileUp.addEventListener('click', function () { try { Sound.unlock(); if (!saved.mute) Sound.ui(); popEl(elBkFileUp); } catch (e) {} if (elBkFileInput) { try { elBkFileInput.value = ''; } catch (e) {} elBkFileInput.click(); } });
  if (elBkFileInput) elBkFileInput.addEventListener('change', onBkFileChange);
  if (elBkOutFile) elBkOutFile.addEventListener('click', function () { bkFileDownload(); });
  bkRefreshLast();
  if (elBkClose) elBkClose.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} bkCloseModal(); });
  if (elBkCancel) elBkCancel.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} bkCloseModal(); });
  if (elBkApply) elBkApply.addEventListener('click', onBkApplyClick);
  if (elBkModal) elBkModal.addEventListener('click', function (e) { if (e.target === elBkModal || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) bkCloseModal(); });
  if (elBkCfCancel) elBkCfCancel.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} bkCloseConfirm(); });
  if (elBkCfOk) elBkCfOk.addEventListener('click', onBkConfirmOk);
  if (elBkConfirm) elBkConfirm.addEventListener('click', function (e) { if (e.target === elBkConfirm || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) bkCloseConfirm(); });
  if (elExitCancel) elExitCancel.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} closeExitConfirm(); });
  if (elExitOk) elExitOk.addEventListener('click', doExitApp);
  if (elExitModal) elExitModal.addEventListener('click', function (e) { if (e.target === elExitModal || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) closeExitConfirm(); });
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (elLvConfirm && elLvConfirm.classList.contains('on')) { e.stopPropagation(); lvMaxConfirmCancel(); return; }   // 🛠️ v3.2.7 (#7)
    if (elExitModal && elExitModal.classList.contains('on')) { e.stopPropagation(); closeExitConfirm(); return; }
    if (elBkConfirm && elBkConfirm.classList.contains('on')) { e.stopPropagation(); bkCloseConfirm(); return; }
    if (elBkModal && elBkModal.classList.contains('on')) { e.stopPropagation(); bkCloseModal(); return; }
  }, true);

  // ════════════════════════════════════════════════════════════════════
  //  🗺️✨ 스테이지 선택·이동 팝업 (PREVIEW 2026-12-28) — 상단 STAGE 뱃지 탭 → #stageModal
  //   · 최고 도달 = max(v2.stage, v2.missions.all.maxStage) — 어떤 이동도 이 기록을 내리지 않는다
  //   · 이동 범위 1 ~ 최고 도달 (UI 클램프 + combat.moveToStage 재검증 · 초과는 locked 거부)
  //   · 던전 · 승급 시험 · 💀 사망 연출 중 차단 → 토스트 "전투가 끝난 뒤 이동할 수 있어요"
  //   · 빠른 점프(−10·−1·입력·+1·+10·👑 최고층) · 4테마 필터 · 도달한 층 그리드(10의 배수 보스층 👑)
  //   · 미리보기 수치 = V2Combat.killGold / killExp / stageGoldMult / clearGold / gemClearReward (실제 계수)
  //   · 신규 이미지 0장 · 신규 저장 키 0 · 기존 전투·밸런스 변경 0
  // ════════════════════════════════════════════════════════════════════
  const elStageModal = document.getElementById('stageModal');
  const elStgCard = document.getElementById('stgCard');
  const elStgBody = elStageModal ? elStageModal.querySelector('.stg-body') : null;
  const elStgSub = document.getElementById('stgSub');
  const elStgCur = document.getElementById('stgCur');
  const elStgMax = document.getElementById('stgMax');
  const elStgInput = document.getElementById('stgInput');
  const elStgGrid = document.getElementById('stgGrid');
  const elStgPreview = document.getElementById('stgPreview');
  const elStgFine = document.getElementById('stgFine');
  const elStgGo = document.getElementById('stgGo');
  const elStgClose = document.getElementById('stgClose');
  const elStgCancel = document.getElementById('stgCancel');
  const elStgM10 = document.getElementById('stgM10');
  const elStgM1 = document.getElementById('stgM1');
  const elStgP1 = document.getElementById('stgP1');
  const elStgP10 = document.getElementById('stgP10');
  const elStgTopBtn = document.getElementById('stgTopBtn');
  const elStgTabs = Array.prototype.slice.call(document.querySelectorAll('.stg-tab'));
  const STG_BLOCKED_MSG = '전투가 끝난 뒤 이동할 수 있어요';
  const sg = { open: false, theme: 0, target: 1, sig: '' };

  function stgThemeAt(i) {
    const T = (window.V2Renderer && window.V2Renderer.THEMES) || [];
    return T[i] || T[0] || { key: 'forest', name: '별빛 숲', label: '🌲 별빛 숲', accent: '#9be27a' };
  }

  // 최고 도달 스테이지 — v2.missions.all.maxStage(누적 최고 기록) 와 현재 v2.stage 중 큰 값.
  //   · V2Missions.refresh() 는 지금 S.stage 가 기록보다 높을 때만 올린다(lift) → 어떤 경우에도 내려가지 않는다
  function stageBestReached() {
    let best = Math.max(1, S.stage | 0 || 1);
    try {
      if (Missions) { Missions.refresh(); const m = Missions.state(); const n = m && m.all ? (parseInt(m.all.maxStage, 10) || 0) : 0; if (n > best) best = n; }
    } catch (e) { /* noop */ }
    try { const n2 = missionsBestStage(); if (n2 > best) best = n2; } catch (e) { /* noop */ }
    return best;
  }
  // 테마별 도달한 층 구간 — 40층 주기로 같은 테마가 반복된다:
  //   별빛 숲 1~10·41~50·81~90… / 달빛 설원 11~20·51~60·91~100… / 화산 협곡 21~30·61~70… / 별빛 신전 31~40·71~80…
  function stageThemeBlocks(themeIx, maxR) {
    const out = [];
    for (let base = themeIx * 10 + 1; base <= maxR; base += 40) {
      const end = Math.min(base + 9, maxR);
      const cells = [];
      for (let s = base; s <= end; s++) cells.push(s);
      out.push({ base: base, end: end, cells: cells, hasBoss: (end % 10) === 0 && end >= base });
    }
    return out;
  }
  function stageInTheme(s, themeIx) { return (Math.floor((Math.max(1, s | 0) - 1) / 10) % 4) === themeIx; }

  function refreshStageJumpBtns(maxR) {
    const t = sg.target | 0;
    if (elStgM10) elStgM10.disabled = t <= 1;
    if (elStgM1) elStgM1.disabled = t <= 1;
    if (elStgP1) elStgP1.disabled = t >= maxR;
    if (elStgP10) elStgP10.disabled = t >= maxR;
  }

  // 선택 층 미리보기 모델 — V2Combat 의 실제 stage 계수 함수만 사용 (임의 숫자 0)
  function stagePreviewModel(t) {
    const C = window.V2Combat;
    const info = C.stageInfo(t);
    const th = stgThemeAt(info.themeIndex);
    const boss = !!info.boss;
    const bossG = boss ? ((C.CFG && C.CFG.BOSS_GOLD_MUL) || 8) : 1;
    return {
      stage: info.stage, theme: th.key, themeIndex: info.themeIndex, themeName: th.name, themeLabel: th.label,
      boss: boss, mob: info.name, mobIds: info.ids ? info.ids.slice() : null, need: C.stageNeed(t),
      // 🚀🌌 쾌속 곡선 — 처치당 골드·EXP 에 paceRewardMul(100/N) 이 반영된 실제 값
      killGold: C.killGold(t) * bossG * (C.paceRewardMul ? C.paceRewardMul(t) : 1), killExp: C.killExp(t) * (boss ? 8 : 1) * (C.paceRewardMul ? C.paceRewardMul(t) : 1),
      goldMul: C.stageGoldMult(t), clearGold: C.clearGold(t), gem: combat.gemClearReward(t),
      bossTime: boss ? ((C.CFG && C.CFG.BOSS_TIME_LIMIT) || 30) : 0,
      isCurrent: (t | 0) === (S.stage | 0)
    };
  }
  function renderStagePreview(t) {
    if (!elStgPreview) return null;
    const m = stagePreviewModel(t);
    const note = m.boss
      ? '보스 1마리 · ⏱ ' + m.bossTime + '초 제한 · 처치 골드·EXP ×8 · 클리어 +' + m.gem + '💎'
      : m.need + '마리 처치 → 다음 스테이지 · 클리어 +' + m.gem + '💎';
    let h = '<div class="stg-pv-top">';
    h += '<span class="stg-pv-stage">STAGE<b>' + m.stage + '</b></span>';
    h += '<span class="stg-pv-theme" data-theme="' + m.theme + '">' + m.themeLabel + '</span>';
    if (m.isCurrent) h += '<span class="stg-pv-tag cur">현재</span>';
    if (m.boss) h += '<span class="stg-pv-tag boss">👑 BOSS</span>';
    h += '</div>';
    // 2026-12-28: 일반층 4종 몹 이름 나열 제거(테마 배지 + 처치 수·골드·EXP 만) · 보스층만 👑 보스 이름 표시
    if (m.boss) h += '<div class="stg-pv-mob"><span aria-hidden="true">👑</span><span class="stg-pv-mob-name">' + m.mob + '</span></div>';
    h += '<div class="stg-pv-stats">';
    h += '<span class="stg-pv-stat"><i>처치 골드</i><b>' + fmtBig(m.killGold) + '</b></span>';
    h += '<span class="stg-pv-stat"><i>처치 EXP</i><b>' + fmtBig(m.killExp) + '</b></span>';
    h += '<span class="stg-pv-stat"><i>골드 배수</i><b>×' + m.goldMul.toFixed(1) + '</b></span>';
    h += '<span class="stg-pv-stat"><i>클리어 골드</i><b>' + fmtBig(m.clearGold) + '</b></span>';
    h += '</div>';
    h += '<div class="stg-pv-note">' + note + '</div>';
    elStgPreview.innerHTML = h;
    return m;
  }

  function renderStageModal(force) {
    if (!elStageModal || !sg.open) return null;
    const maxR = stageBestReached();
    let t = sg.target | 0;
    if (!(t >= 1)) t = S.stage | 0 || 1;
    if (t > maxR) t = maxR;
    if (t < 1) t = 1;
    sg.target = t;
    if (!(sg.theme >= 0 && sg.theme <= 3)) sg.theme = window.V2Combat.themeIndexOf(S.stage);
    const thIx = sg.theme | 0;
    const sig = [S.stage | 0, maxR, thIx, t].join('|');
    if (!force && sg.sig === sig) return null;
    sg.sig = sig;

    if (elStgSub) elStgSub.textContent = '현재 STAGE ' + (S.stage | 0) + ' · 최고 도달 MAX ' + maxR;
    if (elStgCur) elStgCur.textContent = 'STAGE ' + (S.stage | 0);
    if (elStgMax) elStgMax.textContent = 'MAX ' + maxR;
    if (elStgInput && document.activeElement !== elStgInput) elStgInput.value = String(t);

    for (let i = 0; i < elStgTabs.length; i++) {
      const b = elStgTabs[i], ti = +b.dataset.theme, on = ti === thIx;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.classList.toggle('on', on);
      b.disabled = stageThemeBlocks(ti, maxR).length === 0;   // 아직 도달하지 못한 테마
    }

    const th = stgThemeAt(thIx);
    const blocks = stageThemeBlocks(thIx, maxR);
    let gh = '';
    for (let bi = 0; bi < blocks.length; bi++) {
      const blk = blocks[bi];
      const isLast = bi === blocks.length - 1;
      gh += '<div class="stg-block" role="group" aria-label="' + th.name + ' ' + blk.base + '~' + blk.end + '">';
      gh += '<div class="stg-block-head"><span class="stg-block-name">' + th.label + ' ' + blk.base + '–' + blk.end + '</span>';
      gh += '<span class="stg-block-rng' + (blk.hasBoss ? ' boss' : '') + '">' + (blk.hasBoss ? '👑 보스 ' + blk.end : (isLast ? '도달 ' + blk.base + '–' + blk.end : '도달 ' + blk.base + '–' + blk.end)) + '</span></div>';
      gh += '<div class="stg-cells">';
      for (let ci = 0; ci < blk.cells.length; ci++) {
        const s = blk.cells[ci];
        const isBoss = (s % 10) === 0;
        const isCur = s === (S.stage | 0);
        const isSel = s === t;
        const cls = 'stg-cell' + (isBoss ? ' boss' : '') + (isCur ? ' cur' : '') + (isSel ? ' sel' : '');
        const aria = 'STAGE ' + s + (isBoss ? ' 보스' : '') + (isCur ? ' 현재' : '') + (isSel ? ' 선택됨' : '');
        gh += '<button class="' + cls + '" type="button" role="option" data-stg="' + s + '" aria-selected="' + (isSel ? 'true' : 'false') + '" aria-label="' + aria + '">';
        if (isBoss) gh += '<span class="stg-crown" aria-hidden="true">👑</span>';
        gh += '<b>' + s + '</b></button>';
      }
      gh += '</div></div>';
    }
    if (elStgGrid) elStgGrid.innerHTML = gh;
    if (elStgFine) elStgFine.textContent = '최고 도달 STAGE ' + maxR + ' 까지만 이동할 수 있어요 · 최고 도달 기록은 내려가지 않아요';
    renderStagePreview(t);
    refreshStageJumpBtns(maxR);
    return { max: maxR, target: t, theme: thIx };
  }

  // 대상 스테이지 지정 — 1 ~ 최고 도달 범위로 클램프, 테마 탭도 대상의 테마로 맞춤
  function stageSetTarget(v, opts) {
    opts = opts || {};
    const maxR = stageBestReached();
    let n = Math.floor(+v);
    let clamped = false, why = null;
    if (!isFinite(n)) n = sg.target | 0 || 1;
    if (n < 1) { n = 1; clamped = true; why = 'low'; }
    if (n > maxR) { n = maxR; clamped = true; why = 'high'; }
    sg.target = n;
    sg.theme = window.V2Combat.themeIndexOf(n);
    if (elStgInput && opts.syncInput !== false && (!clamped || opts.notify || document.activeElement !== elStgInput)) elStgInput.value = String(n);
    if (clamped && opts.notify) {
      try { Sound.deny(); } catch (e) { /* noop */ }
      showShopToast(why === 'high' ? ('최고 도달 STAGE ' + maxR + ' 까지만 이동할 수 있어요') : '1스테이지부터 이동할 수 있어요', 2200);
    }
    sg.sig = '';
    renderStageModal(true);
    return { ok: true, target: n, max: maxR, clamped: clamped, why: why };
  }
  function stageStep(delta) { return stageSetTarget((sg.target | 0) + (delta | 0)); }
  // 테마 탭 — 그 테마에서 도달한 가장 높은 층을 자동 선택 (이미 그 테마 안이면 대상 유지)
  function stageSelectTheme(ix) {
    ix = Math.max(0, Math.min(3, ix | 0));
    const maxR = stageBestReached();
    const blocks = stageThemeBlocks(ix, maxR);
    if (!blocks.length) {
      try { Sound.deny(); } catch (e) { /* noop */ }
      showShopToast('아직 도달하지 못한 테마예요', 1800);
      return { ok: false, reason: 'empty', theme: ix, max: maxR };
    }
    sg.theme = ix;
    if (!stageInTheme(sg.target, ix)) {
      const lastB = blocks[blocks.length - 1];
      sg.target = lastB.cells[lastB.cells.length - 1];
    }
    if (elStgInput) elStgInput.value = String(sg.target);
    sg.sig = '';
    renderStageModal(true);
    return { ok: true, theme: ix, target: sg.target, max: maxR };
  }

  function openStageModal() {
    if (!elStageModal) return { ok: false, reason: 'nomodal' };
    try { Sound.unlock(); } catch (e) { /* noop */ }
    const blk = combat.stageMoveBlock ? combat.stageMoveBlock() : null;
    if (blk) {
      try { Sound.deny(); } catch (e) { /* noop */ }
      showShopToast(STG_BLOCKED_MSG, 2200);
      return { ok: false, blocked: true, reason: blk };
    }
    closeMenu(); closeSettings(); closeNotice(); closeMail(); closeAdScroll();
    if (ms.open) closeMissions();
    if (atSt.open) closeAttend();
    if (acSt.open) closeAch();
    try { Sound.ui(); } catch (e) { /* noop */ }
    const maxR = stageBestReached();
    sg.open = true; sg.sig = '';
    sg.target = Math.max(1, Math.min(maxR, S.stage | 0 || 1));
    sg.theme = window.V2Combat.themeIndexOf(S.stage);
    document.body.classList.add('stg-open');
    elStageModal.classList.add('on');
    elStageModal.setAttribute('aria-hidden', 'false');
    renderStageModal(true);
    if (elStgCard) { elStgCard.classList.remove('pop'); void elStgCard.offsetWidth; elStgCard.classList.add('pop'); }
    return { ok: true, stage: S.stage | 0, max: maxR, target: sg.target, theme: sg.theme };
  }
  function closeStageModal() {
    if (!elStageModal || !sg.open) return false;
    sg.open = false;
    document.body.classList.remove('stg-open');
    elStageModal.classList.remove('on');
    elStageModal.setAttribute('aria-hidden', 'true');
    if (elStgInput && document.activeElement === elStgInput) elStgInput.blur();
    return true;
  }

  // [이 스테이지로 이동] — combat.moveToStage 가 1<=target<=최고 도달 · 던전/승급/사망 차단을 다시 검증
  function doStageMove() {
    if (!sg.open) return { ok: false, reason: 'closed' };
    const maxR = stageBestReached();
    const target = Math.max(1, Math.min(maxR, sg.target | 0 || 1));
    const r = combat.moveToStage(target, maxR);
    if (!r.ok) {
      try { Sound.deny(); } catch (e) { /* noop */ }
      if (r.reason === 'locked') showShopToast('아직 도달하지 못한 스테이지예요 · 최고 도달 STAGE ' + maxR + ' 까지만 이동할 수 있어요', 2400);
      else if (r.reason === 'range') showShopToast('1스테이지부터 이동할 수 있어요', 2000);
      else showShopToast(STG_BLOCKED_MSG, 2200);
      sg.sig = '';
      renderStageModal(true);
      return r;
    }
    // UI 정리 — __V2.setStage 와 같은 규칙 (리본·보스 HUD 캐시·스킬 슬롯·테마 오버라이드)
    hideClearRibbon(); resetStageRewards(); hideGolemWarn();
    S.hitstop = 0; S.shake = 0;
    S.themeOverride = null;
    renderer.clearFx();
    hudCache.bossOn = undefined; hudCache.bossId = undefined; hudCache.bossPct = undefined;
    hudCache.stage = undefined; hudCache.sk = undefined;
    for (const sl of s10Slots) { sl.sig = ''; sl.btn.classList.remove('cast', 'deny'); sl.id = undefined; }
    refreshSkillBar();
    if (Missions) Missions.refresh();
    saveProgress();
    refreshHud();
    closeStageModal();
    return r;
  }
  function stageSelectState() {
    const maxR = stageBestReached();
    const rc = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    const cells = Array.prototype.slice.call(document.querySelectorAll('#stgGrid .stg-cell')).map(function (c) {
      return { s: +c.dataset.stg, cls: c.className, sel: c.getAttribute('aria-selected'), aria: c.getAttribute('aria-label'), text: c.textContent.trim(), rect: rc(c) };
    });
    let missionsAll = null;
    try { missionsAll = JSON.parse(lsGet('v2.missions.all') || '{}'); } catch (e) { missionsAll = null; }
    const info = window.V2Combat.stageInfo(S.stage);
    const th = stgThemeAt(info.themeIndex);
    return {
      open: sg.open, theme: sg.theme, target: sg.target, current: S.stage | 0, max: maxR,
      storedStage: lsGet(K.stage), storedStageKills: lsGet(K.stageKills), storedMaxStage: missionsBestStage(), missionsAll: missionsAll,
      blocked: combat.stageMoveBlock ? combat.stageMoveBlock() : null,
      sub: elStgSub ? elStgSub.textContent : null, curLabel: elStgCur ? elStgCur.textContent : null, maxLabel: elStgMax ? elStgMax.textContent : null,
      inputValue: elStgInput ? elStgInput.value : null,
      tabs: elStgTabs.map(function (b) { return { theme: +b.dataset.theme, sel: b.getAttribute('aria-selected'), disabled: !!b.disabled, text: b.textContent, rect: rc(b) }; }),
      blocks: document.querySelectorAll('#stgGrid .stg-block').length,
      cells: cells,
      preview: sg.open ? stagePreviewModel(sg.target) : null,
      previewText: elStgPreview ? elStgPreview.innerText.replace(/\s+/g, ' ').trim() : '',
      previewHtmlLen: elStgPreview ? elStgPreview.innerHTML.length : 0,
      fine: elStgFine ? elStgFine.textContent : null,
      toast: elShopToast ? elShopToast.textContent : '', toastOn: elShopToast ? elShopToast.classList.contains('on') : false,
      modalOn: !!(elStageModal && elStageModal.classList.contains('on')),
      modalAria: elStageModal ? elStageModal.getAttribute('aria-hidden') : null,
      bodyClass: document.body.className, bodyTheme: document.body.dataset.theme,
      card: rc(elStgCard), body: rc(elStgBody), grid: rc(elStgGrid), previewRect: rc(elStgPreview),
      bodyScroll: elStgBody ? { sh: elStgBody.scrollHeight, ch: elStgBody.clientHeight, sw: elStgBody.scrollWidth, cw: elStgBody.clientWidth } : null,
      go: elStgGo ? { text: elStgGo.textContent, disabled: !!elStgGo.disabled, rect: rc(elStgGo) } : null,
      jump: [elStgM10, elStgM1, elStgP1, elStgP10, elStgTopBtn].map(function (b) { return b ? { id: b.id, disabled: !!b.disabled, text: b.textContent.trim(), rect: rc(b) } : null; }),
      inputRect: rc(elStgInput), inputWrapRect: elStgInput ? rc(elStgInput.parentElement) : null,
      stageInfo: { stage: info.stage, boss: !!info.boss, name: info.name, theme: info.theme, themeIndex: info.themeIndex },
      themeName: th.name,
      s: { monsters: S.monsters.length, monster0: S.monsters[0] ? { id: S.monsters[0].id, name: S.monsters[0].name, boss: !!S.monsters[0].boss } : null, phase: S.phase, kills: S.stageKills, spawned: S.spawned, bossGate: !!S.bossGate, dead: !!S.dead, heroHp: Math.round(S.heroHp), heroMaxHp: Math.round(S.heroMaxHp), heroState: S.hero ? S.hero.state : null, themeOverride: S.themeOverride == null ? null : S.themeOverride },
      stageHud: (function () { return { text: elStageHud ? elStageHud.textContent.replace(/\s+/g, ' ').trim() : null, aria: elStageHud ? elStageHud.getAttribute('aria-label') : null, boss: elStageHud ? elStageHud.classList.contains('boss') : null, tag: elStageHud ? elStageHud.tagName : null, rect: rc(elStageHud), num: elStageNum ? elStageNum.textContent : null, count: elStageCount ? elStageCount.textContent : null }; })(),
      docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, vw: window.innerWidth, vh: window.innerHeight
    };
  }

  if (elStageHud) elStageHud.addEventListener('click', function () { openStageModal(); });
  if (elStageModal) elStageModal.addEventListener('click', function (e) { if (e.target === elStageModal || (e.target && e.target.classList && e.target.classList.contains('um-pos'))) closeStageModal(); });
  if (elStgClose) elStgClose.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} closeStageModal(); });
  if (elStgCancel) elStgCancel.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} closeStageModal(); });
  if (elStgGo) elStgGo.addEventListener('click', function () { doStageMove(); });
  if (elStgM10) elStgM10.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} stageStep(-10); });
  if (elStgM1) elStgM1.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} stageStep(-1); });
  if (elStgP1) elStgP1.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} stageStep(1); });
  if (elStgP10) elStgP10.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} stageStep(10); });
  if (elStgTopBtn) elStgTopBtn.addEventListener('click', function () { try { Sound.ui(); } catch (e) {} stageSetTarget(stageBestReached()); });
  for (let ti = 0; ti < elStgTabs.length; ti++) {
    (function (b) { b.addEventListener('click', function () { if (b.disabled) return; try { Sound.ui(); } catch (e) {} stageSelectTheme(+b.dataset.theme); }); })(elStgTabs[ti]);
  }
  if (elStgGrid) elStgGrid.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-stg]') : null;
    if (!b || !elStgGrid.contains(b)) return;
    try { Sound.ui(); } catch (er) { /* noop */ }
    stageSetTarget(+b.dataset.stg);
  });
  if (elStgInput) {
    elStgInput.addEventListener('input', function () {
      const digits = elStgInput.value.replace(/[^0-9]/g, '').slice(0, 5);
      if (digits !== elStgInput.value) elStgInput.value = digits;
      if (!digits) return;   // 비워 두는 중 — 입력이 끝나면 change/blur 에서 되돌린다
      stageSetTarget(parseInt(digits, 10), { syncInput: false });
    });
    elStgInput.addEventListener('change', function () { stageSetTarget(elStgInput.value, { notify: true }); });
    elStgInput.addEventListener('blur', function () { if (sg.open) stageSetTarget(elStgInput.value, { notify: false }); });
    elStgInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); elStgInput.blur(); }
      else if (e.key === 'Escape') { e.stopPropagation(); closeStageModal(); }
    });
  }

  // 🛠️ v3.1 — HUD 전투력(CP) 칩: 종합 능력치 팝업과 같은 식 (ATK × 기대배율 × 공속 + 최대 HP × 0.5)
  // 🛠️ v3.2 — heroCpNow(): HUD 칩·보스 힌트가 같이 쓰는 단일 계산식
  function heroCpNow() {
    // web-fix: CP 산식을 combat.cpFromStats 하나로 통일 (권장 CP와 같은 기준)
    try { return window.V2Combat.cpFromStats(combat.stats()); } catch (e) { return 0; }
  }
  function refreshCpChip() {
    const elCp = document.getElementById('cpNum');
    if (!elCp) return;
    try {
      const cp = heroCpNow();
      const txt = fmtBig(cp);
      if (elCp.textContent !== txt) elCp.textContent = txt;
      const pill = document.getElementById('cpPill');
      if (pill) pill.setAttribute('aria-label', '내 전투력 ' + txt);
    } catch (e) { /* noop */ }
  }
  setInterval(refreshCpChip, 800); refreshCpChip();

  // ══════════════ web-fix: 확률 공지 통일 · 천장 카운터 · 승급 전후 비교 · 다음 성장 카드 ══════════════
  // 확률/천장 문구는 이 두 함수만 쓴다 (소환 패널 한 줄 · 확률표 팝업 상단 · 천장 배너가 같은 문구)
  function pityMilestones(pool) {
    const isSk = pool === 'skill';
    return [[5, isSk ? '신화 스킬' : '신화 T1'], [9, isSk ? '신화 스킬' : '성좌 T2'], [10, isSk ? '신화 스킬' : '성좌 T3']];
  }
  function pityInfo(pool) {
    const st = slvState(pool);
    const ms = pityMilestones(pool);
    const nx = ms.filter(function (m) { return st.lv < m[0]; })[0] || null;
    if (!nx) return { done: true, lv: st.lv, count: st.count };
    const need = SLV.needOf(nx[0]);
    return { done: false, lv: st.lv, count: st.count, nextLv: nx[0], label: nx[1], need: need,
      remain: Math.max(0, need - st.count), pct: need > 0 ? Math.min(100, st.count / need * 100) : 100 };
  }
  function pityCounterText(pool) {
    const p = pityInfo(pool);
    if (p.done) return '🎁 확정 보상 모두 도달';
    return '🎁 다음 확정 Lv.' + p.nextLv + ' ' + p.label + '까지 ' + p.remain.toLocaleString() + '회 남음 (누적 ' + p.count.toLocaleString() + '/' + p.need.toLocaleString() + '회 · ' + p.pct.toFixed(1) + '%)';
  }
  function oddsNoticeText(pool) {
    const st = slvState(pool);
    const isSk = pool === 'skill';
    const rt = isSk ? S10.ratesFor(st.lv) : E3.ratesFor(st.lv);
    const G = isSk ? S10.GRADES : E3.GRADES;
    let t = POOL_LABEL[pool] + ' 소환 Lv.' + st.lv + ' 확률 · ' + G.map(function (g, i) { return g.name + ' ' + rt[i] + '%'; }).join(' · ');
    t += ' · ' + pityCounterText(pool);
    if (isSk) t += ' · ※ 성좌 스킬은 각성 전용 · 소환 0%';   // v3.3: v3.2.7 확률표 문구와 같은 표현 유지
    return t;
  }
  // 천장 배너 진행 바(상시) — v3.3: 소환 패널 한 줄(#sumRates)은 v3.2.7 문구·360px 레이아웃 유지 위해 덮어쓰지 않는다
  function refreshOddsUnified() {
    try {
      const pity = document.getElementById('sumPity');
      if (pity) {
        const p = pityInfo(sumPool);
        let bar = pity.querySelector('.sp-bar');
        if (!bar) { bar = document.createElement('div'); bar.className = 'sp-bar'; bar.innerHTML = '<i></i>'; pity.appendChild(bar); }
        const fill = bar.querySelector('i');
        if (fill) fill.style.width = (p.done ? 100 : p.pct).toFixed(1) + '%';
        bar.setAttribute('role', 'progressbar');
        bar.setAttribute('aria-label', pityCounterText(sumPool));
      }
    } catch (e) { /* noop */ }
  }
  // 🧹 v3.5.1 — 승급 전후 비교 3줄 박스 제거 (승급 카드 1줄 초깔끔) · 혹시 남아 있으면 지운다
  function refreshPromoCompare() {
    try {
      const el = document.getElementById('promoCompare');
      if (el && el.parentNode) el.parentNode.removeChild(el);
    } catch (e) { /* noop */ }
  }
  // 다음 성장 카드 — 성장 탭 맨 위: 지금 바로 할 수 있는 일괄 행동 모음
  function growthCounts() {
    let synth = 0, rewards = 0;
    try { ['weapon', 'armor', 'ring'].forEach(function (c) { synth += eqBulkPlan(c).length; }); } catch (e) {}
    try { synth += skillBulkCount(); } catch (e) {}
    try { rewards += Missions ? Missions.badge() : 0; } catch (e) {}
    try { rewards += achClaimable().length; } catch (e) {}
    let lv = 0;
    try { lv = window.V2Combat.levelUpMaxPlan(S.level, S.exp).levels; } catch (e) {}
    return { synth: synth, rewards: rewards, lv: lv, sp: S.sp | 0 };
  }
  // 🧹 v3.5.1 — '🚀 다음 성장' 추천/테크 카드 제거 (사용자 요청: "성장 테크 알려주지말고 그냥 깔끔하게")
  //   · 일괄 장착·합성(장비 탭) · 보상 일괄 수령(미션·업적) 기능은 전혀 건드리지 않는다 (각 화면의 기존 버튼 그대로)
  //   · 기존 카드가 남아 있으면 즉시 제거 · null-safe 가드 유지
  function growthCounts() {
    let synth = 0, rewards = 0;
    try { ['weapon', 'armor', 'ring'].forEach(function (c) { synth += eqBulkPlan(c).length; }); } catch (e) {}
    try { synth += skillBulkCount(); } catch (e) {}
    try { rewards += Missions ? Missions.badge() : 0; } catch (e) {}
    try { rewards += achClaimable().length; } catch (e) {}
    let lv = 0;
    try { lv = window.V2Combat.levelUpMaxPlan(S.level, S.exp).levels; } catch (e) {}
    return { synth: synth, rewards: rewards, lv: lv, sp: S.sp | 0 };
  }
  function buildNextGrowthCard() { return; }
  function refreshNextGrowth() {
    try {
      const card = document.getElementById('nextGrowth');
      if (card && card.parentNode) card.parentNode.removeChild(card);
    } catch (e) { /* noop */ }
  }
  setInterval(function () { refreshOddsUnified(); refreshPromoCompare(); refreshNextGrowth(); }, 1000);
  refreshOddsUnified(); refreshPromoCompare(); refreshNextGrowth();

  window.__V2 = {
    combat: combat, renderer: renderer, sound: Sound,
    // 🧭 v2.5 초보자 가이드 검증 훅
    guide: {
      state: function () {
        if (!guideReady) { if (!titleOn && !pro) guideInit(); }
        const cond = guideReady ? guideCond() : null;
        const key = guideCurKey();
        const r = elGuideBar ? elGuideBar.getBoundingClientRect() : null;
        return {
          ready: guideReady, active: !!(guide && !guide.fin && !guide.skip), visible: elGuideBar ? !elGuideBar.hidden : false,
          step: key, index: key ? (GUIDE_ORDER.indexOf(key) + 1) : GUIDE_ORDER.length, stepNo: elGuideStep ? elGuideStep.textContent : '', stepText: elGuideTxt ? elGuideTxt.textContent : '',
          cond: cond, data: guide ? JSON.parse(JSON.stringify(guide)) : null, stored: lsGet(GUIDE_KEY), reward: GUIDE_REWARD,
          rect: (r && r.width) ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) } : null,
          min: !!guideMin, minBtn: elGuideMin ? { hidden: !!elGuideMin.hidden, rect: (function () { const q = elGuideMin.getBoundingClientRect(); return q.width ? { l: Math.round(q.left), t: Math.round(q.top), r: Math.round(q.right), b: Math.round(q.bottom), w: Math.round(q.width), h: Math.round(q.height) } : null; })(), expanded: elGuideMin.getAttribute('aria-expanded') } : null,
          openBtn: elGuideOpen ? { hidden: !!elGuideOpen.hidden, text: elGuideOpen.textContent.replace(/\s+/g, ' ').trim(), rect: (function () { const q = elGuideOpen.getBoundingClientRect(); return q.width ? { l: Math.round(q.left), t: Math.round(q.top), r: Math.round(q.right), b: Math.round(q.bottom), w: Math.round(q.width), h: Math.round(q.height) } : null; })(), expanded: elGuideOpen.getAttribute('aria-expanded') } : null,
          minStored: (function () { try { return localStorage.getItem(GUIDE_MIN_KEY); } catch (e) { return null; } })(),
          hi: document.querySelectorAll('.gb-hi').length,
          steps: GUIDE_ORDER.slice(), texts: Object.assign({}, GUIDE_TXT),
        };
      },
      go: function () { const r = guideGo(); refreshHud(); return r; },
      skip: function () { const r = guideSkipNow(); refreshHud(); return r; },
      min: function (v) { if (v === undefined) return guideMin; const r = guideSetMin(v); refreshHud(); return r; },
      toggleMin: function () { const r = guideSetMin(!guideMin); refreshHud(); return r; },
      refresh: function () { return refreshGuideBar(); },
      reset: function () { try { localStorage.removeItem(GUIDE_KEY); localStorage.removeItem(GUIDE_MIN_KEY); } catch (e) { /* noop */ } guide = null; guideReady = false; guideMin = false; guideSig = ''; guideInit(); refreshHud(); return true; },
    },
    // 🔊 사운드 보드 검증 훅 (engine/sfx.js — Web Audio 합성 + 4테마 BGM)
    audio: {
      state: function () {
        const s = Sound.stats ? Sound.stats() : null;
        if (!s) return null;
        s.log = Sound.log ? Sound.log().slice(-80) : [];
        s.bgmInfo = Sound.board ? Sound.board.bgmInfo() : [];
        return s;
      },
      reset: function () { if (Sound.resetStats) Sound.resetStats(); return true; },
      log: function (n) { const l = Sound.log ? Sound.log() : []; return n ? l.slice(-n) : l; },
      unlock: function () { return !!Sound.unlock(); },
    },
    // ⚙️ 설정 팝업 · ≡ 메뉴 드로어 검증 훅 (PREVIEW 2026-12-27)
    menu: {
      openSettings: function () { return openSettings(); },
      closeSettings: function () { return closeSettings(); },
      openMenu: function () { return openMenu(); },
      closeMenu: function () { return closeMenu(); },
      toggleMenu: function () { return toggleMenu(); },
      openNotice: function () { return openNotice(); },
      closeNotice: function () { return closeNotice(); },
      openMail: function () { return openMail(); },
      closeMail: function () { return closeMail(); },
      mail: function () { return mailList(); },
      mailUnclaimed: function () { return mailUnclaimed(); },
      state: function () {
        const g = function (id) { return document.getElementById(id); };
        return {
          settingsOpen: setSt.open, menuOpen: menuSt.open,
          noticeOpen: !!(elNoticeModal && elNoticeModal.classList.contains('on')),
          mailOpen: !!(elMailModal && elMailModal.classList.contains('on')),
          bgmVol: saved.bgmVol, sfxVol: saved.sfxVol, mute: !!saved.mute, bgm: saved.bgm !== false,
          cfgRaw: lsGet(K.audioCfg), bgmStored: lsGet(K.bgm), muteStored: lsGet(K.mute),
          ui: {
            bgmSlider: elSetBgmVol ? +elSetBgmVol.value : null, sfxSlider: elSetSfxVol ? +elSetSfxVol.value : null,
            bgmLabel: elSetBgmVal ? elSetBgmVal.textContent : null, sfxLabel: elSetSfxVal ? elSetSfxVal.textContent : null,
            muteChecked: elSetMute ? elSetMute.getAttribute('aria-checked') : null,
            progress: elSetProgress ? elSetProgress.textContent : null,
            menuBtnExpanded: elMenuBtn ? elMenuBtn.getAttribute('aria-expanded') : null,
            menuDotHidden: (function () { const d = g('menuDot'); return d ? d.hidden : null; })(),
            missionBadgeHidden: elMissionBadge ? elMissionBadge.hidden : null, missionBadgeText: elMissionBadge ? elMissionBadge.textContent : null,
            mailEmptyShown: elMlEmpty ? !elMlEmpty.hidden : null, mailCount: mailList().length, mailUnclaimed: mailUnclaimed(), mailDotHidden: elMenuMailDot ? elMenuMailDot.hidden : null,
            legacyBtns: { story: !!g('storyBtn'), sound: !!g('soundBtn'), bgm: !!g('bgmBtn'), mission: !!g('missionBtn') },
          },
          rects: {
            settings: rcOf(elSettingsModal), setCard: rcOf(elSetCard), setBody: rcOf(elSetBody),
            drawer: rcOf(elMenuDrawer), settingsBtn: rcOf(elSettingsBtn), menuBtn: rcOf(elMenuBtn),
            hud: rcOf(g('hud')),
            noticeCard: rcOf(document.querySelector('#noticeModal .um-card')), mailCard: rcOf(document.querySelector('#mailModal .um-card')),
            missionModal: rcOf(document.getElementById('missionModal')),
          },
          audio: Sound.stats ? Sound.stats() : null,
          docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      },
    },
    // 📬 우편함 검증 훅 (PREVIEW 2026-12-27 — 출시 오픈 기념 우편 2통 · v2.mail)
    mail: {
      open: function () { return openMail(); },
      close: function () { return closeMail(); },
      claim: function (id) { return claimMail(id); },
      list: function () { return mailList(); },
      unclaimed: function () { return mailUnclaimed(); },
      state: function () { return mailDebugState(); },
      reset: function () { mailData = { claimed: {} }; mailSt.sig = ''; saveMail(); if (mailSt.open) renderMail(true); syncMenuDot(); return mailDebugState(); },
    },
    // ⬆️ LEVEL UP! 꾹 누르기 검증 훅 (v2.6)
    lvhold: {
      state: function () { return { on: lvHold.on, fired: lvHold.fired, moved: lvHold.moved, count: lvHold.count, level: S.level, exp: S.exp, need: window.V2Combat.expNeed(S.level), ready: elLvUp ? elLvUp.classList.contains('ready') : null, aria: elLvUp ? elLvUp.getAttribute('aria-label') : null, btn: elLvUp ? { l: Math.round(elLvUp.getBoundingClientRect().left), t: Math.round(elLvUp.getBoundingClientRect().top), w: Math.round(elLvUp.getBoundingClientRect().width), h: Math.round(elLvUp.getBoundingClientRect().height) } : null }; },
      resetCount: function () { lvHold.count = 0; lvHold.sndAt = 0; return lvHold.count; },
    },
    // 🐞 버그 제보 / 건의 검증 훅 (v2.6)
    feedback: {
      open: function () { return openFeedback(); },
      close: function () { return closeFeedback(); },
      copy: function () { return fbCopyDiag(); },
      diag: function () { return fbDiagText(); },
      body: function () { return fbMailBody(); },
      href: function () { return fbMailHref(); },
      refresh: function () { fbRefresh(); return fbState(); },
      state: function () { return fbState(); },
      // FEEDBACK_FORM_URL 처리를 테스트에서 임시로 검증할 때만 사용 (저장 안 함 · 새로고침하면 '' 로 복귀)
      _previewForm: function (u) { fbSt.formPreview = u == null ? undefined : String(u); return fbSt.formPreview; },
    },
    // 📢 공지 읽음 추적 · N 배지 검증 훅 (v2.7)
    notice: {
      state: function () { return noticeDebugState(); },
      unread: function () { return noticeUnreadIds(); },
      ids: function () { return noticeAllIds(); },
      seen: function () { return seenNoticeList.slice(); },
      open: function () { return openNotice(); },
      close: function () { return closeNotice(); },
      mark: function (id) { const c = markNoticesSeen([String(id)]); ntDecorate(); syncMenuDot(); return { changed: c, unreadN: noticeUnreadCount(), seenN: seenNoticeList.length }; },
      markAll: function () { const c = markNoticesSeen(noticeAllIds()); ntDecorate(); syncMenuDot(); return { changed: c, unreadN: noticeUnreadCount() }; },
      reset: function () { seenNoticeList = []; seenNoticeSet = {}; try { localStorage.removeItem(K.seenNotices); } catch (e) { /* noop */ } ntDecorate(); syncMenuDot(); return noticeDebugState(); },
    },
    // ✨ 인게임 업데이트(패치) 안내 팝업 검증 훅 (v2.7)
    patch: {
      open: function (auto) { return openPatch(auto !== false); },
      close: function (mark) { return closePatch(mark !== false); },
      maybe: function () { return pkMaybeAuto(); },
      note: function () { return JSON.parse(JSON.stringify(PATCH_NOTE)); },
      state: function () { return pkDebugState(); },
      reset: function () { try { localStorage.removeItem(K.seenPatchId); } catch (e) { /* noop */ } return pkDebugState(); },
    },
    // 📡 원격 운영(Live-Ops) 검증 훅 (PREVIEW 2026-12-28)
    ops: {
      fetch: function (force) { return opsFetch(force !== false); },
      apply: function (data) { return opsApply(data); },
      close: function () { opsCloseGate(); return opsState(); },
      retry: function () { opsOnRetry(); return true; },
      config: function () { return { statusUrl: OPS.STATUS_URL, currentVersionCode: OPS.CURRENT_VERSION_CODE, timeoutMs: OPS.TIMEOUT_MS, cooldownMs: OPS.COOLDOWN_MS, defaultStoreUrl: OPS.DEFAULT_STORE_URL }; },
      state: function () { return opsState(); },
    },
    // 📜 광고 버프 스크롤 검증 훅 (PREVIEW 2026-12-27)
    adScroll: {
      open: function () { return openAdScroll(); },
      close: function () { return closeAdScroll(); },
      add: function (kind) { return onAdAddClick(kind); },
      apply: function (kind) { const r = adApplyScroll(kind); refreshAdScrollUi(true); return r; },
      set: function (kind, seconds) { const a = adScrollsState(); a[kind] = Date.now() + Math.max(0, Math.round((+seconds || 0) * 1000)); saveAdScrolls(); refreshAdScrollUi(true); return adScrollState(); },
      clear: function () { const a = adScrollsState(); a.gold = 0; a.exp = 0; a.dust = 0; saveAdScrolls(); refreshAdScrollUi(true); return adScrollState(); },
      state: function () { return adScrollState(); },
      daily: function (kind) { return adScrollDailyState(kind); },
      setDate: function (s) { adScrollDayOverride = s || null; refreshAdScrollUi(true); return adScrollDailyState(); },
      resetDaily: function () { adScrollDaily = { date: adScrollDayOverride || adFreeToday(), used: { gold: 0, exp: 0, dust: 0 } }; saveAdScrollDaily(); refreshAdScrollUi(true); return adScrollDailyState(); },
      // v2.9 — setDailyUsed('gold', 2) 종류별 지정 · 구 호출 setDailyUsed(1) 은 모든 종류에 같은 값
      setDailyUsed: function (a, b) {
        adScrollDailyState();   // 날짜가 바뀌었으면 먼저 오늘로 리셋
        if (typeof a === 'string' && AD_KINDS.indexOf(a) >= 0) adScrollDaily.used[a] = Math.max(0, Math.min(AD_SCROLL.DAILY_MAX, b | 0));
        else { const n = Math.max(0, Math.min(AD_SCROLL.DAILY_MAX, a | 0)); AD_KINDS.forEach(function (k) { adScrollDaily.used[k] = n; }); }
        saveAdScrollDaily(); refreshAdScrollUi(true); return adScrollDailyState();
      },
    },
    // 🎬 타이틀 · 📖 프롤로그 · 💤 오프라인 방치 보상 훅 (PREVIEW)
    titleUI: {
      isOn: function () { return titleOn; },
      show: function () { showTitle(); },
      start: function () { onTitleStart(); },
      skip: function () { skipTitleInstant(); },
    },
    prologue: {
      isOpen: function () { return !!pro; },
      open: function (origin) { return openPrologue(origin || 'game'); },
      tap: function () { plTap(); },
      next: function () { if (pro) { if (pro.typing) plCompleteType(); else plNext(); } },
      skip: function () { plFinish(true); },
      seen: function () { return lsGet(K.prologueSeen) === '1'; },
      state: function () {
        if (!pro) return null;
        const cut = PROLOGUE_FINAL.cuts[pro.idx] || null;
        return { origin: pro.origin, idx: pro.idx, cut: pro.idx + 1, count: pro.idx + 1, total: PROLOGUE_FINAL.cuts.length,
          title: cut ? cut.title : '', speaker: cut ? cut.speaker : null, img: cut ? PROLOGUE_IMG(cut.id) : '',
          typing: pro.typing, done: pro.done, endShown: pro.endShown, closing: pro.closing,
          text: elPlLines ? elPlLines.textContent : '' };
      },
    },
    simulateOffline: simulateOffline,
    claimOffline: claimOffline,
    offlineInfo: offlineInfo,
    offlineState: function () { return { showing: !!(elOff && elOff.classList.contains('show')), pending: offlineInfo(), lastActiveAt: lastActiveAt, badge: offlineBadgeState() }; },
    offlineBadge: offlineBadgeState,
    offlineOpen: openOfflineFromBadge,
    offlineClose: closeOfflineModal,
    lastActive: function () { persistLastActive(Date.now()); return lastActiveAt; },
    offlineDay: offlineDayState,
    offlineDaySet: offlineDayDebugSet,
    offlineAwaySet: function (ts) { lastActiveAt = (+ts) || Date.now(); lsSet(K.lastActiveAt, lastActiveAt); return lastActiveAt; },   // 검증용: 마지막 활동 시각 되돌리기
    offlineAccrue: function (now) { const p = accruePendingOffline(now == null ? Date.now() : now); refreshOfflineBadge(); return offlineInfo(); },   // 검증용: 추가 자리비움 합산 1회
    offlineCapNotice: function () { return { pending: offlineCapNoticePending }; },   // 검증용: 한도 소진 안내 보류 상태
    pause: function () { paused = true; },
    resume: function () { paused = false; lastT = 0; },
    // 특정 공격 자세(u)·성별을 정확히 그려서 돌려준다 (스프라이트 시트·캡처용)
    pose: function (gender, u, opts) {
      opts = opts || {};
      paused = true;
      combat.setGender(gender);
      if (opts.heroX != null) S.hero.x = opts.heroX;
      if (opts.clean) { S.monsters.length = 0; S.dying.length = 0; S.monster = null; S.pauseT = 1e9; S.phase = 'battle'; }
      S.hitstop = 0; S.shake = 0;
      S.hero.holdU = u;
      combat.update(0);
      renderer.clearFx();
      renderer.render(0, S, [], opts.time != null ? opts.time : 30);
      return { frame: S.hero.frame, angle: S.hero.angle, trail: S.hero.trail };
    },
    release: function () { S.hero.holdU = null; paused = false; lastT = 0; },
    // 고정 dt 로 한 스텝 진행하고 그려서 돌려준다 (GIF 캡처용 — HUD·사운드·히트스톱 정지까지 run/frame 과 동일)
    //  ⚡ 배속 반영: dt 는 '실시간 한 프레임' 값 → 고정 1/60 틱 누적기가 speedMode 배로 소화한다.
    step: function (dt) {
      const r = simAdvance(dt);
      refreshHud();
      renderClear();
      renderer.render(r.dt, S, r.events, timeSec);
      return r.events;
    },
    // 결정적 N초 진행 (rAF 없이 고정 dt) — 미리보기/GIF 캡처용. 매 스텝 렌더 + HUD 갱신.
    //  ⚡ 배속 반영: seconds 는 '실시간' 초 — 2× 에서는 같은 호출로 게임 시간이 두 배(진행·처치·골드 2×) 흐른다.
    run: function (seconds, dt) {
      dt = dt || 1 / 60;
      const n = Math.max(1, Math.round(seconds / dt));
      const log = [];
      for (let i = 0; i < n; i++) {
        const r = simAdvance(dt);
        for (let j = 0; j < r.events.length; j++) log.push(r.events[j]);
        refreshHud();
        renderClear();
        renderer.render(r.dt, S, r.events, timeSec);
      }
      return log;
    },
    // 스테이지/배치 위치를 직접 지정 (미리보기용)
    setStage: function (stage, kills) {
      hideClearRibbon();
      resetStageRewards();
      const r = combat.setStage(stage, kills == null ? 0 : kills);
      S.hitstop = 0; S.shake = 0;
      renderer.clearFx();
      hudCache.bossOn = undefined; hudCache.bossId = undefined; hudCache.bossPct = undefined;
      hudCache.stage = undefined; hudCache.sk = undefined;
      for (const sl of s10Slots) { sl.sig = ''; sl.btn.classList.remove('cast', 'deny'); }
      for (const sl of s10Slots) { sl.id = undefined; }
      refreshSkillBar();
      refreshHud();
      return r;
    },
    // ── 상자 오픈 연출 검증/캡처 훅 ──
    clear: {
      skip: function () { return skipClearAnim(); },
      state: function () {
        return { phase: S.phase, t: +(S.clearT || 0).toFixed(3), CLEAR_T: window.V2Combat.CFG.CLEAR_T,
                 gold: stageGold, exp: stageExp, gems: S.gems, shown: elClear ? elClear.classList.contains('show') : false,
                 goldMulText: elCwGoldMul ? elCwGoldMul.textContent : null, goldNumText: elCwGoldNum ? elCwGoldNum.textContent : null,
                 skipOn: elClearSkip ? elClearSkip.classList.contains('on') : false };
      },
      setRewards: function (g, e) {
        stageGold = bigN(g); stageExp = bigN(e);
        if (elClear && elClear.classList.contains('show')) {
          if (elCwGoldNum) elCwGoldNum.textContent = '+' + fmtNum(stageGold);
          if (elCwExpNum) elCwExpNum.textContent = '+' + fmtNum(stageExp);
        }
        return { gold: stageGold, exp: stageExp };
      },
      render: function () { renderClear(); },
    },
    // ── 상점 탭 검증/캡처 훅 ──
    shop: {
      state: function () {
        return { tab: document.body.dataset.tab, dailyAvailable: dailyAvailable(), dailyGemDate: saved.dailyGemDate, today: todayStr(),
                 gems: S.gems, iapReady: window.V2IAP.ready, dot: elShopDot ? !elShopDot.hidden : null,
                 modalOpen: elIapModal ? elIapModal.classList.contains('on') : false,
                 modalText: elIapModal ? elIapModal.innerText : '',
                 toast: elShopToast ? elShopToast.textContent : '', toastOn: elShopToast ? elShopToast.classList.contains('on') : false,
                 products: window.V2IAP.products.map(function (p) { return { id: p.id, name: p.name, gems: p.gems, price: p.price, best: !!p.best, noAds: !!p.noAds }; }),
                 cards: Array.prototype.slice.call(document.querySelectorAll('#shopPacks .pack-card')).map(function (c) { return { id: c.dataset.id, cls: c.className, text: c.innerText.replace(/\s+/g, ' ').trim() }; }) };
      },
      claimDaily: function () { return claimDaily(); },
      ad: function () { return onAdClick(); },
      buy: function (id) { return buyProduct(id); },
      closeModal: closeIapModal,
      refresh: refreshShop,
      // 🆕 ✨ 소환 서브탭 — 서브탭 상태 · 4카드 버튼 · 소환 Lv. 바 · 바로가기
      sub: function () { return shopSub; },
      setSub: function (v) { setShopSub(v); return shopSub; },
      summon: function (n, cat) { revealHold = true; return doSummon(n || 1, cat || 'weapon'); },
      hideReveal: function () { revealHold = false; hideReveal(); },
      summonState: function () {
        const rc = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
        const box = document.getElementById('sumCards');
        return { tab: document.body.dataset.tab, sub: shopSub,
          tabs: elShopSubs.map(function (b) { return b ? { id: b.id, text: b.textContent, on: b.classList.contains('on'), sel: b.getAttribute('aria-selected'), rect: rc(b) } : null; }),
          summonShown: !!(elSummonPane && !elSummonPane.hidden), storeShown: !!(elStorePane && !elStorePane.hidden),
          // 🛒 v3.7.1 — 공용 레벨 바(.sum-top) 없음 → 카드마다 3행 구조를 그대로 읽는다
          bar: null,
          cards: Array.prototype.slice.call(document.querySelectorAll('#sumCards .sum-card')).map(function (c) {
            const r = c.getBoundingClientRect();
            const gq = c.querySelector('.sum-gage'), oq = c.querySelector('.sum-p'), fq = c.querySelector('.sum-btn.one.free');
            return { kind: c.dataset.kind, pool: c.dataset.pool, cls: c.className, hidden: !!c.hidden, text: c.innerText.replace(/\s+/g, ' ').trim(),
              title: (c.querySelector('.sum-title') || {}).textContent || '', lv: (c.querySelector('.sum-glv') || {}).textContent || '', cnt: (c.querySelector('.sum-cnt') || {}).textContent || '',
              fill: ((c.querySelector('.sum-bar i') || {}).style || {}).width || '',
              gage: gq ? { text: gq.innerText.replace(/\s+/g, ' ').trim(), aria: gq.getAttribute('aria-label'), rect: rc(gq) } : null,
              odds: oq ? { text: oq.innerText.replace(/\s+/g, ' ').trim(), aria: oq.getAttribute('aria-label'), rect: rc(oq) } : null,
              free: fq ? { text: fq.innerText.replace(/\s+/g, ' ').trim(), aria: fq.getAttribute('aria-label'), can: fq.classList.contains('can'), disabled: !!fq.disabled, dot: (function () { const d = c.querySelector('.sum-free-dot'); return d ? !d.hidden : null; })(), rect: rc(fq) } : null,
              ic: rc(c.querySelector('.sum-ic')), head: rc(c.querySelector('.sum-head')), main: rc(c.querySelector('.sum-main')), btnsBox: rc(c.querySelector('.sum-btns')),
              rect: { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) },
              btns: Array.prototype.slice.call(c.querySelectorAll('.sum-btn')).map(function (b) { const q = b.getBoundingClientRect(); return { n: +(b.dataset.n || 0), text: b.innerText.replace(/\s+/g, ' ').trim(), can: b.classList.contains('can'), aria: b.getAttribute('aria-label'), rect: { l: Math.round(q.left), r: Math.round(q.right), t: Math.round(q.top), b: Math.round(q.bottom) } }; }) };
          }),
          scroll: (function () { const b = document.getElementById('sumCards'); return b ? { top: Math.round(b.scrollTop), sh: b.scrollHeight, ch: b.clientHeight } : null; })(),
          box: rc(box), boxScroll: box ? { sh: box.scrollHeight, ch: box.clientHeight } : null,
          shortcut: elSumShortcut ? { shown: getComputedStyle(elSumShortcut).display !== 'none', rect: rc(elSumShortcut), text: elSumShortcut.textContent } : null,
          docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      },
    },
    // ── 큰 숫자 알파벳 단위 통일 — 검증용 포맷터 (app.js fmtBig 과 같은 함수) ──
    fmt: { big: function (n) { return fmtBig(n); }, hud: function (n) { return fmtHud(n); } },
    // ── ✨ 96F 골렘 검증 훅 — 마지막으로 그린 프레임/에셋/컷신 설정 ──
    // 🎬🔥 ZIP(30) 보스 7종 등장 연출(WARNING! + entrance_1..8 약 3.0초) 검증·캡처 훅
    bossIntro: {
      info: function () { return combat.bossIntroInfo ? combat.bossIntroInfo() : null; },
      skip: function () { return combat.skipBossIntro ? combat.skipBossIntro() : null; },
      tap: function () { return onBossIntroTap(null); },
      camera: function () { return renderer.introInfo ? renderer.introInfo() : null; },
      warn: function () { return elGolemWarn ? { on: elGolemWarn.classList.contains('show'), text: elGolemWarn.innerText.replace(/\s+/g, ' ').trim(), aria: elGolemWarn.getAttribute('aria-hidden'),
        top: elGolemWarn.offsetTop, h: elGolemWarn.offsetHeight, bottom: elGolemWarn.offsetTop + elGolemWarn.offsetHeight } : null; },
      body: function () { return { cls: document.body.className, intro: document.body.classList.contains('boss-intro'),
        skillBarOp: elSkillBar ? +getComputedStyle(elSkillBar).opacity : null, skillBarPE: elSkillBar ? getComputedStyle(elSkillBar).pointerEvents : null,
        buffOp: elBuffChips ? +getComputedStyle(elBuffChips).opacity : null,
        bossHudOn: elBoss ? elBoss.classList.contains('on') : null,
        bossHudOp: elBoss ? +getComputedStyle(elBoss).opacity : null } },
    },
    golem: {
      info: function () { return renderer.golemInfo ? renderer.golemInfo() : null; },
      assets: function () { return renderer.golemAssets ? renderer.golemAssets() : null; },
      config: function () { const C = combat.DUNGEON.dust; return { dur: C.dur, morphEvery: C.morphEvery, cine: JSON.parse(JSON.stringify(C.cine)), approach: JSON.parse(JSON.stringify(C.approach)), walkFrame: C.walkFrame, walkFor: C.walkFor, walkFoot: C.walkFoot.slice(), attackDurs: C.attackDurs.slice(), attackCharge: C.attackCharge, attackSlam: C.attackSlam, switchDurs: C.switchDurs.slice(), switchFlash: C.switchFlash, golems: JSON.parse(JSON.stringify(C.golems)) }; },
      warn: function () { return elGolemWarn ? { on: elGolemWarn.classList.contains('show'), text: elGolemWarn.innerText.replace(/\s+/g, ' ').trim(), aria: elGolemWarn.getAttribute('aria-hidden') } : null; },
    },
    // ── 🐉✨ 4테마 대표 보스·일반몹 검증 훅 (PREVIEW 2026-12-26) ──
    fourTheme: {
      // 테마·몬스터 목록·모션 상태·영웅 HP·경고 띠·HP 바를 한 번에
      state: function () {
        const M = window.V2M || {};
        const defs = {};
        for (const id of ['forest_ent', 'frost_dragon', 'lava_giant', 'constellation_dragon', 'forest_mushroom', 'forest_wolf', 'snow_ice_slime', 'snow_penguin', 'volcano_lava_slime', 'volcano_fire_lizard', 'temple_statue', 'temple_star_bat']) {
          const d = M.monsters && M.monsters[id];
          if (d) defs[id] = { name: d.name, theme: d.theme || null, w: d.w, h: d.h, footY: d.footY, anchorX: d.anchorX, bbox: d.bbox, walk: (d.anim && d.anim.walk || []).length, attack: (d.anim && d.anim.attack || []).length, durs: d.durs, impact: d.impact, atkGap: d.atkGap, scale: (M.stageScales && M.stageScales[id]) || null, glyph: d.glyph || null, ok: !!(d.anim && d.anim.walk && d.anim.walk.length && d.anim.attack && d.anim.attack.length) };
        }
        return {
          stage: S.stage, themeIndex: combat.themeIndexOf(S.stage), themeKey: combat.themeKeyOf(S.stage),
          bossOrder: (M.bossOrder || []).slice(), themeBoss: Object.assign({}, M.themeBoss || {}), themeMobs: JSON.parse(JSON.stringify(M.themeMobs || {})), themeGlyph: Object.assign({}, M.themeGlyph || {}),
          defs: defs,
          heroHp: { hp: Math.round(S.heroHp || 0), maxHp: S.heroMaxHp || 0, hurtT: +(S.heroHurtT || 0).toFixed(3), kx: +(S.heroHkx || 0).toFixed(2), hitCount: S.heroHitCount || 0, lastDmg: S.heroLastDmg || 0, lastBoss: !!S.heroLastBoss, invuln: +(S.heroInvulnT || 0).toFixed(3) },
          hpBar: renderer.heroHpInfo ? renderer.heroHpInfo() : null,
          warn: (window.__V2 && window.__V2.golem && window.__V2.golem.warn) ? window.__V2.golem.warn() : null,
          monsters: (S.monsters || []).map(function (m) { return { id: m.id, name: m.name, boss: !!m.boss, theme: m.theme || null, state: m.state, x: +(+m.x).toFixed(2), moMode: m.moMode || null, moIdx: m.moIdx == null ? -1 : (m.moIdx | 0), moT: +(m.moT || 0).toFixed(3), moAtkT: +(m.moAtkT || 0).toFixed(3), ap: m.ap ? { on: !!m.ap.on, t: +m.ap.t.toFixed(3), dur: m.ap.dur, x0: +(+(m.ap.x0)).toFixed(2), x1: +(+(m.ap.x1)).toFixed(2), intro: !!m.ap.intro, idx: m.ap.idx == null ? -1 : (m.ap.idx | 0) } : null, hp: m.hp, maxHp: m.maxHp, scale: m.scale, engageGap: +(+(m.engageGap)).toFixed(2) } }),
          golem: renderer.golemInfo ? renderer.golemInfo() : null,
          bg4: renderer.bg4Info ? renderer.bg4Info() : null,
          fx: renderer.fxState ? renderer.fxState().juice : null,
          themeInfo: renderer.themeInfo ? renderer.themeInfo() : null,
        };
      },
      stageInfo: function (st) { const i = window.V2Combat.stageInfo(st); return { stage: i.stage, boss: i.boss, id: i.id, ids: i.ids || null, name: i.name, theme: i.theme, themeIndex: i.themeIndex, scale: i.scale }; },
      promoBossId: function (tier) { return combat.promoBossId(tier); },
      setStage: function (st, kills) { return window.__V2.setStage(st, kills); },
    },
    // ── ☀️🌙⭐ 3원소 상성 · 20초 변환 검증 훅 (PREVIEW 2026-12-26) ──
    elements: {
      table: function () { return { ORDER: ELEM.ORDER.slice(), ADV: Object.assign({}, ELEM.ADV), DIS: Object.assign({}, ELEM.DIS), NAME: Object.assign({}, ELEM.NAME), GLYPH: Object.assign({}, ELEM.GLYPH), MUL_ADV: ELEM.MUL_ADV, MUL_SAME: ELEM.MUL_SAME, MUL_DIS: ELEM.MUL_DIS, icons: Object.keys(ELEM_ICONS) }; },
      mult: function (a, b) { return ELEM.mult(a, b); },
      skillElems: function () { return S10 ? S10.FAMILIES.map(function (f) { return { id: f.id, name: f.name, role: f.role, elem: f.elem || null }; }) : []; },
      bossElems: function () { const M = window.V2M || {}; const out = {}; (M.order || []).forEach(function (id) { const d = M.monsters[id]; if (d && d.group === 'boss') out[id] = { name: d.name, elem: d.elem || null }; }); return out; },
      iconsLoaded: function () { const r = {}; Object.keys(ELEM_ICONS).forEach(function (k) { const im = new Image(); im.src = ELEM_ICONS[k]; r[k] = { len: (ELEM_ICONS[k] || '').length, head: (ELEM_ICONS[k] || '').slice(0, 22) }; }); return r; },
      ui: function () {
        const im = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { hidden: !!el.hidden || getComputedStyle(el).display === 'none', elem: el.dataset.elem || null, loaded: !!(el.getAttribute('src') && el.complete && el.naturalWidth > 0), nat: [el.naturalWidth, el.naturalHeight], w: Math.round(r.width), h: Math.round(r.height) }; };
        return {
          cards: s10Cards.map(function (c) { return { fam: c.fam, elem: (S10.familyInfo(c.fam) || {}).elem || null, img: im(c.elemImg) }; }),
          dock: s10Slots.map(function (s) { return { slot: s.btn.dataset.slot, family: s.btn.dataset.family || null, elem: s.elemImg ? (s.elemImg.dataset.elem || null) : null, img: im(s.elemImg) }; }),
          boss: im(elBossElem), dgh: im(elDghElem),
          skd: { hidden: !!(elSkdElem && elSkdElem.hidden), elem: elSkdElem ? (elSkdElem.dataset.elem || null) : null, name: elSkdElemName ? elSkdElemName.textContent : '', adv: elSkdElemAdv ? elSkdElemAdv.textContent : '', ico: im(elSkdElemIco) },
        };
      },
    },
    // 스킬 검증/캡처 훅 (통합 스킬 10종 · 6슬롯 · 프리셋 1|2|3)
    cast: function (id) { const r = combat.castSkill(id); refreshHud(); return r; },
    skills: {
      list: function () { return window.V2Skills10.LIST.map(function (it) { return Object.assign({}, it); }); },
      families: function () { return window.V2Skills10.FAMILIES.map(function (f) { return Object.assign({}, f); }); },
      state: function () { return JSON.parse(JSON.stringify(combat.skillState())); },
      grid: function () { return s10Cards.map(function (c) { return { family: c.fam, id: S10.bestOwned(S.skills.owned, c.fam), cls: c.cell.className, text: c.cell.innerText.replace(/\s+/g, ' ').trim(), aria: c.cell.getAttribute('aria-label'), mergeId: c.mergeId, imgOk: !!(c.img && c.img.complete && c.img.naturalWidth > 0), imgNat: c.img ? [c.img.naturalWidth, c.img.naturalHeight] : [0, 0] }; }); },
      slots: function () { return s10Slots.map(function (s) { return { slot: s.btn.dataset.slot, family: s.btn.dataset.family || null, id: s.id || null, role: s.btn.dataset.role || null, grade: +(s.btn.dataset.grade || 0), cls: s.btn.className, label: s.btn.getAttribute('aria-label'), rank: s.rank ? s.rank.textContent : '', rect: (function () { const r = s.btn.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; })() }; }); },
      tab: function () { setTab('skill'); return document.body.dataset.tab; },
      summon: function (n) { revealHoldSk = true; return doSkSummon(n || 1); },
      equip: function (famOrId) { const it = S10.byId(famOrId); return onSkillCellClick(it ? it.family : famOrId); },
      equipId: function (id) { const r = combat.equipSkill(id); if (r.ok) { saveSkills(); refreshHud(); refreshSkillGrid(); } return r; },
      merge: function (fam) { return onSkillMerge(fam); },
      bulkMerge: function () { return doSkillBulkSynth(); },
      bulkState: function () { return skillBulkState(); },
      closeBulk: function () { return closeSkillBulkResult(); },
      auto: function () { return doSkAuto(); },
      preset: function (i) { const r = combat.setActivePreset(i); if (r.ok) { saveSkills(); refreshHud(); refreshSkillGrid(); } return r; },
      resetPreset: function (i) { const r = combat.resetPreset(i); if (r.ok) { saveSkills(); refreshHud(); refreshSkillGrid(); } return r; },
      grant: function (id, n, lv) { const ok = combat.grantSkill(id, n == null ? 1 : n, lv); if (ok) { saveSkills(); refreshHud(); refreshSkillGrid(); } return ok; },
      grantAll: function (n, lv) { window.V2Skills10.LIST.forEach(function (it) { combat.grantSkill(it.id, n == null ? 1 : n, lv == null ? 1 : lv); }); saveSkills(); refreshHud(); refreshSkillGrid(); return true; },
      detailModel: function (famOrId) { const it = S10.byId(famOrId); return buildSkillDetail(it ? it.family : famOrId); },
      effText: function (id, lv) { const it = S10.byId(id); return it ? skillEffText(it, id, lv == null ? 1 : lv) : ''; },
      familiesForGrade: function (gi) { return S10.familiesForGrade(gi).map(function (f) { return f.id; }); },
      setEquip: function (map) { const ok = combat.setEquipMap(map); if (ok) { saveSkills(); refreshHud(); refreshSkillGrid(); } return ok; },
      setSlots: function (arr) { const ok = combat.setSlots(arr); if (ok) { saveSkills(); refreshHud(); refreshSkillGrid(); } return ok; },
      castSlot: function (i) { return onSkillSlotClick(i); },
      // 🔄✨ 교체 선택 모드 검증/캡처 훅 (PREVIEW 2026-12-25)
      swap: {
        state: function () {
          const rc = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
          const targets = Array.prototype.slice.call(document.querySelectorAll('#s10Load .s10-lcell')).map(function (c, i) {
            const cs = getComputedStyle(c); const r = c.querySelector('.s10-lrank');
            return { slot: i, id: (S.skills.slots[i] || null), hl: c.classList.contains('swap-target'), aria: c.getAttribute('aria-label'), anim: cs.animationName, animDelay: cs.animationDelay, border: cs.borderColor,
              afterAnim: getComputedStyle(c, '::after').animationName, rank: r ? r.textContent : '', cls: c.className, rect: rc(c), z: cs.zIndex };
          });
          const b = elSwapBar;
          const msg = b ? b.querySelector('.swap-msg') : null;
          const canc = elSwapCancel;
          return { on: swap.on, family: swap.fam, id: swap.id, name: swap.id && S10 && S10.byId(swap.id) ? S10.byId(swap.id).familyName : null,
            bar: b ? { hidden: !!b.hidden, display: getComputedStyle(b).display, rect: rc(b), text: (b.innerText || '').replace(/\s+/g, ' ').trim(), msgRect: rc(msg), msgOverflow: msg ? msg.scrollWidth - msg.clientWidth : null, anim: getComputedStyle(b).animationName, ariaHidden: b.getAttribute('aria-hidden') } : null,
            cancel: canc ? { text: canc.textContent, rect: rc(canc), vis: !!(canc && canc.offsetParent !== null) } : null,
            targets: targets, highlightCount: targets.filter(function (t) { return t.hl; }).length,
            loadCls: elS10Load ? elS10Load.className : null, loadAria: elS10Load ? elS10Load.getAttribute('aria-label') : null,
            bodyCls: elSkBody ? elSkBody.className : null,
            barToGridGap: (function () { if (!b || b.hidden) return null; const r = b.getBoundingClientRect(); const g = document.getElementById('s10Grid').getBoundingClientRect(); return Math.round(g.top - r.bottom); })(),
            barToLoadGap: (function () { if (!b || b.hidden || !elS10Load) return null; const r = b.getBoundingClientRect(); return Math.round(r.top - elS10Load.getBoundingClientRect().bottom); })(),
            onTargetCount: (function () { let n = 0; for (let i = 0; i < SLOT_MAX; i++) if (S.skills.slots[i]) n++; return n; })() };
        },
        enter: function (fam) { return enterSwapMode(fam); },
        exit: function (why) { return exitSwapMode(why || 'hook'); },
        pick: function (i) { return performSwapSlot(i | 0); },
        pending: function () { return { on: swap.on, family: swap.fam, id: swap.id }; },
      },
      openDetail: function (famOrId) { const it = S10.byId(famOrId); const fid = it ? it.family : (S10.familyInfo(famOrId) ? famOrId : null); return openSkillDetail(fid); },
      closeDetail: function () { return closeSkillDetail(); },
      detail: function () {
        const open = !!(elSkd && elSkd.classList.contains('on'));
        const rc = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
        const m = skd.model;
        const bodyEl = document.querySelector('.skd-body');
        return {
          open: open, family: skd.fam, id: m ? m.id : null, name: m && m.it ? m.it.name : null, grade: m && m.it ? m.it.grade : 0, gradeName: m && m.gi ? m.gi.name : null,
          role: m && m.it ? m.it.role : null, roleName: m && m.it ? m.it.roleName : null, lv: m ? m.lv : 0, owned: m ? m.owned : 0,
          equipped: m ? !!m.equipped : false, eqSlot: m ? m.eqSlot : -1,
          icon: elSkdIcon ? elSkdIcon.getAttribute('src') : null, iconOk: !!(elSkdIcon && elSkdIcon.complete && elSkdIcon.naturalWidth === 64), iconRect: rc(elSkdIcon),
          tiles: m ? m.tiles.map(function (t) { return { lb: t.lb, val: t.val, sub: t.sub || '', cls: t.cls || '' }; }) : [],
          tilesDom: elSkdStats ? Array.prototype.slice.call(elSkdStats.querySelectorAll('.skd-tile')).map(function (e) {
            return { lb: (e.querySelector('.skd-tile-lb') || {}).textContent || '', val: (e.querySelector('.skd-tile-val') || {}).textContent || '', sub: (e.querySelector('.skd-tile-sub') || {}).textContent || '',
              overflow: Array.prototype.some.call(e.querySelectorAll('span,b'), function (x) { return x.scrollWidth > x.clientWidth + 1; }) };
          }) : [],
          formula: elSkdFormula ? elSkdFormula.textContent : '', formulaCls: elSkdFormula ? elSkdFormula.className : '', formulaHidden: !!(elSkdFormula && elSkdFormula.hidden),
          desc: elSkdDesc ? elSkdDesc.textContent : '', nextCap: elSkdNextCap ? elSkdNextCap.textContent : '', nextVal: elSkdNextVal ? elSkdNextVal.textContent : '', nextCls: elSkdNext ? elSkdNext.className : '', nextHidden: !!(elSkdNext && elSkdNext.hidden),
          foot: elSkdFoot ? elSkdFoot.textContent : '',
          equipLabel: elSkdEquip ? elSkdEquip.textContent : '', equipCls: elSkdEquip ? elSkdEquip.className : '', equipDisabled: elSkdEquip ? !!elSkdEquip.disabled : null,
          mergeLabel: elSkdMerge ? elSkdMerge.textContent : '', mergeTag: elSkdMergeTag ? elSkdMergeTag.textContent : '', mergeCls: elSkdMerge ? elSkdMerge.className : '', mergeDisabled: elSkdMerge ? !!elSkdMerge.disabled : null, mergeId: m ? m.mergeId : null,
          card: rc(elSkdCard), body: rc(bodyEl), iconBox: rc(document.getElementById('skdIcoBox')), actions: rc(document.querySelector('.skd-actions')),
          bodyScroll: bodyEl ? { sh: bodyEl.scrollHeight, ch: bodyEl.clientHeight, sw: bodyEl.scrollWidth, cw: bodyEl.clientWidth } : null,
          shopTop: elShop ? Math.round(elShop.getBoundingClientRect().top) : null,
          cssVars: elSkd ? { bottom: elSkd.style.getPropertyValue('--skd-bottom'), maxh: elSkd.style.getPropertyValue('--skd-maxh') } : null,
          docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          toast: elShopToast ? elShopToast.textContent : '',
        };
      },
      holdReveal: function (b) { revealHoldSk = !!b; },
      hideReveal: function () { revealHoldSk = false; hideSkReveal(); },
      reveal: function () { return { on: elSkReveal ? elSkReveal.classList.contains('on') : false, text: elSkReveal ? elSkReveal.innerText.replace(/\s+/g, ' ').trim() : '', ids: Array.prototype.slice.call(document.querySelectorAll('#skReveal .rv-item')).map(function (e) { return e.dataset.id; }) }; },
      setGems: function (g) { S.gems = bigN(g); saveProgress(); refreshHud(); refreshSkillGrid(); return S.gems; },
      // 🌟 v3.0 강화 / 🔄 랜덤 합성 / 🔮 각성 / 🔒 장비 잠금 검증 훅
      enhance: function (id) { const r = combat.enhanceSkill(id); if (r.ok) { saveSkills(); refreshHud(); refreshSkillGrid(); } return r; },
      mergeId: function (id) { return combat.mergeSkill(id); },
      mergePlan: function (limit) { return S10.bulkMergePlan(S.skills.owned, limit == null ? 100000 : limit); },
      awake: {
        state: function () {
          const info = combat.awakenInfo(); const t = awkTargetOf(info); const v = awkValidate(info, t, awk.picked);
          return { on: awk.on, target: awk.target, picked: awk.picked.slice(), ok: v.ok, dust: info.dust,
            targets: info.targets, gear: info.gear, gearConst: info.gearConst, gearMyth: info.gearMyth,
            panelHidden: elSkAwake ? !!elSkAwake.hidden : null, bodyCls: elSkBody ? elSkBody.className : null,
            modalOn: !!(elAwakeModal && elAwakeModal.classList.contains('on')), modalStep: awk.step, modalText: elAwakeCard ? (elAwakeCard.innerText || '').replace(/\s+/g, ' ').trim() : '',
            btnOn: elSkAwakeBtn ? elSkAwakeBtn.classList.contains('on') : null, goDisabled: (function () { const b = document.getElementById('awkGo'); return b ? !!b.disabled : null; })(),
            html: elSkAwake ? elSkAwake.innerHTML.length : 0, docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
        },
        open: function () { return setAwakePanel(true); },
        close: function () { return setAwakePanel(false); },
        pick: function (id) { return awkPickTarget(id); },
        pickGear: function (id) { return awkToggleGear(id); },
        lock: function (id) { const r = combat.toggleEquipLock(id); if (r.ok) saveEquip(); if (awk.on) renderAwake(); return r; },
        confirm: function () { return openAwakeConfirm(); },
        next: function () { return awakeModalStep(2); },
        back: function () { return awakeModalStep(1); },
        cancel: function () { return awkCloseModal(); },
        run: function () { return doAwakeConfirm(); },
        runDirect: function (skillId, gearIds) { const r = combat.awakenSkill(skillId, gearIds); if (r.ok) { saveProgress(); saveEquip(); saveSkills(); refreshHud(); refreshSkillGrid(); if (awk.on) renderAwake(); } return r; },
      },
      toggleLock: function (id) { const r = combat.toggleEquipLock(id); if (r.ok) { saveEquip(); if (awk.on) renderAwake(); } return r; },
      locks: function () { return Object.assign({}, S.lock); },
      toast: function () { return elShopToast ? elShopToast.textContent : ''; },
      // ⚔️⚡ 버프 즉시 발동 (검증/캡처용) · triggerBuff('batk' | 'bspd' | 'both')
      triggerBuff: function (fam) { const r = combat.triggerPassive(fam || 'both'); refreshHud(); refreshSkillGrid(); return r; },
      buffs: function () {
        const rect = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
        return {
          batk: { on: elChipBatk ? elChipBatk.classList.contains('on') : false, text: elChipBatkTxt ? elChipBatkTxt.textContent : '', sec: elChipBatkSec ? elChipBatkSec.textContent : '', fill: elChipBatkFill ? elChipBatkFill.style.width : '', rect: rect(elChipBatk) },
          bspd: { on: elChipBspd ? elChipBspd.classList.contains('on') : false, text: elChipBspdTxt ? elChipBspdTxt.textContent : '', sec: elChipBspdSec ? elChipBspdSec.textContent : '', fill: elChipBspdFill ? elChipBspdFill.style.width : '', rect: rect(elChipBspd) },
          container: rect(elBuffChips),
        };
      },
      layout: function () {
        const rect = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
        const grid = elS10Grid;
        return {
          body: rect(elSkBody), presets: rect(elSkPresets), load: rect(elS10Load), tools: rect(document.querySelector('.sk-tools')), odds: rect(elSkOdds),
          grid: rect(grid), gridScroll: grid ? { sh: grid.scrollHeight, ch: grid.clientHeight, sw: grid.scrollWidth, cw: grid.clientWidth } : null,
          cards: Array.prototype.slice.call(grid ? grid.querySelectorAll('.s10-card') : []).map(function (c) { const r = c.getBoundingClientRect(); return { fam: c.dataset.family, role: c.dataset.role, l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), cls: c.className }; }),
          loadCells: Array.prototype.slice.call(document.querySelectorAll('#s10Load .s10-lcell')).map(function (c) { const r = c.getBoundingClientRect(); return { id: c.dataset.skill || null, l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), cls: c.className }; }),
          tabs: rect(document.querySelector('.shop-tabs')),
          presetBtns: elSkPre.map(function (b) { const r = b.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), cls: b.className, text: b.innerText.replace(/\s+/g, ' ').trim() }; }),
        };
      },
    },
    setAuto: function (b) { const v = combat.setAuto(b); refreshHud(); return v; },
    // ── 📜 v3.7.2 미니 획득 로그(골드·EXP) 검증 훅 ──
    gainFeed: {
      state: function () {
        const host = document.getElementById('gainFeed');
        const r = host ? host.getBoundingClientRect() : null;
        return {
          rect: r ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) } : null,
          rows: host ? Array.prototype.slice.call(host.children).map(function (c) { const q = c.getBoundingClientRect(); return { kind: c.dataset.kind, val: c.dataset.val, text: c.querySelector('.gf-num').textContent, cls: c.className, rect: { l: Math.round(q.left), t: Math.round(q.top), r: Math.round(q.right), b: Math.round(q.bottom) } }; }) : [],
          pending: { gold: gainPend.gold, exp: gainPend.exp },
        };
      },
      push: function (kind, val) { return !!gainFeedAdd(kind || 'gold', +val || 0); },
      fmt: function (v) { return gainFeedText(v); },
      clear: function () { while (gainFeedRows.length) gainFeedDropRow(gainFeedRows[0]); gainPend.gold = 0; gainPend.exp = 0; return true; },
    },
    // ── ⚡ 배속 (v3.7.2 — 2× 토글 삭제 · 1.25× 상시 고정) 검증/캡처 훅 ──
    speed: {
      mode: function () { return speedMode; },
      set: function (m) { return setSpeedMode(m, { save: true }); },
      toggle: function () { return toggleSpeed(); },
      state: function () {
        return {
          mode: speedMode, fixed: FIXED_SPEED, text: elSpeedTxt ? elSpeedTxt.textContent : '',
          on: !!(elSpeedBtn && elSpeedBtn.classList.contains('on')),
          pressed: elSpeedBtn ? elSpeedBtn.getAttribute('aria-pressed') : null,
          aria: elSpeedBtn ? elSpeedBtn.getAttribute('aria-label') : '',
          btnExists: !!elSpeedBtn,
          stored: lsGet(K.speedMode), tick: SIM_DT, acc: simAcc, ticks: simTicksTotal, time: timeSec,
          visible: !!(elSpeedBtn && elSpeedBtn.offsetParent !== null),
        };
      },
    },
    state: function () { return S; },
    // ── ✨ 별빛 가루 (v2.dust) 검증 훅 ──
    dust: {
      state: function () {
        return { amount: bigN(S.dust), stored: lsGet(K.dust), starter: DUST_STARTER, currency: window.V2Equip3 ? window.V2Equip3.COST_CURRENCY : null,
          unit: (function () { try { return combat.dustBreakdown(1, 0, 1).unit; } catch (e) { return 0; } })(),
          cfg: combat.DUNGEON.dust, hits: (function () { const a = []; for (let k = 1; k <= 12; k++) a.push(combat.dustPhaseHits(k)); return a; })() };
      },
    },
    // ── 🎰 소환 레벨 · 확률표 · 10/30연차 결과 모달 검증/캡처 훅 ──
    gacha: {
      state: function () {
        const st = slvState();
        return { open: gca.open, done: gca.done, skipped: gca.skipped, phase: gca.phase, kind: gca.kind, cat: gca.cat, n: gca.n, cost: gca.cost,
          revealed: gca.revealed, total: gca.cells.length, bestG: gca.bestG, bestIdx: gca.bestIdx,
          promoCount: gca.promoCount, promoPlans: gca.promos.map(function (p) { return p ? p.stages.slice() : null; }),
          promoCells: gca.cells.map(function (c, i) { return { i: i, g: c.dataset.g == null ? null : +c.dataset.g, cls: c.className, badge: c.querySelector('.gc-gr') ? c.querySelector('.gc-gr').textContent : '', aria: c.getAttribute('aria-label') }; }),
          revealedCounts: Object.assign({}, gca.revealedCounts || {}),
          promoRates: PROMO_RATE.slice(),
          finale: { on: !!(elGcFinale && elGcFinale.classList.contains('on')), g: elGcFinale ? +(elGcFinale.dataset.g || 0) : 0,
            circleKey: gca.circleKey, circleImgOk: !!(elGcCircleImg && elGcCircleImg.complete && elGcCircleImg.naturalWidth === 1536),
            circleSrcLen: elGcCircleImg && elGcCircleImg.src ? elGcCircleImg.src.length : 0,
            feature: elGcFeature ? elGcFeature.innerText.replace(/\s+/g, ' ').trim() : '' },
          art: { pack: !!PCK, bgVar: elGachaModal ? (elGachaModal.style.getPropertyValue('--gcbg') || '').length : 0,
            backVar: elGachaModal ? (elGachaModal.style.getPropertyValue('--cardback') || '').length : 0,
            auraCells: gca.cells.filter(function (c) { return (c.style.getPropertyValue('--aura') || '').length > 0; }).length,
            bgImgOk: !!(elGcBg && elGcBg.offsetWidth > 0), bgUrlLen: elGcBg && getComputedStyle(elGcBg).backgroundImage ? getComputedStyle(elGcBg).backgroundImage.length : 0 },
          grades: gca.grades.slice(), results: JSON.parse(JSON.stringify(gca.results || [])),
          gifts: JSON.parse(JSON.stringify(gca.gifts || [])),
          summary: Array.prototype.slice.call(document.querySelectorAll('#gcSummary .gc-chip')).map(function (c) {
            return { g: +c.dataset.g, name: (c.querySelector('i') || {}).textContent || '', n: +((c.querySelector('b') || {}).textContent || 0) };
          }),
          title: elGachaTitle ? elGachaTitle.textContent : '', kicker: elGcKicker ? elGcKicker.textContent : '',
          skipShown: elGcSkip ? !elGcSkip.hidden : false,
          modalCls: elGachaModal ? elGachaModal.className : '', againCls: elGcAgain ? elGcAgain.className : '',
          againTxt: elGcAgainTxt ? elGcAgainTxt.textContent : '', againCost: elGcAgainCost ? elGcAgainCost.textContent : '',
          giftShown: elGcGift ? !elGcGift.hidden : false, giftText: elGcGift ? elGcGift.innerText.replace(/\s+/g, ' ').trim() : '',
          cardRect: (function () { if (!elGcCard) return null; const r = elGcCard.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; })(),
          cellRects: gca.cells.map(function (c) { const r = c.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), g: +c.dataset.g, open: c.classList.contains('open'), cls: c.className }; }),
          openCount: gca.cells.filter(function (c) { return c.classList.contains('open'); }).length,
          newCount: (gca.results || []).filter(function (r) { return r.isNew; }).length,
          docOverflowX: document.documentElement.scrollWidth - window.innerWidth };
      },
      skip: gcSkipNow,
      // 🎰💥 뽑기 전용 빛기둥 + 화면 번쩍 + 획득 배너 검증 훅 (1연차 rvEq/rvSk · 10/30연차 gc)
      fx: function () {
        const rect = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
        const pillarInfo = function (root) {
          const p = root ? root.querySelector('.gb-pillar') : null;
          if (!p) return null;
          const cs = getComputedStyle(p), r = p.getBoundingClientRect();
          return { w: Math.round(r.width), h: Math.round(r.height), cw: Math.round(parseFloat(cs.width)), ch: Math.round(parseFloat(cs.height)), anim: cs.animationName, bg: cs.backgroundImage.slice(0, 220) };
        };
        const stateFor = function (host) {
          if (!host) return null;
          const b = host.querySelector('.rv-burst'), bn = host.querySelector('.rv-banner'), fl = host.querySelector('.rv-burst .gb-flash');
          return { on: !!(b && b.classList.contains('on')), cls: b ? b.className : '', has: !!b, g: +(host.dataset.fxg || 0),
            pillar: pillarInfo(b), stars: b ? b.querySelectorAll('.gb-star').length : 0,
            flash: fl ? { exists: true, anim: getComputedStyle(fl).animationName, bg: getComputedStyle(fl).backgroundImage.slice(0, 160) } : { exists: false, anim: '', bg: '' },
            banner: bn ? { on: bn.classList.contains('on'), text: bn.textContent, g: +(bn.dataset.g || 0), rect: rect(bn), cls: bn.className } : null };
        };
        const gc = elGcBurst ? {
          on: elGcBurst.classList.contains('on'), cls: elGcBurst.className, g: elGachaModal ? +(elGachaModal.dataset.fxg || 0) : 0,
          pillar: pillarInfo(elGcBurst), stars: elGcBurst.querySelectorAll('.gb-star').length,
          bx: elGcBurst.style.getPropertyValue('--bx'), by: elGcBurst.style.getPropertyValue('--by'),
          flash: { on: !!(elGcFlash && elGcFlash.classList.contains('on')), g: elGcFlash ? +(elGcFlash.dataset.g || 0) : 0, anim: elGcFlash ? getComputedStyle(elGcFlash).animationName : '', cls: elGcFlash ? elGcFlash.className : '', bg: elGcFlash ? getComputedStyle(elGcFlash).backgroundImage.slice(0, 160) : '' },
          banner: elGcBanner ? { on: elGcBanner.classList.contains('on'), text: elGcBanner.textContent, g: +(elGcBanner.dataset.g || 0), rect: rect(elGcBanner), cls: elGcBanner.className } : null,
          count: gachaFx.gc.count, byGrade: Object.assign({}, gachaFx.gc.byGrade), last: gachaFx.gc.last, history: gachaFx.gc.history.slice(),
        } : null;
        return { gc: gc, rvEq: stateFor(elEqReveal), rvSk: stateFor(elSkReveal), rv: { count: gachaFx.rv.count, byGrade: Object.assign({}, gachaFx.rv.byGrade), last: gachaFx.rv.last, history: gachaFx.rv.history.slice() },
          table: Object.keys(GACHA_FX).map(function (k) { return { g: +k, key: GACHA_FX[k].key, name: GACHA_FX[k].name, banner: GACHA_FX[k].banner, flash: GACHA_FX[k].flash, dur: GACHA_FX[k].dur, col: GACHA_FX[k].col }; }),
          docOverflowX: document.documentElement.scrollWidth - window.innerWidth };
      },
      plan: function (g) { return promoMakePlan(g | 0); },   // 검증용 — 실제 등급(0-based) 승격 계획 미리보기
      endFinale: gcEndFinale,
      again: function () { if (elGcAgain) elGcAgain.click(); },
      ok: function () { if (elGcOk) elGcOk.click(); },
      close: closeGacha,
      // 캡처 전용 — 상태를 건드리지 않고 모달만 연다 (시트·GIF 용 등급별 글로우/보너스 프리뷰)
      preview: function (kind, results, opts) {
        opts = opts || {};
        openGacha(kind === 'skill' ? 'skill' : 'equip', results, { cat: opts.cat || eqCat, gifts: opts.gifts || [], cost: opts.cost == null ? (results && results.length >= 30 ? 90 : 35) : opts.cost, n: results ? results.length : 0 });
        return gca.n;
      },
    },
    // ── 📺 ▶ 무료 소환 (v2.adFreePull) 검증 훅 ──
    adFree: {
      state: function () {
        const st = adFreeState();
        return { date: st.date, today: st.today, used: st.used, max: st.max, left: st.left,
          stored: (function () { try { return localStorage.getItem(K.adFreePull); } catch (e) { return null; } })(),
          btns: SUMMON_KINDS.map(function (k) { const b = adFreeBtns[k.cat]; return b ? { kind: k.cat, text: b.innerText.replace(/\s+/g, ' ').trim(), can: b.classList.contains('can'), free: b.classList.contains('free'), disabled: !!b.disabled, aria: b.getAttribute('aria-label') } : null; }) };
      },
      pull: function (kind) { return doAdFreePull(kind || 'weapon'); },
      set: function (date, used) { adFreePull = { date: date || adFreeToday(), used: Math.max(0, used | 0) }; saveAdFree(); refreshAdFreeBtns(); refreshHud(); return adFreeState(); },
    },
    // ── ⏱ 스테이지 보스 30.0초 제한 · ⚔ [보스 도전] 검증 훅 ──
    boss: {
      state: function () {
        const m = S.monster;
        return { stage: S.stage, isBossStage: window.V2Combat.isBossStage(S.stage), gate: S.bossGate ? { stage: S.bossGate.stage, from: S.bossGate.from } : null,
          retry: elBossRetry ? { hidden: !!elBossRetry.hidden, text: elBossRetry.innerText.replace(/\s+/g, ' ').trim(), stage: elBossRetryStage ? elBossRetryStage.textContent : '', rect: rcOf(elBossRetry) } : null,
          timer: elBossTimer ? { hidden: !!elBossTimer.hidden, txt: elBossTimerTxt ? elBossTimerTxt.textContent : '', cls: elBossTimer.className, aria: elBossTimer.getAttribute('aria-label'), rect: rcOf(elBossTimer) } : null,
          mon: m ? { id: m.id, name: m.name, boss: !!m.boss, timed: !!m.bossTimed, bossT: m.bossT == null ? null : +(+m.bossT).toFixed(3), total: m.bossTTotal || null,
            ap: m.ap ? { on: !!m.ap.on, t: +m.ap.t.toFixed(3) } : null, hp: Math.round(m.hp), maxHp: m.maxHp } : null,
          hudOn: !!(elBoss && elBoss.classList.contains('on')), cfg: window.V2Combat.CFG.BOSS_TIME_LIMIT,
          banner: elBanner ? elBanner.textContent : '', bannerOn: elBanner ? elBanner.classList.contains('show') : false };
      },
      retry: function () { return combat.bossRetry(); },
      clickRetry: function () { if (elBossRetry) elBossRetry.click(); },
    },
    // ── 💀 영웅 사망(ZIP(23) 6프레임) · 그전 스테이지 풀피 복귀 검증 훅 ──
    death: {
      state: function () {
        return { dead: S.dead ? { on: !!S.dead.on, t: +S.dead.t.toFixed(3), dur: S.dead.dur, stage: S.dead.stage, boss: !!S.dead.boss,
            where: S.dead.where || 'main', kind: S.dead.kind || null, tier: S.dead.tier == null ? null : S.dead.tier } : null,
          heroHp: +(+(S.heroHp || 0)).toFixed(2), heroMaxHp: S.heroMaxHp || 0,
          veilOn: !!(elDeathVeil && elDeathVeil.classList.contains('on')),
          banner: elBanner ? elBanner.textContent : '', bannerOn: elBanner ? elBanner.classList.contains('show') : false,
          renderer: renderer.heroDeathInfo ? renderer.heroDeathInfo() : null, cfg: window.V2Combat.CFG.HERO_DEATH };
      },
      setHp: function (hp) { S.heroHp = Math.max(0, +hp || 0); S.heroInvulnT = 0; refreshHud(); return S.heroHp; },
    },
    // ── 🤕💨 ZIP(26) 영웅 강한 피격 모션 4F(hurt_1 → hurt_2) + 뒤로 넉백 검증 훅 ──
    hurt: {
      state: function () {
        return { anim: S.heroHurtAnim ? { on: !!S.heroHurtAnim.on, t: +(+S.heroHurtAnim.t).toFixed(3), dur: S.heroHurtAnim.dur, kind: S.heroHurtAnim.kind || null,
            dmg: S.heroHurtAnim.dmg || 0, frac: S.heroHurtAnim.frac || 0 } : null,
          cd: +(+(S.heroHurtCd || 0)).toFixed(3), heroHurtT: +(+(S.heroHurtT || 0)).toFixed(3), hkx: +(+(S.heroHkx || 0)).toFixed(2), hkv: +(+(S.heroHkv || 0)).toFixed(2),
          heroHitCount: S.heroHitCount || 0, heroLastDmg: S.heroLastDmg || 0, heroLastBoss: !!S.heroLastBoss, heroLastAbsorbed: S.heroLastAbsorbed || 0,
          shieldHp: Math.round(S.shieldHp || 0), heroHp: Math.round(S.heroHp || 0), heroMaxHp: S.heroMaxHp || 0,
          renderer: renderer.heroHurtInfo ? renderer.heroHurtInfo() : null, cfg: window.V2Combat.CFG.HERO_HURT };
      },
      // 검증/캡처용 — 피격 모션을 직접 켜 본다 (t: 경과 초 · flash: 흰 번쩍 남은 시간) · 실제 발동은 enemyStrike 가 한다
      force: function (gender, t, kind, flash) {
        if (gender) combat.setGender(gender === 'female' ? 'female' : 'male');
        S.heroHurtAnim = { on: true, t: Math.max(0, +t || 0), dur: window.V2Combat.CFG.HERO_HURT.dur, kind: kind || 'boss', dmg: 1, frac: 10 };
        S.heroHurtT = flash == null ? 0 : Math.max(0, +flash); refreshHud(); return true;
      },
      clear: function () { S.heroHurtAnim = null; S.heroHurtCd = 0; S.heroHurtT = 0; S.heroHkx = 0; S.heroHkv = 0; refreshHud(); return true; },
    },
    // ── 🎰💥 필드 장비 드랍 검증 훅 ──
    drops: {
      config: function () { return JSON.parse(JSON.stringify(window.V2Combat.CFG.FIELD_DROP)); },
      state: function () {
        return { renderer: renderer.dropInfo ? renderer.dropInfo() : null,
          toast: elDropToast ? { on: elDropToast.classList.contains('on'), text: elDropToast.innerText.replace(/\s+/g, ' ').trim(), cls: elDropToast.className } : null,
          flashOn: false,   // 🎰💥 2026-12-27: 사냥 드랍 화면 번쩍 제거 (#dropFlash DOM 삭제 · 뽑기 전용으로 이동)
          dropFlashEl: !!document.getElementById('dropFlash'),
          dropBannerCss: (function () { try { for (let i = 0; i < document.styleSheets.length; i++) { const rs = document.styleSheets[i].cssRules; for (let j = 0; j < rs.length; j++) { if (rs[j].selectorText && rs[j].selectorText.indexOf('#stageBanner.drop') >= 0) return true; } } } catch (e) {} return false; })(),
          banner: elBanner ? elBanner.textContent : '', bannerOn: elBanner ? elBanner.classList.contains('show') : false,
          bannerDrop: elBanner ? elBanner.classList.contains('drop') : false };
      },
      force: function (grade, cat, stage, isBoss) { return combat.forceFieldDrop(grade, cat, stage, isBoss); },
      roll: function (isBoss) { return combat.fieldDropRoll(isBoss); },
    },
    summonLv: {
      // 🆕 2026-12-30 v2.1 — 4풀 분리 검증 훅: pool 인자 생략 시 현재 고른 풀(sumPool). 풀마다 count/lv/gift/키가 따로
      pools: function () { return SUMMON_POOLS.slice(); },
      setPool: function (pool) { return setSumPool(pool); },
      state: function (pool) {
        const p = (SUMMON_POOLS.indexOf(pool) >= 0) ? pool : sumPool;
        const st = slvState(p);
        const ls = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
        const all = {};
        for (let i = 0; i < SUMMON_POOLS.length; i++) {
          const q = SUMMON_POOLS[i], qs = slvState(q);
          all[q] = { lv: qs.lv, count: qs.count, cur: qs.cur, need: qs.need, text: qs.text, got: Object.keys(SUM[q].gift).filter(function (k) { return +k >= 2; }).map(Number).sort(),
            keys: { count: ls(K['summonCount_' + q]), lv: ls(K['summonLv_' + q]), gift: ls(K['summonGift_' + q]) } };
        }
        return Object.assign(st, { pool: p, activePool: sumPool, rates: SLV.ratesFor(st.lv).slice(), skillRates: SLV.ratesFor(st.lv, 'skill').slice(),
          table: SLV.RATES, skillTable: SLV.SKILL_RATES, need: SLV.NEED, tier: SLV.TIER_RATES,
          gift: SLV.GIFT, got: Object.assign({}, SUM[p].gift), pools: all,
          // ✨ 소환 서브탭 상단(#smSlvNum/#smSlvFill/#smSlvCnt) · 풀 탭 4개(#sumPools) · 확률표 버튼 #smOddsBtn
          // 🛒 v3.7.1 — 카드 4장의 레벨·게이지가 곧 소환 Lv. 표시 (공용 바·풀 탭 없음)
          bar: (function () {
            const kindOf = { weapon: 'weapon', armor: 'armor', accessory: 'ring', skill: 'skill' }[p];
            const c = document.querySelector('#sumCards .sum-card[data-kind="' + kindOf + '"]');
            const nx = sumNextInfo(p);
            return { pool: p, poolName: POOL_LABEL[p], num: c ? ((c.querySelector('.sum-glv') || {}).textContent || '').replace('Lv.', '') : '', lv: c ? ((c.querySelector('.sum-glv') || {}).textContent || '') : '',
              cnt: c ? ((c.querySelector('.sum-cnt') || {}).textContent || '') : '', fill: c ? ((((c.querySelector('.sum-bar i') || {}).style || {}).width) || '') : '',
              text: c ? ((c.querySelector('.sum-gage') || {}).innerText || '').replace(/\s+/g, ' ').trim() : '', next: nx.text, ratesLine: oddsNoticeText(p),
              oddsBtn: c ? ((c.querySelector('.sum-p') || {}).textContent || '').replace(/\s+/g, ' ').trim() : '', tag: POOL_LABEL[p] };
          })(),
          tabs: SUMMON_POOLS.map(function (q) { const kindOf = { weapon: 'weapon', armor: 'armor', accessory: 'ring', skill: 'skill' }[q]; const c = document.querySelector('#sumCards .sum-card[data-kind="' + kindOf + '"]'); return { pool: q, lv: SUM[q].lv, on: true, text: c ? ((c.querySelector('.sum-title') || {}).textContent || '') : '', aria: c ? c.getAttribute('aria-label') : '' }; }),
          keys: all[p].keys, legacyKeys: { count: ls(K.summonCount), lv: ls(K.summonLv), gift: ls(K.summonGift) } });
      },
      setCount: function (n, pool) { const p = (SUMMON_POOLS.indexOf(pool) >= 0) ? pool : sumPool; SUM[p].count = Math.max(0, n | 0); SUM[p].lv = Math.min(SLV.MAX_LV, Math.max(1, SLV.levelOf(SUM[p].count))); slvSig = ''; slvSave(p); refreshSummonLv(true); refreshHud(); return slvState(p); },
      reset: function (pool) { const p = (SUMMON_POOLS.indexOf(pool) >= 0) ? pool : sumPool; SUM[p].count = 0; SUM[p].lv = 1; SUM[p].gift = {}; slvSig = ''; slvSave(p); refreshSummonLv(true); refreshHud(); return slvState(p); },
      resetAll: function () { for (let i = 0; i < SUMMON_POOLS.length; i++) { const p = SUMMON_POOLS[i]; SUM[p].count = 0; SUM[p].lv = 1; SUM[p].gift = {}; slvSave(p); } slvSig = ''; refreshSummonLv(true); refreshHud(); return slvState(); },
      add: function (n, kind) { const g = addSummonCount(n || 1, kind || 'weapon'); refreshHud(); if (kind === 'skill') refreshSkillGrid(); else refreshEq(); const p = poolOfKind(kind || 'weapon'); return { gifts: g, pool: p, lv: SUM[p].lv, count: SUM[p].count }; },
      openOdds: openOdds, closeOdds: closeOdds, setOddsTab: function (t) { soTab = t === 'skill' ? 'skill' : 'equip'; buildOdds(); return soTab; },
      openOdds: openOdds, closeOdds: closeOdds,
      oddsState: function () {
        return { open: so.open,
          rows: Array.prototype.slice.call(document.querySelectorAll('#soBody tbody tr')).map(function (tr) { return { text: tr.innerText.replace(/\s+/g, ' ').trim(), cur: tr.classList.contains('cur'), past: tr.classList.contains('past') }; }),
          now: (document.querySelector('#soBody .so-now') || {}).innerText ? document.querySelector('#soBody .so-now').innerText.replace(/\s+/g, ' ').trim() : '',
          gifts: Array.prototype.slice.call(document.querySelectorAll('#soBody .so-gifts li')).map(function (li) { return { text: li.innerText.replace(/\s+/g, ' ').trim(), got: li.classList.contains('got') }; }),
          scroll: (function () { const b = elSoBody; return b ? { h: b.clientHeight, sh: b.scrollHeight } : null; })(),
          tab: (function () { const b = document.querySelector('#soBody .so-tab.on'); return b ? b.getAttribute('data-so-tab') : null; })(),
          sub: (function () { const b = document.getElementById('soSub'); return b ? b.textContent : ''; })(),
          indiv: (function () { const b = document.querySelector('#soBody .so-indiv'); return b ? b.innerText.replace(/\s+/g, ' ').trim() : ''; })(),
          notes: Array.prototype.slice.call(document.querySelectorAll('#soBody .so-note')).map(function (n) { return n.innerText.replace(/\s+/g, ' ').trim(); }),
          docOverflowX: document.documentElement.scrollWidth - window.innerWidth };
      },
    },
    // ── 🏰 일일 던전 4종 검증/캡처 훅 (v3.6 — 허브 · 테마 입장 화면 · 무제한 층수 · 성소 레이드) ──
    dungeons: {
      config: function () { return JSON.parse(JSON.stringify(combat.DUNGEON)); },
      today: function () { return kstTodayStr(); },
      state: function () {
        const D = S.dungeon;
        return {
          tab: document.body.dataset.tab, inDungeon: !!(D && D.on), kind: D ? D.kind : null, running: D ? combat.dungeonState() : null,
          date: dg.date, today: kstTodayStr(), keys: Object.assign({}, dg.keys), best: Object.assign({}, dg.best),
          bestFloor: Object.assign({}, dg.bestFloor), selFloor: Object.assign({}, dg.selFloor), bestDmg: Object.assign({}, dg.bestDmg), stored: lsGet(K.dungeon),
          resultOpen: dgResultOpen, uiPause: uiPause, bodyClass: document.body.className, bodyDungeon: document.body.dataset.dungeon || null,
          modalOpen: dgnModalOpenNow(), screen: dgnScreen, entryKind: dgnEntryKind, storyOpen: dgStoryOn, modal: this.modalState(), btn: this.btnState(),
          themeOverride: S.themeOverride == null ? null : S.themeOverride, bodyTheme: document.body.dataset.theme || null,
          hudVisible: !!(elDgh && getComputedStyle(elDgh).display !== 'none'), hudText: elDgh ? elDgh.innerText.replace(/\s+/g, ' ').trim() : '',
          hudTitle: elDghTitle ? elDghTitle.textContent : '', hudStage: elDghStage ? elDghStage.textContent : '',
          hudAria: elDgh ? elDgh.getAttribute('aria-hidden') : null, hudRect: rcOf(elDgh), fill: elDghFill ? elDghFill.style.width : '',
          hudSubHidden: elDghSub ? elDghSub.hidden : null, hudSub: elDghSub ? elDghSub.textContent : '',
          dustIcons: (function () { const im = document.querySelector('#dgRaidBox img.dust-bottle, #dghIco img.dust-bottle, #dgResIco img.dust-bottle'); return im ? { loaded: !!(im.getAttribute('src') && im.complete && im.naturalWidth > 0) } : null; })(),
          dust: bigN(S.dust), dustStored: lsGet(K.dust), gems: +S.gems, gold: String(S.gold),
          adReady: !!window.V2AD.ready, toast: elShopToast ? elShopToast.textContent : '', toastOn: elShopToast ? elShopToast.classList.contains('on') : false,
          timeText: elDghTime ? elDghTime.textContent : '',
          result: dgLastRes,
          resultDom: {
            open: dgResultOpen, title: elDgResTitle ? elDgResTitle.textContent : '', sub: elDgResSub ? elDgResSub.textContent : '',
            badge: elDgResBadge ? elDgResBadge.textContent : '', record: elDgResRecord && !elDgResRecord.hidden ? elDgResRecord.textContent : '',
            rewards: elDgResRewards ? elDgResRewards.innerText.replace(/\s+/g, ' ').trim() : '',
            dustBreak: elDgResRewards && elDgResRewards.querySelector('.dgr-dustbreak') ? elDgResRewards.querySelector('.dgr-dustbreak').textContent : '',
            okText: elDgResOk ? elDgResOk.textContent : '',
            cardCls: elDgResCard ? elDgResCard.className : '', rect: rcOf(elDgResCard),
            overflowX: elDgResCard ? elDgResCard.scrollWidth - elDgResCard.clientWidth : null,
          },
        };
      },
      list: function () { return JSON.parse(JSON.stringify({ date: dg.date, keys: dg.keys, best: dg.best, bestFloor: dg.bestFloor, selFloor: dg.selFloor, bestDmg: dg.bestDmg })); },
      openModal: function (opts) { return openDungeonModal(opts); },
      closeModal: function () { return closeDungeonModal(true); },
      openEntry: function (kind) { return openDungeonEntry(kind); },
      back: function () { return showHub(); },
      story: function (open) { if (open === true) openStory(); else if (open === false) closeStory(true); return { open: dgStoryOn, text: elDgStory ? elDgStory.innerText.replace(/\s+/g, ' ').trim() : '', hidden: elDgStory ? !!elDgStory.hidden : null, rect: rcOf(elDgStory ? elDgStory.querySelector('.dg-story-card') : null), items: Array.prototype.slice.call(document.querySelectorAll('#dgStoryList li')).map(function (li) { return li.innerText.replace(/\s+/g, ' ').trim(); }) }; },
      stepFloor: function (d) { return dgnStepFloor(d); },
      setFloor: function (kind, f) { const fk = DGN_FLOOR_KEY[kind]; if (!fk) return 0; const mx = dgnFloorMax(kind); let v = f | 0; if (v < 1) v = 1; if (v > mx) v = mx; dg.selFloor[fk] = v; dgEntrySig = ''; refreshEntry(true); dg.date = kstTodayStr(); saveDungeon(); return v; },
      floors: function () { return JSON.parse(JSON.stringify({ bestFloor: dg.bestFloor, selFloor: dg.selFloor, bestDmg: dg.bestDmg, maxFloor: { gold: dgnFloorMax('gold'), mine: dgnFloorMax('gem'), boss: dgnFloorMax('boss') } })); },
      hubState: function () {
        const stage = document.getElementById('dgHubStage');
        return { open: dgnModalOpenNow() && dgnScreen === 'hub', hidden: elDgHub ? !!elDgHub.hidden : null, title: elDgnTitle ? elDgnTitle.textContent : '', hint: document.getElementById('dgHubHint') ? document.getElementById('dgHubHint').textContent : '',
          stageRect: rcOf(stage), img: (function () { const im = document.querySelector('.dg-hub-bg'); return im ? { loaded: !!(im.complete && im.naturalWidth > 0), nat: [im.naturalWidth, im.naturalHeight], rect: rcOf(im), src: im.getAttribute('src') } : null; })(),
          plaza: (function () { const p = document.querySelector('.hub-plaza'); return p ? { text: p.textContent, rect: rcOf(p) } : null; })(),
          quadrants: dgHubQs.map(function (b) { const lb = b.querySelector('.hub-lb'); return { kind: b.dataset.kind, rect: rcOf(b), cls: b.className, aria: b.getAttribute('aria-label'), name: b.querySelector('.hub-name') ? b.querySelector('.hub-name').textContent : '', sub: b.querySelector('.hub-sub') ? b.querySelector('.hub-sub').textContent : '', lbRect: rcOf(lb), nameRect: rcOf(b.querySelector('.hub-name')), subRect: rcOf(b.querySelector('.hub-sub')) }; }),
          storyBtn: rcOf(elDgStoryBtn), closeBtn: rcOf(elDgnmClose), titleRect: rcOf(elDgnTitle),
          docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, vw: innerWidth, vh: innerHeight };
      },
      entryState: function () {
        const isDust = dgnEntryKind === 'dust';
        return { shown: dgnModalOpenNow() && dgnScreen === 'entry' && elDgEntry && !elDgEntry.hidden, kind: dgnEntryKind, dataKind: elDgEntry ? elDgEntry.dataset.kind : null, dataFloor: elDgEntry ? (elDgEntry.dataset.floor || null) : null,
          rect: rcOf(elDgEntry), bg: (function () { const im = elDgEntryBg; return im ? { loaded: !!(im.complete && im.naturalWidth > 0), nat: [im.naturalWidth, im.naturalHeight], rect: rcOf(im), src: im.getAttribute('src') } : null; })(),
          back: { text: elDgBack ? elDgBack.innerText.replace(/\s+/g, ' ').trim() : '', rect: rcOf(elDgBack) }, keys: elDgEntryKeys ? elDgEntryKeys.textContent : '', keysRect: rcOf(elDgEntryKeys), keysBorder: elDgEntryKeys ? getComputedStyle(elDgEntryKeys).borderTopColor : '',
          title: elDgEntryTitle ? elDgEntryTitle.textContent : '', titleRect: rcOf(elDgEntryTitle), titleColor: elDgEntryTitle ? getComputedStyle(elDgEntryTitle).color : '', titleFont: elDgEntryTitle ? getComputedStyle(elDgEntryTitle).fontFamily : '',
          titleCount: document.querySelectorAll('#dgEntry .dg-entry-title').length, topFloorText: (function () { const h = document.querySelector('#dgEntry .dg-entry-head'); return h ? h.innerText.replace(/\s+/g, ' ').trim() : ''; })(),
          badgeShown: !!(elDgRaidBadge && !elDgRaidBadge.hidden), badgeText: elDgRaidBadge ? elDgRaidBadge.textContent : '', badgeRect: rcOf(elDgRaidBadge),
          floorShown: !!(elDgFloorBox && !elDgFloorBox.hidden), reward: elDgReward ? elDgReward.textContent : '', rewardRect: rcOf(elDgReward),
          floorNum: elDgFloorNum ? elDgFloorNum.textContent : '', floorRect: rcOf(elDgFloorNum), floorBoxRect: rcOf(document.querySelector('#dgEntry .dg-floor')),
          prevOff: !!(elDgFloorPrev && elDgFloorPrev.classList.contains('off')), nextOff: !!(elDgFloorNext && elDgFloorNext.classList.contains('off')), prevRect: rcOf(elDgFloorPrev), nextRect: rcOf(elDgFloorNext),
          raidShown: !!(elDgRaidBox && !elDgRaidBox.hidden), raidBest: elDgRaidBest ? elDgRaidBest.textContent : '', raidRows: Array.prototype.slice.call(document.querySelectorAll('#dgRaidBox .dg-raid-row')).map(function (r) { return r.innerText.replace(/\s+/g, ' ').trim(); }), raidRect: rcOf(elDgRaidBox),
          sweepText: elDgSweep ? elDgSweep.textContent : '', sweepOff: !!(elDgSweep && elDgSweep.classList.contains('off')), sweepRect: rcOf(elDgSweep),
          goText: elDgGo ? elDgGo.textContent : '', goOff: !!(elDgGo && elDgGo.classList.contains('off')), goRect: rcOf(elDgGo), goBg: elDgGo ? getComputedStyle(elDgGo).backgroundColor : '',
          entryText: elDgEntry ? elDgEntry.innerText.replace(/\s+/g, ' ').trim() : '',
          floorVisible: (function () { return Array.prototype.slice.call(document.querySelectorAll('#dgEntry *')).filter(function (e) { return e.offsetParent !== null && /\/\s*\d+\s*층|권장|예상 보상/.test(e.textContent || ''); }).map(function (e) { return e.textContent.trim(); }).slice(0, 5); })(),
          docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, vw: innerWidth, vh: innerHeight };
      },
      modalState: function () {
        return { open: dgnModalOpenNow(), screen: dgnScreen, entryKind: dgnEntryKind, story: dgStoryOn, cls: elDgnModal ? elDgnModal.className : null, aria: elDgnModal ? elDgnModal.getAttribute('aria-hidden') : null,
          display: elDgnModal ? getComputedStyle(elDgnModal).display : null, bodyCls: document.body.className,
          rect: rcOf(elDgnModal), hubRect: rcOf(elDgHub), entryRect: rcOf(elDgEntry),
          title: elDgnTitle ? elDgnTitle.textContent : '', titleTag: elDgnTitle ? elDgnTitle.tagName : null, closeRect: rcOf(elDgnmClose),
          docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, vw: innerWidth, vh: innerHeight };
      },
      btnState: function () {
        const r = elDgnBtn ? elDgnBtn.getBoundingClientRect() : null;
        const cs = elDgnBtn ? getComputedStyle(elDgnBtn) : null;
        return { exists: !!elDgnBtn, shown: !!(elDgnBtn && r.width >= 2 && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0),
          rect: rcOf(elDgnBtn), badgeHidden: elDgnBtnBadge ? !!elDgnBtnBadge.hidden : null, badgeText: elDgnBtnBadge ? elDgnBtnBadge.textContent : null,
          badgeRect: rcOf(elDgnBtnBadge), aria: elDgnBtn ? elDgnBtn.getAttribute('aria-label') : '', has: !!(elDgnBtn && elDgnBtn.classList.contains('has')),
          keys: dgnFreeKeys(), keysList: Object.assign({}, dg.keys), label: elDgnBtn ? elDgnBtn.innerText.replace(/\s+/g, ' ').trim() : '' };
      },
      enter: function (kind, opts) { return enterDungeonFromUi(kind, opts); },
      quit: function () { return quitDungeon(); },
      sweep: function (kind) { return sweepDungeon(kind); },
      ad: function (kind) { return adDungeon(kind); },
      closeResult: function () { return closeDungeonResult(true); },
      reward: function (kind, perf) { return combat.dungeonReward(kind, perf); },
      // 층수 밸런스 표 — [1,3,5,10,20] 층의 1회 클리어 보상 · 적 체력 배수
      balance: function (floors) {
        const list = floors || [1, 3, 5, 10, 20];
        const F = combat.DUNGEON.floor;
        return list.map(function (f) {
          const g = combat.dungeonReward('gold', { kills: F.quota, floor: f });
          const m = combat.dungeonReward('gem', { stages: F.gemClear, floor: f });
          const b = combat.dungeonReward('boss', { lv: F.bossClear, floor: f });
          const g1 = combat.dungeonReward('gold', { kills: 1, floor: f });
          return { floor: f, goldReward: g.gold, goldHp: Math.pow(F.goldHp, f - 1), goldPerKill: g1.gold, mineGems: m.gems, mineHp: Math.pow(F.gemHp, f - 1), bossGems: b.gems, bossHp: Math.pow(F.gemHp, f - 1) };
        });
      },
      // 검증용 — 렌더 없이 simAdvance 고정 1/60 틱을 빠르게 소화 (실제 전투 로직·이벤트·정산 100% 동일 · 결과 팝업이 뜨면 중단)
      fast: function (seconds) {
        const n = Math.max(1, Math.round(seconds / (1 / 60)));
        let ran = 0;
        for (let i = 0; i < n; i++) { simAdvance(1 / 60); ran++; if (dgResultOpen) break; }
        refreshHud();
        return { ticks: ran, resultOpen: dgResultOpen };
      },
      // 검증용 — KST 날짜를 바꿔 자정 리셋을 실측 (null 로 되돌리기 · 다음 보장에서 ensureDungeonDay 실행)
      setDate: function (s) { dgDateOverride = s || null; return ensureDungeonDay(); },
      checkDay: function () { return ensureDungeonDay(); },
      layout: function () {
        const tabs = Array.prototype.slice.call(document.querySelectorAll('.shop-tab')).map(function (b) { const r = b.getBoundingClientRect(); return { id: b.id, text: b.textContent.replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width * 10) / 10, on: b.classList.contains('on') }; });
        return { w: innerWidth, h: innerHeight, tabs: tabs, tabsRect: rcOf(document.querySelector('.shop-tabs')), hud: rcOf(elDgh), bossHud: rcOf(elBoss), story: rcOf(elStoryBtn), hudTop: rcOf(document.getElementById('hud')),
          skillBar: rcOf(elSkillBar), dgnBtn: rcOf(elDgnBtn), modalOpen: dgnModalOpenNow(), tabsCount: tabs.length, hub: rcOf(elDgHub), entry: rcOf(elDgEntry),
          docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      },
    },
    // ── 👑✨ 승급(전직) 10티어 검증/캡처 훅 (PREVIEW 2026-12-25) ──
    promotion: {
      config: function () {
        return { dur: PR.dur, tiers: PR.tiers.map(function (t, i) {
          return { tier: i, name: t.name, mul: t.mul, stage: t.stage, refStage: t.stage, gems: t.gems, hpMul: t.hpMul,
                   bossId: window.V2Combat.promoBossId(i), bossHp: window.V2Combat.promoBossHp(i),
                   recCp: promoRecCp(i) };   // promo-open: stage는 보스 HP·테마 기준값 (해금 조건 아님)
        }) };
      },
      state: function () {
        const D = S.promo, cur = promoTierAt(S.promoTier), nx = promoNextInfo(), st = combat.stats();
        return {
          tier: S.promoTier, name: cur.name, mul: cur.mul, next: nx, locked: false, canChallenge: !!nx, stage: S.stage,
          atk: st.atk, maxHp: st.maxHp, promoMul: st.promoMul, promoName: st.promoName, critMult: st.critMult, buffAtk: st.buffAtk,
          inPromo: !!(D && D.on), running: D ? combat.promoState() : null,
          resultOpen: promoResultOpen, uiPause: uiPause, result: promoLastRes ? JSON.parse(JSON.stringify(promoLastRes)) : null,
          stored: lsGet(K.promoTier), tab: document.body.dataset.tab, gems: S.gems,
          bodyClass: document.body.className, bodyDungeon: document.body.dataset.dungeon || null,
          themeOverride: S.themeOverride == null ? null : S.themeOverride, bodyTheme: document.body.dataset.theme || null,
          card: { hidden: !!(elPromoCard && elPromoCard.hidden), state: elPromoCard ? elPromoCard.dataset.state : null,
            badge: elPromoBadge ? elPromoBadge.innerText.replace(/\s+/g, ' ').trim() : '', tierName: elPromoTierName ? elPromoTierName.textContent : '',
            mul: elPromoTierMul ? elPromoTierMul.textContent : '', cur: elPromoCur ? elPromoCur.textContent : '',
            next: elPromoNext ? elPromoNext.innerText.replace(/\s+/g, ' ').trim() : '', reward: elPromoReward ? elPromoReward.textContent : '',
            go: elPromoGo ? elPromoGo.textContent : '', goCls: elPromoGo ? elPromoGo.className : '',
            goOff: elPromoGo ? (elPromoGo.getAttribute('aria-disabled') === 'true') : null, goAria: elPromoGo ? elPromoGo.getAttribute('aria-label') : '', rect: rcOf(elPromoCard) },
          fight: { hidden: !!(elPromoFight && elPromoFight.hidden), title: elPromoFTitle ? elPromoFTitle.textContent : '', sub: elPromoFSub ? elPromoFSub.textContent : '', mul: elPromoFMul ? elPromoFMul.textContent : '', rect: rcOf(elPromoFight) },
          hud: { visible: !!(elDgh && getComputedStyle(elDgh).display !== 'none'), kind: elDgh ? (elDgh.dataset.kind || '') : '', title: elDghTitle ? elDghTitle.textContent : '',
            stage: elDghStage ? elDghStage.textContent : '', time: elDghTime ? elDghTime.textContent : '', fill: elDghFill ? elDghFill.style.width : '', rect: rcOf(elDgh) },
          bossHud: { rect: rcOf(elBoss), on: elBoss ? elBoss.classList.contains('on') : false, name: elBossName ? elBossName.textContent : '', pct: elBossFill ? elBossFill.style.width : '' },
          resultDom: { open: promoResultOpen, badge: elPromoResBadge ? elPromoResBadge.textContent : '', from: elPromoResFrom ? elPromoResFrom.textContent : '',
            arrowShown: elPromoResArrow ? !elPromoResArrow.hidden : false, to: elPromoResTo ? elPromoResTo.textContent : '',
            mul: elPromoResMul && !elPromoResMul.hidden ? elPromoResMul.textContent : '', sub: elPromoResSub ? elPromoResSub.textContent : '',
            gain: elPromoResGain && !elPromoResGain.hidden ? elPromoResGain.textContent : '', note: elPromoResNote ? elPromoResNote.textContent : '',
            againShown: elPromoResAgain ? !elPromoResAgain.hidden : false, okText: elPromoResOk ? elPromoResOk.textContent : '',
            cardRect: rcOf(elPromoResCard), overflowX: elPromoResCard ? elPromoResCard.scrollWidth - elPromoResCard.clientWidth : null, cls: elPromoResCard ? elPromoResCard.className : '' },
          spDot: elSpDot ? !elSpDot.hidden : null, docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          toast: elShopToast ? elShopToast.textContent : '', toastOn: elShopToast ? elShopToast.classList.contains('on') : false,
        };
      },
      enter: function (tier) { return enterPromotionFromUi(tier); },
      // 🆕 PREVIEW 2026-12-26 — 성장 서브탭 [스탯 | 전직] · 전직 10티어 목록 검증 훅
      sub: function (v) { if (v) setSpSub(v); return spSub; },
      tierList: function () {
        const list = elPromoTierList;
        const rows = list ? Array.prototype.slice.call(list.querySelectorAll('.pt-row')).map(function (r) {
          const im = r.querySelector('img.pt-emblem'); const g = r.querySelector('.pt-go');
          return { tier: +r.dataset.tier, state: r.dataset.state, cls: r.className,
            name: (r.querySelector('.pt-name') || {}).textContent || '', mul: (r.querySelector('.pt-mul') || {}).textContent || '',
            no: (r.querySelector('.pt-no') || {}).textContent || '', need: (r.querySelector('.pt-need') || {}).textContent || '',
            reward: (r.querySelector('.pt-reward') || {}).textContent || '', stateText: (r.querySelector('.pt-st') || {}).textContent || '',
            btn: g ? { text: g.textContent.replace(/\s+/g, ' ').trim(), aria: g.getAttribute('aria-label'), can: g.classList.contains('can'), off: g.classList.contains('off'), ariaDisabled: g.getAttribute('aria-disabled'), rect: rcOf(g) } : null,
            emblem: im ? { ok: !!(im.complete && im.naturalWidth === 64 && im.naturalHeight === 64), nat: [im.naturalWidth, im.naturalHeight], srcLen: (im.getAttribute('src') || '').length, rect: rcOf(im) } : null,
            rect: rcOf(r), text: r.innerText.replace(/\s+/g, ' ').trim() };
        }) : [];
        return { sub: spSub, statShown: elSpStatPane ? !elSpStatPane.hidden : null, promoShown: elSpPromoPane ? !elSpPromoPane.hidden : null,
          grid: rcOf(list), gridScroll: list ? { sh: list.scrollHeight, ch: list.clientHeight, sw: list.scrollWidth, cw: list.clientWidth } : null,
          rows: rows, count: rows.length,
          subTabs: elSpSubtabs ? { rect: rcOf(elSpSubtabs), stat: rcOf(elSpSubStat), promo: rcOf(elSpSubPromo), display: getComputedStyle(elSpSubtabs).display,
            statOn: elSpSubStat ? elSpSubStat.classList.contains('on') : null, promoOn: elSpSubPromo ? elSpSubPromo.classList.contains('on') : null,
            statText: elSpSubStat ? elSpSubStat.textContent : '', promoText: elSpSubPromo ? elSpSubPromo.textContent : '' } : null,
          statPane: rcOf(elSpStatPane), spList: rcOf(document.getElementById('spList')),
          docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      },
      quit: function () { return quitPromotion(); },
      closeResult: function (quiet) { return closePromotionResult(quiet); },
      again: function () { if (elPromoResAgain) elPromoResAgain.click(); },
      layout: function () {
        const tabs = Array.prototype.slice.call(document.querySelectorAll('.shop-tab')).map(function (b) { const r = b.getBoundingClientRect(); return { id: b.id, text: b.textContent.replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width * 10) / 10, on: b.classList.contains('on') }; });
        const spList = document.getElementById('spList'), spBody = document.getElementById('spBody');
        const spHeadEl = document.querySelector('.sp-head'), bw = document.querySelector('.pr-badge');
        return { w: innerWidth, h: innerHeight, tabs: tabs, tabsRect: rcOf(document.querySelector('.shop-tabs')), upBulk: rcOf(document.getElementById('upBulk')),
          shop: rcOf(elShop), head: rcOf(document.querySelector('.shop-head')), hudTop: rcOf(document.getElementById('hud')), story: rcOf(document.getElementById('storyBtn')),
          skillBar: rcOf(elSkillBar), skillBarDisplay: elSkillBar ? getComputedStyle(elSkillBar).display : null,
          spBody: rcOf(spBody), spHead: rcOf(spHeadEl), spList: rcOf(spList), spListScroll: spList ? { sh: spList.scrollHeight, ch: spList.clientHeight } : null,
          spBodyScroll: spBody ? { sh: spBody.scrollHeight, ch: spBody.clientHeight } : null,
          card: rcOf(elPromoCard), badge: rcOf(bw), cardScroll: elPromoCard ? { sw: elPromoCard.scrollWidth, cw: elPromoCard.clientWidth } : null,
          fight: rcOf(elPromoFight), hud: rcOf(elDgh), bossHud: rcOf(elBoss),
          docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      },
    },
    // ── ⚔️🛡️💍 3부위 장비 검증/캡처 훅 ──
    equip3: {
      cats: function () { return E3.CATS.map(function (c) { return { id: c.id, name: c.name, statName: c.statName, short: c.short, statKey: c.statKey }; }); },
      grades: function () { return E3.GRADES.map(function (g) { return Object.assign({}, g); }); },
      // ✨ 등급별 최대 강화 상한 · 비용 곡선 검증 훅 (일반 +50 … 성좌 +300 · 각성 extraCap)
      caps: function () { return E3.GRADES.map(function (g) { return E3.maxEnhOfGrade(g.ix); }); },
      cap: function (id, extraCap) { return E3.maxEnhOf(id, extraCap || 0); },
      cost: function (id, enh) { return E3.enhanceCost(id, enh); },
      costMul: function (enh) { return E3.enhCostMul(enh); },
      items: function (cat) { return E3.list(cat || 'weapon').map(function (it) { return E3.itemInfo(it.id); }); },
      state: function () {
        const t = combat.equipTotals(), st = combat.stats();
        return { cat: eqCat, weapon: S.weapon, armor: S.armor, ring: S.ring,
                 weapons: JSON.parse(JSON.stringify(S.weapons)), armorOwned: JSON.parse(JSON.stringify(S.armorOwned)), ringOwned: JSON.parse(JSON.stringify(S.ringOwned)),
                 enh: JSON.parse(JSON.stringify(S.enh)), gold: S.gold, gems: S.gems, dust: bigN(S.dust),
                 totals: t, atk: st.atk, maxHp: st.maxHp, atkMult: st.atkMult, hpMult: st.hpMult, baseHp: st.baseHp };
      },
      totals: function () { return combat.equipTotals(); },
      tab: function (cat) { if (cat) setEqCat(cat); setTab('equip'); return eqCat; },
      cat: function (cat) { return setEqCat(cat); },
      setGold: function (g) { S.gold = bigN(g); saveProgress(); refreshHud(); refreshEq(); if (eqd.open) refreshEquipDetail(); return S.gold; },
      setDust: function (n) { S.dust = bigN(n); saveProgress(); refreshHud(); refreshEq(); if (eqd.open) refreshEquipDetail(); return S.dust; },
      setGems: function (g) { S.gems = bigN(g); saveProgress(); refreshHud(); refreshEq(); return S.gems; },
      grant: function (id, n) {
        const it = E3 && E3.byId(id); if (!it) return false;
        const own = eqOwnedMap(it.cat);
        if (n === 0) delete own[id];
        else if (n == null) own[id] = Math.max(1, own[id] | 0);
        else own[id] = n | 0;
        saveEquip(); refreshHud(); refreshEq(); if (eqd.open) refreshEquipDetail();
        return true;
      },
      setEnh: function (id, n) {
        if (!E3.byId(id)) return false;
        S.enh[id] = E3.clampEnh(id, n); if (!S.enh[id]) delete S.enh[id];
        saveEquip(); refreshHud(); refreshEq(); if (eqd.open) refreshEquipDetail();
        return S.enh[id] | 0;
      },
      equip: function (id) { const r = combat.equipItem(id); if (r.ok) { saveEquip(); refreshHud(); refreshEq(); if (eqd.open) refreshEquipDetail(); } return r; },
      auto: function (cat) { return doAutoEquip(cat); },
      summon: function (n, cat) { revealHold = true; return doSummon(n || 1, cat || eqCat); },
      holdReveal: function (b) { revealHold = !!b; },
      hideReveal: function () { revealHold = false; hideReveal(); },
      reveal: function () { return { on: elEqReveal ? elEqReveal.classList.contains('on') : false, text: elEqReveal ? elEqReveal.innerText.replace(/\s+/g, ' ').trim() : '', ids: Array.prototype.slice.call(document.querySelectorAll('#eqReveal .rv-item')).map(function (e) { return e.dataset.id; }) }; },
      bulk: function (cat) { return doBulkSynth(cat); },
      bulkPlan: function (cat) { return eqBulkPlan(cat || eqCat).length; },
      cards: function () {
        return eqCards.map(function (c) { return { id: c.id, state: c.st ? c.st.textContent : null, count: c.cnt ? c.cnt.textContent : '', enh: c.enh ? c.enh.textContent : '', cap: c.cap, fx: c.fx ? c.fx.textContent : '', cls: c.el.className, aria: c.el.getAttribute('aria-label'),
          rect: (function () { const r = c.el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; })(),
          imgOk: !!(c.img && c.img.complete && c.img.naturalWidth > 0), imgW: c.img ? c.img.naturalWidth : 0, imgH: c.img ? c.img.naturalHeight : 0 }; });
      },
      sums: function () {
        const rc = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
        return { atk: elEqSumAtk ? elEqSumAtk.textContent : '', hp: elEqSumHp ? elEqSumHp.textContent : '', amp: elEqSumAmp ? elEqSumAmp.textContent : '',
                 dust: elEqSumDustVal ? elEqSumDustVal.textContent : '', dustAria: elEqSumDust ? elEqSumDust.getAttribute('aria-label') : '', dustRect: rc(elEqSumDust), dustOverflow: elEqSumDust ? elEqSumDust.scrollWidth - elEqSumDust.clientWidth : null,
                 dustIco: (function () { const im = elEqSumDust ? elEqSumDust.querySelector('img.dust-bottle') : null; return im ? { loaded: !!(im.getAttribute('src') && im.complete && im.naturalWidth > 0), nat: [im.naturalWidth, im.naturalHeight], w: Math.round(im.getBoundingClientRect().width), h: Math.round(im.getBoundingClientRect().height), text: elEqSumDust.textContent } : null; })(),
                 stripOverflow: elEqSumStrip ? elEqSumStrip.scrollWidth - elEqSumStrip.clientWidth : null,
                 statAtk: elEqStatAtk ? elEqStatAtk.textContent : '', statHp: elEqStatHp ? elEqStatHp.textContent : '', cap: elEqCatCap ? elEqCatCap.textContent : '',
                 hpTab: elHpNum ? elHpNum.textContent : '', strip: rc(elEqSumStrip), odds: elEqOdds ? elEqOdds.textContent : '' };
      },
      layout: function () {
        const rc = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
        const grid = elEqGrid;
        return { body: rc(elEqBody), subs: rc(document.querySelector('.eq3-subs')), sum: rc(elEqSumStrip), tools: rc(document.querySelector('.eq-tools')), odds: rc(elEqOdds), grid: rc(grid),
                 gridScroll: grid ? { sh: grid.scrollHeight, ch: grid.clientHeight, sw: grid.scrollWidth, cw: grid.clientWidth } : null,
                 subBtns: [elEqSubWeapon, elEqSubArmor, elEqSubRing].map(function (b) { return b ? Object.assign(rc(b), { cls: b.className, text: b.innerText.replace(/\s+/g, ' ').trim() }) : null; }),
                 gaps: (function () { const L = rc(elSkillBar); return null; })(),
                 docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      },
      openDetail: function (id, tab) { return openEquipDetail(id, tab ? { tab: tab } : null); },
      closeDetail: function () { return closeEquipDetail(); },
      detailTab: function (t) { return setEqdTab(t); },
      cycle: function (dir) { return cycleEquipDetail(dir || 1); },
      enhance: function () { return onEqdEnhance(); },
      synth: function () { return onEqdSynth(); },
      equipDetail: function () { return onEqdEquip(); },
      detail: function () {
        const open = !!(elEqd && elEqd.classList.contains('on'));
        const rc = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
        const m = eqd.model;
        const bodyEl = elEqdBody;
        return {
          open: open, tab: eqd.tab, cat: eqd.cat, id: eqd.id, model: m ? { id: m.id, cat: m.cat, grade: m.grade, gradeName: m.gradeName, enh: m.enh, maxEnh: m.maxEnh, count: m.count, owned: m.owned, equipped: m.equipped,
            statName: m.statName, eqCur: m.eqCur, eqNext: m.eqNext, owCur: m.owCur, owNext: m.owNext, cost: m.cost, canEnh: m.canEnh, canSynth: m.canSynth, need: m.need, canAfford: m.canAfford, dust: m.dust,
            nextId: m.nextId, nextName: m.nextName, nextEq: m.nextEq, nextOwn: m.nextOwn, bulkCount: m.bulkCount, atMaxEnh: m.atMaxEnh } : null,
          dustHave: elEqdDustHave ? elEqdDustHave.textContent : '', dustCost: elEqdDustCost ? elEqdDustCost.textContent : '', dustBarCls: elEqdDustBar ? elEqdDustBar.className : '',
          mainSubText: elEqdMainSub ? elEqdMainSub.innerText.replace(/\s+/g, ' ').trim() : '',
          gradeText: elEqdGrade ? elEqdGrade.textContent : '', name: elEqdName ? elEqdName.textContent : '', enhText: elEqdEnh ? elEqdEnh.textContent : '', enhAria: elEqdEnh ? elEqdEnh.getAttribute('aria-label') : '', tnum: elEqdTnum ? elEqdTnum.textContent : '', tnumHidden: !!(elEqdTnum && elEqdTnum.hidden),
          icon: elEqdIcon ? elEqdIcon.getAttribute('src') : null, iconCls: elEqdIcon ? elEqdIcon.className : '', iconOk: !!(elEqdIcon && elEqdIcon.complete && elEqdIcon.naturalWidth > 0), iconNat: elEqdIcon ? [elEqdIcon.naturalWidth, elEqdIcon.naturalHeight] : null, iconRect: rc(elEqdIcon), icoBox: rc(elEqdIcoBox),
          synTxt: elEqdSynTxt ? elEqdSynTxt.textContent : '', synFill: elEqdSynFill ? elEqdSynFill.style.width : '', synFull: elEqdSynBar ? elEqdSynBar.classList.contains('full') : false,
          eqLb: elEqdEqLb ? elEqdEqLb.textContent : '', eqCurTxt: elEqdEqCur ? elEqdEqCur.textContent : '', eqNextTxt: elEqdEqNext ? elEqdEqNext.textContent : '',
          owLb: elEqdOwLb ? elEqdOwLb.textContent : '', owRateTxt: elEqdOwRate ? elEqdOwRate.textContent : '', owCurTxt: elEqdOwCur ? elEqdOwCur.textContent : '', owNextTxt: elEqdOwNext ? elEqdOwNext.textContent : '',
          synthHidden: !!(elEqdSynthBox && elEqdSynthBox.hidden), synthName: elEqdSynthName ? elEqdSynthName.textContent : '', synthFx: elEqdSynthFx ? elEqdSynthFx.textContent : '', synthSub: elEqdSynthSub ? elEqdSynthSub.textContent : '',
          note: elEqdNote && !elEqdNote.hidden ? elEqdNote.textContent : '',
          mainIco: (function () { const im = elEqdMainSub ? elEqdMainSub.querySelector('img.dust-bottle') : null; return im ? { shown: getComputedStyle(im).display !== 'none', loaded: !!(im.getAttribute('src') && im.complete && im.naturalWidth > 0), nat: [im.naturalWidth, im.naturalHeight], w: Math.round(im.getBoundingClientRect().width) } : null; })(),
          dustBarIco: (function () { const im = elEqdDustBar ? elEqdDustBar.querySelector('img.dust-bottle') : null; return im ? { shown: getComputedStyle(im).display !== 'none', loaded: !!(im.getAttribute('src') && im.complete && im.naturalWidth > 0), nat: [im.naturalWidth, im.naturalHeight], w: Math.round(im.getBoundingClientRect().width) } : null; })(),
          mainLb: elEqdMainLb ? elEqdMainLb.textContent : '', mainCost: elEqdMainCost ? elEqdMainCost.textContent : '', mainCls: elEqdMain ? elEqdMain.className : '',
          bulkHidden: !!(elEqdBulk && elEqdBulk.hidden), bulkTag: elEqdBulkTag ? elEqdBulkTag.textContent : '', bulkCls: elEqdBulk ? elEqdBulk.className : '',
          equipLabel: elEqdEquip ? elEqdEquip.textContent : '', equipCls: elEqdEquip ? elEqdEquip.className : '', equipPressed: elEqdEquip ? elEqdEquip.getAttribute('aria-pressed') : null,
          tabUpCls: elEqTabUp ? elEqTabUp.className : '', tabSynthCls: elEqTabSynth ? elEqTabSynth.className : '',
          card: rc(elEqdCard), body: rc(bodyEl), actions: rc(document.querySelector('.eqd-actions')), prev: rc(elEqdPrev), next: rc(elEqdNext),
          bodyScroll: bodyEl ? { sh: bodyEl.scrollHeight, ch: bodyEl.clientHeight, sw: bodyEl.scrollWidth, cw: bodyEl.clientWidth } : null,
          shopTop: elShop ? Math.round(elShop.getBoundingClientRect().top) : null,
          cssVars: elEqd ? { bottom: elEqd.style.getPropertyValue('--eqd-bottom'), maxh: elEqd.style.getPropertyValue('--eqd-maxh') } : null,
          docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          toast: elShopToast ? elShopToast.textContent : '',
        };
      },
    },
    // ── (구) 무기 훅 — 새 3부위 장비 훅(euqip3)으로 위임 ──
    weapons: {
      list: function () { return window.V2Weapons.LIST.map(function (w) { return w.id; }); },
      state: function () { const t = combat.equipTotals(); return { weapon: S.weapon, weapons: JSON.parse(JSON.stringify(S.weapons)), gold: S.gold, gems: S.gems, atk: combat.stats().atk, atkPct: t.weapon }; },
      tab: function (open) { setTab(open ? 'equip' : 'upgrade'); },
      setGems: function (g) { S.gems = bigN(g); saveProgress(); refreshHud(); refreshEq(); return S.gems; },
      grantGems: function (n) { return window.V2IAP.grant(n); },
      grant: function (id, n) {
        if (!E3.byId(id)) return false;
        const own = eqOwnedMap(E3.byId(id).cat);
        if (n === 0) delete own[id];
        else if (n == null) own[id] = Math.max(1, own[id] | 0);
        else own[id] = n | 0;
        saveEquip(); refreshEq(); return true;
      },
      setGold: function (g) { S.gold = bigN(g); refreshHud(); refreshEq(); return S.gold; },
      equip: function (id) { const r = combat.equipItem(id); if (r.ok) { saveEquip(); refreshHud(); refreshEq(); } return r; },
      auto: function () { return doAutoEquip('weapon'); },
      summon: function (n) { revealHold = true; return doSummon(n || 1, 'weapon'); },
      holdReveal: function (b) { revealHold = !!b; },
      hideReveal: function () { revealHold = false; hideReveal(); },
      cards: function () {
        return eqCards.map(function (c) { return { id: c.id, state: c.st ? c.st.textContent : null, count: c.cnt ? c.cnt.textContent : '', cls: c.el.className }; });
      },
    },
    // ── 📅🏆 7일 출석 체크 · 업적(누적 다이아) 검증/캡처 훅 (PREVIEW 2026-12-27) ──
    attend: {
      open: function () { return openAttend(); },
      close: function () { return closeAttend(); },
      claim: function () { return claimAttend(); },
      state: function () { return attendDebugState(); },
      rewards: function () { return ATT_REWARDS.map(function (r) { return Object.assign({}, r); }); },
      today: function () { return attToday(); },
      date: function (d) { attDateOverride = (d == null || d === '') ? null : String(d); atSt.sig = ''; syncMenuDot(); if (atSt.open) renderAttend(true); return attToday(); },
      set: function (day, lastDate) {
        const d = parseInt(day, 10);
        att.day = isNaN(d) ? 0 : Math.max(0, Math.min(7, d));
        att.lastDate = (lastDate == null || lastDate === '') ? '' : String(lastDate).slice(0, 10);
        atSt.sig = ''; saveAtt(); syncMenuDot();
        if (atSt.open) renderAttend(true);
        return attendState();
      },
      reset: function () { att = { day: 0, lastDate: '' }; atSt.sig = ''; saveAtt(); syncMenuDot(); if (atSt.open) renderAttend(true); return attendState(); },
    },
    ach: {
      open: function () { return openAch(); },
      close: function () { return closeAch(); },
      claim: function (id) { return claimAch(id); },
      claimAll: function () { return claimAllAch(); },
      state: function () { return achDebugState(); },
      list: function () { return achList(); },
      groups: function () { return ACH_GROUPS.map(function (g) { return { id: g.id, icon: g.icon, name: g.name, tiers: g.tiers.map(function (t) { return { g: t.g, r: t.r }; }) }; }); },
      reset: function () { ach = { claimed: {} }; acSt.sig = ''; saveAch(); syncMenuDot(); if (acSt.open) renderAch(true); return achDebugState(); },
    },
    // ── 📋💎 미션 · 고유 업적 검증/캡처 훅 ──
    missions: {
      open: function (tab) { return openMissions(tab || null); },
      close: function () { return closeMissions(); },
      tab: function (t) { return setMsTab(t); },
      claim: function (tab, id) { return onMsClaim(tab || ms.tab, id); },
      claimAll: function (tab) { if (tab) ms.tab = tab; return onMsClaimAll(); },
      track: function (k, n) { if (!Missions) return false; const ok = Missions.track(k, n); refreshHud(); return ok; },
      refresh: function () { missionsTick(); return Missions ? Missions.badge() : 0; },
      reset: function () { if (Missions) Missions.resetAll(); ms.sig = ''; refreshHud(); if (ms.open) renderMissions(true); return true; },
      debugSet: function (tab, k, v) { if (!Missions) return false; Missions.debugSet(tab, k, v); ms.sig = ''; refreshHud(); if (ms.open) renderMissions(true); return true; },
      setNow: function (msTime) { msClockNow = msTime == null ? null : +msTime; if (Missions) Missions.refresh(); ms.sig = ''; refreshHud(); if (ms.open) renderMissions(true); return msClockNow; },
      now: function () { return msClockNow != null ? msClockNow : Date.now(); },
      storage: function () { const o = {}; for (const k in window.V2Missions.KEYS) { const kk = window.V2Missions.KEYS[k]; o[kk] = lsGet(kk); } return o; },
      state: function () {
        if (!Missions) return null;
        Missions.refresh();
        const rc = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
        const btn = document.querySelector('#msBody [data-msid]');
        const note = document.querySelector('#msBody .ms-ach-note');
        const noteT = note ? note.querySelector('.ms-ach-note-t') : null;
        const noteB = note ? note.querySelector('[data-ms-goach]') : null;
        const noteR = function (el) { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
        return {
          open: ms.open, tab: ms.tab, badge: Missions.badge(), day: Missions.day(), week: Missions.week(), gems: S.gems,
          daily: Missions.listTab('daily'), weekly: Missions.listTab('weekly'), ach: Missions.listAch(), achAll: Missions.listAch(true),
          achOverlap: (window.V2Missions.ACH_OVERLAP || []).slice(),
          claimable: Missions.allClaimables(), store: Missions.state(),
          dom: {
            modalOpen: !!(elMs && elMs.classList.contains('on')), sub: elMsSub ? elMsSub.textContent : null,
            badgeHidden: elMissionBadge ? elMissionBadge.hidden : null, badgeText: elMissionBadge ? elMissionBadge.textContent : null,
            btnRect: rc(elMissionBtn), badgeRect: rc(elMissionBadge),
            groups: Array.prototype.slice.call(document.querySelectorAll('#msBody .ms-group')).map(function (g) { return g.dataset.g; }),
            achNote: note ? { text: noteT ? noteT.textContent : '', textRect: noteR(noteT), textClip: noteT ? (noteT.scrollWidth - noteT.clientWidth) : null, textLines: noteT ? Math.round(noteT.getBoundingClientRect().height / parseFloat(getComputedStyle(noteT).lineHeight || '16')) : null,
              btn: !!noteB, btnText: noteB ? noteB.textContent : '', btnRect: noteR(noteB), rect: noteR(note), docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth } : null,
            rows: Array.prototype.slice.call(document.querySelectorAll('#msBody [data-msid]')).map(function (b) { return { id: b.dataset.msid, cls: b.className, disabled: !!b.disabled, text: b.innerText.replace(/\s+/g, ' ').trim(), aria: b.getAttribute('aria-label'), rect: rc(b) }; }),
            tabs: elMsTabs.map(function (b) { return { tab: b.dataset.mtab, cls: b.className, selected: b.getAttribute('aria-selected'), dot: !!(b.querySelector('.ms-dot') && !b.querySelector('.ms-dot').hidden), rect: rc(b) }; }),
            total: elMsTotal ? elMsTotal.innerText.replace(/\s+/g, ' ').trim() : null,
            claimAllHidden: elMsClaimAll ? (elMsClaimAll.offsetParent === null) : null, claimAllDisabled: elMsClaimAll ? !!elMsClaimAll.disabled : null, claimAllText: elMsClaimAll ? elMsClaimAll.textContent : null,
            gain: elMsGain ? elMsGain.textContent : '', gainOn: elMsGain ? elMsGain.classList.contains('show') : false, gainRect: rc(elMsGain),
            card: rc(elMsCard), body: rc(elMsBody),
            bodyScroll: elMsBody ? { sh: elMsBody.scrollHeight, ch: elMsBody.clientHeight, sw: elMsBody.scrollWidth, cw: elMsBody.clientWidth } : null,
            store: rc(elShop), docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          },
        };
      },
    },
    // ── 레벨/EXP · 성장 SP · 강화 탭 검증/캡처 훅 ──
    tab: function (mode) { setTab(mode); return (mode === 'dungeon') ? (dgnModalOpenNow() ? 'dungeon' : document.body.dataset.tab) : document.body.dataset.tab; },
    // 🏰 v3.5 — 탭 이동 호환 API: openTab('dungeon') · openTab('upgrade'|'stat'|'skill'|'equip'|'shop')
    openTab: function (mode) { if (mode === 'dungeon') { openDungeonModal(); return dgnModalOpenNow() ? 'dungeon' : document.body.dataset.tab; } setTab(mode); return document.body.dataset.tab; },
    growth: {
      state: function () {
        const st = combat.stats();
        return { level: S.level, exp: S.exp, need: window.V2Combat.expNeed(S.level), sp: S.sp,
                 st: { str: S.st.str, crit: S.st.crit, gold: S.st.gold }, atk: st.atk, crit: st.crit, critMult: st.critMult,
                 nebula: st.nebula, nebulaMult: st.nebulaMult, nebulaUnlocked: st.nebulaUnlocked, spMax: S.sp,
                 maxHp: st.maxHp, hpLv: st.hpLv || 0, hpUpMult: st.hpUpMult == null ? 1 : st.hpUpMult, hpMult: st.hpMult,
                 goldMulHint: elGoldMulHint ? elGoldMulHint.textContent : null };
      },
      up: function () { return combat.levelUp(); },
      // 🛠️ v3.2.7 (#7) — 일괄 레벨업 확인 모달 검증 훅
      confirmState: function () {
        const q = function (id) { const el = document.getElementById(id); return el ? el.textContent : null; };
        const card = document.getElementById('lvMaxCard');
        return { open: !!(elLvConfirm && elLvConfirm.classList.contains('on')), opened: lvCfSt.opened, cancelled: lvCfSt.cancelled, confirmed: lvCfSt.confirmed,
          lv: q('lvmLv'), exp: q('lvmExp'), left: q('lvmLeft'), sp: q('lvmSp'), sub: q('lvmSub'), title: q('lvmTitle'),
          btnCancel: q('lvmCancel'), btnOk: q('lvmOk'), rect: (card && card.getBoundingClientRect) ? rcOf(card) : null,
          lastPreview: lvCfSt.lastPreview, lastResult: lvCfSt.lastResult, aria: elLvConfirm ? elLvConfirm.getAttribute('aria-hidden') : null };
      },
      confirmOpen: function () { return openLvMaxConfirm(); },
      confirmOk: function () { return lvMaxConfirmOk(); },
      confirmCancel: function () { return lvMaxConfirmCancel(); },
      spend: function (key) { const r = combat.spendSP(key); refreshHud(); return r; },
      reset: function () { const r = combat.resetSP(); refreshHud(); return r; },
      set: function (o) {
        o = o || {};
        if (o.level != null) S.level = Math.max(1, o.level | 0);
        if (o.exp != null) S.exp = bigN(o.exp);
        if (o.sp != null) S.sp = Math.max(0, o.sp | 0);
        if (o.str != null) S.st.str = Math.max(0, o.str | 0);
        if (o.crit != null) S.st.crit = Math.max(0, o.crit | 0);
        if (o.gold != null) S.st.gold = bigN(o.gold);
        if (o.lvHp != null) S.lv.hp = Math.max(0, o.lvHp | 0);
        if (o.lvCrit != null) S.lv.crit = Math.max(0, o.lvCrit | 0);
        if (o.lvCritDmg != null) S.lv.critDmg = Math.max(0, o.lvCritDmg | 0);
        if (o.lvNebula != null) S.lv.nebula = Math.max(0, o.lvNebula | 0);
        if (o.lvNebulaDmg != null) S.lv.nebulaDmg = Math.max(0, o.lvNebulaDmg | 0);
        saveProgress(); refreshHud();
        return this.state();
      },
      resetAll: function () { S.exp = 0; S.sp = 0; S.level = 1; S.st.str = 0; S.st.crit = 0; S.st.gold = 0; saveProgress(); refreshHud(); return this.state(); },
      rows: function () {
        return spRows.map(function (r) {
          return { key: r.dataset.key, lv: r.querySelector('[data-lv]').textContent,
                   cur: r.querySelector('[data-cur]').textContent, next: r.querySelector('[data-next]').textContent,
                   can: r.classList.contains('can') };
        });
      },
      upRows: function () {
        return rows.map(function (r) {
          return { key: r.dataset.key, lv: r.querySelector('[data-lv]').textContent,
                   cur: r.querySelector('[data-cur]').textContent, next: r.querySelector('[data-next]').textContent,
                   cnt: r.querySelector('[data-cnt]').textContent, cost: r.querySelector('[data-cost]').textContent,
                   can: r.classList.contains('can'), locked: r.classList.contains('locked'), maxed: r.classList.contains('maxed') };
        });
      },
      strip: function () {
        return { lv: elLvNum ? elLvNum.textContent : null, pct: elLvPct ? elLvPct.textContent : null,
                 fill: elLvFill ? elLvFill.style.width : null, ready: elLvUp ? elLvUp.classList.contains('ready') : null,
                 spNum: elSpNum ? elSpNum.textContent : null, spDot: elSpDot ? !elSpDot.hidden : null };
      },
    },
    // ── 배경 테마 4종 검증/캡처 훅 ──
    themes: {
      list: function () {
        return window.V2Renderer.THEMES.map(function (t, i) { return { index: i, key: t.key, name: t.name, label: t.label, accent: t.accent }; });
      },
      forStage: function (s) { return window.V2Renderer.themeIndexForStage(s); },
      info: function () { return renderer.themeInfo(); },
      state: function () {
        let br = null;
        if (elThemeBanner) {
          const r = elThemeBanner.getBoundingClientRect();
          br = { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), opacity: +(getComputedStyle(elThemeBanner).opacity || 0) };
        }
        return {
          stage: S.stage, index: window.V2Renderer.themeIndexForStage(S.stage),
          bodyTheme: document.body.dataset.theme || null,
          built: renderer.themeInfo(),
          bannerText: elThemeBanner ? elThemeBanner.textContent : null,
          bannerOn: elThemeBanner ? elThemeBanner.classList.contains('show') : false,
          bannerRect: br,
        };
      },
      show: function (s) {
        const th = window.V2Renderer.THEMES[window.V2Renderer.themeIndexForStage(s == null ? S.stage : s)];
        showThemeBanner(th);
        return th;
      },
    },
    // ── 👑 왼쪽 상단 미니 프로필 · 📊 종합 능력치 올인원 팝업 · 🏅 승급 10티어 엠블럼 검증/캡처 훅 (PREVIEW 2026-12-26) ──
    profile: {
      open: function () { return openStats(); },
      close: function () { return closeStats(); },
      edit: function () { return startNickEdit(); },
      typeNick: function (v) { if (elStNickInput) elStNickInput.value = String(v == null ? '' : v); return elStNickInput ? elStNickInput.value : null; },
      confirmNick: function () { return commitNickEdit(); },
      cancelNick: function () { cancelNickEditUi(); return true; },
      setNick: function (v) { if (elStNickInput) elStNickInput.value = String(v == null ? '' : v); return commitNickEdit(); },
      gender: function (g) { return setGenderFromUi(g); },
      scroll: function (y) { if (elStBody) elStBody.scrollTop = (y == null ? elStBody.scrollHeight : y); return elStBody ? elStBody.scrollTop : 0; },
      model: function () { return statsModel(); },
      emblems: function () {
        const em = function (img) {
          if (!img) return null;
          const r = img.getBoundingClientRect();
          return { org: img.getAttribute('src'), ok: !!(img.complete && img.naturalWidth === 64 && img.naturalHeight === 64), nat: [img.naturalWidth, img.naturalHeight],
            rect: { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, shown: !!(img.offsetWidth > 0) };
        };
        return { tierIx: S.promoTier | 0, src: tierEmblemSrc(S.promoTier | 0), count: (window.V2TierEmblem && window.V2TierEmblem.COUNT) || 0,
          mini: em(elMpTierIco), popup: em(elStTierIco), promoCur: em(elPromoTierEmblem), promoNext: em(document.getElementById('promoNextEmblem')) };
      },
      state: function () {
        const rc = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
        const tiles = elStBody ? Array.prototype.slice.call(elStBody.querySelectorAll('.st-tile')).map(function (t) {
          const v = t.querySelector('.st-tile-val'); const l = t.querySelector('.st-tile-lb'); const s = t.querySelector('.st-tile-sub');
          const chips = Array.prototype.slice.call(t.querySelectorAll('.st-own-chip')).map(function (c) {
            const cv = c.querySelector('.st-own-val'); const cs = c.querySelector('.st-own-sub'); const cc = c.querySelector('.st-own-cap');
            return { k: c.dataset.k, cap: cc ? cc.textContent : '', val: cv ? cv.textContent : '', sub: cs ? cs.textContent : '', rect: rc(c),
              valOverflow: cv ? (cv.scrollWidth - cv.clientWidth) : null, subOverflow: cs ? (cs.scrollWidth - cs.clientWidth) : null };
          });
          return { k: t.dataset.k, lb: l ? l.textContent : '', val: v ? v.textContent : '', sub: s ? s.textContent : '', chips: chips, rect: rc(t),
            valOverflow: v ? (v.scrollWidth - v.clientWidth) : null, subOverflow: s ? (s.scrollWidth - s.clientWidth) : null, subH: s ? Math.round(s.getBoundingClientRect().height) : null };
        }) : [];
        const secs = elStBody ? Array.prototype.slice.call(elStBody.querySelectorAll('.st-sec')).map(function (h) {
          const r = h.getBoundingClientRect();
          return { ico: (h.querySelector('.st-sec-ico') || {}).textContent || '', title: (h.querySelector('.st-sec-h') || {}).textContent || '', rect: rc(h) };
        }) : [];
        const grids = elStBody ? Array.prototype.slice.call(elStBody.querySelectorAll('.st-grid')).map(function (g) { return { sec: g.dataset.sec, tiles: g.querySelectorAll('.st-tile').length, rect: rc(g) }; }) : [];
        const skills = elStBody ? Array.prototype.slice.call(elStBody.querySelectorAll('.st-sk')).map(function (s) {
          const im = s.querySelector('img'); const r = s.getBoundingClientRect();
          return { id: s.dataset.id || null, name: (s.querySelector('.st-sk-nm') || {}).textContent || '', lv: (s.querySelector('.st-sk-lv') || {}).textContent || '',
            imgOk: !!(im && im.complete && im.naturalWidth > 0), imgNat: im ? [im.naturalWidth, im.naturalHeight] : [0, 0], imgOrg: im ? im.getAttribute('src') : null,
            rect: { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, cls: s.className };
        }) : [];
        return {
          open: !!(elSt && elSt.classList.contains('on')), ariaHidden: elSt ? elSt.getAttribute('aria-hidden') : null,
          nickname: nickName, nickStored: lsGet(K.nickname), nickEditing: !!(elStNickEdit && !elStNickEdit.hidden),
          tierIx: S.promoTier | 0, gender: S.gender, genderStored: lsGet(K.gender),
          header: { lv: elStLv ? elStLv.textContent : '', expPct: elStExpPct ? elStExpPct.textContent : '', expWidth: elStExpFill ? elStExpFill.style.width : '',
            tierName: elStTierName ? elStTierName.textContent : '', tierMul: elStTierMul ? elStTierMul.textContent : '', chipAria: elStTierChip ? elStTierChip.getAttribute('aria-label') : '',
            cp: elStCp ? elStCp.textContent : '', cpSub: elStCpSub ? elStCpSub.textContent : '',
            tierIcoOk: !!(elStTierIco && elStTierIco.complete && elStTierIco.naturalWidth === 64), tierIcoOrg: elStTierIco ? elStTierIco.getAttribute('src') : null,
            tierIcoRect: rc(elStTierIco), avatarRect: rc(elStAvatar), avatarCanvas: elStPortrait ? [elStPortrait.width, elStPortrait.height] : null,
            maleOn: !!(elStMale && elStMale.classList.contains('on')), femaleOn: !!(elStFemale && elStFemale.classList.contains('on')),
            malePressed: elStMale ? elStMale.getAttribute('aria-pressed') : null, femalePressed: elStFemale ? elStFemale.getAttribute('aria-pressed') : null },
          mini: { lv: elMpLv ? elMpLv.textContent : '', tier: elMpTierName ? elMpTierName.textContent : '', nick: elMpNick ? elMpNick.textContent : '',
            nickOverflow: elMpNick ? (elMpNick.scrollWidth - elMpNick.clientWidth) : null, nickW: elMpNick ? Math.round(elMpNick.getBoundingClientRect().width) : null, nickScrollW: elMpNick ? elMpNick.scrollWidth : null,
            aria: elMiniProfile ? elMiniProfile.getAttribute('aria-label') : '', rect: rc(elMiniProfile), frameRect: rc(elMpFrame),
            tierIcoOk: !!(elMpTierIco && elMpTierIco.complete && elMpTierIco.naturalWidth === 64), tierIcoOrg: elMpTierIco ? elMpTierIco.getAttribute('src') : null, tierIcoRect: rc(elMpTierIco),
            canvas: elMpPortrait ? [elMpPortrait.width, elMpPortrait.height] : null },
          card: rc(elStCard), body: rc(elStBody), bodyScroll: elStBody ? { sh: elStBody.scrollHeight, ch: elStBody.clientHeight, sw: elStBody.scrollWidth, cw: elStBody.clientWidth, top: elStBody.scrollTop } : null,
          tiles: tiles, tileCount: tiles.length, skills: skills, secs: secs, secTitles: secs.map(function (x) { return x.title; }), grids: grids,
          hasShortcut: !!document.getElementById('sumShortcut'), hasSumStrip: !!document.getElementById('eqSumStrip'),
          overflowX: elStCard ? (elStCard.scrollWidth - elStCard.clientWidth) : null, docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          modalOn: !!(elSt && elSt.classList.contains('on')), bodyTop: document.body.scrollTop,
        };
      },
    },
    ui: {
      bulk: function (v) { if (v != null) setBulk(v); return upBulk; },
      setGold: function (g) { S.gold = bigN(g); saveProgress(); refreshHud(); return S.gold; },
      setGems: function (g) { S.gems = bigN(g); saveProgress(); refreshHud(); return S.gems; },
      rows: function () {
        return rows.map(function (r) {
          return { key: r.dataset.key, lv: r.querySelector('[data-lv]').textContent,
                   cur: r.querySelector('[data-cur]').textContent, next: r.querySelector('[data-next]').textContent,
                   cnt: r.querySelector('[data-cnt]').textContent, cost: r.querySelector('[data-cost]').textContent,
                   can: r.classList.contains('can'), locked: r.classList.contains('locked'), maxed: r.classList.contains('maxed') };
        });
      },
    },
  };
  // 🆕 v3.7 검증 훅 — 마이그레이션 · 포매터 · 접이식 배수 · SP 체감 · 레벨1000/숙련도 · 마일스톤
  window.__V2.v37 = {
    version: function () { return FEEDBACK_VERSION; },
    mig: function () { return window.__MIGV37 || null; },
    fmt: { kor: function (n) { return fmtKor(n); }, plain: function (n) { return plainNum(n); }, sp: function (n) { return fmtSpVal(n); } },
    bulk: function () {
      const menu = document.getElementById('upBulkMenu'), host = document.getElementById('upBulk');
      return { value: upBulk, stored: lsGet(K.enhanceMul), open: !!(host && host.classList.contains('open')), curText: elUpBulkCur ? elUpBulkCur.textContent : null,
        menuHidden: menu ? !!menu.hidden : null, curAria: elUpBulkCur ? elUpBulkCur.getAttribute('aria-label') : null, curExpanded: elUpBulkCur ? elUpBulkCur.getAttribute('aria-expanded') : null,
        menuBtns: Array.prototype.slice.call(document.querySelectorAll('#upBulkMenu .bulk-btn')).map(function (b) { return { v: b.dataset.bulk, text: b.textContent.trim(), on: b.classList.contains('on'), pressed: b.getAttribute('aria-pressed') }; }),
        maxButtons: document.querySelectorAll('#upBulk .bulk-btn[data-bulk="max"]').length, hostText: host ? host.textContent.replace(/\s+/g, ' ').trim() : null };
    },
    bulkTap: function () { return bulkMenuOpen(); },
    bulkPick: function (v) { return setBulk(v); },
    sp: function () { const st = combat.stats(); return { eff: { str: combat.effSP(S.st.str), crit: combat.effSP(S.st.crit), gold: combat.effSP(S.st.gold) }, effFn: [0, 50, 100, 101, 300, 301, 700, 701, 1000].map(function (n) { return combat.effSP(n); }), invested: { str: S.st.str, crit: S.st.crit, gold: S.st.gold }, sp: S.sp, stats: st }; },
    level: function () { return { level: S.level, exp: S.exp, need: window.V2Combat.expNeed(S.level), mastery: S.mastery | 0, masteryNeed: window.V2Combat.MASTERY_NEED, maxLevel: window.V2Combat.MAX_LEVEL, lvMile: lvMile, title: LV_MILE_TITLES[lvMile] || null, expMul: combat.expMul(true), expMulNoScroll: combat.expMul(false), expPerMin: combat.expPerMinAtStage(S.stage), adj: combat.adjLevelOfStage(S.stage), expNeedF: [1, 10, 30, 60, 120, 260, 480, 750, 999, 1000].map(function (l) { return window.V2Combat.expNeed(l); }) }; },
    cp: function () { return heroCpNow(); },
    milestones: function () { return { lvMile: lvMile, titles: LV_MILE_TITLES, stored: lsGet(K.lvMile) }; },
    huds: function () { return { gold: elGold ? elGold.textContent : null, gems: elGem ? elGem.textContent : null, cp: (document.getElementById('cpNum') || {}).textContent || null, lv: elLvNum ? elLvNum.textContent : null }; },
    upgradeRows: function () { return rows.map(function (r) { return { key: r.dataset.key, lv: r.querySelector('[data-lv]').textContent, cost: r.querySelector('[data-cost]').textContent, cur: r.querySelector('[data-cur]').textContent, next: r.querySelector('[data-next]').textContent, can: r.classList.contains('can'), maxed: r.classList.contains('maxed') }; }); },
    tapRow: function (key) { return rowAction(key); },
    lvUp: function () { return lvUpOnce(); },
    lvMax: function () { return lvMaxOnce(); },
    checkMile: function () { return checkLvMilestone(); },
    reset: function (o) { o = o || {}; if (o.gold != null) S.gold = bigN(o.gold); if (o.gems != null) S.gems = bigN(o.gems); if (o.lv != null) S.level = o.lv | 0; if (o.exp != null) S.exp = bigN(o.exp); if (o.sp != null) S.sp = o.sp | 0; if (o.mastery != null) S.mastery = o.mastery | 0; if (o.str != null) S.st.str = o.str | 0; if (o.crit != null) S.st.crit = o.crit | 0; if (o.goldSt != null) S.st.gold = o.goldSt | 0; saveProgress(); refreshHud(); return this.level(); },
  };
  window.__V2.stageSelect = {
    open: function () { return openStageModal(); },
    close: function () { return closeStageModal(); },
    state: stageSelectState,
    best: stageBestReached,
    blocks: function (ix) { return stageThemeBlocks(Math.max(0, Math.min(3, ix | 0)), stageBestReached()); },
    preview: function (st) { return stagePreviewModel(Math.max(1, st | 0 || 1)); },
    setTarget: function (v) { return stageSetTarget(v, { notify: true }); },
    step: function (d) { return stageStep(d); },
    theme: function (ix) { return stageSelectTheme(ix); },
    moveTo: function (target) { return combat.moveToStage(target, stageBestReached()); },
    go: function () { return doStageMove(); },
    select: function (target) { stageSetTarget(target, { notify: false }); return doStageMove(); }
  };
  window.__V2.back = {
    handle: function (source) { return v2OnBack(source || 'debug'); },
    state: function () {
      return {
        capRegistered: backSt.capRegistered, historyGuard: backSt.historyGuard, exitArmed: exitArmed,
        opsOpen: !!(opsSt.gateOpen || (elOpsGate && elOpsGate.classList.contains('on'))),
        count: backSt.count, last: backSt.last, exitMethod: backSt.exitMethod,
        exitOpen: !!(elExitModal && elExitModal.classList.contains('on')),
        bkOpen: !!(elBkModal && elBkModal.classList.contains('on')),
        bkConfirmOpen: !!(elBkConfirm && elBkConfirm.classList.contains('on')),
        log: backSt.log.slice(-16),
        historyState: (function () { try { return history.state; } catch (e) { return null; } })(),
        historyLength: (function () { try { return history.length; } catch (e) { return null; } })(),
        exitButtons: elExitModal ? Array.prototype.slice.call(elExitModal.querySelectorAll('.exit-btn')).map(function (b) { return (b.textContent || '').trim(); }) : []
      };
    },
    exit: function () { return doExitApp(); },
    cancelExit: function () { return closeExitConfirm(); }
  };
  // 🌙 v2.9 — 절전 모드 검증 훅
  window.__V2.sleep = {
    enter: function (src) { return psEnter(src || 'api'); },
    unlock: function (reason) { return psExit(reason || 'api'); },
    setIdleMin: function (n) { return psSetIdleMin(n); },
    // 유휴 경과를 ms 만큼 앞당긴다 — 다음 프레임의 실제 자동 진입(sleepIdleMin) 경로를 그대로 탄다
    debugIdleAge: function (ms) { psSt.lastInputAt = Date.now() - Math.max(0, +ms || 0); return Date.now() - psSt.lastInputAt; },
    // 번인 이동·경과 시간 검증용 — App 안의 절전 시계만 ms 만큼 앞당긴다 (Date.now 자체는 건드리지 않음)
    setClockOffset: function (ms) { psSt.clockOffset = Math.max(0, +ms || 0); if (psSt.on) psUiRefresh(); return psSt.clockOffset; },
    slideTo: function (pct) {
      if (!psSt.on) return 0;
      psSt.slide.max = psSlideMax();
      const p = psSlideSet((Math.max(0, Math.min(100, +pct || 0)) / 100) * psSt.slide.max);
      if (p >= 88 && !psSt.slide.done) { psSt.slide.done = true; psExit('api'); }
      return p;
    },
    state: function () {
      const now = psNow(), elapsed = psSt.on ? Math.max(0, now - psSt.enteredAt) : 0;
      const rc = function (el) { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const t = function (el) { return el ? el.textContent : null; };
      const cs = psEl.overlay ? getComputedStyle(psEl.overlay) : null;
      return {
        on: psSt.on, idleMin: psSt.idleMin, idleStored: lsGet(K.sleepIdleMin), idleForMs: Math.max(0, Date.now() - (psSt.lastInputAt || 0)),
        enteredAt: psSt.enteredAt, elapsedMs: elapsed, clock: new Date(now).getHours() + ':' + new Date(now).getMinutes(), clockOffset: psSt.clockOffset,
        shiftIndex: psSt.shift, shiftMs: PS.SHIFT_MS, shiftPx: PS.SHIFT_PX, offset: { x: psSt.off.x, y: psSt.off.y },
        infoRect: rc(psEl.info), slideRect: rc(psEl.slide), knobRect: rc(psEl.knob), overlayRect: rc(psEl.overlay),
        overlay: psEl.overlay ? { on: psEl.overlay.classList.contains('on'), cls: psEl.overlay.className, aria: psEl.overlay.getAttribute('aria-hidden'), bg: cs.backgroundColor, z: cs.zIndex, touchAction: cs.touchAction, pos: cs.position, disp: cs.display } : null,
        text: { clock: t(psEl.clock), stage: t(psEl.stage), elapsed: t(psEl.elapsed), gold: t(psEl.gold), exp: t(psEl.exp), gem: t(psEl.gem), kill: t(psEl.kill) },
        earned: Object.assign({}, psSt.earned), base: Object.assign({}, psSt.base),
        pct: psSt.slide.pct, dragging: psSt.slide.dragging, keys: psSt.slide.keys, slideAria: psEl.slide ? psEl.slide.getAttribute('aria-valuenow') : null,
        ticks: psSt.ticks, uiTicks: psSt.uiTicks, saves: psSt.saves, frames: psSt.frames, rafId: rafId, timer: !!psSt.timer, uiTimer: !!psSt.uiTimer,
        enterCount: psSt.enterCount, unlockCount: psSt.unlockCount, lastEnter: psSt.lastEnter, lastUnlock: psSt.lastUnlock,
        muted: (Sound.board && typeof Sound.board.isMuted === 'function') ? Sound.board.isMuted() : null, bgmOn: (Sound.board && typeof Sound.board.isBgmOn === 'function') ? Sound.board.isBgmOn() : null, savedMute: !!saved.mute,
        bodyPs: document.body.classList.contains('ps-on'), docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        sim: { ticks: simTicksTotal, timeSec: timeSec, stage: S.stage | 0, kills: bigN(S.kills), gold: bigN(S.gold), exp: bigN(S.exp), gems: +S.gems || 0, level: S.level | 0 },
      };
    },
  };
  // ⚡ v3.2.6 — 발열·배터리 다이어트 검증 훅
  window.__V2.perf = {
    fps: function () {
      const cv = document.getElementById('game'), chest = document.getElementById('clearChest');
      const bf = [];
      const all = document.querySelectorAll('*');
      for (let i = 0; i < all.length; i++) {
        const cs = getComputedStyle(all[i]);
        const v = cs.backdropFilter || cs.webkitBackdropFilter || 'none';
        if (v && v !== 'none') bf.push(all[i].id || all[i].className || all[i].tagName);
      }
      const seg = document.getElementById('setFpsSeg'); let aria = null;
      if (seg) { aria = {}; seg.querySelectorAll('[data-fps]').forEach(function (b) { aria[b.getAttribute('data-fps')] = b.getAttribute('aria-checked'); }); }
      let ri = null; try { ri = renderer.dprInfo ? renderer.dprInfo() : null; } catch (e) {}
      return {
        cap: fpsCap, stored: lsGet(K.fpsCap), drawn: fpsDrawnTotal, skipped: fpsSkippedTotal, frames: psSt.frames,
        acc: +fpsAcc.toFixed(2), gap: +(1000 / fpsCap).toFixed(2), deviceDpr: window.devicePixelRatio || 1, render: ri,
        canvas: cv ? { w: cv.width, h: cv.height, cw: cv.clientWidth, ch: cv.clientHeight } : null,
        chest: chest ? { w: chest.width, h: chest.height } : null,
        backdropActive: bf, aria: aria,
      };
    },
    setFps: function (v) { return setFpsCap(v); },
  };
  window.__V2.backup = {
    encode: function () { return bkEncode(); },
    decode: function (s) { var r = bkDecode(s); return r.ok ? { ok: true, count: r.count, keys: r.keys } : r; },
    copy: function () { return onBkCopyClick(); },
    openLoad: function () { bkOpenLoad(); return true; },
    apply: function () { return onBkApplyClick(); },
    confirm: function () { return onBkConfirmOk(); },
    close: function () { bkCloseConfirm(); return bkCloseModal(); },
    // 💾 v2.9 — 파일(.json) 내보내기/불러오기 · 마지막 백업 · 권장 힌트
    exportJson: function () { var r = bkExportJson(); return r.ok ? { ok: true, name: r.name, json: r.json, count: r.count, at: r.at, bytes: r.bytes } : r; },
    download: function () { return bkFileDownload(); },
    importText: function (text, name) { return bkImportFileText(text, name || 'inline.json'); },
    decodeJson: function (text) { var r = bkDecodeJson(text); return r.ok ? { ok: true, count: r.count, keys: r.keys, at: r.data.at || 0 } : r; },
    markBackup: function (method) { return bkMarkBackup(method || 'api'); },
    refreshLast: function () { return bkRefreshLast(); },
    confirmModel: function () { return bkSt.pending ? bkConfirmModel(bkSt.pending) : null; },
    state: function () {
      return {
        mode: bkSt.mode, pendingCount: bkSt.pending ? bkSt.pending.count : null, applied: bkSt.applied,
        lastInfo: bkSt.lastInfo, lastCodeLen: bkSt.lastCode ? bkSt.lastCode.length : 0, lastCode: bkSt.lastCode,
        copyFallback: bkSt.copyFallback, copyMethod: bkSt.copyMethod, copies: bkSt.copies || 0, downloads: bkSt.downloads || 0,
        lastBackupAt: bkSt.lastBackupAt || 0, lastBackupAtStored: lsGet(K.lastBackupAt), lastBackupText: elBkLastVal ? elBkLastVal.textContent : null, lastMethod: bkSt.lastMethod || null,
        hint: !!bkNeedHint(), hintHidden: elBkHint ? !!elBkHint.hidden : null, dotHidden: elBkDot ? !!elBkDot.hidden : null,
        lastFile: bkSt.lastFile, importName: bkSt.importName, lastImportError: bkSt.lastImportError || null,
        pendingSource: bkSt.pending ? (bkSt.pending.source || null) : null, pendingName: bkSt.pending ? (bkSt.pending.sourceName || null) : null,
        settingsStatus: elBkStatus ? { text: elBkStatus.textContent, cls: elBkStatus.className } : null,
        modalOpen: !!(elBkModal && elBkModal.classList.contains('on')),
        confirmOpen: !!(elBkConfirm && elBkConfirm.classList.contains('on')),
        msg: elBkMsg ? { text: elBkMsg.textContent, cls: elBkMsg.className } : null,
        textValueLen: elBkText ? elBkText.value.length : 0,
        textReadOnly: elBkText ? elBkText.readOnly : null,
        textSelected: elBkText ? [elBkText.selectionStart, elBkText.selectionEnd] : null,
        applyHidden: elBkApply ? elBkApply.hidden : null, outFileHidden: elBkOutFile ? elBkOutFile.hidden : null,
        cmp: elBkCmp ? { curLv: elBkCfCurLv ? elBkCfCurLv.textContent : null, curStage: elBkCfCurStage ? elBkCfCurStage.textContent : null, curGem: elBkCfCurGem ? elBkCfCurGem.textContent : null, newLv: elBkCfNewLv ? elBkCfNewLv.textContent : null, newStage: elBkCfNewStage ? elBkCfNewStage.textContent : null, newGem: elBkCfNewGem ? elBkCfNewGem.textContent : null, newWhen: elBkCfNewWhen ? elBkCfNewWhen.textContent : null, rect: (function(){ const r = elBkCmp.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; })(), overflowX: elBkCmp.scrollWidth - elBkCmp.clientWidth } : null,
        toast: elShopToast ? { on: elShopToast.classList.contains('on'), text: elShopToast.textContent } : null,
      };
    },
    lastKeys: function () { return bkV2Keys(); },
    _hash: bkHash, _enc: bkB64Enc, _dec: bkB64Dec
  };
})();
