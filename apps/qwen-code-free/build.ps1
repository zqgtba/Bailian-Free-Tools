param([switch]$Test)
& "$PSScriptRoot\..\..\build.ps1" -App qwen -Test:$Test
