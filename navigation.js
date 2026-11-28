// Protocol parameters checked against AMap's iOS search / marker / path documentation.
export function cleanKeyword(value='') {
  return String(value).split(/[，,\n；;]/)[0].replace(/（(?:参考|导航说明|建议)[^）]*）/g,'').replace(/\((?:参考|导航说明|建议)[^)]*\)/g,'').trim();
}
export function navigationTarget(name, city, place, state={}) {
  const saved=state.navigationTargets?.[name]||{};
  const actualName=saved.actualName||place?.actualName||cleanKeyword(state.hotels?.[name]||name);
  const keyword=cleanKeyword(saved.keyword||place?.navKeyword||actualName);
  const coords=saved.coords||place?.coords;
  const verified=coords?.system==='GCJ-02'&&coords.verified===true&&Number.isFinite(coords.lng)&&Number.isFinite(coords.lat)&&Math.abs(coords.lng)<=180&&Math.abs(coords.lat)<=90;
  return {displayName:name,actualName,keyword,city:saved.city||place?.city||city,address:saved.address||place?.address||'',reference:saved.reference||'',poiId:saved.poiVerified?saved.poiId:null,coords:verified?coords:null};
}
export function mapLinks(to,from=null,mode='bus') {
  const params=new URLSearchParams({sourceApplication:'沪苏漫游'});
  let service='poi';
  if(to.coords&&from?.coords){service='path';Object.entries({slat:from.coords.lat,slon:from.coords.lng,sname:from.actualName,dlat:to.coords.lat,dlon:to.coords.lng,dname:to.actualName,dev:0,t:mode==='walk'?2:1}).forEach(([k,v])=>params.set(k,v));if(to.poiId)params.set('did',to.poiId)}
  else if(to.coords){service='viewMap';Object.entries({poiname:to.actualName,lat:to.coords.lat,lon:to.coords.lng,dev:0}).forEach(([k,v])=>params.set(k,v))}
  else params.set('name',to.keyword.startsWith(to.city)?to.keyword:to.city+to.keyword);
  return {ios:`iosamap://${service}?${params}`,web:'https://uri.amap.com/search?'+new URLSearchParams({keyword:to.keyword,city:to.city,src:'autumnjournal'}),keyword:to.keyword};
}
