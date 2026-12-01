#Requires -Version 7.0
<#
.SYNOPSIS
  Creates Azure DevOps iteration paths for daily, weekly, monthly, or yearly periods.
.DESCRIPTION
  Azure DevOps Services REST API 7.1. Supports local -PlanOnly and remote -WhatIf.
  Never overwrites existing iteration dates. Detects conflicting direct siblings before writes.
  ParentPath is relative to the project's Iterations root (for example: '2027\Q1').

  Backward compatibility (v0.1): -FromDate and -SprintLengthDays are retained.
  Without -StartDate, weekly schedules still align to the next Monday by default.
  With -StartDate, the exact date is used unless -Align is explicitly supplied.

  -Align None       : Start on the given date, exactly (rolling calendar periods).
  -Align NextMonday : Next Monday ON OR AFTER the date (Week only).
  -Align Calendar   : Start of the containing calendar period (Mon/1st/Jan 1).

  Date ranges are inclusive. Months/years advance from the ORIGINAL anchor date;
  this avoids permanent drift after February for starts on the 29th-31st.
.EXAMPLE
  ./New-AdoIterations.ps1 -Organization my-org -Project my-project -PlanOnly
.EXAMPLE
  ./New-AdoIterations.ps1 -Organization my-org -Project my-project -StartDate 2027-01-04 -Unit Week -Every 2 -Count 6 -PlanOnly
.EXAMPLE
  ./New-AdoIterations.ps1 -Organization my-org -Project my-project -StartDate 2026-11-16 -Unit Month -Every 1 -Align Calendar -Count 3 -PlanOnly
.EXAMPLE
  ./New-AdoIterations.ps1 -Organization my-org -Project my-project -Team my-team -StartDate 2027-01-04 -Unit Week -Every 2 -WhatIf
