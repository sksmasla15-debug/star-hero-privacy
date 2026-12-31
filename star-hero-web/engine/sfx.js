/* 별빛 용사 키우기 v2 — engine/sfx.js
   순수 Web Audio 합성 사운드 보드 + 4테마 루프 BGM (외부 오디오 파일 0개 · 이미지/MP3 없음)
   ────────────────────────────────────────────────────────────────────────────────
   · window.V2Sfx.create(opts)        → 라이브 보드 (AudioContext · 모바일 자동재생 잠금 해제)
   · window.V2Sfx.createOffline(ctx)  → OfflineAudioContext 렌더 보드 (라이브와 '똑같은' 합성 함수)
   · 신호 흐름: [SFX 보이스] → sfxBus ┐
                                              ├→ DynamicsCompressor → soft-clip→ master → destination
                [BGM 보이스] → bgmBus ┘
   · 안전장치: 마스터 컴프레서 · tanh 소프트 클리퍼 · 동시 보이스 상한(maxVoices) ·
               채널별 쓰로틀(연타/2× 배속에서도 찢어짐·클리핑 없음) · 전체 음소거(v2.mute) · BGM 개별 토글(v2.bgm)
   · 결정성: 이 파일은 Math.random 을 절대 쓰지 않는다(자체 xorshift PRNG) → 전투 RNG·1×===2× 결정성에 영향 0.
   · 렌더/FX 사이드이펙트 전용: 게임 상태(S)를 읽지도 쓰지도 않는다. */
