type GmailPart={
 mimeType?:string;filename?:string;headers?:{name:string;value:string}[];parts?:GmailPart[];
 body?:{data?:string;attachmentId?:string;size?:number};
};
export type GmailMessage={id:string;threadId?:string;payload?:GmailPart;snippet?:string;internalDate?:string};
export function messageHeader(message:GmailMessage,name:string){
 return message.payload?.headers?.find(header=>header.name.toLowerCase()===name.toLowerCase())?.value||'';
}

const entities:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',zwnj:'\u200c',zwj:'\u200d',lrm:'\u200e',rlm:'\u200f',mdash:'—',ndash:'–',hellip:'…'};
function htmlText(html:string){
 return html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(head|style|script)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
  .replace(/<\/?(?:br|p|div|li|tr|blockquote|h[1-6])\b[^>]*>/gi,'\n')
  .replace(/<[^>]*>/g,'').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(entity,value:string)=>{
   if(value[0]!=='#')return Object.hasOwn(entities,value)?entities[value]:entity;
   const code=value[1]?.toLowerCase()==='x'?parseInt(value.slice(2),16):Number(value.slice(1));
   return code>0&&code<=0x10ffff?String.fromCodePoint(code):entity;
  }).replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n');
}

function bodyParts(part?:GmailPart):GmailPart[]{
 if(!part||part.filename||part.headers?.some(h=>h.name.toLowerCase()==='content-disposition'&&/^attachment\b/i.test(h.value)))return [];
 if(part.mimeType==='text/plain'||part.mimeType==='text/html')return [part];
 const groups=(part.parts||[]).map(bodyParts).filter(group=>group.length);
 if(part.mimeType==='multipart/alternative')return groups.find(group=>group.some(p=>p.mimeType==='text/plain'))||groups[0]||[];
 return groups.flat();
}

function decodeBody(part:GmailPart,data:string){
 const charset=part.headers?.find(h=>h.name.toLowerCase()==='content-type')?.value.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1];
 let decoder:TextDecoder;
 try{decoder=new TextDecoder(charset||'utf-8')}catch{decoder=new TextDecoder()}
 const text=decoder.decode(Buffer.from(data,'base64url'));
 return part.mimeType==='text/html'?htmlText(text):text;
}

export async function fullGmailBody(message:GmailMessage,loadPart:(id:string)=>Promise<string>){
 const result=[];
 for(const part of bodyParts(message.payload)){
  const body=part.body;
  if(!body)continue;
  const data=body.data??(body.attachmentId?await loadPart(body.attachmentId):'');
  if(data)result.push(decodeBody(part,data));
 }
 return result.join('\n\n').trim();
}
