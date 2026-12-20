'use strict';
// General admission only. A facility's age limits do not apply to its special programs.
const allKids=['3','5','school'];
const indoors={setting:'실내'};
const profiles={
 dongtanHeart:indoors,
 namuk:{...indoors,ages:allKids,ageNote:'10세 이하 대상',cost:'무료',bookingMode:'사전예약',stay:'1시간 이내',image:'https://www.namuk.or.kr/sites/kr/seo/temp_kr_og_img.jpg'},
 ggcm:{...indoors,ages:allKids,ageNote:'36개월 이상 추천 동선',cost:'유료',bookingMode:'사전예약',stay:'반나절'},
 garden:{setting:'야외',ages:allKids,ageNote:'일반 관람 · 감면 확인',cost:'유료',bookingMode:'현장 가능'},
 starfield:{...indoors,ages:allKids,ageNote:'일반 입장',stay:'종일',flexible:true,bookingMode:'현장 가능',cost:'무료',image:'https://www.starfield.co.kr/assets/images/main/suwon/main-library-img02.jpg'},
 anseong:{...indoors,ages:allKids,ageNote:'일반 입장',stay:'종일',flexible:true,bookingMode:'현장 가능',cost:'무료'},
 suwon:{...indoors,bookingMode:'현장 가능',cost:'무료',stay:'1시간 이내'},
 gwanggyo:{...indoors,bookingMode:'사전예약',stay:'1시간 이내'},
 fortress:{...indoors,bookingMode:'사전예약',stay:'1시간 이내'},
 forest:{...indoors,image:'https://www.yicf.or.kr/commons/lib/images/space/공연놀이터_01.jpg'},
 hwaseong:{...indoors,bookingMode:'사전예약',stay:'반나절'},
 climate:{...indoors,bookingMode:'현장 가능'},traffic:{setting:'야외'},yongin:indoors,scc:indoors,suma:indoors,
 science:indoors,marineSafety:indoors
};
const outdoorIds=new Set(['3073454','3035607','2640874','3439947','674004','3107059','2598331','1095732','2785797','292961']);
const indoorIds=new Set(['3315407','4185183','2802077','4058556','3481597','4115260','4144229','4101384','4181939']);
function profile(item){
 if(item.id&&profiles[item.id])return profiles[item.id];
 const p={};
 if(indoorIds.has(item.contentId)||/수원컨벤션센터|수원메쎄|스타필드|국립농업박물관|수원시립미술관/.test(item.place))p.setting='실내';
 else if(outdoorIds.has(item.contentId))p.setting='야외';
 if(item.ages)p.ages=item.ages;
 if(item.price)p.cost=item.price;
 if(item.bookingMode)p.bookingMode=item.bookingMode;
 if(item.minutes)p.stay=item.minutes<=60?'1시간 이내':item.minutes<=240?'반나절':'종일';
 return p;
}
let filters={ages:[]},historyMode=false,currentPins=[],recommendedPins=[],chosenKey='',editingPin;
const readLocal=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('nadle:'+key))??fallback}catch{return fallback}};
function storeLocal(key,value){
 try{localStorage.setItem('nadle:'+key,JSON.stringify(value));return true}
 catch{return false}
}
let visits=readLocal('visits:v1',[]),subscriptions=readLocal('following:v1',[]),seenEvents=readLocal('seen:v1',{});
const minuteOf=(lat,lon)=>roadMinutes.get(pointKey(lat,lon));
const kmOf=([lat,lon])=>drivingKm(lat,lon)??eventDistance(lat,lon);
function matchesProfile(item,pos=[item.lat,item.lon]){
 const p=profile(item);
 if(filters.travel&&!(minuteOf(...pos)<=Number(filters.travel)))return false;
 return filters.ages.every(a=>p.ages?.includes(a))&&['cost','bookingMode','setting','stay'].every(k=>!filters[k]||filters[k]===p[k]);
}
function facts(item){
 const p=profile(item);
 return [p.ageNote||item.ageNote,p.setting,p.cost,p.bookingMode,p.flexible?'종일 코스 추천':p.stay].filter(Boolean).join(' · ');
}
function eventFacts(e){
 const parts=[facts(e),e.guideKind==='secondary'?'MICE365 · 주최 측 확인 필요':'',e.opening?'예약 시작 '+e.opening:''].filter(Boolean);
 return parts.length?'<p class="muted">'+escapeHtml(parts.join(' · '))+'</p>':'';
}
function distanceText([lat,lon]){
 const mins=minuteOf(lat,lon);
 return eventDistanceLabel({lat,lon})+(mins==null?'':' · 약 '+mins+'분');
}
function naverRoute([lat,lon],name){
 const x=6378137*lon*Math.PI/180,y=6378137*Math.log(Math.tan(Math.PI/4+lat*Math.PI/360));
 return 'https://map.naver.com/p/directions/-/'+x.toFixed(3)+','+y.toFixed(3)+','+encodeURIComponent(name)+',,PLACE_POI/-/car';
}
function venueKey(e){return canonicalVenue(e.eventPlace||e.place)}
function buildPins(events,includePlaces){
 const pins=facilities.map(f=>({key:'facility:'+f.id,facility:f,place:f.name,position:facilityPositions[f.id],kind:f.kind,events:[]}));
 for(const group of groupEventsByVenue(collapseRecurringForList(events))){
  const first=group.events[0], known=pins.find(p=>p.facility&&canonicalVenue(p.place)===venueKey(first));
  if(known){known.events.push(...group.events);continue}
  const kind=eventOutdoor(first)?'outdoor':/전시|기획전|거장전/.test(first.title)?'museum':'experience';
  pins.push({key:'venue:'+venueGroupKey(first),place:group.place,position:[first.lat,first.lon],kind,events:group.events});
 }
 return pins.filter(p=>{
  p.general=!!(includePlaces&&p.facility&&matchesProfile(p.facility,p.position));
  return roadEligible(...p.position)&&(p.general||p.events.length);
 });
}
function matchesMapSearch(p){
 if(mapCategory!=='all'&&p.kind!==mapCategory)return false;
 const compact=value=>value.toLowerCase().replace(/\s+/g,'');
 const query=compact($('mapSearch').value);
 return !query||[p.place,p.facility?.area,p.facility?.note,...p.events.map(e=>e.title)].some(v=>v&&compact(v).includes(query));
}
function visitNoticeMarkup(f){
 return f?.visitNotice?'<div class="muted"><strong>운영 확인 필요</strong><br>'+escapeHtml(f.note)+' '+escapeHtml(f.visitNotice)+'</div>':'';
}
function planPins(events){
 if(historyMode)return Array.from(new Map(visits.map(v=>[v.key,{key:v.key,place:v.place,position:v.position,kind:v.kind,events:[],visited:true}])).values());
 const kind=$('eventType').value;
 const result=buildPins(events,$('showPlaces').checked&&kind==='all');
 return result.filter(matchesMapSearch);
}
function weekend(){
 const today=kstDate(),dow=dayOfWeek(today),sat=dow===0?today:dateAdd(today,6-dow);
 return [sat,dow===0?today:dateAdd(sat,1)];
}
function rank(pin,from,until){
 const last=visits.find(v=>v.key===pin.key),p=profile(pin.general?pin.facility:pin.events[0]);
 const forecast=weatherDay(from)||weatherDay(until);
 const wet=forecast&&(isRainyWeather(forecast)||forecast.high<8);
 let score=20-Math.min(20,kmOf(pin.position)*.5);
 const reasons=[];
 if(pin.events.length){score+=10;reasons.push(pin.events.length+'개 행사')}
 if(pin.events.some(e=>e.endDate<=until)){score+=8;reasons.push('곧 종료')}
 if(filters.ages.length){score+=8;reasons.push('연령 일치')}
 else if(pin.events.some(e=>e.family)||/어린이|키즈/.test(pin.place)){score+=8;reasons.push('어린이 추천')}
 if(forecast&&p.setting===(wet?'실내':'야외')){score+=7;reasons.push(wet?'실내 추천':'야외 추천')}
 if(p.cost==='무료'){score+=5;reasons.push(pin.events.length&&pin.general?'일반 입장 무료':'무료')}
 if(p.bookingMode==='현장 가능'){score+=2;reasons.push('현장 가능')}
 if(!last||last.day<dateAdd(kstDate(),-30)){score+=6;reasons.push(last?'오랜만에':'방문 기록 없음')}
 if(last?.again==='yes'){score+=5;reasons.unshift('다시 가고 싶은 곳')}
 if(last?.again==='no')score-=20;
 if(last)for(const rating of [last.a,last.b])if(rating)score+=(rating-3)*2;
 return {...pin,score,reason:reasons.slice(0,3).join(' · ')||'가까운 순'};
}
function drawPicks(){
 const isWeekend=outingDateMode==='overview'||outingDateMode==='weekend';
 const scope=outingDateScope(kstDate());
 const [from,until]=isWeekend?weekend():[scope.from,scope.until];
 const events=latestFavoriteEvents.filter(e=>!e.scheduleOverview&&eventOccursInRange(e,from,until)&&matchesProfile(e)&&($('eventType').value==='all'||e.type===$('eventType').value));
 recommendedPins=buildPins(events,$('showPlaces').checked&&$('eventType').value==='all')
 .filter(p=>!p.facility?.visitNotice&&matchesMapSearch(p))
 .map(p=>rank(p,from,until)).sort((a,b)=>b.score-a.score).slice(0,5);
 $('pickTitle').textContent=(isWeekend?'이번 주말':'선택한 일정')+' 추천';
 $('pickDates').textContent=formatEventDate(from)+(until===from?'':until==='9999-12-31'?' 이후':' – '+formatEventDate(until));
 const markup=recommendedPins.map((p,i)=>`<button class="pick" data-pick="${i}"><small>0${i+1}　${distanceText(p.position)}</small><b>${escapeHtml(p.events[0]?.title||p.place)}</b><span>${escapeHtml(p.events.length?p.place:p.reason)}</span>${p.events.length?'<span>'+escapeHtml(p.reason)+'</span>':''}</button>`).join('');
 updateEventMarkup($('picks'),markup||'<p class="muted">조건에 맞는 추천이 없어요. 가족 필터나 거리를 조정해 보세요.</p>');
}
function pinActions(p){
 const followed=subscriptions.includes(canonicalVenue(p.place));
 return `<div class="pinActions"><button data-action="watch" data-key="${inlineId(p.key)}" aria-pressed="${followed}">${followed?'★ 관심 장소':'☆ 관심 장소'}</button><button data-action="visit" data-key="${inlineId(p.key)}">방문 기록</button></div>`;
}
function placeMarkup(p){
 const e=p.events.find(e=>e.image),pic=e?.image||profiles[p.facility?.id]?.image;
 const link=p.facility?.url;
 const photo=pic&&/^https:\/\//.test(pic)?`<img loading="lazy" referrerpolicy="no-referrer" src="${escapeHtml(pic)}" alt="${escapeHtml(e?.title||p.place)}" onerror="this.remove()">`:'';
 const history=visits.filter(v=>v.key===p.key);
 const info=historyMode?history.length+'회 방문 · 최근 '+history[0].day:p.general?(p.facility.visitNotice?'':'일반 관람 · ')+(facts(p.facility)||'운영 정보 확인'):p.events.length+'개 행사';
 return `<article class="outing${p.key===chosenKey?' focused':''}" data-card="${inlineId(p.key)}">
 <button class="where" data-action="focus" data-key="${inlineId(p.key)}">${photo}<span><small>${distanceText(p.position)}</small><strong>${escapeHtml(p.place)}</strong><small>${escapeHtml(info)}</small></span><b aria-hidden="true">⌖</b></button>
 ${visitNoticeMarkup(p.facility)}
 ${p.events.map(e=>`<div class="outingEvent"><strong>${escapeHtml(recurringDisplayTitle(e))}</strong><small>${escapeHtml(recurringSchedule(e))}</small>${eventFacts(e)}<div>${favoriteButton(e)} ${eventGuideLink(e)}</div></div>`).join('')}
 ${historyMode?'<p class="muted">'+escapeHtml(history[0].note)+'</p>':''}
 <div class="dest">${link?'<a target="_blank" rel="noopener" href="'+escapeHtml(link)+'">'+escapeHtml(p.facility.linkLabel||'공식 안내')+' ↗</a>':''}<a href="${escapeHtml(naverRoute(p.position,p.place))}" target="_blank" rel="noopener">네이버 길찾기 ↗</a></div>
 ${pinActions(p)}</article>`;
}
function renderBounds(){
 const inside=currentPins.filter(p=>!nadleMap||!$('nadleMap').clientWidth||nadleMap.getBounds().contains(p.position));
 inside.sort((a,b)=>Number(b.key===chosenKey)-Number(a.key===chosenKey)||kmOf(a.position)-kmOf(b.position));
 $('visibleCount').textContent=(historyMode?'다녀온 곳':'지도 안의 장소')+' '+inside.length+'곳';
 updateEventMarkup($('placeCards'),inside.map(placeMarkup).join('')||'<p class="muted">표시할 장소가 없어요. 전체 보기나 필터 초기화를 선택해 보세요.</p>');
}
function selectCard(key){chosenKey=key;renderBounds()}
function focusPin(key){
 const p=currentPins.find(p=>p.key===key);if(!p)return;
 selectCard(key);
 if(!nadleMap){$('placeCards').scrollIntoView();return}
 mapAutoFit=false;
 nadleMap.setView(p.position,Math.max(14,nadleMap.getZoom()),{animate:false});
 nadleMarkers.get(key)?.marker.openPopup();
 $('nadleMap').scrollIntoView({block:'center'});
}
function setHistory(value){
 historyMode=value;
 if(value)$('mapSettings').open=true;
 $('visitMode').setAttribute('aria-pressed',String(value));
 $('visitMode').textContent=value?'탐색으로':'다녀온 곳';
 document.querySelector('.suggest').hidden=value;
}
function updatePlanner(pins){
 currentPins=pins;
 if(!historyMode)drawPicks();
 $('mapSettings').querySelector('summary').textContent='장소 검색 · 지도 설정'+($('mapSearch').value?' · '+$('mapSearch').value.slice(0,12):'')+(mapCategory==='all'?'':' · '+({museum:'전시',experience:'체험',outdoor:'야외'})[mapCategory]);
 renderBounds();
 renderNews();
}

