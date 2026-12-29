/* 브리핑 화면: 플랫폼의 「브리핑」 메뉴와 Claude 관리 화면이 함께 씁니다. */
var BriefView = (function () {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var LV = { '위험': 0, '주의': 1, '안정': 2 }, tag = function (l) { return '<span class="lv a' + (l in LV ? LV[l] : 3) + '">' + esc(l) + '</span>'; };
  var md = function (s) { var d = Core.toDate(s); return d ? d.getMonth() + 1 + '월 ' + d.getDate() + '일' : ''; }, when = function (s) { return s ? md(s) + ' ' + s.slice(11, 16) : ''; };
  var pct = function (x) { return Math.round(x * 100) + '%'; };
  var cut = function (c) { var m = { '디자인교안': ['디자인<br>교안', '교안'], '영상템플릿': ['영상<br>템플릿', '템플릿'] }[c]; return m ? '<span class="x1">' + m[0] + '</span><span class="x2">' + m[1] + '</span>' : esc(c); };
  var fnm = function (s) { return esc(s).replace(/_/g, '_<wbr>'); };

  /** 점검 자료(pack)와 Claude가 쓴 결과(briefs)를 화면 자료로 합칩니다. */
  function merge(pack, briefs) {
    var b = briefs[0], c = b || null, k = { total: 0, done: 0, pct: 0, '위험': 0, '주의': 0, '안정': 0, '시작 전': 0, '완료': 0, left: 0, end: '', finish: '', review: 0, fix: 0 }, info = {}, name = {};
    pack.subjects.forEach(function (r) { name[r.id] = r.name; k.total += r.total; k.done += r.done; k.left += r.left; k.pct += r.pct * r.total; k[r.level]++; k.review += r.review; k.fix += r.fix; if (r.end > k.end) k.end = r.end; if (r.finish > k.finish) k.finish = r.finish; });
    k.pct = k.total ? k.pct / k.total : 0;
    var rows = pack.subjects.map(function (r) { var x = c && (c.subjects || []).filter(function (y) { return y.sid === r.id; })[0]; return Object.assign({}, r, x ? { comment: x.comment, todo: x.next } : {}); });
    var seen = {}, reviews = [];
    briefs.forEach(function (x) { (x.files || []).forEach(function (f) { if (!f || seen[f.id]) return; seen[f.id] = 1; reviews.push({ file: f.id, name: f.name || '', subject: f.subject || '', w: f.w, l: f.l, stageName: f.stageName || '', ver: f.ver, at: x.at, grade: f.grade, summary: f.summary, good: f.good || [], fix: f.fix || [], scope: f.scope || '', by: f.by || '' }); }); });
    return { now: pack.made, project: pack.project, cols: pack.stages.map(function (g) { return g.name; }), kpi: k, rows: rows, sync: pack.made,
      brief: b ? { at: b.at, headline: b.headline, summary: b.summary, seen: b.seen || 0, reviewed: (b.files || []).length, actions: (b.actions || []).map(function (a) { return Object.assign({ subject: name[a.sid] || '' }, a); }) } : null,
      log: briefs.map(function (x) { return { at: x.at, headline: x.headline, seen: x.seen || 0, reviewed: (x.files || []).length }; }), reviews: reviews };
  }

  function row(r, d, o) {
    var top = Math.max(r.need, r.speed, 1), good = r.speed >= r.need, act = r.left && r.level !== '시작 전';
    return '<div class="rw"><span>' + tag(r.level) + '</span><div>' + o.subject(r.id, r.name) + (r.why.length ? '<p class="y">' + r.why.map(esc).join(' · ') + '</p>' : r.next ? '<p class="cm1">다음 마감 ' + md(r.next.due) + ' · ' + r.next.w + '주차 ' + r.next.l + '차시 ' + esc(r.next.stageName) + '</p>' : '') + (r.comment ? '<p class="cm1">' + esc(r.comment) + (r.todo ? ' <b class="b">→ ' + esc(r.todo) + '</b>' : '') + '</p>' : '') + '</div>' +
      '<div class="st8" style="--n:' + d.cols.length + '">' + r.cols.map(function (c, i) { return '<i style="--p:' + Math.round(c * 100) + '%" title="' + esc(d.cols[i]) + ' ' + pct(c) + '"></i>'; }).join('') + '</div><span class="pc1 num">' + pct(r.pct) + '</span>' +
      '<div class="ct num"><b class="b">' + r.leftLessons + '차시</b><br><span class="sub sm">' + (r.daysLeft >= 0 ? r.daysLeft + '일 남음' : -r.daysLeft + '일 지남') + '</span></div>' +
      '<div class="sp1 num">' + (r.left ? '<span class="sub">필요</span><i><u style="width:' + r.need / top * 100 + '%"></u></i><span>' + r.need + '</span><span class="sub">최근</span><i class="me" style="--c1:' + (good ? 'var(--green)' : 'var(--red)') + '"><u style="width:' + r.speed / top * 100 + '%"></u></i><span>' + r.speed + '</span>' : '') + '</div>' +
      '<div class="ct num">' + (act && r.finish ? '<b class="b" style="color:' + (r.over > 0 ? 'var(--red)' : 'inherit') + '">' + md(r.finish) + '</b><br><span class="sub sm">' + (r.over > 0 ? r.over + '일 초과' : '기한 안') + '</span>' : r.left ? '<span class="sub sm">' + (r.level === '시작 전' ? '시작 전' : r.pct < 0.05 ? '자료가 쌓이면 표시' : '속도 부족') + '</span>' : '<span class="sub sm">완료</span>') + '</div></div>';
  }
  function review(r, o) {
    var g = r.grade === '좋음' ? 'a2' : r.grade === '수정 필요' ? 'a0' : 'a1';
    return '<div class="card"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="lv ' + g + '">' + esc(r.grade) + '</span><span class="tag review">' + esc(r.stageName) + '</span><span class="sub sm" style="margin-left:auto">' + when(r.at) + '</span></div><h3>' + esc(r.subject) + ' ' + r.w + '주차 ' + r.l + '차시</h3><p>' + esc(r.summary) + '</p>' + (r.fix.length ? '<ul>' + r.fix.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '<div class="f1"><span class="sub sm fn">' + fnm(r.name) + (r.scope ? '<br>확인 범위: ' + esc(r.scope) : '') + '</span>' + o.file(r.file) + '</div></div>';
  }

  /** o: {subject(id,name), file(id), stage: 고른 단계, all: 과목 모두 보기} */
  function render(d, o) {
    var k = d.kpi, b = d.brief, st = d.reviews.map(function (r) { return r.stageName; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).sort(function (a, c) { return d.cols.indexOf(a) - d.cols.indexOf(c); });
    var rv = d.reviews.filter(function (r) { return !o.stage || r.stageName === o.stage; }), hot = d.rows.filter(function (r) { return r.level === '위험' || r.level === '주의'; }).length, show = o.all || d.rows.length <= 12 ? d.rows : d.rows.slice(0, Math.max(8, Math.min(hot, 14)));
    return '<section class="aip"><div><div class="who1"><b>AI 매니저 Claude</b><span>' + (b ? when(b.at) + ' 점검' + (b.reviewed ? ' · 자료 ' + b.reviewed + '건 검토' : '') : '첫 점검 전') + '</span></div><h2>' + esc(b ? b.headline : '첫 브리핑을 준비하고 있습니다') + '</h2><p class="s">' + esc(b ? b.summary : '아래 위험도와 예상 완료일은 폴더 기록으로 이미 계산되고 있습니다. 첫 점검이 끝나면 Claude의 의견이 여기에 올라옵니다.') + '</p></div><div class="rk num"><div class="l0"><b>' + k['위험'] + '</b><span>위험</span></div><div class="l1"><b>' + k['주의'] + '</b><span>주의</span></div><div class="l2"><b>' + (k['안정'] + k['완료']) + '</b><span>안정</span></div>' + (k['시작 전'] ? '<div><b>' + k['시작 전'] + '</b><span>시작 전</span></div>' : '') + '</div></section>' +
      '<section class="bk"><div class="card kpi"><p>전체 진척도</p><b class="num">' + pct(k.pct) + '</b></div><div class="card kpi"><p>남은 차시</p><b class="num">' + (k.total - k.done).toLocaleString() + ' <small>/ ' + k.total.toLocaleString() + '</small></b></div><div class="card kpi"><p>남은 기간</p><b class="num">' + (k.end ? Math.max(0, Core.diffDays(d.now, k.end)) + '일' : '–') + ' <small>' + md(k.end) + '까지</small></b></div><div class="card kpi"><p>확인 대기 · 수정 중</p><b class="num">' + k.review + ' <small>/ ' + k.fix + '건</small></b></div></section>' +
      (b && b.actions.length ? '<section class="card"><h2>먼저 챙길 일</h2>' + b.actions.map(function (a) { return '<div class="todo1">' + tag(a.level) + '<p>' + esc(a.text) + '</p>' + (a.sid && a.subject ? '<span class="sm">' + o.subject(a.sid, a.subject) + '</span>' : '<span></span>') + '</div>'; }).join('') + '</section>' : '') +
      '<section class="card sec"><h2>과목별 진척과 위험</h2><p class="sub">속도는 일주일에 끝내는 작업(차시 × 단계) 수입니다. 필요 속도보다 최근 속도가 느리면 늦어집니다.</p><div class="rw h"><span></span><span>과목 · 위험 요인 · Claude 의견</span><div class="st8" style="--n:' + d.cols.length + '">' + d.cols.map(function (c) { return '<span>' + cut(c) + '</span>'; }).join('') + '</div><span>진척</span><span>남은 일정</span><span>주간 속도</span><span>예상 완료</span></div>' + show.map(function (r) { return row(r, d, o); }).join('') + (show.length < d.rows.length ? '<p style="text-align:center;margin-top:20px"><button class="btn" data-a="brall">나머지 ' + (d.rows.length - show.length) + '과목 모두 보기</button></p>' : '') + '</section>' +
      (d.reviews.length ? '<section class="card sec"><h2>새 자료 검토 의견</h2><p class="sub">폴더에 올라온 자료를 Claude가 열어 보고 정리한 의견입니다. 확정은 담당자와 교수님이 합니다.</p>' + (st.length > 1 ? '<div class="chips" style="margin-top:18px;margin-bottom:0"><button class="chip" data-a="brst" data-k="" aria-pressed="' + !o.stage + '">전체</button>' + st.map(function (x) { return '<button class="chip" data-a="brst" data-k="' + esc(x) + '" aria-pressed="' + (o.stage === x) + '">' + esc(x) + '</button>'; }).join('') + '</div>' : '') + '<div class="rv">' + rv.slice(0, 24).map(function (r) { return review(r, o); }).join('') + '</div></section>' : '') +
      (d.log.length ? '<section class="card sec"><h2>Claude 점검 기록</h2>' + d.log.map(function (x) { return '<div class="lg1"><span class="b num">' + when(x.at) + '</span><span>' + esc(x.headline) + '</span><span class="sub sm">자료 ' + x.reviewed + '건 검토</span></div>'; }).join('') + '</section>' : '');
  }
  return { render: render, merge: merge, tag: tag, when: when, cut: cut };
})();
