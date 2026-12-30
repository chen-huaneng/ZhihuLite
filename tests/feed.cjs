'use strict';
const start=require('./launch.cjs'),assert=require('node:assert/strict');

const title='游戏数值策划要如何入门？';
const question=(id,heading)=>'<div class="Card TopstoryItem"><div id="'+id+'" class="ContentItem QuestionItem">'+
  '<meta itemprop="url" content="/question/'+id.slice(1)+'">'+heading+
  '<div class="stats">2016-03-04 13:19 · 29 个回答 · 1,046 个关注</div></div></div>';
const wrapped=(id,text)=>'<span><div><div><a href="/question/'+id+'"><span>'+text+'</span></a></div></div></span>';
const feed='<!doctype html><meta charset="utf-8"><style>'+
  'body{margin:0;background:#f6f7f9;font:15px/1.6 "Microsoft YaHei"}main{width:min(690px,95%);margin:auto}'+
  '.Card{padding:16px 20px;background:white;margin-bottom:10px}.stats{color:#8493a7}'+
  'h2,h3,.QuestionItem-title{font-size:18px;margin:0;line-height:1.6}a{color:#121824;text-decoration:none}'+
  '.QuestionItem h2 > span:not([class]),.QuestionItem h2 a:not(.zj-direct),.QuestionItem h2 a span,.QuestionItem-title a{display:block;width:100%}'+
  '.QuestionItem-title{display:flex;flex-direction:column}.Modal-wrapper,.mask{position:fixed;inset:0;background:#2345}'+
  '.Modal{background:white;padding:20px;margin:10vh auto;width:600px}'+
  '</style><main class="Topstory-mainColumn">'+
  '<div id="first" class="Card TopstoryItem"><div class="ContentItem AnswerItem">'+
  '<h2 class="ContentItem-title"><a href="/question/1/answer/2">回答标题</a></h2>'+
  '<div class="RichContent"><div class="RichContent-inner"><p>这是一条测试回答。</p></div>'+
  '<div class="ContentItem-actions"><button id="comments">12 条评论</button>'+
  '<button id="fold" class="ContentItem-rightButton">收起</button></div></div></div></div>'+
  question('q3','<h2 class="ContentItem-title">'+wrapped(3,title)+'</h2>')+
  question('q4','<div class="QuestionItem-title">'+wrapped(4,title)+'</div>')+
  question('q5','<a href="/question/5"><h3 class="QuestionItem-title">'+title+'</h3></a>')+
  question('q6','<h2 class="ContentItem-title">'+wrapped(6,title.repeat(5))+'</h2>')+
  '</main><script>'+
  'window.log=[];fold.onclick=()=>log.push("fold");comments.onclick=()=>log.push("toggle");'+
  'window.modal=(type,phase)=>{const mask=document.createElement("div");mask.className=type;'+
  'mask.innerHTML=\'<div class="Modal" role="dialog"><button aria-label="关闭" class="Modal-closeButton">×</button><div class="CommentList">评论</div></div>\';'+
  'mask.querySelector("button").onclick=()=>{log.push("close button");mask.remove()};'+
  'mask.addEventListener(phase,e=>{if(e.target===mask){log.push("native");mask.remove()}});document.body.append(mask)}'+
  '</script>';

