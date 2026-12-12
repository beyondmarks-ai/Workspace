const {markers,load,edit}=require('../store');
const {createHash}=require('node:crypto');
const {fail,validate,reserve,command,present}=require('../model');
module.exports=async(context,req)=>{
  try {
    const cookie=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('beyondmarks_session='));
    if(!cookie || cookie.length>1200) fail('Sign in to use Labs.',401);
    if(req.method==='POST' && req.headers.origin!=='https://beyondmarks.ai') fail('Invalid origin.',403);
    const verified=await fetch('https://dashboard.beyondmarks.ai/api/alter?models=none',{headers:{cookie},redirect:'error',signal:AbortSignal.timeout(12000)});
    if(verified.status===401) fail('Sign in to use Labs.',401);
    if(!verified.ok) fail('Account service unavailable.',503);
    const {user:identity}=await verified.json();
    const id=identity?.id;
    if(!/^[a-f0-9]{64}$/.test(id)) fail('Sign in to use Labs.',401);
    const rules=await import('../workspace-allowance.mjs');
    let user;
    if(req.method==='GET') user=rules.refreshAllowances((await load(id)).user);
    else {
      const data=req.body||{};
      if(data.action==='start'){
        if(identity.verified!==true) fail('Activate a Workspace plan to start a rental.',403);
        const config=validate(data);
        const rentalId=createHash('sha256').update(id+config.requestId).digest('hex').slice(0,32);
        const preview=(await load(id)).user;
        rules.refreshAllowances(preview);
        const replay=preview.labRental?.requestId===config.requestId;
        reserve(preview,config,rentalId,rules,Date.now());
        if(!replay){
          const response=await fetch('https://beyondmarks.ai/api/labs/availability?region='+config.region,{signal:AbortSignal.timeout(12000)});
          const slots=response.ok?(await response.json()).slots?.[config.plan]:null;
          if(!Number.isSafeInteger(slots))fail('Regional availability is temporarily unknown. Try again shortly.',503);
          if(slots<1)fail('This region is full. Wait for a slot or choose another region.',409);
        }
        const marker=markers.getBlockBlobClient(id+'/'+rentalId);
        // Write the recovery marker first so a crash after reserving credits cannot strand a wallet.
        const markerData=Buffer.from('1');
        await marker.uploadData(markerData);
        user=await edit(id,(u,w)=>reserve(u,config,rentalId,w,Date.now()));
      } else user=await edit(id,u=>command(u.labRental,data.action,data.id,Date.now()));
    }
    context.res={status:200,body:JSON.stringify(present(user)),headers:{'Content-Type':'application/json','Cache-Control':'no-store'}};
  }catch(e){context.res={status:e.status||503,body:JSON.stringify({error:e.status?e.message:'Labs is temporarily unavailable.'}),headers:{'Content-Type':'application/json','Cache-Control':'no-store'}};if(!e.status) context.log.error(e.code||e.name);}
};
