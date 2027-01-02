{
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const app=$('#app'), form=$('#form');
const STAGES=[['ms','원고','#5a63c9'],['sb','스토리보드','#8a4fd0'],['sh','촬영','#22b3bd'],['dv','개발','#e8a021'],['rv','검수','#35bf78']];
const ROUNDS=['1차 검수','2차 검수','최종 검수'];          // 검수 차수. 차수를 바꾸려면 여기만 고치면 된다.
const S={project:null,courses:[],lessons:[],caps:[],loaded:new Set(),err:'',open:new Set(),desc:false,todo:false,lesson:null};
let db=null,assets=null,user=null,downloads=null,me=null,canWrite=true,canManage=false,names={};
const local={};                                             // 차시별로 이 컴퓨터에서 연 영상 (업로드하지 않음)

const I={cam:'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4',play:'M7 4l13 8-13 8z',pause:'M8 5v14M16 5v14',stop:'M6 6h12v12H6z',back:'M11 6l-7 6 7 6zM20 6l-7 6 7 6z',fwd:'M13 6l7 6-7 6zM4 6l7 6-7 6z',vol:'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6',mute:'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6',full:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',check:'M4 12l6 6L20 6',x:'M5 5l14 14M19 5L5 19',zoom:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l5 5M11 8v6M8 11h6',sort:'M7 4v16M3 16l4 4 4-4M14 6h7M14 12h5M14 18h3',eye:'M3 3l18 18M10 5.3A10 10 0 0 1 22 12a14 14 0 0 1-3 4M6 7a14 14 0 0 0-4 5c2 4 6 7 10 7a10 10 0 0 0 4-1',list:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',arrow:'M6 3l13 8-6 1.5L10 19z',pen:'M4 20l1-5L16 4l4 4L9 19z',rect:'M4 6h16v12H4z',oval:'M12 19a9 7 0 1 0 0-14 9 7 0 0 0 0 14',undo:'M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3',redo:'M16 5l4 4-4 4M20 9H10a6 6 0 0 0 0 12h3',save:'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',plus:'M12 5v14M5 12h14',edit:'M4 20h4L20 8l-4-4L4 16z',file:'M4 6h6l2 2h8v11H4z',left:'M15 5l-7 7 7 7',down:'M12 4v11M7 11l5 5 5-5M5 20h14',search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l5 5'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const ib=(act,n,label,txt='',cls='',x='')=>`<button type="button" data-a="${act}" class="${cls}" title="${label}" aria-label="${label}" ${x}>${ic(n)}${txt}</button>`;
const tm=t=>{t=Math.max(0,Math.floor(t||0));const h=Math.floor(t/3600),p=n=>String(n).padStart(2,'0');return(h?h+':':'')+p(Math.floor(t%3600/60))+':'+p(t%60)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=v=>Math.min(100,Math.max(0,Number(v)||0)), p1=v=>Math.round(v*10)/10+'%';
const val=(l,k)=>k==='rv'?Math.min(ROUNDS.length,l.rounds||0)/ROUNDS.length*100:num(l[k]);
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const rate=l=>avg(STAGES.map(s=>val(l,s[0])));
const open=c=>(c.items||[]).some(i=>!i.done);
const capsOf=id=>S.caps.filter(c=>c.lessonId===id);
const lessonsOf=id=>S.lessons.filter(l=>l.courseId===id).sort((a,b)=>String(a.no).localeCompare(String(b.no),'ko',{numeric:true}));
let tt;const toast=(m,bad)=>{const e=$('#toast');(($('dialog[open]'))||document.body).append(e);e.textContent=m;e.className='on'+(bad?' bad':'');clearTimeout(tt);tt=setTimeout(()=>e.className='',bad?6000:2800)};
const why=e=>e?.code==='quota_exceeded'?'저장 공간이 가득 찼습니다.':e?.code==='invalid_argument'?'저장 권한이 없거나 내용이 너무 큽니다.':'저장하지 못했습니다. 잠시 후 다시 시도해 주세요.';
const write=async(fn,ok)=>{if(!db){toast('저장소에 연결되지 않아 저장할 수 없습니다.',1);return false}try{await fn();if(ok)toast(ok);return true}catch(e){toast(why(e),1);return false}};

/* ---------- 제작 현황 ---------- */
function dash(){
 const L=S.lessons, all=avg(L.map(rate)), done=L.filter(l=>(l.rounds||0)>=ROUNDS.length).length;
 const dl=S.project?.deadline; let d='미지정';
 if(/^\d{4}-\d\d-\d\d$/.test(dl||'')){const[y,m,q]=dl.split('-').map(Number),n=new Date();const k=Math.round((new Date(y,m-1,q)-new Date(n.getFullYear(),n.getMonth(),n.getDate()))/864e5);d=k<0?'마감일 경과':k?'D-'+k:'오늘 마감'}
 const ready=['project','courses','lessons','captures'].every(k=>S.loaded.has(k));
 const stg=(ls,bars)=>`<div class="stages">${STAGES.map(([k,n,c])=>{const v=avg(ls.map(l=>val(l,k)));return`<div>${n}${bars?`<div class="bar" style="--c:${c}"><i style="width:${v}%"></i></div>`:' '}<b>${p1(v)}</b></div>`}).join('')}</div>`;
 app.innerHTML=`<div class="top"><div><span class="lg"><img class="mp" src="../metapilot.svg" alt="AI 에이전트 메타파일럿" width="128" height="28"><img class="mp ex" src="../elics.png" alt="엘릭스" width="65" height="28"></span><h1>${esc(S.project?.name||'콘텐츠 검수 시스템')}</h1>${canManage?ib('project','edit','사업 정보 수정','사업 정보')+ib('reset','undo','시연 내용을 처음 상태로 되돌리기','처음 상태로'):''}</div></div><main>
 ${S.err?`<p class="empty">${esc(S.err)}</p>`:''}
 <div class="tiles"><div><b>${p1(all)}</b><span>전체 진행률</span></div><div><b>${done}<small> / ${L.length}</small></b><span>검수 완료 차시</span></div><div><b>${S.caps.filter(open).length}</b><span>미수정 검수내역</span></div><div><b>${d}</b><span>${dl?'마감 '+esc(dl.replaceAll('-','.')):'마감일'}</span></div></div>
 <section class="all" aria-label="전체 진행률"><div class="bar"><i style="width:${all}%"></i></div>${stg(L)}</section>
 <div class="head"><h2>과목별 제작 현황</h2>${canManage?ib('course','plus','과정 추가','과정 추가'):''}</div>
 ${S.courses.map((c,i)=>{const ls=lessonsOf(c.id),o=S.open.has(c.id);return`<article class="course"><div class="crow"><div class="cover" style="--h:${215+i*47}">${esc(c.title)}</div><div class="cinfo"><header><h3>${esc(c.title)}</h3><span class="note">${c.teacher?esc(c.teacher)+' · ':''}${ls.length}차시</span><span class="sp"></span><span class="pct">${p1(avg(ls.map(rate)))}</span>${canManage?ib('course','edit','과정 수정','','',`data-id="${esc(c.id)}"`):''}${ib('open','list','차시 상세','차시 상세','',`data-id="${esc(c.id)}" aria-expanded="${o}"`)}</header>${stg(ls,1)}</div></div>
 ${o?`<div class="tw"><table><thead><tr><th>차시</th><th>제목</th><th>원고</th><th>SB</th><th>촬영</th><th>개발</th><th>검수</th><th>공정률</th><th>작업</th></tr></thead><tbody>${ls.map(l=>{const n=capsOf(l.id).reduce((a,k)=>a+(k.items||[]).length,0);return`<tr><td>${esc(l.no)}</td><td>${esc(l.title)}</td>${STAGES.map(s=>`<td>${p1(val(l,s[0]))}</td>`).join('')}<td><b>${Math.round(rate(l))}%</b></td><td><div class="act">${ib('review','search',esc(l.no)+' 검수','검수'+(n?` <em>${n}</em>`:''),'go',`data-id="${esc(l.id)}"`)}${canManage?ib('lesson','edit',esc(l.no)+' 차시 수정','','',`data-id="${esc(l.id)}"`):''}</div></td></tr>`}).join('')}</tbody></table>${ls.length?'':'<p class="note">등록된 차시가 없습니다.</p>'}${canManage?`<p>${ib('lesson','plus','차시 추가','차시 추가','',`data-c="${esc(c.id)}"`)}</p>`:''}</div>`:''}</article>`}).join('')}
 ${!S.courses.length&&!S.err?`<div class="empty">${ready?'아직 등록된 과정이 없습니다. 과정을 추가하면 여기에 제작 현황이 표시됩니다.':'과정 정보를 불러오는 중입니다.'}</div>`:''}
 ${S.project?.note?`<p class="note">${esc(S.project.note)}</p>`:''}</main>`;
}

/* ---------- 입력 창 ---------- */
function ask(title,body,onSave,{ok='저장',del,msg}={}){
 form.innerHTML=`<form method="dialog"><h2>${esc(title)}</h2>${msg?`<p>${esc(msg)}</p>`:''}${body}<div class="row">${del?'<button type="button" class="del" id="f-del">삭제</button>':''}<span class="sp"></span><button type="button" id="f-no">취소</button><button type="submit" class="go" id="f-ok">${ok}</button></div></form>`;
 let sure=0;
 $('#f-no').onclick=()=>form.close();
 if(del)$('#f-del').onclick=async e=>{if(!sure++){e.target.textContent='한 번 더 누르면 삭제됩니다';return}if(await del()!==false)form.close()};
 $('form',form).onsubmit=async e=>{e.preventDefault();const b=$('#f-ok');b.disabled=true;const r=await onSave(id=>$('#'+id).value.trim());b.disabled=false;if(r!==false)form.close()};
 form.showModal();
}
form.addEventListener('close',()=>document.body.append($('#toast')));   // 알림이 입력 창과 함께 지워지지 않게 되돌린다
const inp=(id,l,v='',x='')=>`<label>${l}<input id="${id}" value="${esc(v)}" ${x}></label>`;
const editProject=()=>ask('사업 정보',inp('p-name','사업명',S.project?.name,'required')+inp('p-dl','마감일',S.project?.deadline,'type="date"'),g=>write(()=>db.doc('project/main').set({...(S.project||{}),name:g('p-name'),deadline:g('p-dl')}),'저장했습니다.'));
function editCourse(id){
 const c=S.courses.find(x=>x.id===id);
 ask(c?'과정 수정':'과정 추가',inp('c-title','과정명',c?.title,'required')+inp('c-teacher','담당 교수',c?.teacher),async g=>{const k=c?.id||uid();const{id:_,...o}=c||{order:Date.now()};S.open.add(k);return write(()=>db.doc('courses/'+k).set({...o,title:g('c-title'),teacher:g('c-teacher')}),'저장했습니다.')},
 {del:c&&(()=>{if(lessonsOf(id).length){toast('차시가 남아 있는 과정은 삭제할 수 없습니다. 차시를 먼저 삭제해 주세요.',1);return false}return write(()=>db.doc('courses/'+id).delete(),'삭제했습니다.')})});
}
function editLesson(id,courseId){
 const l=S.lessons.find(x=>x.id===id);
 ask(l?'차시 수정':'차시 추가',inp('l-no','차시 번호',l?.no,'required placeholder="예: 1-1"')+inp('l-title','제목',l?.title,'required')+`<div class="four">${STAGES.slice(0,4).map(s=>inp('l-'+s[0],s[1]+' %',l?num(l[s[0]]):0,'type="number" min="0" max="100"')).join('')}</div><label>검수 단계<select id="l-rounds">${['검수 전',...ROUNDS.map(r=>r+' 완료')].map((t,i)=>`<option value="${i}" ${i===(l?.rounds||0)?'selected':''}>${t}</option>`).join('')}</select></label>${assets?`<label>검수할 영상 (MP4, 32MB 이하)<input type="file" id="l-file" accept="video/mp4,video/webm"></label><p class="note">${l?.video?'등록된 영상이 있습니다. 새 파일을 고르면 교체됩니다. ':''}더 큰 파일은 검수 화면의 "내 컴퓨터 영상 열기"로 볼 수 있습니다.</p>`:''}`,
 async g=>{const k=l?.id||uid();const{id:_,...o}=l||{courseId};let video=o.video||null;const f=$('#l-file')?.files[0];
  if(f){if(f.size>32*1048576){toast('영상이 32MB보다 큽니다. 용량을 줄이거나 검수 화면에서 내 컴퓨터 영상으로 열어 주세요.',1);return false}$('#f-ok').textContent='영상 올리는 중';try{video={asset:(await assets.upload(f)).id,name:f.name}}catch(e){toast(e?.message||'영상을 올리지 못했습니다.',1);$('#f-ok').textContent='저장';return false}}
  const n={...o,no:g('l-no'),title:g('l-title'),rounds:+g('l-rounds'),video};STAGES.slice(0,4).forEach(s=>n[s[0]]=num(g('l-'+s[0])));return write(()=>db.doc('lessons/'+k).set(n),'저장했습니다.')},
 {del:l&&(()=>{if(capsOf(id).length){toast('검수내역이 남아 있는 차시는 삭제할 수 없습니다.',1);return false}return write(()=>db.doc('lessons/'+id).delete(),'삭제했습니다.')})});
}

/* ---------- 검수 화면 ---------- */
let vid=null,vurl='',vlesson=null,vtoken=0;
const L=()=>S.lessons.find(l=>l.id===S.lesson);
function review(){
 const l=L(),c=S.courses.find(x=>x.id===l.courseId);vlesson=l.id;S.todo=false;
 app.innerHTML=`<div class="rv"><div class="rtop">${ib('home','left','제작 현황으로','제작 현황')}<span>${esc(c?.title||'')}</span><b>${esc(l.no)} ${esc(l.title)}</b>${ib('ppt','down','검수내역 PPT 내려받기','PPT 내려받기')}</div>
 <section class="play" id="play"><div class="screen"><video id="video" playsinline preload="auto"></video><button type="button" class="big" data-a="toggle" aria-label="재생" hidden>${ic('play')}</button><div class="novid" id="novid"></div><div class="fit" id="e-fit"></div></div>
 <div class="tl"><input type="range" id="seek" min="0" max="1000" value="0" step="1" aria-label="재생 위치"><div id="marks"></div></div>
 <div class="ctl">${ib('toggle','play','재생 또는 일시정지 (스페이스)','','','id="pp"')}${ib('stop','stop','정지')}${ib('back','back','5초 뒤로 (←)')}${ib('fwd','fwd','5초 앞으로 (→)')}${ib('mute','vol','소리 끄기 또는 켜기','','','id="mu"')}<span class="time" id="time">00:00 / 00:00</span><button type="button" data-a="slow" aria-label="느리게">−</button><span class="time" id="rate">1.0x</span><button type="button" data-a="fast" aria-label="빠르게">+</button><span class="sp"></span>${ib('cap','cam','현재 화면 캡처 (C)','캡처','cam')}${ib('round','check','검수 단계 완료','<span id="rlabel"></span>','rnd')}${ib('file','file','내 컴퓨터 영상 열기','내 컴퓨터 영상')}<input type="file" id="v-file" accept="video/*" hidden>${ib('full','full','전체 화면')}</div></section>
 <aside class="side"><header><h2>검수내역 <span id="cnt"></span></h2>${ib('sort','sort','시간순 재정렬','<span id="slabel"></span>')}${ib('todo','eye','수정 완료 항목 숨기기','미수정만','','aria-pressed="false"')}</header><div id="list"></div><section class="notes" id="e-side" aria-label="수정사항 작성"></section></aside></div>`;
 vid=$('#video');const v=vid,sk=$('#seek');
 const tick=()=>{const d=v.duration||0;$('#time').textContent=tm(v.currentTime)+' / '+tm(d);const p=d?v.currentTime/d:0;sk.value=p*1000;sk.style.setProperty('--p',p*100+'%')};
 v.ontimeupdate=v.onseeked=tick;v.onloadedmetadata=()=>{tick();marks();$('.big').hidden=false;$('#novid').hidden=true};
 v.onseeking=()=>leave();v.onplay=v.onpause=()=>{if(!v.paused)leave();$('#pp').innerHTML=ic(v.paused?'play':'pause');$('.big').hidden=!v.paused};
 v.onerror=()=>{if(v.getAttribute('src'))novid('이 영상을 재생할 수 없습니다. MP4(H.264) 파일인지 확인해 주세요.')};
 sk.oninput=()=>{if(v.duration)v.currentTime=sk.value/1000*v.duration};
 $('#v-file').onchange=e=>{const f=e.target.files[0];if(f){local[l.id]=f;loadVideo()}};
 list();loadVideo();
}
function novid(m,btn=1){$('.big').hidden=true;const n=$('#novid');n.hidden=false;n.innerHTML=`<p>${esc(m)}</p>${btn?ib('file','file','내 컴퓨터 영상 열기','내 컴퓨터 영상 열기'):''}`}
async function loadVideo(){
 const l=L(),me_=++vtoken,v=vid;let b=local[l.id];v.removeAttribute('src');v.load();if(vurl)URL.revokeObjectURL(vurl),vurl='';
 const src=/^[\w-]+$/.test(l.video?.asset||'')?host.url(l.video.asset):l.video?.src==='sample.mp4'?'sample.mp4':'';
 if(!b){if(!src)return novid('이 차시에는 등록된 영상이 없습니다.');
  novid('영상을 불러오는 중입니다.',0);
  try{const r=await fetch(src);if(!r.ok)throw 0;const rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;if(me_!==vtoken){rd.cancel();return}$('#novid p').textContent=`영상을 불러오는 중입니다. ${(n/1048576).toFixed(1)}MB`}b=new Blob(ch,{type:'video/mp4'})}
  catch{if(me_===vtoken)v.src=src;return}}
 if(me_!==vtoken)return;vurl=URL.createObjectURL(b);v.src=vurl;
}
const shapes=(items,W=1000,ar=16/9,sel=-1)=>items.map((it,i)=>{const s=it.shape;if(!s||!Array.isArray(s.p))return'';const p=s.p.map(Number),c=/^#[0-9a-f]{6}$/i.test(s.c)?s.c:'#e60012';let g,x,y;
 if(s.k==='pen'){g=`<polyline points="${p.join(' ')}"/>`;x=p.at(-2);y=p.at(-1)}else{const a=Math.min(p[0],p[2]),b=Math.min(p[1],p[3]),w=Math.abs(p[2]-p[0]),h=Math.abs(p[3]-p[1]);g=s.k==='oval'?`<ellipse cx="${a+w/2}" cy="${b+h/2}" rx="${w/2}" ry="${h/2}"/>`:`<rect x="${a}" y="${b}" width="${w}" height="${h}"/>`;x=a;y=b}
 const H=W/ar;x=Math.min(W-44,Math.max(0,x));y=Math.min(H-26,Math.max(0,y-26));
 return`<g data-i="${i}" fill="none" stroke-linejoin="round" stroke-linecap="round"><g stroke="transparent" stroke-width="24">${g}</g><g stroke="${c}" stroke-width="${i===sel?6:4}">${g}</g><rect x="${x}" y="${y}" width="44" height="26" rx="4" fill="${c}"/><text x="${x+22}" y="${y+19}" text-anchor="middle" fill="#fff" font-size="18" font-weight="700">#${i+1}</text></g>`}).join('');
const svg=(c)=>`<svg class="an" viewBox="0 0 1000 ${1000/(c.ar||16/9)}" aria-hidden="true">${shapes(c.items||[],1000,c.ar||16/9)}</svg>`;
function marks(){const d=vid?.duration;if(!d||!$('#marks'))return;$('#marks').innerHTML=capsOf(S.lesson).map(c=>`<button type="button" class="mk ${open(c)?'':'ok'}" data-a="seek" data-t="${Number(c.t)||0}" style="left:${Math.min(100,(Number(c.t)||0)/d*100)}%" aria-label="${tm(c.t)} 검수내역으로 이동">${(c.items||[]).length}</button>`).join('')}
let asking='';
function list(){
 const l=L();if(!l||!$('#list'))return;const all=capsOf(l.id),r=l.rounds||0;
 const cs=all.filter(c=>!S.todo||open(c)).sort((a,b)=>(S.desc?-1:1)*(a.t-b.t));
 $('#cnt').textContent=`(${all.reduce((a,c)=>a+(c.items||[]).length,0)}건, 미수정 ${all.reduce((a,c)=>a+(c.items||[]).filter(i=>!i.done).length,0)}건)`;
 $('#slabel').textContent=S.desc?'늦은 시간순':'빠른 시간순';$('[data-a=todo]').setAttribute('aria-pressed',S.todo);
 $('#rlabel').textContent=ROUNDS[r]?ROUNDS[r]+' 완료':'검수 완료됨';const rb=$('[data-a=round]');rb.disabled=!ROUNDS[r]||!canWrite;$('[data-a=cap]').disabled=!canWrite;
 $('#list').innerHTML=cs.map((c,i)=>{const id=`data-id="${esc(c.id)}"`;return`<article class="cap ${open(c)?'':'ok'}"><header><i>${i+1}</i><button type="button" data-a="seek" data-t="${Number(c.t)||0}" title="이 시점으로 이동">${tm(c.t)}</button><span class="sp"></span>${ib('zoom','zoom','크게 보기와 수정','','',id)}${canWrite?ib('done','check',open(c)?'모두 수정완료로 표시':'미수정으로 되돌리기','','',id)+ib('del','x','검수내역 삭제','','',id):''}</header>
 ${asking===c.id?`<div class="ask"><span>이 검수내역을 삭제할까요?</span><button type="button" class="del" data-a="del2" ${id}>삭제</button><button type="button" data-a="del0">취소</button></div>`:''}
 <button type="button" class="shot" data-a="zoom" ${id} aria-label="${tm(c.t)} 캡처 크게 보기">${/^[\w-]+$/.test(c.img||'')?`<img src="${host.url(c.img)}" alt="" loading="lazy" style="aspect-ratio:${Number(c.ar)||16/9}">${svg(c)}`:'저장된 이미지가 없습니다'}</button>
 <ul>${(c.items||[]).map((n,j)=>`<li class="${n.done?'ok':''}"><b>#${j+1}</b> ${esc(n.text||'표시한 부분을 확인해 주세요')}${n.done?' · 수정완료':''}</li>`).join('')}</ul><footer>${esc(ROUNDS[c.round]||'')}${names[c.by]?' · '+esc(names[c.by]):''}</footer></article>`}).join('')||`<p class="note">${S.todo&&all.length?'미수정 항목이 없습니다.':'영상을 재생하다가 수정할 곳이 보이면 캡처를 눌러 주세요.'}</p>`;
 marks();
}
const PPT='pptxgen.bundle.js';
const lib=()=>window.PptxGenJS?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=PPT;s.integrity='sha384-Cck14aA9cifjYolcnjebXRfWGkz5ltHMBiG4px/j8GS+xQcb7OhNQWZYyWjQ+UwQ';s.crossOrigin='anonymous';s.onload=ok;s.onerror=()=>{s.remove();no(Error('lib'))};document.head.append(s)});
const shotData=async id=>{const r=await fetch(host.url(id));if(!r.ok)throw Error('img');const b=await r.blob();return new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)})};
/* 검수내역 PPT: 표지 1장 + 캡처마다 1장 (왼쪽 화면과 표시, 오른쪽 수정사항). 표시는 PPT 도형이라 편집할 수 있다. */
async function ppt(){
 const l=L(),c=S.courses.find(x=>x.id===l.courseId),cs=capsOf(l.id).filter(k=>!S.todo||open(k)).sort((a,b)=>a.t-b.t);
 if(!downloads)return toast('이 화면에서는 파일을 내려받을 수 없습니다.',1);
 if(!cs.length)return toast('내려받을 검수내역이 없습니다.',1);
 const btn=$('[data-a=ppt]');btn.disabled=true;toast('PPT를 만드는 중입니다.');
 try{
  await lib();const P=new PptxGenJS(),F='맑은 고딕',hex=v=>/^#[0-9a-f]{6}$/i.test(v)?v.slice(1).toUpperCase():'E60012';
  P.layout='LAYOUT_WIDE';P.title=`${l.no} ${l.title} 검수내역`;
  const all=cs.flatMap(k=>k.items||[]),left=all.filter(i=>!i.done).length,now=new Date();
  let s=P.addSlide();s.background={color:'0A2F66'};
  s.addText(c?.title||'',{x:.9,y:2,w:11.5,h:.6,fontFace:F,fontSize:20,color:'C9DBF5'});
  s.addText(`${l.no} ${l.title}\n검수내역`,{x:.9,y:2.6,w:11.5,h:1.8,fontFace:F,fontSize:38,bold:true,color:'FFFFFF',valign:'top',fit:'shrink'});
  s.addText(`수정사항 ${all.length}건 (미수정 ${left}건, 수정완료 ${all.length-left}건)    ${now.getFullYear()}.${now.getMonth()+1}.${now.getDate()}`,{x:.9,y:4.7,w:11.5,h:.5,fontFace:F,fontSize:16,color:'FFFFFF'});
  let lost=0;
  for(const[n,k]of cs.entries()){
   let img='';if(/^[\w-]+$/.test(k.img||''))try{img=await shotData(k.img)}catch{lost++}
   const ar=Number(k.ar)||16/9,W=Math.min(8.5,5.9*ar),H=W/ar,X=.4,Y=1.05,z=W/1000;
   /* 한 장에 다 들어가지 않는 긴 의견은 다음 장으로 넘긴다 */
   const pages=[[]];let used=0;
   (k.items||[]).forEach((it,j)=>{const ch=[];for(const line of String(it.text||'표시한 부분을 확인해 주세요').split('\n'))for(let q=0;q===0||q<line.length;q+=10)ch.push(line.slice(q,q+10));
    for(let q=0;q<ch.length;q+=20){const part=ch.slice(q,q+20),need=part.length+.7;if(used+need>22&&pages.at(-1).length){pages.push([]);used=0}used+=need;pages.at(-1).push({j,it,text:ch.length<=20?String(it.text||'표시한 부분을 확인해 주세요'):part.join('')})}});
   pages.forEach((pg,pi)=>{
    s=P.addSlide();s.addShape('rect',{x:0,y:0,w:13.333,h:.75,fill:{color:'0A2F66'}});
    s.addText(`${l.no} ${l.title}`,{x:.4,y:0,w:8.5,h:.75,fontFace:F,fontSize:18,bold:true,color:'FFFFFF',valign:'middle',fit:'shrink'});
    s.addText(`${tm(k.t)}    ${n+1} / ${cs.length}${pages.length>1?` (${pi+1}/${pages.length})`:''}`,{x:9.1,y:0,w:3.85,h:.75,align:'right',fontFace:F,fontSize:16,color:'FFFFFF',valign:'middle'});
    if(img)s.addImage({data:img,x:X,y:Y,w:W,h:H});else s.addText('저장된 캡처 이미지가 없습니다',{x:X,y:Y,w:W,h:H,align:'center',valign:'middle',fontFace:F,fontSize:16,color:'566275',fill:{color:'EEF1F5'}});
    (k.items||[]).forEach((it,j)=>{const q=it.shape;if(!q||!Array.isArray(q.p)||q.p.length<4)return;const v=q.p.map(Number),xs=v.filter((_,i)=>!(i%2)),ys=v.filter((_,i)=>i%2),x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0,line={color:hex(q.c),width:2.5};
     const o={x:X+x0*z,y:Y+y0*z,w:Math.max(.01,w*z),h:Math.max(.01,h*z),line};let lx=x0,ly=y0;
     if(q.k==='pen'){s.addShape('custGeom',{...o,points:xs.map((x,i)=>({x:(x-x0)*z,y:(ys[i]-y0)*z,...(i?{}:{moveTo:true})}))});lx=xs.at(-1);ly=ys.at(-1)}else s.addShape(q.k==='oval'?'ellipse':'rect',o);
     lx=Math.min(956,Math.max(0,lx));ly=Math.min(1000/ar-26,Math.max(0,ly-26));
     s.addText('#'+(j+1),{shape:'rect',x:X+lx*z,y:Y+ly*z,w:44*z,h:26*z,fill:{color:hex(q.c)},color:'FFFFFF',bold:true,fontFace:F,fontSize:11,align:'center',valign:'middle',margin:0})});
    const cell={fontFace:F,valign:'top',border:{type:'solid',pt:.75,color:'CBD3DE'}};
    s.addTable([['번호','수정사항','상태'].map(t=>({text:t,options:{...cell,bold:true,fontSize:13,color:'FFFFFF',fill:{color:'5B52DD'},align:'center'}})),
     ...pg.map(({j,it,text})=>[{text:'#'+(j+1),options:{...cell,bold:true,fontSize:13,color:'D11A2A',align:'center'}},{text,options:{...cell,fontSize:13,color:'131C2B'}},{text:it.done?'수정완료':'미수정',options:{...cell,fontSize:12,bold:true,align:'center',color:it.done?'137A3A':'D11A2A'}}])],{x:9.15,y:Y,w:3.8,colW:[.6,2.2,1]});
    s.addText(`${ROUNDS[k.round]||''}${names[k.by]?' · 검수자 '+names[k.by]:''}`,{x:.4,y:6.98,w:8.5,h:.35,fontFace:F,fontSize:12,color:'566275'});
   });
  }
  const data=await P.write({outputType:'blob'});
  await downloads.save({filename:`검수내역_${l.no}_${l.title}.pptx`.replace(/[\\/:*?"<>|]/g,' '),data});
  toast(lost?`PPT를 내려받았습니다. 이미지 ${lost}장은 불러오지 못해 빠졌습니다.`:'PPT를 내려받았습니다.',lost);
 }catch(e){toast(e?.message==='lib'?'PPT 기능을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.':e?.code==='declined'?'내려받기를 취소했습니다.':'PPT를 내려받지 못했습니다. 잠시 후 다시 시도해 주세요.',1)}
 finally{btn.disabled=false}
}
function finishRound(){
 const l=L(),r=l.rounds||0,n=capsOf(l.id).reduce((a,c)=>a+(c.items||[]).filter(i=>!i.done).length,0);
 ask(`${ROUNDS[r]} 완료`,'',()=>write(()=>db.doc('lessons/'+l.id).update({rounds:r+1}),`${ROUNDS[r]}를 완료했습니다.`),{ok:'완료 처리',msg:n?`아직 미수정 항목이 ${n}건 있습니다. 그래도 완료 처리할까요?`:'미수정 항목이 없습니다. 완료 처리할까요?'});
}

/* ---------- 캡처 편집 ---------- */
let E=null;
const sig=a=>JSON.stringify(a.filter(i=>i.shape||i.text.trim()));
const seekTo=t=>new Promise(r=>{const v=vid;if(Math.abs(v.currentTime-t)<.01)return r();const f=()=>{clearTimeout(k);v.removeEventListener('seeked',f);r()},k=setTimeout(f,4000);v.addEventListener('seeked',f);v.currentTime=t});
function grab(){const w=Math.min(1280,vid.videoWidth),h=Math.round(w*vid.videoHeight/vid.videoWidth),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(vid,0,0,w,h);return new Promise((ok,no)=>c.toBlob(b=>b?ok({blob:b,ar:w/h}):no(Error()),'image/jpeg',.82))}
async function capture(){
 if(!vid?.videoWidth)return toast('영상을 먼저 불러와 주세요.',1);
 if(E&&!E.away)return $('#e-notes textarea')?.focus();
 const playing=!vid.paused;vid.pause();if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});   // 전체 화면에서는 수정사항 칸이 보이지 않는다
 let g;const t=vid.currentTime;try{g=await grab()}catch{return toast('이 영상은 화면을 캡처할 수 없습니다.',1)}
 if(E&&dirty()&&!await saveE(true))return;
 if(E)closeE(1,1);
 edit({id:uid(),isNew:true,playing,t,items:[{id:uid(),shape:null,text:'',done:false}],round:Math.min(ROUNDS.length-1,L().rounds||0),...g});
}
function edit(c){
 vid?.pause();E={...c,ar:Number(c.ar)||16/9,items:structuredClone(c.items||[]).map(i=>({...i,id:i.id||uid()})),tool:c.isNew?'pen':'sel',color:'#e60012',sel:c.isNew?0:-1,undo:[],redo:[],url:c.blob?URL.createObjectURL(c.blob):/^[\w-]+$/.test(c.img||'')?host.url(c.img):''};
 E.first=E.isNew?'[]':sig(E.items);
 $('#e-fit').innerHTML=`<div class="stage" id="stage" style="--ar:${E.ar}"><img id="e-img" alt="캡처한 영상 화면"><svg id="e-svg" viewBox="0 0 1000 ${1000/E.ar}"></svg></div>`;
 $('#e-side').innerHTML=`<header><h2>${E.isNew?'수정요청':'수정사항'} <span id="e-t"></span></h2>${ib('close','x','닫기 (Esc)','닫기')}<div class="tools" role="group" aria-label="표시 도구">${[['sel','arrow','선택과 이동'],['pen','pen','펜, 밑줄'],['rect','rect','박스'],['oval','oval','원']].map(([k,i,t])=>ib('tool',i,t,'','',`data-k="${k}"`)).join('')}<input type="color" id="e-color" value="${E.color}" aria-label="표시 색상" title="표시 색상">${ib('undo','undo','실행 취소 (Ctrl+Z)')}${ib('redo','redo','다시 실행 (Ctrl+Y)')}<button type="button" data-a="sec" data-d="-1" title="캡처 화면을 1초 앞으로">−1초</button><button type="button" data-a="sec" data-d="1" title="캡처 화면을 1초 뒤로">+1초</button></div>${ib('ret','cam','캡처 화면으로 돌아가기','캡처 화면으로 돌아가기','cam')}</header><div id="e-notes"></div>${canWrite?`${ib('memo','plus','의견 추가','의견 추가')}<div class="send">${ib('save','check',(E.isNew?'수정요청':'저장')+' (Ctrl+Enter)',E.isNew?'수정요청':'저장','go','id="e-save"')}</div>`:''}`;
 $('.rv').classList.add('ed');
 const im=$('#e-img');if(E.url)im.src=E.url;else im.hidden=true;$('#e-color').oninput=e=>E.color=e.target.value;
 bindDraw($('#e-svg'));drawE(1);$('#e-side').scrollTop=0;if(E.isNew&&canWrite)$('#e-n0')?.focus({preventScroll:true});if(vid?.videoWidth&&!c.blob)quiet(()=>seekTo(E.t));
}
function drawE(notes){
 $('#e-t').textContent='('+tm(E.t)+')';$('.rv').classList.toggle('away',!!E.away);$('#stage').classList.toggle('draw',E.tool!=='sel');$$('[data-a=tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===E.tool));
 $('[data-a=undo]').disabled=!E.undo.length;$('[data-a=redo]').disabled=!E.redo.length;$$('[data-a=sec]').forEach(b=>b.disabled=!vid?.videoWidth);
 $('#e-svg').innerHTML=shapes(E.items,1000,E.ar,E.sel)+(E.live?shapes([{shape:E.live}],1000,E.ar):'');
 if(notes){$('#e-notes').innerHTML=E.items.map((n,i)=>`<div class="nb" data-i="${i}"><header><b>#${i+1}</b>${ib('nd','x',`#${i+1} 삭제`,'삭제','del',`data-i="${i}"`)}</header><textarea id="e-n${i}" rows="3" placeholder="수정할 내용을 입력하세요" aria-label="#${i+1} 수정사항">${esc(n.text)}</textarea>${E.isNew?'':`<label><input type="checkbox" id="e-d${i}" ${n.done?'checked':''}>수정완료</label>`}</div>`).join('')||'<p class="note">멈춘 영상 위에 표시하거나 의견 추가를 누르세요.</p>'}
 $$('.nb').forEach((b,i)=>{b.classList.toggle('sel',i===E.sel);b.classList.toggle('ok',!!E.items[i]?.done)});
}
const mark=()=>{E.undo.push(JSON.stringify(E.items));E.redo=[]};
function step(a,b){if(!E[a].length)return;const txt=Object.fromEntries(E.items.map(i=>[i.id,i]));E[b].push(JSON.stringify(E.items));E.items=JSON.parse(E[a].pop()).map(i=>txt[i.id]?{...i,text:txt[i.id].text,done:txt[i.id].done}:i);E.sel=-1;drawE(1)}
function bindDraw(s){
 let from=null,base=null,moved=false;
 const at=e=>{const r=s.getBoundingClientRect(),k=1000/r.width,f=(v,m)=>Math.round(Math.min(m,Math.max(0,v*k))*10)/10;return[f(e.clientX-r.left,1000),f(e.clientY-r.top,1000/E.ar)]};
 s.onpointerdown=e=>{if(!canWrite||e.button)return;from=at(e);s.setPointerCapture(e.pointerId);
  if(E.tool==='sel'){const g=e.target.closest('g[data-i]');E.sel=g?+g.dataset.i:-1;base=g?[...E.items[E.sel].shape.p]:null;moved=false;drawE();if(g)$('.nb.sel')?.scrollIntoView({block:'nearest'});return}
  E.live={k:E.tool,c:E.color,p:E.tool==='pen'?[...from]:[...from,...from]}};
 s.onpointermove=e=>{if(!from)return;const p=at(e);
  if(E.live){if(E.live.k==='pen'){const q=E.live.p;if(Math.hypot(p[0]-q.at(-2),p[1]-q.at(-1))>3&&q.length<2000)q.push(...p)}else E.live.p.splice(2,2,...p)}
  else if(base){const dx=p[0]-from[0],dy=p[1]-from[1];if(!moved&&Math.hypot(dx,dy)<4)return;if(!moved){mark();moved=true}E.items[E.sel].shape.p=base.map((v,i)=>Math.round((v+(i%2?dy:dx))*10)/10)}
  else return;drawE()};
 s.onpointerup=s.onpointercancel=()=>{from=base=null;const l=E.live;E.live=null;if(!l)return;const p=l.p,xs=p.filter((_,i)=>!(i%2)),ys=p.filter((_,i)=>i%2);
  if(Math.max(...xs)-Math.min(...xs)+Math.max(...ys)-Math.min(...ys)<12)return drawE();
  add(l)};
}
function add(shape){mark();const k=shape?[E.sel,...E.items.keys()].find((i,n)=>E.items[i]&&!E.items[i].shape&&(n===0||!E.items[i].text.trim())):undefined;
 if(k!==undefined){E.items[k].shape=shape;E.sel=k}else{E.items.push({id:uid(),shape,text:'',done:false});E.sel=E.items.length-1}
 drawE(1);$('#e-n'+E.sel).focus()}
const dirty=()=>E&&canWrite&&(sig(E.items)!==E.first||(E.blob&&!E.isNew));
/* 플레이바는 캡처 중에도 그대로 쓴다. 작성한 내용이 있으면 두고 영상만 보여 주고, 없으면 캡처를 닫는다 */
const quiet=async f=>{const e=E;e.busy=(e.busy||0)+1;try{return await f()}finally{e.busy--}};
const leave=()=>{if(!E||E.busy||E.away)return;if(!dirty())return closeE(1,1);E.away=true;drawE()};
const comeBack=async()=>{if(!E?.away)return;const e=E;vid.pause();await quiet(()=>seekTo(e.t));if(E!==e)return;e.away=false;drawE()};
const busy=()=>{if(!E)return false;if(dirty()){toast('작성 중인 내용이 있습니다. 먼저 등록하거나 닫아 주세요.',1);return true}closeE(1,1);return false};
let closing=0;
function closeE(force,stay){if(!force&&dirty()&&!closing){closing=1;toast('저장하지 않은 내용이 있습니다. 한 번 더 닫으면 버려집니다.',1);setTimeout(()=>closing=0,6000);return}closing=0;const go=!stay&&E?.isNew&&E.playing&&!E.away;if(E?.url.startsWith('blob:'))URL.revokeObjectURL(E.url);E=null;$('#toast').className='';const v=$('.rv');if(v){v.classList.remove('ed','away');$('#e-fit').replaceChildren();$('#e-side').replaceChildren()}if(go)vid?.play().catch(()=>{})}
async function saveE(next){
 const items=E.items.filter(i=>i.shape||i.text.trim());
 if(E.saving)return false;
 if(!items.length){toast('수정할 내용을 입력하거나 화면에 표시해 주세요.',1);$('#e-notes textarea')?.focus();return false}
 const e=E,b=$('#e-save');e.saving=true;b.disabled=true;let img=e.img||'',lost=false;
 if(e.blob){if(assets)try{img=(await assets.upload(e.blob)).id}catch{lost=true}else lost=true;if(lost)img=''}
 const old=S.caps.find(c=>c.id===e.id);
 const ok=await write(()=>db.doc('captures/'+e.id).set({lessonId:S.lesson,t:Math.round(e.t*100)/100,ar:e.ar,img,round:e.round??0,by:old?.by||me||'',at:old?.at||new Date().toISOString(),items:items.map(({id,shape,text,done})=>({id,shape:shape||null,text:text.trim(),done:!!done}))}));
 e.saving=false;b.disabled=false;if(!ok)return false;if(E===e)closeE(1,next===true);toast(lost?'내용은 등록했지만 캡처 이미지는 저장하지 못했습니다.':e.isNew?'수정요청을 등록했습니다.':'저장했습니다.',lost);return true;
}

/* ---------- 동작 연결 ---------- */
const go=id=>{location.hash=id?'lesson-'+id:'start'};
const A={project:editProject,reset:()=>ask('처음 상태로 되돌리기','',()=>host.reset(),{ok:'되돌리기',msg:'이 브라우저에서 추가하거나 고친 과정, 차시, 검수내역이 모두 지워지고 처음 예시로 돌아갑니다.'}),course:d=>editCourse(d.id),lesson:d=>editLesson(d.id,d.c),open:d=>{S.open.has(d.id)?S.open.delete(d.id):S.open.add(d.id);dash()},review:d=>go(d.id),home:()=>{if(!busy())go()},ret:comeBack,
 toggle:()=>vid.paused?vid.play().catch(()=>{}):vid.pause(),stop:()=>{vid.pause();vid.currentTime=0},back:()=>vid.currentTime-=5,fwd:()=>vid.currentTime+=5,mute:()=>{vid.muted=!vid.muted;$('#mu').innerHTML=ic(vid.muted?'mute':'vol')},
 slow:()=>spd(-.25),fast:()=>spd(.25),cap:capture,round:()=>{if(!busy())finishRound()},file:()=>{if(!busy())$('#v-file').click()},full:()=>document.fullscreenElement?document.exitFullscreen():$('#play').requestFullscreen?.().catch(()=>toast('전체 화면을 열 수 없습니다.',1)),ppt,
 seek:d=>{vid.pause();vid.currentTime=+d.t},sort:()=>{S.desc=!S.desc;list()},todo:()=>{S.todo=!S.todo;list()},zoom:d=>{const c=S.caps.find(x=>x.id===d.id);if(c)edit(c)},
 done:d=>{const c=S.caps.find(x=>x.id===d.id),v=open(c);write(()=>db.doc('captures/'+c.id).update({items:c.items.map(i=>({...i,done:v}))}),v?'수정완료로 표시했습니다.':'미수정으로 되돌렸습니다.')},
 del:d=>{asking=d.id;list()},del0:()=>{asking='';list()},del2:d=>{asking='';write(()=>db.doc('captures/'+d.id).delete(),'삭제했습니다.')},
 tool:d=>{E.tool=d.k;drawE();comeBack()},undo:()=>step('undo','redo'),redo:()=>step('redo','undo'),memo:()=>add(null),nd:d=>{mark();E.items.splice(+d.i,1);E.sel=-1;drawE(1)},close:()=>closeE(),save:()=>saveE(),
 sec:async d=>{const e=E;$$('[data-a=sec]').forEach(b=>b.disabled=true);await comeBack();await quiet(()=>seekTo(Math.min(vid.duration-.05,Math.max(0,e.t+ +d.d))));const g=await grab().catch(()=>null);if(E!==e)return;if(g){e.t=vid.currentTime;e.blob=g.blob;if(e.url.startsWith('blob:'))URL.revokeObjectURL(e.url);e.url=URL.createObjectURL(g.blob);const im=$('#e-img');im.hidden=false;im.src=e.url}drawE()}};
const spd=d=>{vid.playbackRate=Math.min(3,Math.max(.5,vid.playbackRate+d));$('#rate').textContent=vid.playbackRate.toFixed(2).replace(/0$/,'')+'x'};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)A[b.dataset.a](b.dataset)});
app.addEventListener('input',e=>{if(!E)return;const m=/^e-([nd])(\d+)$/.exec(e.target.id);if(!m)return;const n=E.items[m[2]];if(m[1]==='n')n.text=e.target.value;else{n.done=e.target.checked;drawE()}});
app.addEventListener('focusin',e=>{const b=e.target.closest('.nb');if(b&&E&&E.sel!==+b.dataset.i){E.sel=+b.dataset.i;drawE()}});
document.addEventListener('keydown',e=>{
 const typing=/^(TEXTAREA|SELECT)$/.test(e.target.tagName)||(e.target.tagName==='INPUT'&&!/range|checkbox/.test(e.target.type)),k=e.key.toLowerCase();
 if(E){if(k==='escape'&&!e.isComposing&&!form.open){e.preventDefault();return closeE()}if((e.ctrlKey||e.metaKey)&&k==='enter'&&canWrite){e.preventDefault();return saveE()}if(typing)return;if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();step(...(e.shiftKey?['redo','undo']:['undo','redo']))}else if((e.ctrlKey||e.metaKey)&&k==='y'){e.preventDefault();step('redo','undo')}else if((k==='delete'||k==='backspace')&&E.sel>=0)return A.nd({i:E.sel})}
 if(!S.lesson||!vid||typing||form.open||e.ctrlKey||e.metaKey||e.altKey)return;
 if(k===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();A.toggle()}else if(k==='arrowleft'){e.preventDefault();A.back()}else if(k==='arrowright'){e.preventDefault();A.fwd()}else if((k==='c'||e.code==='KeyC')&&canWrite)capture();
});
function route(){
 const m=/^#lesson-(.+)$/.exec(location.hash),id=m?.[1]||null;
 if(id&&!S.lessons.some(l=>l.id===id)){if(!S.loaded.has('lessons')&&!S.err){app.innerHTML='<p class="wait">차시를 불러오는 중입니다.</p>';return}S.lesson=null;return dash()}
 if(id&&vlesson===id&&S.lesson===id)return;
 if(E)closeE(1,1);S.lesson=id;if(id)return review();vtoken++;vid?.pause();vid=null;vlesson=null;if(vurl)URL.revokeObjectURL(vurl),vurl='';dash();
}
addEventListener('hashchange',route);
let q=0;const refresh=()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;if(!S.lesson||!L())return route();list()})};
async function people(){const ids=[...new Set(S.caps.map(c=>c.by).filter(Boolean))];if(!user||!ids.length)return;try{const p=await user.profiles(ids);for(const i of ids)names[i]=p[i]?.name||'';refresh()}catch{}}
async function start(saved){
 route();const use=n=>window.host?.use?window.host.use(n).catch(()=>null):null;
 [db,assets,user,downloads]=await Promise.all(['db','assets','user','downloads'].map(use));
 if(user){me=await user.id();canWrite=(await user.can('data.write'))!==false;canManage=!!await user.canEdit()}
 if(!db){S.err='저장소를 열 수 없습니다. 페이지를 새로 열어 주세요.';return refresh()}
 const slow=setTimeout(()=>{if(S.loaded.size<4){S.err='데이터를 아직 불러오지 못했습니다. 연결을 확인하고 있습니다.';refresh()}},10000);
 let back=saved;
 const sub=(name,key,sort)=>db.collection(name).onSnapshot(s=>{const rows=s.docs.map(d=>({...d.data(),id:d.id}));if(name==='project')S.project=rows.find(r=>r.id==='main')||null;else S[key]=sort?rows.sort(sort):rows;
  if(!s.metadata?.fromCache||rows.length)S.loaded.add(name);if(S.loaded.size===4){clearTimeout(slow);S.err='';if(!S.auto&&S.courses[0]){S.auto=1;S.open.add(S.courses[0].id)}}
  if(name==='captures')people();refresh();
  if(back&&S.loaded.size===4){const b=back;back=null;setTimeout(()=>restore(b),50)}},
  ()=>{S.err='데이터 연결이 끊어졌습니다. 페이지를 새로 열어 주세요.';refresh()});
 sub('project','project');sub('courses','courses',(a,b)=>(a.order||0)-(b.order||0));sub('lessons','lessons');sub('captures','caps');
}
/* 새 버전이 올라와 페이지가 바뀌어도 작성 중이던 캡처를 되살린다 */
async function restore(b){if(!b.items||S.lesson!==b.lesson)return;for(let i=0;i<60&&!vid?.videoWidth;i++)await new Promise(r=>setTimeout(r,500));if(E||S.lesson!==b.lesson)return;let g={};if(b.fresh&&vid?.videoWidth){await seekTo(b.t);g=await grab().catch(()=>({}))}edit({...b,...g,items:b.items});E.first=b.first;}
const hot=window.host?.hot;hot?.snapshot(()=>E?{lesson:S.lesson,id:E.id,isNew:E.isNew,away:false,t:E.t,ar:E.ar,img:E.img||'',round:E.round,fresh:!!E.blob,items:E.items,first:E.first}:{});
hot?.ready?hot.ready(start):start(hot?.data);
}
