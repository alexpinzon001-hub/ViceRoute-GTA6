/* ViceRoute: interactive collectible map, same progress as card album. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const api=window.ViceRouteMapProgress, frame=$("cardsMapFrame"), group=$("vrMapGroup"), search=$("vrMapSearch"), hide=$("vrMapHide"), status=$("vrMapCount");
if(!frame||!api)return;
const tr=(es,en,fr)=>({es,en,fr}[api.lang()]||es);
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const element=(tag,txt)=>{const el=document.createElement(tag);if(txt)el.textContent=txt;return el;};
for(const g of api.groups){const opt=element("option",g.name);opt.value=g.index;group.append(opt);}
let map,entries=[],loading=true,errors=0,openEntry=null;
function translate(){
  group.options[0].textContent=tr("Todas las colecciones","All collections","Toutes les collections");
  group.setAttribute("aria-label",tr("Colección en el mapa","Map collection","Collection sur la carte"));
  search.placeholder=tr("Buscar carta o lugar","Search card or place","Chercher carte ou lieu");search.setAttribute("aria-label",search.placeholder);
  $("vrMapHideLabel").textContent=tr("Ocultar encontradas","Hide found","Masquer les trouvées");
  $("vrMapLegend").textContent=tr("◆ Gris: pendiente · ✓ Dorado: encontrada","◆ Gray: pending · ✓ Gold: found","◆ Gris : à trouver · ✓ Doré : trouvée");
}
function stats(){
  if(loading){status.textContent=tr("Cargando ubicaciones…","Loading locations…","Chargement…");return;}
  const selected=entries.filter(matches),found=selected.filter(e=>api.isFound(e.group,e.row)).length;
  status.textContent=found+" / "+selected.length+" "+tr("encontradas en mapa","found on map","trouvées sur la carte")+(errors?" · "+tr("Datos parciales","Partial data","Données partielles"):"");
}
function matches(e){
  const q=norm(search.value);
  return (group.value==="all"||Number(group.value)===e.group)&&(!q||norm(e.row.value+" "+e.name+" "+e.area+" "+api.groups[e.group].name).includes(q));
}
function pickIcon(found){
  return L.divIcon({className:"vr-card-pin"+(found?" is-found":""),html:found?"✓":"◆",iconSize:[24,26],iconAnchor:[12,13],popupAnchor:[0,-13]});
}
function popup(e){
  const wrap=element("div"),h=element("h3",e.row.value),col=element("p",api.groups[e.group].name),area=element("p",e.area),button=element("button"),source=element("a",tr("Ver ubicación en GTA6Help ↗","See location on GTA6Help ↗","Voir le lieu sur GTA6Help ↗"));
  button.type="button";const paint=()=>{
    const found=api.isFound(e.group,e.row);
    button.classList.toggle("is-found",found);
    button.textContent=found?tr("✓ Encontrada · desmarcar","✓ Found · unmark","✓ Trouvée · décocher"):tr("Marcar como encontrada","Mark as found","Marquer comme trouvée");
    button.setAttribute("aria-pressed",String(found));
  };paint();
  button.addEventListener("click",()=>{api.toggle(e.group,e.row);paint();});
  if(e.url&&e.url.startsWith("https://gta6help.com/")){source.href=e.url;source.target="_blank";source.rel="noopener noreferrer";}
  wrap.append(h,col);if(e.area)wrap.append(area);wrap.append(button);if(source.href)wrap.append(source);
  return wrap;
}
function refresh(){
  translate();stats();if(!map)return;
  for(const e of entries){
    const found=api.isFound(e.group,e.row),visible=matches(e)&&!(hide.checked&&found);
    if(e.found!==found){e.marker.setIcon(pickIcon(found));e.marker.setZIndexOffset(0);e.found=found;}
    if(visible&&!map.hasLayer(e.marker))e.marker.addTo(map);
    else if(!visible&&map.hasLayer(e.marker))map.removeLayer(e.marker);
    if(e.marker.isPopupOpen())e.marker.setPopupContent(popup(e));
  }
}
function focusResults(){
  refresh();if(!map)return;
  const valid=entries.filter(e=>matches(e)&&!(hide.checked&&api.isFound(e.group,e.row)));
  if(!valid.length)return;
  if(valid.length===1){map.setView(valid[0].marker.getLatLng(),Math.max(map.getZoom(),3));valid[0].marker.openPopup();}
  else if(group.value!=="all"||search.value.trim())map.fitBounds(L.latLngBounds(valid.map(e=>e.marker.getLatLng())),{padding:[28,28],maxZoom:3});
}
function makeEntry(groupIndex,item){
  if(!item||!Number.isFinite(item.x)||!Number.isFinite(item.y)||typeof item.name!=="string")return null;
  const area=item.area||item.near||"",row=api.resolve(groupIndex,item.name,area);
  const found=api.isFound(groupIndex,row),marker=L.marker([item.y,item.x],{icon:pickIcon(found),title:row.value,alt:row.value,keyboard:true,riseOnHover:true,zIndexOffset:0});
  const e={group:groupIndex,name:item.name,area,url:item.mapUrl||item.url,row,marker,found};
  marker.bindPopup(()=>popup(e),{maxWidth:250,autoPanPadding:[18,35]});return e;
}
async function start(){
  translate();
  if(!window.L){frame.querySelector(".map-failure").textContent=tr("No se pudo cargar el mapa. Recarga esta página.","Map could not load. Reload this page.","La carte n’a pas pu charger. Actualisez.");loading=false;status.textContent=tr("Mapa no disponible","Map unavailable","Carte indisponible");return;}
  frame.replaceChildren();
  const crs=L.extend({},L.CRS.Simple,{transformation:new L.Transformation(1/32,512,-1/32,512)});
  map=L.map(frame,{crs,minZoom:-2,maxZoom:7,zoomSnap:1,zoomDelta:1,zoomControl:true,attributionControl:true,maxBounds:[[-16384,-16384],[16384,16384]],maxBoundsViscosity:0.9});
  const world=L.latLngBounds([[-16384,-16384],[16384,16384]]);
  // The provider names tiles zoom,row,column (y before x), not XYZ.
  L.tileLayer("https://gta6help.com/images/map/tiles/day/{z}/{z},{y},{x}.jpg",{minZoom:-2,minNativeZoom:0,maxNativeZoom:5,maxZoom:7,noWrap:true,bounds:world,attribution:'<a href="https://gta6help.com/map/data/" target="_blank" rel="noopener">GTA6Help</a> · <a href="https://map.gtadb.org/" target="_blank" rel="noopener">GTADB</a> · <a href="https://jeanropke.github.io/GTAVIMap/" target="_blank" rel="noopener">GTAVIMap</a>'}).addTo(map);
  map.fitBounds([[-8200,-10400],[10400,3200]],{padding:[8,8]});
  if("ResizeObserver" in window)new ResizeObserver(()=>map.invalidateSize({pan:true,animate:false})).observe(frame);
  else window.addEventListener("resize",()=>map.invalidateSize({pan:true,animate:false}));
  window.addEventListener("viceroute:mapfullscreen",ev=>{
    const center=map.getCenter(),zoom=map.getZoom(),expanded=!!ev.detail?.expanded;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      map.invalidateSize({pan:true,animate:false});
      if(expanded&&group.value==="all"&&!search.value.trim()&&zoom<=0){
        const overview=[[-8200,-10400],[10400,3200]];
        map.fitBounds(overview,{padding:[14,14],animate:false});

      }else map.setView(center,zoom,{animate:false});
    }));
  });
  const results=await Promise.all(api.groups.map(async g=>{
    try{
      const response=await fetch("https://gta6help.com/map/data/"+g.slug+".json",{signal:typeof AbortSignal.timeout==="function"?AbortSignal.timeout(15000):undefined});
      if(!response.ok)throw Error("HTTP "+response.status);
      const data=await response.json();if(!Array.isArray(data.items)||!data.items.length)throw Error("No locations");
      return data.items.map(i=>makeEntry(g.index,i)).filter(Boolean);
    }catch(err){
      errors++;return api.fallback.filter(i=>i.group===g.index).map(i=>makeEntry(g.index,i)).filter(Boolean);
    }
  }));
  entries=results.flat();loading=false;refresh();
  if(!entries.length){status.textContent=tr("No se cargaron ubicaciones. Recarga.","No locations loaded. Reload.","Aucun lieu chargé. Actualisez.");return;}
  if(group.value!=="all"||search.value.trim())focusResults();
}
window.addEventListener("viceroute:focuscard",ev=>{
  const d=ev.detail;if(!map||loading||!d)return;
  const entry=entries.find(e=>e.group===d.group&&e.row.key===d.key);
  if(!entry)return;
  ev.preventDefault();
  if(group.value!=="all"&&Number(group.value)!==entry.group)group.value="all";
  if(!matches(entry))search.value="";
  if(hide.checked&&api.isFound(entry.group,entry.row))hide.checked=false;
  refresh();
  frame.closest("#cardsMap").scrollIntoView({block:"start",behavior:"auto"});
  map.invalidateSize({pan:true,animate:false});
  map.setView(entry.marker.getLatLng(),Math.max(map.getZoom(),3),{animate:false});
  entry.marker.openPopup();
});
group.addEventListener("change",focusResults);
let searchTimer;search.addEventListener("input",()=>{clearTimeout(searchTimer);searchTimer=setTimeout(focusResults,180);});
hide.addEventListener("change",refresh);
window.addEventListener("viceroute:progresschange",refresh);
window.addEventListener("storage",e=>{if(e.key==="viceRouteCardsV1")refresh();});
start().catch(()=>{loading=false;status.textContent=tr("No se pudo cargar el mapa. Recarga.","Map could not load. Reload.","Impossible de charger la carte. Actualisez.");});
})();
