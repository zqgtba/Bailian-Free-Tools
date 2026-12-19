param([switch]$Test)
& "$PSScriptRoot\..\..\build.ps1" -App monitor -Test:$Test
