// Small, self-contained PDF writer for the answer renderer. Page images
// preserve the reader's local CJK fonts. A matching Unicode text layer and
// link annotations keep the PDF searchable, selectable and navigable.
ZJ.answerPDF=async function answerPDF(pages,render){
'use strict';
const objects=[];
function put(content){
  objects.push(new Blob([content]));
  return objects.length+' 0 R';
}
function stream(data,dict=''){
  const body=new Blob([data]);
  return put(new Blob(['<< '+dict+' /Length '+body.size+' >>\nstream\n',body,'\nendstream']));
}
const num=n=>Number(n.toFixed(3));
const byte=i=>i.toString(16).padStart(2,'0');
const utf16=s=>s.split('').map(ch=>ch.charCodeAt(0).toString(16).padStart(4,'0')).join('');
const tree=put(''),catalog=put('<< /Type /Catalog /Pages '+tree+' >>');
// PDFium drops isolated characters when the selectable box has zero height.
const blank=stream('1000 0 0 -200 1000 800 d1');

// Label each character with a one-byte Type 3 code. All glyphs are blank:
// the visible shape has already been painted in the page image.
function textFont(chars){
  const names=chars.map((c,i)=>'/c'+i);
  const map=['/CIDInit /ProcSet findresource begin','12 dict begin','begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /ZJUnicode def','/CMapType 2 def','1 begincodespacerange','<00> <ff>','endcodespacerange'];
  for(let start=0;start<chars.length;start+=100){
    const group=chars.slice(start,start+100);
    map.push(group.length+' beginbfchar',...group.map((c,i)=>'<'+byte(start+i)+'> <'+utf16(c)+'>'),'endbfchar');
  }
  map.push('endcmap','CMapName currentdict /CMap defineresource pop','end','end');
  const unicode=stream(map.join('\n'));
  return put('<< /Type /Font /Subtype /Type3 /FontBBox [0 -200 1000 800] /FontMatrix [0.001 0 0 0.001 0 0] '+
    '/FirstChar 0 /LastChar '+(chars.length-1)+' /Widths ['+'1000 '.repeat(chars.length)+'] '+
    '/CharProcs << '+names.map(n=>n+' '+blank).join(' ')+' >> /Resources << >> '+
    '/Encoding << /Type /Encoding /Differences [0 '+names.join(' ')+'] >> /ToUnicode '+unicode+' >>');
}
const kids=[];
for(const page of pages){
  const image=stream(await render(page),'/Type /XObject /Subtype /Image /Filter /DCTDecode /ColorSpace /DeviceRGB '+
    '/BitsPerComponent 8 /Width '+page.width*2+' /Height '+page.height*2);
  const sx=595.28/page.width,sy=841.89/page.height;
  const cmds=['q 595.28 0 0 841.89 0 0 cm /Sheet Do Q','BT 3 Tr'];
  const fonts=[],links=[];
  let codes=new Map();
  function flushFont(){
    if(!codes.size)return;
    fonts.push('/F'+fonts.length+' '+textFont([...codes.keys()]));
    codes=new Map();
  }
  for(const {text,x,y,w,size,href} of page.items){
    if(!text||!w)continue;
    const chars=Array.from(text),step=w/chars.length;
    let start=0;
    while(start<chars.length){
      let end=start,hex='';
      while(end<chars.length){
        const ch=chars[end];
        if(!codes.has(ch)){
          if(codes.size===256)break;
          codes.set(ch,codes.size);
        }
        hex+=byte(codes.get(ch));
        end++;
      }
      if(hex){
        const matrix=[step*sx,0,0,size*sy,(x+start*step)*sx,841.89-y*sy].map(num).join(' ');
        cmds.push('/F'+fonts.length+' 1 Tf '+matrix+' Tm <'+hex+'> Tj');
      }
      if(end<chars.length)flushFont();
      start=end;
    }
    if(href&&/^https?:\/\//.test(href)){
      const rect=[x*sx,841.89-(y+size*.25)*sy,(x+w)*sx,841.89-(y-size)*sy].map(num).join(' ');
      links.push(put('<< /Type /Annot /Subtype /Link /Rect ['+rect+'] /Border [0 0 0] '+
        '/A << /S /URI /URI ('+href.replace(/[\\()]/g,'\\$&')+') >> >>'));
    }
  }
  flushFont();
  cmds.push('ET');
  const body=stream(cmds.join('\n'));
  kids.push(put('<< /Type /Page /Parent '+tree+' /MediaBox [0 0 595.28 841.89] /Resources << '+
    '/XObject << /Sheet '+image+' >> /Font << '+fonts.join(' ')+' >> >> /Contents '+body+
    ' /Annots ['+links.join(' ')+'] >>'));
}
objects[0]=new Blob(['<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+kids.length+' >>']);
const parts=[new Blob(['%PDF-1.7\n%âãÏÓ\n'])];
const xref=['xref','0 '+(objects.length+1),'0000000000 65535 f '];
let offset=parts[0].size;
objects.forEach((object,i)=>{
  xref.push(String(offset).padStart(10,'0')+' 00000 n ');
  const part=new Blob([(i+1)+' 0 obj\n',object,'\nendobj\n']);
  parts.push(part);offset+=part.size;
});
parts.push(xref.join('\n')+'\ntrailer\n<< /Size '+(objects.length+1)+' /Root '+catalog+' >>\nstartxref\n'+offset+'\n%%EOF\n');
return new Blob(parts,{type:'application/pdf'});
};
