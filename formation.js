const representativeByFamily=new Map();
const equipmentAliases=new Map();
const permanentEquipment=catalog.equipment.filter(card=>{
  if(!card.versions[1].some(rule=>!rule.event && (rule.rate||rule.points)))return false;
  const family=card.name.split('：')[0];
  if(!['英灵肖像','英灵逢魔'].includes(family))return true;
  if(!representativeByFamily.has(family))representativeByFamily.set(family,card.id);
  const representative=representativeByFamily.get(family);
  equipmentAliases.set(card.id,representative);
  return card.id===representative;
});
const equipmentIndex=new Map(permanentEquipment.map(c=>[c.id,c]));
const borrowable=permanentEquipment.map(c=>({
  id:c.id,key:c.id+'-1',name:c.name+' · 满破',cost:c.cost,rules:c.versions[1].filter(r=>!r.event)
}));
const emptySlot=()=>({id:null,locked:false,normal:null,extra:null,grand:false});
const standardClasses=['saber','archer','lancer','rider','caster','assassin','berserker'];
const extraGroups={
  EX1:['ruler','avenger','moonCancer','shielder'],
  EX2:['alterEgo','foreigner','pretender','beast','beastEresh','unBeastOlgaMarie']
};
function grandGroup(cls){
  return Object.keys(extraGroups).find(key=>extraGroups[key].includes(cls))||cls;
}
function allowedClass(group,cls){return !group || grandGroup(cls)===group}
const teamKey='fgo-bond.teams.v1';
let library;
try{library=JSON.parse(localStorage.getItem(teamKey))}catch{}
library ||= {active:'mine',teams:{}};
delete library.teams.sample;
if(!Object.keys(library.teams).length)library.teams.mine={name:'队伍 1'};
if(!Object.hasOwn(library.teams,library.active))library.active=Object.keys(library.teams)[0];
const boards={};
for(const [id,t] of Object.entries(library.teams))if(t.board)boards[id]=t.board;
function profile(){return library.teams[$('source').value]}
function selectTeam(id){
  cancelFill();
  $('source').replaceChildren(...Object.entries(library.teams).map(([key,t])=>new Option(t.name,key)));
  $('source').value=id;library.active=id;
  const t=profile();t.cls=grandGroup(t.cls)||'';$('teamClass').value=t.cls||'';$('teamName').value=t.name;$('budget').value=t.budget??116;$('slots').value=t.slots==='full'?'full':'auto';
}
function persistTeam(){
  Object.assign(profile(),{board,budget:$('budget').value,slots:$('slots').value});
  localStorage.setItem(teamKey,JSON.stringify(library));
}
let editing,limit,available,board,items,borrowCards;

