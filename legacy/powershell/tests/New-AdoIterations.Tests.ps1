#Requires -Version 7.0
# Requires Pester 5.x: Install-Module Pester -MinimumVersion 5.0 -Scope CurrentUser
BeforeAll {
    $generator = Join-Path (Split-Path $PSScriptRoot -Parent) 'New-AdoIterations.ps1'
    $common = @{ Organization = 'example-org'; Project = 'example-project'; PlanOnly = $true }
}

Describe 'v0.1 compatibility (offline -PlanOnly)' {
    It 'starts on next Monday for a legacy Saturday -FromDate' {
        $result = @(& $generator @common -FromDate '2026-11-14' -Count 2)
        $result.Count | Should -Be 2
        $result[0].Name | Should -Be 'Sprint 2026-11-16'
        $result[0].StartDate | Should -Be '2026-11-16'
        $result[0].FinishDate | Should -Be '2026-11-29'
        $result[1].StartDate | Should -Be '2026-11-30'
    }
    It 'does not skip an already-Monday reference date' {
        $result = @(& $generator @common -FromDate '2026-11-16' -Count 1)
        $result[0].StartDate | Should -Be '2026-11-16'
    }
    It 'supports legacy custom weekly sprint length' {
        $result = @(& $generator @common -FromDate '2026-12-28' -SprintLengthDays 21 -Count 2)
        $result[0].FinishDate | Should -Be '2027-01-17'
        $result[1].StartDate | Should -Be '2027-01-18'
    }
    It 'rejects legacy non-multiples of seven' {
        { & $generator @common -SprintLengthDays 10 } | Should -Throw
    }
}

Describe 'v0.2 exact start dates and alignment' {
    It 'uses -StartDate exactly, even mid-week' {
        $result = @(& $generator @common -StartDate '2026-11-18' -Unit Week -Every 2 -Count 2)
        $result[0].StartDate | Should -Be '2026-11-18'
        $result[0].FinishDate | Should -Be '2026-12-01'
        $result[1].StartDate | Should -Be '2026-12-02'
    }
    It 'adjusts to the next Monday on or after the supplied date' {
        $result = @(& $generator @common -StartDate '2026-11-18' -Unit Week -Every 2 -Align NextMonday -Count 1)
        $result[0].StartDate | Should -Be '2026-11-23'
    }
    It 'aligns Calendar Week back to the containing Monday' {
        $result = @(& $generator @common -StartDate '2026-11-18' -Unit Week -Align Calendar -Count 1)
        $result[0].StartDate | Should -Be '2026-11-16'
    }
    It 'works for -Unit Day with intervals larger than one' {
        $result = @(& $generator @common -StartDate '2026-12-30' -Unit Day -Every 3 -Count 2)
        $result[0].StartDate | Should -Be '2026-12-30'
        $result[0].FinishDate | Should -Be '2027-01-01'
        $result[1].StartDate | Should -Be '2027-01-02'
    }
    It 'defaults to one month for -Unit Month without -Every' {
        $result = @(& $generator @common -StartDate '2026-11-16' -Unit Month -Count 2)
        $result[0].FinishDate | Should -Be '2026-12-15'
        $result[1].StartDate | Should -Be '2026-12-16'
    }
    It 'aligns Calendar Month back to the 1st of its month' {
        $result = @(& $generator @common -StartDate '2026-11-16' -Unit Month -Every 1 -Align Calendar -Count 2)
        $result[0].StartDate | Should -Be '2026-11-01'
        $result[0].FinishDate | Should -Be '2026-11-30'
        $result[1].StartDate | Should -Be '2026-12-01'
    }
    It 'calculates bi-monthly intervals' {
        $result = @(& $generator @common -StartDate '2026-11-01' -Unit Month -Every 2 -Count 2)
        $result[0].FinishDate | Should -Be '2026-12-31'
        $result[1].StartDate | Should -Be '2027-01-01'
    }
    It 'does not drift permanently after 31 January' {
        $result = @(& $generator @common -StartDate '2027-01-31' -Unit Month -Every 1 -Count 3)
        $result[0].FinishDate | Should -Be '2027-02-27'
        $result[1].StartDate | Should -Be '2027-02-28'
        $result[1].FinishDate | Should -Be '2027-03-30'
        $result[2].StartDate | Should -Be '2027-03-31'
    }
    It 'handles leap days for calendar months' {
        $result = @(& $generator @common -StartDate '2028-02-17' -Unit Month -Align Calendar -Count 1)
        $result[0].StartDate | Should -Be '2028-02-01'
        $result[0].FinishDate | Should -Be '2028-02-29'
    }
    It 'handles rolling years with a leap-day anchor' {
        $result = @(& $generator @common -StartDate '2024-02-29' -Unit Year -Count 2)
        $result[0].FinishDate | Should -Be '2025-02-27'
        $result[1].StartDate | Should -Be '2025-02-28'
        $result[1].FinishDate | Should -Be '2026-02-27'
    }
    It 'supports 2-year calendar periods aligned to January 1' {
        $result = @(& $generator @common -StartDate '2026-11-14' -Unit Year -Every 2 -Align Calendar -Count 2)
        $result[0].StartDate | Should -Be '2026-01-01'
        $result[0].FinishDate | Should -Be '2027-12-31'
        $result[1].StartDate | Should -Be '2028-01-01'
    }
    It 'supports custom prefixes' {
        $result = @(& $generator @common -StartDate '2026-11-16' -Prefix Iteration -Count 1)
        $result[0].Name | Should -Be 'Iteration 2026-11-16'
    }
}

