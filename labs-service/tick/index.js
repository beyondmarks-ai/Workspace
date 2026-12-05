const {markers,edit,load}=require('../store');
const {arm,types,template,cleanup}=require('../azure');
const {settle,halt}=require('../model');
const net=require('node:net');
function sshReady(ip){
  if(net.isIP(ip)!==4)return false;
  return new Promise(resolve=>{
    const socket=net.connect({host:ip,port:22});
    const done=value=>{socket.destroy();resolve(value);};
    socket.setTimeout(3500,()=>done(false));
    socket.once('data',data=>done(data.toString('ascii').startsWith('SSH-')));
    socket.once('error',()=>done(false));
    socket.once('close',()=>resolve(false));
  });
}
async function reconcile(blob){
  const [uid,id]=blob.name.split('/');
  const marker=markers.getBlockBlobClient(blob.name);
  let r;
  try{r=(await load(uid)).user.labRental;}catch(e){if(e.statusCode!==404)throw e;}
  if(r?.id!==id || r.state==='closed'){
    // A fresh marker can precede the wallet write. Older markers own cleanup until Azure confirms release.
    if(Date.now()-new Date(blob.properties.lastModified).getTime()>600000 && await cleanup('lab-'+id)){
      await marker.deleteIfExists({conditions:{ifMatch:blob.properties.etag}});
    }
    return;
  }
  const n='lab-'+id;
  const change=fn=>edit(uid,(u,w)=>{if(u.labRental?.id!==id || u.labRental.state!==r.state)return false;fn(u.labRental,u,w);});
  const now=Date.now();
  if(r.state==='ending'){
    if(await cleanup(n))await change((_,u,w)=>settle(u,w,now));
    return;
  }
  if(now>=(r.expires||r.created+900000)){await change(v=>{halt(v,now);v.state='ending';if(!v.expires)v.reason='Provisioning timed out.';});return;}
  if(r.state==='queued'){
    const d=await arm('GET',types.deploy,n);
    if(!d){
      try {await arm('PUT',types.deploy,n,template(r));}
      catch(e){if(e.http!==400 && e.http!==403)throw e;await change(v=>{v.state='ending';v.reason='Azure could not allocate this computer ('+e.code+').';});}
      return;
    }
    const status=d.properties?.provisioningState;
    if(['Failed','Canceled'].includes(status)){await change(v=>{v.state='ending';v.reason='Azure could not allocate this computer in the selected region.';});return;}
    if(status==='Succeeded'){
      const ip=(await arm('GET',types.ip,n))?.properties.ipAddress;
      if(ip && await sshReady(ip))await change(v=>{v.ip=ip;v.runningSince=Date.now();v.expires=v.runningSince+v.minutes*60000;v.state='ready';});
    }
  }
  if(['pausing','resuming'].includes(r.state)){
    const view=await arm('GET',types.vm,n,undefined,'/instanceView');
    const power=view?.statuses?.find(s=>s.code.startsWith('PowerState/'))?.code;
    if(r.state==='pausing'){
      if(power==='PowerState/deallocated')await change(v=>{v.state='paused';});
      else if(power==='PowerState/running' || power==='PowerState/stopped')await arm('POST',types.vm,n,undefined,'/deallocate');
    }else if(power==='PowerState/running' && await sshReady(r.ip))await change(v=>{v.state='ready';v.runningSince=Date.now();});
    else if(power==='PowerState/deallocated' || power==='PowerState/stopped')await arm('POST',types.vm,n,undefined,'/start');
  }
}
module.exports=async context=>{
  let batch=[];
  const run=b=>reconcile(b).catch(e=>context.log.error('Rental reconciliation',e.code||e.name));
  for await(const b of markers.listBlobsFlat()){
    batch.push(run(b));
    if(batch.length===12){await Promise.all(batch);batch=[];}
  }
  await Promise.all(batch);
};
