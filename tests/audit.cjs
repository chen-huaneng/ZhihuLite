const start=require('./launch.cjs'),fs=require('node:fs'),strict=require('node:assert/strict');
const host='https://www.zhihu.com';
const card=i=>'<div class="Card TopstoryItem"><div class="ContentItem AnswerItem"><h2 class="ContentItem-title"><div><a href="/question/'+i+'/answer/'+(i+500)+'">测试标题 '+i+'</a></div></h2><div class="RichContent"><div class="RichContent-inner">段落</div><div class="ContentItem-actions"><button class="Button ContentItem-rightButton" data-zop-retract-question="true" onclick="fold(this)">收起​</button></div></div></div></div>';
const before='<html><head><meta charset="utf-8"><script>window.samples=[];window.keys=[];window.clicks=0;window.submits=0;window.auto=0;function fold(b){auto++;b.className="ContentItem-more";b.textContent="阅读全文";b.onclick=()=>{b.className="ContentItem-rightButton";b.textContent="收起";b.onclick=()=>fold(b)}}function watch(){const c=document.querySelector(".CreatorEntrance");if(c){let v=getComputedStyle(c);samples.push(v.visibility==="visible"&&c.getClientRects().length>0)}if(samples.length<6)requestAnimationFrame(watch)}requestAnimationFrame(watch)</script></head><body><header class="AppHeader"><form class="SearchBar" role="search" onsubmit="submits++;event.preventDefault()"><input role="combobox" placeholder="热搜词" onkeydown="if(event.key===&quot;Enter&quot;)keys.push(this.value)"><button class="SearchBar-searchButton" aria-label="搜索" type="submit" onclick="clicks++"><span>搜索</span></button></form></header><main><div class="GlobalSideBar"><div class="Card CreatorEntrance">创作中心</div></div>';
const home=before+'<div class="Topstory-mainColumn">'+Array.from({length:80},(_,i)=>card(i+1)).join('')+'</div></main></body></html>';
const question=before+'<style>.QuestionAnswers-answers .RichContent-inner{min-height:420px}</style><h1>问题</h1><div class="Question-mainColumn"><div class="QuestionAnswers-answers List">'+card(1).replace('Card TopstoryItem','List-item')+'<div class="List-item"><div class="AnswerItem"><a href="/question/1/answer/999">短回答</a><div class="RichContent">短文</div></div></div></div></main></body></html>';
const result=html=>'<div class="Card SearchResult-Card"><div class="List-item">'+html+'</div></div>';
const results=[
 '<a href="/market/paid_column/567/section/890">盐选测试</a>',
 '<a href="/kvip/sku/ebook/321">一本书</a>',
 '<a href="/pub/book/789">一本书</a>',
 '<div>推理</div><div>圈子</div><div>1 万人已加入</div><button>进入圈子</button>',
 '<a href="/ring/45">读书</a>',
 '<div class="AnswerItem"><span>盐选会员专享</span></div>',
 '<div class="AnswerItem"><h2><a href="/question/4/answer/5">如何看待盐选内容与电子书？</a></h2><div class="RichText">圈子简介<span>圈子</span><a href="/pub/book/78">参考</a></div></div>',
 '<div class="ArticleItem"><h2><a href="https://zhuanlan.zhihu.com/p/6">如何融入新圈子？</a></h2></div>',
 '<a href="/question/12">电子书和纸书怎么选？</a>',
 '<a href="https://example.org/market/paid_column/567">普通链接</a>'
];
const search=before+'<nav role="tablist">'+['content','km_general','publication','ring','people'].map(x=>'<div role="tab"><a href="/search?q=x&type='+x+'">'+x+'</a></div>').join('')+'</nav><div class="SearchMain">'+results.map(result).join('')+'</div></main></body></html>';
async function run(name){
 const dir='test-results/bench-'+name;
 fs.cpSync('extension',dir,{recursive:true});
 const f=dir+'/content.js',src=fs.readFileSync(f,'utf8');strict(src.includes('function readCard(el) {'));
 fs.writeFileSync(f,src.replace('function readCard(el) {','function readCard(el) {document.documentElement.dataset.bench=String(1+Number(document.documentElement.dataset.bench||0));'));
 const {ctx,id}=await start(name,dir);
 let n=0;const eq=(a,b,label)=>{strict.deepEqual(a,b,label);n++};
 const errors=[];let r={name};
 try{
 await ctx.route('**/*',route=>{let u=new URL(route.request().url());if(u.origin!==host)return route.continue();return route.fulfill({contentType:'text/html; charset=utf-8',body:u.pathname==='/search'?search:u.pathname.startsWith('/question')?question:home})});
 const p=await ctx.newPage();p.setDefaultTimeout(6500);
 p.on('pageerror',e=>errors.push(e.message));
 const time=ms=>p.waitForTimeout(ms),reads=()=>p.evaluate(()=>Number(document.documentElement.dataset.bench));
 r.frames=[];
 for(let i=0;i<5;i++){
   if(!i)await p.goto(host+'/');else await p.reload();
   await p.waitForFunction(()=>samples.length>=6);
   r.frames.push(await p.evaluate(()=>samples.filter(Boolean).length));
 }
 await time(450);
 const cur=await reads();
 await p.evaluate(html=>document.querySelector('.Topstory-mainColumn').insertAdjacentHTML('beforeend',html),card(81));
 await time(450);
 r.append=(await reads())-cur;
 const old=await reads();
 await p.evaluate(()=>document.querySelector('header').appendChild(document.createElement('i')));await time(450);
 r.header=(await reads())-old;
 console.log('benchmark',r);
 eq(r.frames,[0,0,0,0,0],'no initial exposure');eq(r.append,1,'incremental processing');eq(r.header,0,'unrelated change');
 eq(await p.evaluate(()=>auto),0,'home never folded');
 eq(await p.locator('.zj-fold,[data-zj-clamp]').count(),0,'native only');
 eq(await p.locator('.zj-tools :is(button,a)').evaluateAll(ns=>ns.filter(n=>parseFloat(getComputedStyle(n).borderTopWidth)>0&&!n.textContent.includes('↗')).length),162,'visible borders');
 const inp=p.locator('header input'),submit=p.locator('.SearchBar-searchButton span');
 eq(await inp.getAttribute('placeholder'),null,'actual placeholder removed');
 await inp.evaluate(n=>n.placeholder='热搜更新');eq(await inp.getAttribute('placeholder'),null,'dynamic hint removed');
 await submit.click();await inp.press('Enter');await inp.fill('  ');await submit.click();await inp.press('Enter');await p.evaluate(()=>document.querySelector('form').requestSubmit());
 eq(await p.evaluate(()=>[keys,clicks,submits]),[[],0,0],'no blank search');
 await inp.fill('真实输入');await submit.click();await inp.press('Enter');
 eq(await p.evaluate(()=>[keys,clicks,submits]),[['真实输入'],2,2],'normal input');
 await p.goto(host+'/question/1');await p.waitForSelector('.ContentItem-more');
 eq(await p.evaluate(()=>auto),1,'automatic native folding');
 await p.click('.ContentItem-more');await time(400);
 eq(await p.locator('.ContentItem-rightButton').count(),1,'stay expanded');
 await p.evaluate(html=>document.querySelector('.List').insertAdjacentHTML('beforeend',html),card(2).replace('Card TopstoryItem','List-item'));
 await time(250);eq(await p.evaluate(()=>auto),2,'new answer folded');eq(await p.locator('.ContentItem-rightButton').count(),1,'original stays open');
 eq(await p.locator('.zj-fold,[data-zj-clamp]').count(),0,'no extra custom controls');
 await p.goto(host+'/question/1/answer/501');await time(380);eq(await p.evaluate(()=>auto),0,'permalink untouched');
 await p.goto(host+'/search?q=test');await time(300);
 const visibility=sel=>p.locator(sel).evaluateAll(nodes=>nodes.map(n=>n.getClientRects().length>0));
 eq(await visibility('.SearchResult-Card'),[false,false,false,false,false,false,true,true,true,true],'filtered cards');
 eq(await visibility('[role=tab]'),[true,false,false,false,true],'filtered tabs');
 await p.evaluate(html=>document.querySelector('.SearchMain').insertAdjacentHTML('beforeend',html),result(results[3]));
 await time(200);eq(await p.locator('.SearchResult-Card').last().isVisible(),false,'new ring');
 await p.evaluate(()=>{document.querySelector('.SearchResult-Card a').href='/question/7/answer/8'});await time(100);eq(await p.locator('.SearchResult-Card').first().isVisible(),true,'reused card');
 const ui=await ctx.newPage();await ui.goto('chrome-extension://'+id+'/panel.html');await ui.waitForSelector('#status.active');
 await ui.click('[data-key=quiet]');await time(200);eq(await inp.getAttribute('placeholder'),'热搜词','restore placeholder');
 for(const key of ['noPaid','noBook','noRing']){await ui.click('[data-key='+key+']');await time(180)}
 eq((await visibility('.SearchResult-Card')).every(Boolean),true,'restore cards');
 eq((await visibility('[role=tab]')).every(Boolean),true,'restore tabs');
 await p.evaluate(()=>{
   document.body.insertAdjacentHTML('beforeend','<div class="Search-container"><div class="SearchMain"><div class="Card SearchResult-Card"><div class="List-item"><div class="ContentItem AnswerItem"><h2 class="ContentItem-title"><span><div><div><div><a href="/question/99/answer/100">测试标题</a></div></div></div></span></h2></div></div></div></div><div class="generated"><div><div class="HotSearchCard">大家都在搜</div><div class="Card">其他内容</div></div></div></div>');
 });
 await p.waitForSelector('.Search-container .zj-direct');
 eq(await p.evaluate(()=>{const h=document.querySelector('.Search-container h2');return ['.zj-tag','a','.zj-tools'].map(s=>Math.round(h.querySelector(s).getBoundingClientRect().y)).every((v,_,a)=>Math.abs(v-a[0])<10)}),true,'nested heading single line');
 await ui.click('[data-view=layout]');
 await ui.click('#side [value=hotSearch]');await time(150);
 eq(await visibility('.generated .HotSearchCard,.generated .Card'),[false,true],'search hot module only');
 await ui.click('[data-key=hideSide]');await time(150);
 eq(await visibility('.Search-container > div'),[true,false],'search sidebar hidden');
 await ui.click('[data-key=hideSide]');await ui.click('#side [value=hotSearch]');await time(150);
 eq(await visibility('.generated .HotSearchCard,.generated .Card'),[true,true],'search modules restored');
 eq(errors,[],'no page errors');
 r.passed=n;console.log('PASS',r);fs.writeFileSync('test-results/'+name+'-audit.json',JSON.stringify(r));
 }finally{await ctx.close()}
}
module.exports=run;
