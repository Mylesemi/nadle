'use strict';
// Read only the venue's public list. Dates are local to Korea.
const LIST='https://suwonmesse.com/event_schedule/event_list/';
const {clean}=require('../lib/feed');
const {readFileSync}=require('node:fs');
const ISO=/^20\d{2}-\d{2}-\d{2}$/;
const day=d=>d.toISOString().slice(0,10);
const valid=d=>ISO.test(d)&&Number.isFinite(Date.parse(d))&&day(new Date(d))===d;
const todayKst=()=>day(new Date(Date.now()+9*3600*1000));
function windowFor(today=todayKst()){
 if(!valid(today))throw Error('Invalid Korea date');
 const far=new Date(today); far.setUTCDate(far.getUTCDate()+183);
 return {start:today,end:day(far)};
}
function officialUrl({start,end}){
 const url=new URL(LIST);
 for(const [key,value] of Object.entries({mod:'list',pageid:'1',target:'title',kboard_option_start_date:start,kboard_option_end_date:end}))url.searchParams.set(key,value);
 return url;
}
function parse(html,range){
 const section=html.match(/<!-- 리스트 시작 -->\s*<div[^>]+class=["']wrapper["'][^>]*>([\s\S]*?)<!-- 리스트 끝 -->/i)?.[1];
 if(section===undefined||!html.includes('id="kboard-cross-calendar-list"'))throw Error('Unrecognized Suwon Messe listing');
 for(const [field,value] of [['start',range.start],['end',range.end]]){
  const input=html.match(new RegExp('<input\\b[^>]*\\bname=["\\x27]kboard_option_'+field+'_date["\\x27][^>]*>','i'))?.[0];
  if(input?.match(/\bvalue=["']([^"']+)["']/i)?.[1]!==value)throw Error('Listing returned the wrong date range');
 }
 if(/class=["'][^"']*(?:pagination|page-numbers)/i.test(section))throw Error('Unexpected listing pagination');
 const events=new Map();
 const anchors=[...section.matchAll(/<a\b([^>]*\bclass=["'][^"']*\bevent-content\b[^"']*["'][^>]*)>([\s\S]*?)<\/a>/gi)];
 if(anchors.length!==(section.match(/\bclass=["'][^"']*\bevent-content\b[^"']*["']/gi)||[]).length)throw Error('Incomplete event cards');
 for(const [,attrs,card] of anchors){
  const raw=attrs.match(/\bhref=["']([^"']+)["']/i)?.[1];
  if(!raw)throw Error('Missing event detail URL');
  const link=new URL(raw.replace(/&amp;/gi,'&'),LIST);
  const uid=link.searchParams.get('uid');
  if(link.origin!==new URL(LIST).origin||link.searchParams.get('mod')!=='document'||!/^\d+$/.test(uid||''))throw Error('Invalid event detail URL');
  const title=clean(card.match(/class=["']event-name["'][^>]*>([\s\S]*?)<\/div>/i)?.[1]).slice(0,160);
  const dates=clean(card.match(/class=["']event-date["'][^>]*>([\s\S]*?)<\/div>/i)?.[1]).match(/^(20\d\d-\d\d-\d\d)\s*[~～–]\s*(20\d\d-\d\d-\d\d)$/);
  if(!title||!dates||!valid(dates[1])||!valid(dates[2])||dates[1]>dates[2])throw Error('Malformed event '+uid);
  const [,startDate,endDate]=dates;
  if(endDate<range.start||startDate>range.end||/취소|무기한\s*연기/.test(title))continue;
  const url=new URL('/event_document/',LIST);
  url.searchParams.set('mod','document');url.searchParams.set('uid',uid);
  if(events.has(uid))continue;
  events.set(uid,{id:'suwon-messe:'+uid,title,startDate,endDate,place:'수원메쎄',lat:37.2669788,lon:126.997266,
    type:/공연|콘서트|뮤지컬|연극/.test(title)?'performance':'experience',
    family:/키즈|어린이|베이비|유아|가족|펫|렙타일|도그쇼|일러스트/.test(title),
    url:url.href,source:'수원메쎄 공식 행사 일정'});
 }
 return [...events.values()].sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.endDate.localeCompare(b.endDate)||a.id.localeCompare(b.id));
}
async function main(){
 const range=windowFor(process.argv[3]||todayKst());
 const url=officialUrl(range);
 let html;
 if(process.argv[2])html=readFileSync(process.argv[2],'utf8');
 else{
  const r=await fetch(url,{signal:AbortSignal.timeout(16000),headers:{'User-Agent':'NADLE/1.0 (+https://nadle-lyart.vercel.app/)'}});
  if(!r.ok||new URL(r.url).origin!==url.origin)throw Error('Official source unavailable');
  html=await r.text();
 }
 const events=parse(html,range);
 process.stdout.write(JSON.stringify({source:LIST,events},null,2)+'\n');
}
module.exports={parse,officialUrl,windowFor};
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1});
