-- Скрипт для исправления паролей тестовых пользователей
-- Выполните этот скрипт в SQL Server Management Studio

USE BankDB;
GO

PRINT '=== Исправление паролей тестовых пользователей ===';
GO

-- Исправление пароля admin
-- ВАЖНО: Используем N'...' для NVARCHAR, как в sp_CreateUser
UPDATE dbo.Users
SET PasswordHash = CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', N'Admin123!'), 2),
    UpdatedAt = GETDATE()
WHERE Login = 'admin' AND IsDeleted = 0;

IF @@ROWCOUNT > 0
    PRINT '✓ Пароль обновлен для: admin';
ELSE
    PRINT '⚠ Пользователь не найден: admin';
GO

-- Исправление пароля manager
-- ВАЖНО: Используем N'...' для NVARCHAR, как в sp_CreateUser
UPDATE dbo.Users
SET PasswordHash = CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', N'Manager123!'), 2),
    UpdatedAt = GETDATE()
WHERE Login = 'manager' AND IsDeleted = 0;

IF @@ROWCOUNT > 0
    PRINT '✓ Пароль обновлен для: manager';
ELSE
    PRINT '⚠ Пользователь не найден: manager';
GO

-- Исправление пароля analyst
-- ВАЖНО: Используем N'...' для NVARCHAR, как в sp_CreateUser
UPDATE dbo.Users
SET PasswordHash = CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', N'Analyst123!'), 2),
    UpdatedAt = GETDATE()
WHERE Login = 'analyst' AND IsDeleted = 0;

IF @@ROWCOUNT > 0
    PRINT '✓ Пароль обновлен для: analyst';
ELSE
    PRINT '⚠ Пользователь не найден: analyst';
GO

-- Исправление пароля client1
-- ВАЖНО: Используем N'...' для NVARCHAR, как в sp_CreateUser
UPDATE dbo.Users
SET PasswordHash = CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', N'Client123!'), 2),
    UpdatedAt = GETDATE()
WHERE Login = 'client1' AND IsDeleted = 0;

IF @@ROWCOUNT > 0
    PRINT '✓ Пароль обновлен для: client1';
ELSE
    PRINT '⚠ Пользователь не найден: client1';
GO

-- Исправление пароля client2
-- ВАЖНО: Используем N'...' для NVARCHAR, как в sp_CreateUser
UPDATE dbo.Users
SET PasswordHash = CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', N'Client123!'), 2),
    UpdatedAt = GETDATE()
WHERE Login = 'client2' AND IsDeleted = 0;

IF @@ROWCOUNT > 0
    PRINT '✓ Пароль обновлен для: client2';
ELSE
    PRINT '⚠ Пользователь не найден: client2';
GO

-- Проверка: показываем хеши для проверки
PRINT '';
PRINT '=== Проверка хешей ===';
SELECT 
    Login,
    LEFT(PasswordHash, 20) + '...' AS PasswordHashPreview,
    LEN(PasswordHash) AS HashLength,
    UpdatedAt
FROM dbo.Users
WHERE Login IN ('admin', 'manager', 'analyst', 'client1', 'client2')
    AND IsDeleted = 0;
GO

PRINT '';
PRINT '=== Готово! Теперь можно войти с паролями: ===';
PRINT '  admin / Admin123!';
PRINT '  manager / Manager123!';
PRINT '  analyst / Analyst123!';
PRINT '  client1 / Client123!';
PRINT '  client2 / Client123!';
GO


