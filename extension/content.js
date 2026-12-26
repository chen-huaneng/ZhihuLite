(() => {
'use strict';
const {defaults,parse,clean,kinds,send}=ZJ;
const all=(s,r=document)=>Array.from(r.querySelectorAll(s));
const root=document.documentElement;
root.setAttribute('data-zj-loading','');
const reveal=()=>root.removeAttribute('data-zj-loading');
const startupTimeout=setTimeout(reveal,350);
const privateMode=chrome.extension.inIncognitoContext;
const outer='.TopstoryItem,.Topstory-feedItem,.List-item,.SearchResult-Card,.SearchItem,.HotItem,.Feed-item,.QuestionAnswer-content,.AnswerCard';
const inner='.AnswerItem,.ArticleItem,.PinItem,.ZVideoItem,.QuestionItem,.ContentItem,.ZVideoItemVideo,.PinCard,.SearchResult-CardContent';
const cards=outer+','+inner;
const headers='.AppHeader,.AppHeader-inner,.Topstory-tabs,.TopstoryTabs,.TopstoryHeader,.ColumnPageHeader,.SearchHeader,header[role=banner],#root > header,.Topstory-tabsLinkContainer';
const sides='.GlobalSideBar,.Question-sideColumn,.Topstory-sideBar,.Search-sideColumn,.Post-SideActions + aside,.Post-Sidebar,.Question-sideColumnAdContainer,.ZVideo-sideColumn,aside';
const ads='.Pc-feedAd,.Pc-card,.AdvertCard,.AdCard,.Topstory-ad,.Search-ad,.Banner-ad,.Advert,[data-za-detail-view-path-module*="AdCard"],[data-ad-id],a[href*="ad.zhihu.com/"],iframe[src*="ad.zhihu.com/"]';
const navMap={home:/^首页$/,follow:/^关注$/,recommend:/^推荐$/,hot:/^热榜$/,video:/^(视频|视频号)$/,pin:/^想法$/,learn:/^(知学堂|知乎知学堂|学习)$/,member:/会员|盐选/,discover:/^发现$/,explore:/^探索$/,ai:/直答|AI搜索/,answer:/等你来答|^回答$/,ask:/^提问$|^我要提问$/,notice:/消息|通知/,chat:/私信/,create:/创作[者]?中心|^创作$/};
const sideMap={creator:/创作[者]?中心|创作服务|开始创作|创作等级|进入我的创作/,shortcuts:/圈子|^专栏|付费咨询|社区服务中心|快捷入口|圆桌|^书店/,mine:/我的收藏|我的关注|稍后读|我关注的问题|我的草稿|我的书架|我的邀请/,related:/相关问题|相关推荐|推荐关注|推荐阅读|相关内容|相关专栏|猜你喜欢/,topics:/热门话题|大家都在搜|热搜|热议|热门搜索|知乎热榜/,author:/关于作者|作者信息|回答者/,footer:/知乎协议|知乎指南|侵权举报|京ICP|帮助中心|隐私保护/};
const state=new WeakMap();
Object.assign(navMap,{column:/^专栏$/,ring:/^圈子$/,works:/^AIWorks(?:Beta)?$/i,story:/^故事$/,compose:/^创作$/,create:/创作[者]?中心/});
Object.assign(sideMap,{hotSearch:/^大家都在搜|^热搜榜/,followCard:/^推荐关注/,stories:/^盐言作者平台/,consultation:/^付费咨询/});
// Zhihu's home and search sidebars both use generated class names.
const homeSide='.Topstory-container > .Topstory-mainColumn + div,.Search-container > .SearchMain + div';
const seen=new Set();
let prefs={...defaults},blocked=new Set(),route='',lastVisit='',pageVisit='',timer,toastTimer,ready=false;
function report(text,row) {
  document.getElementById('zj-notice')?.remove();
  const bar=document.createElement('div');
  bar.id='zj-notice'; bar.role='status';bar.textContent=text;
  if(row) {
    const btn=document.createElement('button');
    btn.textContent='撤销';
    btn.onclick=()=>{request({op:'undo',row});bar.remove()};
    bar.append(btn);
  }
  document.body.append(bar);
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>bar.remove(),4800);
}
function request(msg){
  if(privateMode) return;
  send(msg).catch(()=>report('知简未能保存，请刷新页面后重试'));
}
function pageTitle(){
  return clean(document.querySelector('.QuestionHeader-title,.Post-Title,.Post-Header h1,main h1,h1')?.textContent||document.title.replace(/\s*[-–_]\s*知乎.*$/,'').replace(/^\(\d+.*?\)\s*/,''));
}
function record(row){
  if(!prefs.enabled||!prefs.history||!row?.url||privateMode) return;
  const key=row.url+' '+row.title;
  if(key===lastVisit) return;
  lastVisit=key;
  request({op:'add',bin:'history',rows:[row]});
}
function readCard(el) {
  const item=el.matches(inner)?el:el.querySelector(inner)||el;
  // In a question, the first meta URL often belongs to an author. Other
  // links (e.g. related posts) can appear and disappear on expansion.
  if(questionDetail()){
    const answer=el.matches('.AnswerItem')?el:el.querySelector('.AnswerItem');
    if(!answer)return null;
    const current=parse(location.href);
    const id=answer.getAttribute('data-zop')?.match(/"itemId"\s*:\s*"?(\d+)/)?.[1]||answer.getAttribute('data-id');
    const ref=(id&&/^\d+$/.test(id)?parse(current.question+'/answer/'+id):null)||
      all('meta[itemprop=url],link[itemprop=url],.ContentItem-time a[href],a[href*="/answer/"]',answer)
        .filter(n=>!n.closest('.RichText,.CommentItem,.AuthorInfo,.zj-tools'))
        .map(n=>parse(n.content||n.href)).find(r=>r?.type==='answer'&&r.question===current.question);
    return {...(ref||current),title:pageTitle()};
  }
  const heading=el.querySelector('.ContentItem-title,.HotItem-title,.SearchItem-title,h2,h3');
  const nodes=[item.querySelector('meta[itemprop="url"],link[itemprop="url"]'),
    heading?.closest('a[href]'),heading?.querySelector('a[href]'),el.querySelector('.ContentItem-time a[href],a.QuestionItem-title'),
    ...all('a[href]',el).filter(a=>!a.closest('.zj-tools,.RichText,.CommentList,.Comments-container,.AuthorInfo'))];
  const links=nodes.filter(Boolean).map(a=>parse(a.content||a.href)).filter(Boolean);
  let ref=links[0];
  if(!ref||ref.type==='question'){
    const question=ref?.question||parse(location.href)?.question;
    const answer=links.find(l=>l.type==='answer'&&(!question||l.question===question));
    if(answer)ref=answer;
    else if(question&&item.matches('.AnswerItem,[itemtype$="/Answer"]')){
      const id=item.getAttribute('data-id')||item.getAttribute('data-zop')?.match(/"itemId"\s*:\s*"?(\d+)/)?.[1];
      if(id&&/^\d+$/.test(id))ref=parse(question+'/answer/'+id);
      else if(!ref&&parse(location.href)?.type==='answer'&&item.closest('.QuestionAnswer-content'))ref=parse(location.href);
    }
  }
  if(!ref) {
    for(const node of [item,el,el.querySelector('[data-za-extra-module]')]){
      try {
        const data=JSON.parse(node?.getAttribute('data-za-extra-module')||'{}');
        const obj=data.card?.content||data.content;
        const id=obj?.token||obj?.id;
        if(!id) continue;
        const base={answer:'/question/'+(obj.parent_token||obj.question_id)+'/answer/',article:'/p/',question:'/question/',pin:'/pin/',zvideo:'/zvideo/'}[obj.type];
        if(base) ref=parse(base+id);
        if(ref) break;
      }catch{}
    }
  }
  if(!ref) {
    const pin=item.querySelector('a[href*="/pin/"]');
    if(pin)ref=parse(pin.href);
  }
  if(!ref) return null;
  const title=clean(heading?.querySelector('a:not(.zj-direct)')?.textContent || heading?.textContent || item.querySelector('meta[itemprop="name"],meta[itemprop="headline"]')?.content ||
    (ref.question && parse(location.href)?.question===ref.question?pageTitle():'') ||
    item.querySelector('.RichText,.RichContent-inner,.PinItem-content,.ZVideoItem-title')?.textContent || kinds[ref.type]);
  const excerpt=clean(item.querySelector('.RichContent-inner,.RichText,.PinItem-content')?.textContent);
  return {...ref,title,excerpt};
}
function libraryLinks(){
  const main=document.querySelector('.Topstory-mainColumn');
  const old=document.getElementById('zj-library');
  if(!main||privateMode||prefs.hiddenNav.includes('library')||location.pathname!=='/'){old?.remove();return}
  if(old?.parentElement===main)return;
  old?.remove();
  const box=document.createElement('div');box.id='zj-library';
  for(const bin of ['cache','history']){
    const b=document.createElement('button');b.type='button';b.textContent=ZJ.bins[bin];
    b.onclick=e=>{if(e.isTrusted)request({op:'library',bin})};box.append(b);
  }
  main.insertBefore(box,main.querySelector(':scope > .Topstory-mainColumnCard')||main.firstChild);
}
function settingsLayout() {
  const hide=new Set();
  libraryLinks();
  if(prefs.hiddenNav.includes('write'))all('.Topstory-mainColumn > .WriteArea').forEach(n=>hide.add(n));
  for(const header of all(headers)){
    if(prefs.hiddenNav.includes('search')) all('.SearchBar,.AppHeader-SearchBar,form[role=search]',header).forEach(n=>hide.add(n.querySelector('.SearchBar-tool,.SearchBar-toolWrapper')||n));
    for(const n of all('a,button,[role=tab],.Tabs-item,.AppHeader-notifications,.AppHeader-messages,.AppHeader-creator',header)){
      if(n.closest('.zj-tools,.Menu,.Popover-content,.SearchBar-history')) continue;
      const label=clean(n.textContent).replace(/[\s\d+·]/g,'');
      const words=[label,n.title,n.getAttribute('aria-label')].filter(t=>t&&t.length<=15);
      if(n.matches('.AppHeader-notifications')) words.push('消息');
      if(n.matches('.AppHeader-messages')) words.push('私信');
      if(n.matches('.AppHeader-creator')) words.push('创作中心');
      if(prefs.hiddenNav.some(k=>words.some(t=>navMap[k]?.test(t)))) hide.add(n.closest('li,.Tabs-item,.AppHeader-notifications,.AppHeader-messages')||n);
    }
  }
  for(const side of all(sides+','+homeSide)){
    if(side.closest('.RichText,article .Post-RichText,.CommentList')) continue;
    if(side.tagName==='ASIDE'&&!side.querySelector('.Card,.HotSearchCard,.CreatorEntrance,footer')&&!side.matches('.GlobalSideBar,.Question-sideColumn'))continue;
    if(prefs.hideSide){hide.add(side);continue}
    const units=all('.Card,.HotSearchCard,.CreatorEntrance,.GlobalSideBar-creator,.GlobalSideBar-categoryList,.GlobalSideBar-navList,.GlobalSideBar-footer,.Footer,.RelatedQuestions,.AnswerAuthor,.AuthorCard,.GlobalSideBar-category,.CreatorCard,footer,section',side);
    for(const n of [...units,...all(':scope > div',side).filter(d=>!units.some(u=>d.contains(u)))]) {
      if(n.querySelector('.Card,section') && !n.matches('.Card')) continue;
      const key=n.matches('.CreatorEntrance,.CreatorCard,.GlobalSideBar-creator')?'creator':
        n.matches('.GlobalSideBar-categoryList,.GlobalSideBar-category')?'shortcuts':
        n.matches('.GlobalSideBar-navList')?'mine':n.matches('.GlobalSideBar-footer,.Footer,footer')?'footer':
        n.matches('.RelatedQuestions')?'related':n.matches('.AnswerAuthor,.AuthorCard')?'author':null;
      const heading=clean(n.querySelector('.Card-header,.Card-title,h2,h3')?.textContent || n.textContent).slice(0,85);
      const kind=key||(n.matches('.HotSearchCard')?'hotSearch':['hotSearch','followCard','stories','consultation'].find(k=>sideMap[k].test(heading)));
      if(prefs.hiddenSide.some(k=>k===kind||(!kind&&sideMap[k]?.test(heading)))) {
        const card=n.closest('.Card')||n;
        hide.add(side.contains(card)?card:n);
      }
    }
  }
  for(const n of all('[data-zj-hide]')) if(!hide.has(n)) n.removeAttribute('data-zj-hide');
  for(const n of hide)n.toggleAttribute('data-zj-hide',true);
}
// The site renders its menu in a portal. Only use a newly opened menu and
// the exact item-level action. Never select a topic, author or report action.
async function dislike(el,st) {
  const trigger=el.querySelector('.OptionsButton[aria-label="更多"],.ContentItem-actions button[aria-label="更多"]');
  if(!trigger){report('此卡片没有知乎反馈入口，可选择仅本地隐藏');return}
  const menus=()=>all('.Popover-content .Menu,[role=menu]').filter(n=>n.getClientRects().length);
  const previous=new Set(menus());
  if(trigger.getAttribute('aria-expanded')==='true'){report('请先关闭已打开的更多菜单');return}
  trigger.click();
  for(let i=0;i<15;i++){
    await new Promise(resolve=>setTimeout(resolve,60));
    if(!el.isConnected||state.get(el)!==st||trigger.getAttribute('aria-expanded')==='false')return;
    const opened=menus().filter(n=>!previous.has(n));
    if(opened.length!==1)continue;
    const menu=opened[0];
    const matches=all('button,[role=menuitem]',menu).filter(n=>/^(不喜欢该内容|不感兴趣|不喜欢这条内容)$/.test(clean(n.textContent)));
    if(matches.length!==1)continue;
    const active=all('.OptionsButton[aria-expanded=true]');
    if(!trigger.matches('[aria-expanded=true]')||active.length>1)break;
    matches[0].click();
    report('已点击知乎的「'+clean(matches[0].textContent)+'」');
    return;
  }
  report('未匹配到内容反馈项，请在知乎菜单中手动选择');
}
function chooseAction(anchor,el,row,st){
  document.getElementById('zj-choice')?.remove();
  const box=document.createElement('div');box.id='zj-choice';box.popover='auto';
  const local=document.createElement('button'),remote=document.createElement('button');
  local.textContent=privateMode?'仅在此页隐藏':'仅本地隐藏';
  remote.textContent='向知乎反馈「不喜欢该内容」';
  remote.title='会影响知乎账号的推荐结果';
  remote.disabled=!el.querySelector('.OptionsButton[aria-label="更多"],.ContentItem-actions button[aria-label="更多"]');
  if(remote.disabled)remote.title='该卡片没有知乎原生反馈入口';
  local.onclick=async e=>{
    if(!e.isTrusted)return;
    box.hidePopover();
    if(privateMode){blocked.add(row.url);schedule();report('已在本页隐藏');return}
    try{await send({op:'block',row});report('已在本机隐藏',row)}
    catch{report('隐藏失败，请刷新后重试')}
  };
  remote.onclick=e=>{
    if(!e.isTrusted)return;
    box.hidePopover();dislike(el,st);
  };
  box.addEventListener('toggle',e=>{if(e.newState==='closed')box.remove()});
  box.append(local,remote);document.body.append(box);box.showPopover();
  const r=anchor.getBoundingClientRect();
  box.style.left=Math.max(6,Math.min(innerWidth-box.offsetWidth-6,r.right-box.offsetWidth))+'px';
  box.style.top=(r.bottom+box.offsetHeight+10<innerHeight?r.bottom+5:Math.max(5,r.top-box.offsetHeight-5))+'px';
  local.focus({preventScroll:true});
}
function toolbar(el,row,st){
  const id=JSON.stringify([row.url,row.title,prefs.tags,prefs.actions]);
  const heading=el.querySelector('.ContentItem-title,h2');
  const inline=heading?.querySelector('a:not(.zj-direct)')&&!heading.closest('a');
  const host=inline?heading:el;
  if(st.bar?.parentNode===host && st.id===id&&(!prefs.tags||st.tag?.isConnected)) return;
  st.bar?.remove();st.tag?.remove();st.id=id;
  if(!prefs.tags&&!prefs.actions)return;
  const bar=document.createElement('span');bar.className='zj-tools';st.bar=bar;
  if(inline)bar.dataset.inline='';
  else if(el.matches('.Card,.SearchResult-Card,.HotItem'))bar.dataset.inset='';
  if(prefs.tags){
    const tag=document.createElement('span');tag.className='zj-tag';tag.dataset.kind=row.type;
    tag.textContent=kinds[row.type];st.tag=tag;
    if(inline)heading.prepend(tag);else bar.append(tag);
  }
  if(prefs.actions){
    const link=document.createElement('a');link.className='zj-direct';
    link.href=row.question||row.url;link.target='_blank';link.rel='noopener noreferrer';
    link.textContent=row.question?'直达问题':'直达'+kinds[row.type];bar.append(link);
    const b=document.createElement('button');b.type='button';b.textContent='不感兴趣';
    b.title='选择仅本地隐藏或向知乎反馈';b.setAttribute('aria-haspopup','true');
    b.onclick=e=>{
      if(!e.isTrusted)return;
      chooseAction(b,el,row,st);
    };
    bar.append(b);
  }
  bar.addEventListener('click',e=>e.stopPropagation());
  if(inline)heading.append(bar);else el.prepend(bar);
}
const questionList=()=>/^\/question\/\d+\/?$/.test(location.pathname);
const questionDetail=()=>/^\/question\/\d+(?:\/answer\/\d+)?\/?$/.test(location.pathname);
const searchPage=()=>/^\/search\/?$/.test(location.pathname);
const fieldSelector='.SearchBar input:not([type=hidden]),.AppHeader input[role=combobox],.SearchHeader input,form[role=search] input,input[type=search]';
const originalHints=new WeakMap();
function hint(input){
  if(prefs.enabled&&prefs.quiet){
    if(input.hasAttribute('placeholder')){
      originalHints.set(input,input.getAttribute('placeholder'));
      input.removeAttribute('placeholder');
    }
  }else if(originalHints.has(input)){
    if(!input.hasAttribute('placeholder'))input.setAttribute('placeholder',originalHints.get(input));
    originalHints.delete(input);
  }
}
// Run before delegated handlers can substitute the site's current trending word.
function guardSearch(e){
  if(!chrome.runtime.id||!prefs.enabled||!prefs.quiet||e.isComposing||e.keyCode===229)return;
  const target=e.target;
  if(!(target instanceof Element))return;
  let field;
  if(e.type.startsWith('key')){
    if(e.key!=='Enter'||!target.matches(fieldSelector))return;
    field=target;
  }else if(e.type==='submit'){
    field=target.querySelector(fieldSelector);
  }else{
    const control=target.closest('.SearchBar-searchButton,button[aria-label="搜索"],button[type=submit],input[type=submit],[role=button][aria-label="搜索"],.SearchBar-tool button');
    if(!control||control.closest('.SearchBar-askDropdownButton,.Menu,.Popover-content,[role=option]'))return;
    field=control.closest('form,.SearchBar,.AppHeader,.SearchHeader')?.querySelector(fieldSelector);
  }
  if(!field||clean(field.value))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.type==='click'||e.type==='submit')field.focus({preventScroll:true});
}
for(const name of ['keydown','keypress','keyup','pointerdown','mousedown','mouseup','click','submit']){
  window.addEventListener(name,guardSearch,true);
}
const category={km_general:'noPaid',publication:'noBook',ring:'noRing'};
function resultKind(card){
  // Match destination routes, never arbitrary keyword mentions in answer text.
  for(const a of all('a[href]',card)){
    if(a.closest('.RichText,.RichContent-inner,.zj-tools,.CommentList,.AuthorInfo'))continue;
    if(!/(^|\.)zhihu\.com$/i.test(a.hostname))continue;
    const path=a.pathname;
    if(/^\/(?:kvip\/sku\/ebook|pub\/book|market\/(?:e?book|publication)|ebook|book)(?:\/|$)/i.test(path))return 'noBook';
    if(/^\/(?:market\/(?:paid_column|paid_answer|paid_content|salt)|kvip\/sku\/(?:paid_column|column|story|section)|salt|yanxuan|story|fiore\/h5\/(?:story|vip-web))(?:\/|$)/i.test(path))return 'noPaid';
    if(/^\/(?:ring|rings|ring-feeds|circle|club)(?:\/|$)/.test(path))return 'noRing';
  }
  if(card.querySelector('.KfeCollection-AnswerTopCard,.KfeCollection-AnswerTopCard-Container,.KfeCollection-PurchaseBtn,.PaidAnswer,.PaidColumnItem,.SaltItem,[data-type="paid_column"],[data-type="paid_answer"]'))return 'noPaid';
  if(card.querySelector('.BookItem,.EBookItem,.PublicationItem,[data-type="ebook"]'))return 'noBook';
  if(card.querySelector('.RingItem,.CircleItem,[data-type="ring"]'))return 'noRing';
  const text=card.textContent;
  if(/(?:进入|加入|查看)圈子/.test(text)&&/(?:圈子简介|已加入|近七天新增)/.test(text)&&!card.querySelector('.AnswerItem,.ArticleItem'))return 'noRing';
  if(!/盐选|盐言|会员专享|电子书|圈子/.test(text))return '';
  for(const n of all('span,button,[class*="Badge"],[class*="Label"],[class*="Tag"],div',card)){
    if(n.childElementCount||n.closest('.RichText,.RichContent-inner,.AuthorInfo,.zj-tools,.CommentList'))continue;
    const label=clean(n.textContent);
    if(/^(?:盐选(?:专栏|内容|会员专享|会员|故事|回答|作品)|盐言故事|会员专享|开通盐选会员|盐选)$/.test(label))return 'noPaid';
    if(label==='电子书'&&!n.closest('.ContentItem-title a'))return 'noBook';
    if(/^(进入圈子|加入圈子|圈子)$/.test(label)&&!n.closest('.ContentItem-title a,.AnswerItem,.ArticleItem'))return 'noRing';
  }
  return '';
}
function searchTabs(){
  for(const a of all('a[href*="/search?"]')){
    const tab=a.closest('[role=tab],.Tabs-item,.SearchTabs-item');
    if(!tab&&!a.closest('[role=tablist],.SearchTabs,.SearchTabs-inner,.SearchTabs-wrapper'))continue;
    const key=category[new URL(a.href).searchParams.get('type')];
    (tab||a).toggleAttribute('data-zj-excluded',!!(key&&prefs[key]));
  }
}
const expandSelector='.ContentItem-expandButton,.ContentItem-more,.RichContent-expandButton';
const commentPanels='.Comments-container,.CommentsV2,.CommentList,[class*="Comments-container"]';
const answerPreviewHeight=400;
function collapseControl(el){
  return all('button.ContentItem-rightButton,button[data-zop-retract-question],.ContentItem-actions button',el)
    .find(b=>!b.matches(expandSelector)&&!b.closest('.CommentItem,.Comments-container,.RichText')&&
      (b.hasAttribute('data-zop-retract-question')||/^(收起|收起回答|收起全文)$/.test(clean(b.getAttribute('aria-label')||b.textContent))));
}
// The initial preference applies once, never as a constraint on subsequent renders.
// Keep the answer ID across replacement nodes and the element across delayed IDs.
const handledAnswers=new Set();
let handledNodes=new WeakMap();
function rememberAnswer(el,row){
  const key=row.type==='answer'?row.url:'';
  handledNodes.set(el,key);
  if(key)handledAnswers.add(key);
}
function handled(el,row){
  const key=row.type==='answer'?row.url:'';
  const old=handledNodes.get(el);
  if((key&&handledAnswers.has(key))||(old!==undefined&&(!old||!key||old===key))){
    rememberAnswer(el,row);
    return true;
  }
  return false;
}
function autoFold(el,st){
  if(!prefs.fold||!questionList()||st.open||st.queued||handled(el,st.row)||
    !el.closest('.Question-mainColumn,.QuestionAnswers-answers,.QuestionPage'))return;
  const rich=el.querySelector('.RichContent');
  if(!rich)return;
  if(rich.matches('.is-collapsed')||rich.querySelector(expandSelector)){
    rememberAnswer(el,st.row);
    return;
  }
  if(!collapseControl(el))return;
  st.queued=true;
  rich.setAttribute('data-zj-waiting','');
  const path=location.pathname;
  const run=()=>{
    st.queued=false;
    rich.removeAttribute('data-zj-waiting');
    if(!chrome.runtime.id||!prefs.enabled||!prefs.fold||path!==location.pathname||!el.isConnected||
       state.get(el)!==st||st.open||handled(el,st.row))return;
    const current=el.querySelector('.RichContent');
    if(!current)return;
    if(current.matches('.is-collapsed')||current.querySelector(expandSelector)){
      rememberAnswer(el,st.row);
      return;
    }
    const button=collapseControl(el);
    const body=current.querySelector('.RichContent-inner');
    if(!button||button.disabled||!body||body.scrollHeight<=answerPreviewHeight)return;
    rememberAnswer(el,st.row);
    const y=window.scrollY;
    button.click();
    if(Math.abs(window.scrollY-y)>1)window.scrollTo({top:y,behavior:'instant'});
  };
  // Allow the page to attach native listeners. There are no delayed re-clicks.
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(run),{once:true});
  else requestAnimationFrame(run);
}
const sideRegions=sides+','+homeSide;
const layoutParts=headers+','+sideRegions+',.Topstory-container,.Topstory-mainColumn,.WriteArea,.Topstory-mainColumnCard,.Search-container,.SearchMain,.SearchTabs,[role=tablist]';
const adLabels='span,button,[class*="AdLabel"],[aria-label="广告"]';
const scanSelector=cards+',.Card,'+ads;
const dirty=new Set();
let needLayout=false,needFull=false;
function applyWidth(){
  const width=prefs.enabled&&ZJ.validWidth(prefs.contentWidth)?prefs.contentWidth:0;
  root.toggleAttribute('data-zj-width',!!width);
  if(width)root.style.setProperty('--zj-width',width+'px');
  else root.style.removeProperty('--zj-width');
}
function flagRegions(){
  const active=prefs.enabled;
  applyWidth();
  for(const [name,on] of Object.entries({quiet:prefs.quiet,ads:prefs.ads,side:prefs.hideSide,write:prefs.hiddenNav.includes('write'),question:prefs.fold&&questionList()})){
    root.toggleAttribute('data-zj-'+name,active&&on);
  }
}
function isAd(el){
  if(!prefs.ads||el.closest('.RichText,.Post-RichText,.CommentItem'))return false;
  if(el.matches(ads))return true;
  if(el.querySelector(ads)&&all(ads,el).some(n=>!n.closest('.RichText,.Post-RichText,.CommentItem')&&(n.closest(outer+',.Card')||n)===el))return true;
  if(!el.matches('.TopstoryItem,.SearchResult-Card,.HotItem,.Card'))return false;
  for(const label of all(adLabels,el)){
    if(label.childElementCount>2||label.closest('.RichText,.ContentItem-title,.AuthorInfo,.Comments-container,.zj-tools'))continue;
    if(/^(广告|赞助广告|推广)$/.test(clean(label.getAttribute('aria-label')||label.textContent))&&label.closest(outer+',.Card')===el)return true;
  }
  return false;
}
function scan(full=false){
  if(!ready||!chrome.runtime.id)return;
  const path=location.pathname;
  const routeKey=path+(searchPage()?location.search:'');
  const current=parse(location.href);
  if(route!==routeKey){
    route=routeKey;lastVisit='';pageVisit='';seen.clear();full=true;
    handledAnswers.clear();handledNodes=new WeakMap();
    if(questionDetail()){
      for(const n of all('.zj-tools,.zj-tag,#zj-choice'))n.remove();
      for(const n of all('[data-zj-block]'))n.removeAttribute('data-zj-block');
    }
  }
  if(full)flagRegions();
  if(!prefs.enabled){
    for(const n of all('.zj-tools,.zj-tag,#zj-notice,#zj-library,#zj-choice'))n.remove();
    for(const k of ['hide','block','ad','excluded','waiting'])for(const n of all('[data-zj-'+k+']'))n.removeAttribute('data-zj-'+k);
    all(fieldSelector).forEach(hint);
    dirty.clear();needLayout=false;return;
  }
  if(current&&prefs.history&&pageVisit!==current.url&&pageTitle()&&document.body&&
    (document.readyState!=='loading'||document.querySelector('h1'))){
    pageVisit=current.url;record({...current,title:pageTitle()});
  }
  if(full||needLayout){
    needLayout=false;
    settingsLayout();all(fieldSelector).forEach(hint);
    if(searchPage())searchTabs();
    else if(full)for(const n of all('[data-zj-excluded]'))n.removeAttribute('data-zj-excluded');
  }
  const targets=full?all(scanSelector):Array.from(dirty);
  dirty.clear();
  const rows=[];
  for(const el of targets){
    if(!el.isConnected||el.closest('.Comments-container,.CommentList,.RichText,.CommentItem'))continue;
    const topCard=el.matches(cards)&&!el.parentElement?.closest(cards);
    if(!topCard&&!el.matches('.Card,'+ads))continue;
    if(el.matches('.Card')&&!topCard&&!el.matches(ads)&&el.querySelector(outer))continue;
    const ad=isAd(el);
    el.toggleAttribute('data-zj-ad',ad);
    if(ad)continue;
    if(searchPage()&&el.matches('.SearchResult-Card,.SearchItem,.List-item,.Card')){
      const kind=resultKind(el);
      el.toggleAttribute('data-zj-excluded',!!(kind&&prefs[kind]));
    }
    if(!topCard||el.closest('aside,.GlobalSideBar,.Question-sideColumn,[data-zj-ad],[data-zj-excluded]'))continue;
    const row=readCard(el);
    let st=state.get(el);
    if(st&&st.row.url!==row?.url){st.bar?.remove();st.tag?.remove();state.delete(el);st=null}
    const isList=!questionDetail()&&(!current||!!el.closest('.Topstory,.Search-container,.List,.Profile-main')||el.matches('.HotItem,.TopstoryItem'));
    el.toggleAttribute('data-zj-block',!!row&&isList&&blocked.has(row.url));
    if(!row||el.hasAttribute('data-zj-block'))continue;
    if(!st){st={row};state.set(el,st)}
    st.row=row;
    if(isList)toolbar(el,row,st);
    else {st.bar?.remove();st.tag?.remove()}
    if(questionList())autoFold(el,st);
    if(prefs.cache&&path==='/'&&location.hostname!=='zhuanlan.zhihu.com'&&
       el.closest('.Topstory,.TopstoryItem,.Topstory-feedItem,.Topstory-recommend,.Topstory-mainColumn,.Topstory-container,[data-za-detail-view-path-module="Feed"]')&&!seen.has(row.url)){
      seen.add(row.url);rows.push(row);
    }
  }
  if(rows.length)request({op:'add',bin:'cache',rows});
}
function schedule(full=true){
  needFull=needFull||full;
  if(timer)return;
  timer=true;
  queueMicrotask(()=>{
    timer=false;
    const refresh=needFull;needFull=false;
    scan(refresh);
  });
}
const own='.zj-tools,.zj-tag,#zj-library,#zj-choice,#zj-notice';
function collect(n){
  if(n.nodeType!==1||n.matches(own))return;
  if(n.matches(scanSelector))dirty.add(n);
  if(n.matches(layoutParts)||n.querySelector(layoutParts))needLayout=true;
  if(n.matches(fieldSelector))hint(n);
  if(n.childElementCount){
    for(const el of all(scanSelector,n))dirty.add(el);
    all(fieldSelector,n).forEach(hint);
  }
}
function mutations(records){
  if(!chrome.runtime.id){observer.disconnect();return}
  if(!prefs.enabled||!ready)return;
  let routeChanged=false;
  for(const m of records){
    const t=m.target;
    if(t.nodeType!==1||t.closest(own))continue;
    if(m.attributeName==='placeholder'){
      if(t.matches(fieldSelector))hint(t);
      continue;
    }
    if(m.attributeName==='class'&&!t.matches(cards+',.RichContent,.RichContent-inner,.Card,'+layoutParts))continue;
    if(m.type==='childList'&&[...m.addedNodes,...m.removedNodes].every(n=>n.nodeType===1&&n.matches(own)))continue;
    if(t.closest('title,h1'))routeChanged=true;
    if(t.closest(headers+','+sideRegions+',.SearchTabs,[role=tablist]'))needLayout=true;
    let parent=t.closest(cards);
    if(parent){
      while(parent.parentElement?.closest(cards))parent=parent.parentElement.closest(cards);
      dirty.add(parent);
    }else{
      const c=t.closest('.Card');
      if(c)dirty.add(c);
    }
    if(m.type==='attributes'){
      if(t.matches(ads))dirty.add(t);
      if(t.matches(layoutParts))needLayout=true;
    }else for(const n of m.addedNodes)collect(n);
  }
  if(needLayout||dirty.size||routeChanged||route!==location.pathname+(searchPage()?location.search:''))schedule(false);
}
function commentCloseControl(el){
  const buttons=all('button,[role=button]',el).filter(b=>b.getClientRects().length&&
    !b.closest('.zj-tools,.zj-fold,.RichText,.CommentItem'));
  const name=b=>clean(b.getAttribute('aria-label')||b.textContent).replace(/\s/g,'');
  return buttons.find(b=>/^收起(全部)?评论/.test(name(b)))||
    buttons.find(b=>b.getAttribute('aria-expanded')==='true'&&/评论/.test(name(b)))||
    (all(commentPanels,el).some(n=>n.getClientRects().length)&&buttons.find(b=>/^(?:\d+条?)?评论$/.test(name(b))));
}
function marginClick(e){
  if(!prefs.enabled||!prefs.margins||!e.isTrusted||e.button!==0||e.detail===0||!getSelection()?.isCollapsed)return;
  const target=e.target;
  if(target.closest(cards+',a,button,input,label,textarea,select,video,img,svg,[role=button],[contenteditable],header,nav,footer,.Modal,.Popover-content,.zj-tools,.RichText,.Card,[role=dialog]'))return;
  // querySelector returns document order, so a full-width main must be a fallback.
  const main=document.querySelector('.Topstory-mainColumn,.Question-mainColumn,.SearchMain,.Post-RichText,.Profile-main')||
    document.querySelector('.Post-Main,main .List')||document.querySelector('article,main');
  if(!main)return;
  const box=main.getBoundingClientRect();
  if(box.width<=0)return;
  if(e.clientX>=box.left&&e.clientX<=box.right)return;
  const visible=n=>n.getClientRects().length&&n.getBoundingClientRect().bottom>=0&&n.getBoundingClientRect().top<=innerHeight;
  const modal=all('.Modal,[role=dialog]').find(n=>visible(n)&&n.querySelector('.CommentList,.Comments-container,.CommentItem,[class*="CommentEditor"]'));
  if(modal){modal.querySelector('button[aria-label="关闭"],.Modal-closeButton')?.click();return}
  const groups=all(cards).filter(n=>state.has(n)&&visible(n));
  const distance=n=>{const r=n.getBoundingClientRect();return Math.max(0,r.top-e.clientY,e.clientY-r.bottom)};
  groups.sort((a,b)=>distance(a)-distance(b));
  for(const group of groups.length?groups:[main]){
    const comments=commentCloseControl(group);
    if(comments){comments.click();return}
  }
  const candidates=groups.filter(n=>state.get(n).open||collapseControl(n));
  const sticky=candidates.find(n=>n.querySelector('.ContentItem-actions.is-fixed.is-bottom')&&collapseControl(n));
  const el=sticky||candidates[0];
  if(!el)return;
  const st=state.get(el);
  if(st.row.type!=='answer'&&!el.querySelector('.AnswerItem')&&!el.matches('.AnswerItem'))return;
  const native=collapseControl(el);
  const before=el.getBoundingClientRect().top;
  if(native){st.open=false;native.click()}
  if(before<0)requestAnimationFrame(()=>{if(el.getBoundingClientRect().bottom<85)window.scrollBy(0,el.getBoundingClientRect().top-85)});
}
document.addEventListener('click',e=>{
  if(!chrome.runtime.id||!prefs.enabled)return;
  const trigger=e.target.closest('button,[role=button],'+expandSelector);
  if(trigger&&!trigger.closest('.zj-tools,.zj-fold,.CommentItem')){
    let el=trigger.closest(cards);
    while(el&&!state.has(el))el=el.parentElement?.closest(cards);
    const st=state.get(el);
    if(st&&(trigger.matches(expandSelector)||/阅读全文|展开全文|展开回答/.test(trigger.textContent))){
      st.open=true;
      if(questionList())rememberAnswer(el,st.row);
      if(e.isTrusted)record(st.row);
    }
    if(st&&/^收起(全文|回答)?$/.test(clean(trigger.textContent)))st.open=false;
  }
  marginClick(e);
},true);
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local')return;
  if(changes.prefs){
    const old=prefs;prefs={...defaults,...changes.prefs.newValue};
    // Dragging the width slider must not rescan the entire feed.
    if(!changes.blocked&&JSON.stringify({...old,contentWidth:prefs.contentWidth})===JSON.stringify(prefs)){
      applyWidth();
      return;
    }
    if(prefs.fold!==old.fold||prefs.enabled!==old.enabled)for(const n of all(cards)){
      const st=state.get(n);
      if(st&&!questionDetail())st.open=false;
    }
  }
  if(changes.blocked) blocked=new Set((changes.blocked.newValue||[]).map(r=>r.url));
  if(changes.blocked||changes.prefs)schedule();
});
const observer=new MutationObserver(mutations);
observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['href','content','class','placeholder','data-ad-id','data-zop','data-id','disabled','data-zop-retract-question']});
window.addEventListener('popstate',()=>schedule());
window.addEventListener('pageshow',e=>{if(e.persisted)schedule()});
window.navigation?.addEventListener('navigatesuccess',()=>schedule());
document.addEventListener('DOMContentLoaded',()=>schedule(),{once:true});
chrome.storage.local.get(['prefs','blocked']).then(data=>{
  prefs={...defaults,...data.prefs};blocked=new Set((data.blocked||[]).map(r=>r.url));
  ready=true;
  scan(true);
}).catch(err=>console.warn('知简初始化失败',err)).finally(()=>{clearTimeout(startupTimeout);reveal()});
})();
