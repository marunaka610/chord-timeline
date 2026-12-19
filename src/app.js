'use strict';

(() => {
  const $ = (id) => document.getElementById(id);

  // =========================================================
  // 音楽理論
  // =========================================================
  const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const TONIC_LABEL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
  };
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const FUNC = {
    major: ['T', 'S', 'T', 'S', 'D', 'T', 'D'],
    minor: ['T', 'S', 'T', 'S', 'D', 'S', 'D'],
    harmonic: ['T', 'S', 'T', 'S', 'D', 'S', 'D'],
  };
  const FLAT_MAJOR = new Set([5, 10, 3, 8, 1, 6]);
  const FLAT_MINOR = new Set([2, 7, 0, 5, 10, 3]);

  // コードの種類: id → [根音からの音程, コード記号, ローマ数字の接尾辞, 表示名]
  const QUAL = {
    maj: [[0, 4, 7], '', '', 'メジャー'],
    m: [[0, 3, 7], 'm', '', 'マイナー'],
    dim: [[0, 3, 6], 'dim', '°', 'ディミニッシュ'],
    aug: [[0, 4, 8], 'aug', '+', 'オーギュメント'],
    sus2: [[0, 2, 7], 'sus2', 'sus2', 'sus2'],
    sus4: [[0, 5, 7], 'sus4', 'sus4', 'sus4'],
    6: [[0, 4, 7, 9], '6', '6', '6'],
    m6: [[0, 3, 7, 9], 'm6', '6', 'm6'],
    7: [[0, 4, 7, 10], '7', '7', '7 (ドミナント)'],
    maj7: [[0, 4, 7, 11], 'maj7', 'M7', 'maj7'],
    m7: [[0, 3, 7, 10], 'm7', '7', 'm7'],
    m7b5: [[0, 3, 6, 10], 'm7♭5', 'ø7', 'm7♭5'],
    dim7: [[0, 3, 6, 9], 'dim7', '°7', 'dim7'],
    mM7: [[0, 3, 7, 11], 'mM7', 'M7', 'mM7'],
    add9: [[0, 4, 7, 14], 'add9', 'add9', 'add9'],
    madd9: [[0, 3, 7, 14], 'madd9', 'add9', 'madd9'],
    '7sus4': [[0, 5, 7, 10], '7sus4', '7sus4', '7sus4'],
    9: [[0, 4, 7, 10, 14], '9', '9', '9'],
  };
  const QUAL_ORDER = Object.keys(QUAL);
  const isMinorish = (iv) => iv.includes(3) && !iv.includes(4);

  /*
    コードの保存形式 (どれか1つ):
      { deg: 0-6, q: 'auto3' | 'auto7', inv, beats }  ダイアトニック (調に追従)
      { root: 0-11, q: QUAL id, inv, beats }          主音からの半音で指定
      { sec: 0-6, q: QUAL id, inv, beats }            セカンダリードミナント (V/x)
  */
  const scale = () => SCALES[S.mode];

  function rootSemi(c) {
    if (c.sec != null) return (scale()[c.sec] + 7) % 12;
    if (c.deg != null) return scale()[c.deg];
    return c.root;
  }

  function intervalsOf(c) {
    if (c.q === 'auto3' || c.q === 'auto7') {
      if (c.sec != null) return QUAL[c.q === 'auto7' ? '7' : 'maj'][0];
      const sc = scale();
      const n = c.q === 'auto7' ? 4 : 3;
      const steps = [];
      for (let k = 0; k < n; k++) {
        const idx = c.deg + k * 2;
        steps.push(sc[idx % 7] + 12 * Math.floor(idx / 7));
      }
      return steps.map((x) => x - steps[0]);
    }
    return QUAL[c.q][0];
  }

  function qualIdOf(iv) {
    const key = iv.join(',');
    return QUAL_ORDER.find((id) => QUAL[id][0].join(',') === key) || 'maj';
  }

  // 主音からの半音 → ローマ数字 (音階上にない音は ♭/♯ で表す)
  function romanOfSemi(r) {
    const sc = scale();
    let i = sc.indexOf(r);
    if (i >= 0) return ROMAN[i];
    i = sc.indexOf((r + 1) % 12);
    if (i >= 0) return '♭' + ROMAN[i];
    i = sc.indexOf((r + 11) % 12);
    return '♯' + ROMAN[i];
  }

  const spell = () => ((S.mode === 'major' ? FLAT_MAJOR : FLAT_MINOR).has(S.tonic) ? FLAT : SHARP);
  // 主音から r 半音の音名。音階外の音は ♭/♯ のローマ数字に合わせて綴る
  function nameOf(r) {
    const sc = scale();
    const pc = (S.tonic + r) % 12;
    if (sc.includes(r)) return spell()[pc];
    return (sc.includes((r + 1) % 12) ? FLAT : SHARP)[pc];
  }

  // 根音の音名から、音程 semis 上の構成音を正しい文字で綴る (E の長3度 → G♯)
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const NATURAL = [0, 2, 4, 5, 7, 9, 11];
  const DEGREE_STEPS = { 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6, 14: 1 };
  function spellAbove(rootName, semis) {
    const li = LETTERS.indexOf(rootName[0]);
    const acc = rootName.slice(1);
    const rootPc = (NATURAL[li] + (acc === '♯' ? 1 : acc === '♭' ? -1 : 0) + 12) % 12;
    const ti = (li + (DEGREE_STEPS[semis] ?? 0)) % 7;
    const pc = (rootPc + semis) % 12;
    let diff = ((pc - NATURAL[ti]) % 12 + 12) % 12;
    if (diff > 6) diff -= 12;
    return LETTERS[ti] + ({ '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' }[diff] ?? '');
  }

  function chordInfo(c) {
    const iv = intervalsOf(c);
    const qid = qualIdOf(iv);
    const [, sym, rnSuffix] = QUAL[qid];
    const r = rootSemi(c);
    const rootPc = (S.tonic + r) % 12;
    const pcs = iv.map((x) => (rootPc + x) % 12);
    const inv = Math.min(c.inv || 0, pcs.length - 1);
    const rootName = nameOf(r);

    let roman;
    if (c.sec != null) {
      const target = { deg: c.sec, q: 'auto3' };
      const tIv = intervalsOf(target);
      const tRn = isMinorish(tIv) || tIv.includes(6) ? ROMAN[c.sec].toLowerCase() : ROMAN[c.sec];
      roman = `V${rnSuffix}/${tRn}`;
    } else {
      const base = romanOfSemi(r);
      roman = (isMinorish(iv) || qid === 'dim' || qid === 'dim7' || qid === 'm7b5' ? base.toLowerCase() : base) + rnSuffix;
    }
    const diatonic = c.deg != null;
    return {
      rootPc,
      pcs,
      bassPc: pcs[inv],
      inv,
      roman: roman + (inv ? ['', '¹', '²', '³'][inv] : ''),
      name: rootName + sym + (inv ? '/' + spellAbove(rootName, iv[inv]) : ''),
      fn: diatonic ? FUNC[S.mode][c.deg] : (c.sec != null ? 'D' : 'X'),
      qid,
    };
  }

  // =========================================================
  // 状態
  // =========================================================
  const DEFAULT = {
    tonic: 0, mode: 'major', ref: 442, temperament: 'equal',
    bpm: 96, meter: '4/4', loop: true, click: false, pattern: 'block',
    chords: [
      { deg: 0, q: 'auto3', inv: 0, beats: 4 },
      { deg: 4, q: 'auto3', inv: 0, beats: 4 },
      { deg: 5, q: 'auto3', inv: 0, beats: 4 },
      { deg: 3, q: 'auto3', inv: 0, beats: 4 },
    ],
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let S = clone(DEFAULT); // 読み込みは末尾の初期化で行う
  let newBeats = 4;
  let newSeventh = false;
  let selected = -1;

  function meter() {
    const [num, den] = S.meter.split('/').map(Number);
    return { num, den };
  }
  const beatSec = () => 60 / S.bpm;          // 拍子の分母の音符 1 拍
  const stepSec = () => beatSec() / 2;       // スケジュール単位 = 半拍
  const totalBeats = () => S.chords.reduce((a, c) => a + c.beats, 0);

  // 強拍 (ベースを置く拍): 小節頭と、4/4の3拍目・6/8の4拍目
  function isStrong(beatInMeasure) {
    const { num } = meter();
    if (beatInMeasure === 0) return true;
    if (num === 4 && beatInMeasure === 2) return true;
    if (num === 6 && beatInMeasure === 3) return true;
    if (num === 5 && beatInMeasure === 3) return true;
    return false;
  }

  // =========================================================
  // チューニング
  // =========================================================
  const RATIOS = {
    equal: Array.from({ length: 12 }, (_, i) => Math.pow(2, i / 12)),
    just: [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8],
    pythagorean: [1, 256 / 243, 9 / 8, 32 / 27, 81 / 64, 4 / 3, 729 / 512, 3 / 2, 128 / 81, 27 / 16, 16 / 9, 243 / 128],
  };
  function freqOf(midi) {
    const r = RATIOS[S.temperament];
    const toA = (9 - S.tonic + 12) % 12;
    const tonicMidi = 69 - toA;
    const d = midi - tonicMidi;
    const oct = Math.floor(d / 12);
    return (S.ref / r[toA]) * r[d - oct * 12] * Math.pow(2, oct);
  }

  // =========================================================
  // ボイシング: ベース (E2〜D♯3) + 前のコードから最小移動の上声
  // =========================================================
  function voice(info, prev) {
    const bass = 40 + ((info.bassPc - 4 + 12) % 12);
    const pcs = [...new Set(info.pcs)];
    const n = pcs.length;
    const cands = [];
    for (let inv = 0; inv < n; inv++) {
      for (const base of [48, 60]) {
        const order = pcs.slice(inv).concat(pcs.slice(0, inv));
        const notes = [];
        let m = base + order[0];
        if (m < 55) m += 12;
        notes.push(m);
        for (let k = 1; k < n; k++) {
          let x = base + order[k];
          while (x <= notes[k - 1]) x += 12;
          notes.push(x);
        }
        if (notes[0] >= 54 && notes[n - 1] <= 84) cands.push(notes);
      }
    }
    const target = prev && prev.length ? prev : [60, 64, 67];
    const cost = (ns) => {
      const a = [...ns].sort((x, y) => x - y);
      const t = [...target].sort((x, y) => x - y);
      let sum = 0;
      for (let k = 0; k < Math.max(a.length, t.length); k++) {
        sum += Math.abs(a[Math.min(k, a.length - 1)] - t[Math.min(k, t.length - 1)]);
      }
      return sum + Math.abs(ns[0] + ns[ns.length - 1] - 130) * 0.15;
    };
    cands.sort((x, y) => cost(x) - cost(y));
    return { bass, upper: cands[0] || [60, 64, 67] };
  }

  // =========================================================
  // 伴奏パターン
  //   k: コード内の半拍位置, N: コードの半拍数, beat: 曲頭からの拍
  //   戻り値: [{ m: MIDIノート, len: 半拍数, v: 強さ0-1 }]
  // =========================================================
  const PATTERNS = {
    block(v, k, N) {
      if (k) return [];
      return [{ m: v.bass, len: N, v: 0.75 }, ...v.upper.map((m) => ({ m, len: N, v: 0.55 }))];
    },
    quarter(v, k, N) {
      if (k % 2) return [];
      const out = v.upper.map((m) => ({ m, len: Math.min(2, N - k) * 0.9, v: k ? 0.42 : 0.55 }));
      if (k === 0) out.push({ m: v.bass, len: N, v: 0.75 });
      return out;
    },
    eighth(v, k, N, beat) {
      const out = v.upper.map((m) => ({ m, len: 0.8, v: k % 2 ? 0.32 : 0.48 }));
      const { num } = meter();
      if (k === 0 || (k % 2 === 0 && isStrong(beat % num))) out.push({ m: v.bass, len: Math.min(4, N - k), v: 0.75 });
      return out;
    },
    oom(v, k, N, beat) {
      if (k % 2) return [];
      const { num } = meter();
      if (k === 0 || isStrong(beat % num)) return [{ m: v.bass, len: Math.min(2, N - k), v: 0.8 }];
      return v.upper.map((m) => ({ m, len: Math.min(2, N - k) * 0.8, v: 0.45 }));
    },
    // アルペジオ: 頭でベース、以降は上声を巡回 (少し響かせる)
    arpUp(v, k, N) {
      if (k === 0) return [{ m: v.bass, len: N, v: 0.7 }, { m: v.upper[0], len: Math.min(N, 4), v: 0.5 }];
      const seq = [...v.upper, v.upper[0] + 12];
      return [{ m: seq[k % seq.length], len: Math.min(N - k, 4), v: 0.48 }];
    },
    arpUpDown(v, k, N) {
      if (k === 0) return [{ m: v.bass, len: N, v: 0.7 }, { m: v.upper[0], len: Math.min(N, 4), v: 0.5 }];
      const up = [...v.upper, v.upper[0] + 12];
      const seq = up.concat(up.slice(1, -1).reverse());
      return [{ m: seq[k % seq.length], len: Math.min(N - k, 4), v: 0.48 }];
    },
    alberti(v, k, N) {
      const u = v.upper;
      const lo = u[0], hi = u[u.length - 1], mid = u[1];
      const seq = [lo, hi, mid, hi];
      const out = [{ m: seq[k % 4], len: 1, v: k % 4 ? 0.42 : 0.55 }];
      if (k === 0) out.push({ m: v.bass, len: N, v: 0.65 });
      return out;
    },
  };

  // 曲全体の演奏データ (MIDI書き出しと共有)
  function renderEvents() {
    const evs = [];
    let prev = null, beat = 0;
    for (const c of S.chords) {
      const v = voice(chordInfo(c), prev);
      prev = v.upper;
      const N = c.beats * 2;
      for (let k = 0; k < N; k++) {
        const b = beat + Math.floor(k / 2);
        for (const e of PATTERNS[S.pattern](v, k, N, b)) evs.push({ step: beat * 2 + k, ...e });
      }
      beat += c.beats;
    }
    return evs;
  }

  // =========================================================
  // 音源
  // =========================================================
  let ctx = null, master = null;
  const live = new Set();

  function ensureAudio() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 4;
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function note(midi, t, dur, vel) {
    const f = freqOf(midi);
    const env = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(16000, f * 12), t);
    lp.frequency.setTargetAtTime(f * 3.5, t + 0.01, 0.5);
    env.connect(lp).connect(master);
    const gain = vel * 0.6;
    const decay = 1.0 + Math.max(0, (84 - midi) / 24) * 2.2;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.006);
    env.gain.setTargetAtTime(0.0001, t + 0.01, decay / 4);
    const end = t + Math.max(0.05, dur - 0.02);
    env.gain.setTargetAtTime(0, end, 0.07);
    for (const [mul, type, amp] of [[1, 'triangle', 0.6], [2, 'sine', 0.22], [3, 'sine', 0.07]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f * mul;
      g.gain.value = amp;
      o.connect(g).connect(env);
      o.start(t);
      o.stop(end + 0.5);
      live.add(o);
      o.onended = () => live.delete(o);
    }
  }

  function clickAt(t, accent) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = accent ? 1760 : 1175;
    g.gain.setValueAtTime(accent ? 0.18 : 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.05);
    live.add(o);
    o.onended = () => live.delete(o);
  }

  function preview(c) {
    ensureAudio();
    if (playing) return;
    const v = voice(chordInfo(c), null);
    const t = ctx.currentTime + 0.01;
    const d = Math.min(1.6, c.beats * beatSec());
    note(v.bass, t, d, 0.75);
    v.upper.forEach((m) => note(m, t, d, 0.55));
  }

  // =========================================================
  // 再生スケジューラ (半拍単位)
  // =========================================================
  let playing = false;
  let startTime = 0;   // 半拍0の時刻
  let cursor = 0;      // 次にスケジュールする半拍
  let byStep = new Map();
  let timer = null;

  function prepare() {
    byStep = new Map();
    for (const e of renderEvents()) {
      if (!byStep.has(e.step)) byStep.set(e.step, []);
      byStep.get(e.step).push(e);
    }
  }

  function schedule() {
    const totalSteps = totalBeats() * 2;
    if (!totalSteps) { stop(); return; }
    const horizon = ctx.currentTime + 0.15;
    while (startTime + cursor * stepSec() < horizon) {
      if (cursor >= totalSteps) {
        if (!S.loop) {
          if (ctx.currentTime >= startTime + totalSteps * stepSec()) stop();
          return;
        }
        startTime += totalSteps * stepSec();
        cursor = 0;
        prepare(); // 編集内容をループ頭で反映
      }
      const t = startTime + cursor * stepSec();
      for (const e of byStep.get(cursor) || []) note(e.m, t, e.len * stepSec(), e.v);
      if (S.click && cursor % 2 === 0) clickAt(t, (cursor / 2) % meter().num === 0);
      cursor++;
    }
  }

  function play() {
    ensureAudio();
    if (!S.chords.length) return;
    playing = true;
    prepare();
    startTime = ctx.currentTime + 0.08;
    cursor = 0;
    schedule();
    timer = setInterval(schedule, 25);
    $('play').classList.add('on');
    $('play').textContent = '■';
    $('play').setAttribute('aria-label', '停止');
    requestAnimationFrame(drawPlayhead);
  }

  function stop() {
    playing = false;
    clearInterval(timer);
    if (ctx) {
      const t = ctx.currentTime;
      live.forEach((o) => { try { o.stop(t + 0.03); } catch (_) {} });
    }
    live.clear();
    $('play').classList.remove('on');
    $('play').textContent = '▶';
    $('play').setAttribute('aria-label', '再生');
    document.querySelectorAll('.playhead').forEach((p) => p.remove());
    document.querySelectorAll('.seg.now').forEach((s) => s.classList.remove('now'));
  }

  function retempo(oldStep) {
    if (!playing) return;
    const pos = (ctx.currentTime - startTime) / oldStep;
    startTime = ctx.currentTime - pos * stepSec();
  }

  // =========================================================
  // MIDI 書き出し (SMF format 0, 480 ticks/四分音符)
  // =========================================================
  function buildMidi() {
    const PPQ = 480;
    const { num, den } = meter();
    const ticksPerBeat = (PPQ * 4) / den;
    const tps = ticksPerBeat / 2;
    const usPerQuarter = Math.round((60e6 / S.bpm) * (den / 4));
    const raw = [];
    for (const e of renderEvents()) {
      const on = Math.round(e.step * tps);
      const off = Math.max(on + 1, Math.round((e.step + e.len) * tps) - 2);
      const vel = Math.max(1, Math.min(127, Math.round(e.v * 120)));
      raw.push({ t: on, d: [0x90, e.m, vel], o: 1 });
      raw.push({ t: off, d: [0x80, e.m, 0], o: 0 });
    }
    raw.sort((a, b) => a.t - b.t || a.o - b.o); // 同時刻は note off を先に

    const bytes = [];
    const vlq = (n) => {
      const st = [n & 0x7f];
      while ((n >>= 7)) st.unshift((n & 0x7f) | 0x80);
      bytes.push(...st);
    };
    const meta = (type, data) => { vlq(0); bytes.push(0xff, type); vlq(data.length); bytes.push(...data); };
    meta(0x03, [...new TextEncoder().encode('Chord Timeline')]);
    meta(0x51, [(usPerQuarter >> 16) & 0xff, (usPerQuarter >> 8) & 0xff, usPerQuarter & 0xff]);
    meta(0x58, [num, Math.log2(den), 24, 8]);
    vlq(0); bytes.push(0xc0, 0); // Acoustic Grand Piano
    let last = 0;
    for (const e of raw) { vlq(e.t - last); bytes.push(...e.d); last = e.t; }
    vlq(ticksPerBeat); bytes.push(0xff, 0x2f, 0x00);

    const u32 = (n) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
    const head = [0x4d, 0x54, 0x68, 0x64, ...u32(6), 0, 0, 0, 1, (PPQ >> 8) & 0xff, PPQ & 0xff];
    const trk = [0x4d, 0x54, 0x72, 0x6b, ...u32(bytes.length)];
    return new Uint8Array([...head, ...trk, ...bytes]);
  }

  $('midi').addEventListener('click', () => {
    if (!S.chords.length) return;
    const blob = new Blob([buildMidi()], { type: 'audio/midi' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `chord-timeline-${TONIC_LABEL[S.tonic].replace('♭', 'b').replace('♯', 's')}-${S.bpm}bpm.mid`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });

  // =========================================================
  // プリセット (定番進行)
  // =========================================================
  const d = (deg, beats = 4, q = 'auto3') => ({ deg, q, inv: 0, beats });
  const d7 = (deg, beats = 4) => d(deg, beats, 'auto7');
  const r = (root, q, beats = 4, inv = 0) => ({ root, q, inv, beats });
  const sec = (deg, beats = 4, q = '7') => ({ sec: deg, q, inv: 0, beats });
  const PRESETS = [
    { name: 'カノン進行', mode: 'major', chords: [d(0, 2), d(4, 2), d(5, 2), d(2, 2), d(3, 2), d(0, 2), d(3, 2), d(4, 2)] },
    { name: '王道進行 (IV–V–iii–vi)', mode: 'major', chords: [d7(3), d(4), d7(2), d(5)] },
    { name: '小室進行 (vi–IV–V–I)', mode: 'major', chords: [d(5), d(3), d(4), d(0)] },
    { name: '50s進行 (I–vi–IV–V)', mode: 'major', chords: [d(0), d(5), d(3), d(4)] },
    { name: '循環 (I–vi–ii–V)', mode: 'major', chords: [d7(0), d7(5), d7(1), d7(4)] },
    { name: 'ii–V–I', mode: 'major', chords: [d7(1), d7(4), d7(0, 8)] },
    { name: '丸サ進行 (Just the Two of Us)', mode: 'major', chords: [d7(3), sec(5), d7(5), r(7, 'm7', 2), sec(3, 2)] },
    { name: 'ブルース (12小節)', mode: 'major', chords: [r(0, '7'), r(5, '7'), r(0, '7', 8), r(5, '7', 8), r(0, '7', 8), r(7, '7'), r(5, '7'), r(0, '7'), r(7, '7')] },
    { name: '借用 (I–♭VI–♭VII–I)', mode: 'major', chords: [d(0), r(8, 'maj'), r(10, 'maj'), d(0)] },
    { name: 'IV–iv–I (サブドミナントマイナー)', mode: 'major', chords: [d(3), r(5, 'm'), d(0, 8)] },
    { name: 'クリシェ (I–IM7–I7–IV)', mode: 'major', chords: [d(0), r(0, 'maj7'), r(0, '7'), d(3)] },
    { name: 'アンダルシア終止 (短調)', mode: 'minor', chords: [d(0), d(6), d(5), r(7, '7')] },
    { name: 'ii–V–i (短調)', mode: 'harmonic', chords: [d7(1), d7(4), d(0, 8, 'auto3')] },
    { name: 'パッヘルベル風 下降ベース', mode: 'major', chords: [d(0, 2), r(7, 'maj', 2, 1), d(5, 2), r(4, 'm', 2, 1), d(3, 2), r(0, 'maj', 2, 1), d(3, 2), d(4, 2)] },
  ];
  // 定番進行の解説 (PRESETS と同じ順)
  const PRESET_NOTES = [
    {
      body: 'パッヘルベルの「カノン」に由来する進行です。根音が「4度下がって2度上がる」動きをくり返し、聴き手に安心感と懐かしさを与えます。J-POPのサビやバラードでもよく使われます。',
      point: '転回形を使うとベースが ド→シ→ラ→ソ→ファ→ミ… と1音ずつ下がります（プリセット「パッヘルベル風 下降ベース」）。',
    },
    {
      body: 'J-POPで特に多く使われる進行です。サブドミナントのIVから始まり、Vで盛り上げたあと I に戻らず、iii → vi とトニックの代理和音へ流れます。解決しきらない分、切なさと前へ進む感じが残ります。',
      point: 'Vの次に I ではなく iii7 を置くのが肝です。IVM7 や iii7 のように7thを足すとより「らしい」響きになります。',
    },
    {
      body: '1990年代、小室哲哉さんの楽曲で多用されたことからこう呼ばれます。短調のトニック vi で始まり、長調のトニック I で終わるため、明るさと暗さの両方を持ち、ループしても飽きにくいのが特徴です。',
      point: '最後の I から最初の vi に戻る動きが自然なので、何周もくり返すダンス曲向きです。',
    },
    {
      body: '1950年代のドゥーワップやオールディーズで定番になった進行で、「スタンド・バイ・ミー」が代表例です。トニック → その代理 → サブドミナント → ドミナントと、機能がわかりやすく巡ります。',
      point: '伴奏を「ベース＋後打ち」や「4分刻み」にすると当時の雰囲気が出ます。',
    },
    {
      body: '「循環コード」とも呼ばれ、ジャズのスタンダード（リズム・チェンジ）の土台になっている進行です。後半の ii–V が強く I に戻ろうとするので、何度でも回し続けられます。',
      point: '50s進行の IV を ii に替えたもの、とも見られます。ii7 は IV とほぼ同じ構成音で、根音だけが違います。',
    },
    {
      body: 'ジャズで最も重要な定型で、サブドミナント（ii）→ ドミナント（V）→ トニック（I）の流れです。根音が完全4度ずつ上がり、V7 の中の不安定な音程（トライトーン）が I へ解決します。',
      point: 'アドリブ練習の基本単位です。転調も「新しいキーの ii–V」で行われることが多いです。',
    },
    {
      body: '椎名林檎さんの「丸の内サディスティック」や、Grover Washington Jr.「Just the Two of Us」で知られる進行です。III7（画面では V7/vi）は vi へのセカンダリードミナント、後半の vm7–I7（I7 は V7/IV）は IV への ii–V になっていて、ループすると自然に IVM7 へ戻ります。',
      point: 'ダイアトニック外の III7・vm7・I7 が都会的でお洒落な響きを作ります。',
    },
    {
      body: '12小節でひと回りする、ブルースの基本形です。I7・IV7・V7 の3つだけで作りますが、本来の長調にはない I7 や IV7（ドミナント7th）を使うのがブルースらしさの源です。',
      point: 'ここでは2小節目で IV に行く「クイック・チェンジ」型で、最後の V7 は頭に戻るための「ターンアラウンド」です。',
    },
    {
      body: '同主短調（ハ長調ならハ短調）から ♭VI と ♭VII を借りてくる進行です。長調の明るさのまま、力強くドラマチックな終わり方になります。ゲーム音楽では「マリオ・カデンツ」と呼ばれることもあります。',
      point: '♭VI → ♭VII → I は根音が全音ずつ上がり、Vを使わずに I へ解決します。',
    },
    {
      body: 'サブドミナントの IV を、同主短調の iv（サブドミナントマイナー）に替えてから I に戻ります。IV の3度の音が半音下がるだけで、ぐっと切なく甘い響きになります。',
      point: 'ハ長調なら F（ファ・ラ・ド）→ Fm（ファ・ラ♭・ド）。この「ラ → ラ♭ → ソ」の半音の動きが聴きどころです。',
    },
    {
      body: '和音の土台はそのままに、中の1音だけを半音ずつ動かす「ライン・クリシェ」です。ハ長調では ド → シ → シ♭ → ラ と下がっていき、静かな流れの中に変化を感じさせます。',
      point: 'I → IM7 → I7 → IV と書けますが、耳で追うのは下がっていく1本の線です。伴奏は「ブロック」がわかりやすいです。',
    },
    {
      body: 'フラメンコでおなじみの、短調の下降進行です。i → VII → VI → V と根音が4つ順に下がり、最後の V は和声的短音階の長三和音なので、強い緊張をもって i に戻ります。',
      point: '最後の V を7thにすると、より強く i に引き戻されます。',
    },
    {
      body: '短調版の ii–V–I です。短調の ii は m7♭5（ハーフディミニッシュ）になり、V は導音を含む V7（和声的短音階）になります。ほの暗く緊張感のある解決です。',
      point: '長調の ii–V–I と聴き比べると、ii の暗さと V7 の引力の違いがよくわかります。',
    },
    {
      body: 'カノン進行に転回形を組み合わせ、ベースが ド → シ → ラ → ソ → ファ → ミ と1音ずつ下がるようにした形です。上の和音の流れは同じでも、ベースが滑らかになるだけで品のある響きになります。',
      point: '分数コード（G/B、Em/G、C/E）がベースを順に下げる役目をしています。タップすると転回形を確認できます。',
    },
  ];

  function showPresetNote(i) {
    const p = PRESETS[i];
    const n = PRESET_NOTES[i];
    const box = $('info');
    if (!p || !n) { box.hidden = true; return; }
    const seq = p.chords.map((c) => chordInfo(c).roman).join(' – ');
    $('infoTitle').textContent = p.name;
    $('infoSeq').textContent = seq;
    $('infoBody').textContent = n.body;
    $('infoPoint').textContent = n.point;
    box.hidden = false;
  }
  $('infoClose').addEventListener('click', () => { $('info').hidden = true; });

  const presetSel = $('preset');
  PRESETS.forEach((p, i) => presetSel.add(new Option(p.name, i)));
  presetSel.addEventListener('change', (e) => {
    const p = PRESETS[e.target.value];
    e.target.value = '';
    e.target.blur();
    if (!p) return;
    if (S.chords.length && !confirm(`「${p.name}」を読み込みます。今のタイムラインは置き換わります。`)) return;
    stop();
    S.mode = p.mode;
    S.chords = clone(p.chords);
    if (S.meter !== '4/4') S.meter = '4/4';
    selected = -1;
    syncControls();
    renderPalette();
    render();
    showPresetNote(Number(PRESETS.indexOf(p)));
  });

  // =========================================================
  // タイムライン描画
  // =========================================================
  const measuresPerRow = () => (window.matchMedia('(max-width: 700px)').matches ? 2 : 4);

  function render() {
    const { num } = meter();
    const mpr = measuresPerRow();
    const rowBeats = mpr * num;
    const total = totalBeats();
    const rows = Math.max(1, Math.ceil(total / rowBeats));
    const tl = $('timeline');
    tl.innerHTML = '';

    for (let rr = 0; rr < rows; rr++) {
      const row = document.createElement('div');
      row.className = 'row';
      const ms = document.createElement('div');
      ms.className = 'measures';
      for (let m = 0; m < mpr; m++) {
        const sp = document.createElement('span');
        sp.textContent = rr * mpr + m + 1;
        ms.appendChild(sp);
      }
      const lane = document.createElement('div');
      lane.className = 'lane';
      lane.style.setProperty('--measure-w', `${100 / mpr}%`);
      lane.style.setProperty('--beat-w', `${100 / rowBeats}%`);
      row.append(ms, lane);
      tl.appendChild(row);
    }
    const lanes = tl.querySelectorAll('.lane');

    let b = 0;
    S.chords.forEach((c, i) => {
      const info = chordInfo(c);
      let s = b;
      const e = b + c.beats;
      while (s < e) {
        const rr = Math.floor(s / rowBeats);
        const segEnd = Math.min(e, (rr + 1) * rowBeats);
        const seg = document.createElement('div');
        seg.className = 'seg' + (s > b ? ' cont' : '') + (segEnd < e ? ' split' : '') + (i === selected ? ' sel' : '');
        seg.dataset.index = i;
        seg.style.setProperty('--fn', `var(--${info.fn})`);
        seg.style.left = `${((s - rr * rowBeats) / rowBeats) * 100}%`;
        seg.style.width = `calc(${((segEnd - s) / rowBeats) * 100}% - 3px)`;
        seg.innerHTML = s === b
          ? `<span class="rn">${info.roman}</span><span class="cn">${info.name} · ${c.beats}拍</span>`
          : `<span class="cn">…${info.roman}</span>`;
        if (lanes[rr]) lanes[rr].appendChild(seg);
        s = segEnd;
      }
      b = e;
    });

    $('empty').hidden = S.chords.length > 0;
    const bars = total / num;
    const sec = total * beatSec();
    $('tlInfo').textContent = `${S.chords.length}コード ・ ${Number.isInteger(bars) ? bars : bars.toFixed(2)}小節 ・ ${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
    renderEditor();
    save();
  }

  function drawPlayhead() {
    if (!playing) return;
    const total = totalBeats();
    const rowBeats = measuresPerRow() * meter().num;
    const pos = Math.max(0, (ctx.currentTime - startTime) / beatSec());
    document.querySelectorAll('.playhead').forEach((p) => p.remove());
    if (pos < total) {
      const rr = Math.floor(pos / rowBeats);
      const lane = document.querySelectorAll('.lane')[rr];
      if (lane) {
        const ph = document.createElement('div');
        ph.className = 'playhead';
        ph.style.left = `${((pos - rr * rowBeats) / rowBeats) * 100}%`;
        lane.appendChild(ph);
      }
      let b = 0, cur = -1;
      for (let i = 0; i < S.chords.length; i++) {
        if (pos >= b && pos < b + S.chords[i].beats) { cur = i; break; }
        b += S.chords[i].beats;
      }
      document.querySelectorAll('.seg').forEach((s) => s.classList.toggle('now', Number(s.dataset.index) === cur));
    }
    requestAnimationFrame(drawPlayhead);
  }

  // =========================================================
  // パレット
  // =========================================================
  // 調ごとの「借用・セカンダリー」候補
  function extras() {
    const q7 = newSeventh;
    if (S.mode === 'major') {
      return [
        sec(4, 0, q7 ? '7' : 'maj'), sec(5, 0, q7 ? '7' : 'maj'), sec(1, 0, q7 ? '7' : 'maj'), sec(3, 0, q7 ? '7' : 'maj'), sec(2, 0, q7 ? '7' : 'maj'),
        r(5, q7 ? 'm7' : 'm', 0), r(10, q7 ? '7' : 'maj', 0), r(8, q7 ? 'maj7' : 'maj', 0), r(3, q7 ? 'maj7' : 'maj', 0),
        r(1, q7 ? 'maj7' : 'maj', 0), r(7, '7sus4', 0), r(0, q7 ? 'maj7' : 'add9', 0), r(11, 'dim7', 0),
      ];
    }
    return [
      r(7, q7 ? '7' : 'maj', 0), r(5, q7 ? '7' : 'maj', 0), r(1, q7 ? 'maj7' : 'maj', 0),
      sec(3, 0, q7 ? '7' : 'maj'), sec(2, 0, q7 ? '7' : 'maj'), sec(5, 0, q7 ? '7' : 'maj'),
      r(11, 'dim7', 0), r(0, q7 ? 'maj7' : 'maj', 0), r(7, '7sus4', 0), r(0, q7 ? 'm7' : 'madd9', 0),
    ];
  }

  function paletteButton(c, onClick) {
    const info = chordInfo(c);
    const btn = document.createElement('button');
    btn.className = 'pc';
    btn.style.setProperty('--fn', `var(--${info.fn})`);
    btn.innerHTML = `<span class="rn">${info.roman}</span><span class="cn">${info.name}</span>`;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function renderPalette() {
    const pal = $('palette');
    pal.innerHTML = '';
    for (let deg = 0; deg < 7; deg++) {
      pal.appendChild(paletteButton({ deg, q: newSeventh ? 'auto7' : 'auto3', inv: 0, beats: newBeats },
        () => addChord({ deg, q: newSeventh ? 'auto7' : 'auto3', inv: 0 })));
    }
    const pal2 = $('palette2');
    pal2.innerHTML = '';
    for (const x of extras()) {
      const { beats, ...rest } = x;
      pal2.appendChild(paletteButton({ ...rest, beats: newBeats }, () => addChord(rest)));
    }
    $('newBeats').textContent = newBeats;
  }

  function addChord(base) {
    const c = { ...clone(base), beats: newBeats };
    const at = selected >= 0 ? selected + 1 : S.chords.length;
    S.chords.splice(at, 0, c);
    if (selected >= 0) selected = at;
    preview(c);
    render();
  }

  // =========================================================
  // 選択中のコード編集
  // =========================================================
  function rootValue(c) {
    if (c.sec != null) return `s${c.sec}`;
    return String(rootSemi(c));
  }

  function renderEditor() {
    const ed = $('editor');
    if (selected < 0 || selected >= S.chords.length) { selected = -1; ed.hidden = true; return; }
    const c = S.chords[selected];
    const info = chordInfo(c);
    ed.hidden = false;
    $('edName').textContent = `${info.roman} ${info.name}`;

    // 根音: 12半音 + セカンダリードミナント
    const rootSel = $('edRoot');
    rootSel.innerHTML = '';
    const g1 = document.createElement('optgroup');
    g1.label = '根音';
    for (let x = 0; x < 12; x++) {
      const dia = scale().includes(x);
      g1.appendChild(new Option(`${romanOfSemi(x)}  ${nameOf(x)}${dia ? '' : ' ・'}`, String(x)));
    }
    const g2 = document.createElement('optgroup');
    g2.label = 'セカンダリードミナント';
    for (let t = 1; t < 7; t++) {
      g2.appendChild(new Option(`V/${ROMAN[t]}  ${nameOf((scale()[t] + 7) % 12)}`, `s${t}`));
    }
    rootSel.append(g1, g2);
    rootSel.value = rootValue(c);

    // 種類: ダイアトニック(自動) + 全種類
    const qSel = $('edQ');
    qSel.innerHTML = '';
    const canAuto = c.deg != null || c.sec != null;
    const a3 = new Option(c.sec != null ? '自動 (メジャー)' : 'ダイアトニック (3和音)', 'auto3');
    const a7 = new Option(c.sec != null ? '自動 (7th)' : 'ダイアトニック (7th)', 'auto7');
    a3.disabled = a7.disabled = !canAuto;
    qSel.append(a3, a7);
    for (const id of QUAL_ORDER) qSel.add(new Option(`${QUAL[id][3]}`, id));
    qSel.value = c.q;

    const invSel = $('edInv');
    const nNotes = intervalsOf(c).length;
    [...invSel.options].forEach((o) => { o.disabled = Number(o.value) >= nNotes; });
    invSel.value = Math.min(c.inv || 0, nNotes - 1);
    $('edBeats').textContent = c.beats;
  }

  function setRoot(c, val) {
    if (val.startsWith('s')) {
      const t = Number(val.slice(1));
      const q = c.q === 'auto7' || QUAL[c.q] && QUAL[c.q][0].length > 3 ? '7' : 'maj';
      delete c.deg; delete c.root;
      c.sec = t;
      c.q = q;
      return;
    }
    const x = Number(val);
    const wasAuto = c.q === 'auto3' || c.q === 'auto7';
    const curIv = intervalsOf(c);
    delete c.sec;
    const di = scale().indexOf(x);
    if (wasAuto && di >= 0) { delete c.root; c.deg = di; return; }
    // 自動のまま非ダイアトニック音へ → 現在の響きの種類を維持
    if (wasAuto) c.q = qualIdOf(curIv);
    delete c.deg;
    c.root = x;
  }

  function setQual(c, q) {
    if (q === 'auto3' || q === 'auto7') { c.q = q; return; }
    if (c.deg != null) { c.root = scale()[c.deg]; delete c.deg; }
    c.q = q;
  }

  $('timeline').addEventListener('click', (e) => {
    const seg = e.target.closest('.seg');
    if (!seg) { selected = -1; render(); return; }
    const i = Number(seg.dataset.index);
    selected = selected === i ? -1 : i;
    if (selected >= 0) preview(S.chords[selected]);
    render();
  });

  const editSel = (fn) => { if (selected < 0) return; fn(S.chords[selected]); render(); };
  $('edRoot').addEventListener('change', (e) => editSel((c) => { setRoot(c, e.target.value); preview(c); }));
  $('edQ').addEventListener('change', (e) => editSel((c) => { setQual(c, e.target.value); c.inv = Math.min(c.inv || 0, intervalsOf(c).length - 1); preview(c); }));
  $('edInv').addEventListener('change', (e) => editSel((c) => { c.inv = Number(e.target.value); preview(c); }));
  $('edBeatsDown').addEventListener('click', () => editSel((c) => { c.beats = Math.max(1, c.beats - 1); }));
  $('edBeatsUp').addEventListener('click', () => editSel((c) => { c.beats = Math.min(32, c.beats + 1); }));
  $('edLeft').addEventListener('click', () => {
    if (selected <= 0) return;
    [S.chords[selected - 1], S.chords[selected]] = [S.chords[selected], S.chords[selected - 1]];
    selected--; render();
  });
  $('edRight').addEventListener('click', () => {
    if (selected < 0 || selected >= S.chords.length - 1) return;
    [S.chords[selected + 1], S.chords[selected]] = [S.chords[selected], S.chords[selected + 1]];
    selected++; render();
  });
  $('edDup').addEventListener('click', () => {
    if (selected < 0) return;
    S.chords.splice(selected + 1, 0, clone(S.chords[selected]));
    selected++; render();
  });
  $('edDel').addEventListener('click', () => {
    if (selected < 0) return;
    S.chords.splice(selected, 1);
    selected = Math.min(selected, S.chords.length - 1);
    render();
  });
  $('edClose').addEventListener('click', () => { selected = -1; render(); });
  $('clear').addEventListener('click', () => {
    if (!S.chords.length || !confirm('タイムラインのコードをすべて消去しますか？')) return;
    stop();
    S.chords = [];
    selected = -1;
    render();
  });

  // =========================================================
  // 設定
  // =========================================================
  const tonicSel = $('tonic');
  TONIC_LABEL.forEach((n, i) => tonicSel.add(new Option(n, i)));

  function syncControls() {
    tonicSel.value = S.tonic;
    $('mode').value = S.mode;
    $('ref').value = S.ref;
    $('refVal').textContent = `A4 = ${S.ref} Hz`;
    $('temperament').value = S.temperament;
    $('bpm').value = S.bpm;
    $('meter').value = S.meter;
    $('pattern').value = S.pattern;
    $('loop').checked = S.loop;
    $('click').checked = S.click;
  }

  const onKey = () => { renderPalette(); render(); };
  tonicSel.addEventListener('change', (e) => { S.tonic = Number(e.target.value); onKey(); });
  $('mode').addEventListener('change', (e) => { S.mode = e.target.value; onKey(); });
  const setRef = (hz) => { S.ref = Math.min(462, Math.max(422, Math.round(hz))); syncControls(); save(); };
  $('ref').addEventListener('input', (e) => setRef(Number(e.target.value)));
  $('refDown').addEventListener('click', () => setRef(S.ref - 1));
  $('refUp').addEventListener('click', () => setRef(S.ref + 1));
  $('temperament').addEventListener('change', (e) => { S.temperament = e.target.value; save(); });
  $('pattern').addEventListener('change', (e) => { S.pattern = e.target.value; e.target.blur(); if (playing) prepare(); save(); });

  const setBpm = (v) => {
    const old = stepSec();
    S.bpm = Math.min(260, Math.max(30, Math.round(v) || 96));
    retempo(old);
    syncControls();
    render();
  };
  $('bpm').addEventListener('change', (e) => setBpm(Number(e.target.value)));
  $('bpmDown').addEventListener('click', () => setBpm(S.bpm - 1));
  $('bpmUp').addEventListener('click', () => setBpm(S.bpm + 1));
  $('meter').addEventListener('change', (e) => {
    S.meter = e.target.value;
    newBeats = meter().num;
    renderPalette();
    render();
  });
  $('loop').addEventListener('change', (e) => { S.loop = e.target.checked; save(); });
  $('click').addEventListener('change', (e) => { S.click = e.target.checked; save(); });

  $('newBeatsDown').addEventListener('click', () => { newBeats = Math.max(1, newBeats - 1); $('newBeats').textContent = newBeats; });
  $('newBeatsUp').addEventListener('click', () => { newBeats = Math.min(32, newBeats + 1); $('newBeats').textContent = newBeats; });
  $('newSeventh').addEventListener('change', (e) => { newSeventh = e.target.checked; renderPalette(); });

  $('play').addEventListener('click', () => (playing ? stop() : play()));
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.target.closest('input[type="number"], select')) return;
    e.preventDefault();
    playing ? stop() : play();
  });

  // =========================================================
  // 保存 (URL と localStorage)
  //   コード: d{度数}[s]  r{半音}-{種類}  v{対象度数}-{種類}  + [i{転回}] + :{拍数}
  //   旧形式 "{度数}[s]:{拍数}" も読める
  // =========================================================
  function encChord(c) {
    let t;
    if (c.sec != null) t = `v${c.sec + 1}-${c.q}`;
    else if (c.deg != null) t = `d${c.deg + 1}${c.q === 'auto7' ? 's' : ''}`;
    else t = `r${c.root}-${c.q}`;
    if (c.inv) t += `i${c.inv}`;
    return `${t}:${c.beats}`;
  }
  const clampQ = (q) => (QUAL[q] || q === 'auto3' || q === 'auto7' ? q : 'maj');
  function decChord(tok) {
    const [body, b] = tok.split(':');
    const beats = Math.min(32, Math.max(1, parseInt(b, 10) || 4));
    const im = body.match(/i(\d)$/);
    const inv = im ? Number(im[1]) : 0;
    const core = im ? body.slice(0, -2) : body;
    let m;
    if ((m = core.match(/^d?(\d)(s?)$/))) return { deg: Math.min(6, Math.max(0, m[1] - 1)), q: m[2] ? 'auto7' : 'auto3', inv, beats };
    if ((m = core.match(/^r(\d+)-(.+)$/))) return { root: Math.min(11, Number(m[1])), q: clampQ(m[2]) === 'auto3' ? 'maj' : clampQ(m[2]), inv, beats };
    if ((m = core.match(/^v(\d)-(.+)$/))) return { sec: Math.min(6, Math.max(1, m[1] - 1)), q: clampQ(m[2]), inv, beats };
    return { deg: 0, q: 'auto3', inv: 0, beats };
  }

  function encode(s) {
    return new URLSearchParams({
      k: `${s.tonic}${{ major: 'm', minor: 'i', harmonic: 'h' }[s.mode]}`,
      a: s.ref, t: s.temperament[0], bpm: s.bpm, m: s.meter, p: s.pattern,
      c: s.chords.map(encChord).join('.'),
      l: s.loop ? 1 : 0, mc: s.click ? 1 : 0,
    }).toString();
  }
  function decode(str) {
    const p = new URLSearchParams(str);
    if (!p.has('c')) return null;
    const k = p.get('k') || '0m';
    const s = clone(DEFAULT);
    s.tonic = Math.min(11, Math.max(0, parseInt(k, 10) || 0));
    s.mode = { m: 'major', i: 'minor', h: 'harmonic' }[k.slice(-1)] || 'major';
    s.ref = Math.min(462, Math.max(422, Number(p.get('a')) || 442));
    s.temperament = { e: 'equal', j: 'just', p: 'pythagorean' }[p.get('t')] || 'equal';
    s.bpm = Math.min(260, Math.max(30, Number(p.get('bpm')) || 96));
    s.meter = ['2/4', '3/4', '4/4', '5/4', '6/8'].includes(p.get('m')) ? p.get('m') : '4/4';
    s.pattern = PATTERNS[p.get('p')] ? p.get('p') : 'block';
    s.loop = p.get('l') !== '0';
    s.click = p.get('mc') === '1';
    s.chords = (p.get('c') || '').split('.').filter(Boolean).map(decChord);
    return s;
  }
  function save() {
    const q = encode(S);
    history.replaceState(null, '', `#${q}`);
    try { localStorage.setItem('chord-timeline', q); } catch (_) {}
  }
  function load() {
    const fromHash = decode(location.hash.slice(1));
    if (fromHash) return fromHash;
    try {
      const v = localStorage.getItem('chord-timeline');
      const s = v && decode(v);
      if (s) return s;
    } catch (_) {}
    return clone(DEFAULT);
  }

  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  window.matchMedia('(max-width: 700px)').addEventListener('change', render);

  // テスト用
  window.__chord = { chordInfo, freqOf, voice, renderEvents, buildMidi, decChord, encChord, PRESETS, get state() { return S; } };

  S = load();
  newBeats = meter().num;
  syncControls();
  renderPalette();
  render();
})();
