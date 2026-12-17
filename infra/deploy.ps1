param(
    [switch]$Yes,
    [string]$BaseUrl = $env:LOGSIGHT_BASE_URL
)

$ErrorActionPreference = "Stop"
$Namespace = "logsight"
$SecretFile = Join-Path $PSScriptRoot "secrets.yaml"
$RepoRoot = Split-Path -Parent $PSScriptRoot

function Write-Log {
    param([string]$Message)

    Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Message"
}

function Invoke-Kubectl {
    param([string[]]$KubectlArguments)

    $Output = @(& kubectl @KubectlArguments 2>&1)
    $ExitCode = $LASTEXITCODE
    foreach ($Line in $Output) {
        Write-Host $Line
    }
    if ($ExitCode -ne 0) {
        throw "kubectl $($KubectlArguments -join ' ') failed with exit code $ExitCode."
    }
}

function Apply-Manifest {
    param(
        [string]$Description,
        [string]$Path
    )

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Manifest not found for ${Description}: $Path"
    }

    Write-Log "Applying $Description"
    Invoke-Kubectl -KubectlArguments @("apply", "-f", $Path)
}

function Wait-ForRollout {
    param([string]$Resource)

    Write-Log "Waiting for $Resource to become ready"
    Invoke-Kubectl -KubectlArguments @(
        "-n", $Namespace, "rollout", "status", $Resource, "--timeout=10m"
    )
}