Describe 'Input validation happens without contacting Azure DevOps' {
    It 'rejects the two date aliases together' {
        { & $generator @common -StartDate '2026-11-16' -FromDate '2026-11-14' } | Should -Throw
    }
    It 'rejects the legacy sprint length with new interval options' {
        { & $generator @common -SprintLengthDays 14 -Unit Week } | Should -Throw
        { & $generator @common -SprintLengthDays 14 -Every 2 } | Should -Throw
    }
    It 'rejects an invalid calendar date' {
        { & $generator @common -StartDate '2027-02-29' } | Should -Throw
    }
    It 'rejects non-ISO formatted dates' {
        { & $generator @common -StartDate '2026/11/16' } | Should -Throw
    }
    It 'rejects nonsensical Monday alignment with monthly or yearly intervals' {
        { & $generator @common -StartDate '2026-11-16' -Unit Month -Align NextMonday } | Should -Throw
        { & $generator @common -StartDate '2026-11-16' -Unit Year -Align NextMonday } | Should -Throw
    }
    It 'rejects impossible far-future periods' {
        { & $generator @common -StartDate '9998-01-01' -Unit Year -Every 5 -Count 2 } | Should -Throw
    }
    It 'rejects forbidden Azure DevOps iteration node characters in the prefix' {
        { & $generator @common -StartDate '2026-11-16' -Prefix 'My/Sprint' } | Should -Throw
    }
    It 'rejects an invalid iteration count' {
        { & $generator @common -StartDate '2026-11-16' -Count 0 } | Should -Throw
    }
}

