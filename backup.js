$('backup').onclick=()=>{
  const data={format:'fgo-bond-1',inventory,library};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;link.download='羁绊工坊存档.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('restore').onclick=()=>$('saveFile').click();
$('saveFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try{
    const data=JSON.parse(await file.text());
    if(data.format!=='fgo-bond-1'||!data.inventory?.servants||!data.inventory.equipment||
        !Object.hasOwn(data.library?.teams||{},data.library?.active))throw Error();
    for(const team of Object.values(data.library.teams)){
      if(typeof team.name!=='string'||(team.board && (!Array.isArray(team.board)||team.board.length!==6||
          team.board.some(slot=>!slot||typeof slot!=='object'))))throw Error();
    }
    if(!confirm('用此存档恢复库存和全部队伍？当前配置将被替换。'))return;
    localStorage.setItem(storageKey,JSON.stringify(data.inventory));
    localStorage.setItem(teamKey,JSON.stringify(data.library));
    location.reload();
  }catch{alert('导入失败，请选择羁绊工坊导出的 JSON 存档。')}
};
