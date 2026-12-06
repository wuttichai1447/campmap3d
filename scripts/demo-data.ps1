param([string]$Base = "http://localhost:3000", [switch]$Cleanup)
$ErrorActionPreference = "Stop"
$stateFile = Join-Path $PSScriptRoot ".demo-data.json"

function Login([string]$email, [string]$password) {
  $s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $csrf = (Invoke-RestMethod "$Base/api/auth/csrf" -WebSession $s).csrfToken
  Invoke-WebRequest "$Base/api/auth/callback/credentials" -Method Post -WebSession $s -UseBasicParsing `
    -Body @{ csrfToken = $csrf; email = $email; password = $password; json = "true" } -MaximumRedirection 0 -ErrorAction SilentlyContinue | Out-Null
  return $s
}

function Call($s, [string]$method, [string]$path, $body) {
  $req = @{ Uri = "$Base$path"; Method = $method; WebSession = $s; UseBasicParsing = $true; ContentType = "application/json; charset=utf-8"; TimeoutSec = 120 }
  if ($body) { $req.Body = [System.Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 6 -Compress)) }
  try {
    $r = Invoke-WebRequest @req
    return ([System.Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json)
  } catch {
    $resp = $_.Exception.Response
    if (-not $resp) { throw "$method $path -> $($_.Exception.Message)" }
    $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
    throw "$method $path -> $([int]$resp.StatusCode) $($reader.ReadToEnd())"
  }
}

$admin = Login "admin@campmap.app" "admin1234"

if ($Cleanup) {
  $state = Get-Content $stateFile -Raw | ConvertFrom-Json
  foreach ($id in $state.bookings) {
    try { Call $admin PATCH "/api/admin/bookings/$id" @{ action = "cancel" } | Out-Null } catch { Write-Host "skip $id" }
  }
  foreach ($id in $state.blocks) { Call $admin DELETE "/api/admin/blocks?id=$id" | Out-Null }
  Remove-Item $stateFile
  "cleaned $($state.bookings.Count) bookings, $($state.blocks.Count) blocks"
  return
}

function SlipImage {
  Add-Type -AssemblyName System.Drawing
  $bmp = New-Object System.Drawing.Bitmap 420, 640
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.TextRenderingHint = "AntiAlias"
  $g.Clear([System.Drawing.Color]::White)
  $green = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(20, 120, 70))
  $g.FillRectangle($green, 0, 0, 420, 90)
  $white = [System.Drawing.Brushes]::White
  $dark = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(40, 40, 40))
  $grey = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(130, 130, 130))
  $h = New-Object System.Drawing.Font "Tahoma", 18, ([System.Drawing.FontStyle]::Bold)
  $f = New-Object System.Drawing.Font "Tahoma", 12
  $big = New-Object System.Drawing.Font "Tahoma", 26, ([System.Drawing.FontStyle]::Bold)
  $g.DrawString("โอนเงินสำเร็จ", $h, $white, 24, 28)
  $lines = @(
    @("จาก", "นาย ทดสอบ ระบบ"), @("", "xxx-x-x1234-x"),
    @("ไปยัง", "ณ สะปันแคมป์ปิ้ง"), @("", "พร้อมเพย์ xxx-xxx-5678"),
    @("วันที่", "6 ธ.ค. 2569 18:42 น."), @("เลขที่รายการ", "DEMO0001234567")
  )
  $y = 120
  foreach ($l in $lines) { $g.DrawString($l[0], $f, $grey, 24, $y); $g.DrawString($l[1], $f, $dark, 150, $y); $y += 40 }
  $g.DrawString("จำนวนเงิน", $f, $grey, 24, $y + 20)
  $g.DrawString("4,100.00 บาท", $big, $green, 24, $y + 46)
  $g.DrawString("ตัวอย่างสลิปสำหรับเอกสาร (DEMO)", $f, $grey, 24, 590)
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Jpeg)
  $g.Dispose(); $bmp.Dispose()
  return "data:image/jpeg;base64," + [Convert]::ToBase64String($ms.ToArray())
}

$user = Login "demo@campmap.app" "camp1234"
$today = [DateTime]::UtcNow.AddHours(7).Date
function D([int]$n) { $today.AddDays($n).ToString("yyyy-MM-dd") }
$camp = "na-saphan"
$bookings = @(); $blocks = @()

# Online booking with slip waiting for review
$b1 = (Call $user POST "/api/bookings" @{
  campingSiteId = $camp; kind = "ROOM"; checkIn = (D 0); checkOut = (D 2); guests = 2; equipment = @()
  rooms = @(@{ id = "$camp-room-01"; guests = 2 }); ratePlanId = "$camp-plan-breakfast"
  contact = @{ name = "ธนกร ใจดี"; phone = "081-234-5678"; email = "demo@campmap.app"; note = "ขอห้องติดลำธาร" }
}).data
Call $user POST "/api/payments" @{ bookingId = $b1.id; method = "QR"; slipImage = (SlipImage) } | Out-Null
$bookings += $b1.id; "slip waiting: $($b1.code)"

# Walk-in paid cash, already checked in
$b2 = (Call $admin POST "/api/admin/bookings" @{
  campingSiteId = $camp; kind = "ROOM"; checkIn = (D 0); checkOut = (D 1); guests = 2
  rooms = @(@{ id = "$camp-room-02"; guests = 2 }); ratePlanId = "$camp-plan-room"
  contact = @{ name = "สมชาย รักเที่ยว"; phone = "089-111-2222" }; source = "WALK_IN"; paidWith = "CASH"
}).data
Call $admin PATCH "/api/admin/bookings/$($b2.id)" @{ action = "checkin" } | Out-Null
$bookings += $b2.id; "walk-in checked in: $($b2.code)"

# LINE booking, guest arrives later, pay at the property
$b3 = (Call $admin POST "/api/admin/bookings" @{
  campingSiteId = $camp; kind = "ROOM"; checkIn = (D 2); checkOut = (D 4); guests = 3
  rooms = @(@{ id = "$camp-room-05"; guests = 3 }); ratePlanId = "$camp-plan-tour"
  contact = @{ name = "วิภาวดี ชมดอย"; phone = "086-555-0101" }; source = "LINE"; status = "CONFIRMED"
  adminNote = "จ่ายที่หน้างาน มาถึงประมาณ 16:00"
}).data
$bookings += $b3.id; "LINE confirmed: $($b3.code)"

# Phone booking, two rooms, paid by transfer
$b4 = (Call $admin POST "/api/admin/bookings" @{
  campingSiteId = $camp; kind = "ROOM"; checkIn = (D 5); checkOut = (D 7); guests = 4
  rooms = @(@{ id = "$camp-room-03"; guests = 2 }, @{ id = "$camp-room-04"; guests = 2 }); ratePlanId = "$camp-plan-breakfast"
  contact = @{ name = "ครอบครัวศรีสุข"; phone = "084-777-8888" }; source = "PHONE"; paidWith = "TRANSFER"
}).data
$bookings += $b4.id; "phone transfer: $($b4.code)"

# Online booking not yet paid
$b5 = (Call $user POST "/api/bookings" @{
  campingSiteId = $camp; kind = "ROOM"; checkIn = (D 8); checkOut = (D 9); guests = 2; equipment = @()
  rooms = @(@{ id = "$camp-room-06"; guests = 2 }); ratePlanId = "$camp-plan-room"
  contact = @{ name = "ธนกร ใจดี"; phone = "081-234-5678"; email = "demo@campmap.app" }
}).data
$bookings += $b5.id; "online pending: $($b5.code)"

# Room 8 closed for repairs
$blk = (Call $admin POST "/api/admin/blocks" @{
  campingSiteId = $camp; roomId = "$camp-room-08"; startDate = (D 3); endDate = (D 6); reason = "ซ่อมแอร์"
}).data
$blocks += $blk.id; "block room 8"

@{ bookings = $bookings; blocks = $blocks } | ConvertTo-Json | Set-Content $stateFile -Encoding UTF8
