const locale = localStorage.getItem('atlas.language')==='ja'?'ja':'en'
const en = locale==='en'
document.documentElement.lang=locale
const tr=(jp,english)=>en?english:jp
const strings={
'スキャン詳細':'Scan report','↻　再スキャン':'↻ Rescan','空港を探す':'Airports','おすすめ経路':'Route finder','すべて':'All','小型':'Small','中型':'Medium','大型':'Large','導入':'Installed','重複':'Duplicates','要確認':'Review','退避':'Parked','未接続':'Unlinked','無効':'Disabled','配信候補':'Stream cache','登録のみ':'Registered only','履歴のみ':'History only','すべての種類':'All sources','外部':'Community','ストア等':'Marketplace*','公式標準等':'Base edition*','公式追加':'Official updates','部分改修':'Partial','地図内のみ':'In map view','出発空港':'Departure','地域':'Region','ブロックタイム（分）':'Block time (min)','機種の目安':'Aircraft preset','小型ジェット':'Regional jet','大型ジェット':'Wide-body jet','ターボプロップ':'Turboprop','小型プロペラ':'Light prop','速度・地上時間・滑走路を調整':'Speed, time allowance and runway','巡航 kt':'Cruise (kt)','加算 分':'Extra (min)','追加下限 m':'Min. length (m)','直線距離 × 1.08 ÷ 巡航速度 ＋ 地上走行・昇降の補正。風は含みません。追加下限 0 で上のサイズ条件のみ適用。':'Distance × 1.08 ÷ cruise speed, plus taxi, climb and descent time. Wind is excluded. Set 0 m to use only the size filter.','出発空港が未指定なら、地域内の空港同士を比較します。両端にサイズ条件を適用します。':'Choose any departure to compare pairs within the region. Size limits apply at both ends.','世界':'World','日本':'Japan','欧州':'Europe','北米':'N. America','公式':'Official','○ その他':'○ Other','閉じる ×':'Close ×','全地域':'All regions','東アジア':'East Asia','ヨーロッパ':'Europe','北米・カリブ':'North America & Caribbean','南米':'South America','オセアニア':'Oceania','アジア':'Asia','アフリカ':'Africa','南極':'Antarctica','北アメリカ':'North America','南アメリカ':'South America','オーストラリア':'Australia','指定なし':'Any departure','履歴':'History','保管庫':'Add-on library','配信':'Streamed','対象外':'Excluded','名称対応表':'Package alias','airport 識別子':'Airport identifier','フォルダ名':'Folder name','タイトル':'Title','BGL 名・要確認':'BGL filename · review','空港コード未確定':'Unresolved airport code','移動先が存在するか確認できません。上書きはしません':'Destination exists or cannot be checked. Nothing was overwritten.','再スキャンしてください':'Rescan and try again.','MSFS が終了していることを確認できません':'Unable to confirm that MSFS is closed.','Content.xml を読めません。無効状態の判定は不完全です':'Cannot read Content.xml. Disabled packages may be missing.','MSFS 2024 の UserCfg.opt または Packages が見つかりません。EXE と同じ場所の AtlasPaths.txt に Config=設定フォルダの絶対パス を指定できます。':'Cannot find UserCfg.opt or Packages. In AtlasPaths.txt beside the EXE, set Config to the absolute path of the folder containing UserCfg.opt.'
}
function label(s){
 if(!en||!s)return s
 return strings[s]??s.replace(/^manifest 読取不可/,'Cannot read manifest')
}
const language=document.querySelector('#language'),theme=document.querySelector('#theme')
language.value=locale
language.onchange=()=>{localStorage.setItem('atlas.language',language.value);location.reload()}
if(en){
 for(const o of document.querySelectorAll('option:not([value])'))o.value=o.textContent
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 while(walker.nextNode()){
 const node=walker.currentNode,key=node.nodeValue.trim()
 if(Object.hasOwn(strings,key))node.nodeValue=node.nodeValue.replace(key,strings[key])
 }
 document.querySelector('#query').placeholder='Search ICAO, airport or developer'
 document.querySelector('#tiers').ariaLabel='Runway size'
}else{
 ;['OS に合わせる','ライト','ダーク'].forEach((text,i)=>theme.options[i].textContent=text)
}
const osTheme=matchMedia('(prefers-color-scheme: dark)')
theme.value=localStorage.getItem('atlas.theme')||'system'
let light=false
function updateTheme(){
 light=theme.value==='light'||(theme.value==='system'&&!osTheme.matches)
 document.documentElement.dataset.theme=light?'light':'dark'
 window.dispatchEvent(new Event('atlas-theme'))
}
theme.onchange=()=>{localStorage.setItem('atlas.theme',theme.value);updateTheme()}
osTheme.addEventListener('change',updateTheme)
updateTheme()
