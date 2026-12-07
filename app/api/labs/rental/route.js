import {authCookie,getAccount,sessionHeader} from '../../../../lib/auth-proxy.mjs';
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
    let requested;
    try { requested=JSON.parse(body); } catch { return error('Invalid rental request.',400); }
    if(requested?.action==='start'){
      try {
        const account=await getAccount(cookie.slice(authCookie.length+1));
        if(!account)return error('Sign in to use Labs.',401);
        if(!account.academyAccess)return error('Activate a Workspace plan to start a rental.',403);
      } catch { return error('Account service is temporarily unavailable.',503); }
    }
  }
  try{
    const reply=await fetch('https://codex-apim-617db5.azure-api.net/workspace-labs/rental',{method:req.method,headers:{Cookie:cookie,Origin:'https://beyondmarks.ai','Content-Type':'application/json'},body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000)});
    return Response.json(await reply.json(),{status:reply.status,headers:{'Cache-Control':'no-store'}});
  }catch{return error('Labs is temporarily unavailable.',503);}
}
export {rental as GET,rental as POST};
