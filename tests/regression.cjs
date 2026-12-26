const start=require('./launch.cjs'),strict=require('node:assert/strict');
const fs=require('node:fs');
const base='https://www.zhihu.com';
const card=(href,title,c='')=>'<div class="Card TopstoryItem"><div class="ContentItem '+c+'"><h2 class="ContentItem-title"><div><a href="'+href+'">'+title+'</a></div></h2></div></div>';
const answer='<div id="ans" class="Card TopstoryItem"><div class="ContentItem AnswerItem"><meta itemprop="url" content="/question/1/answer/12"><h2 class="ContentItem-title"><a href="/question/1">为什么人会对大自然感到好奇？</a></h2><div class="RichContent"><div class="RichContent-inner"><div class="RichText">'+'一段普通的文字。'.repeat(32)+'</div></div></div><button id="collapse" onclick="this.nextElementSibling.remove();this.remove()">收起评论</button><div class="Comments-container">我的评论</div></div></div>';
const layout='<style>body{background:#f3f5f7;margin:0;font:15px/1.65 Microsoft YaHei}header{background:white;height:55px;text-align:center}main{width:960px;margin:12px auto;display:flex;gap:14px}.Topstory-mainColumn,.Question-mainColumn{width:670px}.Card{background:white;margin-bottom:10px;padding:12px 20px}h2{font-size:18px;margin:4px 0}a{text-decoration:none;color:#16233a}.GlobalSideBar{width:250px}</style><header class="AppHeader"><a>首页</a><a id="hot">热榜</a><form class="SearchBar"><input placeholder="热搜关键词"></form></header>';
const handlers='<script>function closeItem(b){b.className="ContentItem-more";b.textContent="阅读全文";b.onclick=()=>openItem(b)}function openItem(b){b.className="ContentItem-rightButton";b.textContent="收起";b.onclick=()=>closeItem(b)}</script>';
const nativeAnswer=answer.replace('</div></div></div><button id="collapse"','</div></div><button class="ContentItem-more" onclick="openItem(this)">阅读全文</button></div><button id="collapse"');
const page=handlers+layout+'<main class="Topstory"><div class="Topstory-mainColumn">'+nativeAnswer+
card('/question/2','问题标题')+card('https://zhuanlan.zhihu.com/p/3','文章标题')+card('/zvideo/4','视频标题')+card('/pin/5','想法标题')+
'<div class="Card TopstoryItem" id="ad"><span>广告</span></div></div><aside class="GlobalSideBar"><div class="Card" id="creator">创作中心</div><div class="Card" id="related">相关推荐</div></aside></main>';
const question=handlers+layout+'<style>.RichContent:has(.ContentItem-rightButton) .RichContent-inner{min-height:420px}</style><h1>问题标题</h1><main><div class="Question-mainColumn"><div class="QuestionAnswers-answers List">'+nativeAnswer.replace('Card TopstoryItem','List-item').replace('ContentItem-more" onclick="openItem(this)">阅读全文','ContentItem-rightButton" onclick="closeItem(this)">收起')+'</div></div></main>';
async function run(name){
const {ctx,id}=await start(name);
const checks=[];
const assert=Object.fromEntries(['equal','deepEqual'].map(key=>[key,(actual,expected,note)=>{
 strict[key](actual,expected,note||new Error().stack.split('\n')[2].trim());
 checks.push({note:note||new Error().stack.split('\n')[2].trim(),expected});
}]));
const errors=[];
try{
await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:r.request().url().includes('/question/')?question:page}):r.continue());
const ui=await ctx.newPage(),p=await ctx.newPage();
for(const obj of [ui,p]){
 obj.on('pageerror',e=>errors.push(e.message));
 obj.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 obj.setDefaultTimeout(3500);
}
await ui.setViewportSize({width:396,height:588});
await ui.goto('chrome-extension://'+id+'/panel.html');
await ui.waitForSelector('#status.active');
await p.goto(base+'/');
await p.waitForSelector('.zj-tools');
const data=()=>ui.evaluate(()=>chrome.storage.local.get(null));
const wait=()=>p.waitForTimeout(220);
const click=async s=>{await ui.locator(s).click();await wait()};
const show=async (s,v=true)=>assert.equal(await p.locator(s).first().isVisible(),v,s);
await wait();
assert.equal(await p.locator('h2').evaluateAll(h=>h.filter(n=>Math.abs(n.querySelector('.zj-tag').getBoundingClientRect().top-n.querySelector('a').getBoundingClientRect().top)<10).length),5,'short titles inline');
assert.equal(await p.locator('.zj-tag').evaluateAll(tags=>new Set(tags.map(n=>getComputedStyle(n).color)).size),5,'unique colors');
assert.equal(await p.locator('.zj-fold,[data-zj-clamp]').count(),0,'no custom fold');
assert.equal(await p.locator('#ans .zj-direct').textContent(),'直达问题','no arrow');
assert.equal(await ui.evaluate(()=>chrome.runtime.getManifest().version),require('../extension/manifest.json').version,'manifest version');
assert.deepEqual(await p.locator('.zj-tag').allTextContents(),['回答','问题','文章','视频','想法']);
assert.equal(await p.locator('#ans .zj-tools a').getAttribute('href'),base+'/question/1');
assert.equal((await data()).cache.length,5);
await show('#ad',false);await show('#creator',false);await show('#related');
assert.equal(await p.locator('input').getAttribute('placeholder'),null,'real placeholder removed');
await p.locator('input').fill('正常搜索');
assert.equal(await p.inputValue('input'),'正常搜索');
await show('.ContentItem-more');
await p.click('#ans .ContentItem-more');await wait();
assert.equal((await data()).history[0].url,base+'/question/1/answer/12');
await show('.ContentItem-rightButton');
await p.mouse.click(22,178);await wait();await show('.Comments-container',false);await show('.ContentItem-rightButton');
await p.mouse.click(22,178);await wait();await show('.ContentItem-more');
await p.click('#ans .zj-tools button');await p.click('#zj-choice button:first-child');await wait();await show('#ans',false);
assert.equal((await data()).blocked.length,1);
await p.click('#zj-notice button');await wait();await show('#ans');
await ui.screenshot({path:'test-results/'+name+'-read.png'});
await click('[data-key=ads]');await show('#ad');
await click('[data-key=fold]');await show('.zj-fold',false);
await click('[data-key=quiet]');await show('html[data-zj-quiet]',false);
await click('[data-key=enabled]');await show('.zj-tools',false);await show('#creator');
await click('[data-key=enabled]');await show('.zj-tools');
await click('[data-key=fold]');
await click('[data-view=layout]');
await ui.screenshot({path:'test-results/'+name+'-layout.png'});
await click('[value=hot]');await show('#hot',false);
await click('[value=creator]');await show('#creator');
await click('[data-key=hideSide]');await show('aside',false);
await click('[data-view=library]');
await ui.fill('#limit','2');await click('#save');
assert.equal((await data()).cache.length,2);
for(const bad of [0,1001,1.5]){
 await ui.fill('#limit',String(bad));await click('#save');assert.equal((await data()).prefs.limit,2,'reject '+bad);
}
for(const val of [1000,1,2]){
 await ui.fill('#limit',String(val));await click('#save');assert.equal((await data()).prefs.limit,val,'set '+val);
}
await p.evaluate(html=>document.querySelector('.Topstory-mainColumn').insertAdjacentHTML('beforeend',html),card('/question/90','新问题'));
await wait();
assert.equal((await data()).cache[0].title,'新问题');
await ui.screenshot({path:'test-results/'+name+'-library.png'});
await ui.fill('#filter','新问题');assert.equal(await ui.locator('article').count(),1);
await ui.click('#clear');await click('[value=yes]');
assert.equal((await data()).cache.length,0);
await p.evaluate(()=>document.body.append(document.createElement('span')));await wait();
assert.equal((await data()).cache.length,0);
await p.goto(base+'/question/1');await wait();await show('.ContentItem-more');
assert.equal((await data()).history[0].url,base+'/question/1');
await click('[data-bin=history]');await ui.click('#clear');
await click('[value=yes]');
await wait();
assert.equal((await data()).history.length,0);
await click('[data-key=history]');
await p.click('.ContentItem-more');await wait();
assert.equal((await data()).history.length,0);
await click('[data-key=history]');
await p.evaluate(()=>{
 const r=document.querySelector('.RichContent');
 const a=document.querySelector('.AnswerItem');
 a.setAttribute('data-zop','{"itemId":55555}');
 a.querySelector('meta').remove();
 function closeAnswer(){
   r.classList.add('is-collapsed');
   r.innerHTML='<div class="RichContent-inner">摘要</div><button class="ContentItem-more">阅读全文</button>';
   r.lastChild.onclick=()=>{
     r.classList.remove('is-collapsed');
     r.innerHTML='<div class="RichContent-inner">已经展开</div><button class="ContentItem-rightButton">收起</button>';
     r.lastChild.onclick=closeAnswer;
   };
 }
 closeAnswer();
});
await wait();await show('.zj-fold',false);
await p.click('.ContentItem-more');await wait();
await show('.ContentItem-rightButton');await show('[data-zj-clamp]',false);
assert.equal((await data()).history[0].url,base+'/question/1/answer/55555');
await p.mouse.click(20,206);await wait();await show('#collapse',false);
await p.mouse.click(20,206);await wait();await show('.ContentItem-more');
await p.goto(base+'/');await wait();
await p.click('#ans .zj-tools button');await p.click('#zj-choice button:first-child');await wait();await show('#ans',false);
await click('[data-bin=blocked]');
await click('#results article button');await show('#ans');
await click('[data-bin=cache]');
await click('[data-key=cache]');
await ui.click('#clear');await click('[value=yes]');
await p.reload();await wait();
assert.equal((await data()).cache.length,0);
// Recreate the logged-in home page's current structures using local data only.
await p.evaluate(()=>{
 const main=document.querySelector('main');
 main.style.width='100%';main.style.margin='0';main.style.justifyContent='center';
 const nav=document.createElement('nav');
 nav.innerHTML=['关注','推荐','热榜','专栏','圈子','AI WorksBeta','故事','直答','消息','私信','创作中心'].map((s,i)=>'<a id="nav'+i+'">'+s+'</a>').join('')+'<button aria-label="创作" id="nav11">+</button>';
 document.querySelector('header').prepend(nav);
 document.querySelector('aside').remove();
 const wrap=document.createElement('div');wrap.className='Topstory-container';
 main.append(wrap);wrap.append(document.querySelector('.Topstory-mainColumn'));
 const side=document.createElement('div');side.className='css-bkewaf';
 side.innerHTML='<div><div><div class="Card CreatorEntrance">创作中心</div></div><div class="HotSearchCard">大家都在搜</div><div class="Card">盐言作者平台</div><div class="Card">付费咨询</div><div class="Card">推荐关注</div><footer>帮助中心</footer></div>';
 wrap.append(side);
 const more=document.createElement('button');more.className='OptionsButton';more.setAttribute('aria-label','更多');more.setAttribute('aria-expanded','false');
 more.onclick=()=>{
   more.setAttribute('aria-expanded','true');
   const portal=document.createElement('div');portal.className='Popover-content';
   portal.innerHTML='<div class="Menu"><button>不喜欢该内容</button><button>不再推荐作者</button><button>举报</button></div>';
   portal.onclick=e=>{document.body.dataset.feedback=e.target.innerText;portal.remove()};
   document.body.append(portal);
 };
 document.querySelector('#ans .AnswerItem').append(more);
});
await wait();
await click('[data-view=layout]');await click('[data-key=hideSide]');
const navKeys=['follow','recommend','hot','column','ring','works','story','ai','notice','chat','create','compose'];
const sideKeys=['creator','hotSearch','stories','consultation','followCard','footer'];
for(const [group,keys] of [['nav',navKeys],['side',sideKeys]]){
 const actual=()=>p.evaluate(group=>[...document.querySelectorAll(group==='nav'?'header nav > *':'.css-bkewaf :is(.Card,.HotSearchCard,footer)')].map(n=>!!n.getClientRects().length),group);
 const original=await actual();console.log(group,'baseline',original);
 for(let i=0;i<keys.length;i++){
   const b='#'+group+' [value="'+keys[i]+'"]';
   await click(b);
   const changed=original.slice();changed[i]=!changed[i];
   assert.deepEqual(await actual(),changed,group+' only '+keys[i]);
   await click(b);
   assert.deepEqual(await actual(),original,group+' restore '+keys[i]);
 }
}
await p.click('#ans .zj-tools button');await p.click('#zj-choice button:last-child');await wait();
assert.equal(await p.getAttribute('body','data-feedback'),'不喜欢该内容','exact item feedback, mock only');
await click('[data-view=read]');await click('[data-key=ads]');
await p.evaluate(()=>{
 const area=document.querySelector('.Topstory-mainColumn');
 for(const [idx,html] of ['<span>广告</span>','<span>​推广</span>','<div class="Pc-feedAd"></div>','<div data-ad-id="42"></div>','<div class="RichText"><span>广告</span></div>','<h2 class="ContentItem-title"><span>推广</span></h2>','<div class="AuthorInfo"><span>广告</span></div>','<span>学广告有前途吗</span>'].entries())area.insertAdjacentHTML('beforeend','<div id="sample'+idx+'" class="Card TopstoryItem">'+html+'</div>');
});
await wait();
for(let i=0;i<8;i++)await show('#sample'+i,i>=4);
await p.evaluate(html=>document.querySelector('.Topstory-mainColumn').insertAdjacentHTML('beforeend',html),Array.from({length:50},(_,i)=>card('/question/'+(1000+i)+'/answer/'+(2000+i),'新增条目'+i)).join(''));
await wait();
assert.equal(await p.locator('.TopstoryItem .zj-direct').count(),55,'dynamic 50 + initial 5');
assert.equal(await p.locator('.TopstoryItem .zj-tag').count(),55,'no duplicated tags');
assert.equal(await p.locator('.TopstoryItem .zj-tools button').count(),55,'no duplicated buttons');
assert.equal(await p.locator('.TopstoryItem a.zj-direct').evaluateAll(nodes=>nodes.slice(5).filter((a,i)=>a.href==='https://www.zhihu.com/question/'+(1000+i)).length),50,'dynamic destination');
await p.evaluate(()=>{document.querySelector('#collapse').textContent='\u200b收起评论';document.querySelector('.Comments-container').className='css-opaque'});
await p.click('#ans .ContentItem-more');await wait();
await p.mouse.click(1265,202);await wait();
await show('#collapse',false);await show('#ans .ContentItem-rightButton');
await p.mouse.click(1265,202);await wait();
await show('#ans .ContentItem-more');
const opened=ctx.waitForEvent('page',{timeout:8000});
await p.click('#zj-library button:first-child');
const library=await opened;
await library.waitForSelector('[data-bin=cache][aria-pressed=true]');
assert.equal(library.url().endsWith('panel.html#cache'),true,'open cached list');
assert.deepEqual(errors,[]);
fs.writeFileSync('test-results/'+name+'-regression.json',JSON.stringify({name,version:ctx.browser().version(),passed:checks.length,checks},null,2));
console.log(name,checks.length,'checks passed')
} catch(e){console.log(errors);throw e}finally{await ctx.close()}
}
module.exports=run;
