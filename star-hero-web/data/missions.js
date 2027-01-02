/* 별빛 용사 키우기 v2 — 📋💎 별빛 다이아 미션 · 고유 업적 (일일 | 주간 | 업적) — 2026-12-25 PREVIEW
   · 다이아 수급처: 일일 미션(매일 자정 로컬 리셋) · 주간 미션(매주 월요일 로컬 리셋) · 고유 업적(영구 1회)
   · 저장 키 5개 — 모두 v2.missions.* (기존 v2.* 키는 읽지도 쓰지도 않는다)
       v2.missions.daily    {"date":"YYYY-MM-DD","c":{kills,boss,casts,upLv,enh,clears,daily,summons,merges}}
       v2.missions.weekly   {"week":"YYYY-Www","c":{...}}
       v2.missions.all      누적 카운터 {kills,boss,casts,upLv,enh,clears,daily,summons,merges,maxStage,maxLv,maxCrit,bestWeapon}
       v2.missions.claimed  {"d":{id:1},"w":{id:1},"a":{id:1}}  수령 완료 표시
       v2.missions.synced   "1" — 기존 세이브 자동 이관(누적 업적 즉시 수령 가능) 1회 플래그
   · DOM·화면은 app.js(#missionModal)가 그리고, 여기는 데이터·진행·수령 로직만 담당한다. */
