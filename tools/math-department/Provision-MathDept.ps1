<#
.SYNOPSIS
  تهيئة قوائم SharePoint وصلاحياتها لمنصة قسم الرياضيات (المرحلة 2). آمن لإعادة التشغيل.

.DESCRIPTION
  ينشئ القوائم وأعمدتها، ويكسر وراثة الصلاحيات، ويمنح:
    - المالكين والمعلم الأول: تحكم كامل في كل القوائم
    - المعلمين: قراءة في MD_Settings وMD_Teachers وMD_Tasks وMD_Assessments وMD_Board
                مساهمة في MD_Updates مع أمان على مستوى العنصر (كلٌّ يقرأ ويعدّل ما أنشأه فقط)
                قراءة في قائمة زياراته MD_Visits_<Id> وحده
  ويكتب المعلمين في MD_Teachers والمعلم الأول في MD_Settings.
  أسماء الأدوار تُقرأ من نوعها (Reader/Contributor/Administrator)، فيعمل السكربت على المواقع العربية والإنجليزية.

.PARAMETER SiteUrl      موقع SharePoint للقسم (موقع فريق القسم في Teams مناسب)
.PARAMETER ClientId     معرّف تطبيق Entra المخصص لـ PnP PowerShell (انظر الدليل: Register-PnPEntraIDAppForInteractiveLogin)
.PARAMETER LeadEmail    بريد المعلم الأول
.PARAMETER TeachersCsv  ملف المعلمين UTF-8 بالأعمدة: Id,Name,Email,Periods,Sections,Committees
                        Sections بصيغة الصف:الشعبة مفصولة بـ ;   مثال: 12:12/1;12:12/2
                        Committees مفصولة بـ ;                  مثال: لجنة الاختبارات;لجنة الجودة

.EXAMPLE
  Install-Module PnP.PowerShell -Scope CurrentUser
  ./Provision-MathDept.ps1 -SiteUrl https://contoso.sharepoint.com/sites/MathDept -ClientId 11111111-2222-3333-4444-555555555555 -LeadEmail lead.math@contoso.edu -TeachersCsv ./teachers.csv
#>
param(
  [Parameter(Mandatory)][string]$SiteUrl,
  [Parameter(Mandatory)][string]$ClientId,
  [Parameter(Mandatory)][string]$LeadEmail,
  [Parameter(Mandatory)][string]$TeachersCsv
)
$ErrorActionPreference = 'Stop'
Import-Module PnP.PowerShell
Connect-PnPOnline -Url $SiteUrl -Interactive -ClientId $ClientId

$LeadEmail = $LeadEmail.Trim().ToLower()
$teachers = Import-Csv -Path $TeachersCsv -Encoding UTF8
if (-not $teachers) { throw 'ملف المعلمين فارغ' }
foreach ($t in $teachers) {
  if ($t.Id -notmatch '^[A-Za-z0-9]+$') { throw "معرّف المعلم '$($t.Id)' يجب أن يكون حروفًا إنجليزية وأرقامًا فقط (مثل t1)" }
  if ($t.Email -notmatch '@') { throw "بريد المعلم $($t.Name) غير صالح" }
}

# أسماء الأدوار حسب لغة الموقع
$roles = Get-PnPRoleDefinition
function RoleName([string]$kind) { ($roles | Where-Object { $_.RoleTypeKind -eq $kind } | Select-Object -First 1).Name }
$FULL = RoleName 'Administrator'; $READ = RoleName 'Reader'; $CONTRIB = RoleName 'Contributor'
$owners = Get-PnPGroup -AssociatedOwnerGroup

function Ensure-List([string]$Name) {
  $l = Get-PnPList -Identity $Name -ErrorAction SilentlyContinue
  if (-not $l) {
    Write-Host "إنشاء القائمة $Name"
    $l = New-PnPList -Title $Name -Template GenericList -Url "Lists/$Name"
  }
  Set-PnPList -Identity $Name -EnableVersioning $true -EnableAttachments $false | Out-Null
  return $l
}
function Ensure-Note([string]$List, [string]$Name) {
  if (-not (Get-PnPField -List $List -Identity $Name -ErrorAction SilentlyContinue)) {
    $id = [guid]::NewGuid()
    Add-PnPFieldFromXml -List $List -FieldXml "<Field ID='{$id}' Type='Note' Name='$Name' StaticName='$Name' DisplayName='$Name' RichText='FALSE' NumLines='6' />" | Out-Null
  }
}
function Ensure-Text([string]$List, [string]$Name) {
  if (-not (Get-PnPField -List $List -Identity $Name -ErrorAction SilentlyContinue)) {
    Add-PnPField -List $List -DisplayName $Name -InternalName $Name -Type Text -AddToDefaultView | Out-Null
  }
}
function Ensure-Unique([string]$List) {
  $l = Get-PnPList -Identity $List -Includes HasUniqueRoleAssignments
  if (-not $l.HasUniqueRoleAssignments) {
    Set-PnPList -Identity $List -BreakRoleInheritance -CopyRoleAssignments:$false | Out-Null
  }
  Set-PnPListPermission -Identity $List -Group $owners -AddRole $FULL
  Set-PnPListPermission -Identity $List -User $LeadEmail -AddRole $FULL
}

