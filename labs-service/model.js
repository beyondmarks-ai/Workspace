const {randomUUID,createHash} = require('node:crypto');
const plans = require('./prices.json');
const regions = require('./regions.json');
const disks = {64:0,128:1,256:3};
function fail(message,status=400) {throw Object.assign(new Error(message),{status});}
function validate(input) {
  const {plan,region,gb,minutes,key,requestId}=input;
  if (!Object.hasOwn(plans,plan) || !regions[region]?.plans?.includes(plan) || !Number.isInteger(gb) || !Object.hasOwn(disks,gb) || ![15,30,60].includes(minutes)) fail('Choose a supported computer, region, SSD and rental time.');
  const match=/^ssh-rsa ([A-Za-z0-9+/=]{300,1500})(?: [^\r\n]*)?$/.exec(String(key).trim());
  if (!match) fail('Paste your RSA SSH public key (ssh-rsa).');
  const raw=Buffer.from(match[1],'base64');
  const exp=raw.length>15 ? raw.readUInt32BE(11) : 0;
  const offset=15+exp;
  if (raw.length<4 || raw.readUInt32BE(0)!==7 || raw.toString('ascii',4,11)!=='ssh-rsa' || exp<1 || exp>8 || offset+4>raw.length || raw.readUInt32BE(offset)!==raw.length-offset-4 || raw.length-offset-4<256) fail('Use an RSA public key of at least 2048 bits.');
  if (!/^[a-f0-9-]{36}$/.test(requestId)) fail('Invalid rental request.');
  return {plan,region,gb,minutes,key:'ssh-rsa '+match[1],requestId,previous:input.previous||null,rate:plans[plan].rate+disks[gb]};
}
function bookingSignature({plan,region,gb,minutes,key,previous}) {
  return createHash('sha256').update(JSON.stringify([plan,region,gb,minutes,key,previous||null])).digest('hex');
}
function reserve(user,config,rentalId,wallet,now) {
  const last=user.labRental;
  const signature=bookingSignature(config);
  if(last?.requestId===config.requestId) {
    const original=last.signature || (last.key && bookingSignature(last));
    if(original!==signature) fail('This request belongs to a different booking. Review your rental and try again.',409);
    return;
  }
  if((last?.id||null)!==(config.previous||null)) fail('Your rental changed. Refresh and try again.',409);
  if(last && last.state!=='closed') fail('Finish your current rental first.',409);
  if(!wallet.canSpendCredits(user)) fail('Your account needs paid usage access.',403);
  const held=config.rate*config.minutes;
  if(!(user.credits>=held)) fail('Your credit balance is too low for this rental.',402);
  if ((user.creditLedgerOutbox||[]).length>=95) fail('Your wallet is synchronizing. Try again shortly.',503);
  const sources=wallet.allowanceDebits(user,held);
  for(const s of sources) user.workspacePurchases[s.id].remaining-=s.amount;
  user.credits-=held;
  user.labRental={...config,signature,id:rentalId,state:'queued',created:now,held,sources,elapsed:0};
}
function halt(r,now) {
  if(r.runningSince) {r.elapsed+=Math.max(0,Math.min(now,r.expires)-r.runningSince); delete r.runningSince;}
}
function command(r,action,id,now) {
  if (!r || r.id!==id) fail('This rental no longer exists.',409);
  if(action==='end' && r.state!=='closed') {halt(r,now);r.state='ending';return;}
  if(action==='pause' && r.state==='ready') {halt(r,now);r.state='pausing';return;}
  if(action==='resume' && r.state==='paused' && now<r.expires) {r.state='resuming';return;}
  fail('This action is unavailable for the current rental.',409);
}
function settle(user,wallet,now) {
  const r=user.labRental;
  if(r.state==='closed') return;
  halt(r,now);
  r.charged=Math.min(r.held,Math.ceil(r.elapsed/60000)*r.rate);
  let spent=r.charged;
  const unused=r.sources.map(s=>{const used=Math.min(spent,s.amount);spent-=used;return {...s,amount:s.amount-used};});
  wallet.refundCharge(user,r.held-r.charged,unused);
  r.signature??=bookingSignature(r);
  r.state='closed';delete r.key;delete r.sources;
  (user.creditLedgerOutbox??=[]).push({id:r.id,createdAt:new Date(now).toISOString(),studentId:user.id,service:'labs',action:'computer-rental',model:r.plan,region:r.region,status:'completed',creditsUsed:r.charged,balance:user.credits});
}
function present(user) {
  const r=user.labRental;
  if(!r) return {credits:user.credits,rental:null};
  const {key,signature,sources,submitted,...view}=r;
  return {credits:user.credits,rental:view};
}
module.exports={fail,validate,reserve,command,settle,halt,present,randomUUID};