try {
    if (-not (Get-Command kubectl -ErrorAction SilentlyContinue)) {
        throw "kubectl is required and must be available on PATH."
    }
    if (-not (Test-Path -LiteralPath $SecretFile -PathType Leaf)) {
        throw "Missing $SecretFile. Create it from scripts/secrets.example.yaml first."
    }
    if (Select-String -LiteralPath $SecretFile -Pattern "REPLACE_WITH" -Quiet) {
        throw "The Secret manifest still has placeholder values. Replace them before deploying."
    }

    $LocalImages = @(
        @{
            Image = "logsight/backend:local"
            Manifest = Join-Path $PSScriptRoot "backend\deployment.yaml"
        },
        @{
            Image = "logsight/frontend:local"
            Manifest = Join-Path $PSScriptRoot "frontend\deployment.yaml"
        }
    )
    foreach ($LocalImage in $LocalImages) {
        $ImagePattern = "^\s*image:\s*$([regex]::Escape($LocalImage.Image))\s*$"
        if (Select-String -LiteralPath $LocalImage.Manifest -Pattern $ImagePattern -Quiet) {
            if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
                throw "Docker is required to verify local image $($LocalImage.Image) before deleting the namespace."
            }
            $null = & docker image inspect $LocalImage.Image 2>&1
            if ($LASTEXITCODE -ne 0) {
                throw "Local image $($LocalImage.Image) is missing. Build application images before deploying."
            }
        }
    }

    $ContextOutput = @(& kubectl config current-context 2>&1)
    $ContextExitCode = $LASTEXITCODE
    foreach ($Line in $ContextOutput) {
        Write-Host $Line
    }
    if ($ContextExitCode -ne 0) {
        throw "No current kubectl context is configured."
    }
    $Context = $ContextOutput -join ""
    Invoke-Kubectl -KubectlArguments @("get", "namespace", "default")
    Write-Log "Target Kubernetes context: $Context"
    Write-Log "Deployment namespace: $Namespace"

    if ([string]::IsNullOrWhiteSpace($BaseUrl)) {
        $BaseUrl = Read-Host "Application ingress URL (e.g. http://192.168.1.20:30080) [http://127.0.0.1:30080]"
        if ([string]::IsNullOrWhiteSpace($BaseUrl)) {
            $BaseUrl = "http://127.0.0.1:30080"
        }
    }
    if ($BaseUrl -notmatch '^https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?$') {
        throw "BaseUrl must be an http(s) URL with a hostname or IP address and optional port."
    }

    Write-Host ""
    Write-Host "WARNING: This reset deletes the entire '$Namespace' namespace."
    Write-Host "All namespaced resources and PVCs will be removed; persistent data may be lost."
    Write-Host "Resources in this namespace that are not managed by these manifests will also be deleted."
    if (-not $Yes) {
        $Confirmation = Read-Host "Type 'DELETE $Namespace' to continue"
        if ($Confirmation -cne "DELETE $Namespace") {
            throw "Confirmation did not match; nothing was deleted."
        }
    }

    Set-Location $RepoRoot

    Write-Log "Deleting Namespace/$Namespace and all resources it contains"
    Invoke-Kubectl -KubectlArguments @(
        "delete", "namespace", $Namespace, "--ignore-not-found=true",
        "--wait=true", "--timeout=10m"
    )

    Apply-Manifest "Namespace/$Namespace" (Join-Path $PSScriptRoot "namespace\namespace.yaml")
    Apply-Manifest "Secret/logsight-secrets" $SecretFile

    Apply-Manifest "ConfigMap/backend-config" (Join-Path $PSScriptRoot "backend\configmap.yaml")
    Apply-Manifest "ConfigMap/logstash-config" (Join-Path $PSScriptRoot "logstash\configmap.yaml")
    Apply-Manifest "ConfigMap/elasticsearch-index-template" (Join-Path $PSScriptRoot "elasticsearch\template-configmap.yaml")
    Apply-Manifest "PVC/upload-files" (Join-Path $PSScriptRoot "logstash\uploads-pvc.yaml")
    Apply-Manifest "PVC/logstash-data" (Join-Path $PSScriptRoot "logstash\data-pvc.yaml")

    Apply-Manifest "Service/backend" (Join-Path $PSScriptRoot "backend\service.yaml")
    Apply-Manifest "Services/elasticsearch" (Join-Path $PSScriptRoot "elasticsearch\service.yaml")
    Apply-Manifest "Service/frontend" (Join-Path $PSScriptRoot "frontend\service.yaml")
    Apply-Manifest "Service/kibana" (Join-Path $PSScriptRoot "kibana\service.yaml")
    Apply-Manifest "Service/logstash" (Join-Path $PSScriptRoot "logstash\service.yaml")
    Apply-Manifest "Service/mongodb" (Join-Path $PSScriptRoot "mongo\service.yaml")
    Apply-Manifest "Services/redis" (Join-Path $PSScriptRoot "redis\service.yaml")

    Apply-Manifest "NetworkPolicy/elasticsearch-from-apps" (Join-Path $PSScriptRoot "elasticsearch\network-policy.yaml")
    Apply-Manifest "NetworkPolicy/mongodb-from-backend" (Join-Path $PSScriptRoot "mongo\network-policy.yaml")
    Apply-Manifest "NetworkPolicy/redis-from-backend" (Join-Path $PSScriptRoot "redis\network-policy.yaml")

    Apply-Manifest "StatefulSet/elasticsearch" (Join-Path $PSScriptRoot "elasticsearch\statefulset.yaml")
    Apply-Manifest "StatefulSet/mongodb" (Join-Path $PSScriptRoot "mongo\statefulset.yaml")
    Apply-Manifest "StatefulSet/redis" (Join-Path $PSScriptRoot "redis\statefulset.yaml")
    Wait-ForRollout "statefulset/elasticsearch"
    Wait-ForRollout "statefulset/mongodb"
    Wait-ForRollout "statefulset/redis"

    Apply-Manifest "Job/elasticsearch-template" (Join-Path $PSScriptRoot "elasticsearch\template-job.yaml")
    Write-Log "Waiting for Job/elasticsearch-template to complete"
    Invoke-Kubectl -KubectlArguments @(
        "-n", $Namespace, "wait", "--for=condition=complete",
        "job/elasticsearch-template", "--timeout=5m"
    )

    Apply-Manifest "Deployment/logstash" (Join-Path $PSScriptRoot "logstash\deployment.yaml")
    Wait-ForRollout "deployment/logstash"
    Apply-Manifest "Deployment/kibana" (Join-Path $PSScriptRoot "kibana\deployment.yaml")
    Wait-ForRollout "deployment/kibana"

    Write-Log "Setting backend public URLs to $BaseUrl"
    $Patch = @{
        data = @{
            FRONTEND_URL = $BaseUrl
            BETTER_AUTH_URL = $BaseUrl
            BACKEND_URL = $BaseUrl
        }
    } | ConvertTo-Json -Compress
    $PatchFile = Join-Path ([System.IO.Path]::GetTempPath()) (
        "logsight-backend-config-{0}.json" -f [guid]::NewGuid()
    )
    try {
        $Utf8WithoutBom = New-Object System.Text.UTF8Encoding($false)
        [System.IO.File]::WriteAllText($PatchFile, $Patch, $Utf8WithoutBom)
        Invoke-Kubectl -KubectlArguments @(
            "-n", $Namespace, "patch", "configmap", "backend-config",
            "--type=merge", "--patch-file", $PatchFile
        )
    }
    finally {
        if (Test-Path -LiteralPath $PatchFile) {
            Remove-Item -LiteralPath $PatchFile -Force
        }
    }

    Apply-Manifest "Deployment/backend" (Join-Path $PSScriptRoot "backend\deployment.yaml")
    Wait-ForRollout "deployment/backend"
    Apply-Manifest "Deployment/frontend" (Join-Path $PSScriptRoot "frontend\deployment.yaml")
    Wait-ForRollout "deployment/frontend"
    Apply-Manifest "Ingress/logsight" (Join-Path $PSScriptRoot "ingress\ingress.yaml")

    Write-Log "Deployment finished. Current resources:"
    Invoke-Kubectl -KubectlArguments @(
        "-n", $Namespace, "get", "pods,services,ingress,pvc"
    )
}
catch {
    Write-Log "ERROR: $($_.Exception.Message)"
    exit 1
}
