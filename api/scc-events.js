const SOURCE='https://www.scc.or.kr/events-3/';
const clean=s=>String(s||'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&#8211;|&ndash;/gi,'-').replace(/\s+/g,' ').trim();
const kst=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function parse(html){
 const text=clean(html),out=[],seen=new Set(),date=/\b(20\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})\s*[~–-]\s*(20\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})\b/g;
 const iso=(y,m,d)=>y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0'),today=kst();
 for(const m of text.matchAll(date)){
  const startDate=iso(m[1],m[2],m[3]),endDate=iso(m[4],m[5],m[6]);
  if(endDate<today||startDate>endDate)continue;
  const before=text.slice(Math.max(0,m.index-180),m.index).trim();
  const title=before.split(/(?:전시회|컨벤션\/회의|이벤트|주최\/주관\s*[:：]|장소\s*[:：])/).pop().trim().slice(-100);
  if(title.length<3||title.length>100||seen.has(title+'|'+startDate))continue;
  seen.add(title+'|'+startDate);
  out.push({title,startDate,endDate,place:'수원컨벤션센터 · 광교',lat:37.2851,lon:127.0571,type:/공연|콘서트|뮤지컬/.test(title)?'performance':'experience',family:/키즈|어린이|베이비|유아|가족|펫|메가쇼/.test(title),url:SOURCE,source:'수원컨벤션센터 공식 행사 캘린더'});
 }
 return out.slice(0,60);
}
const SECONDARY='https://www.mice365.com/venues/scc';
const {clean:decode,imageUrl}=require('../lib/feed');
function alternative(html,today=kst()){
 // Read serialized public listings as data only, without running page scripts.
 const chunks=[];
 for(const match of html.matchAll(/self\.__next_f\.push\((\[1,".*?"\])\)<\/script>/gs)){
  try{chunks.push(JSON.parse(match[1])[1])}catch{}
 }
 const items=[];
 function collect(value){
  if(!value||typeof value!=='object')return;
  if(Array.isArray(value.initialExhibitions?.items))items.push(...value.initialExhibitions.items);
  else for(const v of Object.values(value))collect(v);
 }
 for(const row of chunks.join('').split('\n')){
  if(!/initialExhibitions/.test(row))continue;
  try{collect(JSON.parse(row.slice(row.indexOf(':')+1)))}catch{}
 }
 const out=new Map();
 for(const item of items){
  const {exhibition_start_date:startDate,exhibition_end_date:endDate,slug,pre_registration_start_date:opening}=item;
  if(item.venue?.code!=='SCC'||!item.name||!slug||/cancel|취소/i.test(item.status+' '+item.name))continue;
  if(![startDate,endDate].every(d=>/^20\d\d-\d\d-\d\d$/.test(d))||endDate<today||startDate>endDate)continue;
  const title=decode(item.name).slice(0,120);
  out.set(slug,{title,startDate,endDate,place:'수원컨벤션센터',lat:37.2851,lon:127.0571,
   type:'experience',family:/어린이|유아|키즈|베이비|가족|반려동물/.test(title),venueName:decode(item.venue_hall),
   image:imageUrl(item.image_url),registered:item.published_at?.slice(0,10),
   opening:/^20\d\d-\d\d-\d\d$/.test(opening)?opening:undefined,
   guideKind:'secondary',url:'https://www.mice365.com/exhibitions/'+encodeURIComponent(slug),source:'MICE365 · 주최 측 재확인'});
 }
 return [...out.values()];
}
async function read(url,parser){
 try{
  const r=await fetch(url,{signal:AbortSignal.timeout(5200),headers:{'User-Agent':'NADLE/1.0 (+https://nadle-lyart.vercel.app/)'}});
  if(r.ok)return parser(await r.text());
 }catch{}
 return [];
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','public, s-maxage=1800, stale-while-revalidate=3600');
 const [primary,backup]=await Promise.all([read(SOURCE,parse),read(SECONDARY,alternative)]);
 const events=primary.length?primary:backup;
 const status=primary.length?'ok':backup.length?'secondary':'error';
 res.status(200).json({events,status,source:status==='secondary'?SECONDARY:SOURCE,checkedAt:new Date().toISOString()});
};
module.exports.alternative=alternative;
