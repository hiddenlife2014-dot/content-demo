/* 시연판 저장소. 입력한 내용은 이 브라우저(IndexedDB)에만 저장되고 서버로 보내지 않는다. */
{
const pen=(...p)=>({c:'#e60012',k:'pen',p}),box=(...p)=>({c:'#e60012',k:'rect',p});
const lesson=(courseId,no,title,ms,sb,sh,dv,rounds=0,video=null)=>({courseId,no,title,ms,sb,sh,dv,rounds,video});
const cap=(t,img,items,round=0)=>({lessonId:'c1-1',t,ar:16/9,img,round,by:'demo',at:'2026-12-28T01:00:00.000Z',items:items.map(([text,shape,done],i)=>({id:'s'+i,text,shape:shape||null,done:!!done}))});
const SEED={
 project:{main:{name:'이러닝 콘텐츠 검수 (시연용)',deadline:'',note:'과정, 차시, 공정률, 영상은 모두 시연용 예시입니다. 입력한 내용은 지금 쓰는 브라우저에만 저장됩니다.'}},
 courses:{c1:{order:1,teacher:'',title:'이러닝 콘텐츠 기획 입문'},c2:{order:2,teacher:'',title:'영상 자막 제작의 기초'}},
 lessons:{
  'c1-1':lesson('c1','1-1','콘텐츠 제작의 다섯 단계',100,100,100,100,0,{src:'sample.mp4'}),
  'c1-2':lesson('c1','1-2','학습 목표 세우기',100,100,100,60),
  'c1-3':lesson('c1','1-3','스토리보드 작성 사례',100,100,50,0),
  'c2-1':lesson('c2','1-1','읽기 쉬운 자막의 조건',100,100,0,0),
  'c2-2':lesson('c2','1-2','자막 길이와 표시 시간',100,50,0,0)},
 captures:{k1:cap(14,'seed-1',[['"스토리보트"를 "스토리보드"로 고쳐 주세요.',box(222,102,410,284)]]),
  k2:cap(38,'seed-2',[['막대 색이 다른 화면과 다릅니다. 파란색으로 맞춰 주세요.',box(212,244,798,288)],['단위 표시(%)를 넣어 주세요.',null]])}
};
const urls={},subs={};let data=structuredClone(SEED),idb=null;
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
/* 쓰기는 트랜잭션이 끝나야 저장된 것으로 본다. 브라우저가 저장을 막으면 창을 닫을 때까지만 기억한다 */
const put=(k,v)=>idb?new Promise((ok,no)=>{const t=idb.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error?.name==='QuotaExceededError'?{code:'quota_exceeded'}:t.error)}):Promise.resolve();
const all=async()=>{const s=idb.transaction('kv').objectStore('kv'),[k,v]=await Promise.all([req(s.getAllKeys()),req(s.getAll())]);return k.map((x,i)=>[x,v[i]])};
const addUrl=(k,b)=>{const id=k.slice(6);urls[id]??=URL.createObjectURL(b)};
async function load(){const rows=await all();for(const[k,v]of rows){if(k==='data')data=v;else if(k.startsWith('asset:'))addUrl(k,v)}}
const ready=(async()=>{try{const r=indexedDB.open('content-review-demo',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');idb=await req(r);await load()}catch(e){console.warn('브라우저 저장소를 쓸 수 없습니다.',e);idb=null}})();
const emit=n=>(subs[n]||[]).forEach(f=>f({docs:Object.entries(data[n]||{}).map(([id,d])=>({id,data:()=>structuredClone(d)})),metadata:{fromCache:false}}));
const bc=window.BroadcastChannel?new BroadcastChannel('content-review-demo'):null;
if(bc)bc.onmessage=async()=>{if(idb){await load();Object.keys(subs).forEach(emit)}};
let chain=Promise.resolve();
const change=(path,fn)=>chain=chain.catch(()=>{}).then(async()=>{const[n,id]=path.split('/'),next=structuredClone(data);next[n]??={};fn(next[n],id);await put('data',next);data=next;emit(n);bc?.postMessage(1)});
const plain=v=>JSON.parse(JSON.stringify(v));
const db={
 doc:path=>({set:v=>change(path,(c,id)=>{c[id]=plain(v)}),update:v=>change(path,(c,id)=>{if(!c[id])throw Error('missing');Object.assign(c[id],plain(v))}),delete:()=>change(path,(c,id)=>{delete c[id]})}),
 collection:n=>({onSnapshot(f){(subs[n]??=[]).push(f);queueMicrotask(()=>emit(n))}})
};
const assets={async upload(b){const id='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);await put('asset:'+id,b);addUrl('asset:'+id,b);return{id}}};
const user={id:async()=>'demo',can:async()=>true,canEdit:async()=>true,profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:'시연 검수자'}]))};
const downloads={async save({filename,data}){const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}};
window.host={
 use:async n=>{await ready;return{db,assets,user,downloads}[n]},
 url:id=>/^seed-\d$/.test(id)?id+'.jpg':urls[id]||'missing',
 async reset(){if(idb)await new Promise((ok,no)=>{const t=idb.transaction('kv','readwrite');t.objectStore('kv').clear();t.oncomplete=ok;t.onerror=()=>no(t.error)});data=structuredClone(SEED);bc?.postMessage(1);location.hash='';location.reload()}
};
}