window.V2Missions = (function () {
  'use strict';

  const KEYS = {
    daily: 'v2.missions.daily', weekly: 'v2.missions.weekly', all: 'v2.missions.all',
    claimed: 'v2.missions.claimed', synced: 'v2.missions.synced',
  };
  const COUNTERS = ['kills', 'boss', 'casts', 'upLv', 'enh', 'clears', 'daily', 'summons', 'merges'];

  // ── 일일 미션 (매일 로컬 YYYY-MM-DD 바뀌면 리셋) ──
  // v3.1 P0 — 일일 미션 다이아 총량 260 → 150 (개별 100 + 올클리어 50) · 장기 보상은 주간으로 이동
  const DAILY_BONUS = { id: 'd_all', name: '일일 올클리어 보너스', reward: 5000 };   // v3.7 다이아 ×100
  const DAILY = [
    { id: 'd_kill_50',  name: '몬스터 처치 50마리',   key: 'kills',   goal: 50,  reward: 1200 },
    { id: 'd_kill_200', name: '몬스터 처치 200마리',  key: 'kills',   goal: 200, reward: 2400 },
    { id: 'd_cast_20',  name: '스킬 시전 20회',       key: 'casts',   goal: 20,  reward: 1400 },
    { id: 'd_enh_5',    name: '장비 강화 5회',        key: 'enh',     goal: 5,   reward: 1400 },
    { id: 'd_clear_3',  name: '스테이지 클리어 3회',  key: 'clears',  goal: 3,   reward: 2000 },
    { id: 'd_daily_1',  name: '무료 보급 받기 1회',   key: 'daily',   goal: 1,   reward: 1600 },
  ];

  // ── 주간 미션 (매주 월요일 로컬 00:00 · ISO 주 YYYY-Www 바뀌면 리셋) ──
  const WEEKLY_BONUS = { id: 'w_all', name: '주간 올클리어 보너스', reward: 38000 };   // v3.1 — 일일 축소분 일부를 주간 보너스로 보강(300→380)
  const WEEKLY = [
    { id: 'w_kill_1000', name: '몬스터 처치 1,000마리', key: 'kills',   goal: 1000, reward: 15000 },
    { id: 'w_boss_10',   name: '보스 처치 10마리',      key: 'boss',    goal: 10,   reward: 12000 },
    { id: 'w_cast_150',  name: '스킬 시전 150회',       key: 'casts',   goal: 150,  reward: 10000 },
    { id: 'w_summon_10', name: '장비·스킬 소환 10회',   key: 'summons', goal: 10,   reward: 10000 },
    { id: 'w_merge_5',   name: '장비 합성 5회',         key: 'merges',  goal: 5,    reward: 12000 },
    { id: 'w_uplv_50',   name: '강화 레벨업 50회',      key: 'upLv',    goal: 50,   reward: 10000 },
  ];

  // ── 고유 업적 (영구 · 등급별 1회 수령 · 기존 세이브는 로드 시 자동 이관) ──
  const GRADE_NAMES = ['일반', '희귀', '영웅', '전설', '신화', '성좌'];
  const ACH = [
    { id: 'kills', name: '몬스터 처치', icon: '⚔️', metric: 'kills', unit: '마리',
      tiers: [{ g: 100, r: 3000 }, { g: 500, r: 6000 }, { g: 2000, r: 12000 }, { g: 10000, r: 25000 }] },
    { id: 'stage', name: '최고 스테이지', icon: '🏰', metric: 'maxStage', unit: '스테이지',
      tiers: [{ g: 10, r: 5000 }, { g: 20, r: 10000 }, { g: 30, r: 15000 }, { g: 40, r: 30000 }] },
    { id: 'level', name: '캐릭터 레벨', icon: '⭐', metric: 'maxLv', unit: 'Lv',
      tiers: [{ g: 20, r: 4000 }, { g: 40, r: 8000 }, { g: 60, r: 12000 }, { g: 100, r: 20000 }] },
    { id: 'crit', name: '치명타 확률 강화', icon: '🎯', metric: 'maxCrit', unit: 'Lv',
      tiers: [{ g: 100, r: 5000 }, { g: 300, r: 10000 }, { g: 600, r: 20000 }, { g: 1000, r: 50000 }] },
    { id: 'weapon', name: '무기 최고 등급', icon: '🗡️', metric: 'bestWeapon', unit: '등급', gradeName: true,
      tiers: [{ g: 1, r: 3000 }, { g: 2, r: 6000 }, { g: 3, r: 12000 }, { g: 4, r: 20000 }, { g: 5, r: 40000 }] },
    { id: 'enh', name: '누적 장비 강화', icon: '🔨', metric: 'enh', unit: '회',
      tiers: [{ g: 10, r: 3000 }, { g: 50, r: 8000 }, { g: 200, r: 15000 }] },
    { id: 'merge', name: '누적 장비 합성', icon: '🧪', metric: 'merges', unit: '회',
      tiers: [{ g: 3, r: 3000 }, { g: 10, r: 8000 }, { g: 30, r: 15000 }] },
    { id: 'casts', name: '누적 스킬 시전', icon: '✨', metric: 'casts', unit: '회',
      tiers: [{ g: 100, r: 4000 }, { g: 500, r: 10000 }, { g: 2000, r: 20000 }] },
  ];
  // 🧹 2026-12-27 — 누적 처치·스테이지·레벨 업적은 ≡ → 🏆 업적(앱 업적 5그룹 26등급)으로 일원화.
  //   · 미션 모달의 업적 탭에서는 이 3그룹만 숨긴다 (겹침 0 · 고유 업적 5그룹만 표시)
  //   · 저장 v2.missions.all·v2.missions.claimed 는 절대 삭제·변경하지 않는다 (기존 수령 기록·카운터 100% 보존 · 호환)
  const ACH_OVERLAP = ['kills', 'stage', 'level'];
  // 업적 id = '<group>_<tierIndex>' (예: crit_3 = 치명타 확률 Lv.1000)
  ACH.forEach(function (grp) {
    grp.tiers.forEach(function (t, i) {
      t.id = grp.id + '_' + i;
      t.label = grp.gradeName ? GRADE_NAMES[t.g] : (t.g.toLocaleString('en-US') + grp.unit);
    });
  });

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  // 로컬 날짜 YYYY-MM-DD
  function dayKey(ms) {
    const d = new Date(ms == null ? Date.now() : ms);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  // 로컬 기준 ISO 8601 주 — 월요일에 바뀐다. 'YYYY-Www'
  function weekKey(ms) {
    const d = new Date(ms == null ? Date.now() : ms);
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = t.getUTCDay() || 7;                 // 월=1 … 일=7
    t.setUTCDate(t.getUTCDate() + 4 - dayNum);         // 이 주의 목요일
    const y = t.getUTCFullYear();
    const yStart = new Date(Date.UTC(y, 0, 1));
    const wk = Math.ceil((((t - yStart) / 86400000) + 1) / 7);
    return y + '-W' + pad2(wk);
  }

  function num(v) { const n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : n; }
  function zeroCounters() { const o = {}; COUNTERS.forEach(function (k) { o[k] = 0; }); return o; }
  function normCounters(c) { const o = zeroCounters(); if (c && typeof c === 'object') for (const k in o) o[k] = num(c[k]); return o; }
  function zeroAll() {
    const o = zeroCounters();
    o.maxStage = 0; o.maxLv = 1; o.maxCrit = 0; o.bestWeapon = 0;
    return o;
  }

  function create(opts) {
    opts = opts || {};
    const ls = opts.ls || (typeof localStorage !== 'undefined' ? localStorage : null);
    const nowFn = opts.now || function () { return Date.now(); };
    const snapshot = opts.snapshot || function () { return {}; };
    const onReward = opts.onReward || function () {};
    const onChange = opts.onChange || function () {};

    let ver = 0;   // 상태 변경 번호 — app.js 배지가 매 프레임 목록을 다시 만들지 않게
    function bump() { ver = (ver + 1) & 0x3fffffff; }

    const st = {
      day: '', week: '',
      daily: zeroCounters(), weekly: zeroCounters(), all: zeroAll(),
      claimed: { d: {}, w: {}, a: {} },
      synced: false,
    };

    function get(k) { try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } }
    function set(k, v) { try { if (ls) ls.setItem(k, v); } catch (e) { /* noop */ } }
    function readJson(k, def) { try { const raw = get(k); if (!raw) return def; const o = JSON.parse(raw); return (o && typeof o === 'object') ? o : def; } catch (e) { return def; } }

    function load() {
      const d = readJson(KEYS.daily, null);
      if (d) { st.day = String(d.date || ''); st.daily = normCounters(d.c); }
      const w = readJson(KEYS.weekly, null);
      if (w) { st.week = String(w.week || ''); st.weekly = normCounters(w.c); }
      const a = readJson(KEYS.all, null);
      st.all = zeroAll();
      if (a) for (const k in st.all) st.all[k] = num(a[k]);
      if (st.all.maxLv < 1) st.all.maxLv = 1;
      const c = readJson(KEYS.claimed, null);
      if (c) {
        ['d', 'w', 'a'].forEach(function (t) { const src = c[t]; if (src && typeof src === 'object') for (const id in src) if (src[id]) st.claimed[t][id] = 1; });
      }
      st.synced = get(KEYS.synced) === '1';
    }

    function saveDaily() { set(KEYS.daily, JSON.stringify({ date: st.day, c: st.daily })); }
    function saveWeekly() { set(KEYS.weekly, JSON.stringify({ week: st.week, c: st.weekly })); }
    function saveAll() { set(KEYS.all, JSON.stringify(st.all)); }
    function saveClaimed() { set(KEYS.claimed, JSON.stringify(st.claimed)); }

    // 날짜·주가 바뀌면 일일/주간 카운터 + 수령 표시를 리셋 (업적·누적은 그대로)
    function rollover() {
      const dk = dayKey(nowFn()), wk = weekKey(nowFn());
      let changed = false;
      if (st.day !== dk) { st.day = dk; st.daily = zeroCounters(); st.claimed.d = {}; saveDaily(); saveClaimed(); changed = true; bump(); }
      if (st.week !== wk) { st.week = wk; st.weekly = zeroCounters(); st.claimed.w = {}; saveWeekly(); saveClaimed(); changed = true; bump(); }
      return changed;
    }

    // 기존 세이브 → 영구 업적 누적값 이관 (딱 1회 · v2.missions.synced)
    function syncFromSave() {
      if (st.synced) return false;
      const sn = snapshot() || {};
      st.all.kills = Math.max(st.all.kills, num(sn.kills));
      st.all.maxStage = Math.max(st.all.maxStage, num(sn.stage));
      st.all.maxLv = Math.max(st.all.maxLv, num(sn.level));
      st.all.maxCrit = Math.max(st.all.maxCrit, num(sn.lvCrit));
      st.all.bestWeapon = Math.max(st.all.bestWeapon, num(sn.bestWeapon));
      st.all.enh = Math.max(st.all.enh, num(sn.enhSum));
      st.synced = true;
      set(KEYS.synced, '1');
      saveAll();
      return true;
    }

    // 열 때·틱마다: 리셋 확인 + 항상 최신인 진행값(처치·최고 스테이지·레벨·치확·무기 등급·장비 강화 합)을 누적에 반영
    function refresh() {
      const rolled = rollover();
      const sn = snapshot() || {};
      let dirty = rolled;
      function lift(k, v) { const n = num(v); if (n > st.all[k]) { st.all[k] = n; dirty = true; } }
      lift('kills', sn.kills); lift('maxStage', sn.stage); lift('maxLv', sn.level);
      lift('maxCrit', sn.lvCrit); lift('bestWeapon', sn.bestWeapon); lift('enh', sn.enhSum);
      if (dirty) { saveAll(); bump(); }
      return dirty;
    }

    function track(key, n) {
      if (COUNTERS.indexOf(key) < 0) return false;
      const add = Math.max(0, Math.round(n == null ? 1 : +n || 0));
      if (!add) return false;
      rollover();
      st.daily[key] += add; st.weekly[key] += add; st.all[key] += add;
      saveDaily(); saveWeekly(); saveAll();
      bump();
      onChange();
      return true;
    }

    function ck(tab) { return tab === 'daily' ? 'd' : (tab === 'weekly' ? 'w' : 'a'); }
    function claimed(tab, id) { return !!st.claimed[ck(tab)][id]; }

    // ── 진행/수령 가능 목록 만들기 ──
    function buildRow(tab, def, cur) {
      const c = Math.min(cur, def.goal);
      return {
        id: def.id, name: def.name, cur: cur, goal: def.goal, reward: def.reward,
        pct: Math.max(0, Math.min(100, Math.round((c / def.goal) * 100))),
        claimed: claimed(tab, def.id),
        can: cur >= def.goal && !claimed(tab, def.id),
        done: cur >= def.goal,
      };
    }
    function listTab(tab) {
      const defs = tab === 'daily' ? DAILY : WEEKLY;
      const bonusDef = tab === 'daily' ? DAILY_BONUS : WEEKLY_BONUS;
      const ct = tab === 'daily' ? st.daily : st.weekly;
      const rows = defs.map(function (d) { return buildRow(tab, d, ct[d.key] | 0); });
      const doneCount = rows.filter(function (r) { return r.claimed; }).length;
      const bonus = buildRow(tab, { id: bonusDef.id, name: bonusDef.name, goal: defs.length, reward: bonusDef.reward }, doneCount);
      return { tab: tab, rows: rows, bonus: bonus };
    }
    // 미션 모달 업적 탭 목록 — 기본은 고유 업적만(겹치는 처치·스테이지·레벨 제외). includeHidden=true 면 전체(검증용)
    function listAch(includeHidden) {
      return ACH.filter(function (grp) { return includeHidden || ACH_OVERLAP.indexOf(grp.id) < 0; }).map(function (grp) {
        const cur = num(st.all[grp.metric]);
        const tiers = grp.tiers.map(function (t) {
          const c = Math.min(cur, t.g);
          return {
            id: t.id, label: t.label, goal: t.g, cur: cur, reward: t.r,
            pct: Math.max(0, Math.min(100, Math.round((c / t.g) * 100))),
            claimed: claimed('a', t.id),
            can: cur >= t.g && !claimed('a', t.id),
            done: cur >= t.g,
          };
        });
        return { id: grp.id, name: grp.name, icon: grp.icon, unit: grp.unit, cur: cur, tiers: tiers };
      });
    }
    // 탭 하나의 '받을 수 있는 것' 목록 [{ tab, id, reward }]
    function claimables(tab) {
      const out = [];
      if (tab === 'daily' || tab === 'weekly') {
        const l = listTab(tab);
        l.rows.forEach(function (r) { if (r.can) out.push({ tab: tab, id: r.id, reward: r.reward }); });
        // 보너스: 일반 미션을 전부 '수령'했으면(이미 받은 것 포함) 받을 수 있다
        if (l.rows.every(function (r) { return r.claimed; }) && !l.bonus.claimed) out.push({ tab: tab, id: l.bonus.id, reward: l.bonus.reward });
      } else if (tab === 'ach') {
        listAch().forEach(function (g) { g.tiers.forEach(function (t) { if (t.can) out.push({ tab: 'ach', id: t.id, reward: t.reward }); }); });
      }
      return out;
    }
    function allClaimables() {
      return claimables('daily').concat(claimables('weekly'), claimables('ach'));
    }
    function badge() { return allClaimables().length; }
    function claimableGems(tab) { return claimables(tab).reduce(function (a, x) { return a + x.reward; }, 0); }

    function claim(tab, id) {
      rollover();
      const list = claimables(tab);
      const hit = list.find(function (x) { return x.id === id; });
      if (!hit) return { ok: false, reason: 'not_claimable', tab: tab, id: id };
      st.claimed[ck(tab)][id] = 1;
      saveClaimed();
      bump();
      onReward(hit.reward, hit.tab, hit.id);
      onChange();
      return { ok: true, tab: hit.tab, id: hit.id, reward: hit.reward };
    }
    // 모두 받기 — 지금 받을 수 있는 전부(올클리어 보너스 포함)를 한 번에. 일반 미션을 다 받으면 보너스가 열리므로 반복해서 훑는다.
    function claimAll(tab) {
      rollover();
      let count = 0, gems = 0; const ids = [];
      let guard = 0;
      while (guard++ < 64) {
        const list = claimables(tab);
        if (!list.length) break;
        // 보너스는 일반 미션을 모두 받은 뒤 마지막에
        list.sort(function (a, b) { return (/_all$/.test(a.id) ? 1 : 0) - (/_all$/.test(b.id) ? 1 : 0); });
        for (const x of list) {
          if (st.claimed[ck(x.tab)][x.id]) continue;
          st.claimed[ck(x.tab)][x.id] = 1;
          count++; gems += x.reward; ids.push(x.id);
          saveClaimed();
          onReward(x.reward, x.tab, x.id);
        }
      }
      bump();
      onChange();
      return { ok: count > 0, tab: tab, count: count, gems: gems, ids: ids };
    }

    // 검증용 — 일일/주간 카운터를 직접 지정(시뮬레이션·캡처)
    function debugSet(tab, key, v) {
      rollover();
      if (key === 'maxStage') st.all.maxStage = num(v);
      else if (key === 'maxLv') st.all.maxLv = num(v);
      else if (key === 'maxCrit') st.all.maxCrit = num(v);
      else if (key === 'bestWeapon') st.all.bestWeapon = num(v);
      else if (COUNTERS.indexOf(key) >= 0) {
        st.all[key] = num(v);
        if (tab === 'daily') st.daily[key] = num(v);
        if (tab === 'weekly') st.weekly[key] = num(v);
      }
      saveDaily(); saveWeekly(); saveAll();
      bump();
      onChange();
      return true;
    }
    function resetAll() {
      st.daily = zeroCounters(); st.weekly = zeroCounters(); st.all = zeroAll();
      st.claimed = { d: {}, w: {}, a: {} };
      st.day = dayKey(nowFn()); st.week = weekKey(nowFn());
      saveDaily(); saveWeekly(); saveAll(); saveClaimed();
      bump();
      onChange();
      return true;
    }

    load();
    syncFromSave();
    rollover();

    return {
      KEYS: KEYS, DAILY: DAILY, WEEKLY: WEEKLY, ACH: ACH, ACH_OVERLAP: ACH_OVERLAP, DAILY_BONUS: DAILY_BONUS, WEEKLY_BONUS: WEEKLY_BONUS,
      state: function () { return JSON.parse(JSON.stringify(st)); },
      day: function () { return dayKey(nowFn()); },
      week: function () { return weekKey(nowFn()); },
      refresh: refresh, rollover: rollover, track: track, claim: claim, claimAll: claimAll, version: function () { return ver; },
      listTab: listTab, listAch: listAch, claimables: claimables, allClaimables: allClaimables,
      badge: badge, claimableGems: claimableGems, debugSet: debugSet, resetAll: resetAll,
    };
  }

  return { KEYS: KEYS, DAILY: DAILY, WEEKLY: WEEKLY, ACH: ACH, ACH_OVERLAP: ACH_OVERLAP, DAILY_BONUS: DAILY_BONUS, WEEKLY_BONUS: WEEKLY_BONUS, GRADE_NAMES: GRADE_NAMES,
    dayKey: dayKey, weekKey: weekKey, create: create };
})();
