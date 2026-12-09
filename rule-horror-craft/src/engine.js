/* ==========================================================================
   엔진 — 상태 / 렌더 / 수칙 수첩 / 도감 / 사운드
   ========================================================================== */
(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    json(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  };

  /* ---------------- 메타(영구 기록) ---------------- */
  const meta = {
    xp: parseInt(store.get('rhc.xp', '0'), 10) || 0,
    endings: store.json('rhc.endings', {}),
    achs: store.json('rhc.achs', {}),
    mute: store.get('rhc.mute', '0') === '1',
    book: parseInt(store.get('rhc.book', '0'), 10) || 0,
    plays: parseInt(store.get('rhc.plays', '0'), 10) || 0,
  };
  const saveMeta = () => {
    store.set('rhc.xp', String(meta.xp));
    store.set('rhc.endings', JSON.stringify(meta.endings));
    store.set('rhc.achs', JSON.stringify(meta.achs));
    store.set('rhc.book', String(meta.book));
    store.set('rhc.plays', String(meta.plays));
  };

  function levelInfo(xp) {
    let lvl = 1, need = 80, acc = 0;
    while (xp >= acc + need && lvl < 60) { acc += need; lvl++; need = Math.round(need * 1.32); }
    return { lvl, cur: xp - acc, need };
  }

  /* ---------------- 사운드 (WebAudio) ---------------- */
  const Snd = (function () {
    let ctx = null, musicTimer = null, musicOn = false, step = 0;
    const ok = () => typeof window.AudioContext === 'function' || typeof window.webkitAudioContext === 'function';
    function ac() {
      if (!ok()) return null;
      if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
      if (ctx && ctx.state === 'suspended') { try { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
      return ctx;
    }
    function tone(freq, dur, type, gain, delay, glideTo) {
      const c = ac(); if (!c || meta.mute) return;
      const t0 = c.currentTime + (delay || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t0);
      if (glideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, glideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.05, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    }
    function noise(dur, gain, delay) {
      const c = ac(); if (!c || meta.mute) return;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf; g.gain.value = gain || 0.03;
      src.connect(g); g.connect(c.destination);
      src.start(c.currentTime + (delay || 0));
    }
    const sfx = {
      click() { tone(520, 0.05, 'square', 0.035); noise(0.03, 0.015); },
      hurt() { tone(180, 0.22, 'sawtooth', 0.06, 0, 70); noise(0.16, 0.05); },
      warn() { tone(330, 0.12, 'square', 0.04); tone(247, 0.18, 'square', 0.04, 0.1); },
      item() { tone(660, 0.07, 'square', 0.04); tone(990, 0.1, 'square', 0.035, 0.07); },
      level() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'square', 0.045, i * 0.075)); },
      heart() { tone(72, 0.16, 'sine', 0.07); tone(58, 0.2, 'sine', 0.06, 0.17); },
      book() { tone(880, 0.05, 'triangle', 0.03); tone(1170, 0.07, 'triangle', 0.025, 0.05); },
      clear() {
        const m = [523, 659, 784, 1047, 1319, 1047, 1175, 1568];
        m.forEach((f, i) => tone(f, 0.18, 'square', 0.045, i * 0.11));
        tone(262, 0.9, 'triangle', 0.05, 0);
        tone(392, 0.9, 'triangle', 0.03, 0.05);
      },
      bad() {
        [330, 311, 294, 262].forEach((f, i) => tone(f, 0.42, 'sawtooth', 0.045, i * 0.3, f * 0.93));
        tone(65, 1.2, 'sine', 0.05, 0.2);
      },
    };
    // 오리지널 칩튠 루프 (C 장조, 통통 튀는 8비트)
    const MEL = [523, 659, 784, 988, 880, 784, 659, 587, 523, 659, 784, 880, 988, 1175, 988, 784];
    const BASS = [131, 131, 165, 165, 175, 175, 196, 196];
    const music = {
      start() {
        if (!ok() || meta.mute || musicOn) return;
        const c = ac(); if (!c) return;
        musicOn = true; step = 0;
        const tick = () => {
          if (!musicOn || meta.mute) { musicOn = false; return; }
          const i = step % MEL.length;
          tone(MEL[i], 0.13, 'square', 0.028);
          if (i % 2 === 0) tone(BASS[(step / 2) % BASS.length | 0], 0.16, 'triangle', 0.032);
          step++;
          musicTimer = setTimeout(tick, 168);
        };
        tick();
      },
      stop() { musicOn = false; if (musicTimer) clearTimeout(musicTimer); musicTimer = null; },
    };
    return { sfx, music, ok };
  })();

  /* ---------------- 픽셀 장면 ---------------- */
  const ART_PAL = {
    '.': null, '0': '#05070d', '1': '#0b1020', '2': '#141c33', '3': '#1f2a49',
    '4': '#2c3a60', '5': '#3e5182', '6': '#5e74a8', '7': '#93a7cf',
    '8': '#d8e3f7', '9': '#f4c95c', 'a': '#b8862b', 'b': '#7e2a30',
    'c': '#e0484f', 'd': '#59b39a', 'e': '#2b6b57', 'f': '#5f4a34',
    'g': '#9c7f57', 'h': '#6f7c93', 'i': '#3c465a', 'j': '#ffffff',
    'k': '#7a5cc0', 'l': '#2a2140', 'm': '#f2a65a', 'n': '#ffd9a0',
    'o': '#c96a4a',
  };
  function artSVG(rows, full) {
    if (!rows) rows = ART.platform;
    const out = ['<svg viewBox="0 0 40 20" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">'];
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        let nx = x + 1;
        while (nx < row.length && row[nx] === ch) nx++;
        const col = ART_PAL[ch];
        if (col) out.push('<rect x="' + x + '" y="' + y + '" width="' + (nx - x) + '" height="1" fill="' + col + '"/>');
        x = nx;
      }
    }
    out.push('</svg>');
    return out.join('');
  }
  function iconSVG(id) {
    const map = ICONS[id] || ICONS.note;
    const out = ['<svg class="ico" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">'];
    for (let y = 0; y < map.length; y++) {
      for (let x = 0; x < 8; x++) {
        const c = IPAL[map[y][x]];
        if (c) out.push('<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + c + '"/>');
      }
    }
    out.push('</svg>');
    return out.join('');
  }

  /* ---------------- 게임 상태 ---------------- */
  let S = null;

  function newRun(scnId) {
    const scn = SCEN[scnId];
    S = {
      scn: scnId, node: scn.start, hp: 5, maxhp: 5, san: 100, xp: 0,
      items: [], flags: {}, hpLost: 0, sel: -1, ended: false, steps: 0,
    };
    meta.plays++; saveMeta();
    Snd.music.stop();
    showGame();
    enterNode(scn.start, true);
  }

  const curScn = () => SCEN[S.scn];
  const curNode = () => curScn().nodes[S.node];

  function goto(id) {
    if (id === '@resolve') return resolve();
    if (id.indexOf('@end:') === 0) return showEnding(id.slice(5));
    enterNode(id);
  }

  function enterNode(id, first) {
    S.node = id;
    const n = curNode();
    S.steps++;
    if (!first && n.time && n.time !== '--:--') S.time = n.time;
    if (n.enter) {
      const redirect = n.enter(api);
      if (redirect) return enterNode(redirect);
    }
    renderGame();
    if (n.book) openBook(true);
  }

  /* ---------------- 효과 API (데이터에서 사용) ---------------- */
  const api = {
    give(id) { if (!id) return; if (S.items.indexOf(id) < 0 && S.items.length < 5) { S.items.push(id); Snd.sfx.item(); toast('🔦', '소지품 획득 · ' + ITEMS[id].name, 'item'); } },
    take(id) { const i = S.items.indexOf(id); if (i >= 0) S.items.splice(i, 1); },
    addXP(n) { if (!n) return; const before = levelInfo(meta.xp).lvl; S.xp += n; meta.xp += n; saveMeta(); const after = levelInfo(meta.xp); if (after.lvl > before) { toast('⭐', '레벨 업! Lv.' + after.lvl, 'lvl'); Snd.sfx.level(); } },
    dmg(n) { if (n > 0) S.hpLost += n; S.hp = clamp(S.hp - n, 0, S.maxhp); },
    san(n) { S.san = clamp(S.san + n, 0, 100); },
    flag(f) { if (f) S.flags[f] = true; },
    has(f) { return !!S.flags[f]; },
  };

  /* ---------------- 선택지 처리 ---------------- */
  function pick(i) {
    if (!S || S.ended) return;
    const n = curNode();
    const ch = n.choices && n.choices[i];
    if (!ch) return;
    if (ch.book) { Snd.sfx.book(); openBook(true); return; }
    if (ch.need && S.items.indexOf(ch.need) < 0) {
      Snd.sfx.warn();
      toast('🔒', ITEMS[ch.need].name + '이(가) 필요하다', 'dmg');
      return;
    }
    Snd.sfx.click();
    if (ch.take) api.take(ch.take);
    if (ch.give) api.give(ch.give);
    if (ch.set) (Array.isArray(ch.set) ? ch.set : [ch.set]).forEach(api.flag);
    if (ch.hp) api.dmg(-ch.hp);
    if (ch.san) api.san(ch.san);
    if (ch.xp) api.addXP(ch.xp);
    if (ch.act) ch.act(api);
    if (ch.hp && ch.hp < 0) { Snd.sfx.hurt(); const el = $('#sceneWrap'); if (el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } }
    if (S.hp <= 0) return showEnding(S.scn === 'train' ? 'train_hp' : 'study_blue');
    if (S.san <= 0) return showEnding(S.scn === 'train' ? 'train_sanity' : 'study_loop');
    if (ch.to) return goto(ch.to);
    renderGame();
  }

  /* ---------------- 점수 & 결말 분기 ---------------- */
  function ruleScore() {
    const scn = curScn(); let n = 0;
    (scn.score || []).forEach(f => { if (S.flags[f]) n++; });
    (scn.penalties || []).forEach(f => { if (S.flags[f]) n--; });
    return n;
  }
  function resolve() {
    const sc = ruleScore();
    if (S.scn === 'train') return showEnding(sc >= 3 ? 'train_true' : 'train_survive');
    return showEnding(sc >= 4 ? 'study_true' : 'study_survive');
  }

  /* ---------------- 엔딩 ---------------- */
  function showEnding(id, replay) {
    const e = ENDINGS[id];
    if (!e) return;
    S.ended = true;
    S.lastEnding = id;
    const isNew = !replay && !meta.endings[id];
    if (!replay) {
      meta.endings[id] = Math.max(meta.endings[id] || 0, 1);
      api.addXP(e.xp);
      saveMeta();
      const unlockedInScn = e.scn === 'train' ? SCEN.train.endings : SCEN.study.endings;
      const allScn = unlockedInScn.every(x => meta.endings[x]);
      const allAll = Object.keys(ENDINGS).every(x => meta.endings[x]);
      if (isNew) grant('first_end');
      if (e.type === 'true') {
        grant(e.scn === 'train' ? 'true_train' : 'true_study');
        if (S.hpLost === 0) grant('flawless');
      }
      if (allScn) grant(e.scn === 'train' ? 'all_train' : 'all_study');
      if (allAll) grant('collector');
      if (levelInfo(meta.xp).lvl >= 5) grant('lv5');
      saveMeta();
    }
    if (e.type === 'true') Snd.sfx.clear(); else Snd.sfx.bad();
    Snd.music.start();

    const total = Object.keys(ENDINGS).length;
    const got = Object.keys(ENDINGS).filter(k => meta.endings[k]).length;
    const lv = levelInfo(meta.xp);
    const badge = e.type === 'true' ? '진엔딩' : e.type === 'survive' ? '생존 엔딩' : '괴담 엔딩';
    const bcls = e.type === 'true' ? 'true' : e.type === 'survive' ? 'surv' : 'bad';

    openModal(`
      <div class="modal endscreen" role="dialog" aria-modal="true">
        <div class="endart">
          ${artSVG(ART[e.art] || ART.static)}
          <div class="veil"></div>
          <div class="tag"><span class="badge ${bcls}">${badge}</span></div>
        </div>
        <div class="endbody">
          <div class="endname">${e.name}${isNew ? '<span class="newtag">NEW</span>' : ''}</div>
          <div class="endsub">${e.sub}</div>
          <div class="endtext">${e.text.map(p => '<p>' + p + '</p>').join('')}</div>
          <div class="endstats">
            <span class="stat">획득 <b>+${e.xp} XP</b></span>
            <span class="stat">레벨 <b>Lv.${lv.lvl}</b></span>
            <span class="stat">도감 <b>${got}/${total}</b></span>
            <span class="stat">수칙 준수 <b>${Math.max(0, ruleScore())}점</b></span>
          </div>
        </div>
        <div class="modal-f">
          <button class="ghostbtn gold" data-act="retry">이 시나리오 다시</button>
          <button class="ghostbtn" data-act="codex">엔딩 도감</button>
          <button class="ghostbtn" data-act="title">타이틀로</button>
        </div>
      </div>`);
  }

  /* ---------------- 업적 ---------------- */
  function grant(id) {
    if (meta.achs[id]) return;
    const a = ACHS.filter(x => x.id === id)[0];
    if (!a) return;
    meta.achs[id] = 1; saveMeta();
    toast(a.ic, '도전 과제 달성! · ' + a.name, 'ach');
    Snd.sfx.level();
  }

  /* ---------------- 토스트 ---------------- */
  let toastQueue = [], toastActive = 0;
  function toast(ic, text, kind) {
    toastQueue.push({ ic: ic, text: text, kind: kind || 'item' });
    pumpToasts();
  }
  function pumpToasts() {
    const box = $('#toasts');
    if (!box || toastActive >= 2 || !toastQueue.length) return;
    const ov = $('#overlay');
    if (ov && !ov.hidden) return;   // 모달이 열려 있으면 잠시 기다린다 (가리지 않도록)
    const t = toastQueue.shift();
    toastActive++;
    const el = document.createElement('div');
    el.className = 'toast ' + t.kind;
    el.innerHTML = '<span class="ic">' + t.ic + '</span><span class="tb"><span class="k">' +
      (t.kind === 'ach' ? 'ADVANCEMENT MADE!' : t.kind === 'lvl' ? 'LEVEL UP' : t.kind === 'dmg' ? '경고' : '알림') +
      '</span><span class="t">' + t.text + '</span></span>';
    box.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => { el.remove(); toastActive = Math.max(0, toastActive - 1); pumpToasts(); }, 320);
    }, 2000);
  }

  /* ---------------- HUD & 게임 렌더 ---------------- */
  const HEART_MAP = [
    '0110110',
    '1111111',
    '1111111',
    '0111110',
    '0011100',
    '0001000',
  ];
  function heartSVG(full) {
    const c = full ? '#d9444b' : '#2b3140';
    const hi = full ? '#ff8f95' : '#3d4453';
    const out = ['<svg class="heart' + (full ? '' : ' empty') + '" viewBox="0 0 7 6" shape-rendering="crispEdges">'];
    for (let y = 0; y < HEART_MAP.length; y++) {
      for (let x = 0; x < 7; x++) {
        if (HEART_MAP[y][x] === '1') {
          const light = full && ((x === 1 && y === 1) || (x === 2 && y === 1));
          out.push('<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + (light ? hi : c) + '"/>');
        }
      }
    }
    out.push('</svg>');
    return out.join('');
  }

  function updateHUD(node) {
    const lv = levelInfo(meta.xp);
    $('#hudHearts').innerHTML = Array.from({ length: S.maxhp }, (_, i) => heartSVG(i < S.hp)).join('');
    $('#sanFill').style.width = S.san + '%';
    const sanWrap = $('#sanWrap');
    if (sanWrap) sanWrap.classList.toggle('low', S.san <= 30);
    $('#xpFill').style.width = Math.round((lv.cur / lv.need) * 100) + '%';
    $('#lvNum').textContent = 'Lv.' + lv.lvl;
    $('#xpNum').textContent = lv.cur + '/' + lv.need;
    $('#clock').textContent = node.time || S.time || '23:07';
    $('#gameLv').textContent = 'Lv.' + lv.lvl;
    $('#hudScn').textContent = curScn().name + ' · ' + (node.cap || '');
  }

  function renderGame() {
    const n = curNode();
    updateHUD(n);
    $('#sceneWrap').innerHTML = artSVG(ART[n.art] || ART.platform) +
      '<div class="flick"></div>' +
      '<div class="cap"><span>' + (n.cap || '') + '</span><b>' + curScn().name + '</b></div>';
    $('#nodeTitle').textContent = n.title || '';
    $('#nodeText').innerHTML = (n.text || []).map(p => '<p>' + p + '</p>').join('');
    const box = $('#choices');
    box.innerHTML = '';
    (n.choices || []).forEach((ch, i) => {
      const locked = ch.need && S.items.indexOf(ch.need) < 0;
      const b = document.createElement('button');
      b.className = 'choice' + (locked ? ' locked' : '');
      b.setAttribute('data-i', i);
      b.innerHTML = '<span class="mk">' + (locked ? '🔒' : '▶') + '</span><span class="tx">' + ch.t +
        (ch.hint ? '<span class="hint">' + ch.hint + '</span>' : '') + '</span>' +
        (ch.need ? '<span class="ib">' + ITEMS[ch.need].name + '</span>' : '');
      b.addEventListener('click', () => pick(i));
      box.appendChild(b);
    });
    renderHotbar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderHotbar() {
    const bar = $('#hotbar');
    bar.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const id = S.items[i];
      const slot = document.createElement('button');
      slot.className = 'slot' + (id ? '' : ' empty') + (S.sel === i ? ' sel' : '');
      slot.innerHTML = '<span class="num">' + (i + 1) + '</span>' +
        (id ? iconSVG(ITEMS[id].ico) : '<span class="vac"></span>') +
        (id ? '<span class="cnt"></span>' : '');
      slot.addEventListener('click', () => selectSlot(i));
      bar.appendChild(slot);
    }
    const info = $('#iteminfo');
    if (S.sel >= 0 && S.items[S.sel]) {
      const it = ITEMS[S.items[S.sel]];
      info.innerHTML = '<span class="nm">' + it.name + '</span><span class="ds">' + it.desc + '</span>' +
        (it.use ? '<button class="use" id="useBtn">쓰기</button>' : '');
      if (it.use) $('#useBtn').addEventListener('click', useSelected);
    } else {
      info.innerHTML = '<span class="ds">핫바의 소지품을 눌러 확인하거나 사용할 수 있다.</span>';
    }
  }
  function selectSlot(i) {
    if (!S.items[i]) { S.sel = -1; renderHotbar(); return; }
    S.sel = (S.sel === i) ? -1 : i;
    Snd.sfx.click();
    renderHotbar();
  }
  function useSelected() {
    const id = S.items[S.sel];
    const it = ITEMS[id];
    if (!it || !it.use) return;
    Snd.sfx.item();
    if (it.use.san) api.san(it.use.san);
    if (it.use.take) api.take(id);
    if (it.use.msg) toast('✨', it.use.msg.replace(/<[^>]+>/g, ''), 'item');
    grant('item');
    if (S.san <= 0) return showEnding(S.scn === 'train' ? 'train_sanity' : 'study_loop');
    S.sel = -1;
    renderGame();
  }

  /* ---------------- 모달 / 수칙 수첩 ---------------- */
  function openModal(html) {
    const ov = $('#overlay');
    const box = $('#toasts');
    if (box) { box.innerHTML = ''; toastActive = 0; }
    ov.innerHTML = html;
    ov.hidden = false;
    document.body.style.overflow = 'hidden';
    ov.addEventListener('click', e => { if (e.target === ov) closeModal(); }, { once: true });
    $$('[data-act]', ov).forEach(b => b.addEventListener('click', () => {
      const act = b.getAttribute('data-act');
      if (act === 'close') closeModal();
      if (act === 'title') { closeModal(); toTitle(); }
      if (act === 'retry') { closeModal(); newRun(S ? S.scn : 'train'); }
      if (act === 'codex') { closeModal(); openCodex(); }
      if (act === 'book') { closeModal(); openBook(true); }
      if (act === 'tab-end') { switchCodex('end'); }
      if (act === 'tab-ach') { switchCodex('ach'); }
    }));
    $$('[data-close]', ov).forEach(b => b.addEventListener('click', closeModal));
  }
  function closeModal() {
    const ov = $('#overlay');
    ov.hidden = true; ov.innerHTML = '';
    document.body.style.overflow = '';
    if (codexFromEnding && S && S.ended && S.lastEnding) {
      codexFromEnding = false;
      showEnding(S.lastEnding, true);
    } else {
      pumpToasts();
    }
  }

  function openBook(count) {
    const scn = S ? curScn() : null;
    const key = scn ? scn.rulesKey : 'train';
    const r = RULES[key];
    if (count) { meta.book++; saveMeta(); grant('first_rule'); }
    Snd.sfx.book();
    openModal(`
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-h"><h3>${S ? scn.name + ' · ' : ''}수칙 수첩</h3><button class="x" data-close>✕</button></div>
        <div class="modal-b">
          <div class="paper">
            <span class="stamp">${r.stamp}</span>
            <h4>${r.title}</h4>
            <div class="meta">${r.meta}</div>
            <ol class="rules">
              ${r.list.map((t, i) => '<li><span class="n">' + (i + 1) + '.</span><span>' + t + '</span></li>').join('')}
              ${r.extra ? '<li><span class="n"></span><span>' + r.extra + '</span></li>' : ''}
            </ol>
            <div class="rnote">${r.post}</div>
          </div>
        </div>
        <div class="modal-f"><button class="ghostbtn" data-close>닫기</button>
        <button class="ghostbtn gold" data-act="codex">엔딩 도감</button></div>
      </div>`);
  }

  /* ---------------- 도감 ---------------- */
  let codexTab = 'end';
  let codexFromEnding = false;
  function openCodex(tab) {
    codexFromEnding = !!(S && S.ended && S.lastEnding);
    codexTab = tab || codexTab;
    Snd.sfx.book();
    const total = Object.keys(ENDINGS).length;
    const got = Object.keys(ENDINGS).filter(k => meta.endings[k]).length;
    const pct = Math.round((got / total) * 100);
    const achDone = ACHS.filter(a => meta.achs[a.id]).length;

    const groups = ['train', 'study'].map(sid => {
      const scn = SCEN[sid];
      const cards = scn.endings.map(id => {
        const e = ENDINGS[id];
        const on = !!meta.endings[id];
        const badge = e.type === 'true' ? '진엔딩' : e.type === 'survive' ? '생존' : '괴담';
        const bcls = e.type === 'true' ? 'true' : e.type === 'survive' ? 'surv' : 'bad';
        return `<div class="endcard${on ? '' : ' locked'}">
            <div class="thumb">${on ? artSVG(ART[e.art]) : '<svg viewBox="0 0 40 40" shape-rendering="crispEdges"><rect width="40" height="40" fill="#0a0d13"/><text x="20" y="27" text-anchor="middle" font-family="Galmuri11" font-size="18" fill="#2f3746">?</text></svg>'}</div>
            <div class="b">
              <div class="t">${on ? e.name : '???'} <span class="badge ${bcls}">${badge}</span></div>
              <div class="d">${on ? e.desc : '아직 보지 못한 결말.'}</div>
            </div>
          </div>`;
      }).join('');
      return `<div style="margin-bottom:12px">
          <div class="lab" style="margin-bottom:6px;color:var(--ink2);font-size:11px">${scn.name} · ${scn.sub}</div>
          <div class="endgrid">${cards}</div>
        </div>`;
    }).join('');

    const achs = ACHS.map(a => {
      const on = !!meta.achs[a.id];
      return `<div class="ach ${on ? 'done' : 'locked'}">
          <span class="ic">${on ? a.ic : '·'}</span>
          <span><span class="t">${on ? a.name : '???'}</span><span class="d">${a.desc}</span></span>
        </div>`;
    }).join('');

    openModal(`
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-h"><h3>기록 · 엔딩 도감</h3><button class="x" data-close>✕</button></div>
        <div class="modal-b">
          <div class="tabs">
            <button class="tab ${codexTab === 'end' ? 'on' : ''}" data-act="tab-end">엔딩 ${got}/${total}</button>
            <button class="tab ${codexTab === 'ach' ? 'on' : ''}" data-act="tab-ach">도전 과제 ${achDone}/${ACHS.length}</button>
          </div>
          <div id="codexBody">
            ${codexTab === 'end' ? `
              <div class="progressline"><div class="bar"><i style="width:${pct}%;background:linear-gradient(#ffe08a,#d9a72f)"></i></div><span class="pct">${pct}%</span></div>
              ${groups}
              <div class="tiny">수집률 100%가 되면 도전 과제 <b style="color:var(--gold)">도감 완성</b>이 열린다.</div>
            ` : `<div class="achlist">${achs}</div>`}
          </div>
        </div>
        <div class="modal-f"><button class="ghostbtn" data-close>닫기</button>
        ${S ? '<button class="ghostbtn" data-act="book">수칙 수첩</button>' : ''}</div>
      </div>`);
  }
  function switchCodex(tab) { codexTab = tab; openCodex(tab); }

  /* ---------------- 타이틀 ---------------- */
  function toTitle() {
    S = null;
    Snd.music.start();
    $('#app').hidden = true;
    const t = $('#title');
    t.hidden = false;
    renderTitle();
    window.scrollTo({ top: 0 });
  }

  function renderTitle() {
    const lv = levelInfo(meta.xp);
    const total = Object.keys(ENDINGS).length;
    const got = Object.keys(ENDINGS).filter(k => meta.endings[k]).length;
    const card = (sid, no) => {
      const scn = SCEN[sid];
      const mine = scn.endings.filter(k => meta.endings[k]).length;
      return `<button class="scncard" data-scn="${sid}">
          <span class="th">${artSVG(ART[sid === 'train' ? 'platform' : 'classroom'])}</span>
          <span class="b">
            <span class="no">${no}</span>
            <span class="nm">${scn.name}</span>
            <span class="meta">${scn.sub}<br><b>엔딩 ${mine}/${scn.endings.length}</b> · ${scn.head}</span>
            <span class="go">입장하기 ▶</span>
          </span>
          ${mine === scn.endings.length ? '<span class="seen">★</span>' : ''}
        </button>`;
    };
    $('#title').innerHTML = `
      <div class="topbar">
        <div class="brand"><span class="candle">🕯</span><b>밤 11시의 수칙</b><span class="lv">Lv.${lv.lvl}</span></div>
        <div class="tools">
          <button class="tbtn ${meta.mute ? '' : 'on'}" id="muteBtn">♪<span class="k">소리</span></button>
          <button class="tbtn" id="bookBtn">📖<span class="k">수칙</span></button>
          <button class="tbtn" id="codexBtn">🏆<span class="k">도감</span></button>
        </div>
      </div>
      <div class="title-screen">
        <div class="hero">
          ${artSVG(ART.title)}
          <div class="veil"></div>
          <div class="sub">RULE HORROR CRAFT</div>
          <div class="logo">밤 11시의<br>수칙<small>NIGHT RULE</small></div>
        </div>
        <p class="tagline">규칙은 지키라고 있는 게 아니다.<br><b>살아남으라고 있는 거다.</b></p>
        <div class="scncards">
          ${card('train', 'SCENARIO 01 · 심야 열차')}
          ${card('study', 'SCENARIO 02 · 자정 너머')}
        </div>
        <div class="titlefoot">
          <button class="ghostbtn" id="codexBtn2">🏆 엔딩 도감 ${got}/${total}</button>
          <button class="ghostbtn" id="bookBtn2">📖 수칙 미리보기</button>
        </div>
        <div class="tiny">소지품 · 수칙 수첩 · 엔딩 ${got}/${total} · Lv.${lv.lvl} (${meta.xp} XP)<br>모든 장면은 직접 그린 도트 아트이고, 소리는 브라우저에서 만든 오리지널 칩튠입니다.</div>
      </div>`;
    $('#muteBtn').addEventListener('click', toggleMute);
    $('#bookBtn').addEventListener('click', () => { Snd.sfx.book(); openBookTitle(); });
    $('#bookBtn2').addEventListener('click', () => openBookTitle());
    $('#codexBtn').addEventListener('click', () => openCodex());
    $('#codexBtn2').addEventListener('click', () => openCodex());
    $$('.scncard').forEach(b => b.addEventListener('click', () => {
      Snd.sfx.click();
      newRun(b.getAttribute('data-scn'));
    }));
  }
  function openBookTitle() {
    // 타이틀에서는 두 시나리오의 수칙을 모두 볼 수 있다
    const paper = key => {
      const r = RULES[key];
      return `<div class="paper" style="margin-bottom:12px">
        <span class="stamp">${r.stamp}</span>
        <h4>${r.title}</h4><div class="meta">${r.meta}</div>
        <ol class="rules">${r.list.map((t, i) => '<li><span class="n">' + (i + 1) + '.</span><span>' + t + '</span></li>').join('')}
        ${r.extra ? '<li><span class="n"></span><span>' + r.extra + '</span></li>' : ''}</ol>
        <div class="rnote">${r.post}</div></div>`;
    };
    openModal(`
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-h"><h3>수칙 수첩 · 미리보기</h3><button class="x" data-close>✕</button></div>
        <div class="modal-b">${paper('train')}${paper('study')}</div>
        <div class="modal-f"><button class="ghostbtn" data-close>닫기</button></div>
      </div>`);
  }

  function toggleMute() {
    meta.mute = !meta.mute;
    store.set('rhc.mute', meta.mute ? '1' : '0');
    $$('#muteBtn, #gMuteBtn').forEach(b => b.classList.toggle('on', !meta.mute));
    if (meta.mute) Snd.music.stop(); else Snd.music.start();
  }

  /* ---------------- 게임 화면 ---------------- */
  function showGame() {
    $('#title').hidden = true;
    let app = $('#app');
    app.hidden = false;
    if (!app.dataset.built) {
      app.innerHTML = `
        <div class="topbar">
          <div class="brand"><span class="candle">🕯</span><b>밤 11시의 수칙</b><span class="lv" id="gameLv">Lv.1</span></div>
          <div class="tools">
            <button class="tbtn ${meta.mute ? '' : 'on'}" id="gMuteBtn">♪<span class="k">소리</span></button>
            <button class="tbtn" id="gBookBtn">📖<span class="k">수칙</span></button>
            <button class="tbtn" id="gCodexBtn">🏆<span class="k">도감</span></button>
          </div>
        </div>
        <div class="hud">
          <div class="hud-top">
            <div class="hearts" id="hudHearts"></div>
            <div class="clock"><span id="clock">23:07</span><span class="ph">심야</span></div>
          </div>
          <div class="hud-mid" id="sanWrap">
            <span class="lab">정신력</span>
            <div class="bar"><i id="sanFill"></i><span class="ticks"></span></div>
            <div class="xpq"><span class="num" id="lvNum">Lv.1</span><span class="num" id="xpNum">0/80</span></div>
          </div>
          <div class="hud-mid" style="grid-template-columns:34px minmax(0,1fr)">
            <span class="lab">XP</span>
            <div class="bar" style="height:7px"><i id="xpFill"></i></div>
          </div>
          <div class="hud-bot">
            <button class="ghostbtn" id="homeBtn" style="padding:2px 6px;font-size:9px">← 타이틀</button>
            <span class="sep"></span>
            <span class="scn" id="hudScn">4호칸</span>
          </div>
        </div>
        <div class="stage">
          <div class="scene-col">
            <div class="scene" id="sceneWrap"></div>
          </div>
          <div class="story">
            <div class="node-h"><h2 id="nodeTitle"></h2><span class="tag">수칙을 지켜라</span></div>
            <div class="prose" id="nodeText"></div>
            <div class="choices" id="choices"></div>
          </div>
        </div>
        <div class="hotbar-wrap">
          <div class="hotbar" id="hotbar"></div>
          <div class="iteminfo" id="iteminfo"></div>
        </div>`;
      app.dataset.built = '1';
      $('#gMuteBtn').addEventListener('click', toggleMute);
      $('#gBookBtn').addEventListener('click', () => { meta.book++; saveMeta(); grant('first_rule'); openBook(false); });
      $('#gCodexBtn').addEventListener('click', () => openCodex());
      $('#homeBtn').addEventListener('click', () => { if (S) { closeModal(); toTitle(); } });
    }
    const btn = $('#gMuteBtn');
    if (btn) btn.classList.toggle('on', !meta.mute);
  }

  /* ---------------- 시작 ---------------- */
  let booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    toTitle();
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeModal();
      if (!S || S.ended) return;
      const ov = $('#overlay');
      if (ov && !ov.hidden) return;
      const n = /^[1-9]$/.test(e.key) ? parseInt(e.key, 10) - 1 : -1;
      if (n >= 0 && curNode().choices && curNode().choices[n]) pick(n);
    });
    // 첫 사용자 제스처에서 오디오 깨우기
    const wake = () => { Snd.music.start(); document.removeEventListener('pointerdown', wake); };
    document.addEventListener('pointerdown', wake);
  }
  document.addEventListener('DOMContentLoaded', boot);
  if (document.readyState === 'interactive' || document.readyState === 'complete') boot();
})();
