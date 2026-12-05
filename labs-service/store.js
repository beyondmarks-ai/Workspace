const {BlobServiceClient}=require('@azure/storage-blob');
const {ManagedIdentityCredential}=require('@azure/identity');
const identity=new ManagedIdentityCredential();
const users=new BlobServiceClient('https://astra617db5store.blob.core.windows.net',identity).getContainerClient('users');
const markers=BlobServiceClient.fromConnectionString(process.env.AzureWebJobsStorage).getContainerClient('lab-rentals');
const wallet=import('./workspace-allowance.mjs');
async function load(id) {
  if(!/^[a-f0-9]{64}$/.test(id)) throw Error('Invalid account');
  const blob=users.getBlockBlobClient(id+'.json');
  const reply=await blob.download();
  const parts=[]; for await(const part of reply.readableStreamBody) parts.push(part);
  return {blob,etag:reply.etag,user:JSON.parse(Buffer.concat(parts))};
}
async function edit(id,fn) {
  const rules=await wallet;
  for(let i=0;i<12;i++){
    const {blob,etag,user}=await load(id);
    rules.refreshAllowances(user);
    if(fn(user,rules)===false) return user;
    const data=Buffer.from(JSON.stringify(user));
    try {await blob.uploadData(data,{conditions:{ifMatch:etag},blobHTTPHeaders:{blobContentType:'application/json'}});return user;}
    catch(e){if(e.statusCode!==412 || i===11) throw e;}
  }
}
module.exports={identity,load,edit,markers};
