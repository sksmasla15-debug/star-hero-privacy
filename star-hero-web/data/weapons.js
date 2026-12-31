/* 별빛 용사 키우기 v2 — 무기 어댑터 (PREVIEW 2026-12-24 · 3부위 장비 개편)
   · 기존 6자루(2.5× 늘린 대검 w0_1..w5_1)는 ZIP (8) 24자루(normal_1 .. constellation_4)로 교체됐다.
   · 데이터 원본: window.V2Equip3 (data/equip3.js) + window.V2PackEquip (data/pack_equip.js — 64×172 정규화 스프라이트 인라인)
   · 렌더러 호환: LIST[].img / geo(id) / DEFAULT_EQ — 영웅이 드는 검은 S.weapon → 이 어댑터 → V2Equip3 */
window.V2Weapons = (function () {
  'use strict';
  var E = window.V2Equip3;
  var TIERS = E.GRADES;
  var LIST = E.list('weapon').map(function (it) {
    return { id: it.id, tier: it.grade, name: it.name, atkPct: it.base, img: it.img, geo: it.geo, sub: it.sub, stage: it.stage };
  });
  var RATES = E.RATES;
  var COST_ONE = E.COST_ONE, COST_FIVE = E.COST_FIVE;
  var DEFAULT_EQ = E.DEFAULT_EQ.weapon;
  var BY = {};
  for (var i = 0; i < LIST.length; i++) BY[LIST[i].id] = LIST[i];
  function byId(id) { return BY[id] || null; }
  function tier(id) { var w = BY[id]; return w ? w.tier : -1; }
  function atkPct(id) { var w = BY[id]; return w ? w.atkPct : 0; }
  function geo(id) { var w = BY[id]; return w ? w.geo : null; }
  function name(id) { var w = BY[id]; return w ? w.name : ''; }
  function tierInfo(ix) { return TIERS[Math.max(0, Math.min(TIERS.length - 1, ix | 0))]; }
  // 소환 1회 — 등급 확률표(RATES %) → 그 등급의 4단계 중 균등 선택
  function roll(rand) {
    var t = E.rollTier(rand);
    var pool = LIST.filter(function (w) { return w.tier === t; });
    if (!pool.length) pool = [LIST[0]];
    var r2 = (rand == null ? Math.random() : rand);
    return pool[Math.floor(r2 * 977) % pool.length].id;
  }
  var ALL = LIST.map(function (w) { return w.id; });
  return {
    TIERS: TIERS, LIST: LIST, RATES: RATES, COST_ONE: COST_ONE, COST_FIVE: COST_FIVE, DEFAULT_EQ: DEFAULT_EQ,
    byId: byId, tier: tier, atkPct: atkPct, geo: geo, name: name, tierInfo: tierInfo, roll: roll, ALL: ALL,
  };
})();
