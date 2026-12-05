$ErrorActionPreference='Stop'
$zip=Join-Path $env:TEMP ('labs-'+[guid]::NewGuid().ToString('N')+'.zip')
Push-Location $PSScriptRoot
try {
    npm ci --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE) {throw 'Installing worker packages failed.'}
    python -c "import pathlib,sys,zipfile; z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED); [z.write(p,p.as_posix()) for p in pathlib.Path('.').rglob('*') if p.is_file() and p.suffix not in ('.map','.md','.ps1','.ts')]; z.close()" $zip
    if ($LASTEXITCODE) {throw 'Packaging worker failed.'}
    $name=Split-Path $zip -Leaf
    az storage blob upload --auth-mode login --account-name bmlabs617db5 -c lab-packages -n $name -f $zip --only-show-errors -o none
    if ($LASTEXITCODE) {throw 'Uploading worker failed.'}
    az functionapp config appsettings set -g rg-bm-labs-service -n bm-labs-api-617db5 --settings "WEBSITE_RUN_FROM_PACKAGE=https://bmlabs617db5.blob.core.windows.net/lab-packages/$name" WEBSITE_RUN_FROM_PACKAGE_BLOB_MI_RESOURCE_ID=SystemAssigned -o none
    if ($LASTEXITCODE) {throw 'Activating worker failed.'}
    $id=az functionapp show -g rg-bm-labs-service -n bm-labs-api-617db5 --query id -o tsv
    az rest --method post --url "https://management.azure.com$id/syncfunctiontriggers?api-version=2022-03-01" -o none
    if ($LASTEXITCODE) {throw 'Trigger synchronization failed.'}
} finally { Pop-Location; Remove-Item -LiteralPath $zip -ErrorAction SilentlyContinue }
