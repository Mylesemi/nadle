function clean(value){
 return String(value??'').replace(/<[^>]*>/g,' ').replace(/&amp;/gi,'&')
  .replace(/&(?:#(x[0-9a-f]+|\d+)|([a-z]+));/gi,(whole,code,name)=>{
   if(name)return ({quot:'"',apos:"'",nbsp:' ',ndash:'–',lsquo:'‘',rsquo:'’',lt:'<',gt:'>'})[name.toLowerCase()]??whole;
   const n=Number(code.replace(/^x/i,'0x'));
   return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):' ';
  }).replace(/\s+/g,' ').trim();
}
function eventType(title) {
 if(/페스티벌|축제|페스타|마켓/.test(title))return 'festival';
 if(/공연|연주회|연극|뮤지컬|콘서트|국악|페인터즈|춤춤|교대의식|파수의식|봉수의식|문화가 흐르는 서울광장|구석구석라이브|오페라|발레/.test(title))return 'performance';
 if(/전시|기획전|사진전|특별전|거장전|체험|투어|박람회|페어|엑스포|팔색찬란|컬처라운지/.test(title))return 'experience';
 return 'festival';
}
function imageUrl(raw,base) {
 if(!raw)return;
 try{
  const u=new URL(raw,base);
  if(u.protocol==='http:')u.protocol='https:';
  if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;
 }catch{}
}
module.exports={clean,eventType,imageUrl};
