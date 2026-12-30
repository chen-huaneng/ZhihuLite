'use strict';
globalThis.ZJ = (() => {
  const nav = {
    follow:'关注', recommend:'推荐', hot:'热榜', column:'专栏', ring:'圈子', works:'AI Works', story:'故事',
    search:'搜索框', ai:'直答', compose:'创作按钮', notice:'消息', chat:'私信', create:'创作中心',
    write:'发布区', library:'记录入口', home:'首页', video:'视频', pin:'想法',
    learn:'知学堂', member:'会员', discover:'发现', explore:'探索', answer:'等你来答', ask:'提问'
  };
  const side = {creator:'创作中心', hotSearch:'大家都在搜', followCard:'推荐关注',
    stories:'盐言作者平台', consultation:'付费咨询', related:'相关问题', topics:'热门话题',
    author:'关于作者', shortcuts:'快捷入口', mine:'我的收藏等', footer:'页脚信息'};
  const defaults = {enabled:true, tags:true, actions:true, ads:true, quiet:true,
    margins:true, fold:true, exportAnswer:true, cache:true, limit:100, history:true,
    noPaid:true, noBook:true, noRing:true,
    hiddenNav:[], hiddenSide:['creator','footer'], hideSide:false, contentWidth:0};
  const widthRange={min:600,max:1600,step:10};
  const validWidth=value=>Number.isInteger(value)&&value>=widthRange.min&&value<=widthRange.max&&value%widthRange.step===0;
  const kinds = {question:'问题',answer:'回答',article:'文章',video:'视频',pin:'想法',column:'专栏',live:'直播',other:'其他'};
  const bins = {cache:'推荐缓存', history:'浏览历史', blocked:'不感兴趣'};
  function parse(raw) {
    if(!raw) return null;
    try {
      const u = new URL(raw,'https://www.zhihu.com/');
      if(!['www.zhihu.com','zhihu.com','zhuanlan.zhihu.com'].includes(u.hostname)
        || !['https:','http:'].includes(u.protocol) || u.port) return null;
      const main='https://www.zhihu.com';
      const q=u.pathname.match(/^\/question\/(\d+)(?:\/answer\/(\d+))?\/?$/);
      if(q) {
        const question=main+'/question/'+q[1];
        return {type:q[2]?'answer':'question',url:question+(q[2]?'/answer/'+q[2]:''),question};
      }
      const m=u.pathname.match(/^\/(p|zvideo|video|pin|column|live|market\/live)\/([a-zA-Z\d_-]+)\/?$/);
      if(!m) return null;
      const type={p:'article',zvideo:'video',video:'video',pin:'pin',column:'column',live:'live','market/live':'live'}[m[1]];
      return {type,url:(type==='article'?'https://zhuanlan.zhihu.com':main)+'/'+m[1]+'/'+m[2]};
    } catch {return null;}
  }
  const clean=s=>String(s||'').replace(/[\u200b-\u200f\u2060\ufeff]/g,'').replace(/\s+/g,' ').trim().slice(0,180);
  const send=async msg=>{
    const result=await chrome.runtime.sendMessage(msg);
    if(!result?.ok) throw Error(result?.error||'操作失败');
  };
  return {nav,side,defaults,widthRange,validWidth,kinds,bins,parse,clean,send};
})();
