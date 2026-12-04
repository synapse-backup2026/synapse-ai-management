import {researcherIdentity} from '../../../../lib/researcher-access';
import {researcherResultFile} from '../../../../lib/researcher-cases';
import {privateUploadGet} from '../../../../lib/ticket-private-storage';

export async function GET(req:Request){
 const user=await researcherIdentity();
 if(!user)return new Response(null,{status:401});
 const query=new URL(req.url).searchParams;
 const project=query.get('project'),id=query.get('file');
 if(!project||!id||project.length>180||id.length>180)return new Response(null,{status:400});
 const invoice=query.get('kind')==='invoice';
 const file=await researcherResultFile(user.id,project,id,invoice);
 if(!file)return new Response(null,{status:404});
 const content=await privateUploadGet(file.object_key);
 if(!content)return new Response(null,{status:404});
 return new Response(new Uint8Array(content),{headers:{
  'Content-Type':invoice?'application/pdf':'application/octet-stream',
  'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(file.file_name),
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
 }});
}
