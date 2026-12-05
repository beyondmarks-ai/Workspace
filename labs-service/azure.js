const {identity}=require('./store');
const plans=require('./prices.json');
const root='/subscriptions/'+process.env.LAB_SUBSCRIPTION+'/resourceGroups/rg-bm-labs-rentals/providers/';
const versions={'Microsoft.Resources':'2022-09-01','Microsoft.Compute':'2023-09-01','Microsoft.Network':'2023-09-01'};
function path(type,name){return root+type+'/'+name;}
async function arm(method,type,name,body,action=''){
  const token=await identity.getToken('https://management.azure.com/.default');
  const endpoint='https://management.azure.com'+path(type,name)+action+'?api-version='+versions[type.split('/')[0]];
  const res=await fetch(endpoint,{method,headers:{Authorization:'Bearer '+token.token,'Content-Type':'application/json'},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  if(res.status===404 && ['GET','DELETE'].includes(method))return null;
  const data=await res.text();let result;try{result=JSON.parse(data);}catch{}
  if(!res.ok) throw Object.assign(new Error('Azure resource operation failed'),{code:result?.error?.code||'AzureError',http:res.status});
  return result||{};
}
const types={deploy:'Microsoft.Resources/deployments',vm:'Microsoft.Compute/virtualMachines',disk:'Microsoft.Compute/disks',nic:'Microsoft.Network/networkInterfaces',ip:'Microsoft.Network/publicIPAddresses',vnet:'Microsoft.Network/virtualNetworks',nsg:'Microsoft.Network/networkSecurityGroups'};
function template(r){
  const n='lab-'+r.id;
  const id=k=>path(types[k],n);
  const resource=(k,properties,deps=[],extra={})=>({name:n,type:types[k],apiVersion:versions[types[k].split('/')[0]],location:r.region,dependsOn:deps.map(id),properties,...extra});
  return {properties:{mode:'Incremental',template:{$schema:'https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#',contentVersion:'1.0.0.0',resources:[
    resource('ip',{publicIPAllocationMethod:'Static'},[],{sku:{name:'Standard'}}),
    resource('nsg',{securityRules:[{name:'ssh',properties:{priority:100,direction:'Inbound',access:'Allow',protocol:'Tcp',sourceAddressPrefix:'Internet',sourcePortRange:'*',destinationAddressPrefix:'*',destinationPortRange:'22'}}]}),
    resource('vnet',{addressSpace:{addressPrefixes:['10.0.0.0/24']},subnets:[{name:'lab',properties:{addressPrefix:'10.0.0.0/24'}}]}),
    resource('nic',{networkSecurityGroup:{id:id('nsg')},ipConfigurations:[{name:'primary',properties:{privateIPAllocationMethod:'Dynamic',subnet:{id:id('vnet')+'/subnets/lab'},publicIPAddress:{id:id('ip')}}}]},['vnet','ip','nsg']),
    resource('vm',{hardwareProfile:{vmSize:plans[r.plan].sku},storageProfile:{imageReference:{publisher:'Canonical',offer:'0001-com-ubuntu-server-jammy',sku:'22_04-lts-gen2',version:'latest'},osDisk:{name:n,createOption:'FromImage',diskSizeGB:r.gb,managedDisk:{storageAccountType:'StandardSSD_LRS'},deleteOption:'Delete'}},osProfile:{computerName:n,adminUsername:'student',linuxConfiguration:{disablePasswordAuthentication:true,ssh:{publicKeys:[{path:'/home/student/.ssh/authorized_keys',keyData:r.key}]}}},networkProfile:{networkInterfaces:[{id:id('nic')}]},diagnosticsProfile:{bootDiagnostics:{enabled:false}}},['nic'])
  ]}}};
}
async function cleanup(n){
  if(!/^lab-[a-f0-9]{32}$/.test(n))throw Error('Invalid rental resource name');
  const deployment=await arm('GET',types.deploy,n);
  if(deployment && !['Succeeded','Failed','Canceled'].includes(deployment.properties.provisioningState)) {
    await arm('POST',types.deploy,n,undefined,'/cancel'); return false;
  }
  for(const k of ['vm','nic','disk','ip','nsg','vnet','deploy']){
    if(await arm('GET',types[k],n)){await arm('DELETE',types[k],n);return false;}
  }
  return true;
}
module.exports={arm,types,template,cleanup};
