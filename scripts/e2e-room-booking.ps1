param([string]$Base = "http://localhost:3000")
$ErrorActionPreference = "Stop"

function Login([string]$email, [string]$password) {
  $s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $csrf = (Invoke-RestMethod "$Base/api/auth/csrf" -WebSession $s).csrfToken
  Invoke-WebRequest "$Base/api/auth/callback/credentials" -Method Post -WebSession $s -UseBasicParsing `
    -Body @{ csrfToken = $csrf; email = $email; password = $password; json = "true" } -MaximumRedirection 0 -ErrorAction SilentlyContinue | Out-Null
  $me = Invoke-RestMethod "$Base/api/auth/session" -WebSession $s
  Write-Host "login $email -> $($me.user.email) role=$($me.user.role)"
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

$user = Login "demo@campmap.app" "camp1234"
$admin = Login "admin@campmap.app" "admin1234"

$checkIn = (Get-Date).AddDays(40).ToString("yyyy-MM-dd")
$checkOut = (Get-Date).AddDays(42).ToString("yyyy-MM-dd")

$contact = @{ name = "ทดสอบ ระบบ"; phone = "0800000000"; email = "demo@campmap.app" }
$booking = (Call $user POST "/api/bookings" @{
  campingSiteId = "na-saphan"; kind = "ROOM"; checkIn = $checkIn; checkOut = $checkOut
  rooms = @(@{ id = "na-saphan-room-03"; guests = 3 }); ratePlanId = "na-saphan-plan-breakfast"
  guests = 3; equipment = @(); contact = $contact
}).data
"booked $($booking.code) status=$($booking.status) total=$($booking.total) rooms=$($booking.rooms.Count) plan=$($booking.ratePlanName)"

try {
  Call $user POST "/api/bookings" @{
    campingSiteId = "na-saphan"; kind = "ROOM"; checkIn = $checkIn; checkOut = $checkOut
    rooms = @(@{ id = "na-saphan-room-03"; guests = 2 }); guests = 2; equipment = @(); contact = $contact
  } | Out-Null
  "DOUBLE BOOKING NOT BLOCKED"
} catch { "double booking blocked: $($_.ToString().Substring(0, [Math]::Min(120, $_.ToString().Length)))" }

$slip = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q=="
$paid = (Call $user POST "/api/payments" @{ bookingId = $booking.id; method = "TRANSFER"; slipImage = $slip }).data
"slip uploaded: payment=$($paid.status) hasSlip=$($paid.hasSlip)"

$overview = (Call $admin GET "/api/admin/overview?campId=na-saphan").data
"admin overview: verifying=$($overview.verifying.Count) ($($overview.verifying[0].status))"

$verified = (Call $admin POST "/api/admin/payments/$($booking.id)" @{ approve = $true }).data
"slip approved: booking=$($verified.status)"

$checkedIn = (Call $admin PATCH "/api/admin/bookings/$($booking.id)" @{ action = "checkin" }).data
"check-in at $($checkedIn.checkedInAt)"

$manual = (Call $admin POST "/api/admin/bookings" @{
  campingSiteId = "na-saphan"; kind = "ROOM"; checkIn = $checkIn; checkOut = $checkOut
  rooms = @(@{ id = "na-saphan-room-04"; guests = 2 }); guests = 2
  contact = @{ name = "Walk-in ทดสอบ"; phone = "0800000002" }; source = "WALK_IN"; paidWith = "CASH"
}).data
"manual walk-in $($manual.code) status=$($manual.status) source=$($manual.source)"

$cal = (Call $admin GET "/api/admin/calendar?campId=na-saphan&from=$checkIn&days=7").data
"calendar: units=$($cal.rooms.Count) bookings=$($cal.bookings.Count)"

$report = (Call $admin GET "/api/admin/reports?month=$($checkIn.Substring(0,7))&campId=na-saphan").data
"report: bookings=$($report.bookings) roomOccupancy=$($report.roomOccupancy)%"

foreach ($id in @($booking.id, $manual.id)) {
  Call $admin PATCH "/api/admin/bookings/$id" @{ action = "cancel" } | Out-Null
}
"cleanup: test bookings cancelled"
