/**
 * 콘텐츠 개발관리 시스템 — 핵심 엔진
 * 파일 이름 판별 · 진행 상태 계산 · 할 일 · 주간보고.
 * 구글 서버(Code.gs)와 시연판이 똑같은 이 코드를 함께 씁니다.
 */
var Core = (function () {
  'use strict';

  /* ───────── 기본 단계 (업무 순서 그대로, 차시마다 8개 폴더) ───────── */
  var DEFAULT_STAGES = [
    { key: 'src',   no: '01', name: '원고',       tag: '원고',       col: '원고',       aliases: '원고,자료,원고자료,교수원고,교수님원고',          review: '',         lead: 28, use: 'Y' },
    { key: 'plan',  no: '02', name: '디자인교안', tag: '디자인교안', col: '디자인교안', aliases: '디자인교안,교안,교안디자인,강의교안,디자인',        review: '교수',     lead: 23, use: 'Y' },
    { key: 'tpl',   no: '03', name: '영상템플릿', tag: '영상템플릿', col: '영상템플릿', aliases: '영상템플릿,템플릿',                                review: '교수',     lead: 19, use: 'Y' },
    { key: 'shoot', no: '04', name: '촬영',       tag: '촬영',       col: '촬영',       aliases: '촬영,촬영본,촬영원본',                             review: '',         lead: 14, use: 'Y' },
    { key: 'edit',  no: '05', name: '영상',       tag: '영상',       col: '영상',       aliases: '영상,편집,편집본,영상편집,종편,종편본,가편',        review: '교수',     lead: 9,  use: 'Y' },
    { key: 'book',  no: '06', name: '교재',       tag: '교재',       col: '교재',       aliases: '교재,인쇄교재,교재원고',                           review: '교수',     lead: 6,  use: 'Y' },
    { key: 'sub',   no: '07', name: '자막',       tag: '자막',       col: '자막',       aliases: '자막,SRT',                                         review: '',         lead: 3,  use: 'Y' },
    { key: 'qa',    no: '08', name: '검수',       tag: '검수',       col: '검수',       aliases: '검수,검수의견서,검수본',                           review: '주관기관', lead: 0,  use: 'Y' }
  ];
  var ROLES = ['관리자', '주관기관', '교수', '제작'];
  var S = { WAIT: 0, REVIEW: 1, FIX: 2, DONE: 3 };
  var PALETTE = ['#3D5AFE', '#12A97A', '#E99A00', '#1499AD', '#5B7B34', '#E2560F', '#7C4DDB', '#C2417C'];

  /* ───────── 날짜 (한국 시간 글자열 'YYYY-MM-DD HH:mm:ss') ───────── */
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function day(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function stamp(d) { return day(d) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); }
  function toDate(s) {
    var m = /^(\d{4})\D+(\d{1,2})\D+(\d{1,2})(?:\D+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/.exec(String(s || ''));
    return m ? new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : null;
  }
  function addDays(s, n) { var d = toDate(s); d.setDate(d.getDate() + n); return day(d); }
  function diffDays(a, b) { // b - a (일)
    var x = toDate(String(a).slice(0, 10)), y = toDate(String(b).slice(0, 10));
    return Math.round((y - x) / 864e5);
  }
  function monday(s) { var d = toDate(s); return addDays(s, -((d.getDay() + 6) % 7)); }

  /* ───────── 이름 다루기 ───────── */
  // 맥에서 올린 파일은 한글 자모가 풀려 있어 먼저 합친 뒤 비교합니다.
  function nfc(s) { return String(s == null ? '' : s).normalize('NFC'); }
  function squash(s) { return nfc(s).toLowerCase().replace(/[\s·・ㆍ‧\-_.,&()\[\]{}'"’“”:/\\+]/g, ''); }
  function fileKey(name) { return nfc(name).replace(/[\s·・ㆍ‧]/g, '').replace(/[\\/:*?"<>|_]/g, ''); }

  function splitExt(name) {
    var m = /^(.*)\.([A-Za-z0-9]{1,5})$/.exec(name);
    return m && /[A-Za-z]/.test(m[2]) ? { base: m[1], ext: m[2].toLowerCase() } : { base: name, ext: '' };
  }

  /** 파일 이름 하나에서 과목·주차·차시·단계·버전을 읽어 냅니다. */
  function parseName(raw, subjects, stages) {
    var name = nfc(raw).trim(), sp = splitExt(name), rest = sp.base;
    var out = { name: name, ext: sp.ext, sid: null, w: null, l: null, stage: null, ver: null, extra: '' };

    var v = /(^|[_\-\s(])v(?:er)?\.?\s?(\d{1,3})(?:\.\d+)?(?=$|[_\-\s).])/i.exec(rest);
    if (v) { out.ver = +v[2]; rest = rest.slice(0, v.index) + '_' + rest.slice(v.index + v[0].length); }

    var pos = /(?:^|[_\-\s]|(?=\d))(\d{1,2})\s*주차?\s*[_\-\s]*(\d{1,2})\s*차시?/.exec(rest) ||
              /(?:^|[_\-\s])W(\d{1,2})[_\-\s]*(\d{1,2})\s*차시/i.exec(rest) ||
              /(?:^|[_\s])(\d{1,2})-(\d{1,2})(?=$|[_\s])/.exec(rest);
    if (pos) { out.w = +pos[1]; out.l = +pos[2]; rest = rest.slice(0, pos.index) + '_' + rest.slice(pos.index + pos[0].length); }

    var tokens = rest.split(/[_]+|\s{2,}/).map(function (t) { return t.trim(); }).filter(Boolean), left = [];
    var subj = subjects.map(function (s) { return { id: s.id, keys: [squash(s.name), squash(s.key || s.name)] }; });
    tokens.forEach(function (t) {
      var q = squash(t), hit = null;
      if (!out.sid) {
        hit = subj.filter(function (s) { return s.keys.indexOf(q) >= 0; })[0];
        if (hit) { out.sid = hit.id; return; }
      }
      if (!out.stage) {
        hit = stages.filter(function (g) {
          return [g.name, g.tag, g.no + g.name].concat(String(g.aliases || '').split(',')).some(function (a) { return a && squash(a) === q; });
        })[0];
        if (hit) { out.stage = hit.key; return; }
      }
      left.push(t);
    });
    // '반도체 공정 디자인'처럼 밑줄 없이 붙여 쓴 이름도 한 번 더 찾아봅니다.
    if (!out.sid || !out.stage) {
      var joined = squash(left.join(''));
      if (!out.sid) {
        var c = subj.filter(function (s) { return joined.indexOf(s.keys[1]) >= 0 || joined.indexOf(s.keys[0]) >= 0; })
          .sort(function (a, b) { return b.keys[0].length - a.keys[0].length; })[0];
        if (c) out.sid = c.id;
      }
    }
    out.extra = left.join('_');
    return out;
  }

  function buildName(subject, w, l, stage, ver, ext) {
    return fileKey(subject.key || subject.name) + '_' + p2(w) + '주' + l + '차시_' + stage.tag + '_v' + ver + (ext ? '.' + ext : '');
  }

  /**
   * 폴더 위치와 이름을 맞춰 보고 결과를 정합니다.
   * where: 폴더에서 알아낸 위치 {sid,w,l,stage} (모르면 빈 값)
   * 결과 status: 정상(진행에 반영) · 참고(보관만) · 이름확인(반영 안 함, 수정 안내)
   */
  function judge(raw, where, subjects, stages, opt) {
    opt = opt || {}; where = where || {};
    var p = parseName(raw, subjects, stages), r = { parsed: p, ext: p.ext, status: '정상', reason: '', suggest: '' };
    ['sid', 'w', 'l', 'stage'].forEach(function (k) { r[k] = where[k] || p[k] || null; });
    r.ver = p.ver;
    var subject = subjects.filter(function (s) { return s.id === r.sid; })[0];
    var stage = stages.filter(function (g) { return g.key === r.stage; })[0];
    var why = [];
    if (where.sid && p.sid && where.sid !== p.sid) why.push('폴더와 이름의 과목이 서로 다릅니다');
    if (where.w && p.w && (where.w !== p.w || (where.l && p.l && where.l !== p.l)))
      why.push('폴더는 ' + where.w + '주차 ' + (where.l || '?') + '차시인데 이름은 ' + p.w + '주차 ' + p.l + '차시입니다');
    if (where.stage && p.stage && where.stage !== p.stage) {
      var ps = stages.filter(function (g) { return g.key === p.stage; })[0];
      why.push('「' + stage.name + '」 폴더에 「' + ps.name + '」 파일이 있습니다');
    }
    var missing = [];
    if (!r.sid) missing.push('과목');
    if (!r.w || !r.l) missing.push('주차·차시');
    if (!r.stage) missing.push('단계');
    if (subject && r.w && (r.w > subject.weeks || r.l > subject.per)) why.push('과목에 없는 주차·차시입니다');
    if (!why.length && !missing.length) {
      var full = p.sid && p.w && p.l && p.stage;
      if (opt.loose) {
        if (!r.ver) r.ver = opt.nextVer || 1;
      } else if (!p.ver) {
        if (full && p.extra) r.status = '참고';
        else why.push(full ? '버전(v1, v2 …)이 없습니다' : '이름에 과목·차시·단계·버전이 모두 있어야 합니다');
      } else if (!full) {
        var lack = [];
        if (!p.sid) lack.push('과목'); if (!p.w || !p.l) lack.push('주차·차시'); if (!p.stage) lack.push('단계');
        why.push('이름에 ' + lack.join(', ') + '이(가) 없습니다');
      }
    } else if (missing.length) why.push(missing.join(', ') + '을(를) 알 수 없습니다');
    if (why.length) { r.status = '이름확인'; r.reason = why.join(' · '); }
    if (r.status === '이름확인' && subject && stage && r.w && r.l && r.w <= subject.weeks && r.l <= subject.per)
      r.suggest = buildName(subject, r.w, r.l, stage, p.ver || opt.nextVer || 1, p.ext);
    return r;
  }

  /* ───────── 진행 계산 ───────── */
  function used(stages) { return stages.filter(function (g) { return g.use !== 'N'; }); }
  function columns(stages) {
    var out = [];
    used(stages).forEach(function (g) {
      var c = out.filter(function (x) { return x.name === g.col; })[0];
      if (c) c.keys.push(g.key); else out.push({ name: g.col, keys: [g.key] });
    });
    return out;
  }
  function colState(le, col) {
    var a = col.keys.map(function (k) { return le.st[k] || 0; });
    if (a.every(function (x) { return x === S.DONE; })) return S.DONE;
    if (a.indexOf(S.FIX) >= 0) return S.FIX;
    if (a.indexOf(S.REVIEW) >= 0) return S.REVIEW;
    return a.some(function (x) { return x > 0; }) ? 9 : S.WAIT; // 9 = 일부만 진행
  }
  function isDone(le, stages) { return used(stages).every(function (g) { return le.st[g.key] === S.DONE; }); }
  function where(le) { return le.w + '주차 ' + le.l + '차시'; }

  function groupColors(subjects) {
    var m = {}, i = 0;
    subjects.forEach(function (s) { if (!(s.group in m)) m[s.group] = PALETTE[i++ % PALETTE.length]; });
    return m;
  }

  function subjectSummary(s, lessons, stages, now, cfg) {
    var cols = columns(stages), n = lessons.length || 1, today = now.slice(0, 10), wk = monday(now), wkEnd = addDays(wk, 6);
    var r = { id: s.id, no: s.no, name: s.name, group: s.group, prof: s.prof, pd: s.pd, folder: s.folder || '', total: lessons.length,
      cols: [], wait: [], done: 0, planned: 0, weekPlan: 0, weekDone: 0, review: 0, fix: 0 };
    cols.forEach(function (c, i) {
      var d = 0, w = 0;
      lessons.forEach(function (le) { var x = colState(le, c); if (x === S.DONE) d++; else if (x === S.REVIEW || x === S.FIX) w++; });
      r.cols[i] = d / n; r.wait[i] = w / n;
    });
    lessons.forEach(function (le) {
      if (le.doneAt) { r.done++; if (le.doneAt >= wk && le.doneAt.slice(0, 10) <= wkEnd) r.weekDone++; }
      if (le.due && le.due <= today) r.planned++;
      if (le.due && le.due >= wk && le.due <= wkEnd) r.weekPlan++;
      used(stages).forEach(function (g) {
        if (le.st[g.key] === S.REVIEW && g.review === '교수') r.review++;
        if (le.st[g.key] === S.FIX) r.fix++;
      });
    });
    r.pct = r.cols.reduce(function (a, b) { return a + b; }, 0) / (r.cols.length || 1);
    r.gap = r.done - r.planned;
    r.late = r.gap <= -(+cfg.delayGap || 2);
    return r;
  }

  /* ───────── 위험도: 남은 일과 남은 기간, 최근 속도를 견줘 봅니다 ───────── */
  function riskOf(s, lessons, stages, now, cfg, extra) {
    var us = used(stages), today = now.slice(0, 10), sum = subjectSummary(s, lessons, stages, now, cfg), DAYS = 21;
    var total = lessons.length * us.length, done = 0, recent = 0, overdue = 0, worst = 0, longWait = 0, longFix = 0, last = '', end = '', next = null, from = addDays(today, -DAYS);
    lessons.forEach(function (le) {
      if (le.due > end) end = le.due;
      us.forEach(function (g, i) {
        var st = le.st[g.key] || 0, at = le.when[g.key] || '';
        if (at > last) last = at;
        if (st === S.DONE) { done++; if (at.slice(0, 10) > from) recent++; return; }
        if (st === S.REVIEW && at && diffDays(at, today) >= 5) longWait++;
        if (st === S.FIX && at && diffDays(at, today) >= 3) longFix++;
        if (!le.due) return;
        var d = addDays(le.due, -g.lead), first = !i || le.st[us[i - 1].key] === S.DONE;
        if (d < today && first) { overdue++; worst = Math.max(worst, diffDays(d, today)); }
        if (first && (!next || d < next.due)) next = { stage: g.key, stageName: g.name, w: le.w, l: le.l, due: d };
      });
    });
    if (cfg.end && cfg.end < end) end = cfg.end;
    var left = total - done, daysLeft = end ? diffDays(today, end) : 0, began = done > 0 || !!last;
    var span = began && cfg.start ? Math.max(7, Math.min(DAYS, diffDays(cfg.start, today))) : DAYS;
    var speed = recent / span * 7, need = left && daysLeft > 0 ? left / daysLeft * 7 : left ? left : 0;
    var sure = done >= Math.max(8, total * 0.05); // 5%를 넘기 전에는 속도로 완료일을 짐작하지 않습니다
    var finish = left && speed > 0 && sure ? addDays(today, Math.ceil(left / speed * 7)) : '', over = finish && end ? diffDays(end, finish) : 0;
    var quiet = began && left && last ? diffDays(last, today) : 0, why = [], lv = 0;
    function add(n, t) { lv = Math.max(lv, n); why.push(t); }
    if (left) {
      if (sum.late) add(2, '계획보다 ' + -sum.gap + '차시 늦음'); else if (sum.gap < 0) add(1, '계획보다 ' + -sum.gap + '차시 늦음');
      // 초반에는 속도가 들쭉날쭉하므로 4분의 1을 넘기거나 두 달 안쪽으로 남았을 때만 「위험」으로 봅니다
      if (began && over > 14 && (done >= total / 4 || daysLeft <= 60)) add(2, '지금 속도면 종료일보다 ' + over + '일 늦음'); else if (began && over > 0) add(1, '지금 속도면 종료일보다 ' + over + '일 늦음');
      if (overdue) add(overdue >= 8 && worst >= 7 ? 2 : 1, '기한 지난 작업 ' + overdue + '건 (최대 ' + worst + '일)');
      if (longWait) add(1, '5일 넘게 확인을 기다리는 자료 ' + longWait + '건');
      if (longFix) add(1, '3일 넘게 남은 수정 요청 ' + longFix + '건');
      if (quiet >= 10) add(quiet >= 21 ? 2 : 1, quiet + '일째 새 자료 없음');
      if (extra && extra.issues) add(1, '이름을 확인할 파일 ' + extra.issues + '개');
    }
    var level = !left && total ? '완료' : lv === 2 ? '위험' : lv === 1 ? '주의' : began ? '안정' : '시작 전';
    return { id: s.id, no: s.no, name: s.name, group: s.group, prof: s.prof, pct: sum.pct, cols: sum.cols, wait: sum.wait, done: sum.done, total: sum.total, planned: sum.planned, gap: sum.gap,
      left: left, leftLessons: sum.total - sum.done, end: end, daysLeft: daysLeft, speed: Math.round(speed * 10) / 10, need: Math.round(need * 10) / 10, finish: finish, over: over, level: level, why: why, next: next, last: last, review: sum.review, fix: sum.fix };
  }
  var LV = { '위험': 0, '주의': 1, '안정': 2, '시작 전': 3, '완료': 4 };

  /* ───────── 서비스 (저장소 store 위에서 동작) ───────── */
  function Err(msg, code) { var e = new Error(msg); e.user = true; e.code = code || 'bad'; return e; }

  function Service(store, host) {
    var now = function () { return host.now(); };
    var stageOf = function (k) { return store.stages().filter(function (g) { return g.key === k; })[0]; };
    var subjectOf = function (id) { return store.subjects().filter(function (s) { return s.id === id; })[0]; };
    var active = function () { return store.subjects().filter(function (s) { return s.use !== 'N'; }); };

    function mine(u) {
      var all = active();
      if (u.role === '관리자' || u.role === '주관기관') return all;
      var list = String(u.subjects || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      if (list.indexOf('전체') >= 0) return all;
      return all.filter(function (s) { return list.indexOf(String(s.no)) >= 0 || list.indexOf(s.name) >= 0; });
    }
    function see(u, sid) {
      var s = mine(u).filter(function (x) { return x.id === sid; })[0];
      if (!s) throw Err('이 과목을 볼 수 있는 권한이 없습니다.', 'forbidden');
      return s;
    }
    function admin(u) { if (u.role !== '관리자') throw Err('관리자만 할 수 있는 작업입니다.', 'forbidden'); }
    function canReview(u, g) { return !!g.review && (u.role === '관리자' || u.role === g.review); }
    function myStages(u) {
      var list = String(u.stages || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      return used(store.stages()).filter(function (g) { return !list.length || list.indexOf('전체') >= 0 || list.indexOf(g.name) >= 0; });
    }
    function people(sid, test) {
      return store.members().filter(function (m) {
        return m.use !== 'N' && test(m) && mine(m).some(function (s) { return s.id === sid; });
      });
    }
    function nextStage(key) {
      var u = used(store.stages()), i = u.map(function (g) { return g.key; }).indexOf(key);
      return i >= 0 ? u[i + 1] || null : null;
    }
    function act(o) { o.at = o.at || now(); store.addAct(o); return o; }

    /** 한 차시·단계의 상태를 올라와 있는 파일로 다시 계산합니다. */
    function recompute(sid, w, l, key) {
      var le = store.lesson(sid, w, l), g = stageOf(key);
      if (!le || !g) return null;
      var before = le.st[key] || 0, files = store.files(sid, w, l).filter(function (f) { return f.stage === key && f.status === '정상'; });
      files.sort(function (a, b) { return b.ver - a.ver || (b.at > a.at ? 1 : -1); });
      var top = files[0], st = S.WAIT;
      if (top) st = !g.review || top.review === '완료' ? S.DONE : top.review === '수정' ? S.FIX : S.REVIEW;
      if (le.manual && le.manual.split(',').indexOf(key) >= 0 && !top) st = S.DONE;
      le.st[key] = st; le.ver[key] = top ? top.ver : 0;
      le.file[key] = top ? top.id : '';
      le.when[key] = top ? (top.review === '완료' ? top.reviewedAt || top.at : top.at) : '';
      var fin = isDone(le, store.stages());
      if (fin && !le.doneAt) le.doneAt = now(); else if (!fin) le.doneAt = '';
      store.putLesson(le);
      return { before: before, after: st, lesson: le, top: top, stage: g };
    }

    function announceReady(sid, w, l, key) {
      var nx = nextStage(key), s = subjectOf(sid);
      var le = store.lesson(sid, w, l), us = used(store.stages()), block = null;
      for (var i = 0; i < us.length && us[i].key !== key; i++) if (le.st[us[i].key] !== S.DONE) { block = us[i]; break; }
      if (block) return '앞 단계 「' + block.name + '」을(를) 기다리는 중';
      if (!nx) return '차시 제작 완료';
      if (le.st[nx.key]) return '';
      host.notify(people(sid, function (m) {
        return m.role === '제작' && String(m.stages || '').split(',').some(function (x) { return x.trim() === nx.name; });
      }), s.name + ' ' + w + '주차 ' + l + '차시 ' + nx.name + ' 작업을 시작할 수 있습니다', '앞 단계(' + stageOf(key).name + ')가 끝났습니다.', { sid: sid });
      return nx.name + ' 단계로 넘어감';
    }

    /** 드라이브에서 알아낸 파일 하나를 받아 반영합니다. f: {id,name,where,by,byMail,at,size,mime,md5,link,gone} */
    function ingest(f) {
      var old = store.file(f.id);
      if (f.gone) {
        if (!old || old.status === '삭제') return { skip: true };
        old.status = '삭제'; store.putFile(old);
        if (old.sid && old.w && old.stage) {
          var rr = recompute(old.sid, old.w, old.l, old.stage);
          act({ kind: 'delete', sid: old.sid, w: old.w, l: old.l, stage: old.stage, who: f.by || '', text: old.name + ' 삭제',
            result: rr && rr.after !== rr.before ? '진행 상태를 다시 계산함' : '', file: old.id });
        }
        return { status: '삭제', file: old };
      }
      var subjects = active(), stages = store.stages(), loose = store.cfg().nameCheck === '폴더우선', nextVer = 1;
      var j = judge(f.name, f.where, subjects, stages, { loose: loose });
      if (j.sid && j.w && j.l && j.stage) {
        store.files(j.sid, j.w, j.l).forEach(function (x) { if (x.stage === j.stage && x.status === '정상' && x.id !== f.id) nextVer = Math.max(nextVer, x.ver + 1); });
        if (nextVer > 1 || loose) j = judge(f.name, f.where, subjects, stages, { loose: loose, nextVer: old && old.ver && loose ? old.ver : nextVer });
      }
      var same = old && old.name === nfc(f.name) && old.status === j.status && old.stage === (j.stage || '') && old.w === (j.w || 0) && old.l === (j.l || 0) && old.sid === (j.sid || '');
      if (same && (!f.md5 || !old.md5 || f.md5 === old.md5)) return { skip: true, file: old };
      var swapped = same && f.md5 !== old.md5;
      var rec = { id: f.id, name: nfc(f.name), sid: j.sid || '', w: j.w || 0, l: j.l || 0, stage: j.stage || '', ver: j.ver || 0,
        status: j.status, reason: j.reason, suggest: j.suggest, review: '', reviewer: '', reviewedAt: '',
        by: f.by || '', byMail: f.byMail || '', at: f.at || now(), size: +f.size || 0, mime: f.mime || '', md5: f.md5 || '', link: f.link || '' };
      if (old && !swapped && old.status === '정상' && rec.status === '정상' && old.md5 === rec.md5) { rec.review = old.review; rec.reviewer = old.reviewer; rec.reviewedAt = old.reviewedAt; }
      var g = stageOf(rec.stage);
      if (rec.status === '정상' && g && g.review && !rec.review) rec.review = '대기';
      store.putFile(rec);
      if (old && old.status === '정상' && old.sid && (old.sid !== rec.sid || old.w !== rec.w || old.l !== rec.l || old.stage !== rec.stage || rec.status !== '정상'))
        recompute(old.sid, old.w, old.l, old.stage);

      if (rec.status === '이름확인') {
        act({ kind: 'name', at: rec.at, sid: rec.sid, w: rec.w, l: rec.l, stage: rec.stage, who: rec.by, text: '파일 이름 확인 필요', result: rec.name + ' — ' + rec.reason, file: rec.id });
        host.notifyMail(rec.byMail, rec.by, '파일 이름을 확인해 주세요: ' + rec.name,
          rec.reason + (rec.suggest ? '\n이렇게 바꿔 주세요: ' + rec.suggest : '\n규칙: 과목_04주1차시_단계_v1.확장자'), { file: rec.id });
        return { status: rec.status, file: rec, judge: j };
      }
      if (rec.status === '참고') return { status: rec.status, file: rec, judge: j };

      var s = subjectOf(rec.sid), r = recompute(rec.sid, rec.w, rec.l, rec.stage), result = '';
      if (!r) return { status: rec.status, file: rec, judge: j };
      if (r.top && r.top.id !== rec.id) result = '이미 v' + r.top.ver + '이(가) 있어 이력으로만 보관';
      else if (r.after === S.REVIEW) {
        result = (g.review === '교수' ? '교수님께' : g.review + '에') + ' 확인 요청';
        host.notify(people(rec.sid, function (m) { return m.role === g.review; }),
          s.name + ' ' + rec.w + '주차 ' + rec.l + '차시 ' + g.name + ' v' + rec.ver + ' 확인을 부탁드립니다', rec.name, { file: rec.id });
      } else if (r.after === S.DONE) {
        var colDone = weekColDone(rec.sid, rec.w, rec.stage);
        var nxt = announceReady(rec.sid, rec.w, rec.l, rec.stage);
        result = colDone ? rec.w + '주차 ' + g.col + ' 칸 「완료」 자동 처리' : nxt;
      }
      act({ kind: 'upload', at: rec.at, sid: rec.sid, w: rec.w, l: rec.l, stage: rec.stage, who: rec.by,
        text: g.name + ' v' + rec.ver + (swapped ? ' 내용 교체' : ' 업로드'), result: result, file: rec.id });
      return { status: rec.status, file: rec, judge: j, change: r, result: result };
    }
    function weekColDone(sid, w, key) {
      var col = columns(store.stages()).filter(function (c) { return c.keys.indexOf(key) >= 0; })[0];
      return !!col && store.lessons(sid).filter(function (x) { return x.w === w; }).every(function (x) { return colState(x, col) === S.DONE; });
    }

    /* ── Claude 점검 ── */
    function may(u, key) { var to = String(store.cfg()[key] || '관리자'); return u.role === '관리자' || to.split(',').indexOf(u.role) >= 0; }
    function risks(u) {
      var by = {}, bad = {}; store.lessons().forEach(function (le) { (by[le.sid] = by[le.sid] || []).push(le); });
      store.issues().forEach(function (f) { bad[f.sid] = (bad[f.sid] || 0) + 1; });
      return mine(u).map(function (s) { return riskOf(s, by[s.id] || [], store.stages(), now(), store.cfg(), { issues: bad[s.id] || 0 }); })
        .sort(function (a, b) { return LV[a.level] - LV[b.level] || a.gap - b.gap || b.over - a.over || a.no - b.no; });
    }
    function reviewCard(r) {
      var s = subjectOf(r.sid) || {}, g = stageOf(r.stage) || {}, f = store.file(r.file);
      return { file: r.file, name: f ? f.name : r.name, sid: r.sid, subject: s.name || '', w: r.w, l: r.l, stage: r.stage, stageName: g.name || '', ver: r.ver, at: r.at, grade: r.grade, summary: r.summary,
        good: String(r.good || '').split('\n').filter(Boolean), fix: String(r.fix || '').split('\n').filter(Boolean), scope: r.scope, by: f ? f.by : '' };
    }
    /** Claude에게 건네는 점검 자료: 과목별 계산 결과와 아직 검토하지 않은 새 파일 목록 */
    function sourcePack() {
      var root = { role: '관리자' }, rows = risks(root), since = addDays(now(), -30), last = store.briefs(1)[0], files = [], open = [];
      var seen = {}; store.reviews({ limit: 3000 }).forEach(function (r) { seen[r.file + '|' + r.ver] = 1; });
      store.recentFiles(since).forEach(function (f) {
        if (f.status === '삭제' || f.status === '이름확인' || !f.w || seen[f.id + '|' + f.ver]) return;
        var le = store.lesson(f.sid, f.w, f.l); if (f.status === '정상' && le && le.file[f.stage] !== f.id) return; // 최신 버전만
        var c = fileCard(f); files.push({ id: c.id, name: c.name, sid: c.sid, subject: c.subject, w: c.w, l: c.l, stage: c.stage, stageName: c.stageName, ver: c.ver, kind: f.status, by: c.by, at: c.at, size: c.size, mime: c.mime, review: c.review });
      });
      files.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
      store.lessons().forEach(function (le) { used(store.stages()).forEach(function (g) { if (le.st[g.key] === S.FIX) { var c = store.comments({ sid: le.sid, w: le.w, l: le.l, stage: g.key }).filter(function (y) { return y.fix === 'Y'; }).pop(); open.push({ sid: le.sid, w: le.w, l: le.l, stageName: g.name, since: le.when[g.key], text: c ? c.text : '' }); } }); });
      return { made: now(), project: store.cfg().project, start: store.cfg().start, end: store.cfg().end, stages: used(store.stages()).map(function (g) { return { key: g.key, name: g.name, review: g.review, lead: g.lead }; }),
        subjects: rows, newFiles: files.slice(0, 80), newFilesTotal: files.length, openFixes: open.slice(0, 60), nameIssues: store.issues().slice(0, 40).map(function (f) { return { id: f.id, name: f.name, reason: f.reason }; }),
        shoots: store.shoots().filter(function (x) { return x.to >= now(); }).slice(0, 15), last: last ? { at: last.at, headline: last.data.headline, summary: last.data.summary, actions: last.data.actions } : null };
    }
    /** Claude가 쓴 점검 결과를 확인하고 저장합니다. 형식이 틀린 부분은 버립니다. */
    function takeBrief(id, d) {
      function t(x, n) { return String(x == null ? '' : x).replace(/\s+\n/g, '\n').trim().slice(0, n); }
      function arr(x) { return Array.isArray(x) ? x : []; }
      function list(x) { return arr(x).map(function (y) { return t(y, 300).replace(/\n/g, ' '); }).filter(Boolean).slice(0, 6).join('\n'); }
      if (!d || !t(d.headline, 200)) throw Err('브리핑 제목이 없습니다.');
      var ids = {}; active().forEach(function (s) { ids[s.id] = 1; }); var n = 0, at = now();
      arr(d.files).slice(0, 80).forEach(function (r) {
        var f = r && store.file(r.id); if (!f || !f.sid || !t(r.summary, 10)) return;
        store.putReview({ key: f.id + '|' + f.ver, file: f.id, name: f.name, sid: f.sid, w: f.w, l: f.l, stage: f.stage, ver: f.ver, at: at, grade: ['좋음', '보완', '수정 필요'].indexOf(r.grade) >= 0 ? r.grade : '보완', summary: t(r.summary, 600), good: list(r.good), fix: list(r.fix), scope: t(r.scope, 120) }); n++;
        act({ kind: 'ai', at: at, sid: f.sid, w: f.w, l: f.l, stage: f.stage, who: 'Claude', text: stageOf(f.stage).name + ' v' + f.ver + ' 검토', result: t(r.summary, 90), file: f.id });
      });
      var data = { headline: t(d.headline, 120), summary: t(d.summary, 900), seen: Math.max(n, +d.seen || 0), reviewed: n,
        actions: arr(d.actions).filter(function (a) { return a && t(a.text, 5); }).slice(0, 8).map(function (a) { return { text: t(a.text, 240), sid: ids[a.sid] ? a.sid : '', level: ['위험', '주의', '참고'].indexOf(a.level) >= 0 ? a.level : '참고' }; }),
        subjects: arr(d.subjects).filter(function (x) { return x && ids[x.sid] && t(x.comment, 5); }).slice(0, 120).map(function (x) { return { sid: x.sid, comment: t(x.comment, 260), next: t(x.next, 140) }; }) };
      store.putBrief({ id: id, at: at, data: data }); return { reviewed: n };
    }

    /* ── 화면에 보내는 자료 ── */
    function summaries(u) {
      var by = {}; store.lessons().forEach(function (le) { (by[le.sid] = by[le.sid] || []).push(le); });
      return mine(u).map(function (s) { return subjectSummary(s, by[s.id] || [], store.stages(), now(), store.cfg()); });
    }
    function fileCard(f) {
      if (!f) return null;
      var s = subjectOf(f.sid) || {}, g = stageOf(f.stage) || {};
      return { id: f.id, name: f.name, sid: f.sid, subject: s.name || '', w: f.w, l: f.l, stage: f.stage, stageName: g.name || '', col: g.col || '', ver: f.ver,
        status: f.status, reason: f.reason, suggest: f.suggest, review: f.review, reviewer: f.reviewer, reviewedAt: f.reviewedAt,
        by: f.by, at: f.at, size: f.size, mime: f.mime, link: f.link };
    }
    function actCard(a) {
      var s = subjectOf(a.sid) || {}, g = stageOf(a.stage) || {};
      return { kind: a.kind, at: a.at, sid: a.sid, subject: s.name || '', w: a.w, l: a.l, stageName: g.name || '', col: g.col || '', who: a.who, text: a.text, result: a.result, file: a.file };
    }

    var api = {
      boot: function (p, u) {
        var cfg = store.cfg();
        return { user: { name: u.name, role: u.role, title: u.title || '', email: u.email }, now: now(),
          cfg: { badge: cfg.badge, title: cfg.title, project: cfg.project, start: cfg.start, end: cfg.end, sync: cfg.sync || '', root: cfg.root || '', delayGap: +cfg.delayGap || 2, nameCheck: cfg.nameCheck },
          stages: used(store.stages()), cols: columns(store.stages()).map(function (c) { return c.name; }), colors: groupColors(active()),
          subjects: mine(u).map(function (s) { return { id: s.id, no: s.no, name: s.name, key: s.key, group: s.group, prof: s.prof, weeks: s.weeks, per: s.per }; }),
          todo: api.todo(null, u).count, brief: may(u, 'briefTo') };
      },

      dash: function (p, u) {
        var list = summaries(u), t = { total: 0, done: 0, pct: 0, late: 0, review: 0, uploads: 0 }, ids = {}, wk = monday(now());
        list.forEach(function (s) { ids[s.id] = 1; t.total += s.total; t.done += s.done; t.pct += s.pct * s.total; if (s.late) t.late++; t.review += s.review; });
        t.pct = t.total ? t.pct / t.total : 0;
        var ups = [];
        store.acts({ since: wk }).forEach(function (a) { if (a.kind === 'upload' && ids[a.sid]) { t.uploads++; } });
        store.acts({ limit: 60, kind: 'upload', sids: ids }).slice(0, 12).forEach(function (a) {
          var f = store.file(a.file); if (f) ups.push(Object.assign(fileCard(f), { by: a.who, at: a.at }));
        });
        var br = may(u, 'briefTo') ? store.briefs(1)[0] : null;
        return { now: now(), sync: store.cfg().sync || '', kpi: t, subjects: list, uploads: ups, ai: br ? { at: br.at, headline: br.data.headline, reviewed: br.data.reviewed } : null };
      },

      subject: function (p, u) {
        var s = see(u, p.sid), les = store.lessons(s.id), cols = columns(store.stages());
        var weeks = [];
        for (var w = 1; w <= s.weeks; w++) {
          var inWeek = les.filter(function (x) { return x.w === w; });
          weeks.push({ w: w, due: inWeek.length ? inWeek[inWeek.length - 1].due : '', cells: cols.map(function (c) {
            var a = inWeek.map(function (x) { return colState(x, c); }), d = a.filter(function (x) { return x === S.DONE; }).length;
            var st = d === a.length && a.length ? 'done' : a.indexOf(S.FIX) >= 0 ? 'fix' : a.indexOf(S.REVIEW) >= 0 ? 'review' : a.some(function (x) { return x > 0; }) ? 'run' : 'wait';
            var last = ''; inWeek.forEach(function (x) { c.keys.forEach(function (k) { if (x.when[k] > last) last = x.when[k]; }); });
            return { st: st, d: d, n: a.length, last: last };
          }) });
        }
        var ids = {}; ids[s.id] = 1;
        return { now: now(), subject: { id: s.id, no: s.no, name: s.name, group: s.group, prof: s.prof, pd: s.pd, folder: s.folder || '', weeks: s.weeks, per: s.per },
          sum: subjectSummary(s, les, store.stages(), now(), store.cfg()), cols: cols.map(function (c) { return c.name; }), weeks: weeks,
          acts: store.acts({ limit: 14, sids: ids }).map(actCard),
          shoots: store.shoots().filter(function (x) { return x.sid === s.id && x.to >= now(); }).slice(0, 3) };
      },

      /** 한 주차의 한 칸(또는 전체)을 눌렀을 때: 차시별 단계 상태와 파일 */
      week: function (p, u) {
        var s = see(u, p.sid), out = [], stages = used(store.stages()).filter(function (g) { return !p.col || g.col === p.col; });
        store.lessons(s.id).filter(function (x) { return x.w === p.w; }).forEach(function (le) {
          var files = store.files(s.id, le.w, le.l).filter(function (f) { return f.status !== '삭제'; });
          files.sort(function (a, b) { return b.ver - a.ver || (b.at > a.at ? 1 : -1); });
          out.push({ w: le.w, l: le.l, due: le.due, stages: stages.map(function (g) {
            var fs = files.filter(function (f) { return f.stage === g.key; });
            return { key: g.key, name: g.name, st: le.st[g.key] || 0, due: le.due ? addDays(le.due, -g.lead) : '', review: g.review,
              folder: store.folderOf(s.id, le.w, le.l, g.key), files: fs.map(fileCard),
              nextName: buildName(s, le.w, le.l, g, (le.ver[g.key] || 0) + 1, '') };
          }) });
        });
        return { subject: { id: s.id, name: s.name }, w: p.w, col: p.col || '', lessons: out, now: now(), admin: u.role === '관리자' };
      },

      file: function (p, u) {
        var f = store.file(p.id); if (!f) throw Err('파일을 찾을 수 없습니다.');
        if (f.sid) see(u, f.sid); else admin(u);
        var g = stageOf(f.stage), vers = f.w ? store.files(f.sid, f.w, f.l).filter(function (x) { return x.stage === f.stage && x.status !== '삭제' && x.status !== '이름확인'; }) : [];
        vers.sort(function (a, b) { return b.ver - a.ver; });
        return { now: now(), file: fileCard(f), canReview: !!g && f.status === '정상' && canReview(u, g), reviewer: g ? g.review : '',
          versions: vers.map(function (x) { return { id: x.id, ver: x.ver, at: x.at, by: x.by, name: x.name, status: x.status }; }),
          latest: vers.length ? vers.filter(function (x) { return x.status === '정상'; }).map(function (x) { return x.id; })[0] || '' : '',
          comments: store.comments({ sid: f.sid, w: f.w, l: f.l, stage: f.stage }), ai: may(u, 'opinionTo') ? store.reviews({ file: f.id }).filter(function (r) { return r.ver === f.ver; }).map(reviewCard)[0] || null : null, preview: host.preview(f) };
      },

      /** 파일 내용을 보내기 전에 볼 수 있는 사람인지 확인합니다 */
      peek: function (p, u) {
        var f = store.file(p.id); if (!f || f.status === '삭제') throw Err('파일을 찾을 수 없습니다.');
        if (f.sid) see(u, f.sid); else admin(u);
        return { id: f.id, name: f.name, size: +f.size || 0 };
      },

      confirm: function (p, u) {
        var f = store.file(p.id); if (!f) throw Err('파일을 찾을 수 없습니다.');
        see(u, f.sid); var g = stageOf(f.stage);
        if (!canReview(u, g)) throw Err('이 단계는 ' + (g.review || '확인자 없음') + ' 확인 단계입니다.', 'forbidden');
        var le = store.lesson(f.sid, f.w, f.l);
        if (le.file[f.stage] !== f.id) throw Err('더 새로운 버전이 있습니다. 최신 파일에서 확인해 주세요.');
        if (f.review === '완료') return api.file(p, u);
        f.review = '완료'; f.reviewer = u.name; f.reviewedAt = now(); store.putFile(f);
        recompute(f.sid, f.w, f.l, f.stage);
        var wk = weekColDone(f.sid, f.w, f.stage), nx = announceReady(f.sid, f.w, f.l, f.stage);
        act({ kind: 'confirm', sid: f.sid, w: f.w, l: f.l, stage: f.stage, who: u.name, text: (u.role === g.review ? (g.review === '교수' ? '교수님' : g.review) + ' 확인 완료' : '확인 완료(관리자 대행)') + ' — ' + g.name + ' v' + f.ver,
          result: wk ? f.w + '주차 ' + g.col + ' 칸 「완료」 자동 처리' : nx, file: f.id });
        return api.file(p, u);
      },

      comment: function (p, u) {
        var f = store.file(p.id), text = String(p.text || '').trim(); if (!f) throw Err('파일을 찾을 수 없습니다.');
        see(u, f.sid); if (!text) throw Err('의견을 적어 주세요.');
        var g = stageOf(f.stage), fix = !!p.fix && canReview(u, g) && f.status === '정상' && store.lesson(f.sid, f.w, f.l).file[f.stage] === f.id;
        store.addComment({ id: host.uid(), file: f.id, sid: f.sid, w: f.w, l: f.l, stage: f.stage, ver: f.ver, who: u.name, role: u.role, at: now(),
          pos: String(p.pos || '').slice(0, 30), text: text.slice(0, 2000), fix: fix ? 'Y' : 'N' });
        if (fix) { f.review = '수정'; f.reviewer = u.name; f.reviewedAt = now(); store.putFile(f); recompute(f.sid, f.w, f.l, f.stage); }
        act({ kind: fix ? 'fix' : 'comment', sid: f.sid, w: f.w, l: f.l, stage: f.stage, who: u.name, text: fix ? '수정 요청 — ' + g.name + ' v' + f.ver : '의견 — ' + g.name + ' v' + f.ver,
          result: fix ? g.name + ' 담당자에게 알림' : text.slice(0, 60), file: f.id });
        var to = people(f.sid, function (m) { return m.email !== u.email && (m.role === '제작' && String(m.stages || '').split(',').some(function (x) { return x.trim() === g.name; }) || (u.role === '제작' && m.role === g.review)); });
        host.notify(to, subjectOf(f.sid).name + ' ' + f.w + '주차 ' + f.l + '차시 ' + g.name + (fix ? ' 수정 요청이 있습니다' : ' 의견이 등록되었습니다'), u.name + ': ' + (p.pos ? '[' + p.pos + '] ' : '') + text, { file: f.id });
        return api.file(p, u);
      },

      todo: function (p, u) {
        var t = now(), today = t.slice(0, 10), stages = used(store.stages()), ids = {}, out = { review: [], fix: [], work: [], waiting: 0 };
        mine(u).forEach(function (s) { ids[s.id] = s; });
        var ms = u.role === '제작' ? myStages(u).map(function (g) { return g.key; }) : [];
        store.lessons().forEach(function (le) {
          if (!ids[le.sid]) return;
          var s = ids[le.sid];
          stages.forEach(function (g, i) {
            var st = le.st[g.key] || 0, base = { sid: s.id, subject: s.name, w: le.w, l: le.l, stage: g.key, stageName: g.name, file: le.file[g.key], ver: le.ver[g.key], at: le.when[g.key], due: le.due ? addDays(le.due, -g.lead) : '' };
            if (st === S.REVIEW) {
              if (g.review === u.role || u.role === '관리자') { base.who = g.review; base.days = base.at ? diffDays(base.at, today) : 0; out.review.push(base); }
              else if (ms.indexOf(g.key) >= 0) out.waiting++;
            } else if (st === S.FIX && (ms.indexOf(g.key) >= 0 || u.role === '관리자')) out.fix.push(base);
            else if (st === S.WAIT && ms.indexOf(g.key) >= 0 && (i === 0 || le.st[stages[i - 1].key] === S.DONE)) out.work.push(base);
          });
        });
        out.review.sort(function (a, b) { return a.at < b.at ? -1 : 1; });
        out.fix.sort(function (a, b) { return a.at < b.at ? -1 : 1; });
        out.work.sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; });
        var full = { review: out.review.length, fix: out.fix.length, work: out.work.length };
        out.issues = u.role === '관리자' ? store.issues().length : 0;
        out.count = full.review + full.fix + out.issues + (u.role === '제작' ? out.work.filter(function (x) { return x.due && x.due <= addDays(today, 7); }).length : 0);
        if (!p) return { count: out.count };
        out.full = full; out.review = out.review.slice(0, 60); out.fix = out.fix.slice(0, 60); out.work = out.work.slice(0, 24);
        out.fix.forEach(function (x) { var c = store.comments({ sid: x.sid, w: x.w, l: x.l, stage: x.stage }).filter(function (y) { return y.fix === 'Y'; }).pop(); if (c) x.note = (c.pos ? '[' + c.pos + '] ' : '') + c.text; });
        out.work.forEach(function (x) { x.folder = store.folderOf(x.sid, x.w, x.l, x.stage); x.nextName = buildName(ids[x.sid], x.w, x.l, stageOf(x.stage), 1, ''); });
        out.shoots = store.shoots().filter(function (x) { return ids[x.sid] && x.to >= t; }).slice(0, 5).map(function (x) { return Object.assign({ subject: ids[x.sid].name }, x); });
        out.late = summaries(u).filter(function (s) { return s.late; }).map(function (s) { return { id: s.id, name: s.name, gap: s.gap }; });
        out.now = t;
        return out;
      },

      /** 주간보고: back = 0(이번 주), 1(지난 주) … */
      report: function (p, u) {
        if (u.role !== '관리자' && u.role !== '주관기관') throw Err('주간보고는 관리자와 주관기관만 볼 수 있습니다.', 'forbidden');
        var back = Math.max(0, +(p && p.back) || 0), t = now(), wk = addDays(monday(t), -7 * back), end = addDays(wk, 6), cut = back ? end : t.slice(0, 10), cfg = store.cfg();
        var notes = store.notes(wk), by = {}, k = { weekDone: 0, weekPlan: 0, done: 0, total: 0, late: 0, review: 0, uploads: 0 };
        store.lessons().forEach(function (le) { (by[le.sid] = by[le.sid] || []).push(le); });
        var rows = mine(u).map(function (s) {
          var les = by[s.id] || [], r = { id: s.id, no: s.no, name: s.name, group: s.group, plan: 0, real: 0, done: 0, planned: 0, total: les.length, review: 0, pct: subjectSummary(s, les, store.stages(), t, cfg).pct, note: notes[s.id] || '' };
          les.forEach(function (le) {
            if (le.due >= wk && le.due <= end) r.plan++;
            if (le.due && le.due <= cut) r.planned++;
            var d = le.doneAt.slice(0, 10);
            if (d && d >= wk && d <= end) r.real++;
            if (d && d <= end) r.done++;
            used(store.stages()).forEach(function (g) { if (g.review === '교수' && le.st[g.key] === S.REVIEW) r.review++; });
          });
          r.diff = r.real - r.plan; r.gap = r.done - r.planned;
          r.state = r.gap <= -(+cfg.delayGap || 2) ? '지연' : r.gap < 0 && r.review ? '확인 대기' : '정상';
          k.weekDone += r.real; k.weekPlan += r.plan; k.done += r.done; k.total += r.total; k.review += r.review; if (r.state === '지연') k.late++;
          return r;
        });
        store.acts({ since: wk }).forEach(function (a) { if (a.kind === 'upload' && a.at.slice(0, 10) <= end) k.uploads++; });
        var no = cfg.start ? Math.floor(diffDays(monday(cfg.start), wk) / 7) + 1 : 0;
        return { now: t, back: back, from: wk, to: end, no: no, kpi: k, rows: rows, project: cfg.project, canEdit: u.role === '관리자' };
      },
      /** 브리핑: 늘 계산되는 위험도 + Claude가 점검하고 쓴 의견 */
      brief: function (p, u) {
        if (!may(u, 'briefTo')) throw Err('브리핑을 볼 수 있는 권한이 없습니다.', 'forbidden');
        var b = store.briefs(12), at = p && p.id ? b.filter(function (x) { return x.id === p.id; })[0] : b[0], rows = risks(u), own = {}, k = { total: 0, done: 0, pct: 0, '위험': 0, '주의': 0, '안정': 0, '시작 전': 0, '완료': 0, left: 0, end: '', finish: '', review: 0, fix: 0 };
        rows.forEach(function (r) { own[r.id] = 1; k.total += r.total; k.done += r.done; k.left += r.left; k.pct += r.pct * r.total; k[r.level]++; k.review += r.review; k.fix += r.fix; if (r.end > k.end) k.end = r.end; if (r.finish > k.finish) k.finish = r.finish; });
        k.pct = k.total ? k.pct / k.total : 0;
        var c = at ? at.data : null;
        if (c) rows.forEach(function (r) { var x = c.subjects.filter(function (y) { return y.sid === r.id; })[0]; if (x) { r.comment = x.comment; r.todo = x.next; } });
        var names = {}; rows.forEach(function (r) { names[r.id] = r.name; });
        return { now: now(), project: store.cfg().project, cols: used(store.stages()).map(function (g) { return g.name; }), kpi: k, rows: rows, sync: store.cfg().sync || '',
          brief: at ? { id: at.id, at: at.at, headline: c.headline, summary: c.summary, seen: c.seen, reviewed: c.reviewed, actions: c.actions.filter(function (a) { return !a.sid || own[a.sid]; }).map(function (a) { return Object.assign({ subject: names[a.sid] || '' }, a); }) } : null,
          log: b.map(function (x) { return { id: x.id, at: x.at, headline: x.data.headline, seen: x.data.seen, reviewed: x.data.reviewed }; }),
          reviews: may(u, 'opinionTo') ? store.reviews({ limit: 60 }).filter(function (r) { return own[r.sid]; }).map(reviewCard) : [] };
      },

      reportNote: function (p, u) { admin(u); store.putNote(p.week, p.sid, String(p.text || '').slice(0, 300)); return { ok: 1 }; },

      shoots: function (p, u) {
        var ids = {}; mine(u).forEach(function (s) { ids[s.id] = s; });
        return { now: now(), list: store.shoots().filter(function (x) { return ids[x.sid] && x.to >= addDays(now(), -7); }).map(function (x) { return Object.assign({ subject: ids[x.sid].name, prof: ids[x.sid].prof }, x); }), canEdit: u.role === '관리자' || u.role === '제작' };
      },
      addShoot: function (p, u) {
        if (u.role !== '관리자' && u.role !== '제작') throw Err('촬영 일정은 관리자와 제작진이 등록합니다.', 'forbidden');
        var s = see(u, p.sid), a = toDate(p.from), b = toDate(p.to);
        if (!a || !b || b <= a) throw Err('시작과 끝 시간을 확인해 주세요.');
        var x = { id: host.uid(), sid: s.id, from: stamp(a), to: stamp(b), place: String(p.place || '').slice(0, 60), range: String(p.range || '').slice(0, 60), memo: String(p.memo || '').slice(0, 200), event: '' };
        x.event = host.calendar(x, s) || ''; store.addShoot(x);
        act({ kind: 'shoot', sid: s.id, who: u.name, text: '촬영 일정 등록', result: x.from.slice(5, 16) + ' ' + x.place });
        host.notify(people(s.id, function (m) { return m.email !== u.email && (m.role === '교수' || m.role === '제작' && String(m.stages || '').indexOf('촬영') >= 0); }), s.name + ' 촬영 일정이 등록되었습니다', x.from.slice(0, 16) + ' ' + x.place + ' ' + x.range, { sid: s.id });
        return api.shoots(null, u);
      },
      delShoot: function (p, u) { admin(u); var x = store.shoots().filter(function (y) { return y.id === p.id; })[0]; if (x) { host.calendarDelete(x); store.delShoot(p.id); } return api.shoots(null, u); },

      /* ── 관리 ── */
      admin: function (p, u) {
        admin(u);
        return { cfg: Object.assign({}, store.cfg()), stages: store.stages(), subjects: store.subjects(), members: store.members(), issues: store.issues().map(fileCard), folders: host.folderStatus(), roles: ROLES };
      },
      checkName: function (p, u) {
        var where = {}, r = judge(p.name, where, mine(u), store.stages(), {});
        var s = subjectOf(r.parsed.sid), g = stageOf(r.parsed.stage);
        return { status: r.status, reason: r.reason, suggest: r.suggest, subject: s ? s.name : '', w: r.parsed.w, l: r.parsed.l, stage: g ? g.name : '', ver: r.parsed.ver, col: g ? g.col : '' };
      },
      fixName: function (p, u) {
        admin(u); var f = store.file(p.id); if (!f || !f.suggest) throw Err('추천할 이름이 없습니다. 드라이브에서 직접 바꿔 주세요.');
        var name = String(p.name || f.suggest).trim();
        host.rename(f, name);
        var loc = {}; if (f.sid) loc.sid = f.sid;
        if (f.w) { loc.w = f.w; loc.l = f.l; } if (f.stage) loc.stage = f.stage;
        ingest({ id: f.id, name: name, where: host.whereOf ? host.whereOf(f) || loc : loc, by: f.by, byMail: f.byMail, at: now(), size: f.size, mime: f.mime, md5: f.md5, link: f.link });
        return api.admin(null, u);
      },
      setStage: function (p, u) {
        admin(u); var le = store.lesson(p.sid, p.w, p.l), g = stageOf(p.stage); if (!le || !g) throw Err('차시를 찾을 수 없습니다.');
        var set = String(le.manual || '').split(',').filter(Boolean).filter(function (k) { return k !== p.stage; });
        if (p.on) set.push(p.stage);
        le.manual = set.join(','); store.putLesson(le); recompute(p.sid, p.w, p.l, p.stage);
        act({ kind: 'manual', sid: p.sid, w: p.w, l: p.l, stage: p.stage, who: u.name, text: g.name + (p.on ? ' 파일 없이 완료 처리' : ' 완료 처리 취소'), result: String(p.why || '').slice(0, 100) });
        return api.week({ sid: p.sid, w: p.w, col: p.col }, u);
      },
      saveConfig: function (p, u) {
        admin(u); var ok = ['badge', 'title', 'project', 'start', 'end', 'delayGap', 'nameCheck', 'calendar', 'webhook', 'briefTo', 'opinionTo'], c = {};
        ok.forEach(function (k) { if (k in p) c[k] = String(p[k]).trim(); });
        if (c.webhook && !/^https:\/\//.test(c.webhook)) throw Err('메신저 주소는 https:// 로 시작해야 합니다.');
        store.saveCfg(c); return api.admin(null, u);
      },
      saveStages: function (p, u) {
        admin(u); var cur = store.stages();
        (p.stages || []).forEach(function (x) {
          var g = cur.filter(function (y) { return y.key === x.key; })[0]; if (!g) return;
          g.use = x.use === 'N' ? 'N' : 'Y'; g.review = ROLES.indexOf(x.review) > 0 && x.review !== '제작' ? x.review : ''; g.lead = Math.max(0, Math.min(200, +x.lead || 0));
        });
        if (!used(cur).length) throw Err('단계는 하나 이상 사용해야 합니다.');
        store.saveStages(cur);
        store.lessons().forEach(function (le) { used(cur).forEach(function (g) { if (le.file[g.key] || le.st[g.key]) recompute(le.sid, le.w, le.l, g.key); }); });
        return api.admin(null, u);
      },
      saveSubject: function (p, u) {
        admin(u); var s = p.id ? subjectOf(p.id) : null, isNew = !s;
        var name = String(p.name || '').trim(); if (!name) throw Err('과목 이름을 적어 주세요.');
        if (store.subjects().some(function (x) { return x !== s && x.use !== 'N' && squash(x.name) === squash(name); })) throw Err('같은 이름의 과목이 있습니다.');
        if (isNew) { var no = store.subjects().reduce(function (a, x) { return Math.max(a, x.no); }, 0) + 1; s = { id: 's' + no, no: no, folder: '' }; }
        var was = { first: s.first, pace: s.pace };
        s.name = name; s.key = fileKey(p.key || name); s.group = String(p.group || '기타').trim(); s.prof = String(p.prof || '').trim(); s.pd = String(p.pd || '').trim();
        s.weeks = Math.max(1, Math.min(60, +p.weeks || 13)); s.per = Math.max(1, Math.min(20, +p.per || 1)); s.first = String(p.first || '').slice(0, 10); s.pace = Math.max(1, Math.min(60, +p.pace || s.per)); s.use = p.use === 'N' ? 'N' : 'Y';
        store.putSubject(s); ensureLessons(s, isNew || was.first !== s.first || was.pace !== s.pace);
        return api.admin(null, u);
      },
      /** 모든 과목의 첫 원고(첫 단계) 마감일을 한 번에 맞추고, 뒤 일정을 그만큼 옮깁니다 */
      setStart: function (p, u) {
        admin(u); var d = String(p.date || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(toDate(d))) throw Err('날짜를 골라 주세요.');
        var first = addDays(d, used(store.stages())[0].lead);
        active().forEach(function (s) { s.first = first; store.putSubject(s); ensureLessons(s, true); });
        return api.admin(null, u);
      },
      saveMember: function (p, u) {
        admin(u); var mail = String(p.email || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) throw Err('메일 주소를 확인해 주세요.');
        if (ROLES.indexOf(p.role) < 0) throw Err('역할을 골라 주세요.');
        var others = store.members().filter(function (m) { return m.email !== mail && m.use !== 'N' && m.role === '관리자'; });
        if (!others.length && (p.role !== '관리자' || p.use === 'N')) throw Err('관리자가 한 명 이상 있어야 합니다.');
        store.putMember({ email: mail, name: String(p.name || '').trim() || mail, role: p.role, title: String(p.title || '').trim(), subjects: String(p.subjects || '').trim(), stages: String(p.stages || '').trim(), mail: p.mail === 'N' ? 'N' : 'Y', use: p.use === 'N' ? 'N' : 'Y' });
        return api.admin(null, u);
      }
    };

    /** 과목의 주차·차시 줄을 만들고 완료 예정일을 채웁니다. */
    function ensureLessons(s, redate) {
      var have = {}; store.lessons(s.id).forEach(function (le) { have[le.w + '-' + le.l] = le; });
      var add = [], i = 0;
      for (var w = 1; w <= s.weeks; w++) for (var l = 1; l <= s.per; l++, i++) {
        var due = s.first ? addDays(s.first, Math.floor(i / (s.pace || 1)) * 7) : '', le = have[w + '-' + l];
        if (!le) add.push(blankLesson(s.id, w, l, due)); else if (redate && le.due !== due) { le.due = due; store.putLesson(le); }
      }
      if (add.length) store.addLessons(add);
      return add.length;
    }

    /** 매일 아침: 늦어진 단계를 찾아 담당자에게 알립니다. */
    function dailyCheck() {
      var today = now().slice(0, 10), stages = used(store.stages()), n = 0, by = {};
      store.lessons().forEach(function (le) {
        if (!le.due) return; var s = subjectOf(le.sid); if (!s || s.use === 'N') return;
        stages.forEach(function (g, i) {
          var st = le.st[g.key] || 0; if (st === S.DONE) return;
          var late = diffDays(addDays(le.due, -g.lead), today); if (late <= 0) return;
          if (i && le.st[stages[i - 1].key] !== S.DONE) return; // 앞 단계가 막힌 경우는 앞 단계만 알림
          var k = le.sid + '|' + g.key; (by[k] = by[k] || []).push({ le: le, late: late, st: st }); n++;
        });
      });
      Object.keys(by).forEach(function (k) {
        var a = by[k], sid = k.split('|')[0], g = stageOf(k.split('|')[1]), s = subjectOf(sid), worst = Math.max.apply(null, a.map(function (x) { return x.late; }));
        var txt = a.slice(0, 5).map(function (x) { return where(x.le) + ' ' + x.late + '일'; }).join(', ') + (a.length > 5 ? ' 외 ' + (a.length - 5) + '건' : '');
        act({ kind: 'late', sid: sid, w: a[0].le.w, l: a[0].le.l, stage: g.key, who: '자동 점검', text: '지연 경고 — ' + g.name + ' ' + a.length + '건', result: '계획보다 최대 ' + worst + '일 늦음 · 담당자에게 알림' });
        host.notify(people(sid, function (m) {
          return m.role === '제작' && String(m.stages || '').split(',').some(function (x) { return x.trim() === g.name; }) || (g.review && m.role === g.review && a.some(function (x) { return x.st === S.REVIEW; }));
        }), s.name + ' ' + g.name + ' ' + a.length + '건이 계획보다 늦어지고 있습니다', txt, { sid: sid });
      });
      return n;
    }

    return { api: api, sourcePack: sourcePack, takeBrief: takeBrief, ingest: ingest, recompute: recompute, ensureLessons: ensureLessons, dailyCheck: dailyCheck, mine: mine,
      call: function (action, p, u) {
        if (!Object.prototype.hasOwnProperty.call(api, action)) throw Err('알 수 없는 요청입니다.');
        return api[action](p || {}, u);
      } };
  }

  function blankLesson(sid, w, l, due) { return { sid: sid, w: w, l: l, due: due || '', st: {}, ver: {}, file: {}, when: {}, manual: '', doneAt: '' }; }

  /* ───────── PPT에 있는 29개 과목 ───────── */
  var DSC = [
    ['차세대 반도체·디스플레이', ['반도체 개론', '반도체 물리', '반도체 수학', '확률·통계 및 데이터 활용', '반도체 소재 및 소자', '반도체 공정', '반도체 장비']],
    ['첨단 바이오', ['세포 생물학', '생화학', '바이오의약 배양·정제 공정공학']],
    ['첨단 배터리', ['이차전지 개론', '배터리 전기화학', '양극 및 음극 소재공학', '전극 제조 공학', '배터리 계면화학 및 반응기구']],
    ['미래모빌리티', ['모빌리티 동역학', '모빌리티 구조 설계', '모빌리티 전동화 시스템']],
    ['K-방위산업', ['방위산업론', '무기체계론', '국방리더쉽', '국방과학 기술정책', '미래전 연구세미나', '수출통제법']],
    ['기술경영·정책', ['기술혁신 전략', '과학기술 정책', 'R&D 프로젝트관리', '기업가 정신', '지식재산 관리']]
  ];
  function dscSubjects() {
    var out = [], no = 0;
    DSC.forEach(function (g) { g[1].forEach(function (n) { no++; out.push({ id: 's' + no, no: no, name: n, key: fileKey(n), group: g[0], prof: '', pd: '', weeks: 13, per: 3, first: '', pace: 3, folder: '', use: 'Y' }); }); });
    return out;
  }

  return { S: S, ROLES: ROLES, DEFAULT_STAGES: DEFAULT_STAGES, Service: Service, Err: Err, parseName: parseName, judge: judge, buildName: buildName, fileKey: fileKey, squash: squash,
    stamp: stamp, day: day, toDate: toDate, addDays: addDays, diffDays: diffDays, monday: monday, p2: p2, nfc: nfc, used: used, columns: columns, colState: colState, blankLesson: blankLesson, riskOf: riskOf, dscSubjects: dscSubjects, isDone: isDone };
})();
