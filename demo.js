/* 시연판: 구글 대신 브라우저 안의 임시 저장소를 쓰고, 엔진(Core)은 실제 시스템과 똑같은 코드를 씁니다. 새로 고치면 처음 상태로 돌아갑니다. */
window.DEMO = (() => {
  const NOW = () => Core.stamp(new Date()), back = m => Core.stamp(new Date(Date.now() - m * 6e4)), today = NOW().slice(0, 10);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const db = { cfg: { badge: 'DSC', title: '콘텐츠 개발 진행관리', project: 'DSC공유대학 2027 콘텐츠 개발', start: Core.addDays(Core.monday(today), -35), end: '', delayGap: '2', nameCheck: '엄격', calendar: '', webhook: '', briefTo: '관리자,주관기관', opinionTo: '관리자,제작', root: '' },
    stages: Core.DEFAULT_STAGES.map(g => ({ ...g })), subjects: Core.dscSubjects(), les: [], lk: {}, files: {}, fl: {}, acts: [], cms: [], brs: [], rvs: [], shoots: [], notes: {}, members: [] };
  const lk = (s, w, l) => s + '|' + w + '|' + l;
  const store = {
    cfg: () => db.cfg, saveCfg: c => Object.assign(db.cfg, c), stages: () => db.stages, saveStages: () => {}, subjects: () => db.subjects,
    putSubject: s => { if (!db.subjects.includes(s)) db.subjects.push(s) }, members: () => db.members,
    putMember: m => { const o = db.members.find(x => x.email === m.email); o ? Object.assign(o, m) : db.members.push(m) },
    lessons: sid => sid ? db.les.filter(x => x.sid === sid) : db.les, lesson: (s, w, l) => db.lk[lk(s, w, l)], putLesson: () => {},
    addLessons: a => a.forEach(x => { db.les.push(x); db.lk[lk(x.sid, x.w, x.l)] = x }),
    files: (s, w, l) => (db.fl[lk(s, w, l)] || []).slice(), file: id => db.files[id] || null,
    putFile: f => { const o = db.files[f.id]; if (o) { const a = db.fl[lk(o.sid, o.w, o.l)]; if (a) a.splice(a.indexOf(o), 1) } const r = o && o !== f ? Object.assign(o, f) : f; db.files[f.id] = r; (db.fl[lk(r.sid, r.w, r.l)] = db.fl[lk(r.sid, r.w, r.l)] || []).push(r) },
    issues: () => Object.values(db.files).filter(f => f.status === '이름확인'),
    acts: o => { const out = []; for (const a of db.acts) { if ((!o.since || a.at >= o.since) && (!o.kind || a.kind === o.kind) && (!o.sids || o.sids[a.sid])) out.push(a); if (o.limit && out.length >= o.limit) break } return out },
    addAct: a => { let i = 0; while (i < db.acts.length && db.acts[i].at > a.at) i++; db.acts.splice(i, 0, a) },
    comments: q => db.cms.filter(c => c.sid === q.sid && c.w === q.w && c.l === q.l && c.stage === q.stage).sort((a, b) => a.at < b.at ? -1 : 1), addComment: c => db.cms.push(c),
    shoots: () => db.shoots.slice().sort((a, b) => a.from < b.from ? -1 : 1), addShoot: x => db.shoots.push(x), delShoot: id => { db.shoots = db.shoots.filter(x => x.id !== id) },
    briefs: n => db.brs.slice(0, n), putBrief: b => db.brs.unshift(b), reviews: q => q.file ? db.rvs.filter(r => r.file === q.file) : db.rvs.slice(0, q.limit), putReview: r => db.rvs.unshift(r), recentFiles: t => Object.values(db.files).filter(f => f.at >= t),
    notes: w => db.notes[w] || {}, putNote: (w, s, t) => { (db.notes[w] = db.notes[w] || {})[s] = t }, folderOf: () => ''
  };
  let n = 0; const media = {}, uid = () => 'd' + (++n);
  const host = { now: NOW, uid, notify() {}, notifyMail() {}, preview: f => media[f.id] || {}, rename: (f, name) => {}, calendar: () => '', calendarDelete() {},
    folderStatus: () => { const s = db.subjects.filter(x => x.use !== 'N'), g = Core.used(db.stages).length, t = 4 + s.reduce((a, x) => a + 1 + x.weeks + x.weeks * x.per * (1 + g), 0); return { total: t, made: t, running: false, root: '', error: '' } } };
  const svc = Core.Service(store, host);

  /* PPT 예시 화면의 진행 막대에서 읽은 값: [원고, 스토리보드, 디자인, 촬영, 편집, 검수] 완료 차시 수 (39차시 중). 8단계로 나눠 씁니다 */
  const BARS = [[39,39,37,32,25,17],[39,39,36,29,24,18],[39,39,39,34,27,22],[39,39,39,33,27,22],[39,39,39,33,25,18],[25,19,12,10,9,9],[39,39,35,28,23,16],[39,39,39,33,25,19],[39,39,39,35,28,22],[39,39,38,31,23,17],[39,34,28,21,12,6],[33,28,20,14,7,2],[39,32,27,17,12,6],[34,27,19,13,6,0],[31,25,18,11,6,0],[36,31,24,18,13,5],[36,30,21,17,10,4],[33,26,19,14,6,0],[36,30,22,16,9,3],[34,31,23,15,8,3],[20,16,9,1,0,0],[23,16,10,3,0,0],[19,13,5,0,0,0],[18,11,4,0,0,0],[22,17,11,3,0,0],[18,13,5,0,0,0],[24,18,10,4,0,0],[22,15,8,1,0,0],[18,13,6,0,0,0]];
  const BY = { src: '교수님', plan: '디자인 담당', tpl: '모션 담당', shoot: '촬영 PD', edit: '편집 PD', book: '교재 담당', sub: '자막 담당', qa: '품질 검수' }, EXT = { src: 'pdf', plan: 'pptx', tpl: 'mp4', shoot: 'mp4', edit: 'mp4', book: 'pdf', sub: 'srt', qa: 'xlsx' }, MB = { src: 2, plan: 24, tpl: 120, shoot: 9000, edit: 640, book: 14, sub: .04, qa: .2 };
  const add = (s, w, l, g, ver, at, review) => { const f = { id: uid(), name: Core.buildName(s, w, l, g, ver, EXT[g.key]), sid: s.id, w, l, stage: g.key, ver, status: '정상', reason: '', suggest: '', review: g.review ? review || '완료' : '', reviewer: g.review && review !== '대기' ? (g.review === '교수' ? '담당 교수' : '운영센터 담당자') : '', reviewedAt: g.review && review !== '대기' ? Core.stamp(new Date(Core.toDate(at).getTime() + 36e5)) : '', by: BY[g.key], byMail: '', at, size: Math.round(MB[g.key] * (.7 + rnd() * .6) * 1e6), mime: '', md5: '', link: '' }; if (f.reviewedAt > NOW()) f.reviewedAt = at; store.putFile(f); return f };

  db.subjects.forEach((s, i) => {
    const b = BARS[i], has = { src: b[0], plan: b[1], tpl: b[2], shoot: b[3], edit: Math.min(b[3], b[4] + 1), book: b[4], sub: Math.round((b[4] + b[5]) / 2), qa: b[5] }, late = i === 17 ? 3 : i === 26 ? 4 : 0, step = b[5] ? 35 / b[5] : 7;
    s.prof = i === 5 ? '○○○' : ''; const list = [];
    for (let w = 1, k = 0; w <= 13; w++) for (let l = 1; l <= 3; l++, k++) { const le = Core.blankLesson(s.id, w, l, Core.addDays(today, late ? Math.round((k - late + .5) * 7) : Math.round((k - b[5] + (b[5] ? 1 : 2)) * Math.min(step, 9) + (k < b[5] ? -1 : 1)))); list.push(le) }
    store.addLessons(list); s.first = list[0].due;
    list.forEach((le, k) => db.stages.forEach((g, gi) => {
      let c = has[g.key], st = k < c ? 3 : 0;
      if (i === 5 && g.key === 'plan') st = k < 9 || (k > 9 && k < 14) ? 3 : k === 9 ? 1 : 0;
      if (i === 5 && g.key === 'tpl') st = k < 9 || k === 10 || k === 11 ? 3 : 0;
      if (i === 5 && g.key === 'shoot') st = k < 9 || k === 10 ? 3 : 0;
      if (i === 5 && ['edit', 'book', 'sub', 'qa'].includes(g.key)) st = k < 9 ? 3 : 0;
      if (!st && k === c && i !== 5 && ['plan', 'tpl', 'edit', 'book', 'qa'].includes(g.key) && gi && k < 39 && k < has[db.stages[gi - 1].key] && rnd() < .3) st = rnd() < .22 ? 2 : 1;
      if (!st) return;
      const age = st === 3 ? (c - 1 - k) * (b[5] ? step : late ? 6 : 3) * 1440 * .8 + 300 + rnd() * 5200 : 200 + rnd() * 6000, at = back(Math.max(25, Math.min(age, 60 * 1440))), v = g.key === 'shoot' ? 1 : 1 + (rnd() < .4 ? 1 : 0) + (rnd() < .12 ? 1 : 0);
      if (i === 5 && k === 9 && g.key === 'plan') return;
      for (let x = 1; x < v; x++) add(s, le.w, le.l, g, x, Core.stamp(new Date(Core.toDate(at).getTime() - (v - x) * 26 * 36e5)), '완료');
      const f = add(s, le.w, le.l, g, v, at, st === 3 ? '완료' : st === 1 ? '대기' : '수정');
      le.st[g.key] = st; le.ver[g.key] = v; le.file[g.key] = f.id; le.when[g.key] = at;
      if (st === 2) db.cms.push({ id: uid(), file: f.id, sid: s.id, w: le.w, l: le.l, stage: g.key, ver: v, who: '담당 교수', role: '교수', at: f.reviewedAt, pos: g.key === 'edit' ? '03:12' : '4쪽', text: g.key === 'edit' ? '자막과 내레이션이 어긋납니다. 맞춰 주세요.' : '그래프 축 이름이 빠져 있습니다. 넣어 주세요.', fix: 'Y' });
      db.acts.push({ kind: 'upload', at, sid: s.id, w: le.w, l: le.l, stage: g.key, who: f.by, text: g.name + ' v' + v + ' 업로드', result: st === 3 ? '' : g.review === '교수' ? '교수님께 확인 요청' : '주관기관에 확인 요청', file: f.id });
    }));
    list.forEach((le, k) => { if (Core.isDone(le, db.stages)) { const z = Math.max(1, Math.round((b[5] - 1 - k) * step)); le.doneAt = k === b[5] - 1 ? back(700) : Core.stamp(new Date(Date.now() - z * 864e5)) } });
  });
  /* PPT 4번 화면의 이야기: 반도체 공정 4주차 1차시 디자인 v1 → 의견 → v2 */
  { const s = db.subjects[5], g = db.stages[1], le = store.lesson('s6', 4, 1), f1 = add(s, 4, 1, g, 1, back(1700), '수정'), f2 = add(s, 4, 1, g, 2, back(9), '대기');
    le.st.plan = 1; le.ver.plan = 2; le.file.plan = f2.id; le.when.plan = f2.at; media[f1.id] = media[f2.id] = { img: 'sample.jpg' };
    db.cms.push({ id: uid(), file: f1.id, sid: 's6', w: 4, l: 1, stage: 'plan', ver: 1, who: '○○○ 교수', role: '교수', at: back(1500), pos: '2쪽', text: '「레지스트」를 「감광액」으로 통일해 주세요.', fix: 'Y' }, { id: uid(), file: f2.id, sid: 's6', w: 4, l: 1, stage: 'plan', ver: 2, who: '디자인 담당', role: '제작', at: back(8), pos: '', text: '반영했습니다. v2로 다시 올렸습니다.', fix: 'N' });
    db.acts.push({ kind: 'upload', at: f2.at, sid: 's6', w: 4, l: 1, stage: 'plan', who: '디자인 담당', text: '디자인교안 v2 업로드', result: '교수님께 확인 요청', file: f2.id }, { kind: 'fix', at: back(1500), sid: 's6', w: 4, l: 1, stage: 'plan', who: '○○○ 교수', text: '수정 요청 — 디자인교안 v1', result: '디자인교안 담당자에게 알림', file: f1.id }, { kind: 'late', at: back(1600), sid: 's6', w: 9, l: 2, stage: 'src', who: '자동 점검', text: '지연 경고 — 원고 1건', result: '계획보다 최대 2일 늦음 · 담당자에게 알림', file: '' }); }
  db.acts.sort((a, b) => a.at < b.at ? 1 : -1);
  [['이차전지개론_07주2차시_디자인교안.pptx', 's11', 7, 2, 'plan', 95], ['최종_진짜최종.mp4', 's16', 5, 1, 'edit', 210], ['생화학_12주3차시_교재_v2.pdf', 's9', 11, 3, 'book', 330]].forEach(x => svc.ingest({ id: uid(), name: x[0], where: { sid: x[1], w: x[2], l: x[3], stage: x[4] }, by: BY[x[4]], at: back(x[5]), size: 21e6 }));
  [['s6', 18, 10, 13, '대전 거점 스튜디오', '4주차 1·3차시'], ['s11', 9, 14, 17, '대전 거점 스튜디오', '8주차 1~3차시'], ['s16', 11, 10, 12, '출장 촬영', '7주차 1~2차시'], ['s19', 4, 9, 12, '세종 거점 스튜디오', '6주차 2~3차시']].forEach(x => { const d = Core.addDays(today, x[1]); db.shoots.push({ id: uid(), sid: x[0], from: `${d} ${Core.p2(x[2])}:00:00`, to: `${d} ${Core.p2(x[3])}:00:00`, place: x[4], range: x[5], memo: '', event: '' }) });
  db.notes[Core.monday(today)] = { s18: '교안 디자인 인력 1명 추가 투입, 다음 주까지 3차시 만회' };

  const USERS = { 관리자: { name: '총괄 PM', role: '관리자', email: 'pm@example.com', subjects: '전체', stages: '전체' }, 주관기관: { name: '운영센터 담당자', role: '주관기관', email: 'center@example.com', subjects: '전체', stages: '' }, 교수님: { name: '○○○ 교수', role: '교수', email: 'prof@example.com', subjects: '6', stages: '' }, 제작진: { name: '디자인 담당', role: '제작', email: 'design@example.com', subjects: '전체', stages: '디자인교안' } };
  Object.values(USERS).forEach(u => db.members.push({ ...u, title: '', mail: 'Y', use: 'Y' }));
  /* 예시 브리핑: 위쪽 예시 데이터를 엔진이 계산한 값으로 문장을 만듭니다 */
  {
    const OP = { src: ['보완', '학습 목표와 본문 흐름이 잘 맞습니다. 핵심 용어 두 개의 표기가 앞뒤로 다릅니다.', ['3쪽과 7쪽의 용어 표기를 하나로 통일', '5쪽 표의 출처 추가'], '본문 전체'], plan: ['좋음', '한 화면에 한 개념만 담겨 읽기 편합니다. 도식과 설명의 순서도 원고와 같습니다.', [], '화면 24장 전체'], tpl: ['보완', '과목 색상과 로고 위치는 맞습니다. 제목이 두 줄이 되면 하단 자막과 가까워집니다.', ['긴 제목은 글자 크기를 한 단계 줄이기'], '대표 화면 6장'], shoot: ['좋음', '초점과 노출이 고르고 시선 처리도 자연스럽습니다.', [], '화면 표본 12장'], edit: ['수정 필요', '전체 흐름은 좋지만 중간에 자막과 화면 내용이 어긋나는 구간이 있습니다.', ['03:12 자막이 다음 화면 내용보다 먼저 나옴', '11:40 도식이 읽기 전에 넘어감 (2초 더 머물기)'], '화면 표본 30장과 자막 전체'], book: ['보완', '강의 내용이 빠짐없이 들어갔습니다. 그림 번호가 한 곳에서 건너뜁니다.', ['그림 4-3 다음 번호가 4-5로 표시됨'], '본문 전체'], sub: ['좋음', '한 줄 길이와 띄어쓰기가 기준에 맞습니다.', [], '자막 전체'], qa: ['보완', '지적 사항이 정리되어 있으나 처리 결과가 비어 있습니다.', ['항목별 처리 결과와 날짜 채우기'], '의견서 전체'] };
    const real = host.now, H = [[4320, '원고가 예정대로 들어오고 있습니다'], [2880, '배터리 분야의 교안 확인이 늦어지고 있습니다'], [1440, '모빌리티 전동화 시스템이 계획보다 뒤처지기 시작했습니다']];
    H.forEach(h => db.brs.unshift({ id: uid(), at: back(h[0]), data: { headline: h[1], summary: '', actions: [], subjects: [], seen: 14, reviewed: 9 } }));
    host.now = () => back(38);
    const pk = svc.sourcePack(), bad = pk.subjects.filter(x => x.level === '위험'), mid = pk.subjects.filter(x => x.level === '주의'), pick = {}, gap = x => -x.gap;
    pk.newFiles.forEach(f => { if (!pick[f.stage] && f.kind === '정상') pick[f.stage] = f }); const f6 = pk.newFiles.find(f => f.sid === 's6' && f.stage === 'plan'); if (f6) pick.plan = f6;
    const files = Object.values(pick).map(f => { const o = OP[f.stage]; return { id: f.id, grade: o[0], summary: o[1], fix: o[2], scope: o[3] } });
    if (f6) Object.assign(files.find(x => x.id === f6.id), { grade: '좋음', summary: '교수님 의견대로 「감광액」으로 용어가 통일됐습니다. 노광 단계를 강조한 색 대비도 분명합니다.', scope: '화면 24장 전체' });
    svc.takeBrief(uid(), { headline: `${bad.slice(0, 2).map(x => x.name).join(', ')} ${bad.length > 2 ? '등 ' + bad.length + '과목이' : '두 과목이'} 가장 급합니다`, summary: `전체 ${pk.subjects.length}과목 중 ${bad.length}과목이 위험, ${mid.length}과목이 주의 단계입니다. 늦어지는 까닭은 대부분 교안 확인과 촬영 사이에서 생깁니다. 교수님 확인을 이번 주 안에 마치면 촬영 일정은 지킬 수 있습니다.`, seen: pk.newFilesTotal, files,
      actions: [...bad.slice(0, 2).map(x => ({ level: '위험', sid: x.id, text: gap(x) > 0 ? `${x.name}: 계획보다 ${gap(x)}차시 늦었습니다. 다음 주 촬영을 하루 더 잡아 주세요.` : `${x.name}: ${x.why[0]}. 작업 순서를 다시 조정해 주세요.` })), { level: '주의', sid: 's6', text: '반도체 공정 4주차 1차시 디자인교안 v2가 교수님 확인을 기다립니다. 확인되면 4주차 촬영을 바로 시작할 수 있습니다.' }, { level: '주의', text: `이름이 규칙과 다른 파일 ${pk.nameIssues.length}개가 진행률에 빠져 있습니다. 「관리 > 이름 확인」에서 한 번에 고칠 수 있습니다.` }],
      subjects: pk.subjects.map(x => ({ sid: x.id, ...(x.level === '위험' ? { comment: '앞 단계가 막혀 뒤 단계가 함께 밀리고 있습니다.', next: '막힌 차시부터 먼저 확인' } : /이름/.test(x.why[0]) ? { comment: '이름이 규칙과 다른 파일 때문에 진척이 덜 잡힙니다.', next: '파일 이름 고치기' } : /수정|확인/.test(x.why[0]) ? { comment: '속도는 괜찮지만 확인과 수정이 쌓이고 있습니다.', next: '대기 중인 자료부터 처리' } : /속도/.test(x.why[0]) ? { comment: '초반 속도가 필요 속도보다 느립니다.', next: '원고와 교안 일정 당기기' } : /기한/.test(x.why[0] || '') ? { comment: '기한이 지난 작업만 정리하면 정상 속도로 돌아옵니다.', next: '지난 작업부터 마감' } : { comment: '', next: '' }) })) });
    host.now = real;
  }
  let me = '관리자', synced = Date.now() - 12e4, picked = null; const clone = x => JSON.parse(JSON.stringify(x));

  async function excel(p) {
    if (!window.ExcelJS) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'exceljs.min.js'; s.onload = ok; s.onerror = () => no(Error('엑셀 기능을 불러오지 못했습니다.')); document.head.append(s) });
    const r = svc.call('report', p, USERS[me]), wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('주간보고', { views: [{ state: 'frozen', ySplit: 4 }] });
    ws.columns = [8, 34, 26, 12, 10, 10, 12, 12, 10, 12, 48].map(width => ({ width })); ws.addRow([r.project + ' 주간보고 (시연용 예시 데이터)']).font = { size: 16, bold: true }; ws.addRow([`사업 ${r.no}주차 · ${r.from} ~ ${r.to}`]); ws.addRow([]);
    const h = ws.addRow(['번호', '과목', '분야', '계획', '실적', '차이', '누적 완료', '전체 차시', '진행률', '상태', '대책 · 비고']); h.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F1B2D' } } });
    r.rows.forEach(x => { const w = ws.addRow([x.no, x.name, x.group, x.plan, x.real, x.diff, x.done, x.total, x.pct, x.state, x.note]); w.getCell(9).numFmt = '0%'; if (x.state === '지연') w.eachCell({ includeEmpty: true }, c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDECEC' } } }) });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = `주간보고_${r.from}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return { saved: true };
  }
  const EXTRA = {
    syncNow: () => { synced = Date.now(); return { applied: 0 } }, startFolders: () => host.folderStatus(), grant: () => ({ added: 0, removed: 0, failed: ['시연판에서는 드라이브 권한을 바꾸지 않습니다'] }),
    reportExport: p => p.kind === 'xlsx' ? excel(p) : { demo: 'PDF는 구글 서버가 만들기 때문에 실제 시스템에서만 나옵니다. 시연판에서는 엑셀을 눌러 보세요.' }
  };
  async function call(a, p) {
    db.cfg.sync = Core.stamp(new Date(synced)); if (Date.now() - synced > 3e5) synced = Date.now();
    await new Promise(r => setTimeout(r, 90)); return clone(Object.prototype.hasOwnProperty.call(EXTRA, a) ? await EXTRA[a](p) : svc.call(a, p, USERS[me]));
  }

  /* 위쪽 시연 띠와 「파일 올려보기」 */
  const strip = () => { document.getElementById('demo').innerHTML = `<div class="demo"><div class="in"><b>시연판 · 예시 데이터</b><div class="seg" role="group" aria-label="보는 사람 바꾸기">${Object.keys(USERS).map(k => `<button data-role="${k}" aria-pressed="${k === me}">${k}</button>`).join('')}</div><button class="btn" id="dm-up">파일 올려보기</button></div></div>` };
  const sel = id => document.getElementById(id).value;
  const nextName = () => { const s = db.subjects.find(x => x.id === sel('du-s')), g = db.stages.find(x => x.key === sel('du-g')), le = store.lesson(s.id, +sel('du-w'), +sel('du-l')); return Core.buildName(s, le.w, le.l, g, (le.ver[g.key] || 0) + 1, EXT[g.key]) };
  function openUp() {
    const { pop, opt, X, B, V } = PMS, subs = B.subjects, sid = V.sid || (subs.find(s => s.id === 's6') || subs[0]).id, o = (n, t) => opt([...Array(n)].map((_, i) => [i + 1, i + 1 + t]), t === '주차' ? 5 : 1); picked = null;
    pop(`<div class="t"><h2>파일 올려보기</h2>${X}</div><p class="sub">어느 폴더에 어떤 이름으로 올렸는지에 따라 대시보드가 어떻게 바뀌는지 볼 수 있습니다. 실제 파일은 어디로도 전송되지 않습니다.</p><form class="form" data-f="demo-up" style="margin-top:20px"><label class="f wide">올릴 폴더 — 과목<select id="du-s">${opt(subs.map(s => [s.id, s.name]), sid)}</select></label><label class="f">주차<select id="du-w">${o(13, '주차')}</select></label><label class="f">차시<select id="du-l">${o(3, '차시')}</select></label><label class="f">단계 폴더<select id="du-g">${opt(db.stages.map(g => [g.key, g.no + '_' + g.name]), 'plan')}</select></label><label class="f wide">파일 이름<input id="du-n" required autocomplete="off"></label><div class="wide acts"><button type="button" class="btn sml" data-try="ok">규칙대로</button><button type="button" class="btn sml" data-try="nov">버전 빠뜨리기</button><button type="button" class="btn sml" data-try="bad">다른 주차 이름으로</button><button type="button" class="btn sml" data-try="ref">참고 자료로</button></div><label class="drop wide" id="du-d">내 PC의 파일을 끌어다 놓거나 눌러서 골라도 됩니다<input type="file" class="sr" id="du-f"></label><button class="btn pri wide">이 이름으로 올리기</button></form><div id="du-o"></div>`);
    document.getElementById('du-n').value = nextName();
  }
  document.addEventListener('click', e => {
    const r = e.target.closest('[data-role]'), t = e.target.closest('[data-try]');
    if (r) { me = r.dataset.role; strip(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); try { history.replaceState(null, '', '#' + (me === '교수님' || me === '제작진' ? 'todo' : 'dash')) } catch (x) {} PMS.boot() }
    if (e.target.closest('#dm-up')) openUp();
    if (t) { const n = nextName(), w = +sel('du-w'); document.getElementById('du-n').value = { ok: n, nov: n.replace(/_v\d+/, ''), bad: n.replace(/_\d+주/, '_' + Core.p2(w % 13 + 1) + '주'), ref: n.replace(/_v\d+\.\w+$/, '_참고이미지.jpg') }[t.dataset.try] }
  });
  const take = f => { if (!f) return; picked = f; const x = /\.(\w+)$/.exec(f.name); document.getElementById('du-n').value = Core.nfc(f.name); document.getElementById('du-d').firstChild.textContent = f.name; if (x) document.querySelectorAll('[data-try]').forEach(b => { b.hidden = false }) };
  document.addEventListener('change', e => { if (/^du-[swlg]$/.test(e.target.id)) document.getElementById('du-n').value = nextName(); if (e.target.id === 'du-f') take(e.target.files[0]) });
  for (const k of ['dragover', 'dragleave', 'drop']) document.addEventListener(k, e => { const d = e.target.closest && e.target.closest('#du-d'); if (k !== 'dragleave') e.preventDefault(); if (d) { d.classList.toggle('on', k === 'dragover'); if (k === 'drop') take(e.dataTransfer.files[0]) } });
  async function submit(k) {
    if (k !== 'demo-up') return; const g = db.stages.find(x => x.key === sel('du-g')), id = uid(), who = me === '교수님' ? '○○○ 교수' : BY[g.key], where = { sid: sel('du-s'), w: +sel('du-w'), l: +sel('du-l'), stage: g.key };
    if (picked && /^(image|video)\//.test(picked.type)) media[id] = { [picked.type.startsWith('image') ? 'img' : 'video']: URL.createObjectURL(picked) };
    const r = svc.ingest({ id, name: sel('du-n'), where, by: who, at: NOW(), size: picked ? picked.size : MB[g.key] * 1e6 }), j = r.judge, s = db.subjects.find(x => x.id === where.sid), c = j.parsed; synced = Date.now(); picked = null;
    const pg = db.stages.find(x => x.key === c.stage), out = { status: r.status, reason: j.reason, suggest: j.suggest, subject: (db.subjects.find(x => x.id === c.sid) || {}).name, w: c.w, l: c.l, stage: pg && pg.name, ver: c.ver, col: g.col };
    document.getElementById('du-o').innerHTML = `<h3 style="margin-top:26px">시스템이 읽어 낸 내용</h3>${PMS.parsed(out)}${r.result ? `<p class="b" style="margin-top:12px">→ ${PMS.esc(r.result)}</p>` : ''}<div class="acts"><a class="btn pri" href="#subject-${s.no}">${PMS.esc(s.name)} 현황 보기</a><button type="button" class="btn" data-a="file" data-id="${id}">올린 파일 열기</button></div>`;
    document.getElementById('du-o').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); PMS.refresh();
  }
  return { call, submit, pack: () => svc.sourcePack(), start() { strip(); PMS.boot() } };
})();
