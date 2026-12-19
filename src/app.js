'use strict';

(() => {
  const $ = (id) => document.getElementById(id);

  // ---------- 音楽理論 ----------
  const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const TONIC_LABEL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
  };
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  // 度数ごとの機能 (T/S/D) — 色分け用
  const FUNC = {
    major: ['T', 'S', 'T', 'S', 'D', 'T', 'D'],
    minor: ['T', 'S', 'T', 'S', 'D', 'S', 'D'],
    harmonic: ['T', 'S', 'T', 'S', 'D', 'S', 'D'],
  };
  // フラット系のキー (長調の主音 / 短調の主音)
  const FLAT_MAJOR = new Set([5, 10, 3, 8, 1, 6]);
  const FLAT_MINOR = new Set([2, 7, 0, 5, 10, 3]);

  // 構成音の音程 (根音からの半音) → [コード記号の接尾辞, ローマ数字の書式]
  const QUALITY = {
    '4,7': ['', (r) => r],
    '3,7': ['m', (r) => r.toLowerCase()],
    '3,6': ['dim', (r) => r.toLowerCase() + '°'],
    '4,8': ['aug', (r) => r + '+'],
    '4,7,11': ['maj7', (r) => r + 'M7'],
    '4,7,10': ['7', (r) => r + '7'],
    '3,7,10': ['m7', (r) => r.toLowerCase() + '7'],
    '3,6,10': ['m7♭5', (r) => r.toLowerCase() + 'ø7'],
    '3,6,9': ['dim7', (r) => r.toLowerCase() + '°7'],
    '3,7,11': ['mM7', (r) => r.toLowerCase() + 'M7'],
    '4,8,11': ['augM7', (r) => r + '+M7'],
  };

  // ---------- 状態 ----------
  const DEFAULT = {
    tonic: 0, mode: 'major', ref: 442, temperament: 'equal',
    bpm: 96, meter: '4/4', loop: true, click: false,
    chords: [
      { deg: 0, beats: 4, seventh: false },
      { deg: 4, beats: 4, seventh: false },
      { deg: 5, beats: 4, seventh: false },
      { deg: 3, beats: 4, seventh: false },
    ],
  };
  let S = load();
  let newBeats = meter().num;
  let newSeventh = false;
  let selected = -1;

  function meter() {
    const [num, den] = S.meter.split('/').map(Number);
    return { num, den };
  }
  // テンポは拍子の分母の音符 1 拍あたり (4/4なら♩、6/8なら♪)
  const beatSec = () => 60 / S.bpm;
  const totalBeats = () => S.chords.reduce((a, c) => a + c.beats, 0);

  function chordInfo(c) {
    const sc = SCALES[S.mode];
    const n = c.seventh ? 4 : 3;
    const steps = [];
    for (let k = 0; k < n; k++) {
      const idx = c.deg + k * 2;
      steps.push(sc[idx % 7] + 12 * Math.floor(idx / 7));
    }
    const intervals = steps.slice(1).map((s) => s - steps[0]);
    const q = QUALITY[intervals.join(',')] || ['?', (r) => r];
    const rootPc = (S.tonic + steps[0]) % 12;
    const flat = (S.mode === 'major' ? FLAT_MAJOR : FLAT_MINOR).has(S.tonic);
    return {
      rootPc,
      pcs: steps.map((s) => (S.tonic + s) % 12),
      roman: q[1](ROMAN[c.deg]),
      name: (flat ? FLAT : SHARP)[rootPc] + q[0],
      fn: FUNC[S.mode][c.deg],
    };
  }

  // ---------- チューニング ----------
  const RATIOS = {
    equal: Array.from({ length: 12 }, (_, i) => Math.pow(2, i / 12)),
    just: [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8],
    pythagorean: [1, 256 / 243, 9 / 8, 32 / 27, 81 / 64, 4 / 3, 729 / 512, 3 / 2, 128 / 81, 27 / 16, 16 / 9, 243 / 128],
  };
  // A4 = 基準音 を固定し、キーの主音を起点に音律を組む
  function freqOf(midi) {
    const r = RATIOS[S.temperament];
    const toA = (9 - S.tonic + 12) % 12;
    const tonicMidi = 69 - toA;
    const d = midi - tonicMidi;
    const oct = Math.floor(d / 12);
    return (S.ref / r[toA]) * r[d - oct * 12] * Math.pow(2, oct);
  }

  // ---------- ボイシング ----------
  // ベースは根音 (E2〜D♯3)、上声は前のコードから最小移動になる転回形 (G3〜G5付近)
  function voice(info, prev) {
    const bass = 40 + ((info.rootPc - 4 + 12) % 12);
    const cands = [];
    const n = info.pcs.length;
    for (let inv = 0; inv < n; inv++) {
      for (const base of [48, 60]) {
        const pcs = info.pcs.slice(inv).concat(info.pcs.slice(0, inv));
        const notes = [];
        let m = base + pcs[0];
        if (m < 55) m += 12;
        notes.push(m);
        for (let k = 1; k < n; k++) {
          let x = base + pcs[k];
          while (x <= notes[k - 1]) x += 12;
          notes.push(x);
        }
        if (notes[0] >= 54 && notes[n - 1] <= 81) cands.push(notes);
      }
    }
    const target = prev && prev.length ? prev : [60, 64, 67];
    const cost = (ns) => {
      const a = [...ns].sort((x, y) => x - y);
      const t = [...target].sort((x, y) => x - y);
      let sum = 0;
      for (let k = 0; k < Math.max(a.length, t.length); k++) {
        sum += Math.abs((a[Math.min(k, a.length - 1)]) - (t[Math.min(k, t.length - 1)]));
      }
      return sum + Math.abs(ns[0] + ns[ns.length - 1] - 128) * 0.15; // 中央寄りを少し優先
    };
    cands.sort((x, y) => cost(x) - cost(y));
    return { bass, upper: cands[0] };
  }

  // ---------- 音源 ----------
  let ctx = null, master = null;
  const live = new Set(); // 停止用に鳴っているノードを保持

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

  function note(midi, t, dur, gain) {
    const f = freqOf(midi);
    const env = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(16000, f * 12), t);
    lp.frequency.setTargetAtTime(f * 3.5, t + 0.01, 0.5);
    env.connect(lp).connect(master);
    const decay = 1.0 + Math.max(0, (84 - midi) / 24) * 2.2;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.006);
    env.gain.setTargetAtTime(0.0001, t + 0.01, decay / 4);
    const end = t + Math.max(0.05, dur - 0.03);
    env.gain.setTargetAtTime(0, end, 0.08);
    const parts = [[1, 'triangle', 0.6], [2, 'sine', 0.22], [3, 'sine', 0.07]];
    for (const [mul, type, amp] of parts) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f * mul;
      g.gain.value = amp;
      o.connect(g).connect(env);
      o.start(t);
      o.stop(end + 0.6);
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

  let prevVoicing = null;
  function playChord(c, t, dur) {
    const v = voice(chordInfo(c), prevVoicing);
    prevVoicing = v.upper;
    note(v.bass, t, dur, 0.5);
    v.upper.forEach((m) => note(m, t, dur, 0.32));
  }

  function preview(c) {
    ensureAudio();
    if (playing) return;
    prevVoicing = null;
    playChord(c, ctx.currentTime + 0.01, Math.min(1.6, c.beats * beatSec()));
  }

  // ---------- 再生スケジューラ ----------
  let playing = false;
  let startTime = 0;     // 拍0の時刻
  let cursor = 0;        // 次にスケジュールする拍
  let starts = new Map(); // 開始拍 → コード
  let timer = null;

  function rebuildStarts() {
    starts = new Map();
    let b = 0;
    S.chords.forEach((c, i) => { starts.set(b, i); b += c.beats; });
  }

  function schedule() {
    const total = totalBeats();
    if (!total) { stop(); return; }
    const horizon = ctx.currentTime + 0.15;
    while (startTime + cursor * beatSec() < horizon) {
      if (cursor >= total) {
        if (!S.loop) {
          if (ctx.currentTime >= startTime + total * beatSec()) stop();
          return;
        }
        startTime += total * beatSec();
        cursor = 0;
        rebuildStarts();
        prevVoicing = null;
      }
      const t = startTime + cursor * beatSec();
      if (starts.has(cursor)) {
        const c = S.chords[starts.get(cursor)];
        playChord(c, t, c.beats * beatSec());
      }
      if (S.click) clickAt(t, cursor % meter().num === 0);
      cursor++;
    }
  }

  function play() {
    ensureAudio();
    if (!S.chords.length) return;
    playing = true;
    prevVoicing = null;
    rebuildStarts();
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

  // 再生中のテンポ変更: 今の拍位置を保ったまま時刻を付け替える
  function retempo(oldBeat) {
    if (!playing) return;
    const pos = (ctx.currentTime - startTime) / oldBeat;
    startTime = ctx.currentTime - pos * beatSec();
  }

  // ---------- タイムライン描画 ----------
  const measuresPerRow = () => (window.matchMedia('(max-width: 700px)').matches ? 2 : 4);

  function render() {
    const { num } = meter();
    const mpr = measuresPerRow();
    const rowBeats = mpr * num;
    const total = totalBeats();
    const rows = Math.max(1, Math.ceil(total / rowBeats));
    const tl = $('timeline');
    tl.innerHTML = '';
    tl.style.setProperty('--beats', rowBeats);

    for (let r = 0; r < rows; r++) {
      const row = document.createElement('div');
      row.className = 'row';
      row.dataset.row = r;
      const ms = document.createElement('div');
      ms.className = 'measures';
      for (let m = 0; m < mpr; m++) {
        const sp = document.createElement('span');
        sp.textContent = r * mpr + m + 1;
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
        const r = Math.floor(s / rowBeats);
        const rowEnd = (r + 1) * rowBeats;
        const segEnd = Math.min(e, rowEnd);
        const seg = document.createElement('div');
        seg.className = 'seg' + (s > b ? ' cont' : '') + (segEnd < e ? ' split' : '') + (i === selected ? ' sel' : '');
        seg.dataset.index = i;
        seg.style.setProperty('--fn', `var(--${info.fn})`);
        seg.style.left = `${((s - r * rowBeats) / rowBeats) * 100}%`;
        seg.style.width = `calc(${((segEnd - s) / rowBeats) * 100}% - 3px)`;
        seg.innerHTML = s === b
          ? `<span class="rn">${info.roman}</span><span class="cn">${info.name} · ${c.beats}拍</span>`
          : `<span class="cn">…${info.roman}</span>`;
        lanes[r] && lanes[r].appendChild(seg);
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
      const r = Math.floor(pos / rowBeats);
      const lane = document.querySelectorAll('.lane')[r];
      if (lane) {
        const ph = document.createElement('div');
        ph.className = 'playhead';
        ph.style.left = `${((pos - r * rowBeats) / rowBeats) * 100}%`;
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

  // ---------- パレット ----------
  function renderPalette() {
    const pal = $('palette');
    pal.innerHTML = '';
    for (let d = 0; d < 7; d++) {
      const c = { deg: d, beats: newBeats, seventh: newSeventh };
      const info = chordInfo(c);
      const btn = document.createElement('button');
      btn.className = 'pc';
      btn.style.setProperty('--fn', `var(--${info.fn})`);
      btn.innerHTML = `<span class="rn">${info.roman}</span><span class="cn">${info.name}</span>`;
      btn.addEventListener('click', () => addChord(d));
      pal.appendChild(btn);
    }
    $('newBeats').textContent = newBeats;
    const edDeg = $('edDeg');
    edDeg.innerHTML = '';
    for (let d = 0; d < 7; d++) {
      const info = chordInfo({ deg: d, seventh: false });
      edDeg.add(new Option(`${info.roman}  ${info.name}`, d));
    }
  }

  function addChord(deg) {
    const c = { deg, beats: newBeats, seventh: newSeventh };
    const at = selected >= 0 ? selected + 1 : S.chords.length;
    S.chords.splice(at, 0, c);
    if (selected >= 0) selected = at;
    preview(c);
    render();
  }

  // ---------- 選択中のコード編集 ----------
  function renderEditor() {
    const ed = $('editor');
    if (selected < 0 || selected >= S.chords.length) { selected = -1; ed.hidden = true; return; }
    const c = S.chords[selected];
    const info = chordInfo(c);
    ed.hidden = false;
    $('edName').textContent = `${info.roman} ${info.name}`;
    $('edDeg').value = c.deg;
    $('edBeats').textContent = c.beats;
    $('edSeventh').checked = c.seventh;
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
  $('edDeg').addEventListener('change', (e) => editSel((c) => { c.deg = Number(e.target.value); preview(c); }));
  $('edBeatsDown').addEventListener('click', () => editSel((c) => { c.beats = Math.max(1, c.beats - 1); }));
  $('edBeatsUp').addEventListener('click', () => editSel((c) => { c.beats = Math.min(32, c.beats + 1); }));
  $('edSeventh').addEventListener('change', (e) => editSel((c) => { c.seventh = e.target.checked; preview(c); }));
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
    S.chords.splice(selected + 1, 0, { ...S.chords[selected] });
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

  // ---------- 設定 ----------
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

  const setBpm = (v) => {
    const old = beatSec();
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

  // ---------- 保存 (URL と localStorage) ----------
  function encode(s) {
    const c = s.chords.map((x) => `${x.deg + 1}${x.seventh ? 's' : ''}:${x.beats}`).join('.');
    return new URLSearchParams({
      k: `${s.tonic}${{ major: 'm', minor: 'i', harmonic: 'h' }[s.mode]}`, a: s.ref, t: s.temperament[0], bpm: s.bpm, m: s.meter, c,
      l: s.loop ? 1 : 0, mc: s.click ? 1 : 0,
    }).toString();
  }
  function decode(str) {
    const p = new URLSearchParams(str);
    if (!p.has('c')) return null;
    const k = p.get('k') || '0m';
    const s = { ...DEFAULT };
    s.tonic = Math.min(11, Math.max(0, parseInt(k, 10) || 0));
    s.mode = { m: 'major', i: 'minor', h: 'harmonic' }[k.slice(-1)] || 'major';
    s.ref = Math.min(462, Math.max(422, Number(p.get('a')) || 442));
    s.temperament = { e: 'equal', j: 'just', p: 'pythagorean' }[p.get('t')] || 'equal';
    s.bpm = Math.min(260, Math.max(30, Number(p.get('bpm')) || 96));
    s.meter = ['2/4', '3/4', '4/4', '5/4', '6/8'].includes(p.get('m')) ? p.get('m') : '4/4';
    s.loop = p.get('l') !== '0';
    s.click = p.get('mc') === '1';
    s.chords = (p.get('c') || '').split('.').filter(Boolean).map((tok) => {
      const [d, b] = tok.split(':');
      return {
        deg: Math.min(6, Math.max(0, parseInt(d, 10) - 1 || 0)),
        seventh: d.endsWith('s'),
        beats: Math.min(32, Math.max(1, parseInt(b, 10) || 4)),
      };
    });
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
    return JSON.parse(JSON.stringify(DEFAULT));
  }

  // ダブルクリック・ピンチでの拡大を防ぐ
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

  window.matchMedia('(max-width: 700px)').addEventListener('change', render);

  // テスト用に内部関数を公開
  window.__chord = { chordInfo, freqOf, voice, get state() { return S; } };

  syncControls();
  renderPalette();
  render();
})();