Describe 'v0.2.1 regression: remote -WhatIf handles ParentPath safely' {
    BeforeEach {
        $originalPat = $env:AZDO_PAT
        $env:AZDO_PAT = 'test-only-mocked-token'
        Mock Invoke-RestMethod {
            # Classification Nodes GET is mocked: no network access and no mutation.
            [pscustomobject]@{ name = 'Iterations'; children = @() }
        }
    }
    AfterEach {
        $env:AZDO_PAT = $originalPat
    }
    It 'supports no -ParentPath (project root) without invalid regex exception' {
        $result = @(& $generator -Organization example-org -Project example-project `
            -StartDate '2027-01-04' -Unit Week -Every 2 -Count 1 -WhatIf)
        $result.Count | Should -Be 1
        $result[0].Status | Should -Be 'Planned'
        Should -Invoke Invoke-RestMethod -Times 1 -Exactly `
            -ParameterFilter { $Method -eq 'GET' -and $Uri -match '/Iterations\?' }
        Should -Invoke Invoke-RestMethod -Times 0 -Exactly `
            -ParameterFilter { $Method -eq 'POST' }
    }
    It 'supports nested -ParentPath using literal backslash separators' {
        $result = @(& $generator -Organization example-org -Project example-project `
            -ParentPath '2027\Q1' -StartDate '2027-01-04' -Count 1 -WhatIf)
        $result.Count | Should -Be 1
        $result[0].Status | Should -Be 'Planned'
        Should -Invoke Invoke-RestMethod -Times 1 -Exactly `
            -ParameterFilter { $Method -eq 'GET' -and $Uri -match '/Iterations/2027/Q1\?' }
        Should -Invoke Invoke-RestMethod -Times 0 -Exactly `
            -ParameterFilter { $Method -eq 'POST' }
    }
}

