'use strict';
importScripts('common.js');
const {defaults,parse,clean,bins}=ZJ;
const local=chrome.storage.local;
const unique=(items,limit)=>Array.from(new Map(items.map(x=>[x.url,x])).values()).slice(0,limit);
function entry(item) {
  const ref=parse(item?.url);
  if(!ref) throw Error('无法识别链接');
  return {...ref,title:clean(item.title)||ref.url,excerpt:clean(item.excerpt),time:Date.now()};
}
async function handle(msg,sender) {
  const {op,bin}=msg;
  const panel=sender.url?.split('#')[0]===chrome.runtime.getURL('panel.html');
  if(!panel && (sender.tab?.incognito || !/^https:\/\/((www|zhuanlan)\.)?zhihu\.com\//.test(sender.url))) return;
  if(panel && op==='remove' && Object.hasOwn(bins,bin)) {
    const list=(await local.get(bin))[bin]||[];
    await local.set({[bin]:msg.url?list.filter(x=>x.url!==msg.url):[]});
    return;
  }
  const saved=await local.get('prefs');
  const prefs={...defaults,...saved.prefs};
  if(panel && op==='set') {
    const {key,value}=msg;
    if(!Object.hasOwn(defaults,key)) throw Error('未知设置');
    if(key==='limit'){
      if(!Number.isInteger(value)||value<1||value>1000) throw Error('请输入 1 到 1000 之间的整数');
    } else if(key==='contentWidth'){
      if(value!==0&&!ZJ.validWidth(value)) throw Error('正文宽度无效');
    } else if(Array.isArray(defaults[key])){
      if(!Array.isArray(value)) throw Error('设置无效');
    } else if(typeof value!=='boolean') throw Error('设置无效');
    prefs[key]=value;
    const update={prefs};
    if(key==='limit') update.cache=((await local.get('cache')).cache||[]).slice(0,value);
    await local.set(update);
    return;
  }
  if(!prefs.enabled) return;
  if(op==='library'&&['history','cache'].includes(bin)){
    await chrome.tabs.create({url:chrome.runtime.getURL('panel.html')+'#'+bin});
    return;
  }
  if(op==='block'||op==='undo'){
    const {blocked=[],cache=[]}=await local.get(['blocked','cache']);
    const row=entry(msg.row);
    const rest=blocked.filter(x=>x.url!==row.url);
    if(op==='undo') await local.set({blocked:rest});
    else await local.set({blocked:[row,...rest].slice(0,1000),cache:cache.filter(x=>x.url!==row.url)});
  } else if(op==='add' && ['history','cache'].includes(bin) && prefs[bin]){
    const data=await local.get([bin,'blocked']);
    const deny=new Set((data.blocked||[]).map(r=>r.url));
    const fresh=msg.rows.map(entry).filter(r=>bin!=='cache'||!deny.has(r.url));
    if(!fresh.length) return;
    const incoming=new Set(fresh.map(r=>r.url));
    const old=(data[bin]||[]).filter(r=>!incoming.has(r.url));
    await local.set({[bin]:unique([...fresh,...old],bin==='cache'?prefs.limit:500)});
  }
}
// Serialize read-modify-write operations from all tabs and the popup.
let queue=Promise.resolve();
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  queue=queue.then(()=>handle(msg,sender)).then(()=>reply({ok:true}),err=>reply({ok:false,error:err.message}));
  return true;
});
