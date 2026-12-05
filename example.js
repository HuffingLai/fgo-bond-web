const groups = ['abcdefghijk','lmndohp','qrstunv','taeijwx','q s u m n v'.replaceAll(' ','')];
const names = ['混沌与七骑士','灵衣持有者','秩序与女性','恶或星','秩序与善','午茶时光','晚餐时光'];
globalThis.example = {
  servants: [...new Set(groups.join(''))].map(id => {
    const group = groups.findIndex(g => g.includes(id));
    return {id, cls:'caster', name:'第'+(group+1)+'组左'+(groups[group].indexOf(id)+1), face:'portraits/'+id+'.jpg',
      traits:groups.flatMap((g,i)=>g.includes(id)?[i+1]:[]), required:id==='q',
      cost:'lqrs'.includes(id)?16:'kx'.includes(id)?3:'fghijopw'.includes(id)?7:12};
  }),
  cards:names.map((name,i)=>({name,id:i,cost:12,count:1,
    rules:[{groups:i>=5?[]:[[i+1]],rate:i>=5?5:20,points:0}]}))
};
