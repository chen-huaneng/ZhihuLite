'use strict';
const $=s=>document.querySelector(s);
const list=s=>Array.from(document.querySelectorAll(s));
const {defaults,bins,kinds,send}=ZJ;
let bin='cache', data={}, prefs, feedbackTimer;
function say(text) {
  $('#feedback').textContent=text;
  clearTimeout(feedbackTimer);
  feedbackTimer=setTimeout(()=>$('#feedback').textContent='仅保存在本机',2700);
}
async function save(msg,note='已自动保存'){
  try{await send(msg);say(note)}
  catch(e){say(e.message);render()}
}
for(const group of ['nav','side']){
  for(const [k,t] of Object.entries(ZJ[group])){
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.value=k;
    label.append(input,t);$('#'+group).append(label);
    input.onchange=()=>save({op:'set',key:group==='nav'?'hiddenNav':'hiddenSide',
      value:list('#'+group+' input:not(:checked)').map(n=>n.value)});
  }
}
for(const input of list('[data-key]')){
  input.onchange=()=>save({op:'set',key:input.dataset.key,value:input.checked});
}
const widthSlider=$('#contentWidth');
Object.assign(widthSlider,ZJ.widthRange);
let widthTimer,pendingWidth;
function showWidth(value){
  const custom=ZJ.validWidth(value);
  const text=custom?value+' px':'知乎默认';
  widthSlider.value=custom?value:700;
  widthSlider.setAttribute('aria-valuetext',text);
  $('#widthValue').textContent=text;
  $('#resetWidth').disabled=!custom;
}
async function saveWidth(){
  clearTimeout(widthTimer);
  widthTimer=null;
  const value=pendingWidth;
  if(value===undefined)return;
  await save({op:'set',key:'contentWidth',value});
  if(pendingWidth===value){
    pendingWidth=undefined;
    showWidth(prefs.contentWidth);
  }
}
widthSlider.oninput=()=>{
  pendingWidth=widthSlider.valueAsNumber;
  showWidth(pendingWidth);
  if(!widthTimer)widthTimer=setTimeout(saveWidth,80);
};
widthSlider.onchange=saveWidth;
$('#resetWidth').onclick=()=>{
  pendingWidth=0;
  saveWidth();
};
for(const b of list('[data-view]')){
  b.onclick=()=>{
    for(const btn of list('[data-view]'))btn.setAttribute('aria-pressed',String(btn===b));
    for(const s of list('section'))s.hidden=s.id!==b.dataset.view;
    $('main').scrollTop=0;
    if(b.dataset.view==='library')renderRows();
  };
}
for(const [key,title] of Object.entries(bins)){
  const b=document.createElement('button');b.textContent=title;b.dataset.bin=key;
  b.onclick=()=>{bin=key;$('#filter').value='';renderRows()};
  $('#bins').append(b);
}
function renderRows(){
  for(const b of list('[data-bin]'))b.setAttribute('aria-pressed',String(b.dataset.bin===bin));
  $('#cacheOn').hidden=$('#size').hidden=bin!=='cache';
  $('#histOn').hidden=bin!=='history';$('#store').hidden=bin==='blocked';
  $('#desc').textContent=({cache:'保存推荐标题和链接，可设 1–1000 条。',history:'仅记录在知乎打开或展开的内容，最多 500 条。',blocked:'仅在本机隐藏，最多 1000 条。恢复后可再次看到。'})[bin];
  const rows=data[bin]||[];
  const query=$('#filter').value.trim().toLowerCase();
  const filtered=rows.filter(r=>(r.title+' '+kinds[r.type]).toLowerCase().includes(query));
  $('#clear').disabled=!rows.length;
  $('#clear').textContent=(bin==='blocked'?'全部恢复':'清空')+' ('+rows.length+')';
  const frag=document.createDocumentFragment();
  if(!filtered.length) {
    const div=document.createElement('div');div.className='empty';
    div.textContent=query?'没有匹配的内容':({cache:'浏览知乎首页后，推荐会出现在这里',history:'打开或展开内容后，可在这里找回',blocked:'还没有隐藏的内容'})[bin];
    frag.append(div);
  }
  for(const r of filtered){
    const el=document.createElement('article'),a=document.createElement('a'),meta=document.createElement('span'),del=document.createElement('button');
    a.textContent=r.title;a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
    meta.textContent=kinds[r.type]+'  ·  '+new Date(r.time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
    del.textContent=bin==='blocked'?'恢复':'删除';
    del.onclick=()=>save({op:'remove',bin,url:r.url},bin==='blocked'?'已恢复':'已删除');
    el.append(a);
    if(r.excerpt&&r.excerpt!==r.title){const p=document.createElement('p');p.textContent=r.excerpt;el.append(p)}
    el.append(meta,del);frag.append(el);
  }
  $('#results').replaceChildren(frag);
}
function render(){
  prefs={...defaults,...data.prefs};
  if(pendingWidth===undefined)showWidth(prefs.contentWidth);
  for(const el of list('[data-key]'))el.checked=prefs[el.dataset.key];
  $('#status').textContent=prefs.enabled?'已启用':'已暂停';
  $('#status').classList.toggle('active',prefs.enabled);
  for(const el of list('#nav input'))el.checked=!prefs.hiddenNav.includes(el.value);
  for(const el of list('#side input')){
    el.checked=!prefs.hiddenSide.includes(el.value);el.disabled=prefs.hideSide;
  }
  $('#side').style.opacity=prefs.hideSide?'.5':'1';
  if(document.activeElement!==$('#limit'))$('#limit').value=prefs.limit;
  if(!$('#library').hidden)renderRows();
}
$('#filter').oninput=renderRows;
$('#save').onclick=()=>{
  const field=$('#limit');
  if(field.reportValidity())save({op:'set',key:'limit',value:field.valueAsNumber},'已更新缓存上限');
};
$('#limit').onkeydown=e=>{if(e.key==='Enter')$('#save').click()};
$('#clear').onclick=()=>{
  $('#confirmText').textContent=bin==='blocked'?'恢复全部隐藏内容？':'清空全部'+bins[bin]+'？';
  $('dialog p').textContent=bin==='blocked'?'此前隐藏的内容将可以再次显示。':'清空后无法恢复。';
  $('dialog').returnValue='cancel';$('dialog').showModal();
};
$('dialog form').onsubmit=e=>{
  if(e.submitter?.value==='yes')save({op:'remove',bin},bin==='blocked'?'已全部恢复':'已清空');
};
$('#expand').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('panel.html')});
chrome.storage.onChanged.addListener((updates,area)=>{
  if(area!=='local')return;
  for(const [k,v] of Object.entries(updates))data[k]=v.newValue;
  if(updates.prefs)render();
  else if(updates[bin]&&!$('#library').hidden)renderRows();
});
chrome.storage.local.get(null).then(d=>{
  data=d;render();
  const target=location.hash.slice(1);
  if(Object.hasOwn(bins,target)){bin=target;$('[data-view=library]').click()}
});
