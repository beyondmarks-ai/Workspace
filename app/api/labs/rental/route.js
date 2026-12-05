import {sessionHeader} from '../../../../lib/auth-proxy.mjs';
export const dynamic='force-dynamic';
async function rental(req){
  const error=(message,status)=>Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
  const cookie=sessionHeader(req.headers.get('cookie')||'');
  if(!cookie)return error('Sign in to use Labs.',401);
  let body;
  if(req.method==='POST'){
    if(req.headers.get('origin')!==new URL(req.url).origin && req.headers.get('origin')!=='https://beyondmarks.ai')return error('Invalid origin.',403);
    if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return error('Use JSON.',415);
    const reader=req.body?.getReader();let length=0;const parts=[];
    while(reader){const chunk=await reader.read();if(chunk.done)break;length+=chunk.value.length;if(length>8192){await reader.cancel();return error('Request too large.',413);}parts.push(chunk.value);}
    body=Buffer.concat(parts).toString();
  }
  try{
    const reply=await fetch('https://codex-apim-617db5.azure-api.net/workspace-labs/rental',{method:req.method,headers:{Cookie:cookie,Origin:'https://beyondmarks.ai','Content-Type':'application/json'},body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000)});
    return Response.json(await reply.json(),{status:reply.status,headers:{'Cache-Control':'no-store'}});
  }catch{return error('Labs is temporarily unavailable.',503);}
}
export {rental as GET,rental as POST};