function stableId(e){return (specificEventId(e)||eventTitleKey(e)+'@'+venueKey(e))+'|'+e.startDate}
function rememberEvents(events){
 const today=kstDate();
 let changed=false;
 for(const e of events){
  if(e.endDate<today)continue;
  const key=stableId(e);
  if(!Object.hasOwn(seenEvents,key)){seenEvents[key]=today;changed=true}
 }
 if(changed){
  for(const k of Object.keys(seenEvents))if(seenEvents[k]<dateAdd(today,-180))delete seenEvents[k];
  storeLocal('seen:v1',seenEvents);
 }
}
function newsGroups(){
 const today=kstDate(),since=dateAdd(today,-6),sun=dateAdd(today,(7-dayOfWeek(today))%7);
 const future=latestFavoriteEvents.filter(e=>e.endDate>=today);
 const fresh=future.filter(e=>{
  const d=e.registered||seenEvents[stableId(e)];
  return d>=since&&d<=today;
 });
 const openings=new Map();
 for(const e of [...future,...Object.values(favorites)]){
  const date=e.applyDate||e.opening;
  if(date>=today&&date<=e.endDate)openings.set(stableId(e),{...e,opening:date});
 }
 return [
  ['관심 장소 새 소식',fresh.filter(e=>subscriptions.includes(canonicalVenue(venueDisplayName(e.place,e))))],
  ['예약 오픈',Array.from(openings.values()).sort((a,b)=>a.opening.localeCompare(b.opening))],
  ['이번 주 종료',future.filter(e=>e.endDate<=sun).sort((a,b)=>a.endDate.localeCompare(b.endDate))],
  ['최근 7일',fresh.sort((a,b)=>(b.registered||seenEvents[stableId(b)]).localeCompare(a.registered||seenEvents[stableId(a)]))]
 ];
}
function renderNews(){
 const groups=newsGroups();
 const count=new Set(groups.slice(0,2).flatMap(([,items])=>items.map(stableId))).size;
 $('newsButton').textContent=count?'소식 '+count:'소식';
 if(!$('news').open)return;
 const html=groups.map(([name,items],i)=>`<details data-event-section="group${i}" ${i===0&&items.length?'open':''}>
 <summary>${name} · ${items.length}</summary>
 ${items.map(e=>{
  const stamp=i===1?e.opening+' '+(e.applyTime||'시간 확인 필요'):i===2?e.endDate+' 종료':e.registered?e.registered+' 등록':seenEvents[stableId(e)]+' 처음 확인';
  return `<article class="noticeRow"><small>${escapeHtml(stamp)} · ${escapeHtml(venueDisplayName(e.place,e))}</small><strong>${escapeHtml(e.title)}</strong><div>${favoriteButton(e)} ${eventGuideLink(e)} ${i===1?'<button data-reminder="'+inlineId(savedFavoriteId(e))+'">알림 설정</button>':''}</div></article>`;
 }).join('')||'<p class="muted">'+['장소 카드에서 ☆ 관심 장소를 눌러 주세요.','행사를 저장한 뒤 즐겨찾기에서 신청일을 지정해 주세요.','이번 주에 종료되는 행사가 없습니다.','최근 확인한 행사가 없습니다.'][i]+'</p>'}</details>`).join('');
 updateEventMarkup($('newsList'),html);
}
function dialog(id,title,contents){
 const el=document.createElement('dialog');
 el.id=id;el.setAttribute('aria-labelledby',id+'Title');
 el.innerHTML=`<div class="section-heading"><h2 id="${id}Title">${title}</h2><button aria-label="닫기" data-close>닫기</button></div>`+contents;
 document.body.appendChild(el);
 el.querySelector('[data-close]').onclick=()=>el.close();
}
function initDialogs(){
 dialog('news','나들이 소식',`<p class="muted">전체 수집 범위 · 등록일이 없으면 이 기기에서 처음 본 날을 표시합니다. 첫 접속 때 기존 일정도 포함됩니다. 관심 장소와 예약 소식은 접속 시 갱신됩니다.</p><div id="newsList"></div>`);
 dialog('journal','방문 기록',`<p class="muted">기록과 사진은 이 브라우저에만 보관됩니다. 사이트 데이터를 삭제하면 사라집니다.</p><button id="journalMap">다녀온 곳 지도</button><div id="journalList"></div>`);
 const rating=(id,name)=>`<label>${name} 만족도<select id="${id}"><option value="0">선택 안 함</option>${[5,4,3,2,1].map(n=>'<option value="'+n+'">'+n+'점</option>').join('')}</select></label>`;
 dialog('recorder','방문 기록 추가',`<form id="visitForm"><strong id="visitName"></strong>
 <label>방문일<input required type="date" id="visitDate"></label>
 <div class="ratings">${rating('childA','첫째')}${rating('childB','둘째')}</div>
 <label>다시 가고 싶나요?<select id="again"><option value="">미정</option><option value="yes">네</option><option value="no">아니요</option></select></label>
 <label>한 줄 메모<input placeholder="좋았던 순간을 적어 주세요" maxlength="150" id="memo"></label>
 <label>사진 한 장<input type="file" accept="image/*" id="photo"></label>
 <span id="saveError" role="alert"></span><button class="primary" id="saveVisit">저장하기</button></form>`);
 $('journalMap').onclick=()=>{$('journal').close();setMainView('map');setHistory(true);refitNadleMap();$('nadleMap').scrollIntoView({block:'center'})};
 $('visitForm').onsubmit=saveVisit;
}
function showJournal(){
 $('journalList').innerHTML=visits.map((v,i)=>`<article class="noticeRow"><small>${escapeHtml(v.day)}</small><strong>${escapeHtml(v.place)}</strong>
 ${v.photo?.startsWith('data:image/jpeg;base64,')?'<img alt="나들이 사진" src="'+escapeHtml(v.photo)+'">':''}
 <span>${[v.a?'첫째 '+v.a+'점':'',v.b?'둘째 '+v.b+'점':'',v.again?('재방문 '+(v.again==='yes'?'희망':'안 함')):''].filter(Boolean).join(' · ')}</span>
 <p>${escapeHtml(v.note)}</p><button data-remove="${i}">기록 삭제</button></article>`).join('')||'<p class="muted">지도 아래 장소 카드에서 방문 기록을 추가해 보세요.</p>';
 $('journalMap').disabled=!visits.length;
 if(!$('journal').open)$('journal').showModal();
}
async function thumb(file){
 if(!file)return '';
 const bitmap=await createImageBitmap(file);
 const canvas=document.createElement('canvas'),ratio=Math.min(1,800/Math.max(bitmap.width,bitmap.height));
 canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 return canvas.toDataURL('image/jpeg',.76);
}
async function saveVisit(event){
 event.preventDefault();
 $('saveVisit').disabled=true;
 const {key,place,position,kind}=editingPin;
 try{
  const v={key,place,position,kind,day:$('visitDate').value,a:Number($('childA').value),b:Number($('childB').value),again:$('again').value,note:$('memo').value.trim(),photo:await thumb($('photo').files[0])};
  const updated=[v,...visits].sort((a,b)=>b.day.localeCompare(a.day));
  if(!storeLocal('visits:v1',updated))throw Error();
  visits=updated;
  $('recorder').close();renderEvents();showJournal();
 }catch{$('saveError').textContent='저장하지 못했어요. 브라우저 저장 공간이나 사진 형식을 확인해 주세요.'}
 finally{$('saveVisit').disabled=false}
}
function applyFilters(){
 const ages=[...document.querySelectorAll('#preferences input:checked')].map(i=>i.value);
 const labels=ages.map(a=>a==='school'?'초등':a+'세');
 filters={ages};
 for(const select of document.querySelectorAll('#preferences select')){
  filters[select.id]=select.value;
  if(select.value)labels.push(select.selectedOptions[0].text);
 }
 if($('eventType').value!=='all')labels.push($('eventType').selectedOptions[0].text);
 $('filterState').textContent=labels.length||'';
 $('filterText').textContent=labels.join(' · ')||'연령, 비용, 이동시간으로 찾아보세요';
 $('resetQuick').hidden=!labels.length;
 setHistory(false);mapAutoFit=true;lastMapExtent='';renderEvents();
}
function clearConditions(){
 document.querySelectorAll('#preferences input').forEach(i=>i.checked=false);
 document.querySelectorAll('#preferences select').forEach(i=>i.value='');
 $('eventType').value='all';$('mapSearch').value='';$('showPlaces').checked=true;
 $('mapAll').click();applyFilters();
}
function initPlanner(){
 initDialogs();
 const placeId=new URLSearchParams(location.search).get('place');
 const linkedPlace=facilities.find(f=>f.id===placeId);
 if(linkedPlace)$('mapSearch').value=linkedPlace.name;
 $('mapSettings').open=!!linkedPlace||innerWidth>650;
 $('mapSearch').addEventListener('input',()=>{setHistory(false);refitNadleMap()});
 $('preferences').onchange=applyFilters;
 $('eventType').onchange=applyFilters;
 $('clearFilters').onclick=$('resetQuick').onclick=clearConditions;
 $('showPlaces').onchange=()=>{setHistory(false);refitNadleMap()};
 $('visitMode').onclick=()=>{setHistory(!historyMode);refitNadleMap()};
 $('allCards').onclick=refitNadleMap;
 $('journalButton').onclick=showJournal;
 $('newsButton').onclick=()=>{$('news').showModal();renderNews()};
 for(const btn of $('listDistances').children)btn.onclick=()=>setDriveLimit(Number(btn.dataset.limit));
 document.addEventListener('click',event=>{
  const b=event.target.closest('button');if(!b)return;
  const {pick,action,key,remove,reminder}=b.dataset;
  if(pick!=null){
   const pin=recommendedPins[Number(pick)];
   if(outingDateMode==='overview')setOutingDate('weekend');
   focusPin(pin.key);
  }
  if(action){
   const p=currentPins.find(p=>p.key===decodeURIComponent(key));if(!p)return;
   if(action==='focus')focusPin(p.key);
   if(action==='watch'){
    const id=canonicalVenue(p.place);
    const next=subscriptions.includes(id)?subscriptions.filter(x=>x!==id):[...subscriptions,id];
    if(!storeLocal('following:v1',next)){alert('관심 장소를 저장할 수 없습니다.');return}
    subscriptions=next;renderEvents();
   }
   if(action==='visit'){
    editingPin=p;$('visitForm').reset();$('visitName').textContent=p.place;
    $('visitDate').value=$('visitDate').max=kstDate();$('saveError').textContent='';$('recorder').showModal();
   }
  }
  if(reminder){const id=decodeURIComponent(reminder);if(!favorites[id])toggleFavorite(id);$('news').close();setMainView('events');setEventView('favorites');$('eventFavTab').focus()}
  if(remove!=null&&confirm('이 방문 기록과 사진을 삭제할까요?')){
   const next=visits.filter((v,i)=>i!==Number(remove));
   if(!storeLocal('visits:v1',next))return;
   visits=next;if(!visits.length)setHistory(false);renderEvents();showJournal();
  }
 });
 setDriveLimit(driveLimit);
 applyFilters();
}

