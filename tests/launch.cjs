const {chromium}=require('playwright-core'),path=require('node:path');
module.exports=async function start(name,folder='extension'){
const ext=path.resolve(folder);
const executablePath = process.env[name.toUpperCase() + '_PATH'];
const browser = executablePath ? {executablePath} : {channel:name==='edge'?'msedge':'chrome'};
const ctx=await chromium.launchPersistentContext('',{...browser,headless:true,ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging','--no-first-run','--disable-background-networking','--disable-sync']});
try{
const cdp=await ctx.browser().newBrowserCDPSession();
const {id}=await cdp.send('Extensions.loadUnpacked',{path:ext});
console.log(name,id);
return {ctx,id};
}catch(e){await ctx.close();throw e}
}
