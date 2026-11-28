// A private package is data, never executable code. Program upgrades do not apply it.
const copy=x=>JSON.parse(JSON.stringify(x));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function inspectUpdate(state,pack,places){
  if(!pack||pack.format!=='jiangnan-trip-update/1'||!/^[-\w.]{1,100}$/.test(pack.id||'')||!Array.isArray(pack.days)||!pack.days.length||pack.days.length>5)throw Error('不是有效的行程增量更新包');
  if((state.appliedUpdates||[]).includes(pack.id))return {applied:true,days:[]};
  if(pack.placeDataRevision!=null&&!/^[-\w.]{1,80}$/.test(pack.placeDataRevision))throw Error('景点资料版本无效');
  const seen=new Set(),ids=new Set([...places,...state.custom].map(q=>q.id));
  const days=pack.days.map(d=>{
    const index=state.dates.indexOf(d.date);
    if(index<0||seen.has(index)||!Array.isArray(d.placeIds)||d.placeIds.length>200||!Array.isArray(d.baseOrders)||!d.baseOrders.length||d.baseOrders.length>20||d.baseOrders.some(a=>!Array.isArray(a)||a.length>200||a.some(id=>typeof id!=='string'))||d.placeIds.some(id=>typeof id!=='string'||!ids.has(id))||new Set(d.placeIds).size!==d.placeIds.length)throw Error('更新日期或地点无效');
    if(d.fixed&&(!Array.isArray(d.fixed)||d.fixed.some(x=>typeof x!=='string')))throw Error('固定安排格式错误');
    if(d.baseFixed&&(!Array.isArray(d.baseFixed)||d.baseFixed.some(a=>!Array.isArray(a)||a.some(x=>typeof x!=='string'))))throw Error('原固定安排格式错误');
    if(d.notes&&(!Array.isArray(d.notes)||d.notes.length>20||d.notes.some(x=>typeof x!=='string'||x.length>1000)))throw Error('行程提示格式错误');
    if(d.optionalIds&&(!Array.isArray(d.optionalIds)||d.optionalIds.some(id=>!d.placeIds.includes(id))))throw Error('可选地点格式错误');
    seen.add(index);
    const old=state.days[index],base=new Set(d.baseOrders.flat()),current=old.filter(i=>base.has(i.placeId)).map(i=>i.placeId);
    const orderConflict=!d.baseOrders.some(a=>equal(a,current));
    const fixedConflict=!!d.fixed&&!equal(state.fixed[index],d.fixed)&&!(d.baseFixed||[]).some(a=>equal(a,state.fixed[index]));
    const custom=old.filter(i=>!base.has(i.placeId)&&!d.placeIds.includes(i.placeId));
    return {...d,index,conflict:orderConflict||fixedConflict,orderConflict,fixedConflict,custom:custom.map(i=>i.placeId),added:d.placeIds.filter(id=>!old.some(i=>i.placeId===id)),removed:old.filter(i=>base.has(i.placeId)&&!d.placeIds.includes(i.placeId)).map(i=>i.placeId)};
  });
  if(pack.navigationTargets&&(typeof pack.navigationTargets!=='object'||Array.isArray(pack.navigationTargets)))throw Error('导航资料格式错误');
  for(const [key,value] of Object.entries(pack.navigationTargets||{})){
    if(!key||['__proto__','prototype','constructor'].includes(key)||!value||typeof value!=='object'||Array.isArray(value)||!['上海','苏州'].includes(value.city)||typeof value.actualName!=='string'||!value.actualName.trim()||typeof value.keyword!=='string'||!value.keyword.trim())throw Error('导航资料格式错误');
    if(['actualName','keyword','address','reference','source'].some(k=>value[k]!=null&&(typeof value[k]!=='string'||value[k].length>1000)))throw Error('导航文字格式错误');
    if(value.coords&&(!Number.isFinite(value.coords.lat)||!Number.isFinite(value.coords.lng)||Math.abs(value.coords.lat)>90||Math.abs(value.coords.lng)>180))throw Error('导航坐标格式错误');
  }
  return {applied:false,days};
}
export function applyUpdate(state,pack,places,choices,makeId){
  const review=inspectUpdate(state,pack,places);
  if(review.applied)return copy(state);
  const next=copy(state);
  for(const d of review.days){
    const choice=choices[d.date];
    if(!['keep','apply'].includes(choice))throw Error('请明确选择每个日期的处理方式');
    if(choice==='keep')continue;
    const old=next.days[d.index],known=new Map(old.map(i=>[i.placeId,i]));
    // Keep existing item identity, status, edits and paid bill references. Custom/completed/locked nodes survive.
    const wanted=d.placeIds.map(id=>{let existing=known.get(id);return {...(existing||{id:makeId(),placeId:id,status:'未出发',locked:false}),...(d.optionalIds?.includes(id)?{optional:true}:{})}});
    for(const it of old)if(!wanted.some(i=>i.id===it.id)&&(d.custom.includes(it.placeId)||it.locked||it.status!=='未出发'))wanted.splice(Math.min(old.indexOf(it),wanted.length),0,it);
    next.days[d.index]=wanted;
    if(d.fixed)next.fixed[d.index]=copy(d.fixed);
    if(d.notes){next.dayNotes??={};next.dayNotes[d.date]=copy(d.notes)}
  }
  // Hotel navigation metadata is explicitly supplied by the private import, never by public code.
  if(pack.navigationTargets)next.navigationTargets={...next.navigationTargets,...copy(pack.navigationTargets)};
  if(pack.placeDataRevision)next.placeDataRevision=pack.placeDataRevision;
  next.appliedUpdates=[...(next.appliedUpdates||[]),pack.id];
  return next;
}
