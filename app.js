const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={saber:'剑',archer:'弓',lancer:'枪',rider:'骑',caster:'术',assassin:'杀',berserker:'狂',ruler:'裁',avenger:'仇',alterEgo:'分',moonCancer:'月',foreigner:'降',pretender:'伪',shielder:'盾',beast:'兽'};
const storageKey='fgo-bond.inventory.v1';
let saved={};
try {saved=JSON.parse(localStorage.getItem(storageKey))||{}} catch {}
const inventory={servants:{},equipment:{},...saved};
function save(){localStorage.setItem(storageKey,JSON.stringify(inventory))}
const normalized={};
const priority={skip:1,use:2,must:3};
for(const [id,value] of Object.entries(inventory.equipment)){
  const canonical=equipmentAliases.get(Number(id))??Number(id);
  if(!equipmentIndex.has(canonical))continue;
  const status=Array.isArray(value)?(value.some(n=>n>0)?'use':null):value?.status;
  if(priority[status]>(priority[normalized[canonical]?.status]||0))normalized[canonical]={status};
}
inventory.equipment=normalized;
let page=0, filtered=[],worker;
const workerURL=URL.createObjectURL(new Blob([matches.toString(),optimize.toString(),recommendSupport.toString(),'onmessage=e=>postMessage(recommendSupport(e.data))'],{type:'text/javascript'}));
function inputTeam(){
  if($('source').value==='sample')return {...example,cards:example.cards.map((c,i)=>{
    const entry=catalog.equipment.find(e=>e.name===sampleNames[i]);
    return {...c,id:entry.id,key:entry.id+'-1',name:entry.name+' · 满破'};
  })};
  const servants=catalog.servants.filter(s=>['use','must'].includes(inventory.servants[s.id])).map(s=>({...s,required:inventory.servants[s.id]==='must'}));
  const cards=borrowable.flatMap(c=>{
    const item=inventory.equipment[c.id];
    return item && item.status!=='skip'?[{...c,count:1,required:item.status==='must'}]:[];
  });
  return {servants,cards};
}
function view(stock){
  $('planner').hidden=stock;$('inventory').hidden=!stock;
  for(const [id,on] of [['stock',stock],['home',!stock]]){if(on)$(id).setAttribute('aria-current','page');else $(id).removeAttribute('aria-current')}
  cancelFill();
  if(stock)renderList();else renderBoard()
}
function modes(){
 const ce=$('kind').value==='equipment';
 $('show').innerHTML=(ce?['全部','羁绊礼装','已持有','参与计算','必带','暂时排除']:['全部','已持有','参与计算','必带','暂时排除']).map(x=>'<option>'+x+'</option>').join('');
 if(ce)$('show').value='羁绊礼装';
 $('clsLabel').hidden=ce;$('batch').textContent=ce?'持有全部筛选礼装':'持有全部筛选从者';page=0;renderList();
}
function renderList(){
 const kind=$('kind').value,ce=kind==='equipment',q=$('query').value.trim().toLowerCase(),mode=$('show').value;
 filtered=(ce?permanentEquipment:catalog.servants).filter(x=>{
   if(q&&!x.name.toLowerCase().includes(q)&&String(x.no)!==q)return false;
   if($('rarity').value && x.rarity!==Number($('rarity').value))return false;
   if(!ce && $('cls').value && x.cls!==$('cls').value)return false;
   const status=ce?inventory[kind][x.id]?.status:inventory[kind][x.id];
   if(mode==='参与计算')return status==='use';
   if(mode==='已持有')return !!status;
   if(mode==='必带')return status==='must';
   if(mode==='暂时排除')return status==='skip';
   return mode!=='羁绊礼装'||x.versions.some(r=>r.length);
 });
 const size=24,total=Math.max(1,Math.ceil(filtered.length/size));page=Math.min(page,total-1);
 $('quantity').textContent='筛选结果 '+filtered.length+' 项';$('pages').textContent=(page+1)+' / '+total;
 $('previous').disabled=!page;$('next').disabled=page+1>=total;
 $('list').innerHTML=filtered.slice(page*size,(page+1)*size).map(x=>{
 const state=inventory[kind][x.id];
 const status=ce?state?.status:state;
 const edit='<select aria-label="'+(ce?'礼装':'从者')+'状态">'+[['','未持有'],['use','参与计算'],['must','必带'],['skip','暂时排除']].map(([v,n])=>'<option value="'+v+'" '+(status===v?'selected':'')+'>'+n+'</option>').join('')+'</select>';
 return '<article class="entry" data-id="'+x.id+'"><img loading="lazy" alt="" src="'+esc(x.face)+'"><div><strong>'+esc(x.name)+'</strong><div class="sub">No.'+x.no+' · '+(labels[x.cls]||x.cls||'礼装')+' · '+x.rarity+'★ · '+x.cost+' COST</div></div><div class="edit">'+edit+'</div>'+(ce&&x.versions.some(v=>v.length)?'<details style="grid-column:1/-1"><summary>羁绊效果</summary>'+[x.versions[1]].map(v=>'<p>满破 · '+v.map(r=>esc(r.detail)+(r.event?'（常规配队按 0 计算）':'')).join('、')+'</p>').join('')+'</details>':'')+'</article>';
 }).join('')||'没有匹配条目';
}
$('list').onchange=e=>{
 const kind=$('kind').value,id=e.target.closest('.entry').dataset.id;
 const records=inventory[kind],value=e.target.value;
 if(kind==='servants'){
   inventory.beforeExclude??={};
   if(value==='skip' && records[id]!=='skip')inventory.beforeExclude[id]=records[id]??null;
   if(value!=='skip')delete inventory.beforeExclude[id];
 }
 if(!value)delete records[id];
 else records[id]=kind==='equipment'?{status:value}:value;
 save();renderList();
};
$('batch').onclick=()=>{
 const kind=$('kind').value;
 for(const x of filtered)inventory[kind][x.id]||=kind==='equipment'?{status:'use'}:'use';
 save();renderList();
};
$('previous').onclick=()=>{page--;renderList()};$('next').onclick=()=>{page++;renderList()};
$('stock').onclick=()=>view(true);$('home').onclick=()=>view(false);
$('use').onclick=()=>{if(usesSample()){const id=Object.keys(library.teams).find(id=>id!=='sample')||'mine';library.teams[id]||={name:'队伍 1'};selectTeam(id)}view(false)};
$('kind').onchange=modes;
for(const id of ['query','rarity','cls','show'])$(id).oninput=()=>{page=0;renderList()};
for(const cls of new Set(catalog.servants.map(s=>s.cls)))$('cls').add(new Option(labels[cls]||cls,cls));
for(let i=0;i<=5;i++)$('rarity').add(new Option(i+' 星',String(i)));
$('meta').textContent='国服图鉴 · '+catalog.servants.length+' 骑从者 / '+permanentEquipment.length+' 张常驻羁绊礼装 · 快照 '+catalog.date+' · Atlas Academy';
$('clear').onclick=()=>{for(const id of ['cls','rarity','query'])$(id).value='';$('show').value='全部';page=0;renderList()};
initializeEditor();
modes();
renderBoard();
