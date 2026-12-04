[CmdletBinding()]
param(
    [switch]$NoBrowser,
    [ValidateRange(1, 65535)][int]$Port,
    [Parameter(ValueFromRemainingArguments = $true)][string[]]$LauncherArguments
)

$ErrorActionPreference = 'Stop'
$forwarded = @($LauncherArguments | Where-Object { $_ })
if ($NoBrowser) { $forwarded += '--no-browser' }
if ($PSBoundParameters.ContainsKey('Port')) { $forwarded += "--port=$Port" }

try {
    if (-not ('Launcher' -as [type])) {
        $compiler = [CodeDom.Compiler.CompilerParameters]::new()
        $compiler.GenerateInMemory = $true
        $compiler.TempFiles = [CodeDom.Compiler.TempFileCollection]::new($PSScriptRoot)
        $references = [string[]]@('System.dll', 'System.Core.dll', 'System.Windows.Forms.dll', 'System.Drawing.dll')
        $compiler.ReferencedAssemblies.AddRange($references)
        try {
            $source = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'Launcher.cs'), [Text.Encoding]::UTF8)
            Add-Type -TypeDefinition $source -CompilerParameters $compiler
        } finally {
            $compiler.TempFiles.Delete()
        }
    }
    exit ([Launcher]::Run($PSScriptRoot, [string[]]$forwarded))
} catch {
    if ($forwarded -notcontains '--no-browser') {
        Add-Type -AssemblyName System.Windows.Forms
        [void][Windows.Forms.MessageBox]::Show($_.Exception.Message, '山河纪')
    } else {
        [Console]::Error.WriteLine($_.Exception.Message)
    }
    exit 1
}