function cancelFill(){
  $('alternatives').hidden=true;
  worker?.terminate();
  worker=null;
  $('solve').disabled=false;
  $('notice').textContent='';
}
function setupBoard(){
  const source=$('source').value;
  available=inputTeam();
  const config=profile(), banned=exclusionSet();

  available={...available,servants:available.servants.filter(s=>!banned.has(String(s.id)) && allowedClass(config.cls,s.cls))};

  items=new Map(available.cards.map(c=>[c.key,c]));
  borrowCards=new Map(borrowable.map(card=>[card.key,card]));
  boards[source] ||= Array.from({length:6},emptySlot);
  board=boards[source];
  // Reconcile assignments after changes in the inventory.
  const remaining=new Map(available.cards.map(c=>[c.key,c.count]));
  for(const slot of board.slice(0,5)){
    if(!available.servants.some(s=>s.id===slot.id)){Object.assign(slot,{...emptySlot(),grand:slot.grand});continue}
    for(const field of ['normal','extra']){
      const key=slot[field],count=remaining.get(key)||0;
      if(count)remaining.set(key,count-1);else slot[field]=null;
    }
  }
}
function resolvedTeam(){
  return board.map((slot,i)=>{
    const pool=i===5?borrowCards:items;
    return {...slot,s:(i===5?catalog.servants:available.servants).find(s=>s.id===slot.id),
      normal:pool.get(slot.normal),extra:slot.grand?pool.get(slot.extra):null};
  });
}
function currentStats(team){
  let total=0,cost=0;
  const rows=team.map((slot,index)=>{
    const parts=[];
    if(index<5 && slot.s){
      cost+=slot.s.cost+Math.max(slot.normal?.cost||0,slot.extra?.cost||0);
      team.forEach((owner,j)=>{
        if(j!==5 && !owner.s)return;
        for(const c of [owner.normal,owner.extra].filter(Boolean)){
          for(const r of c.rules){
            if(!matches(r,slot.s)||(r.personal && j!==index))continue;
            const rate=j===5?(r.supportRate??r.rate):r.rate;
            if(rate||r.points)parts.push({name:c.name+(j===5?'（助战）':''),rate,points:r.points});
          }
        }
      });
    }
    const rate=parts.reduce((sum,r)=>sum+r.rate,0);
    total+=rate;
    return {rate,parts};
  });
  return {rows,total,cost};
}
function renderBoard(){
  setupBoard();
  for(const slot of board)for(const field of ['normal','extra'])if(!slot[field])slot[field+'Locked']=false;
  renderBanned();persistTeam();
  const team=resolvedTeam(),stats=currentStats(team),budget=Number($('budget').value);
  const summary='<div class="summary"><span>羁绊加成：</span><strong>'+stats.total+'%</strong><small>'+stats.cost+' / '+budget+' COST'+(stats.cost>budget?' · 超出预算':'')+'</small></div>';
  $('result').innerHTML=summary+'<h2>当前阵容</h2><p class="sub">拖动头像或礼装可换位，点击可更换。</p><div class="team">'+team.map((slot,i)=>{
    const role=i===5?'助战':'队员 '+(i+1);
    function equip(field){
      const card=slot[field],label=field==='extra'?'冠位礼装':'普通礼装';
      return '<div class="equip-row"><button class="cardlink" data-field="'+field+'" '+(i<5 && !slot.s?'disabled':'')+'>'+ (card?'<img alt="" src="'+esc(equipmentIndex.get(card.id).face)+'">':'＋ ')+'<span>'+label+'<br>'+esc(card?.name||'选择礼装')+'</span></button><label><input type="checkbox" data-card-lock="'+field+'" '+(card && slot[field+'Locked']?'checked ':'')+(card?'':'disabled')+'> 锁定礼装</label></div>';
    }
    if(i===5)return '<article class="member" data-slot="5"><h3>助战礼装 · 0 COST</h3><label><input type="checkbox" id="supportGrand" '+(slot.grand?'checked':'')+'> 冠位助战</label>'+equip('normal')+(slot.grand?equip('extra'):'')+'</article>';
    const banButton='<button type="button" data-ban '+(slot.s?'aria-label="快速禁用 '+esc(slot.s.name)+'"':'disabled')+'>快速禁用</button>';
    const lock='<label class="slot-lock"><input data-lock type="checkbox" '+(slot.locked?'checked ':'')+(slot.s?'':'disabled')+'> 必带</label>';
    const {parts,rate}=stats.rows[i];
    return '<article class="member" data-slot="'+i+'"><div class="member-heading sub"><span>'+role+(slot.s?.required?' · 必带':'')+'</span>'+lock+'</div><div class="slot-actions"><label><input type="checkbox" data-grand '+(slot.grand?'checked':'')+'> 冠位从者</label> '+banButton+'</div><button class="portrait" data-field="id" >'+(slot.s?'<img alt="" src="'+esc(slot.s.face)+'">':'<span>＋</span>')+'<b>'+esc(slot.s?.name||'选择从者')+'</b></button>'+equip('normal')+(slot.grand?equip('extra'):'')+(i<5?'<details><summary>羁绊 +'+rate+'%</summary>'+ (parts.map(r=>'<div>'+esc(r.name)+'　+'+r.rate+'%'+(r.points?'　+'+r.points+' 点':'')+'</div>').join('')||'无加成')+'</details>':'')+'</article>';
  }).join('')+'</div>';
}
function renderChoices(){
  if(editing.field==='required'){renderBanChoices();return}
  const {index,field}=editing,person=field==='id',support=index===5;
  const excluded=exclusionSet();
  const manual=person?[...available.servants,...catalog.servants.filter(s=>excluded.has(String(s.id)) && allowedClass(profile().cls,s.cls))]:[];
  const candidates=person?(support?catalog.servants:manual):[...(support?borrowCards:items).values()];
  const q=$('findItem').value.trim().toLowerCase(),cls=$('pickClass').value,stars=$('pickStars').value;
  const used=new Map();
  for(const [i,slot] of board.slice(0,5).entries()){
    for(const f of ['normal','extra'])if(i!==index||f!==field)used.set(slot[f],1+(used.get(slot[f])||0));
  }
  const result=candidates.filter(c=>{
    const meta=person?c:equipmentIndex.get(c.id);
    if(q && !c.name.toLowerCase().includes(q) && String(meta.no)!==q)return false;
    if(stars && meta.rarity!==Number(stars))return false;
    if(person)return (!cls||meta.cls===cls) && (support||!board.slice(0,5).some((s,i)=>i!==index&&s.id===c.id));
    return (field!=='extra'||c.rules.length) && (support||(used.get(c.key)||0)<c.count);
  });
  $('pickCount').textContent=result.length+' 项';
  $('choices').innerHTML=result.slice(0,limit).map(c=>{
    const meta=person?c:equipmentIndex.get(c.id);
    const notes=person?(labels[c.cls]||c.cls||''):(c.rules.map(r=>r.detail).filter(Boolean)[0]||'');
    return '<button class="choice" data-key="'+esc(person?c.id:c.key)+'"><img loading="lazy" alt="" src="'+esc(meta.face)+'"><span><b>'+esc(c.name)+(person&&excluded.has(String(c.id))?' · 已禁用':'')+'</b><small>'+(support?0:meta.cost)+' COST · '+esc(notes)+'</small></span></button>';
  }).join('')||'<p>没有可选条目。可调整筛选或前往「我的图鉴」设置库存。</p>';
  $('more').hidden=result.length<=limit;
}
function openPicker(index,field){
  cancelFill();
  editing={index,field};limit=30;
  $('findItem').value='';$('pickStars').value='';$('pickClass').value='';
  $('pickTitle').textContent=(index===5?'助战':'队员 '+(index+1))+' · '+({id:'选择从者',normal:'普通礼装',extra:'冠位礼装'}[field]);
  $('confirmRequired').hidden=field!=='required';
  $('removeItem').hidden=field==='required';
  $('pickClassLabel').hidden=field==='normal'||field==='extra';
  if(field==='required')$('pickTitle').textContent='选择禁用从者';
  renderChoices();$('picker').showModal();
}
function applyCrown(index,on){

  board[index].grand=on;
  if(!on)board[index].extra=null;
}
function locksForSlot(slot){
  return [slot.normalLocked && slot.normal,slot.grand && slot.extraLocked && slot.extra];
}
function recommend(){
  cancelFill();
  if(!$('budget').value||!$('budget').reportValidity())return;
  const team=resolvedTeam(),grandSlots=team.slice(0,5).flatMap((s,i)=>s.grand?[i]:[]),support=team[5];
  $('solve').disabled=true;$('notice').textContent='正在计算推荐阵容…';
  const job=new Worker(workerURL);worker=job;
  const found=[];
  function applyTeam(data){
    data.team.slice(0,5).forEach((r,i)=>{
      board[i]={...board[i],id:r.s.id,locked:!!board[i].locked,grand:r.grand,normal:r.cards[0]?.key||null,extra:r.cards[1]?.key||null};
    });
    const borrowed=data.team[5].cards;
    board[5].normal=borrowed[0]?.key||null;
    board[5].extra=borrowed[1]?.key||null;
    renderBoard();$('notice').textContent='已填入推荐阵容，可继续手动调整。';
  };
  function next(){
    $('moreTeams').disabled=true;
    $('moreTeams').textContent='正在查找…';
    job.postMessage(null);
  }
  $('variants').replaceChildren();
  $('moreTeams').onclick=next;
  $('moreTeams').hidden=false;
  job.onmessage=({data:{value,done}})=>{
    if(job!==worker)return;
    $('solve').disabled=false;
    if(done){
      $('moreTeams').hidden=true;job.terminate();worker=null;
      if(found.length===1)$('notice').textContent='当前条件下只有这一组队员达到最高加成。';
      return;
    }
    if(value.error){cancelFill();$('notice').textContent=value.error;return}
    found.push(value);
    const button=document.createElement('button');
    const members=value.team.slice(0,5).map(row=>row.s.name).join('、');
    button.textContent=members+'　·　属性匹配合计 '+value.affinities+'　·　'+value.cost+' COST';
    button.onclick=()=>applyTeam(value);
    $('variants').append(button);
    if(found.length===1)applyTeam(value);
    $('alternatives').hidden=found.length<2;
    $('moreTeams').disabled=false;$('moreTeams').textContent='继续查找同加成阵容';
    if(found.length<3)next();
  };
  job.onerror=()=>{if(job===worker){cancelFill();$('notice').textContent='推荐计算失败，请重试。'}};
  const servants=available.servants.map(s=>({...s,affinities:borrowable.filter(card=>
    card.rules.some(r=>r.rate>0 && r.groups.length && matches(r,s))).length}));
  job.postMessage({...available,servants,budget:Number($('budget').value),full:$('slots').value==='full',
    cardLocks:board.slice(0,5).map(locksForSlot),locks:board.slice(0,5).map(slot=>slot.locked?slot.id:null),grandSlots,support:{candidates:[...borrowCards.values()],grand:support.grand,locks:locksForSlot(board[5])}});
}
function exclusionSet(){
  const ids=new Set(Object.keys(inventory.servants).filter(id=>inventory.servants[id]==='skip'));
  return ids;
}
function saveExclusions(ids){
  inventory.beforeExclude??={};
  for(const id of exclusionSet()){
    if(ids.has(id)||inventory.servants[id]!=='skip')continue;
    const previous=inventory.beforeExclude[id];
    if(previous===null)delete inventory.servants[id];
    else inventory.servants[id]=previous||'use';
    delete inventory.beforeExclude[id];
  }
  const sampleIds=[];
  for(const id of ids){
    if(!catalog.servants.some(s=>String(s.id)===id)){sampleIds.push(id);continue}
    if(inventory.servants[id]!=='skip')inventory.beforeExclude[id]=inventory.servants[id]??null;
    inventory.servants[id]='skip';
  }
  profile().banned=sampleIds;
  save();
}
let pendingBans;
function renderBanChoices(){
  const servants=catalog.servants;
  const query=$('findItem').value.trim().toLowerCase();
  const results=servants.filter(s=>allowedClass(profile().cls,s.cls) && (!query||s.name.toLowerCase().includes(query)||String(s.no)===query)
    && (!$('pickClass').value||s.cls===$('pickClass').value)
    && (!$('pickStars').value||s.rarity===Number($('pickStars').value)));
  $('pickCount').textContent='已选 '+pendingBans.size+' · 筛选结果 '+results.length;
  $('choices').innerHTML=results.slice(0,limit).map(s=>{
    const checked=pendingBans.has(String(s.id));
    return '<button class="choice" aria-pressed="'+checked+'" data-key="'+esc(s.id)+'"><img loading="lazy" alt="" src="'+esc(s.face)+'"><span>'+ (checked?'☑ ':'☐ ')+esc(s.name)+'<small>'+esc(labels[s.cls]||s.cls||'')+'</small></span></button>';
  }).join('')||'没有匹配的从者';
  $('more').hidden=results.length<=limit;
}
function renderBanned(){
  const names=new Map(catalog.servants.map(s=>[String(s.id),s.name]));
  $('banned').textContent=[...exclusionSet()].map(id=>names.get(id)).join('、')||'暂无';
}
function enableFormationDrag(){
  const root=$('result');
  let gesture=null,hover=null,suppressClick=false;
  function targetAt(event){
    const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-field]');
    if(!target || !root.contains(target) || target.disabled || target===gesture.source)return null;
    return (target.dataset.field==='id')===(gesture.field==='id')?target:null;
  }
  function highlight(target){
    hover?.classList.remove('drop-target');
    hover=target;
    hover?.classList.add('drop-target');
  }
  root.addEventListener('pointerdown',event=>{
    const source=event.target.closest('[data-field]');
    if(!source || source.disabled || !event.isPrimary || event.button!==0)return;
    const index=Number(source.closest('[data-slot]').dataset.slot),field=source.dataset.field;
    if(!board[index][field])return;
    suppressClick=false;
    gesture={source,index,field,x:event.clientX,y:event.clientY,pointer:event.pointerId,active:false};
  });
  window.addEventListener('pointermove',event=>{
    if(!gesture || event.pointerId!==gesture.pointer)return;
    if(!gesture.active){
      if(Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<7)return;
      cancelFill();
      gesture.active=true;
      gesture.source.setPointerCapture(event.pointerId);
      gesture.source.classList.add('drag-source');
    }
    highlight(targetAt(event));
  });
  function finish(event){
    if(!gesture || event.pointerId!==gesture.pointer)return;
    const {source,index,field,active}=gesture;
    const target=active && event.type==='pointerup' && targetAt(event);
    gesture=null;highlight(null);source.classList.remove('drag-source');
    if(!active)return;
    suppressClick=true;
    setTimeout(()=>{suppressClick=false},0);
    if(!target)return;
    const dest=Number(target.closest('[data-slot]').dataset.slot),other=target.dataset.field;
    const next=board.map(slot=>({...slot}));
    [next[index][field],next[dest][other]]=[next[dest][other],next[index][field]];
    if(field==='id' && !next[index].id){
      next[dest].normal=next[index].normal;next[index].normal=null;
      if(next[dest].grand)next[dest].extra=next[index].extra;
      next[index].extra=null;
    }
    const used=new Map();
    for(const [i,slot] of next.entries()){
      for(const key of [slot.normal,slot.extra].filter(Boolean)){
        if(i===5 && borrowCards.has(key))continue;
        used.set(key,1+(used.get(key)||0));
        if(i===5 || used.get(key)>(items.get(key)?.count||0)){
          $('notice').textContent='当前礼装库存或助战配置不支持这次换位。';return;
        }
      }
    }
    board.splice(0,board.length,...next);
    renderBoard();
  }
  window.addEventListener('pointerup',finish);
  window.addEventListener('pointercancel',finish);
  root.addEventListener('click',event=>{
    if(suppressClick){event.preventDefault();event.stopImmediatePropagation()}
  },true);
  root.addEventListener('dragstart',event=>event.preventDefault());
}
function initializeEditor(){
  // Promote bans saved by earlier versions; screenshot-only IDs stay in the sample.
  for(const team of Object.values(library.teams)){
    team.banned=(team.banned||[]).filter(id=>{
      if(!catalog.servants.some(s=>String(s.id)===String(id)))return true;
      inventory.beforeExclude??={};
      if(inventory.servants[id]!=='skip')inventory.beforeExclude[id]=inventory.servants[id]??null;
      inventory.servants[id]='skip';
      return false;
    });
  }
  save();
  enableFormationDrag();
  for(const cls of [...standardClasses,...Object.keys(extraGroups)])$('teamClass').add(new Option(labels[cls]||cls,cls));
  $('teamClass').onchange=()=>{
    cancelFill();profile().cls=$('teamClass').value;renderBoard();
  };
  $('deleteTeam').onclick=()=>{
    const id=library.active;
    if(!confirm('删除队伍「'+profile().name+'」及其保存的阵容？'))return;
    delete library.teams[id];delete boards[id];
    if(!Object.keys(library.teams).length)library.teams.mine={name:'队伍 1'};
    selectTeam(Object.keys(library.teams)[0]);renderBoard();
  };
  selectTeam(library.active);
  $('newTeam').onclick=()=>{
    const id=crypto.randomUUID();
    library.teams[id]={name:'队伍 '+Object.keys(library.teams).length};
    selectTeam(id);renderBoard();$('teamName').select();
  };
  $('teamName').onchange=()=>{
    profile().name=$('teamName').value.trim()||profile().name;
    $('source').selectedOptions[0].textContent=profile().name;$('teamName').value=profile().name;persistTeam();
  };
  $('editBans').onclick=()=>{
    pendingBans=exclusionSet();
    openPicker(0,'required');$('pickTitle').textContent='选择禁用从者';
  };
  $('confirmRequired').onclick=()=>{
    saveExclusions(pendingBans);
    $('picker').close();renderBoard();
  };
  for(const cls of new Set(catalog.servants.map(s=>s.cls)))$('pickClass').add(new Option(labels[cls]||cls,cls));
  $('pickClass').prepend(new Option('全部职阶',''));$('pickStars').add(new Option('全部星级',''));
  for(let i=0;i<=5;i++)$('pickStars').add(new Option(i+' 星',String(i)));
  $('result').onclick=e=>{
    if(e.target.matches('[data-card-lock]')){
      cancelFill();
      board[Number(e.target.closest('[data-slot]').dataset.slot)][e.target.dataset.cardLock+'Locked']=e.target.checked;
      renderBoard();return;
    }
    if(e.target.matches('[data-lock]')){
      cancelFill();
      board[Number(e.target.closest('[data-slot]').dataset.slot)].locked=e.target.checked;
      renderBoard();return;
    }
    const ban=e.target.closest('[data-ban]');
    if(ban){
      const id=board[Number(ban.closest('[data-slot]').dataset.slot)].id;
      if(id==null)return;
      cancelFill();
      const team=profile(),key=String(id);
      saveExclusions(exclusionSet().add(key));

      renderBoard();
      return;
    }
    if(e.target.matches('#supportGrand,[data-grand]')){cancelFill();applyCrown(Number(e.target.closest('[data-slot]').dataset.slot),e.target.checked);renderBoard();return}
    const b=e.target.closest('[data-field]');if(b)openPicker(Number(b.closest('[data-slot]').dataset.slot),b.dataset.field);
  };
  $('choices').onclick=e=>{
    const b=e.target.closest('[data-key]');if(!b||b.disabled)return;
    const {index,field}=editing;
    if(field==='required'){
      const key=b.dataset.key;
      if(pendingBans.has(key))pendingBans.delete(key);
      else pendingBans.add(key);
      renderChoices();return;
    }
    if(field==='id'){
      const excluded=exclusionSet();
      if(excluded.delete(b.dataset.key)){
        saveExclusions(excluded);
        if(!inventory.servants[b.dataset.key]){inventory.servants[b.dataset.key]='use';save()}
      }
      board[index].id=catalog.servants.find(s=>String(s.id)===b.dataset.key).id;

    }else board[index][field]=b.dataset.key;
    $('picker').close();renderBoard();
  };
  $('removeItem').onclick=()=>{
    const {index,field}=editing;
    if(field==='id')board[index]={...emptySlot(),grand:board[index].grand};else board[index][field]=null;
    $('picker').close();renderBoard();
  };
  for(const id of ['findItem','pickStars','pickClass'])$(id).oninput=()=>{limit=30;renderChoices()};
  $('more').onclick=()=>{limit+=30;renderChoices()};
  $('source').onchange=()=>{selectTeam($('source').value);renderBoard()};
  for(const id of ['budget','slots'])$(id).oninput=()=>{cancelFill();renderBoard()};
  $('solve').onclick=recommend;
}
