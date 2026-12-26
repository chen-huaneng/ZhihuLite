const start=require('./launch.cjs'),assert=require('node:assert/strict');
const fixtures={
  '/':['Topstory-container','Topstory-mainColumn','generated'],
  '/search?q=x':['Search-container','SearchMain','generated'],
  '/question/1':['Question-main','Question-mainColumn','Question-sideColumn'],
  '/question/1/answer/2':['Question-main','Question-mainColumn','Question-sideColumn']
};
function fixture(path){
  const row=fixtures[path];
  const header=path.startsWith('/question/')?`
    <div class="QuestionHeader">
      <div class="QuestionHeader-content">
        <div class="QuestionHeader-main">
          <h1 class="QuestionHeader-title">如何在大屏幕上舒适地阅读长篇回答？</h1>
          <div class="QuestionHeader-detail">这里是问题描述。</div>
        </div>
        <div class="QuestionHeader-side">关注者　被浏览</div>
      </div>
      <div class="QuestionHeader-footer-inner"><button>关注问题</button></div>
    </div>`:'';
  // Logged-in question pages wrap the main column inside a flex item.
  const nested=path.startsWith('/question/')&&path.includes('?nested');
  const styles=`<!doctype html><style>
    body{margin:0}
    .QuestionHeader-content,.QuestionHeader-footer-inner{display:flex;width:min(1340px,100%);margin:auto}
    .QuestionHeader-main{width:75%}
    .QuestionHeader-side{margin-left:auto;width:25%}
    .row{width:1000px;max-width:1000px;display:flex;gap:10px;margin:auto}
    .column,.Post-Main,.Post-RichText{width:694px;max-width:694px;min-width:694px}
    #side{width:296px}
    .QuestionPage{--container-width:1000px;--container-padding:16px}
    .outer{display:flex;gap:10px;margin:auto;box-sizing:border-box;
      width:calc(var(--container-width) + var(--container-padding) * 2);padding:0 var(--container-padding)}
    .inner{flex:1;min-width:0;width:694px}
    .List-item{padding:0 20px}
  </style>`;
  if(nested)return styles+`<main><div class="QuestionPage">${header}
    <div class="outer">
      <div class="inner"><div class="column Question-mainColumn" id="text"><div>
        <div class="QuestionAnswers-answers"><div class="Card AnswersNavWrapper">
          <div class="ListShortcut"><div class="List"><div class="List-item">
            <div class="AnswerItem"><div class="RichText">回答正文</div></div>
          </div></div></div>
        </div></div>
      </div></div></div>
      <div id="side" class="Question-sideColumn">相关推荐</div>
    </div></div></main>`;
  return styles+header+(row?
    `<main><div class="row ${row[0]}"><div class="column ${row[1]}" id="text">正文</div>
    <div id="side" class="${row[2]}"><div class="Card">相关推荐</div></div></div></main>`:
    '<article class="Post-Main"><div class="Post-RichText" id="text">正文</div></article>');
}
module.exports=async function run(name){
  const {ctx,id}=await start(name);
  try{
    ctx.setDefaultTimeout(4000);
    await ctx.route('https://**.zhihu.com/**',route=>{
      const url=new URL(route.request().url());
      return route.fulfill({contentType:'text/html;charset=utf-8',body:fixture(url.pathname+url.search)});
    });
    const ui=await ctx.newPage(),page=await ctx.newPage();
    const size=width=>page.setViewportSize({width,height:800});
    const check=async(width,center=true)=>{
      await page.waitForFunction(w=>document.querySelector('#text').offsetWidth===w,width);
      const rect=await page.locator('#text').boundingBox();
      if(center)assert.equal(rect.x*2+rect.width,page.viewportSize().width);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    };
    const home='https://www.zhihu.com';
    await ui.setViewportSize({width:396,height:588});
    await ui.goto('chrome-extension://'+id+'/panel.html');
    await ui.click('[data-view=layout]');
    await size(1600);
    await page.goto(home+'/');
    await page.waitForSelector('html[data-zj-quiet]');
    await check(694,false);
    await ui.click('[data-key=hideSide]');
    await page.waitForSelector('html[data-zj-side]');
    await check(694);
    const slider=ui.locator('#contentWidth');
    const track=await slider.boundingBox();
    const y=track.y+track.height/2;
    await ui.mouse.move(track.x+track.width/2,y);
    await ui.mouse.down();
    await ui.mouse.move(track.x+track.width-1,y,{steps:10});
    await check(1568);
    await ui.mouse.move(track.x+1,y,{steps:10});
    await ui.mouse.up();
    await check(600);
    await slider.fill('1100');
    await check(1100);
    await slider.press('ArrowRight');
    await check(1110);
    await ui.reload();
    await ui.click('[data-view=layout]');
    assert.equal(await slider.inputValue(),'1110');
    await ui.screenshot({path:'test-results/'+name+'-width.png',animations:'disabled'});
    for(const path of Object.keys(fixtures)){
      await page.goto(home+path);
      await check(1110);
      await ui.click('[data-key=hideSide]');
      await page.waitForSelector('#side');
      await check(1110,false);
      await size(1200);
      await check(862,false);
      const side=await page.locator('#side').boundingBox();
      assert.equal(side.width,296);
      assert.equal(side.x,888);
      await ui.click('[data-key=hideSide]');
      await check(1110);
      await size(900);
      await check(868);
      await size(1600);
    }
    // The title, description, statistics and actions must keep their native layout.
    await size(2560);
    for(const path of ['/question/1?nested','/question/1/answer/2?nested','/question/1','/question/1/answer/2']){
      await page.goto(home+path);
      await check(1110);
      await ui.click('#resetWidth');
      await check(694);
      const headerLayout=()=>page.locator('.QuestionHeader-title,.QuestionHeader-detail,.QuestionHeader-side,.QuestionHeader-footer-inner button')
        .evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
      const original=await headerLayout();
      assert.equal(original.length,4);
      await ui.click('[data-key=hideSide]');
      await page.waitForSelector('#side');
      await check(694,false);
      assert.equal((await page.locator('#text').boundingBox()).x,780);
      await ui.click('[data-key=hideSide]');
      await page.waitForSelector('#side',{state:'hidden'});
      await check(694);
      assert.deepEqual(await headerLayout(),original);
      for(const width of [1000,1010,1200,1400,1600,600,1110]){
        await slider.fill(String(width));
        await check(width);
        if(path.includes('?nested')){
          assert.equal((await page.locator('.AnswersNavWrapper').boundingBox()).width,width);
          assert.equal((await page.locator('.RichText').boundingBox()).width,width-40);
        }
        assert.deepEqual(await headerLayout(),original,'question header shifted at '+width+'px on '+path);
      }
      if(path.includes('?nested')){
        await ui.click('[data-key=hideSide]');
        await page.waitForSelector('#side');
        await check(1110,false);
        await size(1200);
        await check(862,false);
        assert.equal((await page.locator('#side').boundingBox()).width,296);
        await ui.click('[data-key=hideSide]');
        await check(1110);
        await size(900);
        await check(868);
        await size(2560);
      }
    }
    await page.goto('https://zhuanlan.zhihu.com/p/3');
    await check(1110);
    await ui.click('[data-key=enabled]');
    await check(694,false);
    await ui.click('[data-key=enabled]');
    await check(1110);
    for(const value of [590,1601,610.5,'1000']){
      const result=await ui.evaluate(value=>chrome.runtime.sendMessage({op:'set',key:'contentWidth',value}),value);
      assert.equal(result.ok,false);
    }
    await ui.click('#resetWidth');
    await check(694,false);
    await page.reload();
    await page.waitForSelector('html[data-zj-quiet]');
    await check(694,false);
    assert.equal(await ui.locator('#widthValue').textContent(),'知乎默认');
    console.log('PASS content width, sidebar, resize, persistence, pause and reset');
  }finally{await ctx.close()}
};
