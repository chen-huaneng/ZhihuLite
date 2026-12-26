const start=require('./launch.cjs'), assert=require('node:assert/strict'),fs=require('node:fs');
const body=`<style>body{margin:0}main{width:660px;margin:auto}.long{min-height:420px}.is-collapsed{height:60px}</style>
<h1>测试问题</h1><main class="Question-mainColumn"><div class="List QuestionAnswers-answers"></div></main>
<script>
window.retracts={};
function make(id,collapsed=false,mode='new',short=false){
 const n=document.createElement('div');n.className='List-item';n.id='row'+id;
 n.innerHTML='<div class="ContentItem AnswerItem" data-zop=\\'PLACE\\'><div class="RichContent"></div></div>'.replace('PLACE',JSON.stringify({itemId:String(id),type:'answer'}));
 function render(fold){
 const r=n.querySelector('.RichContent');
 r.className='RichContent'+(fold?' is-collapsed RichContent--unescapable':'');
 r.innerHTML='<div class="RichContent-inner'+(!fold&&!short?' long':'')+'">正文</div><div class="ContentItem-actions Sticky"><button class="ContentItem-rightButton '+(fold?'ContentItem-expandButton':'')+'"><span>'+(fold?'阅读全文':'收起')+'​</span></button></div>';
 if(!fold){r.querySelector('button').setAttribute('data-zop-retract-question','true');r.insertAdjacentHTML('beforeend','<div class="ContentItem-time"><a href="/question/1/answer/'+id+'">昨天</a></div>')}
 r.querySelector('button').onclick=()=>{
   if(!fold){retracts[id]=(retracts[id]||0)+1;render(true)}
   else if(mode==='new')n.replaceWith(make(id,false,'same'));
   else render(false);
 };
 }
 render(collapsed);return n
}
document.querySelector('.List').append(make(1001),make(1002,true),make(1003,false,'same'),make(1006,false,'same',true));
</script>`;
async function run(name){
const {ctx,id}=await start(name,'extension');
try{
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(4200);
 await ctx.route('**/*',r=>r.fulfill({contentType:'text/html;charset=utf-8',body}));
 await p.goto('https://www.zhihu.com/question/1');
 const state=()=>p.evaluate(()=>({tools:document.querySelectorAll('.zj-tools').length,tags:document.querySelectorAll('.zj-tag').length,retracts,open:[...document.querySelectorAll('.List-item')].map(x=>!x.querySelector('.is-collapsed'))}));
 await p.waitForSelector('#row1001 .is-collapsed');
 const initial=await state();
 for(const k of [1001,1002,1003])await p.click('#row'+k+' .ContentItem-expandButton span');
 await p.waitForTimeout(1050); const after=await state();
 console.log(name,{initial,after});

 assert.deepEqual(initial,{tools:0,tags:0,retracts:{1001:1,1003:1},open:[false,false,false,true]});
 assert.deepEqual(after,{...initial,open:[true,true,true,true]});
 await p.evaluate(()=>scrollTo(0,0));
 await p.mouse.click(100,90);
 await p.waitForSelector('#row1001 .is-collapsed');
 await p.focus('#row1001 button');await p.keyboard.press('Enter');
 await p.evaluate(()=>document.querySelector('.List').append(make(1004)));
 await p.waitForSelector('#row1004 .is-collapsed');
 assert.deepEqual((await state()).open,[true,true,true,true,false]);
 await p.evaluate(()=>history.pushState({},'','/question/1/answer/1001'));
 await p.evaluate(()=>document.querySelector('.List').append(make(1005)));
 await p.waitForTimeout(200);
 assert.deepEqual(await state(),{...initial,open:[true,true,true,true,false,true],retracts:{1001:2,1003:1,1004:1}});
 await p.evaluate(()=>history.pushState({},'','/'));
 await p.waitForSelector('.zj-tools');
 await p.evaluate(()=>history.pushState({},'','/question/1'));
 await p.waitForSelector('.zj-tools',{state:'detached'});
 assert.equal((await state()).tags,0);
 assert.deepEqual(errors,[]);
 console.log('PASS DOM replacement, native controls, keyboard, margin, incremental, navigation');
}finally{await ctx.close()}
}
module.exports=run;
