param([ValidateSet('all','monitor','qwen')][string]$App='all',[switch]$Test)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
$cache=New-Item -ItemType Directory -Force -Path .build
function Get-VerifiedFile($url,$name,$hash) {
    $file=Join-Path $cache.FullName $name
    if (!(Test-Path -LiteralPath $file) -or (Get-FileHash -LiteralPath $file).Hash -ne $hash) {
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $file
    }
    if ((Get-FileHash -LiteralPath $file).Hash -ne $hash) {throw "Invalid SHA256 for $name"}
    return $file
}
$python=Get-VerifiedFile 'https://www.python.org/ftp/python/3.13.9/python-3.13.9-embed-amd64.zip' 'python.zip' '91d828c2da3a029b41699e918674a0cb379c02cf20dab9c501306885f837402a'
$tools=Join-Path $cache.FullName ([guid]::NewGuid().ToString())
Expand-Archive -LiteralPath $python -DestinationPath $tools
Get-VerifiedFile 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3650.58/microsoft.web.webview2.1.0.3650.58.nupkg' 'sdk.zip' '911a472128c82ac8baa0c486c23342cc9dd6e7dc50d754e676726642ca065c60' | Out-Null
Get-VerifiedFile 'https://nodejs.org/dist/v24.22.3/node-v24.22.3-win-x64.zip' 'node.zip' 'e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f' | Out-Null
if ($App -ne 'monitor') {
    Get-VerifiedFile 'https://registry.npmjs.org/@qwen-code/qwen-code/-/qwen-code-0.29.3.tgz' 'engine.tgz' '7bb681c43d560d0ecd4199c4135db595448a90ba20540ed4fb4413966006daa5' | Out-Null
}
$env:PYTHONUTF8='1'
& "$tools\python.exe" -X utf8 scripts/build.py $App "$Test"
if ($LASTEXITCODE -ne 0) {throw 'Build or verification failed'}
