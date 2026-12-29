param([string]$Dir, [string]$Filter, [string]$Out)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]; [void][Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics,ContentType=WindowsRuntime]; [void][Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$as = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Op($op, $t) { $k = $as.MakeGenericMethod($t).Invoke($null, @($op)); $k.Wait(-1) | Out-Null; $k.Result }
$en = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages(); $res = @()
foreach ($f in Get-ChildItem -Path $Dir -Filter $Filter | Sort-Object Name) {
  $sf = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($f.FullName)) ([Windows.Storage.StorageFile]); $st = Wait-Op ($sf.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $d = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($st)) ([Windows.Graphics.Imaging.BitmapDecoder]); $b = Wait-Op ($d.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap]); $r = Wait-Op ($en.RecognizeAsync($b)) ([Windows.Media.Ocr.OcrResult]); $st.Dispose()
  foreach ($l in $r.Lines) { $w = ($l.Words | Select-Object -First 1).BoundingRect; $res += [pscustomobject]@{ f = $f.Name; x = [int]$w.X; y = [int]$w.Y; h = [int]$w.Height; t = $l.Text } }
}
[IO.File]::WriteAllText($Out, (ConvertTo-Json $res -Compress), (New-Object Text.UTF8Encoding $false))
