    /* ============================================================
       복습 퀴즈실 — logic
       ============================================================ */
    (function () {
      'use strict';

      /* ---------------- 작은 도우미 ---------------- */
      var $ = function (sel, root) { return (root || document).querySelector(sel); };
      var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
      function esc(v) {
        if (v === undefined || v === null) return '';
        return String(v)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }
      function nf(n) { return Number(n || 0).toLocaleString('ko-KR'); }
      function pad2(n) { return (n < 10 ? '0' : '') + n; }
      function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
      var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

      /* ---------------- 저장소 ---------------- */
      function rawGet(key, fallback) {
        try { var v = localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; }
      }
      function rawSet(key, value) {
        try { localStorage.setItem(key, value); } catch (e) {}
      }
      function jsonGet(key, fallback) {
        try {
          var v = localStorage.getItem(key);
          if (v === null) return fallback;
          var parsed = JSON.parse(v);
          return parsed === null || parsed === undefined ? fallback : parsed;
        } catch (e) { return fallback; }
      }
      function jsonSet(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
      }

      /* ---------------- 세트 ---------------- */
      function loadSets() {
        var stored = [];
        try {
          for (var i = 0; i < localStorage.length; i++) {
            var key = localStorage.key(i);
            if (key && key.indexOf('quiz_set_') === 0) {
              try {
                var parsed = JSON.parse(localStorage.getItem(key));
                if (parsed && parsed.id && Array.isArray(parsed.questions)) {
                  parsed.group = parsed.group || '직접 추가된 세트';
                  stored.push(parsed);
                }
              } catch (e) {}
            }
          }
        } catch (e) {}
        stored.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
        return BUILTIN_SETS.concat(stored);
      }

      function getActiveSetId(sets) {
        var saved = rawGet('active_set_id', null);
        if (saved && sets.some(function (s) { return s.id === saved; })) return saved;
        return sets[0].id;
      }

      function getWrongMap() {
        var m = jsonGet('wrong_map', {});
        return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
      }
      function saveWrongMap(map) { jsonSet('wrong_map', map); }

      function getSolvedIds() {
        var a = jsonGet('solved_ids', []);
        return Array.isArray(a) ? a : [];
      }
      function markSolved(qid) {
        if (!qid) return;
        var arr = getSolvedIds();
        if (arr.indexOf(qid) === -1) {
          arr.push(qid);
          jsonSet('solved_ids', arr);
        }
      }

      function getStats() {
        var s = jsonGet('study_stats', {});
        return {
          a: Math.max(0, parseInt(s && s.a, 10) || 0),
          c: Math.max(0, parseInt(s && s.c, 10) || 0)
        };
      }
      function recordStats(correct) {
        var s = getStats();
        s.a += 1;
        if (correct) s.c += 1;
        jsonSet('study_stats', s);
      }
      function accuracy() {
        var s = getStats();
        return s.a > 0 ? Math.round((s.c / s.a) * 100) : null;
      }

      /* 단원별 시도·정답 기록 — 약점 단원을 한눈에 보기 위한 저장소 */
      function getTopicStats() {
        var m = jsonGet('topic_stats', {});
        return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
      }
      function recordTopicStat(topicId, correct) {
        if (!topicId) return;
        var m = getTopicStats();
        var o = m[topicId];
        if (!o || typeof o !== 'object') o = { a: 0, c: 0 };
        o.a = Math.max(0, parseInt(o.a, 10) || 0) + 1;
        o.c = Math.max(0, parseInt(o.c, 10) || 0) + (correct ? 1 : 0);
        m[topicId] = o;
        jsonSet('topic_stats', m);
      }
      function topicAccuracy(topicId) {
        var o = getTopicStats()[topicId];
        if (!o || !(parseInt(o.a, 10) > 0)) return null;
        return Math.round((parseInt(o.c, 10) || 0) / parseInt(o.a, 10) * 100);
      }

      /* qz-XP-LOGIC */
      /* ---------------- 레벨 · 경험치 · 칭호 ---------------- */
      var XP_KEY = 'quiz_xp';
      var XP_RULES = { correct: 10, attempt: 3, session: 20, highAcc: 15, perfect: 30 };
      var LEVEL_TITLES = [
        '사료 견습생', '연표 수집가', '개념 정리꾼', '근현대사 탐구자', '민주화 기록관',
        '유신 판독관', '6·25 분석관', '한국사 수호자', '우리 학교 상위권', '우리 학교 1등급',
        '사료 해독의 대가', '연대기의 지배자', '현대사 아키비스트', '대한민국 현대사 훈장',
        '근현대사 마스터', '사료 감정관', '연표의 지휘자', '민주화 연대기 작가',
        '한국사 1급 연구원', '현대사 최고위 감정관', '국사 편찬위원', '사료의 지배자',
        '한국사 전설', '현대사 그 자체'
      ];
      var LEVEL_TITLES_SOC = [
        '정의 겁습생', '불평등 관찰자', '시장 탐구자', '기회비용 계산가', '금융 설계사',
        '인구 지도 해독가', '인구 피라미드 분석관', '에너지 자원 탐사자', '지속가능발전 설계자', '개념 정리꾼',
        '우리 학교 사회탐구자', '통합사회 상위권', '통합사회 1등급', '정의의 감정관', '시장의 지휘자',
        '인구 구조 해석가', '에너지 지도의 지배자', '지속가능 미래 설계자', '통합사회 마스터', '사회 탐구의 대가',
        '개념 지도의 지배자', '통합사회 아키비스트', '통합사회 훈장', '통합사회 그 자체'
      ];

      function xpNeedFor(level) {
        var n = Math.max(0, level - 1);
        return 80 * n + 20 * n * (n - 1);
      }
      function levelOfXp(xp) {
        var lv = 1;
        while (lv < 99 && xpNeedFor(lv + 1) <= xp) lv++;
        return lv;
      }
      function titleOfLevel(lv) {
        var soc = currentSubject() === 'soc';
        var arr = soc ? LEVEL_TITLES_SOC : LEVEL_TITLES;
        if (lv <= arr.length) return arr[lv - 1];
        return soc ? '통합사회 그 자체' : '현대사 그 자체';
      }
      function xpInfo() {
        var xp = Math.max(0, parseInt(rawGet(XP_KEY, '0'), 10) || 0);
        var lv = levelOfXp(xp);
        var base = xpNeedFor(lv);
        var next = xpNeedFor(lv + 1);
        var span = Math.max(1, next - base);
        return {
          xp: xp, level: lv, title: titleOfLevel(lv),
          base: base, next: next, into: xp - base, need: span,
          pct: clamp(Math.round(((xp - base) / span) * 100), 0, 100),
          toNext: Math.max(0, next - xp)
        };
      }
      function addXp(amount) {
        var before = xpInfo();
        var xp = before.xp + Math.max(0, amount | 0);
        rawSet(XP_KEY, String(xp));
        var after = xpInfo();
        return { gained: after.xp - before.xp, before: before, after: after, leveled: after.level > before.level };
      }

      var levelTimer = null;
      function celebrateLevel(info) {
        var el = $('#levelUp');
        if (!el) return;
        $('#lvlUpNum').textContent = 'LV.' + info.level;
        $('#lvlUpTitle').textContent = info.title;
        var m = $('#lvlUpMascot');
        if (m) m.innerHTML = mascot('star');
        el.hidden = false;
        requestAnimationFrame(function () { el.classList.add('show'); });
        clearTimeout(levelTimer);
        levelTimer = setTimeout(hideLevelUp, 2800);
      }
      function hideLevelUp() {
        var el = $('#levelUp');
        if (!el) return;
        el.classList.remove('show');
        clearTimeout(levelTimer);
        setTimeout(function () { if (!el.classList.contains('show')) el.hidden = true; }, 280);
      }

      function renderXpPanel() {
        var el = $('#xpPanel');
        if (!el) return;
        var x = xpInfo();
        el.innerHTML =
          '<div class="xp-head">' +
            '<span class="xp-lv">LV.' + x.level + '</span>' +
            '<span class="xp-title">' + esc(x.title) + '</span>' +
            '<span class="xp-amount">' + nf(x.into) + ' / ' + nf(x.need) + ' XP</span>' +
          '</div>' +
          '<div class="xp-bar"><i style="width:' + x.pct + '%"></i></div>' +
          '<div class="xp-foot"><span>다음 칭호까지 <b>' + nf(x.toNext) + ' XP</b></span>' +
            '<span class="xp-note">누적 ' + nf(x.xp) + ' XP</span></div>';
      }


      function localDay(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
      function parseDay(str) {
        if (!str) return null;
        var p = String(str).split('-');
        if (p.length !== 3) return null;
        var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
        return isNaN(d.getTime()) ? null : d;
      }
      function dayDiff(fromStr, toDate) {
        var from = parseDay(fromStr);
        if (!from) return null;
        var a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
        var b = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
        return Math.round((b - a) / 86400000);
      }

      function streakInfo() {
        var now = new Date();
        var last = rawGet('last_study_date', null);
        var n = parseInt(rawGet('streak_days', '0'), 10) || 0;
        if (!last) return { n: 0, today: false };
        var diff = dayDiff(last, now);
        if (diff === null) return { n: 0, today: false };
        if (diff === 0) return { n: Math.max(1, n), today: true };
        if (diff === 1) return { n: Math.max(1, n), yesterday: true };
        return { n: 0 };
      }

      function updateStreak() {
        var now = new Date();
        var today = localDay(now);
        var last = rawGet('last_study_date', null);
        var streak = parseInt(rawGet('streak_days', '1'), 10) || 1;
        if (last && last !== today) {
          var diff = dayDiff(last, now);
          streak = diff === 1 ? streak + 1 : 1;
        }
        if (!last) streak = Math.max(1, streak);
        rawSet('last_study_date', today);
        rawSet('streak_days', String(streak));
        return streak;
      }

      /* ---------------- 모드 ---------------- */
      var MODES = [
        { id: 'mcq', name: '객관식', sub: '5지선다', tint: 'seal', icon: 'mcq' },
        { id: 'ox', name: 'OX', sub: 'O/X 판단', tint: 'lilac', icon: 'ox' },
        { id: 'blank', name: '빈칸', sub: '용어 채우기', tint: 'gold', icon: 'blank' },
        { id: 'concept', name: '개념 훑기', sub: '정리 노트', tint: 'jade', icon: 'concept' },
        { id: 'exam', name: '실전 모의고사', sub: '범위 고루', tint: 'seal', icon: 'exam' },
        { id: 'wrong', name: '오답 복습', sub: '틀린 것만', tint: 'muted', icon: 'wrong' }
      ];
      var MODE_NAME = { mcq: '객관식', ox: 'OX', blank: '빈칸', concept: '개념 훑기', exam: '실전 모의고사', wrong: '오답 복습' };

      var ICONS = {
        mcq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="6" cy="7" r="1.5"/><path d="M10 7h9"/><circle cx="6" cy="12" r="1.5"/><path d="M10 12h9"/><circle cx="6" cy="17" r="1.5"/><path d="M10 17h6"/></svg>',
        ox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="8" cy="8.5" r="4.5"/><path d="M13.5 14.5l6.5 6.5M20 14.5l-6.5 6.5"/></svg>',
        blank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M6.5 14.5h5" stroke-dasharray="1.5 3"/><path d="M14.5 14.5h3"/></svg>',
        concept: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 6a2.5 2.5 0 0 1 2.5-2.5H19V20H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M8.5 3.5V20"/></svg>',
        exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.3"/><path d="M12 7.5V12l3 1.9"/></svg>',
        wrong: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5a8 8 0 1 1 2.4 7.2"/><path d="M4 4.5v6h6"/></svg>'
      };

      /* ---------------- 마스코트 오이절임 ---------------- */
      function mascot(mood) {
        mood = mood || 'idle';
        var eyes = {
          idle: '<g class="eyes-idle"><ellipse cx="47.5" cy="56" rx="3.1" ry="4.9" fill="#3b2f4f"/><ellipse cx="72.5" cy="56" rx="3.1" ry="4.9" fill="#3b2f4f"/><circle cx="48.6" cy="54.2" r="1.05" fill="#fff" opacity=".9"/><circle cx="73.6" cy="54.2" r="1.05" fill="#fff" opacity=".9"/></g>',
          happy: '<g class="eyes-happy"><path d="M42.5 58c2.6-4.6 7.4-4.6 10 0" fill="none" stroke="#3b2f4f" stroke-width="2.7" stroke-linecap="round"/><path d="M67.5 58c2.6-4.6 7.4-4.6 10 0" fill="none" stroke="#3b2f4f" stroke-width="2.7" stroke-linecap="round"/></g>',
          sad: '<g class="eyes-sad"><ellipse cx="47.5" cy="57" rx="3" ry="4.2" fill="#3b2f4f"/><ellipse cx="72.5" cy="57" rx="3" ry="4.2" fill="#3b2f4f"/><path d="M72.5 62c1.8 2.4 2 4.6 0 6.2-2-1.6-1.8-3.8 0-6.2z" fill="#9ec8f5"/></g>',
          star: '<g class="eyes-star"><path d="M47.5 50.5l1.7 3.9 4.2.4-3.2 2.8 1 4.1-3.7-2.3-3.7 2.3 1-4.1-3.2-2.8 4.2-.4z" fill="#3b2f4f"/><path d="M72.5 50.5l1.7 3.9 4.2.4-3.2 2.8 1 4.1-3.7-2.3-3.7 2.3 1-4.1-3.2-2.8 4.2-.4z" fill="#3b2f4f"/></g>'
        };
        var mouth = {
          idle: '<path d="M55 71.5c3.2 3 6.8 3 10 0" fill="none" stroke="#3b2f4f" stroke-width="2.2" stroke-linecap="round"/>',
          happy: '<path d="M52.5 69.5c2 6.2 13 6.2 15 0z" fill="#3b2f4f"/><path d="M57 75.2c1.6 1.4 4.4 1.4 6 0" fill="none" stroke="#f08aa2" stroke-width="1.8" stroke-linecap="round"/>',
          sad: '<path d="M55 75.5c3.2-2.6 6.8-2.6 10 0" fill="none" stroke="#3b2f4f" stroke-width="2.1" stroke-linecap="round"/>',
          star: '<path d="M53 70c2.2 5.6 11.8 5.6 14 0z" fill="#3b2f4f"/>'
        };
        var eyeKey = mood === 'happy' ? 'happy' : mood === 'sad' ? 'sad' : mood === 'star' ? 'star' : 'idle';
        var mouthKey = eyeKey;
        return '' +
          '<svg class="mascot" viewBox="0 0 120 120" data-mood="' + mood + '" aria-hidden="true">' +
            '<ellipse cx="60" cy="105" rx="26" ry="3.4" fill="rgba(70,48,110,.16)"/>' +
            '<g class="body">' +
              '<path d="M61 21c1-8 6-12 12-12 0 7-4 12-12 12z" fill="#8ecfa9"/>' +
              '<path d="M61 21c-5-3-8-8-8-12 6 0 9 5 8 12z" fill="#69b98d"/>' +
              '<path d="M61 21.5v6.5" stroke="#69b98d" stroke-width="2.1" stroke-linecap="round"/>' +
              '<path d="M60 25c22.5 0 40 16 40 38.5S82.5 100 60 100 20 86 20 63.5 37.5 25 60 25z" fill="#c9b6f2"/>' +
              '<path d="M60 25c22.5 0 40 16 40 38.5S82.5 100 60 100 20 86 20 63.5 37.5 25 60 25z" fill="none" stroke="rgba(92,64,145,.16)" stroke-width="1.6"/>' +
              '<ellipse cx="45" cy="40" rx="17" ry="10" fill="#fff" opacity=".18"/>' +
              '<circle cx="36" cy="50" r="2" fill="rgba(112,80,170,.2)"/>' +
              '<circle cx="86" cy="45" r="1.6" fill="rgba(112,80,170,.18)"/>' +
              '<circle cx="91" cy="64" r="2.2" fill="rgba(112,80,170,.16)"/>' +
              '<circle cx="32" cy="70" r="1.5" fill="rgba(112,80,170,.18)"/>' +
              '<circle cx="76" cy="84" r="1.7" fill="rgba(112,80,170,.14)"/>' +
              '<ellipse cx="36.5" cy="67" rx="7" ry="4.2" fill="#f19ab3" opacity=".42"/>' +
              '<ellipse cx="83.5" cy="67" rx="7" ry="4.2" fill="#f19ab3" opacity=".42"/>' +
              eyes[eyeKey] + mouth[mouthKey] +
            '</g>' +
          '</svg>';
      }

      /* ---------------- 상태 ---------------- */
      var allSets = loadSets();
      var activeSetId = getActiveSetId(allSets);
      var currentTab = 'practice';
      var conceptQuery = '';
      var conceptUnit = 'all';
      /* ---------------- 개념 가림막 (veil) ---------------- */
      /* 개념 카드 본문에서 가려 볼 수 있는 조각과 모드. 흐린 곳을 누르면 그 자리만 보인다. */
      var VEIL_KEY = 'concept_veil';
      var VEIL_MODES = [
        { id: 'off', label: '끔', hint: '카드를 쓰윽 읽고, 기억할 부분만 골라 가려 보세요.' },
        { id: 'year', label: '연도', hint: '연도를 가렸어요 · 흐린 곳을 누르면 그 자리만 보여요.' },
        { id: 'num', label: '숫자', hint: '숫자·통계를 가렸어요 · 흐린 곳을 누르면 그 자리만 보여요.' },
        { id: 'word', label: '핵심어', hint: '따옴표로 강조된 정의와 (약어·한자)를 가렸어요.' },
        { id: 'body', label: '본문', hint: '본문 전체를 가렸어요 · 제목만 보고 떠올린 뒤 본문을 누르세요.' }
      ];
      var conceptVeil = (function () {
        var v = rawGet(VEIL_KEY, 'off');
        return VEIL_MODES.some(function (m) { return m.id === v; }) ? v : 'off';
      })();
      function veilMode() {
        return VEIL_MODES.filter(function (m) { return m.id === conceptVeil; })[0] || VEIL_MODES[0];
      }
      var wrongQuery = '';
      var setQuery = '';
      var lastMode = rawGet('quiz_last_mode', 'mcq');
      if (!MODE_NAME[lastMode] || lastMode === 'concept') lastMode = 'mcq';

      var quiz = { active: false, queue: [], index: 0, correct: 0, mode: 'mcq', misses: [], answered: [], setTitle: '' };
      var pendingFeedback = null;

      function getActiveSet() {
        return allSets.filter(function (s) { return s.id === activeSetId; })[0] || allSets[0];
      }
      function setById(id) {
        return allSets.filter(function (s) { return s.id === id; })[0] || null;
      }

      /* ---------------- 과목 (한국사2 · 통합사회) ---------------- */
      var SUBJECT_LIST = (typeof SUBJECTS !== 'undefined' && SUBJECTS) ? SUBJECTS : [{ id: 'kh2', name: '한국사2', en: 'KOREAN HISTORY Ⅱ' }];
      var sheetSubject = null; // null = 전체

      function subjectOf(set) {
        if (typeof subjectOfSet === 'function') return subjectOfSet(set);
        return set && set.subject === 'soc' ? 'soc' : 'kh2';
      }
      function subjectMeta(id) {
        for (var i = 0; i < SUBJECT_LIST.length; i++) if (SUBJECT_LIST[i].id === id) return SUBJECT_LIST[i];
        return SUBJECT_LIST[0];
      }
      function currentSubject() { return subjectOf(getActiveSet()); }
      function setsForSubject(id) {
        return allSets.filter(function (s) { return subjectOf(s) === id; });
      }
      function allSetForSubject(id) {
        var list = setsForSubject(id);
        for (var i = 0; i < list.length; i++) if (list[i].id === id + '_all') return list[i];
        return list[0] || null;
      }
      function subjectCount(id) {
        var all = allSetForSubject(id);
        return all ? (all.questions || []).length : 0;
      }
      function lastSetKey(id) { return 'subject_set_' + id; }

      function subjPill(id, label, count, active) {
        return '<button class="subj-pill' + (active ? ' active' : '') + '" type="button" data-subj="' + esc(id) + '">' +
          esc(label) + (count === null ? '' : '<span class="subj-n">' + nf(count) + '</span>') + '</button>';
      }

      function renderSubjectBars() {
        var cur = currentSubject();
        var home = $('#subjBarHome');
        var side = $('#subjBarSide');
        var sheet = $('#subjBarSheet');
        if (home) {
          home.innerHTML = SUBJECT_LIST.map(function (s) {
            return subjPill(s.id, s.name, subjectCount(s.id), s.id === cur);
          }).join('');
        }
        if (side) {
          side.innerHTML = SUBJECT_LIST.map(function (s) {
            return subjPill(s.id, s.name, subjectCount(s.id), s.id === cur);
          }).join('');
        }
        if (sheet) {
          var seen = {};
          var total = 0;
          allSets.forEach(function (s) {
            (s.questions || []).forEach(function (qq) {
              if (qq.id && !seen[qq.id]) { seen[qq.id] = 1; total++; }
            });
          });
          sheet.innerHTML = subjPill('all', '전체', total, sheetSubject === null) +
            SUBJECT_LIST.map(function (s) {
              return subjPill(s.id, s.name, subjectCount(s.id), sheetSubject === s.id);
            }).join('');
        }
      }

      function switchSubject(id) {
        if (id === currentSubject()) return;
        var saved = rawGet(lastSetKey(id), null);
        var savedSet = saved ? setById(saved) : null;
        var target = (savedSet && subjectOf(savedSet) === id) ? saved : null;
        if (!target) {
          var all = allSetForSubject(id);
          target = all ? all.id : null;
        }
        if (!target) return;
        selectSet(target);
        if (currentTab === 'concepts') renderConcepts();
        if (currentTab === 'timeline') renderTimeline();
      }

      function updateSheetSub() {
        var el = $('#sheetSub');
        if (!el) return;
        var seen = {};
        var total = 0;
        allSets.forEach(function (s) {
          (s.questions || []).forEach(function (qq) {
            if (qq.id && !seen[qq.id]) { seen[qq.id] = 1; total++; }
          });
        });
        el.textContent = '주제별 세트 ' + allSets.length + '개 · 전체 ' + nf(total) + '문항';
      }

      function masteryOf(set, solvedArr) {
        var ids = solvedArr || getSolvedIds();
        var seen = {};
        for (var i = 0; i < ids.length; i++) seen[ids[i]] = 1;
        var qs = set.questions || [];
        var s = 0;
        for (var j = 0; j < qs.length; j++) if (seen[qs[j].id]) s++;
        var t = qs.length;
        return { s: s, t: t, pct: t ? Math.round((s / t) * 100) : 0 };
      }

      function sessionSize(mode) { return SESSION_SIZE[mode] || 15; }

      function poolFor(mode) {
        var set = getActiveSet();
        if (mode === 'wrong') {
          var wmap = getWrongMap();
          return Object.keys(wmap).map(function (k) { return wmap[k]; });
        }
        var qs = set.questions || [];
        if (mode === 'exam') return qs.slice();
        if (mode === 'ox') {
          var p = qs.filter(function (q) { return q.type === 'ox'; });
          return p.length ? p : qs.slice(0, 10);
        }
        if (mode === 'blank') {
          var b = qs.filter(function (q) { return q.type === 'blank'; });
          return b.length ? b : qs.filter(function (q) { return q.type !== 'ox'; });
        }
        var m = qs.filter(function (q) { return q.type === 'mcq'; });
        return m.length ? m : qs.slice();
      }

      function countFor(mode) {
        if (mode === 'concept') return (getActiveSet().concepts || []).length;
        if (mode === 'exam') return Math.min(sessionSize('exam'), getActiveSet().questions.length);
        return poolFor(mode).length;
      }

      function shortTitle(set) {
        var t = set.title || '';
        return t.length > 26 ? t.slice(0, 25) + '…' : t;
      }

      /* ---------------- 홈 ---------------- */
      var ALL_QUOTES = (typeof QUOTES !== 'undefined' && QUOTES ? QUOTES.slice() : []).concat([
        '틀린 문제는 실력이 되는 중이라는 뜻이에요.',
        '정답보다, 왜 그게 정답인지가 남아요.',
        '연속 기록은 하루 한 문제로도 이어져요.',
        '모르는 건 지금 틀리는 게 이득이에요.',
        '사료의 밑줄·시기·용어, 셋만 잡아도 반은 먹고 들어가요.'
      ]);

      function quoteOfDay() {
        if (!ALL_QUOTES.length) return '';
        var day = Math.floor(new Date().setHours(0, 0, 0, 0) / 86400000);
        return ALL_QUOTES[Math.abs(day) % ALL_QUOTES.length];
      }

      function renderHome() {
        var set = getActiveSet();
        var solved = getSolvedIds();
        var m = masteryOf(set, solved);
        var wrongN = Object.keys(getWrongMap()).length;
        var st = streakInfo();
        var acc = accuracy();
        var now = new Date();

        $('#heroKicker').textContent = 'STUDY DESK · ' + pad2(now.getMonth() + 1) + '.' + pad2(now.getDate()) + ' ' + WEEK[now.getDay()];

        var title;
        if (st.n >= 3) title = st.n + '일째, 이어 가요';
        else if (m.pct >= 60) title = '마무리가 가까워요';
        else title = '오늘의 한 세트';
        $('#heroTitle').innerHTML = esc(title) + '<span class="dot">.</span>';

        $('#heroSetName').textContent = set.title;
        $('#heroSetMeta').textContent = nf(m.t) + '문항';
        $('#masteryNum').innerHTML = '<b>' + nf(m.s) + '</b> / ' + nf(m.t) + ' · ' + m.pct + '%';
        $('#masteryFill').style.width = m.pct + '%';

        $('#heroStats').innerHTML =
          '<div class="stat hot"><b>' + st.n + '</b><span>연속 일수</span></div>' +
          '<div class="stat warn"><b>' + wrongN + '</b><span>오답 노트</span></div>' +
          '<div class="stat cool"><b>' + (acc === null ? '—' : acc + '%') + '</b><span>정답률</span></div>';

        $('#heroQuote').textContent = quoteOfDay();
        renderXpPanel();

        var mode = lastMode;
        if (mode === 'wrong' && wrongN === 0) mode = 'mcq';
        var n = Math.min(sessionSize(mode), Math.max(1, countFor(mode)));
        $('#startBtn').innerHTML = '<span>' + (m.s > 0 ? '이어서' : '시작') + ' · ' + MODE_NAME[mode] + ' ' + n + '문제</span>';

        renderModeGrid();
        renderWeakTopics();
        var heroM = $('#heroMascot');
        if (heroM) {
          var heroMood = st.n >= 3 || m.pct >= 60 ? 'happy' : 'idle';
          if (!heroM.firstChild) heroM.innerHTML = mascot(heroMood);
          else {
            var svg = heroM.querySelector('.mascot');
            if (svg) svg.setAttribute('data-mood', heroMood);
          }
        }
        $('#homeFootLeft').innerHTML = '지금까지 <b>' + nf(solved.length) + '</b>문항 · 오답 <b>' + wrongN + '</b>개';
        renderSubjectBars();
        renderSide();
        renderWrongBadge();
        syncGuideChrome();
      }

      function renderModeGrid() {
        $('#modeGrid').innerHTML = MODES.map(function (md) {
          var n = countFor(md.id);
          var disabled = md.id === 'wrong' && n === 0;
          var countTxt = md.id === 'concept' ? n + '장' : (disabled ? '없음' : n + '문제');
          return '<button class="mode tint-' + md.tint + '" data-mode="' + md.id + '"' + (disabled ? ' disabled' : '') + '>' +
            '<span class="mode-icon">' + ICONS[md.icon] + '</span>' +
            '<span class="mode-text"><b>' + esc(md.name) + '</b><em>' + esc(md.sub) + ' · ' + countTxt + '</em></span>' +
          '</button>';
        }).join('');
      }

      function subjectTopicRows(subj) {
        if (subj === 'soc' && typeof SOC !== 'undefined' && SOC.topics) {
          return SOC.topics.map(function (t) {
            return { setId: 'soc_' + t.id, tid: t.id, no: t.no, label: t.label, short: t.short, title: t.title, questions: t.questions || [] };
          });
        }
        if (typeof KH2 !== 'undefined' && KH2.topics) {
          return KH2.topics.map(function (t) {
            return { setId: 'kh2_' + t.id, tid: t.id, no: t.no, label: t.label, short: t.short, title: t.title, questions: t.questions || [] };
          });
        }
        return [];
      }

      function topicBadge(pct, acc) {
        if (pct >= 100 && (acc === null || acc >= 80)) return { label: '완료', cls: 'done' };
        if (acc !== null && acc < 60) return { label: '취약', cls: 'weak' };
        if (pct === 0) return { label: '미시작', cls: 'idle' };
        if (acc !== null && acc >= 80) return { label: '안정', cls: 'good' };
        return { label: '보완', cls: 'mid' };
      }

      /* 단원별 숙련도 — 진도(푼 문제)와 정답률을 함께 보여 준다 */
      function renderWeakTopics() {
        var wrap = $('#weakSection');
        if (!wrap) return;
        var set = getActiveSet();
        var subj = subjectOf(set);
        var rows = subjectTopicRows(subj);
        if (!rows.length) { wrap.hidden = true; wrap.innerHTML = ''; return; }

        var ids = getSolvedIds();
        var seen = {};
        for (var i = 0; i < ids.length; i++) seen[ids[i]] = 1;
        var scored = rows.map(function (t) {
          var qs = t.questions || [];
          var s = 0;
          for (var j = 0; j < qs.length; j++) if (seen[qs[j].id]) s++;
          var acc = topicAccuracy(t.tid);
          return {
            t: t, s: s, n: qs.length,
            pct: qs.length ? Math.round((s / qs.length) * 100) : 0,
            acc: acc, badge: topicBadge(qs.length ? Math.round((s / qs.length) * 100) : 0, acc)
          };
        }).filter(function (r) { return r.n > 0; });

        scored.sort(function (a, b) {
          if (a.acc === null && b.acc !== null) return 1;
          if (a.acc !== null && b.acc === null) return -1;
          if (a.acc !== null && b.acc !== null && a.acc !== b.acc) return a.acc - b.acc;
          return a.pct - b.pct;
        });

        var weakN = scored.filter(function (r) { return r.badge.cls === 'weak'; }).length;
        var idleN = scored.filter(function (r) { return r.badge.cls === 'idle'; }).length;
        var accAll = accuracy();

        wrap.hidden = false;
        wrap.innerHTML = '<div class="section-head"><h2>단원별 숙련도</h2><span class="mono">' + scored.length + ' UNITS</span></div>' +
          '<div class="topic-sum">' +
            '<span class="ts-item weak">취약 <b>' + weakN + '</b></span>' +
            '<span class="ts-item idle">미시작 <b>' + idleN + '</b></span>' +
            '<span class="ts-item">누적 정답률 <b>' + (accAll === null ? '—' : accAll + '%') + '</b></span>' +
          '</div>' +
          '<div class="weak-list">' + scored.map(function (r) {
            var title = r.t.short || ((r.t.label || '') + ' ' + (r.t.title || ''));
            return '<button class="weak-row" data-set="' + esc(r.t.setId) + '">' +
              '<span class="weak-no mono">' + esc(r.t.label || '') + '</span>' +
              '<span class="weak-main">' +
                '<span class="weak-title">' + esc(title) + '</span>' +
                '<span class="weak-bar"><i style="width:' + r.pct + '%"></i></span>' +
                '<span class="weak-meta mono">' + r.s + '/' + r.n + '문제 · 정답 ' + (r.acc === null ? '—' : r.acc + '%') + '</span>' +
              '</span>' +
              '<span class="weak-side">' +
                '<span class="weak-pct mono">' + r.pct + '%</span>' +
                '<span class="weak-badge ' + r.badge.cls + '">' + r.badge.label + '</span>' +
              '</span>' +
            '</button>';
          }).join('') + '</div>';
      }

      function renderWrongBadge() {
        var n = Object.keys(getWrongMap()).length;
        var el = $('#wrongTabCount');
        el.textContent = n > 99 ? '99+' : String(n);
        el.hidden = n === 0;
        var badge = $('#wrongCountBadge');
        if (badge) badge.textContent = n + '개';
      }

      /* ---------------- 사이드 ---------------- */
      function renderSide() {
        var set = getActiveSet();
        var solved = getSolvedIds();
        var m = masteryOf(set, solved);
        var wrongN = Object.keys(getWrongMap()).length;
        var st = streakInfo();
        var acc = accuracy();
        var now = new Date();

        $('#sideDate').textContent = subjectMeta(currentSubject()).en;
        var bs = $('#brandSub');
        if (bs) bs.textContent = subjectMeta(currentSubject()).en;
        renderSubjectBars();
        $('#sideRecordDate').textContent = 'TODAY ' + pad2(now.getMonth() + 1) + '.' + pad2(now.getDate());
        $('#sideQuote').textContent = quoteOfDay();
        var sideM = $('#sideMascot');
        if (sideM && !sideM.firstChild) sideM.innerHTML = mascot(st.n >= 3 ? 'happy' : 'idle');

        $('#sideStats').innerHTML =
          '<div class="rec"><b>' + m.pct + '<i>%</i></b><span>범위 숙련도</span></div>' +
          '<div class="rec"><b>' + st.n + '<i>일</i></b><span>연속 기록</span></div>' +
          '<div class="rec"><b>' + wrongN + '</b><span>오답 노트</span></div>' +
          '<div class="rec"><b>' + (acc === null ? '—' : acc + '%') + '</b><span>누적 정답률</span></div>' +
          '<div class="rec"><b>LV.' + xpInfo().level + '</b><span>' + esc(xpInfo().title) + '</span></div>';

        renderSetList($('#setListSide'), { compact: true, subject: currentSubject() });
        if (!$('#setSheet').hidden) renderSetList($('#setListSheet'), { query: setQuery, subject: sheetSubject });
      }

      /* ---------------- 세트 목록 ---------------- */
      function renderSetList(container, opts) {
        if (!container) return;
        opts = opts || {};
        var solved = getSolvedIds();
        var q = (opts.query || '').trim().toLowerCase();
        var groups = [];
        var map = {};
        allSets.forEach(function (set) {
          if (opts.subject && subjectOf(set) !== opts.subject) return;
          var g = set.group || '학습 자료';
          if (!map[g]) { map[g] = []; groups.push(g); }
          map[g].push(set);
        });

        // 지금 보고 있는 과목의 세트를 먼저 보여 준다.
        var curSubj = currentSubject();
        groups.sort(function (a, b) {
          var sa = subjectOf(map[a][0]) === curSubj ? 0 : 1;
          var sb = subjectOf(map[b][0]) === curSubj ? 0 : 1;
          return sa - sb;
        });

        var html = '';
        var totalShown = 0;
        groups.forEach(function (g) {
          var sets = map[g].filter(function (set) {
            if (!q) return true;
            var hay = (set.title + ' ' + (set.subtitle || '') + ' ' + g + ' ' + (set.questions || []).length).toLowerCase();
            return hay.indexOf(q) !== -1;
          });
          if (!sets.length) return;
          totalShown += sets.length;
          html += '<div class="set-group"><span>' + esc(g) + '</span><span>' + sets.length + '</span></div>';
          sets.forEach(function (set) {
            var m = masteryOf(set, solved);
            var active = set.id === activeSetId;
            var meta;
            if (opts.compact) {
              meta = nf((set.questions || []).length) + '문항';
            } else {
              var pages = '';
              var mm = String(set.subtitle || '').match(/^([^·]+?쪽)\s*·/);
              if (mm) pages = mm[1].replace(/\s*\([^)]*\)/g, '').trim();
              meta = nf((set.questions || []).length) + '문항 · 개념 ' + (set.concepts || []).length + '장' + (pages ? ' · ' + esc(pages) : '');
            }
            html += '<button class="set-item' + (active ? ' active' : '') + '" data-id="' + esc(set.id) + '">' +
              '<span class="set-main">' +
                '<span class="set-title">' + esc(set.title) + '</span>' +
                '<span class="set-meta mono">' + meta + '</span>' +
                '<span class="set-prog"><i style="width:' + m.pct + '%"></i></span>' +
              '</span>' +
              '<span class="set-pct mono">' + m.pct + '%</span>' +
              '<span class="set-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span>' +
            '</button>';
          });
        });
        if (!totalShown) {
          html = '<div class="empty" style="padding:26px 10px;"><b>찾는 세트가 없어요</b><p>다른 단어로 찾아보세요.</p></div>';
        }
        container.innerHTML = html;
      }

      function selectSet(id, opts) {
        var set = setById(id);
        if (!set) return;
        activeSetId = id;
        rawSet('active_set_id', id);
        rawSet(lastSetKey(subjectOf(set)), id);
        renderHome();
        if (opts && opts.keepSheet) {
          renderSubjectBars();
          renderSetList($('#setListSheet'), { query: setQuery, subject: sheetSubject });
        } else {
          closeSheet();
        }
      }

      /* ---------------- 범위 시트 ---------------- */
      var sheetOpen = false;
      function openSheet() {
        var sheet = $('#setSheet');
        var bd = $('#backdrop');
        sheetOpen = true;
        bd.hidden = false;
        updateSheetSub();
        renderSubjectBars();
        renderSetList($('#setListSheet'), { query: setQuery, subject: sheetSubject });
        requestAnimationFrame(function () {
          bd.classList.add('show');
          sheet.classList.add('open');
        });
        try { document.documentElement.style.overflow = 'hidden'; } catch (e) {}
        setTimeout(function () { var s = $('#setSearch'); if (s && window.innerWidth >= 900) s.focus(); }, 260);
      }
      function closeSheet() {
        if (!sheetOpen) return;
        sheetOpen = false;
        var sheet = $('#setSheet');
        var bd = $('#backdrop');
        sheet.classList.remove('open');
        bd.classList.remove('show');
        try { document.documentElement.style.overflow = ''; } catch (e) {}
        setTimeout(function () { if (!sheetOpen) bd.hidden = true; }, 300);
      }

      /* ---------------- 개념 ---------------- */
      /* 통합사회 전체 세트에서 단원(Ⅱ·Ⅲ·Ⅴ)별로 개념 카드를 가른다 */
      function socUnitRanges() {
        if (typeof SOC_TOPIC_SETS === 'undefined' || !SOC_TOPIC_SETS) return null;
        var ranges = [], by = {}, i = 1; // 0번은 '시험 범위' 카드
        SOC_TOPIC_SETS.forEach(function (s) {
          var name = s.group || '기타';
          if (!by[name]) { by[name] = { unit: name, from: i, to: i, n: 0 }; ranges.push(by[name]); }
          i += (s.concepts || []).length;
          by[name].n += (s.concepts || []).length;
          by[name].to = i - 1;
        });
        return ranges.length > 1 ? ranges : null;
      }

      function renderConceptUnits(set) {
        var el = $('#conceptUnits');
        if (!el) return null;
        var ranges = (subjectOf(set) === 'soc') ? socUnitRanges() : null;
        if (!ranges) { el.hidden = true; el.innerHTML = ''; conceptUnit = 'all'; return null; }
        if (conceptUnit !== 'all' && !ranges.some(function (r) { return r.unit === conceptUnit; })) conceptUnit = 'all';
        el.hidden = false;
        var total = (set.concepts || []).length;
        var chips = '<button class="tl-pill' + (conceptUnit === 'all' ? ' active' : '') + '" type="button" data-cunit="all">전체<span class="subj-n">' + total + '</span></button>';
        chips += ranges.map(function (r) {
          var label = r.unit.replace(/^[ⅠⅡⅢⅣⅤ]+\.\s*/, '');
          var on = conceptUnit === r.unit;
          return '<button class="tl-pill' + (on ? ' active' : '') + '" type="button" data-cunit="' + esc(r.unit) + '">' +
            esc(label) + '<span class="subj-n">' + (r.n + 0) + '</span></button>';
        }).join('');
        el.innerHTML = chips;
        return ranges;
      }

      /* 본문을 가릴 조각으로 나눈다 — 연도 / 숫자 / 핵심어(‘ ’ 정의, (약어·한자), 4·19 같은 사건명) */
      var VEIL_PLAIN_RE = /(?:19|20)\d{2}(?:\s*(?:년대|년))?|\d{1,2}(?:·\d{1,2})+|\d+(?:[.,]\d+)?(?:\s*(?:%|퍼센트|개월|개국|개년|주년|년대|년간|년|월|일|시간|분|명|건|개|배|원|만|억|조|쪽|위|세|차|등|가지|번|회|곳))?/g;
      var VEIL_QUOTE_RE = /‘[^’]{1,60}’|「[^」]{1,60}」/g;
      var VEIL_PAREN_RE = /\([^()]{0,90}\)/g;
      var VEIL_GLOSS_MAX = 14;

      function veilPushPlain(text, out) {
        if (!text) return;
        VEIL_PLAIN_RE.lastIndex = 0;
        var last = 0, m;
        while ((m = VEIL_PLAIN_RE.exec(text))) {
          if (m.index > last) out.push({ t: text.slice(last, m.index), k: '' });
          var v = m[0], k = 'num';
          if (/^(?:19|20)\d{2}$/.test(v.replace(/\s*년(?:대)?$/, '').trim())) k = 'year';
          else if (v.indexOf('·') >= 0) k = 'word';
          out.push({ t: v, k: k });
          last = m.index + v.length;
        }
        if (last < text.length) out.push({ t: text.slice(last), k: '' });
      }

      function veilIsGloss(inner) {
        var s = String(inner || '').trim();
        if (s.length < 2 || s.length > VEIL_GLOSS_MAX) return false;
        return !/[0-9]/.test(s);
      }

      function veilPushPlainChunks(text, out) {
        var last = 0, m;
        VEIL_PAREN_RE.lastIndex = 0;
        while ((m = VEIL_PAREN_RE.exec(text))) {
          if (m.index > last) veilPushPlain(text.slice(last, m.index), out);
          var inner = m[0].slice(1, -1);
          if (veilIsGloss(inner)) {
            out.push({ t: m[0], k: 'word' });
          } else {
            out.push({ t: '(', k: '' });
            veilPushPlain(inner, out);
            out.push({ t: ')', k: '' });
          }
          last = m.index + m[0].length;
        }
        if (last < text.length) veilPushPlain(text.slice(last), out);
      }

      function veilSplit(text) {
        var src = String(text || ''), out = [], last = 0, m;
        VEIL_QUOTE_RE.lastIndex = 0;
        while ((m = VEIL_QUOTE_RE.exec(src))) {
          if (m.index > last) veilPushPlainChunks(src.slice(last, m.index), out);
          out.push({ t: m[0], k: 'word' });
          last = m.index + m[0].length;
        }
        if (last < src.length) veilPushPlainChunks(src.slice(last), out);
        return out;
      }

      function veilBlurs(kind) {
        if (!kind || conceptVeil === 'off' || conceptVeil === 'body') return false;
        return conceptVeil === 'year' ? kind === 'year'
          : conceptVeil === 'num' ? kind === 'num'
          : conceptVeil === 'word' ? kind === 'word'
          : false;
      }

      function veilHtml(text) {
        var src = String(text || '');
        if (conceptVeil === 'off') return esc(src);
        return veilSplit(src).map(function (o) {
          if (!veilBlurs(o.k)) return esc(o.t);
          return '<span class="cv' + (o.t.length > 12 ? ' cv-wide' : '') + '" role="button" tabindex="0" data-cv="' + o.k + '">' +
            '<span class="cv-in">' + esc(o.t) + '</span></span>';
        }).join('');
      }

      function veilRevealedCount() {
        var box = $('#conceptList');
        if (!box) return 0;
        var n = 0;
        $$('.cv', box).forEach(function (el) { if (el.classList.contains('open')) n++; });
        $$('.veiled', box).forEach(function (el) { if (el.classList.contains('open')) n++; });
        return n;
      }

      function syncVeilBar() {
        var bar = $('#conceptVeil');
        if (!bar) return;
        $$('#conceptVeilChips [data-veil]').forEach(function (b) {
          var on = b.getAttribute('data-veil') === conceptVeil;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        var n = veilRevealedCount();
        var hint = $('#conceptVeilHint');
        if (hint) hint.textContent = n > 0 ? n + '곳 펼쳤어요 · 다 봤으면 다시 가리기' : veilMode().hint;
        var btn = $('#conceptVeilReset');
        if (btn) btn.hidden = n === 0;
        bar.classList.toggle('veiling', conceptVeil !== 'off');
        bar.classList.toggle('revealing', n > 0);
      }

      function renderVeilBar() {
        var chips = $('#conceptVeilChips');
        if (chips) {
          chips.innerHTML = VEIL_MODES.map(function (m) {
            return '<button class="veil-chip' + (m.id === conceptVeil ? ' active' : '') +
              '" type="button" data-veil="' + m.id + '" aria-pressed="' + (m.id === conceptVeil ? 'true' : 'false') + '">' +
              esc(m.label) + '</button>';
          }).join('');
        }
        syncVeilBar();
      }

      function setVeilMode(id) {
        if (!VEIL_MODES.some(function (m) { return m.id === id; })) return;
        if (id === conceptVeil) return;
        conceptVeil = id;
        rawSet(VEIL_KEY, id);
        renderConcepts();
      }

      function veilResetAll() {
        var box = $('#conceptList');
        if (box) {
          $$('.cv', box).forEach(function (el) { el.classList.remove('open'); });
          $$('.veiled', box).forEach(function (el) { el.classList.remove('open'); });
        }
        syncVeilBar();
      }

      function veilToggle(el) {
        if (!el) return;
        el.classList.toggle('open');
        syncVeilBar();
      }

      function renderConcepts() {
        var set = getActiveSet();
        var list = set.concepts || [];
        var cs = $('#conceptSearch');
        if (cs) {
          cs.setAttribute('placeholder', subjectOf(set) === 'soc'
            ? '개념 검색 — 정의, 기회비용, 부양비, 인구 이동…'
            : '개념 검색 — 반민법, 유신, 6월 항쟁…');
        }
        $('#conceptSetName').textContent = set.title;
        $('#conceptCount').textContent = list.length + '장';
        var ranges = renderConceptUnits(set);
        renderVeilBar();
        var paint = function (html) {
          $('#conceptList').innerHTML = html;
          syncVeilBar();
        };
        var q = conceptQuery.trim().toLowerCase();
        var items = list.map(function (c, i) { return { c: c, i: i }; });
        if (ranges && conceptUnit !== 'all') {
          var range = ranges.filter(function (r) { return r.unit === conceptUnit; })[0];
          if (range) items = items.filter(function (o) { return o.i >= range.from && o.i <= range.to; });
        }
        if (q) {
          items = items.filter(function (o) {
            return ((o.c.title || '') + ' ' + (o.c.body || '')).toLowerCase().indexOf(q) !== -1;
          });
        }
        if (!list.length) {
          paint('<div class="empty">' + mascot('idle') + '<b>아직 개념 카드가 없어요</b><p>채팅으로 공부할 파일을 보내 주시면 정리해 드릴게요.</p></div>');
          return;
        }
        if (!items.length) {
          paint('<div class="empty">' + mascot('sad') + '<b>검색 결과가 없어요</b><p>“' + esc(conceptQuery.trim()) + '” 대신 다른 단어로 찾아보세요.</p></div>');
          return;
        }
        paint(items.map(function (o) {
          var body = o.c.body || '';
          var long = body.length > 170;
          var bodyCls = 'note-body' + (long ? ' clamp' : '');
          var bodyHtml = conceptVeil === 'body'
            ? '<p class="' + bodyCls + ' veiled" role="button" tabindex="0">' + esc(body) + '</p>'
            : '<p class="' + bodyCls + '">' + veilHtml(body) + '</p>';
          return '<article class="note">' +
            '<div class="note-head"><span class="note-no">' + pad2(o.i + 1) + '</span><h3>' + esc(String(o.c.title || '개념').replace(/^\s*\d+\s*\.\s*/, '')) + '</h3></div>' +
            bodyHtml +
            (long ? '<button class="note-more" type="button">펼치기</button>' : '') +
          '</article>';
        }).join(''));
        $('#conceptCount').textContent = items.length + (q || conceptUnit !== 'all' ? ' / ' + list.length : '') + '장';
      }

      /* ---------------- 오답 ---------------- */
      function wrongEntries() {
        var map = getWrongMap();
        return Object.keys(map).map(function (k) { return map[k]; }).filter(function (q) { return q && q.id; });
      }

      function answerText(q) {
        if (!q) return '';
        if (q.type === 'ox') return q.oxAnswer ? 'O (맞음)' : 'X (틀림)';
        if (q.choices && q.choices[q.answer] !== undefined) return (q.answer + 1) + '번 · ' + q.choices[q.answer];
        return q.answer !== undefined ? (q.answer + 1) + '번' : '';
      }

      function renderWrong() {
        var entries = wrongEntries();
        var q = wrongQuery.trim().toLowerCase();
        var shown = q ? entries.filter(function (w) {
          return ((w.stem || '') + ' ' + (w.explanation || '') + ' ' + (w.tag || '')).toLowerCase().indexOf(q) !== -1;
        }) : entries;

        renderWrongBadge();
        $('#wrongSub').textContent = entries.length
          ? '틀린 문제는 여기로 모여요 · 다시 맞히면 정리돼요'
          : '아직 담긴 오답이 없어요';
        var btn = $('#startWrongBtn');
        btn.hidden = entries.length === 0;
        btn.textContent = '다시 풀기';

        var list = $('#wrongList');
        if (!entries.length) {
          list.innerHTML = '<div class="empty">' + mascot('happy') + '<b>오답 노트가 비어 있어요</b><p>문제를 풀다 틀리면 자동으로 여기에 모여요.</p></div>';
          return;
        }
        if (!shown.length) {
          list.innerHTML = '<div class="empty">' + mascot('idle') + '<b>검색 결과가 없어요</b><p>다른 단어로 찾아보세요.</p></div>';
          return;
        }
        list.innerHTML = shown.map(function (w) {
          return '<article class="wrong-card">' +
            '<div class="wrong-top"><span class="chip">' + esc(chipLabel(w)) + '</span></div>' +
            '<p class="wrong-q">' + esc(w.stem || '') + '</p>' +
            '<div class="wrong-a"><span class="mono">정답</span>' + esc(answerText(w)) + '</div>' +
            (w.point ? '<p class="wrong-point"><span class="mono">POINT</span>' + esc(w.point) + '</p>' : '') +
            (w.explanation ? '<p class="wrong-e">' + esc(w.explanation) + '</p>' : '') +
            '<div class="wrong-foot"><span class="wrong-set">' + esc(w.setTitle || '') + '</span>' +
              '<button class="resolve-btn" type="button" data-id="' + esc(w.id) + '">정리 완료</button>' +
            '</div>' +
          '</article>';
        }).join('');
      }

      function resolveWrong(id) {
        var map = getWrongMap();
        var item = map[id];
        if (!item) return;
        delete map[id];
        saveWrongMap(map);
        renderWrong();
        renderHome();
        showToast('오답 노트에서 뺐어요', {
          label: '되돌리기',
          run: function () {
            var m2 = getWrongMap();
            m2[id] = item;
            saveWrongMap(m2);
            renderWrong();
            renderHome();
          }
        });
      }

      /* ---------------- 연표 ---------------- */
      var SEARCH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>';
      var TL_PANELS = [
        { id: 'master', label: '마스터 연표' },
        { id: 'topics', label: '주제별 흐름' },
        { id: 'between', label: '사이 사건' },
        { id: 'north', label: '남북 관계' },
        { id: 'source', label: '사료 매칭' },
        { id: 'traps', label: '함정 TOP 12' }
      ];
      var TL_GOV_ORDER = ['이승만', '장면', '박정희', '유신', '전두환', '노태우', '김영삼', '김대중', '노무현', '이명박', '박근혜', '문재인'];
      var TL_GOV_CLASS = {
        '이승만': 'gv-a', '장면': 'gv-b', '박정희': 'gv-c', '유신': 'gv-d', '전두환': 'gv-e',
        '노태우': 'gv-b', '김영삼': 'gv-a', '김대중': 'gv-e', '노무현': 'gv-c',
        '이명박': 'gv-b', '박근혜': 'gv-a', '문재인': 'gv-b', '최규하': 'gv-f', '김일성': 'gv-f'
      };
      var tlState = { panel: 'master', gov: '전체', q: '', src: '', blur: false };

      function tlData() { return (typeof TIMELINE !== 'undefined' && TIMELINE) ? TIMELINE : null; }
      function gvCls(g) { return TL_GOV_CLASS[g] || 'gv-f'; }

      function tlGovChips() {
        var t = tlData();
        if (!t) return '';
        var seen = {};
        t.master.forEach(function (r) { (r.govs || []).forEach(function (g) { seen[g] = 1; }); });
        var html = '<button class="tl-gov' + (tlState.gov === '전체' ? ' active' : '') + '" type="button" data-tlgov="전체"><i style="background:var(--text)"></i>전체</button>';
        return html + TL_GOV_ORDER.filter(function (g) { return seen[g]; }).map(function (g) {
          return '<button class="tl-gov ' + gvCls(g) + (tlState.gov === g ? ' active' : '') + '" type="button" data-tlgov="' + esc(g) + '"><i></i>' + esc(g) + '</button>';
        }).join('');
      }

      function tlRows() {
        var t = tlData();
        if (!t) return [];
        var q = tlState.q.trim().toLowerCase();
        return t.master.filter(function (r) {
          if (tlState.gov !== '전체' && (r.govs || []).indexOf(tlState.gov) === -1) return false;
          if (!q) return true;
          return (r.year + ' ' + r.event + ' ' + r.gov).toLowerCase().indexOf(q) !== -1;
        });
      }

      /* 연도 칸 — 4자리 연도를 크게, 월·일·범위는 작게 (한눈에 연도만 보이도록) */
      function tlYearHtml(year) {
        var s = String(year || '');
        var m = s.match(/\d{4}/);
        if (!m) return esc(s);
        var head = m[0];
        var rest = s.replace(head, '');
        return '<b>' + esc(head) + '</b>' + (rest ? '<i>' + esc(rest) + '</i>' : '');
      }

      function tlRowsHtml(rows) {
        if (!rows.length) {
          return '<div class="empty" style="padding:26px 10px;"><b>찾는 연도가 없어요</b><p>다른 단어나 다른 정부로 찾아보세요.</p></div>';
        }
        return rows.map(function (r) {
          var primary = (r.govs || [])[0] || '';
          return '<div class="tl-item ' + gvCls(primary) + '">' +
            '<div class="tl-year">' + tlYearHtml(r.year) + '</div>' +
            '<div class="tl-rail" aria-hidden="true"></div>' +
            '<div class="tl-card">' +
              '<p class="tl-event">' + esc(r.event) + '</p>' +
              '<span class="tl-govtag">' + esc(r.gov) + '</span>' +
            '</div>' +
          '</div>';
        }).join('');
      }

      function tlCountText(shown) {
        var t = tlData();
        var total = t ? t.master.length : shown;
        return shown === total ? total + '개 사건' : shown + ' / ' + total + '개 사건';
      }

      function renderTlList() {
        var list = $('#tlList');
        if (!list) return;
        var rows = tlRows();
        list.innerHTML = tlRowsHtml(rows);
        list.classList.toggle('blurring', !!tlState.blur);
        var c = $('#tlCount');
        if (c) c.textContent = tlCountText(rows.length);
      }

      function tlFolds() {
        var t = tlData();
        return '<details class="tl-fold"><summary>＋ 30초 브리핑 8줄<span class="n mono">BRIEF</span></summary>' +
            '<div class="tl-fold-body"><ul class="tl-dots">' + t.brief.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></details>' +
          '<details class="tl-fold"><summary>' + esc(t.bonus.title) + '<span class="n mono">1945–48</span></summary>' +
            '<div class="tl-fold-body"><p class="tl-note" style="margin:0;">' + esc(t.bonus.text) + '</p></div></details>' +
          '<details class="tl-fold"><summary>시험 3분 전 숫자 체크<span class="n mono">NUMBER</span></summary>' +
            '<div class="tl-fold-body"><ul class="tl-dots">' + t.numbers.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></details>' +
          '<details class="tl-fold"><summary>범위 밖 — 여기 시간 쓰지 말 것<span class="n mono">SKIP</span></summary>' +
            '<div class="tl-fold-body"><ul class="tl-dots quiet">' + t.outOfScope.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></details>';
      }

      function tlMasterShell() {
        var t = tlData();
        var rows = tlRows();
        return '<div class="tl-tools"><div class="search">' + SEARCH_ICON +
            '<input id="tlSearch" type="search" placeholder="연도·사건·정부로 찾기 — 유신, 6·29, 농지 개혁…" autocomplete="off" value="' + esc(tlState.q) + '" /></div></div>' +
          '<div class="tl-govbar" id="tlGovBar">' + tlGovChips() + '</div>' +
          '<div class="tl-master-meta"><span class="mono" id="tlCount">' + tlCountText(rows.length) + '</span>' +
            '<button class="tl-blur-btn' + (tlState.blur ? ' on' : '') + '" id="tlGovToggle" type="button" aria-pressed="' + (tlState.blur ? 'true' : 'false') + '">정부 가리기</button></div>' +
          '<div class="tl-list' + (tlState.blur ? ' blurring' : '') + '" id="tlList">' + tlRowsHtml(rows) + '</div>' +
          tlFolds();
      }

      function tlTopicsHtml() {
        var t = tlData();
        return '<div class="tl-cards">' + t.topics.map(function (tp) {
          return '<article class="tl-topic">' +
            '<div class="tl-topic-head"><span class="tl-topic-no mono">' + esc(tp.label) + '</span><b>' + esc(tp.title) + '</b>' +
              (tp.pages ? '<span class="tl-topic-page">' + esc(tp.pages) + '</span>' : '') + '</div>' +
            tp.flows.map(function (f) {
              return '<div class="tl-flow"><span class="tl-flow-label">' + esc(f.label) + '</span><div class="tl-steps">' +
                f.steps.map(function (s, i) {
                  return (i ? '<span class="tl-arr" aria-hidden="true">→</span>' : '') + '<span class="tl-step">' + esc(s) + '</span>';
                }).join('') + '</div></div>';
            }).join('') +
          '</article>';
        }).join('') + '</div>' +
        '<p class="tl-note">사건과 연도를 한 줄로 붙여 두세요 — ‘1969년 3선 개헌’처럼 연도부터 떠올리면 흔들리지 않습니다.</p>';
      }

      function tlBetweenHtml() {
        var t = tlData();
        return '<div class="tl-cards">' + t.between.map(function (b) {
          return '<article class="tl-bw">' +
            '<div class="tl-bw-head"><span class="a">' + esc(b.a) + '</span><span class="tilde">~</span><span class="b">' + esc(b.b) + '</span></div>' +
            (b.note ? '<p class="tl-bw-note">' + esc(b.note) + '</p>' : '') +
            (b.items && b.items.length ? '<ul class="tl-bw-list">' + b.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
          '</article>';
        }).join('') + '</div>' +
        '<p class="tl-note">두 사건 사이에 무엇이 있었는지 — 양 끝 사건의 연도를 먼저 확인하면 위치가 저절로 잡힙니다.</p>';
      }

      function tlNorthHtml() {
        var t = tlData();
        return '<div class="tl-cards">' + t.north.map(function (n) {
          return '<article class="tl-nb ' + gvCls(n.gov) + '">' +
            '<div class="tl-nb-gov">' + esc(n.gov) + '</div>' +
            '<div class="tl-nb-body"><p class="tl-nb-policy">' + esc(n.policy) + '</p><p class="tl-nb-legacy">' + esc(n.legacy) + '</p></div>' +
          '</article>';
        }).join('') + '</div>' +
        '<p class="tl-note">' + esc(t.northNote) + '</p>';
      }

      function tlSourceGroups() {
        var t = tlData();
        var q = tlState.src.trim().toLowerCase();
        return t.source.map(function (g) {
          var rows = g.rows.filter(function (row) {
            if (!q) return true;
            return (row[0] + ' ' + row[1]).toLowerCase().indexOf(q) !== -1;
          });
          return { label: g.label, rows: rows };
        }).filter(function (g) { return g.rows.length; });
      }

      function renderTlSrcList() {
        var el = $('#tlSrcList');
        if (!el) return;
        var groups = tlSourceGroups();
        if (!groups.length) {
          el.innerHTML = '<div class="empty" style="padding:26px 10px;"><b>찾는 사료가 없어요</b><p>밑줄 친 표현 대신 다른 단어로 찾아보세요.</p></div>';
          return;
        }
        var searching = !!tlState.src.trim();
        el.innerHTML = groups.map(function (g, i) {
          return '<details class="tl-fold"' + (searching || i === 0 ? ' open' : '') + '>' +
            '<summary>' + esc(g.label) + '<span class="n mono">' + g.rows.length + '개</span></summary>' +
            '<div class="tl-fold-body">' + g.rows.map(function (row) {
              return '<div class="src-row"><p class="src-q">' + esc(row[0]) + '</p><p class="src-a">' + esc(row[1]) + '</p></div>';
            }).join('') + '</div></details>';
        }).join('') + '<p class="tl-note">사료에 이 말이 보이면 답은 이미 정해져 있습니다 — 밑줄 친 단어만 찾아 →로 직행.</p>';
      }

      function tlSourceShell() {
        return '<div class="tl-tools"><div class="search">' + SEARCH_ICON +
            '<input id="tlSrcSearch" type="search" placeholder="사료 표현·키워드로 찾기 — 지가 증권, 135표…" autocomplete="off" value="' + esc(tlState.src) + '" /></div></div>' +
          '<div id="tlSrcList"></div>';
      }

      function tlTrapsHtml() {
        var t = tlData();
        return '<div class="tl-cards">' + t.traps.map(function (tr, i) {
          return '<article class="tl-trap">' +
            '<div class="tl-trap-head"><span class="tl-trap-no">' + pad2(i + 1) + '</span><b>' + esc(tr.k) + '</b></div>' +
            '<div class="tl-trap-line ok"><span class="mk">O</span><p>' + esc(tr.ok) + '</p></div>' +
            '<div class="tl-trap-line no"><span class="mk">X</span><p>' + esc(tr.no) + '</p></div>' +
          '</article>';
        }).join('') + '</div>' +
        '<details class="tl-fold" open><summary>보너스 함정 — 선지에서 자주 섞이는 것<span class="n mono">' + t.trapBonus.length + '개</span></summary>' +
          '<div class="tl-fold-body"><ul class="tl-dots">' + t.trapBonus.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></details>' +
        '<details class="tl-fold"><summary>오답 선지 3대 패턴<span class="n mono">PATTERN</span></summary>' +
          '<div class="tl-fold-body"><ul class="tl-dots quiet">' + t.trapPatterns.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></details>';
      }

      function renderTlSub() {
        var el = $('#tlSub');
        if (!el) return;
        el.innerHTML = TL_PANELS.map(function (p) {
          var on = tlState.panel === p.id;
          return '<button class="tl-pill' + (on ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-tl="' + p.id + '">' + esc(p.label) + '</button>';
        }).join('');
      }

      function renderTlBody() {
        var el = $('#tlBody');
        if (!el) return;
        if (!tlData()) {
          el.innerHTML = '<div class="empty">' + mascot('sad') + '<b>연표를 불러오지 못했어요</b><p>페이지를 다시 열어 주세요.</p></div>';
          return;
        }
        if (tlState.panel === 'topics') el.innerHTML = tlTopicsHtml();
        else if (tlState.panel === 'between') el.innerHTML = tlBetweenHtml();
        else if (tlState.panel === 'north') el.innerHTML = tlNorthHtml();
        else if (tlState.panel === 'source') { el.innerHTML = tlSourceShell(); renderTlSrcList(); }
        else if (tlState.panel === 'traps') el.innerHTML = tlTrapsHtml();
        else el.innerHTML = tlMasterShell();
      }

      function renderTimeline() {
        syncGuideChrome();
        if (currentSubject() === 'soc' && sgData()) { renderSocGuide(); return; }
        renderTlSub();
        renderTlBody();
      }

      /* ---------------- 통합사회 핵심 정리 ---------------- */
      var SG_STATE = { panel: 'justice', blur: false };

      function sgData() {
        return (typeof SOC_GUIDE !== 'undefined' && SOC_GUIDE && SOC_GUIDE.body) ? SOC_GUIDE : null;
      }

      /* **강조** → 형광펜, 줄바꿈 → <br> */
      function sgFmt(s) {
        var h = esc(s);
        h = h.replace(/\*\*(.+?)\*\*/g, '<mark class="sg-hl">$1</mark>');
        return h.replace(/\n/g, '<br>');
      }

      function sgSrcClass(badge) {
        if (!badge) return 'sg-src';
        if (badge.indexOf('교과서') >= 0) return 'sg-src lib';
        if (badge.indexOf('기출') >= 0) return 'sg-src exam';
        return 'sg-src';
      }

      function sgBlockHead(b, extra) {
        if (!b.title && !b.badge && !extra) return '';
        return '<div class="sg-block-head">' +
          (b.title ? '<h3>' + esc(b.title) + '</h3>' : '') +
          (b.badge ? '<span class="' + sgSrcClass(b.badge) + '">' + esc(b.badge) + '</span>' : '') +
          (extra || '') +
        '</div>';
      }

      function sgTable(b) {
        var head = (b.head || []).map(function (h) { return '<th scope="col">' + sgFmt(h) + '</th>'; }).join('');
        var rows = (b.rows || []).map(function (r) {
          return '<tr>' + r.map(function (c, i) {
            return i === 0 ? '<th scope="row">' + sgFmt(c) + '</th>' : '<td>' + sgFmt(c) + '</td>';
          }).join('') + '</tr>';
        }).join('');
        var wide = (b.head || []).length >= 4 ? '<span class="sg-side">좌우로 →</span>' : '';
        return '<div class="sg-block">' + sgBlockHead(b, wide) +
          '<div class="sg-scroll"><table class="sg-tbl"><thead><tr>' + head + '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
          (b.note ? '<p class="sg-note">' + sgFmt(b.note) + '</p>' : '') +
        '</div>';
      }

      function sgCards(b) {
        var cards = (b.items || []).map(function (c) {
          return '<article class="sg-card"><h4>' + esc(c.h) +
            (c.tag ? '<span class="' + sgSrcClass(c.tag) + '">' + esc(c.tag) + '</span>' : '') +
            '</h4><p>' + sgFmt(c.p) + '</p></article>';
        }).join('');
        return '<div class="sg-block">' + sgBlockHead(b) + '<div class="sg-cards">' + cards + '</div>' +
          (b.note ? '<p class="sg-note">' + sgFmt(b.note) + '</p>' : '') + '</div>';
      }

      function sgFlow(b) {
        var rows = (b.items || []).map(function (x) {
          return '<div class="sg-row"><dt>' + esc(x[0]) + '</dt><dd>' + sgFmt(x[1]) + '</dd></div>';
        }).join('');
        return '<div class="sg-block">' + sgBlockHead(b) + '<dl class="sg-flow">' + rows + '</dl>' +
          (b.note ? '<p class="sg-note">' + sgFmt(b.note) + '</p>' : '') + '</div>';
      }

      function sgList(b) {
        var items = (b.items || []).map(function (x) { return '<li>' + sgFmt(x) + '</li>'; }).join('');
        return '<div class="sg-block">' + sgBlockHead(b) + '<ul class="sg-list">' + items + '</ul>' +
          (b.note ? '<p class="sg-note">' + sgFmt(b.note) + '</p>' : '') + '</div>';
      }

      function sgMatch(b) {
        var rows = (b.items || []).map(function (x) {
          return '<div class="sg-mrow"><span class="sg-q">' + esc(x[0]) + '</span><span class="sg-a">' + esc(x[1]) + '</span></div>';
        }).join('');
        return '<div class="sg-block">' + sgBlockHead(b) +
          '<div class="sg-bar"><span>키워드 ' + (b.items || []).length + '개 · 답을 가리고 스스로 답해 보세요</span>' +
            '<button class="sg-blur-btn' + (SG_STATE.blur ? ' on' : '') + '" id="sgBlurToggle" type="button" aria-pressed="' + (SG_STATE.blur ? 'true' : 'false') + '">' + (SG_STATE.blur ? '답 보이기' : '답 가리기') + '</button></div>' +
          '<div class="sg-match' + (SG_STATE.blur ? ' blurring' : '') + '" id="sgMatch">' + rows + '</div>' +
          (b.note ? '<p class="sg-note">' + sgFmt(b.note) + '</p>' : '') + '</div>';
      }

      function sgTraps(b) {
        var cards = (b.items || []).map(function (tr, i) {
          return '<article class="sg-trap">' +
            '<div class="sg-trap-head"><span>' + pad2(i + 1) + '</span><b>' + esc(tr.k) + '</b></div>' +
            '<div class="sg-tl ok"><span class="mk">O</span><p>' + sgFmt(tr.ok) + '</p></div>' +
            '<div class="sg-tl no"><span class="mk">X</span><p>' + sgFmt(tr.no) + '</p></div>' +
          '</article>';
        }).join('');
        return '<div class="sg-block">' + sgBlockHead(b) + '<div class="sg-traps">' + cards + '</div></div>';
      }

      function sgRenderBlock(b) {
        if (b.t === 'table') return sgTable(b);
        if (b.t === 'cards') return sgCards(b);
        if (b.t === 'flow') return sgFlow(b);
        if (b.t === 'list') return sgList(b);
        if (b.t === 'match') return sgMatch(b);
        if (b.t === 'traps') return sgTraps(b);
        return '';
      }

      function renderSgSub() {
        var el = $('#tlSub');
        if (!el) return;
        var d = sgData();
        el.innerHTML = d.panels.map(function (p) {
          var on = SG_STATE.panel === p.id;
          return '<button class="tl-pill' + (on ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-sgp="' + p.id + '">' + esc(p.label) + '</button>';
        }).join('');
      }

      function renderSocGuide() {
        var d = sgData();
        var body = $('#tlBody');
        if (!d || !body) return;
        var ids = d.panels.map(function (p) { return p.id; });
        if (ids.indexOf(SG_STATE.panel) === -1) SG_STATE.panel = ids[0];
        renderSgSub();
        var blocks = d.body[SG_STATE.panel] || [];
        body.innerHTML = blocks.map(sgRenderBlock).join('') +
          '<p class="tl-note">출처: 통합사회 2C 학습지 Ⅱ·Ⅲ·Ⅴ 프린트 19장과 2025 우리 학교 통합사회2 기말 기출 — ‘교과서’ 표시만 교과서 보충.</p>';
      }

      /* 연표/정리 탭 이름·헤더·홈 카드를 현재 과목에 맞춤 */
      function syncGuideChrome() {
        var soc = currentSubject() === 'soc';
        var m = (soc && sgData()) ? sgData().meta : null;
        var tab = null;
        $$('.tab').forEach(function (b) { if (b.getAttribute('data-tab') === 'timeline') tab = b; });
        if (tab) tab.textContent = m ? '정리' : '연표';
        function put(sel, txt) { var el = $(sel); if (el) el.textContent = txt; }
        put('#tlKicker', m ? m.kicker : 'KOREAN HISTORY Ⅱ · CHRONOLOGY');
        put('#tlTitle', m ? m.title : '핵심 연표');
        put('#tlDesc', m ? m.desc : '한국사2 전용 · 마스터 연표 · 주제별 흐름 · 사료 매칭 · 함정');
        put('#tlRange', m ? m.range : '1945–2018');
        put('#tlCtaTitle', m ? m.ctaTitle : '핵심 연표');
        put('#tlCtaSub', m ? m.ctaSub : '1948~2018 · 33개 사건 한눈에');
        var view = $('#viewTimeline');
        if (view) view.setAttribute('aria-label', m ? m.title : '핵심 연표');
      }

      /* ---------------- 탭 ---------------- */
      function switchTab(tab) {
        quiz.active = false;
        closeFeedback(true);
        currentTab = tab;
        $$('.tab').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === tab); });
        $('#viewHome').hidden = tab !== 'practice';
        $('#viewConcepts').hidden = tab !== 'concepts';
        $('#viewTimeline').hidden = tab !== 'timeline';
        $('#viewWrong').hidden = tab !== 'wrong';
        $('#viewQuiz').hidden = true;
        setQuizChrome(false);
        if (tab === 'practice') renderHome();
        if (tab === 'concepts') renderConcepts();
        if (tab === 'timeline') renderTimeline();
        if (tab === 'wrong') renderWrong();
        window.scrollTo(0, 0);
      }

      function setQuizChrome(on) {
        var tb = $('#topbar');
        if (tb) tb.classList.toggle('quiz-on', !!on);
      }

      /* ---------------- 퀴즈 세션 ---------------- */
      function shuffle(arr) {
        for (var i = arr.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        }
        return arr;
      }

      function pickSession(pool, n, unsolvedFirst) {
        var arr = shuffle(pool.slice());
        if (!unsolvedFirst) return arr.slice(0, n);
        var ids = getSolvedIds();
        var seen = {};
        for (var i = 0; i < ids.length; i++) seen[ids[i]] = 1;
        var un = arr.filter(function (q) { return !seen[q.id]; });
        var so = arr.filter(function (q) { return seen[q.id]; });
        return un.concat(so).slice(0, n);
      }

      /* 실전 모의고사 — 범위의 주제를 고루 섞고, 사료·보기·연도/사실형과 안 푼 문제를 먼저 */
      function pickExam(pool, n) {
        var solved = {};
        var ids = getSolvedIds();
        for (var i = 0; i < ids.length; i++) solved[ids[i]] = 1;

        function rank(q) {
          var tag = String(q.tag || '');
          var style = (tag.indexOf('사료') >= 0 || tag.indexOf('보기') >= 0 ||
            tag.indexOf('연도') >= 0 || tag.indexOf('사실') >= 0 ||
            tag.indexOf('시기') >= 0 || tag.indexOf('자료') >= 0) ? 0 : 1;
          return (solved[q.id] ? 2 : 0) + style;
        }

        var byTopic = {}, order = [];
        pool.forEach(function (q) {
          var k = q.topic || 'etc';
          if (!byTopic[k]) { byTopic[k] = []; order.push(k); }
          byTopic[k].push(q);
        });

        function build(list) {
          var core = shuffle(list.filter(function (q) { return q.type !== 'ox'; }));
          var ox = shuffle(list.filter(function (q) { return q.type === 'ox'; }));
          core.sort(function (a, b) { return rank(a) - rank(b); });
          ox.sort(function (a, b) { return rank(a) - rank(b); });
          return core.concat(ox);
        }

        var buckets = order.map(function (k) { return build(byTopic[k]); });
        var picked = [], round = 0, added = true;
        while (picked.length < n && added) {
          added = false;
          for (var b = 0; b < buckets.length && picked.length < n; b++) {
            if (round < buckets[b].length) { picked.push(buckets[b][round]); added = true; }
          }
          round++;
        }
        return picked.slice(0, n);
      }

      function startQuiz(mode) {
        if (mode === 'concept') { switchTab('concepts'); return; }
        if (mode === 'wrong' && Object.keys(getWrongMap()).length === 0) {
          showToast('아직 오답이 없어요');
          return;
        }
        var set = getActiveSet();
        var pool = poolFor(mode);
        if (!pool.length) { showToast('이 범위에는 문제가 없어요'); return; }

        var n = sessionSize(mode);
        var picked;
        if (mode === 'exam') picked = pickExam(pool, n);
        else if (mode === 'wrong') picked = pickSession(pool, n, false);
        else picked = pickSession(pool, n, true);

        quiz = {
          active: true,
          queue: picked.map(function (q) {
            var copy = {};
            for (var k in q) { if (Object.prototype.hasOwnProperty.call(q, k)) copy[k] = q[k]; }
            copy.setTitle = q.setTitle || set.title;
            return copy;
          }),
          index: 0,
          correct: 0,
          mode: mode,
          misses: [],
          answered: [],
          setTitle: mode === 'wrong' ? '오답 노트' : set.title,
          xp: 0,
          levelAtStart: xpInfo().level
        };

        lastMode = mode;
        rawSet('quiz_last_mode', mode);

        closeSheet();
        closeFeedback(true);
        $('#viewHome').hidden = true;
        $('#viewConcepts').hidden = true;
        $('#viewTimeline').hidden = true;
        $('#viewWrong').hidden = true;
        $('#viewQuiz').hidden = false;
        setQuizChrome(true);
        renderQuestion();
      }

      function exitQuiz() {
        quiz.active = false;
        closeFeedback(true);
        setQuizChrome(false);
        switchTab('practice');
      }

      function renderQuestion() {
        var q = quiz.queue[quiz.index];
        if (!q) { renderResult(); return; }
        pendingFeedback = null;
        $('#quizBody').hidden = false;
        $('#quizResult').hidden = true;
        $('#quizTop').hidden = false;
        $('#omrStrip').hidden = false;
        $('#quizIndexNum').textContent = String(quiz.index + 1);
        $('#quizTotalNum').textContent = String(quiz.queue.length);
        $('#quizModeLabel').textContent = MODE_NAME[quiz.mode] || '퀴즈';
        $('#quizSetName').textContent = quiz.setTitle;

        renderOmr();
        $('#quizBody').innerHTML = q.type === 'ox' ? oxHtml(q) : mcqHtml(q);
        bindQuestion(q);
        closeFeedback(true);
        window.scrollTo(0, 0);
      }

      function renderOmr() {
        var html = '';
        for (var i = 0; i < quiz.queue.length; i++) {
          var a = quiz.answered[i];
          var cls = a ? (a.correct ? 'correct' : 'wrong') : (i === quiz.index ? 'current' : '');
          html += '<i class="' + cls + '"></i>';
        }
        var strip = $('#omrStrip');
        strip.innerHTML = html;
        strip.setAttribute('aria-label', (quiz.index + 1) + ' / ' + quiz.queue.length);
      }

      function chipLabel(q) {
        var parts = String(q.tag || '').split('·').map(function (s) { return s.trim(); }).filter(Boolean);
        var last = parts[parts.length - 1] || '';
        if (parts.length > 1) return last;
        var m = last.match(/^(주제\s*\d+(?:\.\d+)?)/);
        if (m) return m[1];
        if (q.type === 'ox') return 'OX';
        if (q.type === 'blank') return '빈칸';
        return '객관식';
      }

      function paperHtml(q) {
        if (!q.passage) return '';
        return '<div class="paper">' +
          '<span class="paper-tag mono">' + (q.source ? '자료' : '제시문') + '</span>' +
          '<p class="paper-text">' + esc(q.passage) + '</p>' +
          (q.source ? '<div class="paper-cite">— ' + esc(q.source) + '</div>' : '') +
        '</div>';
      }

      function boxHtml(q) {
        if (!q.box || !q.box.length) return '';
        return '<div class="boxlist"><span class="box-tag mono">보기</span>' +
          q.box.map(function (line) { return '<p>' + esc(line) + '</p>'; }).join('') +
        '</div>';
      }

      function stemHtml(q) {
        var s = esc(q.stem || '');
        return s.replace(/\[\s*\]/g, '<span class="blank-slot" id="blankSlot">?</span>');
      }

      function mcqHtml(q) {
        var choices = q.choices || [];
        return '<article class="qcard">' +
          '<div class="qcard-head"><span class="chip">' + esc(chipLabel(q)) + '</span><span class="qno mono">Q.' + pad2(quiz.index + 1) + '</span></div>' +
          paperHtml(q) +
          '<p class="stem">' + stemHtml(q) + '</p>' +
          boxHtml(q) +
        '</article>' +
        '<div class="choices" id="choiceList" role="group" aria-label="선택지">' +
          choices.map(function (c, i) {
            return '<button class="choice" type="button" data-i="' + i + '">' +
              '<span class="bubble">' + (i + 1) + '</span>' +
              '<span class="choice-text">' + esc(c) + '</span>' +
            '</button>';
          }).join('') +
        '</div>';
      }

      function oxHtml(q) {
        return '<article class="ox-card" id="oxCard">' +
          '<div class="qcard-head"><span class="chip">' + esc(chipLabel(q)) + '</span><span class="qno mono">Q.' + pad2(quiz.index + 1) + '</span></div>' +
          '<p class="stem">' + esc(q.stem || '') + '</p>' +
          '<div class="ox-tip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/></svg>카드를 좌우로 밀어도 넘어가요</div>' +
        '</article>' +
        '<div class="ox-grid">' +
          '<button class="ox-btn" type="button" data-ox="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg><b>틀림 · X</b></button>' +
          '<button class="ox-btn" type="button" data-ox="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="8"/></svg><b>맞음 · O</b></button>' +
        '</div>';
      }

      function bindQuestion(q) {
        if (q.type === 'ox') {
          $$('#quizBody .ox-btn').forEach(function (btn) {
            btn.addEventListener('click', function () { answerOx(q, btn.getAttribute('data-ox') === 'true'); });
          });
          var card = $('#oxCard');
          if (card) {
            var startX = 0, dx = 0, tracking = false;
            card.addEventListener('touchstart', function (e) {
              if (quiz.answered[quiz.index]) return;
              tracking = true; startX = e.touches[0].clientX; dx = 0;
            }, { passive: true });
            card.addEventListener('touchmove', function (e) {
              if (!tracking) return;
              dx = e.touches[0].clientX - startX;
              card.style.transform = 'translateX(' + (dx * 0.35) + 'px) rotate(' + (dx * 0.02) + 'deg)';
            }, { passive: true });
            card.addEventListener('touchend', function () {
              if (!tracking) return;
              tracking = false;
              card.style.transform = '';
              if (dx > 70) answerOx(q, true);
              else if (dx < -70) answerOx(q, false);
            });
          }
        } else {
          $$('#choiceList .choice').forEach(function (btn) {
            btn.addEventListener('click', function () { answerMcq(q, parseInt(btn.getAttribute('data-i'), 10)); });
          });
        }
      }

      function fillBlank(q) {
        var slot = $('#blankSlot');
        if (!slot) return;
        var txt = q.choices && q.choices[q.answer] !== undefined ? q.choices[q.answer] : '';
        if (txt) { slot.textContent = txt; slot.classList.add('filled'); }
      }

      function answerMcq(q, idx) {
        if (quiz.answered[quiz.index]) return;
        if (isNaN(idx) || idx < 0 || idx >= (q.choices || []).length) return;
        var ok = idx === q.answer;
        var buttons = $$('#choiceList .choice');
        buttons.forEach(function (b, i) {
          b.disabled = true;
          b.classList.add('dim');
          if (i === q.answer) b.classList.remove('dim'), b.classList.add('correct');
          if (i === idx && !ok) { b.classList.remove('dim'); b.classList.add('wrong'); }
        });
        fillBlank(q);
        recordAnswer(q, ok, idx);
        showFeedback(q, ok);
      }

      function answerOx(q, picked) {
        if (quiz.answered[quiz.index]) return;
        var ok = picked === Boolean(q.oxAnswer);
        $$('#quizBody .ox-btn').forEach(function (b) {
          var val = b.getAttribute('data-ox') === 'true';
          b.classList.add('dim');
          if (val === Boolean(q.oxAnswer)) { b.classList.remove('dim'); b.classList.add('correct'); }
          if (val === picked && !ok) { b.classList.remove('dim'); b.classList.add('wrong'); }
          b.disabled = true;
        });
        var card = $('#oxCard');
        if (card) {
          card.style.borderColor = ok ? 'var(--jade)' : 'var(--seal)';
          card.style.background = ok ? 'var(--jade-soft)' : 'var(--seal-soft)';
        }
        recordAnswer(q, ok, picked);
        showFeedback(q, ok);
      }

      function recordAnswer(q, ok, picked) {
        if (quiz.answered[quiz.index]) return;
        quiz.answered[quiz.index] = { correct: ok, picked: picked };
        if (ok) quiz.correct++;
        else quiz.misses.push({ q: q, i: quiz.index });
        markSolved(q.id);
        if (quiz.answered.filter(Boolean).length === 1) updateStreak();

        var map = getWrongMap();
        if (ok) {
          if (quiz.mode === 'wrong' && map[q.id]) {
            delete map[q.id];
            saveWrongMap(map);
          }
        } else {
          var copy = {};
          for (var k in q) { if (Object.prototype.hasOwnProperty.call(q, k)) copy[k] = q[k]; }
          copy.setTitle = q.setTitle || quiz.setTitle;
          map[q.id] = copy;
          saveWrongMap(map);
        }
        recordStats(ok);
        recordTopicStat(q.topic, ok);
        var xpGain = addXp(ok ? XP_RULES.correct : XP_RULES.attempt);
        quiz.xp = (quiz.xp || 0) + xpGain.gained;
        quiz.lastXp = xpGain.gained;
        if (xpGain.leveled) {
          quiz.levelUp = xpGain.after;
          celebrateLevel(xpGain.after);
        }
        renderXpPanel();
        renderOmr();
        renderWrongBadge();
      }

      function showFeedback(q, ok) {
        var praise = ['좋아요, 그대로 가요.', '정확해요.', '근거까지 잡혔어요.', '한 끗 더 올랐어요.', '이런 게 실력이에요.'];
        var seed = 0;
        String(q.id || '').split('').forEach(function (ch) { seed = (seed + ch.charCodeAt(0)) % 997; });

        var stamp = $('#fbStamp');
        stamp.className = 'stamp ' + (ok ? 'correct' : 'wrong');
        stamp.textContent = ok ? '정답' : '오답';
        void stamp.offsetWidth;

        $('#fbAnswerK').textContent = 'ANSWER';
        var ans;
        if (q.type === 'ox') {
          ans = '정답은 ' + (q.oxAnswer ? 'O (맞음)' : 'X (틀림)');
        } else {
          var t = q.choices && q.choices[q.answer] !== undefined ? q.choices[q.answer] : '';
          ans = '정답 ' + ((q.answer || 0) + 1) + '번';
          if (t && t.length <= 44) ans += ' · ' + t;
        }
        $('#fbAnswer').textContent = ans;
        $('#fbNote').textContent = ok
          ? (quiz.mode === 'wrong' && getWrongMap()[q.id] === undefined ? '오답 노트에서 정리됐어요.' : praise[seed % praise.length])
          : '아쉬워요 — 오답 노트에 담아 뒀어요.';
        $('#fbNote').style.color = ok ? 'var(--jade)' : 'var(--sub)';
        if (quiz.lastXp) {
          $('#fbNote').textContent += ' · +' + quiz.lastXp + ' XP';
        }
        $('#fbExp').textContent = q.explanation || '해설이 준비되어 있지 않습니다.';
        var ptEl = $('#fbPoint');
        if (ptEl) {
          if (q.point) {
            ptEl.hidden = false;
            ptEl.innerHTML = '<span class="k mono">POINT</span><b>' + esc(q.point) + '</b>';
          } else {
            ptEl.hidden = true;
            ptEl.innerHTML = '';
          }
        }
        $('#fbNextBtn').textContent = quiz.index + 1 >= quiz.queue.length ? '채점하기' : '다음 문제';

        pendingFeedback = q;
        $('#feedback').classList.add('open');
        $('#fbDim').hidden = false;
        requestAnimationFrame(function () { $('#fbDim').classList.add('show'); });
      }

      function closeFeedback(immediate) {
        var fb = $('#feedback');
        if (fb) fb.classList.remove('open');
        var ptEl = $('#fbPoint');
        if (ptEl) { ptEl.hidden = true; ptEl.innerHTML = ''; }
        var dim = $('#fbDim');
        if (dim) {
          dim.classList.remove('show');
          if (immediate) dim.hidden = true;
          else setTimeout(function () { if (!fb.classList.contains('open')) dim.hidden = true; }, 320);
        }
        pendingFeedback = null;
      }

      function nextQuestion() {
        if (!quiz.answered[quiz.index]) return;
        if (quiz.index + 1 >= quiz.queue.length) {
          closeFeedback(true);
          renderResult();
          return;
        }
        quiz.index++;
        renderQuestion();
      }

      /* ---------------- 결과 ---------------- */
      function renderResult() {
        quiz.active = false;
        setQuizChrome(false);
        updateStreak();
        var total = quiz.queue.length;
        var correct = quiz.correct;
        var pct = total ? Math.round((correct / total) * 100) : 0;
        var st = streakInfo();
        var C = 2 * Math.PI * 76;

        $('#quizBody').hidden = true;
        $('#quizResult').hidden = false;
        $('#quizTop').hidden = true;
        $('#quizIndexNum').textContent = String(total);
        $('#quizTotalNum').textContent = String(total);

        var bonus = 0;
        var bonusLines = [];
        if (total > 0) {
          bonus += XP_RULES.session;
          bonusLines.push('완주 +' + XP_RULES.session);
          if (pct >= 90) { bonus += XP_RULES.highAcc; bonusLines.push('정답률 90% 이상 +' + XP_RULES.highAcc); }
          if (pct === 100) { bonus += XP_RULES.perfect; bonusLines.push('만점 +' + XP_RULES.perfect); }
        }
        var bonusRes = addXp(bonus);
        var sessionXp = (quiz.xp || 0) + bonusRes.gained;
        var xpNow = bonusRes.after;
        var didLevelUp = xpNow.level > (quiz.levelAtStart || xpNow.level);
        var mood = pct >= 90 ? 'star' : pct >= 55 ? 'happy' : 'sad';
        var misses = quiz.misses.slice(0, 5);

        var topicCount = {};
        for (var mi = 0; mi < quiz.misses.length; mi++) {
          var tid = quiz.misses[mi].q.topic;
          if (tid) topicCount[tid] = (topicCount[tid] || 0) + 1;
        }
        var topTopics = Object.keys(topicCount).map(function (k) { return { id: k, n: topicCount[k] }; })
          .sort(function (a, b) { return b.n - a.n; }).slice(0, 2);
        var topicLine = topTopics.map(function (t) {
          var topic = null;
          if (typeof KH2 !== 'undefined' && KH2.topics) {
            for (var ti2 = 0; ti2 < KH2.topics.length; ti2++) if (KH2.topics[ti2].id === t.id) topic = KH2.topics[ti2];
          }
          return (topic ? (topic.label || ('주제' + topic.no)) : t.id) + ' ' + t.n + '문제';
        }).join(' / ');

        $('#quizResult').innerHTML = '<div class="result">' +
          '<div class="result-card">' +
            '<span class="kicker mono">SESSION COMPLETE</span>' +
            '<h1>채점 완료<span style="color:var(--seal)">.</span></h1>' +
            '<p class="result-sub">' + esc(MODE_NAME[quiz.mode] || '퀴즈') + ' · ' + esc(quiz.setTitle) + '</p>' +
            '<div class="ring-wrap">' +
              '<div class="ring">' +
                '<svg viewBox="0 0 176 176" aria-hidden="true">' +
                  '<defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9b6f2"/><stop offset="1" stop-color="#e15b4f"/></linearGradient></defs>' +
                  '<circle class="track" cx="88" cy="88" r="76"/>' +
                  '<circle class="val" id="ringVal" cx="88" cy="88" r="76" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + C.toFixed(1) + '"/>' +
                '</svg>' +
                '<div class="ring-center"><b>' + correct + '<small>/' + total + '</small></b><em>정답률 ' + pct + '%</em></div>' +
              '</div>' +
              mascot(mood) +
            '</div>' +
            '<div class="result-stats">' +
              '<span>정답 <b>' + correct + '</b></span>' +
              '<span>오답 <b>' + (total - correct) + '</b></span>' +
              '<span>연속 <b>' + st.n + '</b>일</span>' +
            '</div>' +
          '</div>' +
          '<div class="result-xp">' +
            '<div class="rxp-head"><span class="kicker mono">XP GAINED</span>' +
              '<b>+' + nf(sessionXp) + '<small>XP</small></b></div>' +
            '<div class="xp-bar"><i style="width:' + xpNow.pct + '%"></i></div>' +
            '<div class="rxp-lv"><span class="xp-lv">LV.' + xpNow.level + '</span>' +
              '<span>' + esc(xpNow.title) + '</span>' +
              '<span class="xp-amount">' + nf(xpNow.into) + ' / ' + nf(xpNow.need) + ' XP</span></div>' +
            '<p class="rxp-lines">' + esc(bonusLines.join(' · ') || '문제마다 정답 +10, 도전 +3 XP') + '</p>' +
            (didLevelUp ? '<div class="lvlup-badge">🎖 LV.' + xpNow.level + ' 달성 · ' + esc(xpNow.title) + '</div>' : '') +
          '</div>' +
          '<div class="result-actions">' +
            (quiz.misses.length ? '<button class="btn primary" id="retryWrongBtn">오답만 다시 풀기</button>' : '') +
            '<button class="btn ' + (quiz.misses.length ? 'ghost' : 'primary') + '" id="anotherBtn">' + (quiz.mode === 'exam' ? '모의고사 한 세트 더' : '같은 모드 한 세트 더') + '</button>' +
            '<button class="btn ghost" id="homeBtn">홈으로</button>' +
          '</div>' +
          (misses.length ? '<div class="miss-card"><h3>MISSED · ' + quiz.misses.length + '</h3>' +
            (topicLine ? '<p class="miss-topics">가장 많이 틀린 주제 · ' + esc(topicLine) + '</p>' : '') +
            misses.map(function (m) {
              return '<div class="miss"><span class="no">Q.' + pad2(m.i + 1) + '</span>' +
                '<p>' + esc(m.q.stem || '') + '</p>' +
                '<b>' + esc(m.q.type === 'ox' ? (m.q.oxAnswer ? 'O' : 'X') : ((m.q.answer || 0) + 1) + '번') + '</b></div>';
            }).join('') +
            (quiz.misses.length > misses.length ? '<p style="font-size:10px;color:var(--muted);margin:6px 0 0;">외 ' + (quiz.misses.length - misses.length) + '문제는 오답 노트에서 볼 수 있어요.</p>' : '') +
          '</div>' : '') +
          '<p class="result-tip">틀린 문제는 오답 노트에 자동으로 모여요. 개념 탭에서 정리한 뒤 다시 풀어 보세요.</p>' +
        '</div>';

        renderOmr();
        var ring = $('#ringVal');
        if (ring) {
          requestAnimationFrame(function () {
            ring.style.strokeDashoffset = (C * (1 - pct / 100)).toFixed(1);
          });
        }
        var retry = $('#retryWrongBtn');
        if (retry) retry.addEventListener('click', function () { startQuiz('wrong'); });
        $('#anotherBtn').addEventListener('click', function () { startQuiz(quiz.mode); });
        $('#homeBtn').addEventListener('click', function () { exitQuiz(); });
        window.scrollTo(0, 0);
      }

      /* ---------------- 토스트 ---------------- */
      var toastTimer = null;
      function showToast(msg, action) {
        var t = $('#toast');
        $('#toastMsg').textContent = msg;
        var btn = $('#toastAction');
        if (action && action.run) {
          btn.hidden = false;
          btn.textContent = action.label || '되돌리기';
          btn.onclick = function () {
            action.run();
            hideToast();
          };
        } else {
          btn.hidden = true;
          btn.onclick = null;
        }
        t.hidden = false;
        requestAnimationFrame(function () { t.classList.add('show'); });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(hideToast, action ? 5200 : 2400);
      }
      function hideToast() {
        var t = $('#toast');
        t.classList.remove('show');
        clearTimeout(toastTimer);
        setTimeout(function () { if (!t.classList.contains('show')) t.hidden = true; }, 240);
      }

      /* ---------------- 테마 ---------------- */
      function resolvedTheme() {
        var saved = rawGet('quiz_theme', null);
        if (saved === 'light' || saved === 'dark') return saved;
        try { return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; } catch (e) { return 'dark'; }
      }
      function applyTheme() {
        var saved = rawGet('quiz_theme', null);
        if (saved === 'light' || saved === 'dark') document.documentElement.setAttribute('data-theme', saved);
        else document.documentElement.removeAttribute('data-theme');
        var t = resolvedTheme();
        document.documentElement.setAttribute('data-res', t);
        var meta = $('#themeColorMeta');
        if (meta) meta.setAttribute('content', t === 'dark' ? '#0d0f14' : '#f2eee5');
        var lab = $('#themeLabel');
        if (lab) lab.textContent = t === 'dark' ? '다크 모드' : '라이트 모드';
      }
      function toggleTheme() {
        var next = resolvedTheme() === 'dark' ? 'light' : 'dark';
        rawSet('quiz_theme', next);
        applyTheme();
      }

      /* ---------------- 이벤트 ---------------- */
      $$('.tab').forEach(function (btn) {
        btn.addEventListener('click', function () { switchTab(btn.getAttribute('data-tab')); });
      });
      $('#themeBtn').addEventListener('click', toggleTheme);
      $('#themeBtnSide').addEventListener('click', toggleTheme);

      $('#startBtn').addEventListener('click', function () {
        var mode = lastMode;
        if (mode === 'wrong' && Object.keys(getWrongMap()).length === 0) mode = 'mcq';
        startQuiz(mode);
      });

      $('#weakSection').addEventListener('click', function (e) {
        var row = e.target.closest ? e.target.closest('[data-set]') : null;
        if (row) selectSet(row.getAttribute('data-set'));
      });

      $('#modeGrid').addEventListener('click', function (e) {
        var card = e.target.closest ? e.target.closest('[data-mode]') : null;
        if (!card || card.disabled) return;
        startQuiz(card.getAttribute('data-mode'));
      });

      $('#heroScopeBtn').addEventListener('click', openSheet);
      $('#sideSheetBtn').addEventListener('click', openSheet);
      $('#sheetCloseBtn').addEventListener('click', closeSheet);
      $('#backdrop').addEventListener('click', closeSheet);

      $('#setSearch').addEventListener('input', function (e) {
        setQuery = e.target.value;
        renderSetList($('#setListSheet'), { query: setQuery, subject: sheetSubject });
      });
      $('#setListSheet').addEventListener('click', function (e) {
        var item = e.target.closest ? e.target.closest('.set-item') : null;
        if (item) selectSet(item.getAttribute('data-id'));
      });
      $('#setListSide').addEventListener('click', function (e) {
        var item = e.target.closest ? e.target.closest('.set-item') : null;
        if (item) selectSet(item.getAttribute('data-id'));
      });

      ['subjBarHome', 'subjBarSide', 'subjBarSheet'].forEach(function (barId) {
        var bar = $('#' + barId);
        if (!bar) return;
        bar.addEventListener('click', function (e) {
          var btn = e.target.closest ? e.target.closest('[data-subj]') : null;
          if (!btn) return;
          var val = btn.getAttribute('data-subj');
          if (barId === 'subjBarSheet') {
            sheetSubject = val === 'all' ? null : val;
            renderSubjectBars();
            renderSetList($('#setListSheet'), { query: setQuery, subject: sheetSubject });
            return;
          }
          switchSubject(val);
        });
      });

      $('#conceptSearch').addEventListener('input', function (e) {
        conceptQuery = e.target.value;
        renderConcepts();
      });
      $('#conceptList').addEventListener('click', function (e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var btn = t.closest('.note-more');
        if (btn) {
          var body = btn.parentNode.querySelector('.note-body');
          if (!body) return;
          var expanded = body.classList.toggle('clamp') === false;
          btn.textContent = expanded ? '접기' : '펼치기';
          return;
        }
        var tok = t.closest('.cv');
        if (tok) { veilToggle(tok); return; }
        var veiled = t.closest('.veiled');
        if (veiled) { veilToggle(veiled); return; }
      });
      $('#conceptList').addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
        var t = e.target;
        if (!t || !t.closest) return;
        var tok = t.closest('.cv') || t.closest('.veiled');
        if (!tok) return;
        if (e.preventDefault) e.preventDefault();
        veilToggle(tok);
      });
      (function () {
        var veilBox = $('#conceptVeil');
        if (!veilBox) return;
        veilBox.addEventListener('click', function (e) {
          var t = e.target;
          if (!t || !t.closest) return;
          var chip = t.closest('[data-veil]');
          if (chip) { setVeilMode(chip.getAttribute('data-veil')); return; }
          if (t.closest('#conceptVeilReset')) veilResetAll();
        });
      })();
      $('#conceptUnits').addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-cunit]') : null;
        if (!btn) return;
        conceptUnit = btn.getAttribute('data-cunit');
        renderConcepts();
      });

      $('#wrongSearch').addEventListener('input', function (e) {
        wrongQuery = e.target.value;
        renderWrong();
      });
      $('#wrongList').addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.resolve-btn') : null;
        if (btn) resolveWrong(btn.getAttribute('data-id'));
      });
      $('#startWrongBtn').addEventListener('click', function () { startQuiz('wrong'); });

      $('#exitQuizBtn').addEventListener('click', exitQuiz);
      $('#fbNextBtn').addEventListener('click', nextQuestion);

      $('#homeFootBtn').addEventListener('click', function () { switchTab('wrong'); });

      /* 연표 */
      var tlCta = $('#tlCtaBtn');
      if (tlCta) tlCta.addEventListener('click', function () { switchTab('timeline'); });

      var tlView = $('#viewTimeline');
      if (tlView) {
        tlView.addEventListener('click', function (e) {
          var near = e.target && e.target.closest ? e.target : null;
          var panelBtn = near ? near.closest('[data-tl]') : null;
          if (panelBtn) {
            tlState.panel = panelBtn.getAttribute('data-tl');
            renderTimeline();
            window.scrollTo(0, 0);
            return;
          }
          var sgPanel = near ? near.closest('[data-sgp]') : null;
          if (sgPanel) {
            SG_STATE.panel = sgPanel.getAttribute('data-sgp');
            renderSocGuide();
            window.scrollTo(0, 0);
            return;
          }
          var sgToggle = near ? near.closest('#sgBlurToggle') : null;
          if (sgToggle) {
            SG_STATE.blur = !SG_STATE.blur;
            sgToggle.classList.toggle('on', SG_STATE.blur);
            sgToggle.setAttribute('aria-pressed', SG_STATE.blur ? 'true' : 'false');
            sgToggle.textContent = SG_STATE.blur ? '답 보이기' : '답 가리기';
            var box = $('#sgMatch');
            if (box) box.classList.toggle('blurring', SG_STATE.blur);
            return;
          }
          var sgAns = near ? near.closest('.sg-a') : null;
          if (sgAns && SG_STATE.blur) { sgAns.classList.toggle('reveal'); return; }
          var govBtn = near ? near.closest('[data-tlgov]') : null;
          if (govBtn) {
            tlState.gov = govBtn.getAttribute('data-tlgov');
            $$('#tlGovBar [data-tlgov]').forEach(function (b) {
              b.classList.toggle('active', b.getAttribute('data-tlgov') === tlState.gov);
            });
            renderTlList();
            return;
          }
          var toggle = near ? near.closest('#tlGovToggle') : null;
          if (toggle) {
            tlState.blur = !tlState.blur;
            toggle.classList.toggle('on', tlState.blur);
            toggle.setAttribute('aria-pressed', tlState.blur ? 'true' : 'false');
            var list = $('#tlList');
            if (list) list.classList.toggle('blurring', tlState.blur);
            return;
          }
          var tag = near ? near.closest('.tl-govtag') : null;
          if (tag && tlState.blur) { tag.classList.toggle('reveal'); return; }
        });
        tlView.addEventListener('input', function (e) {
          var id = e.target && e.target.id;
          if (id === 'tlSearch') { tlState.q = e.target.value; renderTlList(); }
          else if (id === 'tlSrcSearch') { tlState.src = e.target.value; renderTlSrcList(); }
        });
      }
      var lvEl = $('#levelUp');
      if (lvEl) lvEl.addEventListener('click', hideLevelUp);

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          closeSheet();
          if (quiz.active && quiz.answered[quiz.index]) closeFeedback();
          return;
        }
        if (!quiz.active) return;
        var tag = e.target && e.target.tagName ? e.target.tagName : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return;
        if (e.metaKey || e.ctrlKey || e.altKey) return;

        var q = quiz.queue[quiz.index];
        if (!q) return;
        var answered = quiz.answered[quiz.index];
        if (!answered) {
          if (q.type === 'ox') {
            if (e.code === 'KeyO') { e.preventDefault(); answerOx(q, true); }
            else if (e.code === 'KeyX') { e.preventDefault(); answerOx(q, false); }
          } else {
            var n = parseInt(e.key, 10);
            if (!isNaN(n) && n >= 1 && n <= (q.choices || []).length) {
              e.preventDefault();
              answerMcq(q, n - 1);
            }
          }
        } else if (e.key === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          nextQuestion();
        }
      });

      document.addEventListener('visibilitychange', function () {
        if (document.hidden) closeSheet();
      });

      /* ---------------- 시작 ---------------- */
      applyTheme();
      updateSheetSub();
      renderHome();
      renderWrongBadge();
      switchTab('practice');
    })();
