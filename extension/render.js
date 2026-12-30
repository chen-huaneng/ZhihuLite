// Lay out text once in CSS pixels. PNG uses a continuous sheet, PDF starts
// new pages between lines and keeps illustrations inside the page margins.
ZJ.renderAnswer=(()=>{
'use strict';
const width=800,height=Math.round(width*Math.SQRT2),margin=60,inner=width-2*margin;
const ink='#1c2b40',muted='#5d7088',blue='#1664c4',pale='#f2f6fb',rule='#dae3ee';
const family='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
const words=new Intl.Segmenter('zh-CN',{granularity:'word'});
const letters=new Intl.Segmenter('zh-CN',{granularity:'grapheme'});
function font(size,run){
  return (run.italic?'italic ':'')+(run.bold?'bold ':'')+size+'px '+(run.code?'Consolas,monospace':family);
}
function wrap(ctx,runs,available,size,style={}){
  const lines=[];
  let x=0,line=[];
  function end(){lines.push(line);x=0;line=[]}
  for(const run of runs){
    const face={...style,...run};
    ctx.font=font(size,face);
    function append(text,split=true){
      if(text==='\n'){end();return}
      if(!x&&!face.code&&!text.trim())return;
      const w=ctx.measureText(text).width;
      if(w>available&&split){
        for(const part of letters.segment(text))append(part.segment,false);
        return;
      }
      if(x&&x+w>available){
        end();
        if(!face.code&&!text.trim())return;
      }
      const last=line.at(-1);
      if(last?.face===face){last.text+=text;last.w+=w}
      else line.push({face,font:ctx.font,size,text,x,w,href:run.href,
        color:run.href?blue:face.code?'#284879':face.color||ink});
      x+=w;
    }
    let pending='';
    for(const {segment} of words.segment(run.text.replace(/\t/g,'    '))){
      // Avoid orphan punctuation at the start of a new line.
      if(pending&&pending!=='\n'&&/^[，。；！？、：）】」》”.,;:!?]$/.test(segment)){pending+=segment;continue}
      if(pending)append(pending);
      pending=segment;
    }
    if(pending)append(pending);
  }
  if(line.length)end();
  return lines;
}
function layout(doc,images,paged){
  const ctx=document.createElement('canvas').getContext('2d');
  const pages=[];
  let page,y;
  const top=52,bottom=paged?height-86:Infinity;
  function start(){
    y=top;
    page={items:[],width,height};
    pages.push(page);
  }
  const box=(x,y,w,h,color)=>page.items.push({x,y,w,h,color});
  const label=(text,x,y,size,color=ink,bold=false,href='')=>{
    ctx.font=font(size,{bold});
    page.items.push({text,x,y,size,color,href,font:ctx.font,w:ctx.measureText(text).width});
  };
  function space(h){if(y>top&&y+h>bottom)start()}
  function paragraph(runs,{size=19,lead=34,after=14,bold=false,color,keep=0,marker,depth,quote,pre}={}){
    const left=margin+(quote?22:0)+(pre?16:0)+Math.min(depth||0,6)*32;
    const lines=wrap(ctx,runs,width-margin-left-(pre?16:0),size,{bold,color});
    if(!lines.length)return;
    space(Math.min(lines.length,2)*lead+keep);
    for(const [idx,line] of lines.entries()){
      space(lead*(lines.length-idx===2?2:1));
      if(pre)box(left-16,y,width-margin-left+16,lead,pale);
      if(quote)box(margin,y,4,lead,'#b3cbe7');
      const baseline=y+(lead+size*.72)/2;
      if(!idx&&marker)label(marker==='-'?'•':marker,left-29,baseline,size,blue);
      for(const part of line){
        const x=left+part.x;
        if(part.face.code&&!pre)box(x,y+3,part.w,lead-6,pale);
        page.items.push({...part,x,y:baseline});
        if(part.face.strike)box(x,baseline-size*.36,part.w,1.2,part.color);
      }
      y+=lead;
    }
    y+=after;
  }
  function table(rows){
    // Very wide tables wrap as labeled values instead of tiny columns.
    const count=Math.max(...rows.map(row=>row.length));
    if(count>6){
      for(const row of rows)paragraph([{text:row.join('  |  ')}],{size:16,lead:28,after:6});
      return;
    }
    const cell=inner/count,lead=28;
    rows.forEach((row,i)=>{
      const cells=row.map(text=>wrap(ctx,[{text}],cell-20,16,{bold:i===0}));
      const n=Math.max(1,...cells.map(c=>c.length));
      if(n*lead+8<=bottom-top)space(n*lead+8);
      for(let k=0;k<n;k++){
        space(lead+8);
        if(!i||i%2===0)box(margin,y,inner,lead+8,pale);
        for(const [j,lines] of cells.entries()){
          for(const part of lines[k]||[])page.items.push({...part,x:margin+j*cell+10+part.x,y:y+24});
        }
        y+=lead+8;
      }
      box(margin,y-1,inner,1,rule);
    });
    y+=16;
  }
  start();
  box(margin,y+1,4,18,blue);
  label('知乎回答',margin+13,y+16,15,blue,true,doc.url);
  y+=37;
  paragraph([{text:doc.title}],{size:30,lead:45,after:11,bold:true,keep:75});
  const by=[doc.author,doc.date].filter(Boolean).join('   ·   ');
  if(by)paragraph([{text:by}],{size:16,lead:27,after:2,color:muted});
  paragraph([{text:doc.url,href:doc.url}],{size:14,lead:24,after:20});
  box(margin,y,inner,1,rule);
  y+=23;
  for(const b of doc.blocks){
    if(b.rule){space(27);box(margin,y+5,inner,1,rule);y+=27;continue}
    if(b.table){table(b.table);continue}
    if(b.image){
      const img=images.get(b.src);
      if(!img){
        paragraph([{text:'配图未载入 · '+b.alt,href:b.src.startsWith('http')?b.src:''}],{size:16,lead:30,quote:true,color:muted});
        continue;
      }
      const scale=Math.min(inner/img.width,(bottom-top)/img.height,1);
      const w=img.width*scale,h=img.height*scale;
      space(h);
      page.items.push({img,x:(width-w)/2,y,w,h});
      y+=h+16;
      continue;
    }
    const style={...b};
    if(b.heading){
      style.size=b.heading===2?24:21;
      Object.assign(style,{bold:true,lead:style.size+15,after:8,keep:38});
      if(y>top)y+=6;
    }else if(b.pre)Object.assign(style,{size:16,lead:29});
    else if(b.caption)Object.assign(style,{size:15,lead:25,color:muted});
    else if(b.marker)style.after=5;
    if(b.quote)style.color=muted;
    paragraph(b.runs,style);
  }
  if(!paged)page.height=Math.ceil(y+36);
  else for(const [i,p] of pages.entries()){
    page=p;
    box(margin,height-61,inner,1,rule);
    label('知乎回答',margin,height-32,13,muted,false,doc.url);
    label((i+1)+' / '+pages.length,width-margin-54,height-32,13,muted);
  }
  return pages;
}
function draw(page,scale,offset=0,rows=Math.ceil(page.height*scale)){
  const canvas=document.createElement('canvas');
  canvas.width=page.width*scale;canvas.height=rows;
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,rows);
  ctx.translate(0,-offset);ctx.scale(scale,scale);
  ctx.imageSmoothingQuality='high';
  for(const item of page.items){
    const {x,y,w,h,size,img,text,font,color}=item;
    if((y+(h||size))*scale<offset||(y-(size||0)*1.5)*scale>offset+rows)continue;
    if(img){ctx.drawImage(img,x,y,w,h);continue}
    ctx.fillStyle=color;
    if(text){ctx.font=font;ctx.fillText(text,x,y)}
    else ctx.fillRect(x,y,w,h);
  }
  return canvas;
}
function encode(canvas,mime){
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    canvas.width=canvas.height=0;
    if(blob)resolve(blob);else reject(Error('Canvas encoding failed'));
  },mime,.95));
}
// A single very tall canvas exceeds Chromium's dimension or memory limit.
// Stream PNG rows from small bands, keeping the result a single image.
async function longPNG(page){
  const w=page.width*2,h=page.height*2,band=512;
  const u32=n=>new Uint8Array([n>>>24,n>>>16,n>>>8,n]);
  const crcTable=Uint32Array.from({length:256},(_,i)=>{
    for(let k=0;k<8;k++)i=(i>>>1)^((i&1)?0xedb88320:0);
    return i;
  });
  function chunk(name,data){
    const type=new TextEncoder().encode(name);
    let crc=0xffffffff;
    for(const bytes of [type,data]){
      for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8);
    }
    return new Blob([u32(data.length),type,data,u32(crc^0xffffffff)]);
  }
  const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),
    chunk('IHDR',new Uint8Array([...u32(w),...u32(h),8,6,0,0,0]))];
  let at=0;
  const rows=new ReadableStream({
    pull(controller){
      if(at>=h){controller.close();return}
      const count=Math.min(band,h-at),canvas=draw(page,2,at,count);
      const pixels=canvas.getContext('2d').getImageData(0,0,w,count).data;
      canvas.width=canvas.height=0;
      // Each scanline starts with PNG filter byte 0 (None).
      const stride=w*4,bytes=new Uint8Array(count*(stride+1));
      for(let i=0;i<count;i++)bytes.set(pixels.subarray(i*stride,(i+1)*stride),i*(stride+1)+1);
      controller.enqueue(bytes);
      at+=count;
    }
  });
  const reader=rows.pipeThrough(new CompressionStream('deflate')).getReader();
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    parts.push(chunk('IDAT',value));
  }
  parts.push(chunk('IEND',new Uint8Array()));
  return new Blob(parts,{type:'image/png'});
}
async function loadImage(src){
  if(!src)return;
  const url=new URL(src);
  // Do not request arbitrary third-party URLs present in user-supplied HTML.
  if(url.protocol!=='data:'&&url.origin!==location.origin&&
     !(url.protocol==='https:'&&/(^|\.)zhimg\.com$/i.test(url.hostname)&&!url.port))return;
  try{
    const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!res.ok)return;
    const blob=await res.blob();
    if(!blob.type.startsWith('image/')||blob.size>24*1024*1024)return;
    const image=await createImageBitmap(blob);
    if(image.width<=1||image.height<=1){image.close();return}
    if(image.width<=inner*2)return image;
    try{
      return await createImageBitmap(image,{resizeWidth:inner*2,resizeQuality:'high'});
    }finally{image.close()}
  }catch{return}
}
return async function renderAnswer(doc,format){
  const pictures=doc.blocks.filter(b=>b.image),images=new Map();
  const pending=[...new Map(pictures.map(b=>[b.src,b.sources]))];
  async function load(){
    while(pending.length){
      const [src,sources]=pending.shift();
      // The full-size link may have expired while the displayed size works.
      for(const url of sources){
        const image=await loadImage(url);
        if(image){images.set(src,image);break}
      }
    }
  }
  try{
    await Promise.all(Array.from({length:Math.min(pending.length,4)},load));
    const pages=layout(doc,images,format==='pdf');
    const blob=format==='pdf'?await ZJ.answerPDF(pages,p=>encode(draw(p,2),'image/jpeg')):
      pages[0].height>6000?await longPNG(pages[0]):await encode(draw(pages[0],2),'image/png');
    return {blob,missing:pictures.filter(p=>!images.get(p.src)).length};
  }finally{
    for(const img of images.values())img?.close();
  }
};
})();
