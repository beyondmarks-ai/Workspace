$ErrorActionPreference='Stop'
function Invoke-Azure([string[]]$arguments) {
    $result = & az @arguments
    if ($LASTEXITCODE -ne 0) { throw "Azure operation failed: $($arguments[0])" }
    return $result
}
$sub = Invoke-Azure @('account','show','--query','id','-o','tsv')
$gateway = "https://management.azure.com/subscriptions/$sub/resourceGroups/rg-astra-docx-sample/providers/Microsoft.ApiManagement/service/codex-apim-617db5"
$token = Invoke-Azure @('account','get-access-token','--query','accessToken','-o','tsv')
$headers = @{Authorization="Bearer $token"}
function Publish-Resource($path,$properties) {
    $body = @{properties=$properties} | ConvertTo-Json -Depth 10 -Compress
    $null=Invoke-RestMethod -Method Put -Headers $headers -ContentType 'application/json' -Uri "$gateway/${path}?api-version=2022-08-01" -Body $body
}
$key = Invoke-Azure @('functionapp','function','keys','list','-g','rg-bm-labs-service','-n','bm-labs-api-617db5','--function-name','rentals','--query','default','-o','tsv')
if (!$key) { throw 'Rental function key is missing.' }
Publish-Resource 'namedValues/labs-rental-function-key' @{displayName='labs-rental-function-key';secret=$true;value=$key}
Publish-Resource 'apis/workspace-labs' @{displayName='Beyond Marks Presents Labs';path='workspace-labs';protocols=@('https');subscriptionRequired=$false;serviceUrl='https://bm-labs-api-617db5.azurewebsites.net/api'}
Publish-Resource 'apis/workspace-labs/policies/policy' @{format='rawxml';value='<policies><inbound><base/><set-header name="x-functions-key" exists-action="override"><value>{{labs-rental-function-key}}</value></set-header></inbound><backend><base/></backend><outbound><base/><set-header name="Cache-Control" exists-action="override"><value>no-store</value></set-header></outbound><on-error><base/></on-error></policies>'}
foreach($method in @('GET','POST')) {
    Publish-Resource ("apis/workspace-labs/operations/"+$method.ToLower()) @{displayName="$method rental";method=$method;urlTemplate='/rental'}
}