#>
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
param(
    [Parameter(Mandatory)][ValidateNotNullOrEmpty()][string]$Organization,
    [Parameter(Mandatory)][ValidateNotNullOrEmpty()][string]$Project,
    [string]$Team,
    [string]$ParentPath = '',
    [ValidateRange(1, 100)][int]$Count = 6,
    [ValidateNotNullOrEmpty()][string]$Prefix = 'Sprint',

    # New parameters (v0.2)
    [string]$StartDate,
    [ValidateSet('Day', 'Week', 'Month', 'Year')][string]$Unit = 'Week',
    [ValidateRange(1, 120)][int]$Every = 1,
    [ValidateSet('None', 'NextMonday', 'Calendar')][string]$Align = 'None',

    # Legacy parameters (v0.1)
    [string]$FromDate,
    [ValidateScript({ $_ -gt 0 -and ($_ % 7) -eq 0 })][int]$SprintLengthDays = 14,
    [switch]$PlanOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$invariant = [System.Globalization.CultureInfo]::InvariantCulture

function Get-ApiDate([object]$dateTimeValue) {
    # Invoke-RestMethod may deserialize ISO 8601 JSON dates into DateTime.
    # Do not cast to [string] first: that loses the ISO representation and can
    # produce culture-dependent text such as '01/04/2027'.
    if ($null -eq $dateTimeValue) { return $null }

    if ($dateTimeValue -is [datetimeoffset]) {
        return $dateTimeValue.UtcDateTime.Date
    }
    if ($dateTimeValue -is [datetime]) {
        if ($dateTimeValue.Kind -eq [System.DateTimeKind]::Local) {
            return $dateTimeValue.ToUniversalTime().Date
        }
        # JSON 'Z' timestamps have Kind=Utc. Unspecified dates are kept as-is.
        return $dateTimeValue.Date
    }

    $raw = ([string]$dateTimeValue).Trim()
    if ([string]::IsNullOrWhiteSpace($raw)) { return $null }

    # Azure DevOps normally returns an ISO 8601 string, if not already parsed.
    if ($raw -cmatch '^\d{4}-\d{2}-\d{2}$') {
        return [datetime]::ParseExact($raw, 'yyyy-MM-dd', $invariant)
    }
    if ($raw -cmatch '^\d{4}-\d{2}-\d{2}T') {
        $parsedOffset = [datetimeoffset]::MinValue
        if ([datetimeoffset]::TryParse($raw, $invariant,
                [System.Globalization.DateTimeStyles]::AssumeUniversal,
                [ref]$parsedOffset)) {
            return $parsedOffset.UtcDateTime.Date
        }
    }

    # Compatibility for dates supplied as text in US short-date format.
    # Do not use current culture for parsing a remote server response.
    if ($raw -cmatch '^(\d{1,2}/\d{1,2}/\d{4})(?:$|\s)') {
        return [datetime]::ParseExact($Matches[1], 'M/d/yyyy', $invariant)
    }

    throw "Unrecognized iteration date '$raw'. Expected ISO 8601 or M/d/yyyy."
}

function Get-NodeDate([object]$node, [string]$field) {
    if ($null -eq $node) { return $null }
    $attributesProperty = $node.PSObject.Properties['attributes']
    if ($null -eq $attributesProperty -or $null -eq $attributesProperty.Value) { return $null }
    $dateProperty = $attributesProperty.Value.PSObject.Properties[$field]
    if ($null -eq $dateProperty) { return $null }
    # Preserve the original type; the REST deserializer may return DateTime.
    return (Get-ApiDate $dateProperty.Value)
}

function Get-EncodedPath([string]$path) {
    # -split treats its delimiter as a regex: a bare backslash is an invalid regex.
    # Split on a literal char instead, and handle the default empty ParentPath.
    if ([string]::IsNullOrWhiteSpace($path)) { return '' }
    $segments = $path.Trim('\').Split([char]'\')
    return (($segments | Where-Object { $_.Length -gt 0 } | ForEach-Object {
        [uri]::EscapeDataString($_)
    }) -join '/')
}

function Invoke-AdoRequest([string]$method, [string]$url, [object]$body = $null) {
    $arguments = @{
        Method = $method
        Uri = $url
        Headers = $script:headers
        ErrorAction = 'Stop'
    }
    if ($null -ne $body) {
        $arguments['ContentType'] = 'application/json; charset=utf-8'
        $arguments['Body'] = ConvertTo-Json -InputObject $body -Depth 8 -Compress
    }
    return (Invoke-RestMethod @arguments)
}

# Validate the full configuration before network access.
if ($PSBoundParameters.ContainsKey('StartDate') -and $PSBoundParameters.ContainsKey('FromDate')) {
    throw 'Specify only one of -StartDate or -FromDate.'
}
if ($PSBoundParameters.ContainsKey('SprintLengthDays') -and
    ($PSBoundParameters.ContainsKey('Unit') -or $PSBoundParameters.ContainsKey('Every'))) {
    throw '-SprintLengthDays is a legacy option. Do not combine it with -Unit or -Every; use -Unit Week -Every N.'
}
if ($PSBoundParameters.ContainsKey('SprintLengthDays') -and $SprintLengthDays -gt 840) {
    throw '-SprintLengthDays must not exceed 840 days (120 weeks).'
}
if ($Prefix -match '[\/:*?"<>|#$&+]' -or $Prefix -match '\p{Cc}') {
    throw 'Prefix contains characters prohibited in Azure DevOps iteration node names.'
}

$resolvedEvery = if ($PSBoundParameters.ContainsKey('SprintLengthDays')) {
    [int]($SprintLengthDays / 7)
} elseif ($PSBoundParameters.ContainsKey('Every')) {
    $Every
} elseif ($Unit -eq 'Week') {
    2  # preserve v0.1 default (14 days)
} else {
    1
}

$resolvedAlign = if ($PSBoundParameters.ContainsKey('Align')) {
    $Align
} elseif ($Unit -eq 'Week' -and -not $PSBoundParameters.ContainsKey('StartDate')) {
    'NextMonday' # preserve v0.1 behavior, including -FromDate
} else {
    'None' # -StartDate is exact; month/year/day also default to exact
}

if ($resolvedAlign -eq 'NextMonday' -and $Unit -ne 'Week') {
    throw '-Align NextMonday is supported only for -Unit Week. Use -Align None or Calendar for other units.'
}

$dateText = if ($PSBoundParameters.ContainsKey('StartDate')) {
    $StartDate
} elseif ($PSBoundParameters.ContainsKey('FromDate')) {
    $FromDate
} else {
    $null
}

if ($null -ne $dateText) {
    if ($dateText -cnotmatch '^\d{4}-\d{2}-\d{2}$') {
        throw 'Date must be in yyyy-MM-dd format, for example 2027-01-04.'
    }
    try {
        $referenceDate = [datetime]::ParseExact($dateText, 'yyyy-MM-dd', $invariant)
    } catch {
        throw "Invalid calendar date '$dateText'. Use yyyy-MM-dd."
    }
} else {
    # Intentionally use the machine's LOCAL calendar date; pass -StartDate in UTC CI runners.
    $referenceDate = [datetime]::Today
}

$anchor = $referenceDate
switch ($resolvedAlign) {
    'NextMonday' {
        $daysToMonday = (8 - [int]$referenceDate.DayOfWeek) % 7
        $anchor = $referenceDate.AddDays($daysToMonday)
    }
    'Calendar' {
        switch ($Unit) {
            'Week' {
                $daysSinceMonday = (6 + [int]$referenceDate.DayOfWeek) % 7
                $anchor = $referenceDate.AddDays(-$daysSinceMonday)
            }
            'Month' { $anchor = [datetime]::new($referenceDate.Year, $referenceDate.Month, 1) }
            'Year'  { $anchor = [datetime]::new($referenceDate.Year, 1, 1) }
            'Day'   { $anchor = $referenceDate }
        }
    }
}

function Get-PeriodStart([datetime]$origin, [string]$intervalUnit, [int]$number, [int]$position) {
    # Advance from origin, never from previous iteration (avoids end-of-month drift).
    $offset = $number * $position
    switch ($intervalUnit) {
        'Day'   { return $origin.AddDays($offset) }
        'Week'  { return $origin.AddDays($offset * 7) }
        'Month' { return $origin.AddMonths($offset) }
        'Year'  { return $origin.AddYears($offset) }
        default { throw "Unsupported interval unit: $intervalUnit" }
    }
}

try {
    $planned = @(
        for ($i = 0; $i -lt $Count; $i++) {
            $start = Get-PeriodStart $anchor $Unit $resolvedEvery $i
            $nextStart = Get-PeriodStart $anchor $Unit $resolvedEvery ($i + 1)
            $finish = $nextStart.AddDays(-1)
            $name = "$Prefix $($start.ToString('yyyy-MM-dd'))"
            if ($name.Length -gt 255) {
                throw "Iteration node name exceeds the Azure DevOps 255-character limit: '$name'."
            }
            [pscustomobject]@{
                Name = $name
                StartDate = $start.ToString('yyyy-MM-dd')
                FinishDate = $finish.ToString('yyyy-MM-dd')
                Start = $start
                Finish = $finish
            }
        }
    )
} catch {
    throw "Unable to generate the requested date range (Count=$Count, Unit=$Unit, Every=$resolvedEvery): $($_.Exception.Message)"
}

Write-Verbose "Plan: Unit=$Unit, Every=$resolvedEvery, Align=$resolvedAlign, Count=$Count, Anchor=$($anchor.ToString('yyyy-MM-dd'))"
if ($PlanOnly) {
    $planned | Select-Object Name, StartDate, FinishDate
    return
}

# Authentication precedence is identical to v0.1.
if ($env:AZDO_BEARER_TOKEN) {
    $headers = @{ Authorization = "Bearer $env:AZDO_BEARER_TOKEN" }
} elseif ($env:SYSTEM_ACCESSTOKEN) {
    $headers = @{ Authorization = "Bearer $env:SYSTEM_ACCESSTOKEN" }
} elseif ($env:AZDO_PAT) {
    $basic = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(":$env:AZDO_PAT"))
    $headers = @{ Authorization = "Basic $basic" }
} else {
    throw 'Authentication is missing. Set AZDO_BEARER_TOKEN, SYSTEM_ACCESSTOKEN, or AZDO_PAT.'
}

$orgEncoded = [uri]::EscapeDataString($Organization)
$projectEncoded = [uri]::EscapeDataString($Project)
$base = "https://dev.azure.com/$orgEncoded/$projectEncoded"
$nodesUrl = "$base/_apis/wit/classificationnodes/Iterations"
$encodedParent = Get-EncodedPath $ParentPath
if ($encodedParent) { $nodesUrl += "/$encodedParent" }

# Read the target parent and its immediate children. A missing parent fails safely.
$parent = Invoke-AdoRequest 'GET' "${nodesUrl}?`$depth=1&api-version=7.1"
$childrenByName = [System.Collections.Generic.Dictionary[string,object]]::new(
    [System.StringComparer]::OrdinalIgnoreCase
)
$childrenProperty = $parent.PSObject.Properties['children']
if ($null -ne $childrenProperty -and $null -ne $childrenProperty.Value) {
    foreach ($child in $childrenProperty.Value) {
        $childrenByName[$child.name] = $child
    }
}

# Preflight: reject conflicting dates and overlapping direct siblings BEFORE any writes.
foreach ($entry in $planned) {
    if ($childrenByName.ContainsKey($entry.Name)) {
        $child = $childrenByName[$entry.Name]
        $oldStart = Get-NodeDate $child 'startDate'
        $oldFinish = Get-NodeDate $child 'finishDate'
        if ($null -eq $oldStart -or $null -eq $oldFinish -or
            $oldStart -ne $entry.Start -or $oldFinish -ne $entry.Finish) {
            throw "Existing iteration '$($entry.Name)' has different or unset dates. Aborting without changes."
        }
    }
    foreach ($child in $childrenByName.Values) {
        if ($child.name -eq $entry.Name) { continue }
        $oldStart = Get-NodeDate $child 'startDate'
        $oldFinish = Get-NodeDate $child 'finishDate'
        if ($null -ne $oldStart -and $null -ne $oldFinish -and
            $oldStart -le $entry.Finish -and $entry.Start -le $oldFinish) {
            throw "Planned '$($entry.Name)' overlaps existing sibling '$($child.name)'. Aborting without changes."
        }
    }
}

$teamUrl = $null
$assignedIterationIds = [System.Collections.Generic.HashSet[string]]::new(
    [System.StringComparer]::OrdinalIgnoreCase
)
if ($Team) {
    $teamEncoded = [uri]::EscapeDataString($Team)
    $teamUrl = "$base/$teamEncoded/_apis/work/teamsettings/iterations?api-version=7.1"
    $teamIterations = Invoke-AdoRequest 'GET' $teamUrl
    $valueProperty = $teamIterations.PSObject.Properties['value']
    if ($null -ne $valueProperty -and $null -ne $valueProperty.Value) {
        foreach ($item in $valueProperty.Value) {
            [void]$assignedIterationIds.Add([string]$item.id)
        }
    }
}

$results = @(
    foreach ($entry in $planned) {
        $node = $null
        $status = 'Existing'
        $teamStatus = 'NotRequested'

        if ($childrenByName.ContainsKey($entry.Name)) {
            $node = $childrenByName[$entry.Name]
        } else {
            $targetPath = if ($ParentPath) { "$ParentPath\$($entry.Name)" } else { $entry.Name }
            if ($PSCmdlet.ShouldProcess($targetPath, 'Create iteration')) {
                $payload = @{
                    name = $entry.Name
                    attributes = @{
                        startDate = "$($entry.StartDate)T00:00:00Z"
                        finishDate = "$($entry.FinishDate)T00:00:00Z"
                    }
                }
                $node = Invoke-AdoRequest 'POST' "${nodesUrl}?api-version=7.1" $payload
                $childrenByName[$entry.Name] = $node
                $status = 'Created'
            } else {
                $status = 'Planned'
            }
        }

        if ($Team) {
            if ($null -eq $node) {
                $teamStatus = 'Planned'
            } elseif ($assignedIterationIds.Contains([string]$node.identifier)) {
                $teamStatus = 'AlreadyAssigned'
            } elseif ($PSCmdlet.ShouldProcess("$Team / $($entry.Name)", 'Assign iteration to team')) {
                [void](Invoke-AdoRequest 'POST' $teamUrl @{ id = [string]$node.identifier })
                [void]$assignedIterationIds.Add([string]$node.identifier)
                $teamStatus = 'Assigned'
            } else {
                $teamStatus = 'Planned'
            }
        }
        [pscustomobject]@{
            Name = $entry.Name
            StartDate = $entry.StartDate
            FinishDate = $entry.FinishDate
            Status = $status
            TeamStatus = $teamStatus
        }
    }
)
$results