(function () {
  'use strict';

  var VERSION = 'v2-sfx-1.0.1';   // v2.8.1 #15: 보이스 상한 40→80 + 지배적 타격(성운 일격·성운+크리·4테마 적 공격) 보이스 절감

  // ───────── 믹싱 기본값 (마스터 컴프레서 + 버스 게인) ─────────
  var MIX = {
    master: 0.80,
    sfx: 0.92,
    bgm: 0.48,                         // 배경음은 효과음 밑에 낮게 깔린다
    comp: { threshold: -16, knee: 20, ratio: 7, attack: 0.003, release: 0.2 },
    clipK: 1.45,                       // tanh 소프트 클리퍼 계수 (하드 클리핑 0)
    maxVoices: 80,                     // SFX 동시 보이스(오실레이터/노이즈 소스) 상한 (v2.8.1 #15: 40→80)
  };

  var BGM_KEYS = ['forest', 'snow', 'volcano', 'temple'];

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  // ════════════════════════════════════════════════════════════════════════════
  //  1) 그래프 · 엔진 (라이브 / 오프라인 공용)
  // ════════════════════════════════════════════════════════════════════════════
  function makeGraph(ctx) {
    var g = { ctx: ctx };
    g.master = ctx.createGain(); g.master.gain.value = MIX.master;
    g.comp = ctx.createDynamicsCompressor();
    g.comp.threshold.value = MIX.comp.threshold;
    g.comp.knee.value = MIX.comp.knee;
    g.comp.ratio.value = MIX.comp.ratio;
    g.comp.attack.value = MIX.comp.attack;
    g.comp.release.value = MIX.comp.release;
    // tanh 소프트 클리퍼 — 컴프레서를 통과한 어떤 피크도 ±1 위로 못 나간다 (하드 클리핑 0)
    g.clip = ctx.createWaveShaper();
    var N = 4097, curve = new Float32Array(N), norm = Math.tanh(MIX.clipK);
    for (var i = 0; i < N; i++) {
      var x = (i / (N - 1)) * 2 - 1;
      curve[i] = Math.tanh(MIX.clipK * x) / norm;
    }
    g.clip.curve = curve;
    g.clip.oversample = '2x';
    g.sfxBus = ctx.createGain(); g.sfxBus.gain.value = MIX.sfx;
    g.bgmBus = ctx.createGain(); g.bgmBus.gain.value = MIX.bgm;
    g.sfxBus.connect(g.comp);
    g.bgmBus.connect(g.comp);
    g.comp.connect(g.clip);
    g.clip.connect(g.master);
    g.master.connect(ctx.destination);
    return g;
  }

  function makeEngine(ctx, o) {
    o = o || {};
    var g = makeGraph(ctx);
    var e = {
      ctx: ctx, g: g, sr: ctx.sampleRate, live: !!o.live,
      seed: (o.seed || 0x51F0A11) >>> 0,
      maxVoices: o.maxVoices || MIX.maxVoices,
      active: [],          // 라이브: 진행 중 보이스 종료 시각 목록
      spawned: 0, dropped: 0, bgmNotes: 0, noiseBuf: null,
    };

    // 자체 PRNG — Math.random 미사용 (전투 RNG 순서 보존)
    e.rand = function () {
      var x = e.seed;
      x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
      e.seed = x;
      return x / 4294967296;
    };

    e.reserve = function (end, isBgm) {
      if (!e.live || isBgm) { e.spawned++; if (isBgm) e.bgmNotes++; return true; }
      var now = e.ctx.currentTime, a = e.active, i;
      if (a.length > 64) {
        for (i = a.length - 1; i >= 0; i--) if (a[i] <= now) a.splice(i, 1);
      } else {
        for (i = 0; i < a.length; i++) { if (a[i] <= now) { a.splice(i, 1); i--; } }
      }
      if (a.length >= e.maxVoices) { e.dropped++; return false; }
      a.push(end); e.spawned++;
      return true;
    };

    e.noiseData = function () {
      if (e.noiseBuf) return e.noiseBuf;
      var sr = e.sr, len = Math.floor(sr * 1.2);
      var buf = ctx.createBuffer(1, len, sr);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = e.rand() * 2 - 1;
      e.noiseBuf = buf;
      return buf;
    };

    // ── 기본 프리미티브: tone(오실레이터) · noise(필터 노이즈) ──
    // p = { type, f0, f1, dur, vol, a, rel, hold, filt:{type,f0,f1,q}, bus:'bgm', bgm:true, curve:'lin' }
    e.tone = function (t, p) {
      var dur = Math.max(0.012, p.dur || 0.1);
      if (!e.reserve(t + dur + 0.04, !!(p.bus === 'bgm' || p.bgm))) return null;
      var c = e.ctx;
      var osc = c.createOscillator();
      osc.type = p.type || 'sine';
      var f0 = Math.max(18, p.f0 || 440);
      var f1 = Math.max(18, p.f1 != null ? p.f1 : f0);
      osc.frequency.setValueAtTime(f0, t);
      if (Math.abs(f1 - f0) > 0.01) {
        if (p.curve === 'lin') osc.frequency.linearRampToValueAtTime(f1, t + dur);
        else osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
      }
      if (p.detune) osc.detune.setValueAtTime(p.detune, t);
      var tail = osc;
      if (p.filt) {
        var bq = c.createBiquadFilter();
        bq.type = p.filt.type || 'lowpass';
        bq.Q.value = p.filt.q == null ? 0.8 : p.filt.q;
        bq.frequency.setValueAtTime(Math.max(24, p.filt.f0 || 1200), t);
        if (p.filt.f1 != null) bq.frequency.exponentialRampToValueAtTime(Math.max(24, p.filt.f1), t + dur);
        tail.connect(bq); tail = bq;
      }
      var gn = c.createGain();
      envGain(gn.gain, t, p.vol == null ? 0.15 : p.vol, dur, p.a == null ? 0.004 : p.a, p.rel || 0);
      tail.connect(gn);
      gn.connect(p.bus === 'bgm' ? g.bgmBus : g.sfxBus);
      osc.start(t); osc.stop(t + dur + 0.03);
      return osc;
    };

    e.noise = function (t, p) {
      var dur = Math.max(0.02, p.dur || 0.1);
      if (!e.reserve(t + dur + 0.04, !!(p.bus === 'bgm' || p.bgm))) return null;
      var c = e.ctx;
      var src = c.createBufferSource();
      src.buffer = e.noiseData();
      src.loop = true;
      src.playbackRate.value = p.rate || 1;
      var f = c.createBiquadFilter();
      f.type = p.type || 'bandpass';
      f.Q.value = p.q == null ? 1 : p.q;
      f.frequency.setValueAtTime(Math.max(24, p.f0 || 1200), t);
      if (p.f1 != null) f.frequency.exponentialRampToValueAtTime(Math.max(24, p.f1), t + dur);
      var gn = c.createGain();
      envGain(gn.gain, t, p.vol == null ? 0.2 : p.vol, dur, p.a == null ? 0.004 : p.a, p.rel || 0);
      src.connect(f); f.connect(gn);
      gn.connect(p.bus === 'bgm' ? g.bgmBus : g.sfxBus);
      var off = e.rand() * 0.9;
      src.start(t, off); src.stop(t + dur + 0.03);
      return src;
    };

    // 별가루 — 아주 작은 고음 사인 핑 여러 개 (fLo~fHi · spread 초 안에 흩뿌림)
    e.sparkle = function (t, p) {
      var n = p.n || 5, spread = p.spread || 0.3;
      for (var i = 0; i < n; i++) {
        var f = p.fLo + e.rand() * (p.fHi - p.fLo);
        var dt = e.rand() * spread;
        e.tone(t + dt, { type: 'sine', f0: f, f1: f * 0.985, dur: p.dur || 0.12, vol: (p.vol || 0.05) * (0.6 + e.rand() * 0.7), a: 0.002, bus: p.bus });
      }
    };

    return e;
  }

  // 강도 엔벨로프: 0.0001 → (a초) vol → (유지) → dur 끝에 0.0001
  function envGain(param, t, vol, dur, a, rel) {
    vol = Math.max(0.0002, vol);
    a = Math.max(0.0008, Math.min(a == null ? 0.004 : a, dur * 0.85));
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(vol, t + a);
    if (rel && rel > 0) {
      var r0 = Math.max(t + a + 0.001, t + dur - rel);
      param.setValueAtTime(vol, r0);
      param.exponentialRampToValueAtTime(0.0001, t + dur);
    } else {
      param.exponentialRampToValueAtTime(0.0001, t + dur);
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  //  2) 효과음 카탈로그 — 모두 (engine, 절대시각 t, args) 함수
  // ════════════════════════════════════════════════════════════════════════════
  var SFX = {};

  // ── 아주 절제된 UI 틱 ──
  SFX.ui = function (e, t) {
    var p = 1 + (e.rand() - 0.5) * 0.025;
    e.tone(t, { type: 'triangle', f0: 1480 * p, f1: 1120 * p, dur: 0.036, vol: 0.05, a: 0.002 });
    e.tone(t, { type: 'sine', f0: 2960 * p, f1: 2240 * p, dur: 0.02, vol: 0.016, a: 0.0015 });
  };

  // ── 평타 3연타 베기 — 1타 위베기(↑) · 2타 J자 아래베기(↓↘) · 3타 관통 찌르기(→) ──
  SFX.swing1 = function (e, t) {
    var p = 1 + (e.rand() - 0.5) * 0.09;
    e.noise(t, { dur: 0.15, f0: 520 * p, f1: 2700 * p, q: 1.5, vol: 0.28, a: 0.02 });
    e.noise(t + 0.01, { dur: 0.10, f0: 1500 * p, f1: 4600 * p, q: 3.2, vol: 0.11, a: 0.014 });
    e.tone(t, { type: 'triangle', f0: 210 * p, f1: 430 * p, dur: 0.10, vol: 0.045, a: 0.02 });
  };
  SFX.swing2 = function (e, t) {
    var p = 1 + (e.rand() - 0.5) * 0.09;
    e.noise(t, { dur: 0.18, f0: 3100 * p, f1: 520 * p, q: 2.0, vol: 0.30, a: 0.012 });
    e.noise(t + 0.05, { dur: 0.12, f0: 1400 * p, f1: 420 * p, q: 2.6, vol: 0.15, a: 0.01 });
    e.tone(t, { type: 'triangle', f0: 560 * p, f1: 240 * p, dur: 0.12, vol: 0.05, a: 0.01 });
  };
  SFX.swing3 = function (e, t) {
    var p = 1 + (e.rand() - 0.5) * 0.09;
    e.noise(t, { dur: 0.085, f0: 2100 * p, f1: 6400 * p, q: 3.6, vol: 0.26, a: 0.006 });
    e.tone(t, { type: 'triangle', f0: 3300 * p, f1: 2350 * p, dur: 0.11, vol: 0.05, a: 0.004 });
    e.tone(t, { type: 'sine', f0: 118, f1: 62, dur: 0.17, vol: 0.2, a: 0.008 });
    e.noise(t, { dur: 0.15, f0: 640, f1: 190, q: 0.8, vol: 0.22, a: 0.012 });
  };

  // ── 🌌 성운의 일격 — 별빛 차임 아르페지오 + 깊은 서브베이스 임팩트 (다른 타격과 확실히 구분) ──
  //   · v2.8.1 #15: 2× 고층에서 100% 크리·성운이 매 타격에 터져 보이스가 포화되던 문제 → 아르페지오의 아주 작은 배음(f×2.76)과 별가루 수를 줄여 보이스 사용량을 대폭 절감(음색 정체성은 유지)
  var NEB_ARP = [86, 90, 93, 98, 102];                 // D6 · F#6 · A6 · D7 · F#7
  SFX.nebulaStrike = function (e, t, p) {
    p = p || 1;
    e.tone(t, { type: 'sine', f0: 96 * p, f1: 30, dur: 0.56, vol: 0.5, a: 0.006 });           // 서브베이스 임팩트
    e.tone(t, { type: 'triangle', f0: 240 * p, f1: 72, dur: 0.16, vol: 0.14, a: 0.004 });     // 중음 임팩트 (폰 스피커 보강)
    e.tone(t + 0.01, { type: 'triangle', f0: 190 * p, f1: 40, dur: 0.34, vol: 0.2, a: 0.006 });
    e.noise(t, { dur: 0.42, f0: 340, f1: 46, q: 0.6, vol: 0.3, a: 0.008, type: 'lowpass' });
    for (var i = 0; i < NEB_ARP.length; i++) {                                               // 별빛 차임 아르페지오 (메인 사인 1보이스 × 5음)
      var tt = t + 0.015 + i * 0.038, f = mtof(NEB_ARP[i]) * p;
      e.tone(tt, { type: 'sine', f0: f, f1: f, dur: 0.44, vol: 0.1, a: 0.003 });
    }
    e.sparkle(t + 0.2, { n: 4, spread: 0.5, fLo: 2600, fHi: 7200, dur: 0.16, vol: 0.035 });
    e.noise(t, { dur: 0.22, f0: 6200, f1: 900, q: 1.3, vol: 0.15, a: 0.006 });
  };

  // ── 피격(일반) / 치명타(금속성 링) / 성운의 일격 ──
  SFX.hit = function (e, t, a) {
    var kind = clamp((a && a.kind) | 0 || 1, 1, 3);
    var crit = !!(a && a.crit), nebula = !!(a && a.nebula);
    var p = 1 + (e.rand() - 0.5) * 0.07;
    var k = kind;
    var base = [172, 152, 128][k - 1] * p;
    var heavy = k === 3 ? 1.18 : 1;
    // 묵직한 저음 펀치
    e.tone(t, { type: 'sine', f0: base, f1: 44, dur: 0.11 + 0.02 * k, vol: 0.36 * heavy, a: 0.004 });
    e.tone(t, { type: 'triangle', f0: base * 1.6, f1: base * 0.75, dur: 0.07, vol: 0.2 * heavy, a: 0.002 });   // 폰 스피커에서도 들리는 중음 타격
    e.tone(t, { type: 'triangle', f0: base * 2.3, f1: 74, dur: 0.06, vol: 0.13 * heavy, a: 0.003 });
    // 짧은 노이즈 크랙
    e.noise(t, { dur: 0.05 + 0.014 * k, f0: [2500, 2100, 1500][k - 1] * p, f1: 360, q: 0.85, vol: 0.23 * heavy, a: 0.002 });
    if (k === 3) e.noise(t + 0.01, { dur: 0.16, f0: 520, f1: 110, q: 0.7, vol: 0.24, a: 0.012 });
    if (crit || nebula) {                                                                    // 치명타 — 날카로운 금속성 링 + 타격 보강
      // v2.8.1 #15: 성운이 함께 터질 땐 nebulaStrike의 차임 아르페지오가 이미 고음을 채우므로 중복되는 초고음 링 2개는 생략 (보이스 절약)
      if (!nebula) {
        e.tone(t + 0.002, { type: 'triangle', f0: 2093 * p, f1: 2093 * p, dur: 0.18, vol: 0.072, a: 0.003 });
        e.tone(t + 0.002, { type: 'sine', f0: 3136 * p, f1: 3136 * p, dur: 0.15, vol: 0.058, a: 0.003 });
      }
      e.tone(t, { type: 'sine', f0: 4300 * p, f1: 2900 * p, dur: 0.055, vol: 0.07, a: 0.002 });
      e.tone(t, { type: 'sine', f0: base * 1.1, f1: 50, dur: 0.14, vol: 0.12, a: 0.004 });
    }
    if (nebula) SFX.nebulaStrike(e, t + 0.004, p);
  };

  SFX.coin = function (e, t) {
    var p = 1 + (e.rand() - 0.5) * 0.03;
    e.tone(t, { type: 'sine', f0: 1480 * p, f1: 1976 * p, dur: 0.07, vol: 0.1, a: 0.003 });
    e.tone(t, { type: 'triangle', f0: 2960 * p, f1: 3952 * p, dur: 0.045, vol: 0.022, a: 0.002 });
  };

  SFX.kill = function (e, t) {
    var p = 1 + (e.rand() - 0.5) * 0.06;
    e.noise(t, { dur: 0.09, f0: 900 * p, f1: 220, q: 0.8, vol: 0.09, a: 0.004 });
    e.tone(t, { type: 'triangle', f0: 640 * p, f1: 190, dur: 0.11, vol: 0.13, a: 0.004 });
    e.tone(t + 0.04, { type: 'sine', f0: 1568 * p, f1: 1976 * p, dur: 0.07, vol: 0.07, a: 0.003 });
    e.tone(t + 0.095, { type: 'sine', f0: 1976 * p, f1: 2637 * p, dur: 0.08, vol: 0.055, a: 0.003 });
  };

  // ── 강화 성공 — 틱 상쾌한 상승음 (C6→E6→G6) ──
  SFX.upgrade = function (e, t) {
    var p = 1 + (e.rand() - 0.5) * 0.025;
    e.tone(t, { type: 'triangle', f0: 988 * p, f1: 1319 * p, dur: 0.06, vol: 0.13, a: 0.003 });
    e.noise(t, { dur: 0.035, f0: 3400, f1: 1500, q: 1.2, vol: 0.08, a: 0.002 });
    var seq = [1046.5, 1318.5, 1568.0];
    for (var i = 0; i < seq.length; i++) {
      var f = seq[i] * p, tt = t + 0.045 + i * 0.052;
      e.tone(tt, { type: 'triangle', f0: f, f1: f, dur: 0.16, vol: 0.125, a: 0.004 });
      e.tone(tt, { type: 'sine', f0: f * 2, f1: f * 2, dur: 0.1, vol: 0.032, a: 0.003 });
    }
    e.tone(t + 0.21, { type: 'sine', f0: 2093 * p, f1: 2093 * p, dur: 0.18, vol: 0.05, a: 0.003 });
  };

  SFX.deny = function (e, t) {
    e.tone(t, { type: 'sawtooth', f0: 176, f1: 118, dur: 0.13, vol: 0.1, a: 0.004, filt: { type: 'lowpass', f0: 900, q: 0.8 } });
    e.tone(t, { type: 'square', f0: 88, f1: 62, dur: 0.12, vol: 0.055, a: 0.004, filt: { type: 'lowpass', f0: 500, q: 0.8 } });
  };

  SFX.equip = function (e, t) {
    e.noise(t, { dur: 0.09, f0: 1900, f1: 620, q: 1.3, vol: 0.17, a: 0.004 });
    e.tone(t, { type: 'triangle', f0: 392, f1: 784, dur: 0.09, vol: 0.2, a: 0.004 });
    e.tone(t + 0.07, { type: 'triangle', f0: 784, f1: 1175, dur: 0.13, vol: 0.16, a: 0.004 });
    e.tone(t + 0.07, { type: 'sine', f0: 2349, f1: 2349, dur: 0.12, vol: 0.028, a: 0.002 });
  };

  // ── 무기 / 스킬 소환 — 등급이 오를수록 높고 화려한 마법진 ──
  SFX.summon = function (e, t, a) {
    var g = clamp((a && a.tier) | 0 || 1, 1, 6);
    var base = mtof(60 + (g - 1) * 2);
    e.noise(t, { dur: 0.3, f0: 520, f1: 3000 + g * 350, q: 1.3, vol: 0.19 + g * 0.012, a: 0.13 });
    var ratios = [1, 1.25, 1.5, 2.0];
    for (var i = 0; i < ratios.length; i++) {
      var f = base * ratios[i], tt = t + 0.05 + i * 0.055;
      e.tone(tt, { type: 'triangle', f0: f, f1: f, dur: 0.32, vol: 0.115, a: 0.005 });
      e.tone(tt, { type: 'sine', f0: f * 2, f1: f * 2, dur: 0.22, vol: 0.036, a: 0.004 });
    }
    if (g >= 4) {
      e.tone(t + 0.28, { type: 'sine', f0: base * 4, f1: base * 4, dur: 0.4, vol: 0.065, a: 0.004 });
      e.sparkle(t + 0.26, { n: 3 + g, spread: 0.35, fLo: 2200 + g * 300, fHi: 5200 + g * 500, dur: 0.18, vol: 0.032 });
    }
    if (g >= 5) e.tone(t + 0.02, { type: 'sine', f0: 110, f1: 55, dur: 0.35, vol: 0.2, a: 0.008 });
  };

  // ── 합성 성공 — 두 재료가 한 옥타브 위로 모이며 빛남 ──
  SFX.synth = function (e, t) {
    e.tone(t, { type: 'sine', f0: 330, f1: 660, dur: 0.2, vol: 0.13, a: 0.02 });
    e.tone(t, { type: 'sine', f0: 494, f1: 988, dur: 0.2, vol: 0.1, a: 0.02 });
    e.noise(t, { dur: 0.22, f0: 700, f1: 4200, q: 1.5, vol: 0.13, a: 0.15 });
    e.tone(t + 0.2, { type: 'triangle', f0: 1318.5, f1: 1318.5, dur: 0.3, vol: 0.15, a: 0.004 });
    e.tone(t + 0.2, { type: 'triangle', f0: 1975.5, f1: 1975.5, dur: 0.26, vol: 0.095, a: 0.004 });
    e.tone(t + 0.2, { type: 'sine', f0: 2637, f1: 2637, dur: 0.4, vol: 0.075, a: 0.003 });
    e.sparkle(t + 0.24, { n: 5, spread: 0.3, fLo: 2800, fHi: 6400, dur: 0.14, vol: 0.032 });
  };

  // ── 미션 보상 수령 — G5→B5→D6→G6 반짝 아르페지오 + 코인 ──
  SFX.claim = function (e, t) {
    var notes = [79, 83, 86, 91];
    for (var i = 0; i < notes.length; i++) {
      var f = mtof(notes[i]), tt = t + i * 0.055;
      e.tone(tt, { type: 'triangle', f0: f, f1: f, dur: 0.22, vol: 0.115, a: 0.004 });
      e.tone(tt, { type: 'sine', f0: f * 2, f1: f * 2, dur: 0.14, vol: 0.038, a: 0.003 });
    }
    e.tone(t + 0.05, { type: 'sine', f0: 1568, f1: 2093, dur: 0.08, vol: 0.085, a: 0.003 });
    e.tone(t + 0.25, { type: 'sine', f0: 2637, f1: 2637, dur: 0.3, vol: 0.05, a: 0.003 });
  };

  // ── 보상 상자 흔들림(달그락 달그락, 점점 세게) ──
  SFX.chestShake = function (e, t) {
    var ts = [0, 0.09, 0.18, 0.26];
    for (var i = 0; i < ts.length; i++) {
      e.noise(t + ts[i], { dur: 0.04, f0: 700 + i * 160, f1: 380, q: 2.2, vol: 0.075 + i * 0.028, a: 0.003 });
      e.tone(t + ts[i], { type: 'triangle', f0: 150 + i * 22, f1: 90, dur: 0.06, vol: 0.09 + i * 0.018, a: 0.004 });
    }
  };

  // ── 보상 상자 오픈 — 금빛 팝 + 별빛 아르페지오 + 반짝임 ──
  SFX.chestOpen = function (e, t) {
    e.noise(t, { dur: 0.2, f0: 1500, f1: 6800, q: 1.1, vol: 0.24, a: 0.006 });
    e.tone(t, { type: 'sine', f0: 320, f1: 96, dur: 0.12, vol: 0.22, a: 0.004 });
    var arp = [88, 92, 95, 100, 104];   // E6 G#6 B6 E7 G#7
    for (var i = 0; i < arp.length; i++) {
      var f = mtof(arp[i]), tt = t + 0.02 + i * 0.045;
      e.tone(tt, { type: 'triangle', f0: f, f1: f, dur: 0.34, vol: 0.125, a: 0.003 });
      e.tone(tt, { type: 'sine', f0: f * 2.76, f1: f * 2.76, dur: 0.16, vol: 0.03, a: 0.002 });
    }
    e.sparkle(t + 0.16, { n: 7, spread: 0.55, fLo: 3000, fHi: 7600, dur: 0.18, vol: 0.033 });
    e.tone(t + 0.1, { type: 'sine', f0: 1480, f1: 1976, dur: 0.07, vol: 0.085, a: 0.003 });
    e.tone(t + 0.17, { type: 'sine', f0: 1976, f1: 2637, dur: 0.08, vol: 0.075, a: 0.003 });
  };

  // ── 스테이지 진입/클리어 — G major 화음 + 4음 멜로디 ──
  SFX.stageUp = function (e, t) {
    e.noise(t, { dur: 0.3, f0: 500, f1: 3600, q: 1.2, vol: 0.13, a: 0.14 });
    var ch = [392, 523.25, 659.25, 783.99];
    for (var i = 0; i < ch.length; i++) e.tone(t + i * 0.012, { type: 'triangle', f0: ch[i], f1: ch[i], dur: 0.5, vol: 0.125, a: 0.006 });
    var mel = [783.99, 1046.5, 1318.5, 1568];
    for (var j = 0; j < mel.length; j++) {
      var mt = t + 0.02 + j * 0.09, f = mel[j];
      e.tone(mt, { type: 'triangle', f0: f, f1: f, dur: 0.26, vol: 0.17, a: 0.005 });
      e.tone(mt, { type: 'sine', f0: f * 2, f1: f * 2, dur: 0.16, vol: 0.04, a: 0.004 });
    }
    e.sparkle(t + 0.3, { n: 5, spread: 0.35, fLo: 2800, fHi: 6400, dur: 0.16, vol: 0.028 });
  };

  // ── LEVEL UP! 화사한 팡파르 (C major 아르페지오 → 4화음 팡!) ──
  SFX.levelUp = function (e, t) {
    e.noise(t, { dur: 0.34, f0: 420, f1: 4200, q: 1.1, vol: 0.15, a: 0.16 });
    var arp = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0];
    for (var i = 0; i < arp.length; i++) {
      var f = arp[i], tt = t + i * 0.062;
      e.tone(tt, { type: 'triangle', f0: f, f1: f, dur: 0.22, vol: 0.16, a: 0.004 });
      e.tone(tt, { type: 'sine', f0: f * 2, f1: f * 2, dur: 0.14, vol: 0.046, a: 0.003 });
      if (i >= 3) e.tone(tt, { type: 'sawtooth', f0: f, f1: f, dur: 0.18, vol: 0.036, a: 0.004, filt: { type: 'lowpass', f0: 3200, q: 0.7 } });
    }
    var ct = t + 0.4, chord = [1046.5, 1318.5, 1568.0, 2093.0];
    for (var c = 0; c < chord.length; c++) e.tone(ct, { type: 'triangle', f0: chord[c], f1: chord[c], dur: 0.62, vol: 0.08, a: 0.006, rel: 0.3 });
    e.tone(ct, { type: 'triangle', f0: 130.81, f1: 130.81, dur: 0.55, vol: 0.13, a: 0.008, rel: 0.25 });
    e.tone(ct, { type: 'sine', f0: 392.0, f1: 392.0, dur: 0.5, vol: 0.075, a: 0.008, rel: 0.25 });
    e.sparkle(t + 0.44, { n: 8, spread: 0.5, fLo: 2800, fHi: 7400, dur: 0.2, vol: 0.036 });
  };

  SFX.boss = function (e, t) {
    e.tone(t, { type: 'sawtooth', f0: 116, f1: 55, dur: 0.55, vol: 0.2, a: 0.02, filt: { type: 'lowpass', f0: 620, f1: 180, q: 1.2 } });
    e.tone(t + 0.04, { type: 'triangle', f0: 82, f1: 41, dur: 0.62, vol: 0.18, a: 0.02 });
    e.noise(t, { dur: 0.5, f0: 420, f1: 80, q: 0.8, vol: 0.2, a: 0.06 });
    e.tone(t + 0.3, { type: 'sine', f0: 62, f1: 34, dur: 0.5, vol: 0.26, a: 0.01 });
  };

  // ── 버프 (⚔️ 전장의 기세 = 황금 화음 / ⚡ 별빛 가속 = 청록 바람) ──
  SFX.buff = function (e, t, a) {
    var g = clamp((a && a.grade) | 0 || 1, 1, 6), fam = (a && a.fam) || 'batk';
    if (fam === 'batk') {
      var r = mtof(67 + g);
      e.tone(t, { type: 'triangle', f0: r, f1: r * 1.5, dur: 0.24, vol: 0.12, a: 0.02 });
      e.tone(t + 0.04, { type: 'triangle', f0: r * 1.5, f1: r * 2, dur: 0.3, vol: 0.09, a: 0.02 });
      e.tone(t + 0.08, { type: 'sine', f0: r * 2, f1: r * 3, dur: 0.3, vol: 0.055, a: 0.02 });
    } else {
      e.noise(t, { dur: 0.26, f0: 700, f1: 2900, q: 1.6, vol: 0.19, a: 0.08 });
      e.tone(t, { type: 'sine', f0: 880 + g * 30, f1: 1760 + g * 40, dur: 0.16, vol: 0.085, a: 0.01 });
      e.tone(t + 0.05, { type: 'triangle', f0: 1320, f1: 2640, dur: 0.16, vol: 0.042, a: 0.01 });
    }
  };
  SFX.buffOff = function (e, t, a) {
    if (a && a.fam === 'batk') e.tone(t, { type: 'sine', f0: 392, f1: 196, dur: 0.2, vol: 0.06, a: 0.01 });
    else {
      e.tone(t, { type: 'sine', f0: 1320, f1: 520, dur: 0.18, vol: 0.05, a: 0.01 });
      e.noise(t, { dur: 0.22, f0: 2400, f1: 600, q: 1.4, vol: 0.07, a: 0.06 });
    }
  };

  // ── 스킬 시전 (5종 액티브 + 시간 왜곡) ──
  SFX.skill_meteor = function (e, t, a) {           // 유성 일섬 — 대시 돌진
    var g = clamp((a && a.grade) | 0 || 1, 1, 6), p = 1 + (e.rand() - 0.5) * 0.03;
    e.noise(t, { dur: 0.22, f0: 420 * p, f1: 5200 * p, q: 1.4, vol: 0.3 + g * 0.012, a: 0.03 });
    e.tone(t, { type: 'sawtooth', f0: 880 * p, f1: 220 * p, dur: 0.2, vol: 0.065, a: 0.005, filt: { type: 'lowpass', f0: 2400, f1: 600, q: 1.0 } });
    e.tone(t + 0.02, { type: 'triangle', f0: 1568 * p, f1: 3136 * p, dur: 0.14, vol: 0.075, a: 0.004 });
    e.tone(t, { type: 'sine', f0: 180, f1: 44, dur: 0.22, vol: 0.2, a: 0.012 });
    if (g >= 4) e.tone(t + 0.06, { type: 'sine', f0: 3136, f1: 4699, dur: 0.2, vol: 0.04, a: 0.004 });
  };
  SFX.skillHit_meteor = function (e, t) {
    var p = 1 + (e.rand() - 0.5) * 0.05;
    e.noise(t, { dur: 0.05, f0: 3300 * p, f1: 1200, q: 0.9, vol: 0.22, a: 0.002 });
    e.tone(t, { type: 'square', f0: 280 * p, f1: 70, dur: 0.1, vol: 0.14, a: 0.003, filt: { type: 'lowpass', f0: 1400, q: 0.8 } });
    e.tone(t, { type: 'sine', f0: 2637, f1: 2637, dur: 0.1, vol: 0.04, a: 0.002 });
  };

  SFX.skill_crescent = function (e, t, a) {         // 초승달 검파 — 휘어지는 휘-잉
    var g = clamp((a && a.grade) | 0 || 1, 1, 6);
    e.noise(t, { dur: 0.2, f0: 620, f1: 2900, q: 2.2, vol: 0.3, a: 0.02 });
    e.noise(t + 0.12, { dur: 0.34, f0: 2700, f1: 760, q: 2.4, vol: 0.27, a: 0.03 });
    e.tone(t, { type: 'triangle', f0: 392, f1: 1174.7, dur: 0.3, vol: 0.13, a: 0.02 });
    e.tone(t + 0.06, { type: 'sine', f0: 784, f1: 2349.3, dur: 0.34, vol: 0.075, a: 0.02 });
    if (g >= 4) e.sparkle(t + 0.2, { n: 3, spread: 0.25, fLo: 2600, fHi: 5200, dur: 0.14, vol: 0.028 });
  };
  SFX.skillHit_crescent = function (e, t) {
    e.tone(t, { type: 'triangle', f0: 1568, f1: 1568, dur: 0.14, vol: 0.055, a: 0.003 });
    e.tone(t, { type: 'sine', f0: 2349, f1: 2349, dur: 0.16, vol: 0.036, a: 0.003 });
  };

  SFX.skill_judgement = function (e, t, a) {        // 별빛 심판 — 성가 오르간 화음 + 낙하 예고
    var g = clamp((a && a.grade) | 0 || 1, 1, 6);
    e.noise(t, { dur: 0.34, f0: 380, f1: 3400, q: 1.1, vol: 0.2, a: 0.16 });
    var ch = [261.63, 392.0, 523.25];
    for (var i = 0; i < ch.length; i++) {
      e.tone(t + 0.02, { type: 'sawtooth', f0: ch[i], f1: ch[i], dur: 0.42, vol: 0.042, a: 0.14, rel: 0.1, filt: { type: 'lowpass', f0: 1500, q: 0.8 } });
      e.tone(t + 0.02, { type: 'triangle', f0: ch[i] * 2, f1: ch[i] * 2, dur: 0.4, vol: 0.045, a: 0.12, rel: 0.1 });
    }
    e.tone(t + 0.1, { type: 'sine', f0: 96, f1: 44, dur: 0.3, vol: 0.24, a: 0.02 });
    if (g >= 4) e.tone(t + 0.18, { type: 'triangle', f0: 1568, f1: 3136, dur: 0.2, vol: 0.045, a: 0.02 });
  };
  SFX.skillHit_judgement = function (e, t) {         // 하늘 낙하 대검 — 묵직한 쿵
    var p = 1 + (e.rand() - 0.5) * 0.04;
    e.tone(t, { type: 'sine', f0: 132 * p, f1: 34, dur: 0.36, vol: 0.44, a: 0.004 });
    e.noise(t, { dur: 0.3, f0: 1900, f1: 100, q: 0.7, vol: 0.3, a: 0.004 });
    e.tone(t, { type: 'triangle', f0: 392, f1: 196, dur: 0.2, vol: 0.08, a: 0.004 });
  };

  SFX.skill_explosion = function (e, t, a) {        // 성운 폭발 — 0.15s 응축 → 대폭발
    var g = clamp((a && a.grade) | 0 || 1, 1, 6);
    e.tone(t, { type: 'sine', f0: 88, f1: 380, dur: 0.16, vol: 0.13, a: 0.04 });
    e.noise(t, { dur: 0.18, f0: 300, f1: 2600, q: 1.4, vol: 0.17, a: 0.12 });
    var tb = t + 0.15;
    e.tone(tb, { type: 'sine', f0: 122, f1: 30, dur: 0.62, vol: 0.46, a: 0.005 });
    e.tone(tb, { type: 'sawtooth', f0: 190, f1: 42, dur: 0.32, vol: 0.1, a: 0.006, filt: { type: 'lowpass', f0: 900, f1: 200, q: 0.9 } });
    e.noise(tb, { dur: 0.55, f0: 5200, f1: 180, q: 0.7, vol: 0.3, a: 0.005 });
    e.noise(tb + 0.02, { dur: 0.45, f0: 900, f1: 60, q: 0.6, vol: 0.2, a: 0.03, type: 'lowpass' });
    var ch = [587.33, 880.0, 1174.66];
    for (var i = 0; i < ch.length; i++) e.tone(tb + 0.03 + i * 0.03, { type: 'triangle', f0: ch[i], f1: ch[i], dur: 0.5, vol: 0.05, a: 0.006, rel: 0.2 });
    e.sparkle(tb + 0.12, { n: 5 + g, spread: 0.5, fLo: 1800, fHi: 6200, dur: 0.2, vol: 0.032 });
  };
  SFX.skillHit_explosion = function (e, t) {
    var p = 1 + (e.rand() - 0.5) * 0.05;
    e.tone(t, { type: 'sine', f0: 92 * p, f1: 40, dur: 0.22, vol: 0.22, a: 0.004 });
    e.noise(t, { dur: 0.16, f0: 760, f1: 150, q: 0.8, vol: 0.18, a: 0.004 });
  };

  // 은하 쇄도 — 시전(숨 들이쉬기 + 번쩍) · 연타(피치 상승) · 막타(폭발)
  SFX.skill_galaxy_rush = function (e, t, a) {
    var g = clamp((a && a.grade) | 0 || 1, 1, 6);
    e.noise(t, { dur: 0.2, f0: 380, f1: 4600, q: 1.3, vol: 0.22, a: 0.12 });
    e.tone(t, { type: 'triangle', f0: 1318.5 * (1 + g * 0.03), f1: 2637, dur: 0.14, vol: 0.09, a: 0.005 });
    e.tone(t, { type: 'sawtooth', f0: 220, f1: 660, dur: 0.16, vol: 0.055, a: 0.02, filt: { type: 'lowpass', f0: 1600, q: 0.8 } });
  };
  SFX.galaxyHit = function (e, t, a) {
    var i = clamp((a && a.i) | 0 || 0, 0, 19);
    var step = i * 0.9;                                   // 20연타 동안 D5 → A6 로 피치 상승
    var f = Math.min(2350, 587.33 * Math.pow(2, step / 12));
    var p = f / 587.33, v = 0.9 + i * 0.012;
    e.noise(t, { dur: 0.05, f0: 2600 * (0.8 + 0.6 * p), f1: 900 * p, q: 2.4, vol: 0.16 * v, a: 0.002 });
    e.tone(t, { type: 'triangle', f0: f, f1: f * 0.7, dur: 0.06, vol: 0.1 * v, a: 0.002 });
    e.tone(t, { type: 'sine', f0: 170 * p, f1: 60, dur: 0.05, vol: 0.13, a: 0.002 });
    if (i % 4 === 3) e.tone(t, { type: 'sine', f0: f * 2, f1: f * 2, dur: 0.08, vol: 0.028, a: 0.002 });
  };
  SFX.galaxyFinal = function (e, t) {
    var p = 1 + (e.rand() - 0.5) * 0.03;
    e.tone(t, { type: 'sine', f0: 144 * p, f1: 34, dur: 0.5, vol: 0.46, a: 0.004 });
    e.noise(t, { dur: 0.42, f0: 4600, f1: 120, q: 0.8, vol: 0.3, a: 0.005 });
    e.tone(t, { type: 'sawtooth', f0: 300, f1: 50, dur: 0.26, vol: 0.09, a: 0.004, filt: { type: 'lowpass', f0: 1200, f1: 300, q: 0.8 } });
    var ch = [587.33, 880.0, 1174.66, 2349.32];
    for (var i = 0; i < ch.length; i++) e.tone(t + 0.02 + i * 0.025, { type: 'triangle', f0: ch[i], f1: ch[i], dur: 0.46, vol: 0.07, a: 0.004, rel: 0.2 });
    e.sparkle(t + 0.08, { n: 7, spread: 0.45, fLo: 2200, fHi: 6800, dur: 0.18, vol: 0.032 });
  };

  SFX.skill_time_distortion = function (e, t) {     // 시간 왜곡 — 시계 소용돌이 + 똑딱
    e.noise(t, { dur: 0.42, f0: 3200, f1: 260, q: 2.0, vol: 0.18, a: 0.03 });
    e.tone(t, { type: 'sine', f0: 660, f1: 220, dur: 0.4, vol: 0.09, a: 0.02 });
    e.tone(t + 0.08, { type: 'triangle', f0: 1320, f1: 660, dur: 0.3, vol: 0.045, a: 0.01 });
    e.tone(t + 0.12, { type: 'square', f0: 1568, f1: 1568, dur: 0.03, vol: 0.035, a: 0.002 });
    e.tone(t + 0.24, { type: 'square', f0: 1568, f1: 1568, dur: 0.03, vol: 0.035, a: 0.002 });
  };

  SFX.skillLaunch = function (e, t) {
    e.noise(t, { dur: 0.2, f0: 360, f1: 2300, q: 1.2, vol: 0.2, a: 0.03 });
    e.tone(t, { type: 'triangle', f0: 880, f1: 1320, dur: 0.18, vol: 0.09, a: 0.006 });
  };
  SFX.skillImpact = function (e, t) {
    e.tone(t, { type: 'sine', f0: 150, f1: 46, dur: 0.3, vol: 0.34, a: 0.004 });
    e.noise(t, { dur: 0.26, f0: 1100, f1: 120, q: 0.9, vol: 0.32, a: 0.004 });
    e.tone(t + 0.01, { type: 'triangle', f0: 1480, f1: 1976, dur: 0.1, vol: 0.065, a: 0.003 });
  };

  // ── ✨ 별빛 가루 성소 96F 골렘 — 발걸음(쿵) · 충전 · 내려찍기(쾅) · 하늘 낙하(착지 쾅) · 포효 (저음 위주 · 과하지 않게) ──
  SFX.golemStep = function (e, t, a) {
    var amp = (a && a.amp) || 2;
    var v = 0.10 + 0.03 * amp;                 // 1.6 → 0.148 · 2.3 → 0.169 (미세 셰이크와 같은 세기)
    var p = 0.96 + e.rand() * 0.08;
    e.tone(t, { type: 'sine', f0: 72 * p, f1: 38, dur: 0.11, vol: v, a: 0.006 });
    e.tone(t, { type: 'triangle', f0: 128 * p, f1: 62, dur: 0.07, vol: v * 0.5, a: 0.004 });
    e.noise(t, { dur: 0.09, f0: 420, f1: 90, q: 0.7, vol: v * 0.55, a: 0.004, type: 'lowpass' });
  };
  SFX.golemCharge = function (e, t) {           // attack_4 주먹 충전 — 짧은 저음 휘익
    e.noise(t, { dur: 0.24, f0: 140, f1: 900, q: 1.6, vol: 0.10, a: 0.12 });
    e.tone(t, { type: 'triangle', f0: 110, f1: 240, dur: 0.22, vol: 0.07, a: 0.08 });
  };
  SFX.golemSlam = function (e, t) {             // attack_6 바닥 폭발 — 묵직한 저음 쾅
    var p = 0.97 + e.rand() * 0.06;
    e.tone(t, { type: 'sine', f0: 118 * p, f1: 28, dur: 0.52, vol: 0.46, a: 0.005 });
    e.tone(t, { type: 'triangle', f0: 210 * p, f1: 52, dur: 0.22, vol: 0.17, a: 0.004 });
    e.tone(t + 0.01, { type: 'sawtooth', f0: 150, f1: 44, dur: 0.24, vol: 0.07, a: 0.005, filt: { type: 'lowpass', f0: 760, f1: 200, q: 0.8 } });
    e.noise(t, { dur: 0.42, f0: 2400, f1: 70, q: 0.7, vol: 0.30, a: 0.004 });
    e.noise(t + 0.02, { dur: 0.38, f0: 520, f1: 55, q: 0.6, vol: 0.22, a: 0.02, type: 'lowpass' });
  };
  SFX.golemLand = function (e, t) {             // entrance frame 2 착지 쾅 — 별빛 심판급 대형
    var p = 0.96 + e.rand() * 0.05;
    e.tone(t, { type: 'sine', f0: 132 * p, f1: 26, dur: 0.66, vol: 0.52, a: 0.004 });
    e.tone(t, { type: 'triangle', f0: 230 * p, f1: 48, dur: 0.30, vol: 0.20, a: 0.004 });
    e.tone(t + 0.012, { type: 'sawtooth', f0: 168, f1: 38, dur: 0.30, vol: 0.09, a: 0.006, filt: { type: 'lowpass', f0: 820, f1: 180, q: 0.9 } });
    e.noise(t, { dur: 0.55, f0: 3200, f1: 60, q: 0.7, vol: 0.34, a: 0.004 });
    e.noise(t + 0.03, { dur: 0.5, f0: 600, f1: 48, q: 0.6, vol: 0.24, a: 0.03, type: 'lowpass' });
    e.noise(t + 0.02, { dur: 0.3, f0: 180, f1: 60, q: 0.8, vol: 0.2, a: 0.012, type: 'lowpass' });
  };
  SFX.golemRoar = function (e, t) {             // entrance frame 8 포효 — 거친 저음 포효 + 금빛 울림
    e.tone(t, { type: 'sawtooth', f0: 58, f1: 96, dur: 0.5, vol: 0.16, a: 0.05, filt: { type: 'lowpass', f0: 520, f1: 260, q: 1.4 } });
    e.tone(t + 0.06, { type: 'sawtooth', f0: 84, f1: 52, dur: 0.48, vol: 0.14, a: 0.04, filt: { type: 'lowpass', f0: 620, f1: 220, q: 1.2 } });
    e.tone(t, { type: 'sine', f0: 96, f1: 36, dur: 0.5, vol: 0.26, a: 0.03 });
    e.noise(t, { dur: 0.5, f0: 420, f1: 160, q: 1.1, vol: 0.16, a: 0.06 });
    e.noise(t + 0.1, { dur: 0.35, f0: 3600, f1: 900, q: 1.2, vol: 0.07, a: 0.08 });
  };

  // ── 🐉✨ 4테마 보스·일반몹 공격 타격음 (테마별) + 영웅 피격음 — PREVIEW 2026-12-26 ──
  SFX.enemyStrike = function (e, t, a) {
    var th = (a && a.theme) || 'forest', boss = !!(a && a.boss), v = boss ? 1.0 : 0.55;
    if (th === 'forest') {                    // 🌲 뿌리 쿵 — 묵직한 저음 + 흙·잎 바스락
      e.tone(t, { type: 'sine', f0: 110, f1: 34, dur: 0.34, vol: 0.34 * v, a: 0.005 });
      e.noise(t, { dur: 0.26, f0: 520, f1: 90, q: 0.8, vol: 0.22 * v, a: 0.006 });
      e.tone(t + 0.01, { type: 'triangle', f0: 196, f1: 82, dur: 0.16, vol: 0.10 * v, a: 0.004 });
    } else if (th === 'snow') {               // ❄️ 서리 브레스 — 차가운 숨결 노이즈 + 유리섬광
      e.noise(t, { dur: 0.42, f0: 2600, f1: 900, q: 2.4, vol: 0.26 * v, a: 0.04 });
      e.noise(t + 0.04, { dur: 0.34, f0: 1200, f1: 420, q: 1.4, vol: 0.16 * v, a: 0.05 });
      e.tone(t, { type: 'sine', f0: 1480, f1: 620, dur: 0.3, vol: 0.07 * v, a: 0.02 });
      e.tone(t + 0.02, { type: 'triangle', f0: 2100, f1: 1040, dur: 0.26, vol: 0.05 * v, a: 0.02 });
      e.tone(t, { type: 'sine', f0: 120, f1: 44, dur: 0.26, vol: 0.2 * v, a: 0.008 });
    } else if (th === 'volcano') {            // 🌋 용암 폭발 — 묵직한 폭발 + 불티
      e.tone(t, { type: 'sine', f0: 132, f1: 28, dur: 0.5, vol: 0.44 * v, a: 0.005 });
      e.noise(t, { dur: 0.44, f0: 2400, f1: 70, q: 0.7, vol: 0.30 * v, a: 0.004 });
      e.noise(t + 0.02, { dur: 0.36, f0: 520, f1: 60, q: 0.6, vol: 0.2 * v, a: 0.02, type: 'lowpass' });
      e.tone(t + 0.01, { type: 'sawtooth', f0: 160, f1: 44, dur: 0.24, vol: 0.07 * v, a: 0.005, filt: { type: 'lowpass', f0: 760, f1: 200, q: 0.8 } });
    } else {                                  // 🏛️ 별빛 브레스 — 반짝이는 상승음 + 저음 울림
      e.noise(t, { dur: 0.36, f0: 1400, f1: 4200, q: 2.2, vol: 0.2 * v, a: 0.03 });
      e.tone(t, { type: 'triangle', f0: 880, f1: 1320, dur: 0.28, vol: 0.1 * v, a: 0.01 });
      e.tone(t + 0.03, { type: 'sine', f0: 1760, f1: 2637, dur: 0.3, vol: 0.06 * v, a: 0.01 });
      e.sparkle(t + 0.05, { n: 3, spread: 0.34, fLo: 2400, fHi: 6400, dur: 0.18, vol: 0.03 * v });
      e.tone(t, { type: 'sine', f0: 130, f1: 48, dur: 0.3, vol: 0.26 * v, a: 0.008 });
    }
  };
  SFX.heroHurt = function (e, t) {            // 영웅 피격 — 짧은 타격음 + 낮아지는 신음
    e.noise(t, { dur: 0.09, f0: 1800, f1: 300, q: 0.9, vol: 0.2, a: 0.003 });
    e.tone(t, { type: 'square', f0: 240, f1: 90, dur: 0.12, vol: 0.11, a: 0.004, filt: { type: 'lowpass', f0: 1100, q: 0.8 } });
    e.tone(t + 0.01, { type: 'sine', f0: 150, f1: 70, dur: 0.16, vol: 0.14, a: 0.006 });
  };

  // ════════════════════════════════════════════════════════════════════════════
  //  🎰💥 2026-12-27 도파민 PREVIEW — 필드 드랍 · 승격 페이크 아웃 · 보스 시간 초과 · 영웅 사망
  // ════════════════════════════════════════════════════════════════════════════
  // 🎰 사냥 장비 드랍 — 일반 '톡!' · 희귀 '핑!' · 영웅 '빠아앙!' (grade 0 / 1 / 2)
  SFX.drop = function (e, t, a) {
    var g = clamp((a && a.grade) | 0, 0, 2);
    if (g === 0) {
      e.tone(t, { type: 'triangle', f0: 880, f1: 1320, dur: 0.07, vol: 0.12, a: 0.002 });
      e.tone(t + 0.01, { type: 'sine', f0: 1760, f1: 1760, dur: 0.05, vol: 0.03, a: 0.002 });
    } else if (g === 1) {
      e.tone(t, { type: 'sine', f0: 1568, f1: 1568, dur: 0.16, vol: 0.12, a: 0.002 });
      e.tone(t + 0.05, { type: 'triangle', f0: 2093, f1: 2093, dur: 0.22, vol: 0.1, a: 0.002 });
      e.sparkle(t + 0.04, { n: 3, spread: 0.16, fLo: 2400, fHi: 4600, dur: 0.12, vol: 0.03 });
    } else {
      e.tone(t, { type: 'sine', f0: 784, f1: 784, dur: 0.2, vol: 0.12, a: 0.003 });
      e.tone(t + 0.06, { type: 'triangle', f0: 988, f1: 988, dur: 0.22, vol: 0.12, a: 0.003 });
      e.tone(t + 0.12, { type: 'triangle', f0: 1175, f1: 1175, dur: 0.26, vol: 0.12, a: 0.003 });
      e.tone(t + 0.18, { type: 'triangle', f0: 1568, f1: 1568, dur: 0.46, vol: 0.14, a: 0.003 });
      e.tone(t + 0.18, { type: 'sine', f0: 3136, f1: 3136, dur: 0.36, vol: 0.05, a: 0.003 });
      e.sparkle(t + 0.16, { n: 6, spread: 0.34, fLo: 2600, fHi: 5600, dur: 0.16, vol: 0.035 });
      e.tone(t, { type: 'sine', f0: 140, f1: 70, dur: 0.3, vol: 0.16, a: 0.008 });
    }
  };
  // 🎰 덜덜덜 승격(페이크 아웃) — 두구두구/찌릿 긴장 상승 (dur 초 동안 반음씩 올라가는 압박)
  SFX.promoShake = function (e, t, a) {
    var dur = (a && a.dur) || 0.6;
    e.noise(t, { dur: dur, f0: 260, f1: 1400, q: 1.8, vol: 0.16, a: dur * 0.55 });
    var steps = 6;
    for (var i = 0; i < steps; i++) {
      var tt = t + (dur * i) / steps, f = 110 * Math.pow(2, (i * 2) / 12);
      e.tone(tt, { type: 'square', f0: f, f1: f, dur: dur / steps * 0.8, vol: 0.06 + i * 0.012, a: 0.004, filt: { type: 'lowpass', f0: 900 + i * 220, q: 0.9 } });
    }
  };
  // 🎰 승격 빵! — 실제 등급으로 번쩍 (grade 2..6)
  SFX.promoUp = function (e, t, a) {
    var g = clamp((a && a.grade) | 0 || 2, 2, 6);
    e.noise(t, { dur: 0.42, f0: 900, f1: 5200, q: 1.1, vol: 0.26, a: 0.006 });
    e.tone(t, { type: 'sine', f0: 120, f1: 46, dur: 0.42, vol: 0.28, a: 0.006 });
    var base = mtof(62 + g * 2);
    var ratios = [1, 1.25, 1.5, 2.0, 2.5];
    for (var i = 0; i < ratios.length; i++) {
      var f = base * ratios[i], tt = t + 0.02 + i * 0.045;
      e.tone(tt, { type: 'triangle', f0: f, f1: f, dur: 0.42, vol: 0.13, a: 0.004 });
      e.tone(tt, { type: 'sine', f0: f * 2, f1: f * 2, dur: 0.3, vol: 0.04, a: 0.003 });
    }
    e.sparkle(t + 0.12, { n: 6 + g, spread: 0.42, fLo: 2400, fHi: 5600 + g * 400, dur: 0.2, vol: 0.04 });
  };
  // 💀 영웅 사망 — 낮게 주저앉는 하강음
  SFX.heroDown = function (e, t) {
    e.tone(t, { type: 'sawtooth', f0: 330, f1: 82, dur: 0.55, vol: 0.14, a: 0.008, filt: { type: 'lowpass', f0: 1200, q: 0.8 } });
    e.tone(t + 0.08, { type: 'sine', f0: 196, f1: 49, dur: 0.6, vol: 0.18, a: 0.01 });
    e.noise(t + 0.12, { dur: 0.3, f0: 700, f1: 120, q: 0.8, vol: 0.12, a: 0.04 });
  };
  // ⏱ 보스 시간 초과 — 낮게 떨어지는 경고 두 음
  SFX.bossTimeout = function (e, t) {
    e.tone(t, { type: 'square', f0: 330, f1: 330, dur: 0.18, vol: 0.1, a: 0.004, filt: { type: 'lowpass', f0: 1400, q: 0.8 } });
    e.tone(t + 0.2, { type: 'square', f0: 220, f1: 180, dur: 0.3, vol: 0.12, a: 0.004, filt: { type: 'lowpass', f0: 1100, q: 0.8 } });
    e.tone(t + 0.2, { type: 'sine', f0: 82, f1: 55, dur: 0.34, vol: 0.16, a: 0.008 });
  };

  // ════════════════════════════════════════════════════════════════════════════
  //  3) 4테마 루프 BGM — 앰비언트 칩튠/오르골 아르페지오 (엷게 깔리는 배경)
  //     각 테마 = 32스텝(8분음표 × 8 × 4마디) · 4코드 진행 · 스케일이 서로 다르다.
  // ════════════════════════════════════════════════════════════════════════════
  var BGM = {
    // 🌲 별빛 숲 — D 메이저 (I–vi–IV–V) · 따뜻한 오르골 + 나무결 패드 · 92 BPM
    forest: {
      key: 'forest', name: '별빛 숲', mode: 'D major · I–vi–IV–V', bpm: 92, len: 32,
      chords: [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]],
      bass: [38, 47, 43, 45], bassVol: 0.095, bassDur: 1.5, bassType: 'sine',
      arp: [0, 2, 1, 3, 2, 4, 3, 1], arpOct: 24, arpTimbre: 'pluck', arpVol: 0.072, arpDur: 0.42,
      padVol: 0.045, padType: 'sine',
      sparkle: [[3, 98], [11, 93], [19, 95], [27, 102]],
      perc: null,
    },
    // ❄️ 달빛 설원 — A 마이너 (i–VI–III–VII) · 성긴 유리 오르골 + 긴 저음 · 70 BPM
    snow: {
      key: 'snow', name: '달빛 설원', mode: 'A minor · i–VI–III–VII', bpm: 70, len: 32,
      chords: [[69, 72, 76], [65, 69, 72], [72, 76, 79], [67, 71, 74]],
      bass: [45, 41, 48, 43], bassVol: 0.085, bassDur: 1.9, bassType: 'sine',
      arp: [0, null, 2, 1, null, 4, null, 2], arpOct: 24, arpTimbre: 'bell', arpVol: 0.058, arpDur: 0.62,
      padVol: 0.042, padType: 'sine',
      sparkle: [[5, 100], [13, 93], [21, 97], [29, 105]],
      perc: null,
    },
    // 🌋 화산 협곡 — D 프리지안 (i–II–i–VII) · 저음 드론 + 톰 퍼커션 + 스타카토 · 104 BPM
    volcano: {
      key: 'volcano', name: '화산 협곡', mode: 'D phrygian · i–II–i–VII', bpm: 104, len: 32,
      chords: [[62, 65, 69], [63, 67, 70], [62, 65, 69], [60, 64, 67]],
      bass: [38, 39, 38, 36], bassVol: 0.085, bassDur: 0.5, bassType: 'triangle', bassEvery: 2,
      arp: [0, 1, 2, 1, 3, 2, 1, 0], arpOct: 12, arpTimbre: 'saw', arpVol: 0.05, arpDur: 0.16,
      padVol: 0.03, padType: 'sawtooth', padFilt: { type: 'lowpass', f0: 520, q: 0.7 },
      sparkle: [],
      perc: [0, 4, 6, 8, 12, 14, 16, 20, 22, 24, 28, 30],
    },
    // 🏛️ 별빛 신전 — C# 하모닉 마이너 (i–iv–VI–V) · 오르간 패드 + 황금 차임 · 80 BPM
    temple: {
      key: 'temple', name: '별빛 신전', mode: 'C# harmonic minor · i–iv–VI–V', bpm: 80, len: 32,
      chords: [[61, 64, 68], [66, 69, 73], [69, 73, 76], [68, 72, 75]],
      bass: [37, 42, 45, 44], bassVol: 0.09, bassDur: 1.7, bassType: 'sine',
      arp: [0, 2, 1, 3, 4, 2, 5, 3], arpOct: 24, arpTimbre: 'bell', arpVol: 0.06, arpDur: 0.52,
      padVol: 0.05, padType: 'triangle', padFilt: { type: 'lowpass', f0: 1400, q: 0.7 },
      sparkle: [[4, 97], [12, 100], [20, 104], [28, 100]],
      perc: null,
    },
  };
  BGM_KEYS.forEach(function (k) { BGM[k].stepDur = 60 / BGM[k].bpm / 2; });

  // 한 스텝(8분음표 1칸) 예약 — t = 절대 시각
  function bgmStep(e, key, s, t) {
    var T = BGM[key] || BGM.forest;
    var sp = T.stepDur;
    var bar = Math.floor(s / 8) % T.chords.length;
    var inBar = s % 8;
    var ch = T.chords[bar];
    var tones = [ch[0], ch[1], ch[2], ch[0] + 12, ch[1] + 12, ch[2] + 12];

    // 패드 — 마디 첫 스텝에 8스텝 길이로 (느린 어택 → 길게 감쇠)
    if (inBar === 0) {
      for (var i = 0; i < ch.length; i++) {
        var pf = mtof(ch[i]);
        e.tone(t, {
          type: T.padType, f0: pf, f1: pf, dur: sp * 8 * 1.02, vol: T.padVol, a: Math.min(0.55, sp * 2.2), rel: sp * 2.6,
          bus: 'bgm', filt: T.padFilt || null, bgm: true,
        });
      }
      if (T.padType === 'sawtooth') e.tone(t, { type: 'triangle', f0: mtof(ch[0] - 12), f1: mtof(ch[0] - 12), dur: sp * 8, vol: T.padVol * 0.8, a: 0.4, rel: sp * 2.2, bus: 'bgm', bgm: true });
    }
    // 베이스 —
    var doBass = T.bassEvery ? (s % T.bassEvery === 0) : (inBar === 0 || inBar === 4);
    if (doBass) {
      var bf = mtof(T.bass[bar]);
      if (T.bassEvery) e.tone(t, { type: T.bassType, f0: bf, f1: bf, dur: sp * 1.7, vol: T.bassVol * 0.9, a: 0.008, rel: 0.09, bus: 'bgm', bgm: true });
      else e.tone(t, { type: T.bassType, f0: bf, f1: bf, dur: T.bassDur, vol: T.bassVol, a: 0.07, rel: 0.34, bus: 'bgm', bgm: true });
    }
    // 아르페지오 —
    var ap = T.arp[inBar];
    if (ap != null) {
      var f2 = mtof(tones[ap] + (T.arpOct || 0));
      if (T.arpTimbre === 'bell') {
        e.tone(t, { type: 'sine', f0: f2, f1: f2, dur: T.arpDur, vol: T.arpVol, a: 0.005, bus: 'bgm', bgm: true });
        e.tone(t, { type: 'sine', f0: f2 * 2.76, f1: f2 * 2.76, dur: T.arpDur * 0.45, vol: T.arpVol * 0.3, a: 0.003, bus: 'bgm', bgm: true });
      } else if (T.arpTimbre === 'saw') {
        e.tone(t, { type: 'sawtooth', f0: f2, f1: f2, dur: T.arpDur, vol: T.arpVol, a: 0.006, rel: 0.05, bus: 'bgm', bgm: true, filt: { type: 'lowpass', f0: 980, q: 1.2 } });
      } else {
        e.tone(t, { type: 'triangle', f0: f2, f1: f2, dur: T.arpDur, vol: T.arpVol, a: 0.006, bus: 'bgm', bgm: true });
        e.tone(t, { type: 'sine', f0: f2 * 2, f1: f2 * 2, dur: T.arpDur * 0.6, vol: T.arpVol * 0.3, a: 0.004, bus: 'bgm', bgm: true });
      }
    }
    // 반짝 별가루 (가끔 높은 벨)
    if (T.sparkle && T.sparkle.length) {
      for (var k = 0; k < T.sparkle.length; k++) {
        if (T.sparkle[k][0] === s) {
          var sf = mtof(T.sparkle[k][1]);
          e.tone(t, { type: 'sine', f0: sf, f1: sf, dur: 0.9, vol: 0.034, a: 0.006, bus: 'bgm', bgm: true });
          e.tone(t, { type: 'sine', f0: sf * 2.01, f1: sf * 2.01, dur: 0.5, vol: 0.011, a: 0.004, bus: 'bgm', bgm: true });
        }
      }
    }
    // 퍼커션 (화산 협곡 — 낮은 톰)
    if (T.perc && T.perc.indexOf(s) >= 0) {
      e.tone(t, { type: 'sine', f0: 96, f1: 42, dur: 0.2, vol: 0.125, a: 0.004, bus: 'bgm', bgm: true });
      e.noise(t, { dur: 0.05, f0: 900, f1: 200, q: 0.9, vol: 0.045, a: 0.002, bus: 'bgm', bgm: true });
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  //  4) 라이브 사운드 보드
  // ════════════════════════════════════════════════════════════════════════════
  // 신규 7종 → 기존 시전음 재사용 매핑 (태양의 창·불굴의 보호막=심판, 월식 참격=초승달, 달의 약화=시간 왜곡, 유성우·성광 돌진·별빛 흡혈=유성)
  var NEW_SFX_ALIAS = { sun_spear: 'skill_judgement', eclipse_slash: 'skill_crescent', meteor_shower: 'skill_meteor', moon_weaken: 'skill_time_distortion', holy_dash: 'skill_meteor', sun_shield: 'skill_judgement', star_lifesteal: 'skill_meteor' };

  function famOf(id) {
    var it = (typeof window !== 'undefined' && window.V2Skills10) ? window.V2Skills10.byId(id) : null;
    if (it) return { fam: it.family, grade: it.grade };
    var s = String(id || '');
    var fams = ['galaxy_rush', 'time_distortion', 'starlight_acceleration', 'battle_momentum', 'constellation_tenacity', 'golden_harvest', 'meteor', 'crescent', 'judgement', 'explosion'];
    for (var i = 0; i < fams.length; i++) if (s.indexOf(fams[i]) === 0) return { fam: fams[i], grade: 1 };
    return { fam: s, grade: 1 };
  }

  function create(opts) {
    opts = opts || {};
    var st = { muted: false, bgmOn: opts.bgm !== false, theme: BGM[opts.theme] ? opts.theme : 'forest', unlocked: false, bgmVol: 1, sfxVol: 1 };
    // 🔊 ⚙️ 설정 팝업 볼륨(0.0~1.0) — BGM·SFX 각각의 GainNode 에 곱해진다 (기본 1.0 = 기존 믹싱 그대로)
    function bgmBusTarget() { return st.bgmOn ? Math.max(0.0001, MIX.bgm * st.bgmVol) : 0.0001; }
    function sfxBusTarget() { return MIX.sfx * st.sfxVol; }
    var ac = null, eng = null;
    var counts = {}, fired = {}, skipped = {}, thrLast = {};
    var logBuf = [], LOG_CAP = 300;
    var bgmTimer = null, bgmNextT = 0, bgmStepI = 0, docHidden = false;

    function pushLog(name, ok, why, at) {
      logBuf.push({ t: +at.toFixed(3), n: name, ok: !!ok, why: why || null });
      if (logBuf.length > LOG_CAP) logBuf.shift();
    }

    // 모바일 자동재생 잠금 해제 — 첫 제스처(pointerdown/click)에서 호출된다
    function ensure() {
      if (ac) { if (ac.state === 'suspended') { try { ac.resume(); } catch (e) { /* noop */ } } return ac; }
      var AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return null;
      try {
        ac = new AC({ latencyHint: 'interactive' });
        eng = makeEngine(ac, { live: true, seed: 0x51F0A11 });
        eng.g.master.gain.value = st.muted ? 0 : MIX.master;
        eng.g.sfxBus.gain.value = sfxBusTarget();
        eng.g.bgmBus.gain.value = bgmBusTarget();
        st.unlocked = true;
      } catch (e) { ac = null; eng = null; }
      return ac;
    }

    function bgmRunning() {
      return !!(ac && eng && ac.state === 'running' && st.bgmOn && st.bgmVol > 0 && !st.muted && !docHidden);
    }
    function stopBgm() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; } }
    function bgmTick() {
      if (!bgmRunning()) { stopBgm(); return; }
      var now = ac.currentTime;
      if (bgmNextT < now - 0.3) bgmNextT = now + 0.04;
      var guard = 0;
      while (bgmNextT < now + 0.34 && guard++ < 6) {
        var T = BGM[st.theme] || BGM.forest;
        try { bgmStep(eng, st.theme, bgmStepI, bgmNextT); } catch (e) { /* noop */ }
        bgmNextT += T.stepDur;
        bgmStepI = (bgmStepI + 1) % T.len;
      }
    }
    function startBgm() {
      if (bgmTimer || !bgmRunning()) return;
      if (!bgmNextT || bgmNextT < ac.currentTime) bgmNextT = ac.currentTime + 0.06;
      bgmTimer = setInterval(bgmTick, 90);
      bgmTick();
    }
    function syncBgm() { if (bgmRunning()) startBgm(); else stopBgm(); }

    function unlock() {
      var c = ensure(); if (!c) return null;
      if (c.state === 'suspended') {
        var pr = c.resume();
        if (pr && pr.then) pr.then(function () { syncBgm(); }).catch(function () {});
        else syncBgm();
      } else syncBgm();
      return c;
    }

    // 공통 발사기 — 카운트 · 음소거 · 쓰로틀 · 보이스 상한(엔진 내부) 기록
    function play(name, channel, args, thr, delay) {
      channel = channel || name;
      counts[channel] = (counts[channel] || 0) + 1;
      if (st.muted) { skipped[channel] = (skipped[channel] || 0) + 1; return false; }
      var c = ac;                                   // 제스처(unlock) 전에는 AudioContext 를 만들지 않는다
      if (!c || !eng) { skipped[channel] = (skipped[channel] || 0) + 1; skipped._locked = (skipped._locked || 0) + 1; return false; }
      if (c.state === 'suspended') { try { c.resume(); } catch (e) { /* noop */ } }
      var now = c.currentTime;
      if (thr != null) {
        var lt = thrLast[channel];
        if (lt != null && now - lt < thr) {
          skipped[channel] = (skipped[channel] || 0) + 1;
          skipped._throttled = (skipped._throttled || 0) + 1;
          pushLog(name, false, 'throttled', now);
          return false;
        }
        thrLast[channel] = now;
      }
      var fn = SFX[name];
      if (!fn) return false;
      try { fn(eng, now + 0.004 + (delay || 0), args || {}); } catch (e) { /* 사운드 오류가 게임을 멈추지 않게 */ }
      fired[channel] = (fired[channel] || 0) + 1;
      pushLog(name, true, null, now);
      return true;
    }
    function play2(name, channel, args, thr) {
      counts[channel] = (counts[channel] || 0) + 1;
      if (st.muted) { skipped[channel] = (skipped[channel] || 0) + 1; return false; }
      var c = ac;
      if (!c || !eng) { skipped[channel] = (skipped[channel] || 0) + 1; skipped._locked = (skipped._locked || 0) + 1; return false; }
      var now = c.currentTime;
      if (thr != null && thrLast[channel] != null && now - thrLast[channel] < thr) {
        skipped[channel] = (skipped[channel] || 0) + 1; skipped._throttled = (skipped._throttled || 0) + 1;
        pushLog(name, false, 'throttled', now); return false;
      }
      thrLast[channel] = now;
      try { SFX[name](eng, now + 0.004, args || {}); } catch (e) { /* noop */ }
      fired[channel] = (fired[channel] || 0) + 1;
      pushLog(name, true, null, now);
      return true;
    }

    var api = {
      version: VERSION,
      MIX: MIX,
      unlock: unlock,
      setMuted: function (m) {
        st.muted = !!m;
        if (eng && ac) {
          var g = eng.g.master.gain, now = ac.currentTime;
          try { g.cancelScheduledValues(now); g.setValueAtTime(st.muted ? 0 : MIX.master, now); } catch (e) { g.value = st.muted ? 0 : MIX.master; }
        }
        if (st.muted) stopBgm(); else if (ac) syncBgm();
        return st.muted;
      },
      setBgm: function (on) {
        st.bgmOn = !!on;
        if (eng && ac) {
          var g = eng.g.bgmBus.gain, now = ac.currentTime;
          try { g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(bgmBusTarget(), now + 0.12); } catch (e) {}
        }
        if (!st.bgmOn) { stopBgm(); } else if (ac) { syncBgm(); }
        return st.bgmOn;
      },
      // 🔊 설정 팝업 BGM 볼륨 (v: 0.0~1.0) — bgmBus GainNode = MIX.bgm × v (0 이면 무음 · BGM 타이머 정지)
      setBgmVolume: function (v) {
        v = Number(v); if (!isFinite(v)) return st.bgmVol;
        st.bgmVol = clamp(v, 0, 1);
        if (eng && ac) {
          var g = eng.g.bgmBus.gain, now = ac.currentTime;
          try { g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(bgmBusTarget(), now + 0.05); } catch (e) {}
        }
        if (st.bgmVol > 0) { if (ac) syncBgm(); } else stopBgm();
        return st.bgmVol;
      },
      // 🔊 설정 팝업 SFX 볼륨 (v: 0.0~1.0) — sfxBus GainNode = MIX.sfx × v
      setSfxVolume: function (v) {
        v = Number(v); if (!isFinite(v)) return st.sfxVol;
        st.sfxVol = clamp(v, 0, 1);
        if (eng && ac) {
          var g = eng.g.sfxBus.gain, now = ac.currentTime;
          try { g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(sfxBusTarget(), now + 0.03); } catch (e) {}
        }
        return st.sfxVol;
      },
      getBgmVolume: function () { return st.bgmVol; },
      getSfxVolume: function () { return st.sfxVol; },
      setTheme: function (key) {
        if (!BGM[key]) key = 'forest';
        if (key === st.theme) return st.theme;
        st.theme = key;
        if (eng && ac) {
          var now = ac.currentTime, gc = eng.g.bgmBus.gain;
          try {
            gc.cancelScheduledValues(now); gc.setValueAtTime(bgmBusTarget(), now);
            gc.linearRampToValueAtTime(0.0001, now + 0.12);
            gc.linearRampToValueAtTime(bgmBusTarget(), now + 0.44);
          } catch (e) {}
          bgmNextT = now + 0.06; bgmStepI = 0;
        }
        return st.theme;
      },

      // ── UI / 성장 이벤트 ──
      ui: function () { return play2('ui', 'ui', {}, 0.028); },
      upgrade: function () { return play2('upgrade', 'upgrade', {}, 0.07); },
      deny: function () { return play2('deny', 'deny', {}, 0.08); },
      equip: function () { return play2('equip', 'equip', {}, 0.05); },
      summon: function (tier) { return play2('summon', 'summon', { tier: tier || 1 }, 0.06); },
      synth: function () { return play2('synth', 'synth', {}, 0.08); },
      claim: function () { return play2('claim', 'claim', {}, 0.08); },
      chestShake: function () { return play2('chestShake', 'chestShake', {}, 0.2); },
      chestOpen: function () { return play2('chestOpen', 'chestOpen', {}, 0.2); },
      stageUp: function () { return play2('stageUp', 'stageUp', {}, 0.3); },
      levelUp: function () { return play2('levelUp', 'levelUp', {}, 0.35); },
      boss: function () { return play2('boss', 'boss', {}, 0.45); },
      coin: function (delay) { return play('coin', 'coin', {}, 0.03, delay || 0); },
      kill: function () { return play2('kill', 'kill', {}, 0.05); },

      // ── 평타 3연타 / 피격 ──
      swing: function (kind) {
        var k = clamp(kind | 0 || 1, 1, 3);
        return play2('swing' + k, 'swing' + k, {}, 0.04);        // 채널도 swing1/2/3 — 3연타 각각 따로 카운트
      },
      hit: function (crit, nebula, kind) {
        var k = clamp(kind | 0 || 1, 1, 3);
        var a = { kind: k, crit: !!crit, nebula: !!nebula };
        if (nebula) return play('hit', 'nebula', a, 0.07);       // 🌌 성운의 일격 (0.07s 간격까지만)
        if (crit) return play('hit', 'crit', a, 0.055);          // 치명타 금속성 링
        return play('hit', 'hit', a, 0.03);                      // 일반 타격
      },

      // ── 버프 ──
      buff: function (fam, grade) { return play2('buff', 'buff_' + (fam === 'batk' ? 'batk' : 'bspd'), { fam: fam, grade: grade || 1 }, 0.08); },
      buffOff: function (fam) { return play2('buffOff', 'buffOff', { fam: fam }, 0.12); },

      // ── 스킬 시전/명중 ──
      skillCast: function (id) {
        var f = famOf(id);
        if (f.fam === 'battle_momentum') { return play2('buff', 'buff_batk', { fam: 'batk', grade: f.grade }, 0.08); }
        if (f.fam === 'starlight_acceleration') { return play2('buff', 'buff_bspd', { fam: 'bspd', grade: f.grade }, 0.08); }
        var name = 'skill_' + f.fam;
        // 🆕 2026-12-26 신규 7종 — 새 오디오 파일 0: 기존 스킬 SFX 를 결에 맞게 재사용 (미매핑은 기존 skill_meteor 폴백)
        if (!SFX[name] && NEW_SFX_ALIAS[f.fam]) name = NEW_SFX_ALIAS[f.fam];
        if (!SFX[name]) return play2('skill_meteor', 'skill_meteor', f, 0.06);
        return play2(name, name, f, 0.06);                       // 채널 = 소리 이름 (skill_meteor 등)
      },
      skill: function (id) { return this.skillCast(id); },
      skillLaunch: function () { return play2('skillLaunch', 'skillLaunch', {}, 0.06); },
      skillImpact: function () { return play2('skillImpact', 'skillImpact', {}, 0.08); },
      // ── ✨ 별빛 가루 성소 96F 골렘 ──
      golemStep: function (amp) { return play2('golemStep', 'golemStep', { amp: amp }, 0.05); },
      golemCharge: function () { return play2('golemCharge', 'golemCharge', {}, 0.12); },
      golemSlam: function () { return play2('golemSlam', 'golemSlam', {}, 0.15); },
      golemLand: function () { return play2('golemLand', 'golemLand', {}, 0.2); },
      golemRoar: function () { return play2('golemRoar', 'golemRoar', {}, 0.2); },
      // 🐉✨ 4테마 보스·일반몹 공격음 + 영웅 피격음 (PREVIEW 2026-12-26)
      enemyStrike: function (theme, boss) { return play2('enemyStrike', 'enemyStrike_' + (theme || 'forest'), { theme: theme || 'forest', boss: !!boss }, boss ? 0.12 : 0.08); },
      heroHurt: function () { return play2('heroHurt', 'heroHurt', {}, 0.07); },
      // 🎰💥 2026-12-27 도파민 PREVIEW — 필드 드랍 · 승격 페이크 아웃 · 보스 시간 초과 · 영웅 사망
      drop: function (grade) { return play2('drop', 'drop_' + (grade | 0), { grade: grade | 0 }, 0.05); },
      promoShake: function (dur) { return play2('promoShake', 'promoShake', { dur: dur || 0.6 }, 0.25); },
      promoUp: function (grade) { return play2('promoUp', 'promoUp', { grade: grade | 0 }, 0.06); },
      heroDown: function () { return play2('heroDown', 'heroDown', {}, 0.4); },
      bossTimeout: function () { return play2('bossTimeout', 'bossTimeout', {}, 0.4); },
      skillHit: function (info) {
        if (typeof info === 'string') info = { id: info, first: true };
        info = info || {};
        var id = info.id || '';
        var f = { fam: info.family || famOf(id).fam, grade: info.grade || famOf(id).grade };
        if (f.fam === 'galaxy_rush' || f.fam === 'galaxy') {
          if (info.fin) return play2('galaxyFinal', 'galaxyFinal', {}, 0.09);
          var i = info.wave != null ? (info.wave | 0) : (info.j | 0);
          var ch = 'galaxyHit';
          counts[ch] = (counts[ch] || 0) + 1;
          if (st.muted) { skipped[ch] = (skipped[ch] || 0) + 1; return false; }
          var c = ac; if (!c || !eng) { skipped[ch] = (skipped[ch] || 0) + 1; return false; }
          var now = c.currentTime;
          if (thrLast[ch] != null && now - thrLast[ch] < 0.030) {     // 2× 배속에서도 20연타가 뭉개지지 않게 30ms 간격 제한
            skipped[ch] = (skipped[ch] || 0) + 1; skipped._galaxy = (skipped._galaxy || 0) + 1;
            pushLog('galaxyHit', false, 'throttled', now); return false;
          }
          thrLast[ch] = now;
          try { SFX.galaxyHit(eng, now + 0.004, { i: i, grade: f.grade }); } catch (e) {}
          fired[ch] = (fired[ch] || 0) + 1;
          pushLog('galaxyHit', true, null, now);
          return true;
        }
        if (!info.first && !info.fin) return false;                     // 다중 명중은 첫 명중만
        var ch2 = 'skillHit_' + f.fam;
        if (!SFX[ch2]) return false;
        return play2(ch2, ch2, {}, 0.07);
      },

      // ── 상태/검증 ──
      isMuted: function () { return st.muted; },
      isBgmOn: function () { return st.bgmOn; },
      theme: function () { return st.theme; },
      stats: function () {
        return {
          version: VERSION, muted: st.muted, bgmOn: st.bgmOn, theme: st.theme, unlocked: st.unlocked,
          ctxState: ac ? ac.state : null, sampleRate: ac ? ac.sampleRate : null,
          counts: JSON.parse(JSON.stringify(counts)), fired: JSON.parse(JSON.stringify(fired)),
          skipped: JSON.parse(JSON.stringify(skipped)),
          activeVoices: eng ? eng.active.length : 0, maxVoices: eng ? eng.maxVoices : MIX.maxVoices,
          spawned: eng ? eng.spawned : 0, dropped: eng ? eng.dropped : 0, bgmNotes: eng ? eng.bgmNotes : 0,
          bgmRunning: !!bgmTimer, bgmStep: bgmStepI,
          masterGain: eng ? eng.g.master.gain.value : null,
          bgmVol: st.bgmVol, sfxVol: st.sfxVol,
          bgmBusGain: eng ? eng.g.bgmBus.gain.value : null, sfxBusGain: eng ? eng.g.sfxBus.gain.value : null,
          compThreshold: eng ? eng.g.comp.threshold.value : null, compRatio: eng ? eng.g.comp.ratio.value : null,
        };
      },
      graph: function () { return eng ? eng.g : null; },
      log: function () { return logBuf.slice(); },
      resetStats: function () { counts = {}; fired = {}; skipped = {}; thrLast = {}; logBuf.length = 0; if (eng) { eng.spawned = 0; eng.dropped = 0; } },
      bgmInfo: function () {
        return BGM_KEYS.map(function (k) { var T = BGM[k]; return { key: k, name: T.name, mode: T.mode, bpm: T.bpm, len: T.len, stepDur: +T.stepDur.toFixed(4) }; });
      },
      stopBgm: function () { stopBgm(); },
    };

    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () { docHidden = !!document.hidden; syncBgm(); });
    }
    return api;
  }

  // ════════════════════════════════════════════════════════════════════════════
  //  5) 오프라인 렌더 보드 (데모 WAV · 검증용 — 라이브와 같은 합성 함수 그대로)
  // ════════════════════════════════════════════════════════════════════════════
  function createOffline(ctx, opts) {
    opts = opts || {};
    var eng = makeEngine(ctx, { live: false, seed: opts.seed || 0x51F0A11 });
    // 소프트 클립 곡선 (OfflineAudioContext 도 동일)
    return {
      engine: eng, ctx: ctx,
      play: function (name, args, t) {
        var fn = SFX[name];
        if (!fn) throw new Error('unknown sfx ' + name);
        fn(eng, t, args || {});
        return true;
      },
      bgm: function (theme, t0, dur) {
        var T = BGM[theme] || BGM.forest;
        var n = Math.ceil(dur / T.stepDur);
        for (var i = 0; i < n; i++) bgmStep(eng, T.key, i % T.len, t0 + i * T.stepDur);
        return n;
      },
      bgmStep: function (theme, s, t) { bgmStep(eng, theme, s, t); },
    };
  }

  // ════════════════════════════════════════════════════════════════════════════
  window.V2Sfx = {
    VERSION: VERSION, MIX: MIX, BGM: BGM, BGM_KEYS: BGM_KEYS, SFX: SFX,
    SFX_NAMES: Object.keys(SFX),
    create: create,
    createOffline: createOffline,
    mtof: mtof,
  };
})();
