const {test}=require('node:test');
const assert=require('node:assert/strict');
const {clean,eventType,imageUrl}=require('../lib/feed');
const {alternative}=require('../api/scc-events');

test('feed text and categories',()=>{
 assert.equal(clean('I&#039;m &amp; &#x27;'),"I'm & '");
 assert.equal(clean('&#9999999999;'),'');
 assert.equal(imageUrl('javascript:alert(1)'),undefined);
 for(const title of ['페인터즈','국악공연 진연','춤춤5：Together'])assert.equal(eventType(title),'performance');
 for(const title of ['거장전 - 빛','DDP 건축투어','기획 전시'])assert.equal(eventType(title),'experience');
 assert.equal(eventType('2026 과학영재교육 페스티벌'),'festival');
});
test('SCC fallback only retains upcoming SCC entries, removes duplicates, labels secondary source',()=>{
 const event={venue:{code:'SCC'},slug:'example',name:'가족 체험',exhibition_start_date:'2026-12-12',exhibition_end_date:'2026-12-13'};
 const items=[event,event,{...event,slug:'x',venue:{code:'other'}},{...event,slug:'y',status:'canceled'}];
 const html='<script>self.__next_f.push('+JSON.stringify([1,'5:'+JSON.stringify({initialExhibitions:{items}})])+')</script>';
 const [first,...rest]=alternative(html,'2026-12-13');
 assert.equal(rest.length,0);
 assert.equal(first.guideKind,'secondary');
 assert.equal(first.family,true);
 assert.equal(alternative(html,'2026-12-14').length,0);
 assert.deepEqual(alternative('missing'),[]);
});
test('edition-specific links do not get reused in a different year',async t=>{
 const before=process.env.TOUR_API_KEY;
 process.env.TOUR_API_KEY='test';
 t.after(()=>{if(before)process.env.TOUR_API_KEY=before;else delete process.env.TOUR_API_KEY});
 let year='2026';
 const items=()=>[{contentid:2802077,title:'과학영재교육 페스티벌',mapy:37.50,mapx:127.03,eventstartdate:year+'1223',eventenddate:'20991223'}];
 t.mock.method(globalThis,'fetch',async url=>({ok:true,json:async()=>({response:{body:{items:{item:url.pathname.endsWith('searchFestival2')?items():[]}}}})}));
 const run=async()=>{
  let response;
  await require('../api/public-events')({}, {setHeader(){},status(){return this},json(data){response=data}});
  return response.events[0];
 };
 const e=await run();
 assert.equal(e.eventPlace,'과학기술컨벤션센터');
 assert.equal(e.guideKind,'detail');
 year='2027';
 assert.equal((await run()).guideKind,'search');
});

