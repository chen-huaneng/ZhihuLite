'use strict';
const start=require('./launch.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const {createInflate}=require('node:zlib');
const base='https://www.zhihu.com';
const title='长篇回答怎么整理，才能方便查阅？';
const controls='<div class="ContentItem-actions"><button>赞同</button><button>12 条评论</button><button>收藏</button><button>喜欢</button><button>分享</button><button aria-label="更多">···</button><button class="ContentItem-rightButton">收起</button></div>';
const sample='<p>先把问题写在开头，记下<strong>作者</strong>和<a href="/question/42/answer/777?from=note">原始链接</a>。隔一段时间再打开笔记，仍能知道这条回答讨论的是什么。</p>'+
  '<h2>把长段落分成小节</h2><p>每一节只讲清楚一件事。整理时，可以按下面的顺序阅读。</p>'+
  '<ol><li>读一遍，标出关键句。</li><li>把例子放在对应的结论后面。<ul><li>给图片补一行说明。</li></ul></li></ol>'+
  '<blockquote><p>引用原话时，保留上下文。</p></blockquote>'+
  '<figure><img loading="lazy" data-original="https://pic1.zhimg.com/notes.png" src="/small.png" alt="书签图案"><figcaption>给需要回看的段落加上书签。</figcaption></figure>'+
  '<p>公式 <span data-tex="x^2+y^2">错误占位</span> 和行内代码 <code>notes.md</code> 都有各自的格式。</p>'+
  '<pre><code class="language-js">const title = &quot;阅读笔记&quot;;\n  console.log(title);\n</code><button>复制代码</button></pre>'+
  '<table><tr><th>内容</th><th>保存方式</th></tr><tr><td>正文</td><td>保留小节与段落</td></tr><tr><td>引用</td><td>保留原文链接</td></tr></table>'+
  '<p>最后核对一遍，从开头读到结尾。<br>这里是最后一行。</p>'+
  '<div class="ContentItem-actions"><button>正文内的按钮</button></div><div hidden>隐藏内容</div>'+
  '<p><a href="javascript:alert(1)">普通文字</a></p>';
function answer(id,name,body,collapsed=false){
  return '<div class="List-item" id="answer'+id+'"><div class="ContentItem AnswerItem" data-id="'+id+'">'+
    '<meta itemprop="url" content="/question/42/answer/'+id+'"><div class="AuthorInfo"><a class="UserLink-link" href="/people/example">'+name+'</a></div>'+
    '<div class="RichContent'+(collapsed?' is-collapsed':'')+'"><div class="RichContent-inner"><span class="RichText">'+body+'</span></div>'+
    (collapsed?'<button class="ContentItem-more">阅读全文</button>':'<div class="ContentItem-time"><a href="/question/42/answer/'+id+'">编辑于 2026-12-09</a></div>')+
    controls+'</div><div class="Comments-container"><div class="CommentItem"><div class="ContentItem-actions">邻居的评论</div></div></div>'+
    '</div></div>';
}
const styles='<!doctype html><meta charset="utf-8"><style>body{background:#f6f7f9;margin:0;color:#192638;font:15px/1.7 "Microsoft YaHei"}'+
  'main{width:min(690px,95%);margin:auto}.List-item{margin-bottom:10px;padding:18px 20px;background:white}.AuthorInfo{font-weight:bold}'+
  'a{color:inherit;text-decoration:none}.ContentItem-actions{display:flex;align-items:center;height:42px}'+
  '.ContentItem-actions button{background:none;border:0;font:14px "Microsoft YaHei";color:#73849b;cursor:pointer}'+
  '.ContentItem-actions button+button{margin-left:18px}button.ContentItem-rightButton{margin-left:auto!important}'+
  '.ContentItem-time,.Comments-container{color:#8493a7;font-size:14px}h1{font-size:22px}img{width:60px}</style>';
const detail=styles+'<main class="Question-mainColumn"><h1 class="QuestionHeader-title">'+title+'</h1><div class="List">'+
  answer(111,'第一位作者','<p>不应导出的另一条回答。</p>')+answer(777,'林岚','<p>只有摘要。</p>',true)+
  answer(888,'配图作者','<p>配图加载失败也能导出。</p><img data-original="https://pic1.zhimg.com/404.png" alt="说明图">'+
    '<img data-original="https://pic1.zhimg.com/expired.png" data-actualsrc="/fallback.png" alt="备用图">')+
  '</div></main><script>document.querySelector("#answer777 .ContentItem-more").onclick=function(){'+
  // A slow response can leave a stale excerpt without a visible expand button.
  'this.parentElement.classList.remove("is-collapsed");this.remove();setTimeout(()=>{document.querySelector("#answer777").outerHTML='+
  JSON.stringify(answer(777,'林岚',sample))+'},250)};</script>';
const feed=styles+'<main class="Topstory-mainColumn">'+
  answer(777,'作者 / 测试:*','<p>仅导出当前回答。</p>').replace('<meta itemprop','<h2 class="ContentItem-title"><a href="/question/42">'+title+'</a></h2><meta itemprop')+
  '<div class="TopstoryItem"><div class="ArticleItem"><h2><a href="https://zhuanlan.zhihu.com/p/9">专栏</a></h2><div class="RichText">文章正文</div>'+controls+'</div></div>'+
  '<div class="TopstoryItem"><div class="QuestionItem"><h2><a href="/question/7">普通问题</a></h2>'+controls+'</div></div></main>';

async function checkLongImage(png){
  const w=png.readUInt32BE(16),h=png.readUInt32BE(20);
  assert.equal(w,1600);assert.ok(h>32768);
  const stride=w*4+1,stream=createInflate();
  let bytes=0,tailInk=false;
  stream.on('data',chunk=>{
    if(bytes>(h-180)*stride&&chunk.some(pixel=>pixel>0&&pixel<160))tailInk=true;
    bytes+=chunk.length;
  });
  for(let at=8;at<png.length;){
    const size=png.readUInt32BE(at);
    if(png.toString('ascii',at+4,at+8)==='IDAT')stream.write(png.subarray(at+8,at+8+size));
    at+=size+12;
  }
  await new Promise((resolve,reject)=>{stream.on('end',resolve);stream.on('error',reject);stream.end()});
  assert.equal(bytes,stride*h);
  assert.ok(tailInk,'expected content at the end of the tall image');
}

module.exports=async function run(name){
  const {ctx,id}=await start(name);
  const page=await ctx.newPage(),ui=await ctx.newPage(),errors=[],requests=[],downloads=[];
  const prefix='test-results/'+name+'-export';
  page.on('pageerror',e=>errors.push(e.message));
  page.on('download',d=>downloads.push(d.suggestedFilename()));
  ctx.setDefaultTimeout(7000);
  try{
    await ctx.route(/^https?:/,async r=>{
      const u=new URL(r.request().url());
      if(r.request().isNavigationRequest()&&u.origin===base)return r.fulfill({contentType:'text/html;charset=utf-8',body:u.pathname.startsWith('/question/')?detail:feed});
      if(u.pathname.endsWith('.png')){
        const {cookie,referer}=await r.request().allHeaders();
        requests.push({url:u.href,method:r.request().method(),data:r.request().postData(),cookie,referer});
        const missing=['/404.png','/expired.png'].includes(u.pathname);
        return r.fulfill({path:'extension/icons/128.png',contentType:'image/png',status:missing?404:200,headers:{'access-control-allow-origin':'*'}});
      }
      await r.abort();
    });
    await ui.goto('chrome-extension://'+id+'/panel.html');
    await ctx.addCookies([{url:base,name:'test',value:'fixture'}]);
    await page.goto(base+'/question/42');
    const control='#answer777 .zj-export',menu='#zj-export-menu',open=()=>page.click(control);
    const save=async(format,suffix='')=>{
      await open();
      const [download]=await Promise.all([
        page.waitForEvent('download',{timeout:16000}),
        page.click(menu+' [data-format='+format+']')
      ]);
      const file=prefix+suffix+'.'+format;
      await download.saveAs(file);
      assert.equal(await download.failure(),null);
      assert.ok(download.suggestedFilename().endsWith('.'+format));
      assert.doesNotMatch(download.suggestedFilename(),/[\\/:*?"<>|]/);
      return fs.readFileSync(file);
    };
    await page.waitForSelector(control);
    assert.equal(await page.locator('.zj-export').count(),3);
    assert.equal(await page.locator('.Comments-container .zj-export,.RichText .zj-export,.zj-tools,.zj-tag').count(),0);
    await page.focus(control);await page.keyboard.press('Enter');
    assert.deepEqual(await page.locator(menu+' button').allTextContents(),['Markdown.md','PDF 文档.pdf','长图片.png']);
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.format),'pdf');
    await page.screenshot({path:prefix+'-menu.png'});
    await page.keyboard.press('Escape');
    await page.waitForSelector(menu,{state:'hidden'});
    assert.equal(await page.evaluate(()=>document.activeElement.className),'zj-export');
    const md=(await save('md')).toString('utf8');
    for(const text of ['# '+title,'林岚','编辑于 2026-12-09','https://www.zhihu.com/question/42/answer/777','**作者**',
      '[原始链接](<https://www.zhihu.com/question/42/answer/777?from=note>)','## 把长段落分成小节','1. 读一遍','    - 给图片','> 引用原话',
      '![书签图案](<https://pic1.zhimg.com/notes.png>)','$x^2+y^2$','\x60notes.md\x60','\x60\x60\x60js','  console.log(title);',
      '| 内容 | 保存方式 |','这里是最后一行。','普通文字'])assert.ok(md.includes(text),text+'\n'+md);
    assert.doesNotMatch(md,/第一位作者|只有摘要|邻居的评论|导出回答|复制代码|隐藏内容|javascript:|错误占位|正文内的按钮/);
    assert.equal(requests.filter(x=>x.url.endsWith('notes.png')).length,0);
    assert.equal(await page.locator('#answer777 .zj-export').count(),1);
    const pdf=await save('pdf');
    assert.ok(pdf.subarray(0,8).toString().startsWith('%PDF-1.'));
    assert.ok(pdf.toString('latin1').includes('/Count 2 '));
    assert.ok(pdf.toString('latin1').includes('/ToUnicode'));
    assert.ok(pdf.toString('latin1').includes('/URI (https://www.zhihu.com/question/42/answer/777?from=note)'));
    const png=await save('png');
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16),1600);
    assert.ok(png.readUInt32BE(20)>2000);
    assert.ok(requests.some(x=>x.url==='https://pic1.zhimg.com/notes.png'));
    await page.click('#answer888 .zj-export');
    const [missing]=await Promise.all([page.waitForEvent('download'),page.click(menu+' [data-format=png]')]);
    await missing.saveAs(prefix+'-missing.png');
    assert.match(await page.locator('#zj-notice').textContent(),/1 张配图/);
    assert.ok(requests.some(x=>x.url===base+'/fallback.png'));
    assert.ok(requests.every(x=>x.method==='GET'&&!x.data),JSON.stringify(requests));
    assert.ok(requests.filter(x=>!x.url.endsWith('/small.png')).every(x=>!x.cookie&&!x.referer),JSON.stringify(requests));
    await ui.click('[data-key=exportAnswer]');
    await page.waitForSelector('.zj-export',{state:'detached'});
    await ui.click('[data-key=exportAnswer]');
    await page.waitForSelector(control);
    await page.goto(base+'/');
    await page.waitForSelector(control);
    assert.equal(await page.locator('.zj-export').count(),1);
    assert.equal((await save('md','-feed')).toString().includes('仅导出当前回答。'),true);
    await page.evaluate(()=>{document.querySelector('.ContentItem-actions').outerHTML='<div class="ContentItem-actions"><button>分享</button></div>'});
    await page.waitForSelector('.ContentItem-actions .zj-export');
    assert.equal(await page.locator('.zj-export').count(),1);
    await open();
    await ui.click('[data-key=enabled]');
    await page.waitForSelector('.zj-export,#zj-export-menu',{state:'detached'});
    await ui.click('[data-key=enabled]');
    await page.waitForSelector(control);
    await page.evaluate(()=>document.querySelector('.zj-export').click());
    assert.equal(await page.locator(menu).count(),0);
    await page.evaluate(()=>{
      document.querySelector('.RichText').innerHTML='<h2>跨页测试</h2><p>'+
        Array.from({length:600},(_,i)=>String.fromCodePoint(0x4e00+i)).join('')+'</p>'+
        '<p>段落结尾。🙂</p>'.repeat(45);
    });
    const multi=await save('pdf','-multiple');
    assert.match(multi.toString('latin1'),/\/F2 \d+ 0 R/);
    await page.evaluate(()=>{
      document.querySelector('.RichText').innerHTML='<p>长图不能在中途被截断。</p>'.repeat(345)+'<p>最后一行。</p>';
    });
    await checkLongImage(await save('png','-long'));
    await page.evaluate(()=>{
      const rich=document.querySelector('#answer777 .RichContent');
      rich.querySelector('.RichText').textContent='只裁切高度，展开时文字不会变化。';
      rich.classList.add('is-collapsed');
      rich.insertAdjacentHTML('beforeend','<button class="ContentItem-expandButton">阅读全文</button>');
      rich.querySelector('.ContentItem-expandButton').onclick=function(){
        this.className='ContentItem-rightButton';
        this.textContent='收起';
        rich.classList.remove('is-collapsed');
      };
    });
    assert.match((await save('md','-unclipped')).toString(),/只裁切高度，展开时文字不会变化。/);
    await page.goto(base+'/question/42/answer/777');
    await page.waitForSelector(control);
    assert.equal(await page.locator('.zj-tag,.zj-tools').count(),0);
    await page.evaluate(()=>{
      const rich=document.querySelector('#answer777 .RichContent');
      rich.querySelector('.ContentItem-more').remove();
    });
    await open();await page.click(menu+' [data-format=md]');
    await page.waitForFunction(()=>document.querySelector('#zj-notice')?.textContent.includes('阅读全文'));
    assert.equal(downloads.length,8);
    assert.deepEqual(errors,[]);
    console.log('PASS answer export, expansion and replacement, Markdown, PDF, PNG, keyboard, settings and missing images');
  }finally{await ctx.close()}
};
