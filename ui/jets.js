const preset=()=>[[0,0],[1500,30],[2000,30],[2600,40]]
const tierNames=['すべて','小型','中型','大型']
let tier=2, thresholds=preset(), bglOnly=false
try{
 let prefs=JSON.parse(localStorage.getItem('atlas.jet.1'))
 if(prefs&&[0,1,2,3].includes(prefs.tier)&&valid(prefs.thresholds)){tier=prefs.tier;thresholds=prefs.thresholds;bglOnly=!!prefs.bglOnly}
}catch{}
function valid(t){
 return Array.isArray(t)&&t.length===4&&t.every((r,j)=>Array.isArray(r)&&r.length===2&&r.every((n,k)=>Number.isInteger(n)&&n<=(k?300:9000)&&(j?n>0&&n>=t[j-1][k]:n===0)))
}
function strips(a){return (report.Strips?.[a.c]||[]).filter(r=>!bglOnly||r.Source==='BGL')}
function matchStrip(a,t=tier,min=0){
 let [l,w]=thresholds[t]
 return strips(a).filter(r=>r.Length>=Math.max(l,min)&&r.Width>=w).sort((x,y)=>y.Length-x.Length||y.Width-x.Width)[0]
}
function fits(a,t=tier,min=0){return (!t&&!min)||!!matchStrip(a,t,min)}
function brief(a){
 let r=matchStrip(a)||matchStrip(a,0)
 return r?r.Length+' × '+r.Width+' m · '+r.Source:tr('寸法不明','Unknown dimensions')
}
function originMenu(){
 let old=$('origin').value
 $('origin').innerHTML=opts([['','指定なし'],...live.filter(a=>fits(a)).map(a=>[a.c,a.c+' '+name(a)])])
 if(live.some(a=>a.c===old&&fits(a)))$('origin').value=old
}
function refreshBar(){
 for(let b of document.querySelectorAll('[data-tier]')){
 const yes=+b.dataset.tier===tier
 b.classList.toggle('active',yes);b.setAttribute('aria-pressed',yes)
 }
 $('limits').textContent=(tier?thresholds[tier].join(' × ')+tr(' m 以上',' m minimum'):tr('寸法不明を含む','All dimensions'))+'　·　'+(bglOnly?tr('BGL 限定','BGL only'):tr('BGL ＋ 航法','BGL + nav'))
 originMenu()
}
function changeTier(t,sync=true){
 tier=t
 try{localStorage.setItem('atlas.jet.1',JSON.stringify({tier,thresholds,bglOnly}))}catch{}
 if(sync&&t){$('plane').selectedIndex=t-1;setPlane()}
 if(sync)$('runway').value=0
 refreshBar();render()
 if(!planning&&!$('bounds').checked&&shown.length)map.fitBounds(shown.map(pos),{padding:[45,55],maxZoom:7,animate:false})
}
function setPlane(){
 let v=$('plane').value.split(',')
 $('speed').value=v[0];$('extra').value=v[1]
 $('runway').value=$('plane').selectedIndex<3?0:v[2]
}
function sourceSummary(){
 let counts={},missing=[]
 for(let a of live){let src=strips(a)[0]?.Source;if(!src)missing.push(a.c);else counts[src]=(counts[src]||0)+1}
 return Object.entries(counts).map(([k,n])=>k+' '+n).join('　')+tr('　不明 ',' · Unknown ')+missing.length+'<br>'+missing.map(esc).join('　')
}
function settings(){
 dialog(`<h2>${tr('ジェット旅客機の絞り込み','Runway filters')}</h2>${tr('同じ滑走路が長さと幅の両方を満たす空港を表示します。寸法はメートル単位で四捨五入します。','One runway must meet both minimums. Dimensions are rounded to the nearest metre.')}<div class="sizes"><b>${tr('サイズ','Size')}</b><b>${tr('最短の長さ（m）','Min. length (m)')}</b><b>${tr('最小幅（m）','Min. width (m)')}</b>${[1,2,3].map(j=>'<b>'+label(tierNames[j])+'　'+live.filter(a=>fits(a,j)).length+tr(' 空港',' airports')+'</b>'+thresholds[j].map((n,k)=>'<input type="number" min="1" id="v'+j+k+'" value="'+n+'">').join('')).join('')}</div>
 <select id="sourceMode"><option>${tr('シーナリー BGL を優先し、機体の航法データで補完','Prefer scenery BGL, then aircraft nav data')}</option><option>${tr('シーナリー BGL のみ','Scenery BGL only')}</option></select>
 <p>${tr('適用中の取得元（導入済みの空港）','Current sources for installed airports')}<br>${sourceSummary()}</p>
 <p>${tr('初期値は検索用の目安です。小型はリージョナルジェット、中型は A320 / B737、大型はワイドボディを想定。重量・気象・標高・舗装・駐機場・運用制限は反映しません。寸法不明の地点を確認するには「すべて」を選択してください。','Small, Medium and Large are search presets for regional jets, A320 / B737 and wide-body jets. Weight, weather, elevation, surface, stands and operational limits are excluded. Select All to include unknown dimensions.')}</p>
 <p id="bad" style="color:#ffbc72"></p><button id="apply" class="primary">${tr('適用','Apply')}</button> <button id="resetSizes">${tr('初期値に戻す','Reset defaults')}</button>`)
 $('sourceMode').selectedIndex=+bglOnly
 $('resetSizes').onclick=()=>{for(let j of [1,2,3])for(let k of [0,1])$('v'+j+k).value=preset()[j][k];$('sourceMode').selectedIndex=0}
 $('apply').onclick=()=>{
 let t=[[0,0],...[1,2,3].map(j=>[0,1].map(k=>Number($('v'+j+k).value)))]
 if(!valid(t)){$('bad').textContent=tr('長さ 1～9000、幅 1～300 の整数を小型から昇順に指定してください。','Enter increasing whole numbers. Length 1–9000 m and width 1–300 m.');return}
 thresholds=t;bglOnly=!!$('sourceMode').selectedIndex
 $('modal').close();changeTier(tier,false)
 }
}
function initJets(){
 for(let b of document.querySelectorAll('[data-tier]'))b.onclick=()=>changeTier(+b.dataset.tier)
 $('limits').onclick=settings
 if(tier){$('plane').selectedIndex=tier-1;setPlane()}
}

