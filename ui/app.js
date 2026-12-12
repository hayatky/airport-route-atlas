'use strict'
const $=id=>document.getElementById(id),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const api=window.go.main.App
const map=L.map('map',{zoomControl:false,minZoom:1,maxZoom:12,zoomSnap:.25,preferCanvas:true,maxBounds:[[-86,-225],[86,225]]}).setView([34,30],2)
L.control.zoom({position:'topright'}).addTo(map)
map.attributionControl.setPrefix('Leaflet · Natural Earth · OurAirports')
const land=L.geoJSON(world,{interactive:false,style:{color:'#455f76',weight:.75,fillColor:'#21384b',fillOpacity:1}}).addTo(map)
const pins=L.layerGroup().addTo(map),labels=L.layerGroup().addTo(map),line=L.layerGroup().addTo(map)
const views={all:[[-54,-172],[74,179]],jp:[[24,124],[46,147]],eu:[[36,-10],[61,29]],us:[[23,-128],[55,-60]]}
function view(k){map.fitBounds(views[k],{padding:[20,35],animate:false})}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view))
const regions={'':'全地域',JP:'日本',EA:'東アジア',EU:'ヨーロッパ',NA:'北米・カリブ',SA:'南米',OC:'オセアニア',AS:'アジア',AF:'アフリカ',AN:'南極'}
const ja={RJTT:'東京・羽田',RJAA:'成田',RJCC:'新千歳',RJCK:'釧路',RJER:'利尻',RJFR:'北九州',RJFU:'長崎',RJSD:'佐渡',RJTH:'八丈島',RJTI:'東京ヘリポート',ROKR:'慶良間',RORS:'下地島',RJX7:'薩摩硫黄島',RJX8:'諏訪之瀬島',JP0052:'北海道スペースポート',RJFF:'福岡',RJBB:'関西',RJGG:'中部',RJOO:'伊丹',ROAH:'那覇',EGLL:'ロンドン・ヒースロー',EDDF:'フランクフルト',KLAX:'ロサンゼルス',KJFK:'ニューヨーク JFK'}
const country=new Intl.DisplayNames(locale,{type:'region'})
const countries=c=>/^[A-Z]{2}$/.test(c)?country.of(c):c
let report,all=[],live=[],shown=[],routes=[],selection='',planning=false
const name=a=>(!en&&ja[a.c])||a.g[0],pos=a=>[+a.g[1],+a.g[2]],active=i=>i.Status==='導入'
const dots={'外部':'#58e6c3','ストア等':'#ffba68','部分改修':'#cb9aff'}
const color=a=>a.items.some(active)?(light?({'外部':'#007969','ストア等':'#c25b00','部分改修':'#9149aa'}[a.items[0].Group]||'#265dc4'):dots[a.items[0].Group]||'#75adff'):'#8996a6'
function paint(){
 land.setStyle(light?{fillColor:'#fbfaf5',color:'#a4b9c7'}:{fillColor:'#21384b',color:'#455f76'})
 line.eachLayer(l=>{if(l instanceof L.Polyline)l.setStyle({color:light?'#007969':'#58e6c3'})})
 draw()
}
window.addEventListener('atlas-theme',paint)
const region=(a,v)=>!v||a.g[8]===v||v==='JP'&&a.g[3]==='JP'||v==='EA'&&['JP','CN','TW','HK','KR','MO'].includes(a.g[3])||v==='@'+a.g[3]
const opts=entries=>entries.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(label(v))+'</option>').join('')
function dialog(html){$('info').innerHTML=html;$('modal').showModal()}
async function scan(){
 $('scan').disabled=true;$('total').textContent=tr('スキャン中…','Scanning…')
 try{
 report=await api.Scan()
 let by=new Map()
 report.Items.forEach((i,j)=>{i.j=j;if(!i.Geo)return
 if(!by.has(i.Code))by.set(i.Code,{c:i.Code,g:i.Geo,items:[]})
 by.get(i.Code).items.push(i)})
 all=[...by.values()].sort((a,b)=>Number(b.g[3]==='JP')-Number(a.g[3]==='JP')||a.c.localeCompare(b.c))
 for(const a of all)a.items.sort((i,j)=>Number(active(j))-Number(active(i))||Number(j.Group==='外部')-Number(i.Group==='外部')||Number(j.Group==='ストア等')-Number(i.Group==='ストア等'))
 live=all.filter(a=>a.items.some(i=>active(i)&&i.Group!=='部分改修'))
 let rs=Object.entries(regions).concat([...new Set(all.map(a=>a.g[3]))].sort().map(c=>['@'+c,countries(c)+' · '+c]))
 for(let id of ['region','area','origin']){let v=$(id).value;$(id).innerHTML=opts(id==='origin'?[['','指定なし'],...live.map(a=>[a.c,a.c+' '+name(a)])]:rs);$(id).value=v;if($(id).selectedIndex<0)$(id).selectedIndex=0}
 $('total').textContent=en?live.length+' airports · '+report.Items.filter(i=>i.Status==='要確認').length+' to review':live.length+' 空港 ＋ 部分改修のみ '+(all.filter(a=>a.items.some(active)).length-live.length)+' 地点　/　要確認 '+report.Items.filter(i=>i.Status==='要確認').length+' 件'
 if(!live.some(a=>fits(a))&&tier)tier=0
 refreshBar();render()
 window.runtime?.WindowSetTitle(en?'Airport Route Atlas   /   MSFS 2024    ·    '+live.length+' airports':'Airport Route Atlas   /   MSFS 2024    ·    '+live.length+' 空港   ·   '+Object.keys(report.Strips||{}).length+' 地点の滑走路')
 }catch(e){$('total').textContent=tr('スキャン失敗','Scan failed');dialog(esc(label(String(e))))}finally{$('scan').disabled=false}
}
function closeCard(){selection='';line.clearLayers();$('card').hidden=true;document.querySelector('.selected')?.classList.remove('selected')}
function mode(p){planning=p;$('plan').hidden=!p;$('filters').hidden=p;$('library').classList.toggle('active',!p);$('planner').classList.toggle('active',p);render()}
$('library').onclick=()=>mode(false);$('planner').onclick=()=>mode(true);$('scan').onclick=scan
function mark(k){selection=k;document.querySelector('.selected')?.classList.remove('selected');let row=$('r'+k);if(row){row.classList.add('selected');row.scrollIntoView({block:'nearest'})}}
function draw(){
 pins.clearLayers();labels.clearLayers()
 let used=[]
 for(const a of shown){
 let m=L.circleMarker(pos(a),{radius:map.getZoom()>4?6:4.6,weight:1.4,color:light?'white':'#081421',fillColor:color(a),fillOpacity:1}).addTo(pins)
 m.bindTooltip(esc(a.c+'　'+name(a))).on('click',()=>detail(a))
 let p=map.latLngToContainerPoint(pos(a))
 if(map.getZoom()>=4&&!used.some(q=>Math.abs(q.x-p.x)<54&&Math.abs(q.y-p.y)<32)){
 used.push(p);L.marker(pos(a),{interactive:false,icon:L.divIcon({className:'code',html:esc(a.c),iconSize:[52,15],iconAnchor:[26,-8]})}).addTo(labels)}
 }
 if(map.getZoom()<4)for(let [y,x,t] of [[51,-104,'北アメリカ'],[-14,-54,'南アメリカ'],[23,13,'アフリカ'],[50,85,'アジア'],[-25,134,'オーストラリア'],[64,16,'ヨーロッパ']])L.marker([y,x],{interactive:false,icon:L.divIcon({className:'label',html:label(t),iconSize:[110,20]})}).addTo(labels)
}
function render(){
 if(!report)return
 closeCard();$('list').scrollTop=0
 if(planning){suggest();draw();return}
 let q=$('query').value.trim().toLowerCase(),s=$('status').value,g=$('group').value
 shown=[]
 for(let a of all){
 if(!fits(a)||!region(a,$('region').value)||$('bounds').checked&&!map.getBounds().contains(pos(a)))continue
 let items=a.items.filter(i=>(!g||i.Group===g)&&(s==='すべて'||(s==='重複'?active(i)&&a.items.filter(active).length>1:i.Status===s))&&[a.c,...a.g,name(a),countries(a.g[3]),i.Name,i.Title,i.Author,ja[a.c]].join(' ').toLowerCase().includes(q))
 if(items.length)shown.push({...a,items})
 }
 $('count').textContent=en?shown.length+' locations · '+shown.reduce((n,a)=>n+a.items.length,0)+' packages':shown.length+' 地点　·　'+shown.reduce((n,a)=>n+a.items.length,0)+' パッケージ'
 $('list').innerHTML=shown.map(a=>`<button class="row" id="r${esc(a.c)}" style="--dot:${color(a)}"><u></u><span><strong>${esc(a.c)}</strong>　${esc(a.g[3])}${a.items.length>1?'　×'+a.items.length:''}<em>${esc(name(a))}</em></span><small>${esc(label(a.items[0].Group))}<em>${esc(label(a.items[0].Status))} · ${matchStrip(a)?.Length||"—"} m</em></small></button>`).join('')||tr('<div class="empty">該当する地点はありません。寸法不明や退避中の空港はサイズの「すべて」で確認できます。</div>','<div class="empty">No matches. Select All sizes to include parked airports and unknown runways.</div>')
 Array.from($('list').children).forEach((b,j)=>b.onclick=()=>detail(shown[j]))
 draw()
}
map.on('zoomend',draw).on('moveend',()=>{if(!planning&&$('bounds').checked)render()})
function pkg(i){return `<div class="pkg">${i.Toggle?'<button data-toggle="'+i.j+'">'+i.Toggle + tr(' にする','')+'</button>':''}<b>${esc(label(i.Group))} · ${esc(label(i.Status))}</b>　${esc(label(i.Source))}　${esc(i.XML)}<br>${esc(i.Name)}<em>${esc([i.Title,i.Author,i.Version,label(i.Reason)].filter(Boolean).join('　/　'))}</em><em>${esc(i.Path)}</em></div>`}
function detail(a){
 if(!a)return
 closeCard();a=all.find(b=>b.c===a.c)
 if(!$('bounds').checked||planning)map.setView(pos(a),Math.max(map.getZoom(),5),{animate:false})
 mark(a.c)
 line.addLayer(L.circleMarker(pos(a),{radius:12,color:'#fff',weight:2,fill:false,interactive:false}))
 $('card').innerHTML=`<button id="close">×</button><h2>${esc(a.c)}　${esc(name(a))}</h2><em>${esc(countries(a.g[3]))}　${esc(a.g[4])}　${tr('滑走路 ','Runway ')}${brief(a)}　${a.g[5]==='closed'?tr('現実では閉鎖','Closed in real life'):''}</em>
 <div class="strip">${[...new Set(strips(a).map(r=>r.Length+" × "+r.Width+" m"))].join("　")}<em>${[...new Set(strips(a).map(r=>esc(r.File)))].join("<br>")}</em></div>
 ${live.includes(a)&&fits(a)?tr('<div><button class="primary" id="from">ここからおすすめを探す →</button></div>','<div><button class="primary" id="from">Find flights from here →</button></div>'):''}
 ${a.items.map(pkg).join('')}<p>${tr('公式・ストア版はゲーム内のマイライブラリで切り替えてください。複数ある場合の表示優先順位は未判定です。','Manage official and Marketplace content in My Library in MSFS. Scenery priority is unknown.')}</p>`
 $('card').hidden=false;$('card').scrollTop=0;$('close').onclick=closeCard
 if($('from'))$('from').onclick=()=>{$('origin').value=a.c;$('area').value='';mode(true)}
}
document.addEventListener('click',e=>{
 const j=e.target.dataset.toggle;if(j==null)return
 const i=report.Items[j]
 dialog(`<h2>${esc(i.Code)} · ${i.Toggle}</h2>${esc(i.Path)}<p>${tr('MSFS とアドオン管理ソフトを終了してください。このパッケージ全体を Packages と同階層の AirfieldAtlas-Off に退避、または元の場所に復元します。リンクの場合はリンクだけを移動します。外部管理ソフトの同期で状態が変わる場合があります。','Close MSFS and add-on managers. Move the entire package to AirfieldAtlas-Off beside Packages, or restore it. Only the link moves for linked content. Add-on managers may reverse this change.')}</p><br><button class="primary" id="confirm">${tr('移動を実行','Confirm move')}</button>`)
 $('confirm').onclick=async()=>{$('confirm').disabled=true;try{await api.Toggle(i.ID);$('modal').close();changeTier(0);$('query').value='';$('group').value='';$('region').value='';$('bounds').checked=false;mode(false);$('status').value=i.Toggle==='OFF'?'退避':'導入';await scan()}catch(err){$('info').textContent=label(String(err))}}
})
$('audit').onclick=()=>dialog(`<h2>${tr('ライブラリの照合結果','Scan report')}</h2>${esc(report.Root)}<br>${tr('照合対象','Scanned')} ${report.Total} · ${tr('空港関連・要確認','Related or flagged')} ${report.Items.length}<br>${Object.entries(Object.groupBy(report.Items,i=>i.Status)).map(([k,v])=>label(k)+' '+v.length).join('　')}<p>${tr('「導入」はローカルの manifest が読め、明示的な無効指定がないものです。配信キャッシュ、登録、過去の索引、未接続の保管庫は別集計です。ゲーム内の実際の描画や購入元は判定できません。公式追加には World Update 等を含みます。区分はパッケージ名と空港コードによる推定です。','Installed means a readable manifest with no explicit disable flag. Cache entries, registrations, history and unlinked packages are counted separately. Sources marked * are estimates. Actual purchase channel and rendering order are unknown. Official updates include World Updates.')}</p><h3>${tr('滑走路寸法の取得元','Runway data sources')}</h3>${sourceSummary()}<h3>${tr('読取エラー・座標未確定','Read errors and unresolved locations')}</h3>${report.Warnings.map(x=>esc(label(x))).join('<br>')||tr('読取エラーなし','No read errors')}${report.Items.filter(i=>!i.Geo).map(pkg).join('')}<p>${tr('座標・滑走路 OurAirports ／ 地図 Natural Earth ／ Leaflet 1.9.4','Locations · OurAirports / Map · Natural Earth / Leaflet 1.9.4')}<br>${tr('シミュレーター専用。実際の運航には使えません。','Flight simulation only. Never use for real navigation.')}</p>`)
function val(id,min,max){return Math.min(max,Math.max(min,Number($(id).value)||0))}
function suggest(){
 let start=live.find(a=>a.c===$('origin').value),min=val('runway',0,10000),target=val('minutes',10,1440),speed=val('speed',40,700),extra=val('extra',0,200)
 let pool=live.filter(a=>region(a,$('area').value)&&fits(a,tier,min)&&a.g[5]!=='heliport'&&a.g[5]!=='closed')
 routes=[]
 for(let a of start?[start]:pool)for(let b of pool){
 if(start?a===b||!fits(a,tier,min):a.c>=b.c)continue
 let nm=map.distance(pos(a),pos(b))/1852
 if(nm<10)continue
 let t=Math.round(nm*1.08/speed*60+extra)
 routes.push({a,b,nm:Math.round(nm),t,d:t-target})
 }
 routes.sort((x,y)=>Math.abs(x.d)-Math.abs(y.d))
 routes=routes.slice(0,40)
 shown=[...new Set(routes.flatMap(r=>[r.a,r.b]))]
 $('count').textContent=en?'Closest to target · '+routes.length+' routes':'希望時間に近い順　·　上位 '+routes.length+' 経路'
 $('list').innerHTML=routes.map(({a,b,nm,t,d},i)=>`<button class="row" id="r${i}"><span><strong>${esc(a.c)} → ${esc(b.c)}</strong><em>${esc(name(a))} → ${esc(name(b))}</em></span><small style="color:var(--mint)">${t} ${tr('分','min')} (${d>0?'+':''}${d})<em>${nm} NM</em></small></button>`).join('')||tr('<div class="empty">地域を広げるか、滑走路長の条件を変更してください。</div>','<div class="empty">Try a wider region or a lower runway limit.</div>')
 Array.from($('list').children).forEach((b,j)=>b.onclick=()=>route(j))
 if(routes.length)route(0)
}
function route(j){
 closeCard();mark(j)
 let {a,b,nm,t}=routes[j],pts=[pos(a),pos(b)]
 let dx=pts[1][1]-pts[0][1]
 let paths=[pts]
 if(Math.abs(dx)>180){
 let x=dx>0?-180:180,y=pts[0][0]+(pts[1][0]-pts[0][0])*(x-pts[0][1])/(dx+2*x)
 paths=[[pts[0],[y,x]],[ [y,-x],pts[1] ]]
 view('all')
 }else map.fitBounds(pts,{paddingTopLeft:[65,85],paddingBottomRight:[65,175],maxZoom:7,animate:false})
 L.polyline(paths,{color:light?'#007969':'#58e6c3',weight:3,dashArray:'7 6',interactive:false}).addTo(line)
 for(let a of [routes[j].a,routes[j].b])L.circleMarker(pos(a),{radius:10,color:'#fff',weight:2,fill:false,interactive:false}).addTo(line)
 $('card').innerHTML=`<button id="close">×</button><h2>${esc(a.c)} → ${esc(b.c)}　 ·　${Math.floor(t/60)}${tr(' 時間','h')} ${t%60}${tr(' 分','m')}　 ·　${nm} NM</h2><div><button id="a">${esc(name(a))} ↗</button><button id="rev">⇄</button><button id="b">${esc(name(b))} ↗</button></div><p>${tr('滑走路','Runways')}　${brief(a)} → ${brief(b)}　${tr('概算・性能判定なし','Estimate only · performance unchecked')}</p>`
 $('card').hidden=false;$('close').onclick=closeCard;$('a').onclick=()=>detail(a);$('b').onclick=()=>detail(b);$('rev').onclick=()=>{Object.assign(routes[j],{a:b,b:a});$('r'+j).querySelector('strong').textContent=b.c+' → '+a.c;$('r'+j).querySelector('em').textContent=name(b)+' → '+name(a);route(j)}
}
$('plane').onchange=()=>{setPlane();let j=$('plane').selectedIndex;changeTier(j<3?j+1:0,false)}
for(let el of document.querySelectorAll('aside input,aside select'))if(el.id!=='plane')el.addEventListener(el.type==='search'?'input':'change',()=>{render();if(!planning&&!$('bounds').checked&&shown.length)map.fitBounds(shown.map(pos),{padding:[45,55],maxZoom:7,animate:false})})
paint();initJets();view('all');scan()




