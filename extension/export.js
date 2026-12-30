// Export only the selected answer. No page HTML or event handlers are copied
// to the output, and no answer text is sent to the background worker.
ZJ.answerExport=(()=>{
'use strict';
const {clean}=ZJ;
const skip='script,style,noscript,template,button,input,textarea,select,svg,[role=button],[hidden],[aria-hidden=true],[contenteditable],.ContentItem-actions,.ContentItem-time,.Comments-container,.CommentsV2,.CommentList,.CommentItem,.RichContent-actions,.zj-tools,.zj-tag,.zj-export,.RichContent-cover';
const element=(tag,attrs={})=>Object.assign(document.createElement(tag),attrs);
function webURL(raw){
  if(!raw)return '';
  try{
    const url=new URL(raw,location.href);
    if(/^https?:$/.test(url.protocol)&&!url.username&&!url.password)return url.href;
  }catch{}
  return '';
}
function imageSources(img){
  const urls=new Set();
  for(const raw of [img.dataset.original,img.dataset.actualsrc,img.dataset.src,img.currentSrc,img.getAttribute('src')]){
    const url=/^data:image\/(?:png|jpe?g|webp|gif|avif);base64,/i.test(raw)?raw:webURL(raw);
    if(url)urls.add(url);
  }
  return [...urls];
}
function textOnly(node){
  if(node.nodeType===Node.TEXT_NODE)return node.data;
  if(node.nodeType!==Node.ELEMENT_NODE||node.matches(skip))return '';
  if(node.localName==='br')return '\n';
  return Array.from(node.childNodes,textOnly).join('');
}
// Both Markdown and the visual formats use this same snapshot. Keep runs of
// inline text together, including links and emphasis inside a paragraph.
function blocksOf(body){
  const blocks=[];
  const headingOffset=body.querySelector('h1')?1:0;
  let runs=[];
  const add=(text,style)=>{if(text)runs.push({...style,text})};
  function flush(meta){
    if(runs.some(r=>r.text.trim()))blocks.push({...meta,runs});
    runs=[];
  }
  function walk(n,meta={},style={}){
    if(n.nodeType===Node.TEXT_NODE){
      add(n.data.replace(/[\u200b\ufeff]/g,'').replace(/\s+/g,' '),style);
      return;
    }
    if(n.nodeType!==Node.ELEMENT_NODE||n.matches(skip)||n.style.display==='none'||n.style.visibility==='hidden')return;
    const tag=n.localName;
    const children=(m=meta,s=style)=>{for(const child of n.childNodes)walk(child,m,s)};
    const tex=n.getAttribute('data-tex');
    if(tex){add(tex,{...style,math:true});return}
    if(tag==='br'){add('\n',style);return}
    if(tag==='img'){
      const alt=clean(n.alt);
      if(n.matches('.Expression,.Emoji,[data-emoji]')&&alt){add(alt,style);return}
      flush(meta);
      const sources=imageSources(n);
      blocks.push({...meta,image:true,sources,src:sources[0]||'',alt:alt||'图片'});
      return;
    }
    if(tag==='video'||tag==='iframe'){
      add('【视频】',{...style,href:webURL(n.getAttribute('src'))||style.href});
      return;
    }
    if(tag==='a'){
      const href=webURL(n.getAttribute('href'));
      children(meta,href?{...style,href}:style);
      return;
    }
    const format={b:'bold',strong:'bold',i:'italic',em:'italic',s:'strike',del:'strike',code:'code'}[tag];
    if(format){children(meta,{...style,[format]:true});return}
    if(tag==='pre'){
      flush(meta);
      const code=n.querySelector('code')||n;
      const lang=(code.className+' '+n.className).match(/(?:language-|lang-)([\w+-]+)/)?.[1]||'';
      const text=textOnly(code).replace(/\r\n?/g,'\n').replace(/\n$/,'');
      if(text)blocks.push({...meta,pre:true,lang,runs:[{text,code:true}]});
      return;
    }
    if(tag==='hr'){flush(meta);blocks.push({rule:true});return}
    if(tag==='table'){
      flush(meta);
      const table=Array.from(n.rows,r=>Array.from(r.cells,c=>textOnly(c).trim().replace(/\s+/g,' ')));
      if(table.length&&table[0].length)blocks.push({...meta,table});
      return;
    }
    if(tag==='ul'||tag==='ol'){
      flush(meta);
      let start=Number(n.getAttribute('start')||1);
      for(const li of n.children){
        if(li.localName!=='li')continue;
        const item={...meta,depth:(meta.depth||0)+1,marker:tag==='ol'?(start++)+'.':'-'};
        walk(li,item,style);
        flush(item);
      }
      return;
    }
    if(/^(p|div|section|article|figure|figcaption|blockquote|h[1-6])$/.test(tag)){
      flush(meta);
      const inner={...meta};
      if(tag==='blockquote')inner.quote=true;
      if(tag==='figcaption')inner.caption=true;
      if(/^h[1-6]$/.test(tag))inner.heading=Math.min(6,Number(tag[1])+headingOffset);
      children(inner,style);
      flush(inner);
      return;
    }
    children();
  }
  walk(body);
  flush({});
  return blocks;
}
function snapshot(answer,body,row){
  const outside=selector=>Array.from(answer.querySelectorAll(selector)).find(n=>!n.closest('.CommentList,.CommentItem,.Comments-container,.RichText,.RichContent-inner')&&clean(n.content||n.textContent||n.dateTime));
  const by=outside('.AuthorInfo-name .UserLink-link,.AuthorInfo [itemprop=name],[itemprop=author] [itemprop=name]')||
    outside('.AuthorInfo-name,.AuthorInfo .UserLink-link,meta[itemprop=author],a[rel=author],.AuthorInfo a[href*="/people/"]');
  let author=clean(by?.content||by?.textContent);
  if(!author){
    try{author=clean(JSON.parse(answer.dataset.zop||'{}').authorName)}catch{}
  }
  const when=outside('.ContentItem-time')||outside('meta[itemprop=datePublished],time[datetime]');
  const date=clean(when?.querySelector('[title]')?.title||when?.title||when?.content||when?.textContent||when?.dateTime);
  const blocks=blocksOf(body);
  if(!blocks.some(b=>b.runs||b.image||b.table))return null;
  return {title:row.title||'知乎回答',author,date,url:row.url,blocks};
}
function escapeMD(text){
  return text.replace(/([\\\x60*_[\]~])/g,'\\$1').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function codeFence(text,min){
  return '\x60'.repeat(Math.max(min,...Array.from(text.matchAll(/\x60+/g),m=>m[0].length+1)));
}
function mdRun(run){
  const {text,href,code,math,bold,italic,strike}=run;
  if(text==='\n')return '  \n';
  let s=escapeMD(text);
  if(code){
    const fence=codeFence(text,1);
    s=fence+(/^\x60|\x60$/.test(text)?' '+text+' ':text)+fence;
  }
  if(math)s='$'+text+'$';
  if(bold)s='**'+s+'**';
  if(italic)s='*'+s+'*';
  if(strike)s='~~'+s+'~~';
  return href?'['+s+'](<'+href+'>)':s;
}
function mdBlock(b){
  let text;
  if(b.rule)return '---';
  if(b.image)text=b.src?'!['+escapeMD(b.alt)+'](<'+b.src+'>)':'['+escapeMD(b.alt)+']';
  else if(b.table){
    const lines=b.table.map(row=>'| '+row.map(s=>escapeMD(s).replace(/\|/g,'\\|')).join(' | ')+' |');
    lines.splice(1,0,'| '+'--- | '.repeat(b.table[0].length).trim());
    text=lines.join('\n');
  }else if(b.pre){
    const fence=codeFence(b.runs[0].text,3);
    text=fence+b.lang+'\n'+b.runs[0].text+'\n'+fence;
  }else{
    text=b.runs.map(mdRun).join('').trim().replace(/^(#{1,6}|[-+])(?=\s)/,'\\$1');
    if(b.heading)text='#'.repeat(b.heading)+' '+text;
    if(b.caption)text='*'+text+'*';
  }
  if(b.marker)text='    '.repeat(b.depth-1)+b.marker+' '+text.replace(/\n/g,'\n'+'    '.repeat(b.depth));
  if(b.quote)text=text.split('\n').map(s=>'> '+s).join('\n');
  return text;
}
function markdown(doc){
  const meta=[doc.author,doc.date].filter(Boolean).map(escapeMD);
  meta.push('[知乎原文]('+doc.url+')');
  let text='# '+escapeMD(doc.title)+'\n\n'+meta.join(' · ')+'\n\n---';
  let previous;
  for(const b of doc.blocks){
    text+=(previous?.marker&&b.marker?'\n':'\n\n')+mdBlock(b);
    previous=b;
  }
  return new Blob([text+'\n'],{type:'text/markdown;charset=utf-8'});
}
function download(doc,blob,format){
  const safe=[doc.title,doc.author].filter(Boolean).join(' - ').replace(/[<>:"/\\|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
  let name=Array.from(safe).slice(0,70).join('').replace(/[. ]+$/,'');
  if(!name||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name))name='知乎回答-'+doc.url.split('/').pop();
  const href=URL.createObjectURL(blob);
  const a=element('a',{href,download:name+'.'+format});
  try{a.click()}finally{setTimeout(()=>URL.revokeObjectURL(href),30000)}
}
let active;
function closeMenu(){
  if(!active)return;
  const {menu,anchor}=active;
  active=null;
  anchor.setAttribute('aria-expanded','false');
  menu.remove();
}
function closeIfDetached(){
  if(active&&!active.anchor.isConnected)closeMenu();
}
function showMenu(anchor,choose){
  closeMenu();
  const menu=element('div',{id:'zj-export-menu',popover:'auto',role:'menu',ariaLabel:'导出回答'});
  active={anchor,menu};
  for(const [format,label,ext] of [['md','Markdown','.md'],['pdf','PDF 文档','.pdf'],['png','长图片','.png']]){
    const button=element('button',{type:'button',role:'menuitem',textContent:label});
    button.dataset.format=format;
    button.append(element('span',{textContent:ext}));
    button.onclick=e=>{
      e.stopPropagation();
      if(!e.isTrusted)return;
      menu.hidePopover();
      anchor.focus({preventScroll:true});
      choose(format);
    };
    menu.append(button);
  }
  menu.onkeydown=e=>{
    const items=[...menu.children],index=items.indexOf(document.activeElement);
    const next={ArrowDown:(index+1)%items.length,ArrowUp:(index+items.length-1)%items.length,Home:0,End:items.length-1}[e.key];
    if(next!==undefined){e.preventDefault();items[next].focus({preventScroll:true})}
    if(e.key==='Escape'){menu.hidePopover();anchor.focus({preventScroll:true})}
  };
  menu.addEventListener('beforetoggle',e=>{
    anchor.setAttribute('aria-expanded',String(e.newState==='open'));
  });
  menu.addEventListener('toggle',e=>{if(e.newState==='closed'&&menu===active?.menu)closeMenu()});
  document.body.append(menu);
  menu.showPopover();
  const r=anchor.getBoundingClientRect();
  active.top=r.top;
  menu.style.left=Math.max(6,Math.min(innerWidth-menu.offsetWidth-6,r.right-menu.offsetWidth))+'px';
  menu.style.top=(r.bottom+menu.offsetHeight+12<=innerHeight?r.bottom+6:Math.max(6,r.top-menu.offsetHeight-6))+'px';
  menu.firstChild.focus({preventScroll:true});
}
function button(choose){
  const b=element('button',{type:'button',className:'zj-export',title:'导出回答',ariaLabel:'导出回答'});
  b.setAttribute('aria-haspopup','menu');
  b.setAttribute('aria-expanded','false');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d','M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4');
  svg.append(path);
  b.append(svg,element('span',{textContent:'导出'}));
  let wasOpen=false;
  b.onpointerdown=()=>{wasOpen=b.getAttribute('aria-expanded')==='true'};
  b.onclick=e=>{
    e.stopPropagation();
    if(!e.isTrusted||!chrome.runtime.id)return;
    if((e.detail&&wasOpen)||b.getAttribute('aria-expanded')==='true')closeMenu();
    else showMenu(b,choose);
  };
  return b;
}
window.addEventListener('resize',closeMenu);
window.addEventListener('scroll',()=>{
  // A pending scroll event from bringing the button into view can arrive
  // just after opening. A fixed answer toolbar may also stay put on scroll.
  if(active&&Math.abs(active.anchor.getBoundingClientRect().top-active.top)>2)closeMenu();
},{passive:true});
return {button,closeMenu,closeIfDetached,textOnly,snapshot,markdown,download};
})();
