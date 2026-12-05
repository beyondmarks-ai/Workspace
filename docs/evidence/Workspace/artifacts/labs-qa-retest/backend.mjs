import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {generateKeyPairSync, randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const require=createRequire(new URL('../../../../../labs-service/model.js',import.meta.url));
const {validate,reserve,command,settle}=require('./model');
const wallet=await import('../../../../../labs-service/workspace-allowance.mjs');
const {quotaSlots}=await import('../../../../../lib/lab-capacity.mjs');
const rows=[];
function check(area,name,expected,fn){
  try{const actual=fn();rows.push({area,name,expected,actual:String(actual),status:'PASS'});}
  catch(e){rows.push({area,name,expected,actual:e.message,status:'FAIL'});}
}
const pub=generateKeyPairSync('rsa',{modulusLength:2048}).publicKey.export({format:'jwk'});
const pieces=[Buffer.from('ssh-rsa'),Buffer.from(pub.e,'base64url'),Buffer.concat([Buffer.from([0]),Buffer.from(pub.n,'base64url')])];
const key='ssh-rsa '+Buffer.concat(pieces.flatMap(x=>{const n=Buffer.alloc(4);n.writeUInt32BE(x.length);return [n,x];})).toString('base64');
const cfg=validate({plan:'Basic',region:'centralindia',minutes:15,gb:64,key,requestId:randomUUID()});
const user=(credits=5000)=>({id:'test',verified:true,credits});
function held(){const u=user();reserve(u,cfg,'r',wallet,100);return u;}
for(const [plan,base] of Object.entries({Basic:6,Standard:14,Performance:30})){
 for(const [size,extra] of [[64,0],[128,1],[256,3]]){
  for(const minutes of [15,30,60]){
   const price=(base+extra)*minutes;
   check('Pricing / wallet',plan+' / '+size+' GB / '+minutes+' min','Hold '+price+' credits once',()=>{
    const u=user(),c=validate({...cfg,plan,gb:size,minutes});reserve(u,c,'r',wallet,100);reserve(u,c,'r',wallet,101);
    assert.equal(u.labRental.held,price);assert.equal(u.credits,5000-price);return price+' held; retry left balance '+u.credits;
   });
  }
 }
}
function rejected(action,status){try{action();}catch(e){assert.equal(e.status,status);return 'Rejected with '+e.status;}throw Error('Operation was accepted');}
check('Reservation','One credit short','402 and unchanged wallet',()=>{const u=user(89);const result=rejected(()=>reserve(u,cfg,'r',wallet,100),402);assert.equal(u.credits,89);return result;});
check('Reservation','Exactly enough credits','Reservation succeeds with zero balance',()=>{const u=user(90);reserve(u,cfg,'r',wallet,100);assert.equal(u.credits,0);return 'Balance 0';});
check('Reservation','Student awaiting spending approval','403',()=>rejected(()=>reserve({...user(),verified:false},cfg,'r',wallet,100),403));
check('Reservation','Second active booking','409',()=>{const u=held();return rejected(()=>reserve(u,{...cfg,requestId:randomUUID(),previous:'r'},'second',wallet,110),409);});
check('Reservation','Retry ID reused after changing SSD','Conflict for a different booking on the same ID',()=>{const u=held();return rejected(()=>reserve(u,validate({...cfg,gb:256}),'r',wallet,110),409);});
check('Lifecycle','Pause during provisioning','409',()=>rejected(()=>command(held().labRental,'pause','r',101),409));
check('Lifecycle','Resume exactly at expiry','409',()=>rejected(()=>command({id:'r',state:'paused',expires:100},'resume','r',100),409));
check('Lifecycle','End already closed rental','409',()=>rejected(()=>command({id:'r',state:'closed'},'end','r',100),409));
for(const [ms,cost] of [[0,0],[1,6],[59999,6],[60000,6],[60001,12],[899999,90],[900000,90],[945000,90]]){
 check('Settlement','Release after '+ms+' ms','Final charge '+cost+' credits',()=>{const u=held();Object.assign(u.labRental,{state:'ready',runningSince:100,expires:900100});command(u.labRental,'end','r',100+ms);settle(u,wallet,2000000);assert.equal(u.labRental.charged,cost);assert.equal(u.credits,5000-cost);return cost+' charged, '+u.credits+' remaining';});
}
check('Settlement','Paused for rest of term','Only pre-pause time billed',()=>{const u=held();Object.assign(u.labRental,{state:'ready',runningSince:100,expires:900100});command(u.labRental,'pause','r',101);settle(u,wallet,900100);assert.equal(u.labRental.charged,6);return '6 charged';});
check('Settlement','Retry settlement after closure','Single usage entry and refund',()=>{const u=held();settle(u,wallet,110);settle(u,wallet,120);assert.equal(u.creditLedgerOutbox.length,1);assert.equal(u.credits,5000);return '1 entry; 5000 available';});
check('Settlement','Usage straddles pause and resume','Round combined running time once',()=>{const u=held(),r=u.labRental;Object.assign(r,{state:'ready',runningSince:100,expires:900100});command(r,'pause','r',15100);Object.assign(r,{state:'ready',runningSince:25000});settle(u,wallet,50000);assert.equal(r.charged,6);return '40s total; 6 charged';});
check('Settlement','Hold uses allowance and permanent balance','Restore unused credit to original sources',()=>{const u=user(100);u.workspacePurchases={p:{remaining:40,end:10000,window:1}};reserve(u,cfg,'r',wallet,1);u.labRental.elapsed=60000;settle(u,wallet,5000);assert.equal(u.credits,94);assert.equal(u.workspacePurchases.p.remaining,34);return '94 balance including 34 allowance';});
for(const [field,value,want] of [['cores',1,0],['standardbasv2family',3,1],['virtualmachines',0,0],['standardssddiskcount',null,null]]){
 check('Capacity','Regional counter '+field+' = '+value,'Available slots '+want,()=>{const available=quotaSlots({cores:20,standardbasv2family:20,virtualmachines:20,standardssddiskcount:20,[field]:value},'Basic');assert.equal(available,want);return 'Slots '+available;});
}
let current,cleanupDone,providerStatus,armCalls,removed,missingAccount,resourcesExist;
const marker={name:'u/r',properties:{lastModified:new Date(0),etag:"marker-v1"}};
function mock(path,exports){const id=require.resolve(path);require.cache[id]={id,filename:id,loaded:true,exports};}
mock('./store',{markers:{async *listBlobsFlat(){yield marker;},getBlockBlobClient(){return {async deleteIfExists(opts){assert.equal(opts.conditions.ifMatch,marker.properties.etag);removed=true;}};}},async load(){if(missingAccount)throw Object.assign(Error('Fixture wallet missing'),{statusCode:404});return {user:structuredClone(current)};},async edit(_,fn){fn(current,wallet);}});
mock('./azure',{types:{deploy:'deploy',vm:'vm',ip:'ip'},template:()=>({}),async cleanup(name){assert.equal(name,"lab-r");if(cleanupDone)resourcesExist=false;return cleanupDone;},async arm(method,type){armCalls.push([method,type]);return providerStatus?{properties:{provisioningState:providerStatus},statuses:[{code:'PowerState/'+providerStatus}]}:null;}});
const tick=require('./tick');
async function worker(name,state,expected,options,verify){
 current=held();const r=current.labRental;Object.assign(r,{state,created:Date.now(),...options.r});
 cleanupDone=options.cleaned||false;providerStatus=options.provider||null;armCalls=[];removed=false;
 missingAccount=Boolean(options.missing);resourcesExist=true;
 const errors=[];await tick({log:{error:(...v)=>errors.push(v)}});
 check('Worker / simulated Azure',name,expected,()=>{assert.deepEqual(errors,[]);verify(r);return 'State '+r.state+'; ARM calls '+JSON.stringify(armCalls)+'; balance '+current.credits;});
}
await worker('New queue item','queued','One Azure deployment request',{},()=>assert.deepEqual(armCalls,[['GET','deploy'],['PUT','deploy']]));
await worker('Wallet record gone while a VM still exists','ready','Retain a cleanup marker or release its resources',{missing:true,cleaned:true},()=>{assert.ok(!removed || !resourcesExist,'Worker deleted the last recovery marker without requesting Azure cleanup');});
await worker('Azure allocation failure','queued','Enter cleanup',{provider:'Failed'},r=>assert.equal(r.state,'ending'));
await worker('Provisioning exceeds 15 minutes','queued','Enter cleanup without further provisioning',{r:{created:1}},r=>{assert.equal(r.state,'ending');assert.equal(armCalls.length,0);});
await worker('Paused rental expires offline','paused','Enter cleanup',{r:{expires:1}},r=>assert.equal(r.state,'ending'));
await worker('Cleanup incomplete','ending','Keep hold until released',{},r=>{assert.equal(r.state,'ending');assert.equal(current.credits,4910);});
await worker('Cleanup succeeds','ending','Close and refund unused hold',{cleaned:true},r=>{assert.equal(r.state,'closed');assert.equal(current.credits,5000);});
await worker('Azure confirms deallocation','pausing','Show paused',{provider:'deallocated'},r=>assert.equal(r.state,'paused'));
await worker('Resume deallocated computer','resuming','Request Azure start',{provider:'deallocated'},()=>assert.deepEqual(armCalls,[['GET','vm'],['POST','vm']]));
assert.equal(rows.length,60);
for(const change of [{plan:'Standard'},{minutes:30},{region:'eastus'},{key:'different public key'},{previous:'other'}]){
  const field=Object.keys(change)[0];
  check('Replay regression','Changed '+field+' with same request ID','409; original hold and selection preserved',()=>{
    const u=held(),before=structuredClone(u);const result=rejected(()=>reserve(u,{...cfg,...change},'r',wallet,101),409);
    assert.deepEqual(u,before);return result+'; wallet unchanged';
  });
}
check('Replay regression','Duplicate request after keys are removed at settlement','Replay without rebooking',()=>{
  const u=held();settle(u,wallet,101);const before=structuredClone(u);reserve(u,cfg,'r',wallet,110);assert.deepEqual(u,before);return 'Same closed receipt';
});
check('Replay regression','Edited booking after settlement','409',()=>{const u=held();settle(u,wallet,101);return rejected(()=>reserve(u,{...cfg,gb:256},'r',wallet,110),409);});
check('Replay regression','Active rental created before change','Same request replays; edited choice conflicts',()=>{
  const u=held();delete u.labRental.signature;reserve(u,cfg,'r',wallet,101);
  return rejected(()=>reserve(u,{...cfg,minutes:60},'r',wallet,102),409);
});
await worker('Orphan with cleanup in progress','ready','Keep marker until cleanup succeeds',{missing:true},()=>assert.equal(removed,false));
await worker('Orphan with completed cleanup','ready','Release resources and delete matching marker',{missing:true,cleaned:true},()=>{assert.equal(resourcesExist,false);assert.equal(removed,true);});
marker.properties.lastModified=new Date();
await worker('Fresh marker predates booking','ready','Do not release during creation grace period',{missing:true,cleaned:true},()=>{assert.equal(resourcesExist,true);assert.equal(removed,false);});
marker.properties.lastModified=new Date(0);
await worker('Old marker alongside replacement rental','ready','Clear only old resources; keep current rental ready',{cleaned:true,r:{id:'new'}},r=>{assert.equal(removed,true);assert.equal(resourcesExist,false);assert.equal(r.id,'new');assert.equal(r.state,'ready');});
assert.equal(rows.length,72);
writeFileSync(fileURLToPath(new URL('backend-results.json',import.meta.url)),JSON.stringify(rows,null,2));
console.log(rows.length+' cases; failures:',rows.filter(r=>r.status==='FAIL'));
if(rows.some(row=>row.status!=='PASS'))process.exitCode=1;