# القوائم المشتركة
$shared = @{
  'MD_Settings'    = @()
  'MD_Teachers'    = @('Email')
  'MD_Tasks'       = @('TaskTitle', 'Due', 'Priority')
  'MD_Assessments' = @()
  'MD_Board'       = @('Kind')
}
foreach ($name in $shared.Keys) {
  Ensure-List $name | Out-Null
  Ensure-Note $name 'Data'
  foreach ($c in $shared[$name]) { Ensure-Text $name $c }
  Ensure-Unique $name
  foreach ($t in $teachers) { Set-PnPListPermission -Identity $name -User $t.Email.Trim() -AddRole $READ }
}

# سجل الأحداث: أمان على مستوى العنصر
Ensure-List 'MD_Updates' | Out-Null
Ensure-Note 'MD_Updates' 'Data'
Ensure-Text 'MD_Updates' 'Ref'
Ensure-Unique 'MD_Updates'
foreach ($t in $teachers) { Set-PnPListPermission -Identity 'MD_Updates' -User $t.Email.Trim() -AddRole $CONTRIB }
$u = Get-PnPList -Identity 'MD_Updates'
$u.ReadSecurity = 2   # قراءة العناصر التي أنشأها المستخدم فقط
$u.WriteSecurity = 2  # تعديل العناصر التي أنشأها المستخدم فقط
$u.Update(); Invoke-PnPQuery

# قائمة زيارات خاصة لكل معلم
foreach ($t in $teachers) {
  $name = "MD_Visits_$($t.Id)"
  Ensure-List $name | Out-Null
  Ensure-Note $name 'Data'
  Ensure-Text $name 'VisitDate'
  Ensure-Text $name 'VisitStatus'
  Ensure-Unique $name
  Set-PnPListPermission -Identity $name -User $t.Email.Trim() -AddRole $READ
}

# المعلمون: تحديث أو إضافة، مع الحفاظ على تعديلات المنصة للحصص واللجان إن لم يحددها الملف
$items = Get-PnPListItem -List 'MD_Teachers' -PageSize 500
foreach ($t in $teachers) {
  $sections = [System.Collections.Generic.List[object]]::new()
  foreach ($s in ("$($t.Sections)" -split ';' | Where-Object { $_.Trim() })) {
    $p = $s.Trim() -split ':'
    if ($p.Count -ne 2) { throw "صيغة الشعبة '$s' للمعلم $($t.Name) غير صحيحة؛ المطلوب الصف:الشعبة مثل 12:12/1" }
    $sections.Add(@($p[0].Trim(), $p[1].Trim()))
  }
  $existing = $items | Where-Object { $_['Title'] -eq $t.Id } | Select-Object -First 1
  $old = $null
  if ($existing -and $existing['Data']) { $old = $existing['Data'] | ConvertFrom-Json }
  $committees = @("$($t.Committees)" -split ';' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  $data = [ordered]@{
    name       = $t.Name.Trim()
    email      = $t.Email.Trim().ToLower()
    periods    = if ("$($t.Periods)".Trim()) { [int]$t.Periods } elseif ($old) { [int]$old.periods } else { 0 }
    sections   = $sections
    committees = if ($committees.Count) { $committees } elseif ($old -and $old.committees) { @($old.committees) } else { @() }
  }
  $values = @{ Title = $t.Id; Email = $data.email; Data = ($data | ConvertTo-Json -Compress -Depth 6) }
  if ($existing) { Set-PnPListItem -List 'MD_Teachers' -Identity $existing.Id -Values $values | Out-Null; Write-Host "تحديث $($t.Name)" }
  else { Add-PnPListItem -List 'MD_Teachers' -Values $values | Out-Null; Write-Host "إضافة $($t.Name)" }
}

# الإعدادات: بريد المعلم الأول (تكمل المنصة بقية الإعدادات عند أول دخول له)
$set = Get-PnPListItem -List 'MD_Settings' -PageSize 50 | Where-Object { $_['Title'] -eq 'settings' } | Select-Object -First 1
if ($set) {
  $d = $set['Data'] | ConvertFrom-Json
  if (-not $d.settings) { $d | Add-Member -NotePropertyName settings -NotePropertyValue ([pscustomobject]@{}) }
  if ($d.settings.PSObject.Properties['leadEmail']) { $d.settings.leadEmail = $LeadEmail } else { $d.settings | Add-Member -NotePropertyName leadEmail -NotePropertyValue $LeadEmail }
  Set-PnPListItem -List 'MD_Settings' -Identity $set.Id -Values @{ Data = ($d | ConvertTo-Json -Compress -Depth 20) } | Out-Null
} else {
  Add-PnPListItem -List 'MD_Settings' -Values @{ Title = 'settings'; Data = (@{ settings = @{ leadEmail = $LeadEmail } } | ConvertTo-Json -Compress -Depth 5) } | Out-Null
}

# تنبيه: من حُذف من ملف المعلمين يبقى بصلاحياته حتى تُزال يدويًا
$known = @($teachers | ForEach-Object { $_.Email.Trim().ToLower() })
$gone = $items | Where-Object { $_['Email'] -and ($known -notcontains "$($_['Email']".ToLower()) }
foreach ($g in $gone) { Write-Warning "المعلم $($g['Email']) غير موجود في الملف: أزل صلاحياته يدويًا من قوائم MD_ وعنصره من MD_Teachers إن غادر القسم." }

Write-Host "`nاكتملت التهيئة: $($teachers.Count) معلمين، $(($shared.Keys).Count + 1 + $teachers.Count) قائمة." -ForegroundColor Green
