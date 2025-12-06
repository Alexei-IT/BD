# Скрипт для проверки настроек SQL Server

Write-Host "=== Проверка настроек SQL Server ===" -ForegroundColor Cyan
Write-Host ""

# 1. Проверка служб SQL Server
Write-Host "1. Проверка служб SQL Server:" -ForegroundColor Yellow
$services = Get-Service | Where-Object { $_.DisplayName -like "*SQL Server*" }
foreach ($service in $services) {
    $status = if ($service.Status -eq "Running") { "✓" } else { "✗" }
    Write-Host "   $status $($service.DisplayName) - $($service.Status)"
}

Write-Host ""

# 2. Проверка портов
Write-Host "2. Проверка портов:" -ForegroundColor Yellow
$ports = netstat -an | Select-String "LISTENING" | Select-String "1433|1434|1435"
if ($ports) {
    Write-Host "   ✓ Найдены порты SQL Server:"
    $ports | ForEach-Object { Write-Host "     $_" }
} else {
    Write-Host "   ✗ Порт 1433 не найден в списке прослушиваемых портов"
}

Write-Host ""

# 3. Проверка реестра для порта TCP/IP
Write-Host "3. Проверка настроек TCP/IP в реестре:" -ForegroundColor Yellow
try {
    $tcpPort = Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\Microsoft SQL Server\*\MSSQLServer\SuperSocketNetLib\Tcp\IPAll" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty TcpPort
    if ($tcpPort) {
        Write-Host "   ✓ TCP Port установлен: $tcpPort"
    } else {
        Write-Host "   ✗ TCP Port не найден в реестре"
    }
} catch {
    Write-Host "   ✗ Не удалось прочитать настройки из реестра"
}

Write-Host ""

# 4. Проверка брандмауэра
Write-Host "4. Проверка правил брандмауэра для порта 1433:" -ForegroundColor Yellow
$firewallRules = Get-NetFirewallRule | Where-Object { $_.DisplayName -like "*SQL*" -or $_.DisplayName -like "*1433*" }
if ($firewallRules) {
    Write-Host "   ✓ Найдены правила брандмауэра:"
    $firewallRules | ForEach-Object { Write-Host "     $($_.DisplayName) - $($_.Enabled)" }
} else {
    Write-Host "   ⚠ Правила брандмауэра для SQL Server не найдены"
    Write-Host "     Возможно, нужно создать правило для порта 1433"
}

Write-Host ""

# 5. Рекомендации
Write-Host "=== Рекомендации ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Если порт 1433 не слушается, выполните следующие шаги:"
Write-Host ""
Write-Host "1. Откройте SQL Server Configuration Manager"
Write-Host "2. SQL Server Network Configuration → Protocols for MSSQLSERVER"
Write-Host "3. Убедитесь, что TCP/IP включен (Status = Enabled)"
Write-Host "4. Правой кнопкой на TCP/IP → Properties"
Write-Host "5. Вкладка 'IP Addresses'"
Write-Host "6. Прокрутите вниз до 'IPAll'"
Write-Host "7. Установите 'TCP Port' = 1433 (уберите 0 из 'TCP Dynamic Ports')"
Write-Host "8. Перезапустите SQL Server:"
Write-Host "   Restart-Service MSSQLSERVER"
Write-Host ""
Write-Host "9. Если не помогает, проверьте брандмауэр:"
Write-Host "   New-NetFirewallRule -DisplayName 'SQL Server' -Direction Inbound -LocalPort 1433 -Protocol TCP -Action Allow"
Write-Host ""