module.exports=async function run(name){
  const {ctx,id}=await start(name);
  try{
    ctx.setDefaultTimeout(5000);
    const page=await ctx.newPage(),ui=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await ctx.route('https://www.zhihu.com/**',r=>r.fulfill({contentType:'text/html;charset=utf-8',body:feed}));
    await ui.goto('chrome-extension://'+id+'/panel.html');
    await page.goto('https://www.zhihu.com/');
    await page.waitForSelector('#first .zj-tag');
    const margin=async (...expected)=>{
      await page.mouse.click(35,105);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      assert.deepEqual(await page.evaluate(()=>log.splice(0)),expected);
    };
    for(const phase of ['click','mousedown','pointerdown']){
      await page.evaluate(phase=>modal('Modal-wrapper',phase),phase);
      await margin('native');
      await margin('fold');
    }
    await page.evaluate(()=>modal('mask','click'));
    await page.locator('.CommentList').click();
    assert.deepEqual(await page.evaluate(()=>log.splice(0)),[]);
    await page.locator('.Modal-closeButton').click();
    assert.deepEqual(await page.evaluate(()=>log.splice(0)),['close button']);
    // A generated floating panel can listen for outside clicks on the page
    // instead of putting a full-screen mask under the pointer.
    await page.evaluate(()=>{
      const floating=document.createElement('div');
      floating.setAttribute('role','dialog');
      floating.style.cssText='position:fixed;right:10px;top:12px;background:white';
      floating.textContent='独立窗口';
      document.body.append(floating);
      document.addEventListener('mousedown',()=>{log.push('native drawer');floating.remove()},{once:true});
    });
    await margin('native drawer');
    await page.click('#first .zj-export');
    await page.waitForSelector('#zj-export-menu');
    await margin();
    await page.waitForSelector('#zj-export-menu',{state:'hidden'});
    await margin('fold');
    await page.evaluate(()=>getSelection().selectAllChildren(document.querySelector('#first p')));
    await margin();
    await page.evaluate(()=>getSelection().removeAllRanges());
    await page.evaluate(()=>{
      first.insertAdjacentHTML('beforeend','<div class="Comments-container">评论正文</div>');
      comments.textContent='​ 收起评论';
      document.addEventListener('click',()=>{
        log.push('native inline');
        comments.textContent='12 条评论';
        document.querySelector('.Comments-container').remove();
      },{once:true});
    });
    await margin('native inline');
    await margin('fold');
    await page.evaluate(()=>{
      first.insertAdjacentHTML('beforeend','<div class="Comments-container">评论正文</div>');
      comments.setAttribute('aria-expanded','true');
      document.addEventListener('mousedown',()=>{
        log.push('early close');
        comments.setAttribute('aria-expanded','false');
        document.querySelector('.Comments-container').remove();
      },{once:true});
    });
    await margin('early close');
    await margin('fold');
    await page.evaluate(()=>{
      first.insertAdjacentHTML('beforeend','<div class="Comments-container" style="display:none">已隐藏</div>');
      comments.setAttribute('aria-haspopup','dialog');
      comments.setAttribute('aria-expanded','true');
    });
    await margin();
    await page.evaluate(()=>{
      comments.removeAttribute('aria-haspopup');
      comments.setAttribute('aria-expanded','false');
      document.querySelector('.Comments-container').remove();
    });
    await page.evaluate(()=>{
      first.insertAdjacentHTML('beforeend','<div class="Comments-container">尚未卸载的评论</div>');
    });
    await margin(); // never reopen a closed count button
    await page.evaluate(()=>{
      comments.setAttribute('aria-expanded','true');
      comments.onclick=()=>{
        log.push('inline');
        comments.setAttribute('aria-expanded','false');
        document.querySelector('.Comments-container').remove();
      };
    });
    await margin('inline');
    await margin('fold');
    await page.evaluate(()=>{
      first.insertAdjacentHTML('beforeend','<div class="Comments-container">评论</div>');
      comments.removeAttribute('aria-expanded');
      comments.textContent='​ 收起评论';
      comments.onclick=()=>{
        log.push('inline');
        comments.textContent='12 条评论';
        document.querySelector('.Comments-container').remove();
      };
      modal('Modal-wrapper','click');
    });
    await margin('native');
    await margin('inline');
    await margin('fold');
    await page.evaluate(()=>document.addEventListener('click',e=>e.preventDefault(),{once:true}));
    await margin();
    await page.mouse.click(620,105);
    assert.deepEqual(await page.evaluate(()=>log.splice(0)),[]);
    await ui.click('[data-key=margins]');
    await ui.waitForFunction(async()=>!(await chrome.storage.local.get('prefs')).prefs.margins);
    await margin();
    await ui.click('[data-key=margins]');

    const checkAlignment=async()=>{
      for(const key of ['q3','q4','q5','q6']){
        const row=page.locator('#'+key);
        await row.locator('.zj-tag').waitFor();
        const metrics=await row.evaluate(n=>{
          const h=n.querySelector('h2,h3,.QuestionItem-title');
          const walker=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);
          let text;
          while((text=walker.nextNode())&&!text.data.includes('游戏数值')){}
          const r=document.createRange();r.selectNodeContents(text);
          const [line]=r.getClientRects(),tag=n.querySelector('.zj-tag').getBoundingClientRect();
          const buttons=n.parentElement.querySelector('.zj-tools').getBoundingClientRect();
          return {overlap:Math.min(line.bottom,tag.bottom)-Math.max(line.top,tag.top),
            x:line.left-tag.right,lines:r.getClientRects().length,buttons:buttons.width&&Math.abs(buttons.y-tag.y)};
        });
        assert.ok(metrics.overlap>10&&metrics.x>0,key+' title inline '+JSON.stringify(metrics));
        if(key==='q6')assert.ok(metrics.lines>1);
        if(['q3','q4'].includes(key)&&page.viewportSize().width>=800)assert.ok(metrics.buttons<8,key+' actions inline '+JSON.stringify(metrics));
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    };
    await checkAlignment();
    await page.locator('#q3').screenshot({path:'test-results/'+name+'-question-tag.png'});
    await page.setViewportSize({width:390,height:780});
    await checkAlignment();
    await page.locator('#q3').screenshot({path:'test-results/'+name+'-question-tag-narrow.png'});
    await page.evaluate(()=>{q3.querySelector('h2').innerHTML=q4.querySelector('.QuestionItem-title > span:not([class])').outerHTML.replace('/4','/3')});
    await checkAlignment();
    await ui.click('[data-key=actions]');
    await page.waitForSelector('.zj-direct',{state:'detached'});
    await checkAlignment();
    await ui.click('[data-key=tags]');
    await page.waitForSelector('.zj-tag',{state:'detached'});
    assert.equal(await page.locator('.zj-tools').count(),0);
    assert.equal(await page.locator('#q3 h2').innerText(),title);
    const cache=(await ui.evaluate(()=>chrome.storage.local.get('cache'))).cache;
    assert.equal(cache.filter(r=>r.title===title).length,3);
    assert.deepEqual(errors,[]);
    console.log('PASS native modal / inline dismissal, click ordering, title alignment and wrapping');
  }finally{await ctx.close()}
};