Describe 'v0.2.2 regression: existing API iteration dates preserve their type' {
    BeforeEach {
        $originalPat = $env:AZDO_PAT
        $env:AZDO_PAT = 'test-only-mocked-token'
    }
    AfterEach {
        $env:AZDO_PAT = $originalPat
        Remove-Variable -Name AdoIterationRegressionRemoteChildren -Scope Global -ErrorAction SilentlyContinue
    }

    It 'recognizes an existing iteration when GET returns deserialized DateTime objects' {
        Mock Invoke-RestMethod {
            [pscustomobject]@{
                name = 'Iterations'
                children = @(
                    [pscustomobject]@{
                        name = 'Sprint 2027-01-04'
                        identifier = '3e7e96cd-31aa-4391-8cfc-4af04a218b7c'
                        attributes = [pscustomobject]@{
                            startDate  = [datetime]::SpecifyKind([datetime]::new(2027, 1, 4), [DateTimeKind]::Utc)
                            finishDate = [datetime]::SpecifyKind([datetime]::new(2027, 1, 17), [DateTimeKind]::Utc)
                        }
                    }
                )
            }
        }
        $result = @(& $generator -Organization example-org -Project example-project `
            -StartDate '2027-01-04' -Unit Week -Every 2 -Count 1)
        $result.Count | Should -Be 1
        $result[0].Status | Should -Be 'Existing'
        Should -Invoke Invoke-RestMethod -Times 0 -Exactly -ParameterFilter { $Method -eq 'POST' }
    }

    It 'recognizes an existing iteration when GET returns ISO 8601 date strings' {
        Mock Invoke-RestMethod {
            [pscustomobject]@{
                name = 'Iterations'
                children = @(
                    [pscustomobject]@{
                        name = 'Sprint 2027-01-04'
                        attributes = [pscustomobject]@{
                            startDate  = '2027-01-04T00:00:00Z'
                            finishDate = '2027-01-17T00:00:00.000Z'
                        }
                    }
                )
            }
        }
        $result = @(& $generator -Organization example-org -Project example-project `
            -StartDate '2027-01-04' -Unit Week -Every 2 -Count 1)
        $result[0].Status | Should -Be 'Existing'
        Should -Invoke Invoke-RestMethod -Times 0 -Exactly -ParameterFilter { $Method -eq 'POST' }
    }

    It 'recognizes US short date strings (01/04/2027) without relying on local culture' {
        Mock Invoke-RestMethod {
            [pscustomobject]@{
                name = 'Iterations'
                children = @(
                    [pscustomobject]@{
                        name = 'Sprint 2027-01-04'
                        attributes = [pscustomobject]@{
                            startDate  = '01/04/2027'
                            finishDate = '01/17/2027'
                        }
                    }
                )
            }
        }
        $result = @(& $generator -Organization example-org -Project example-project `
            -StartDate '2027-01-04' -Unit Week -Every 2 -Count 1)
        $result[0].Status | Should -Be 'Existing'
    }

    It 'detects overlapping existing sibling dates even when received as DateTime objects' {
        Mock Invoke-RestMethod {
            [pscustomobject]@{
                name = 'Iterations'
                children = @(
                    [pscustomobject]@{
                        name = 'Some other sprint'
                        attributes = [pscustomobject]@{
                            startDate = [datetime]::new(2027, 1, 10)
                            finishDate = [datetime]::new(2027, 1, 20)
                        }
                    }
                )
            }
        }
        { & $generator -Organization example-org -Project example-project `
            -StartDate '2027-01-04' -Unit Week -Every 2 -Count 1 } | Should -Throw '*overlaps*'
        Should -Invoke Invoke-RestMethod -Times 0 -Exactly -ParameterFilter { $Method -eq 'POST' }
    }

    It 'rejects an existing iteration whose dates differ without overwriting it' {
        Mock Invoke-RestMethod {
            [pscustomobject]@{
                name = 'Iterations'
                children = @(
                    [pscustomobject]@{
                        name = 'Sprint 2027-01-04'
                        attributes = [pscustomobject]@{
                            startDate = [datetime]::new(2027, 1, 4)
                            finishDate = [datetime]::new(2027, 1, 18)
                        }
                    }
                )
            }
        }
        { & $generator -Organization example-org -Project example-project `
            -StartDate '2027-01-04' -Unit Week -Every 2 -Count 1 } | Should -Throw '*different or unset dates*'
        Should -Invoke Invoke-RestMethod -Times 0 -Exactly -ParameterFilter { $Method -eq 'POST' }
    }

    It 'creates missing iterations on the first run and returns Existing on the second run' {
        $global:AdoIterationRegressionRemoteChildren = @()
        Mock Invoke-RestMethod {
            if ($Method -eq 'GET') {
                return [pscustomobject]@{ name = 'Iterations'; children = @($global:AdoIterationRegressionRemoteChildren) }
            }
            if ($Method -eq 'POST') {
                $posted = $Body | ConvertFrom-Json
                $startValue = if ($posted.attributes.startDate -is [datetime]) {
                    $posted.attributes.startDate
                } else {
                    [datetime]::Parse([string]$posted.attributes.startDate, [cultureinfo]::InvariantCulture)
                }
                $finishValue = if ($posted.attributes.finishDate -is [datetime]) {
                    $posted.attributes.finishDate
                } else {
                    [datetime]::Parse([string]$posted.attributes.finishDate, [cultureinfo]::InvariantCulture)
                }
                $newNode = [pscustomobject]@{
                    name = $posted.name
                    identifier = '3e7e96cd-31aa-4391-8cfc-4af04a218b7c'
                    attributes = [pscustomobject]@{
                        startDate = [datetime]::SpecifyKind($startValue, [DateTimeKind]::Utc)
                        finishDate = [datetime]::SpecifyKind($finishValue, [DateTimeKind]::Utc)
                    }
                }
                $global:AdoIterationRegressionRemoteChildren += $newNode
                return $newNode
            }
            throw "Unexpected method: $Method"
        }
        $parameters = @{
            Organization = 'example-org'; Project = 'example-project'
            StartDate = '2027-01-04'; Unit = 'Week'; Every = 2; Count = 2
        }
        $first = @(& $generator @parameters)
        $first.Count | Should -Be 2
        $first[0].Status | Should -Be 'Created'
        $first[1].Status | Should -Be 'Created'

        $second = @(& $generator @parameters)
        $second.Count | Should -Be 2
        $second[0].Status | Should -Be 'Existing'
        $second[1].Status | Should -Be 'Existing'
        Should -Invoke Invoke-RestMethod -Times 2 -Exactly -ParameterFilter { $Method -eq 'POST' }
    }
}
