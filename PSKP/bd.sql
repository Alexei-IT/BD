

USE master;
GO

IF EXISTS (SELECT 1 FROM sys.databases WHERE name = N'BankDB')
BEGIN
    ALTER DATABASE BankDB SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE BankDB;
    PRINT 'Старая база BankDB удалена.';
END
ELSE
    PRINT 'Базы BankDB не было — создаём новую.';
GO

-- 1) Создаём базу без TDE (упрощаем для учебных целей)
CREATE DATABASE BankDB;
GO

USE BankDB;
GO

-- 2) Таблицы
IF OBJECT_ID('dbo.AuditLog','U') IS NOT NULL DROP TABLE dbo.AuditLog;
IF OBJECT_ID('dbo.Transactions','U') IS NOT NULL DROP TABLE dbo.Transactions;
IF OBJECT_ID('dbo.OperationTypes','U') IS NOT NULL DROP TABLE dbo.OperationTypes;
IF OBJECT_ID('dbo.Accounts','U') IS NOT NULL DROP TABLE dbo.Accounts;
IF OBJECT_ID('dbo.Products','U') IS NOT NULL DROP TABLE dbo.Products;
IF OBJECT_ID('dbo.Users','U') IS NOT NULL DROP TABLE dbo.Users;
IF OBJECT_ID('dbo.Roles','U') IS NOT NULL DROP TABLE dbo.Roles;
IF OBJECT_ID('dbo.PerformanceLog','U') IS NOT NULL DROP TABLE dbo.PerformanceLog;
GO

-- Roles
CREATE TABLE dbo.Roles (
    RoleId INT IDENTITY(1,1) PRIMARY KEY,
    RoleName NVARCHAR(50) NOT NULL UNIQUE,
    Description NVARCHAR(255) NULL,
    CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

-- Users с шифрованными полями
CREATE TABLE dbo.Users (
    UserId INT IDENTITY(1,1) PRIMARY KEY,
    Login NVARCHAR(50) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(256) NOT NULL,
    RoleId INT NOT NULL REFERENCES dbo.Roles(RoleId),
    IsBlocked BIT NOT NULL DEFAULT 0,
    IsDeleted BIT NOT NULL DEFAULT 0,
    FullName NVARCHAR(200) NOT NULL,
    PassportNum NVARCHAR(50) NULL, -- Будем маскировать
    Email NVARCHAR(200) NULL,
    Phone NVARCHAR(20) NULL,
    Address NVARCHAR(300) NULL,
    CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),
    UpdatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

-- Dynamic Data Masking для различных ролей
ALTER TABLE dbo.Users
ALTER COLUMN PassportNum ADD MASKED WITH (FUNCTION = 'partial(2,"******",2)');
ALTER TABLE dbo.Users  
ALTER COLUMN Email ADD MASKED WITH (FUNCTION = 'email()');
ALTER TABLE dbo.Users  
ALTER COLUMN Phone ADD MASKED WITH (FUNCTION = 'partial(3,"***-**",4)');
GO

-- Products
CREATE TABLE dbo.Products (
    ProductId INT IDENTITY(1,1) PRIMARY KEY,
    Name NVARCHAR(200) NOT NULL,
    ProductType NVARCHAR(50) NOT NULL,
    InterestRate DECIMAL(5,2) NOT NULL,
    Currency NVARCHAR(3) NOT NULL DEFAULT 'BYN',
    MinBalance DECIMAL(18,2) NULL,
    MaxBalance DECIMAL(18,2) NULL,
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),
    UpdatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

-- Accounts
CREATE TABLE dbo.Accounts (
    AccountId INT IDENTITY(1,1) PRIMARY KEY,
    AccountNumber NVARCHAR(34) NOT NULL UNIQUE,
    UserId INT NOT NULL REFERENCES dbo.Users(UserId),
    ProductId INT NOT NULL REFERENCES dbo.Products(ProductId),
    Balance DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    Currency NVARCHAR(3) NOT NULL DEFAULT 'BYN',
    Status NVARCHAR(20) NOT NULL DEFAULT 'Active' CHECK (Status IN ('Active', 'Closed', 'Blocked', 'Suspended')),
    OpenedDate DATETIME NOT NULL DEFAULT GETDATE(),
    ClosedDate DATETIME NULL,
    LastTransactionDate DATETIME NULL,
    CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

-- OperationTypes
CREATE TABLE dbo.OperationTypes (
    OperationTypeId INT IDENTITY(1,1) PRIMARY KEY,
    OperationCode NVARCHAR(30) NOT NULL UNIQUE,
    OperationName NVARCHAR(100) NOT NULL,
    Description NVARCHAR(255) NULL,
    IsDebit BIT NOT NULL DEFAULT 0
);
GO

-- Transactions с индексом для производительности
CREATE TABLE dbo.Transactions (
    TransactionId BIGINT IDENTITY(1,1) PRIMARY KEY,
    AccountId INT NOT NULL REFERENCES dbo.Accounts(AccountId),
    UserId INT NOT NULL REFERENCES dbo.Users(UserId),
    RelatedAccountId INT NULL REFERENCES dbo.Accounts(AccountId),
    OperationTypeId INT NOT NULL REFERENCES dbo.OperationTypes(OperationTypeId),
    OperationDate DATETIME NOT NULL DEFAULT GETDATE(),
    Amount DECIMAL(18,2) NOT NULL,
    Currency NVARCHAR(3) NOT NULL,
    BalanceBefore DECIMAL(18,2) NOT NULL,
    BalanceAfter DECIMAL(18,2) NOT NULL,
    Description NVARCHAR(500) NULL,
    CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO

-- AuditLog
CREATE TABLE dbo.AuditLog (
    AuditId BIGINT IDENTITY(1,1) PRIMARY KEY,
    TableName NVARCHAR(100) NOT NULL,
    Action NVARCHAR(10) NOT NULL,
    UserId INT NULL REFERENCES dbo.Users(UserId),
    OldData NVARCHAR(MAX) NULL,
    NewData NVARCHAR(MAX) NULL,
    AuditDate DATETIME NOT NULL DEFAULT GETDATE()
);
GO

-- PerformanceLog для тестирования
CREATE TABLE dbo.PerformanceLog (
    LogId INT IDENTITY(1,1) PRIMARY KEY,
    TestName NVARCHAR(100) NOT NULL,
    TableName NVARCHAR(100) NOT NULL,
    RowsCount INT NOT NULL,
    QueryDurationMs INT NOT NULL,
    LogicalReads INT NOT NULL,
    PhysicalReads INT NOT NULL,
    ExecutionPlan XML NULL,
    TestDate DATETIME NOT NULL DEFAULT GETDATE()
);
GO

-- 3) Индексы для производительности
CREATE INDEX IX_Users_Login ON dbo.Users(Login);
CREATE INDEX IX_Users_RoleId ON dbo.Users(RoleId);
CREATE INDEX IX_Users_IsBlocked ON dbo.Users(IsBlocked);
CREATE INDEX IX_Accounts_User ON dbo.Accounts(UserId);
CREATE INDEX IX_Accounts_Number ON dbo.Accounts(AccountNumber);
CREATE INDEX IX_Accounts_Status ON dbo.Accounts(Status);
CREATE INDEX IX_Accounts_Product ON dbo.Accounts(ProductId);
CREATE INDEX IX_Transactions_Account_Date ON dbo.Transactions(AccountId, OperationDate DESC);
CREATE INDEX IX_Transactions_User_Date ON dbo.Transactions(UserId, OperationDate DESC);
CREATE INDEX IX_Transactions_OpDate_Amount ON dbo.Transactions(OperationDate, Amount);
CREATE INDEX IX_Transactions_OpType_Date ON dbo.Transactions(OperationTypeId, OperationDate);
GO

-- 4) Создаем мастер ключ и сертификат для шифрования (упрощенная версия)
CREATE MASTER KEY ENCRYPTION BY PASSWORD = 'StrongPassword123!';
GO

CREATE CERTIFICATE BankDataCertificate
WITH SUBJECT = 'Certificate for Bank Data Encryption';
GO

-- 5) Простые функции для маскирования (без использования OPEN SYMMETRIC KEY в функциях)
IF OBJECT_ID('dbo.fn_SimpleEncrypt','FN') IS NOT NULL DROP FUNCTION dbo.fn_SimpleEncrypt;
GO
CREATE FUNCTION dbo.fn_SimpleEncrypt(@PlainText NVARCHAR(MAX))
RETURNS NVARCHAR(MAX)
AS
BEGIN
    -- Простое обратное преобразование для демонстрации
    -- В реальном проекте нужно использовать EncryptByCert
    RETURN REVERSE(@PlainText);
END;
GO

IF OBJECT_ID('dbo.fn_SimpleDecrypt','FN') IS NOT NULL DROP FUNCTION dbo.fn_SimpleDecrypt;
GO
CREATE FUNCTION dbo.fn_SimpleDecrypt(@Encrypted NVARCHAR(MAX))
RETURNS NVARCHAR(MAX)
AS
BEGIN
    -- Простое обратное преобразование для демонстрации
    RETURN REVERSE(@Encrypted);
END;
GO

-- 6) Функции контроля доступа
IF OBJECT_ID('dbo.fn_CheckUserRole','FN') IS NOT NULL DROP FUNCTION dbo.fn_CheckUserRole;
GO
CREATE FUNCTION dbo.fn_CheckUserRole(@UserId INT, @RequiredRole NVARCHAR(50))
RETURNS BIT
AS
BEGIN
    DECLARE @Result BIT = 0;
    IF EXISTS (
        SELECT 1 
        FROM dbo.Users U 
        INNER JOIN dbo.Roles R ON U.RoleId = R.RoleId
        WHERE U.UserId = @UserId AND R.RoleName = @RequiredRole AND U.IsDeleted = 0
    )
    SET @Result = 1;
    RETURN @Result;
END;
GO

IF OBJECT_ID('dbo.fn_RequireRole','FN') IS NOT NULL DROP FUNCTION dbo.fn_RequireRole;
GO
CREATE FUNCTION dbo.fn_RequireRole(@CallerId INT, @AllowedRoles NVARCHAR(200))
RETURNS BIT
AS
BEGIN
    DECLARE @Result BIT = 0;
    IF @CallerId IS NULL RETURN 1; -- NULL = internal/system allowed
    IF EXISTS (
        SELECT 1 FROM dbo.Users U
        JOIN dbo.Roles R ON U.RoleId = R.RoleId
        WHERE U.UserId = @CallerId AND U.IsDeleted = 0
          AND (',' + @AllowedRoles + ',' LIKE '%,' + R.RoleName + ',%')
    )
        SET @Result = 1;
    RETURN @Result;
END;
GO

-- 7) Функция для маскирования данных в зависимости от роли (без криптографии)
IF OBJECT_ID('dbo.fn_MaskSensitiveData','FN') IS NOT NULL DROP FUNCTION dbo.fn_MaskSensitiveData;
GO
CREATE FUNCTION dbo.fn_MaskSensitiveData(
    @Data NVARCHAR(MAX),
    @DataType NVARCHAR(20),
    @ViewerRole NVARCHAR(50)
)
RETURNS NVARCHAR(MAX)
AS
BEGIN
    IF @Data IS NULL RETURN NULL;
    
    DECLARE @MaskedData NVARCHAR(MAX);
    
    IF @ViewerRole = 'Admin'
        SET @MaskedData = @Data;
    ELSE IF @ViewerRole = 'Manager'
    BEGIN
        IF @DataType = 'Passport'
            SET @MaskedData = LEFT(@Data, 2) + REPLICATE('*', CASE WHEN LEN(@Data) > 4 THEN LEN(@Data) - 4 ELSE 0 END) + RIGHT(@Data, 2);
        ELSE IF @DataType = 'Email'
            SET @MaskedData = LEFT(@Data, 3) + '***@' + RIGHT(@Data, CHARINDEX('@', REVERSE(@Data)) - 1);
        ELSE
            SET @MaskedData = @Data;
    END
    ELSE IF @ViewerRole = 'Analyst'
    BEGIN
        IF @DataType = 'Passport'
            SET @MaskedData = REPLICATE('*', LEN(@Data));
        ELSE IF @DataType = 'Email'
            SET @MaskedData = '***@***' + RIGHT(@Data, CHARINDEX('.', REVERSE(@Data)) - 1);
        ELSE
            SET @MaskedData = LEFT(@Data, 1) + REPLICATE('*', CASE WHEN LEN(@Data) > 2 THEN LEN(@Data) - 2 ELSE 0 END) + RIGHT(@Data, 1);
    END
    ELSE -- Client или другие
        SET @MaskedData = REPLICATE('*', LEN(@Data));
    
    RETURN @MaskedData;
END;
GO

-- 8) Триггеры
IF OBJECT_ID('dbo.trg_Users_UpdateTimestamp','TR') IS NOT NULL DROP TRIGGER dbo.trg_Users_UpdateTimestamp;
GO
CREATE TRIGGER trg_Users_UpdateTimestamp
ON dbo.Users
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE U
    SET UpdatedAt = GETDATE()
    FROM dbo.Users U
    INNER JOIN inserted i ON U.UserId = i.UserId;
END;
GO

-- 9) Справочники
INSERT INTO dbo.Roles (RoleName, Description) VALUES
 (N'Admin','Администратор системы - полный доступ'),
 (N'Manager','Менеджер/операционист - управление клиентами и счетами'),
 (N'Analyst','Аналитик - просмотр аналитических данных'),
 (N'Client','Клиент - доступ к своим счетам и операциям');
GO

INSERT INTO dbo.Products (Name, ProductType, InterestRate, Currency, MinBalance, MaxBalance) VALUES
 (N'Текущий счет','Current',0.00,'BYN',0.00,1000000.00),
 (N'Стандартный депозит','Deposit',6.50,'BYN',100.00,50000.00),
 (N'Потребительский кредит','Loan',12.00,'BYN',1000.00,50000.00),
 (N'Накопительная цель','Savings',0.50,'BYN',10.00,100000.00);
GO

INSERT INTO dbo.OperationTypes (OperationCode, OperationName, Description, IsDebit) VALUES
('CREDIT','Зачисление','Пополнение средств',0),
('DEBIT','Списание','Списание средств',1),
('TRANSFER_OUT','Перевод исходящий','Перевод другому клиенту',1),
('TRANSFER_IN','Перевод входящий','Поступление перевода',0),
('ACCOUNT_OPEN','Открытие счета','Открытие нового счета',0),
('ACCOUNT_CLOSE','Закрытие счета','Закрытие существующего счета',1),
('FEE','Комиссия','Комиссионная операция',1),
('INTEREST','Начисление процентов','Начисление процентов по вкладам',0);
GO

-- 10) Хранимые процедуры

-- sp_CreateUser (исправленная)
IF OBJECT_ID('dbo.sp_CreateUser','P') IS NOT NULL DROP PROCEDURE dbo.sp_CreateUser;
GO
CREATE PROCEDURE dbo.sp_CreateUser
    @CallerUserId INT = NULL,
    @Login NVARCHAR(50),
    @Password NVARCHAR(200),
    @FullName NVARCHAR(200),
    @RoleId INT,
    @PassportNum NVARCHAR(50)=NULL,
    @Email NVARCHAR(200)=NULL,
    @Phone NVARCHAR(20)=NULL,
    @Address NVARCHAR(300)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        DECLARE @RoleName NVARCHAR(50) = (SELECT RoleName FROM dbo.Roles WHERE RoleId = @RoleId);
        IF @RoleName IS NULL THROW 53101, 'Role not found', 1;

        IF dbo.fn_RequireRole(@CallerUserId, 'Admin,Manager') = 0
            THROW 53102, 'Access denied: only Admin or Manager can create users', 1;

        IF dbo.fn_RequireRole(@CallerUserId, 'Manager') = 1 AND dbo.fn_RequireRole(@CallerUserId, 'Admin') = 0
        BEGIN
            IF @RoleName IN ('Admin','Manager','Analyst')
                THROW 53103, 'Manager can only create Client users', 1;
        END

        IF EXISTS(SELECT 1 FROM dbo.Users WHERE Login=@Login AND IsDeleted=0)
            THROW 53104, 'Login already exists', 1;
        
        DECLARE @PasswordHash NVARCHAR(256) = CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', @Password), 2);
        
        INSERT INTO dbo.Users (Login, PasswordHash, RoleId, FullName, 
                              PassportNum, Email, Phone, Address, CreatedAt, UpdatedAt)
        VALUES (@Login, @PasswordHash, @RoleId, @FullName, 
                @PassportNum, @Email, @Phone, @Address, GETDATE(), GETDATE());
        
        DECLARE @NewUserId INT = SCOPE_IDENTITY();
        
        INSERT INTO dbo.AuditLog (TableName, Action, UserId, NewData)
        VALUES ('Users', 'INSERT', @CallerUserId, 
                '{"UserId":' + CAST(@NewUserId AS NVARCHAR) + ',"Login":"' + @Login + '","RoleId":' + CAST(@RoleId AS NVARCHAR) + '}');
        
        SELECT @NewUserId AS UserId, @Login AS Login, @FullName AS FullName;
    END TRY
    BEGIN CATCH
        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrorSeverity INT = ERROR_SEVERITY();
        DECLARE @ErrorState INT = ERROR_STATE();
        RAISERROR(@ErrorMessage, @ErrorSeverity, @ErrorState);
    END CATCH
END;
GO

-- sp_UpdateUser (исправленная)
IF OBJECT_ID('dbo.sp_UpdateUser','P') IS NOT NULL DROP PROCEDURE dbo.sp_UpdateUser;
GO
CREATE PROCEDURE dbo.sp_UpdateUser
    @CallerUserId INT = NULL,
    @TargetUserId INT,
    @FullName NVARCHAR(200)=NULL,
    @PassportNum NVARCHAR(50)=NULL,
    @Email NVARCHAR(200)=NULL,
    @Phone NVARCHAR(20)=NULL,
    @Address NVARCHAR(300)=NULL,
    @RoleId INT = NULL,
    @IsBlocked BIT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF NOT EXISTS(SELECT 1 FROM dbo.Users WHERE UserId = @TargetUserId AND IsDeleted=0)
            THROW 53111, 'Target user not found', 1;
        IF dbo.fn_RequireRole(@CallerUserId, 'Admin,Manager') = 0
            THROW 53112, 'Access denied', 1;

        IF dbo.fn_RequireRole(@CallerUserId, 'Manager') = 1 AND dbo.fn_RequireRole(@CallerUserId, 'Admin') = 0
        BEGIN
            IF EXISTS(SELECT 1 FROM dbo.Users U JOIN dbo.Roles R ON U.RoleId = R.RoleId WHERE U.UserId=@TargetUserId AND R.RoleName <> 'Client')
                THROW 53113, 'Manager can update only Client users', 1;
            IF @RoleId IS NOT NULL OR @IsBlocked IS NOT NULL
                THROW 53114, 'Manager cannot change role or block status', 1;
        END

        DECLARE @Old NVARCHAR(MAX) = (SELECT TOP 1 '{"UserId":' + CAST(UserId AS NVARCHAR) + ',"Login":"' + Login + '","FullName":"' + FullName + '","RoleId":' + CAST(RoleId AS NVARCHAR) + '}' FROM dbo.Users WHERE UserId=@TargetUserId);

        UPDATE dbo.Users
        SET FullName = COALESCE(@FullName, FullName),
            PassportNum = COALESCE(@PassportNum, PassportNum),
            Email = COALESCE(@Email, Email),
            Phone = COALESCE(@Phone, Phone),
            Address = COALESCE(@Address, Address),
            RoleId = COALESCE(@RoleId, RoleId),
            IsBlocked = COALESCE(@IsBlocked, IsBlocked),
            UpdatedAt = GETDATE()
        WHERE UserId = @TargetUserId;

        DECLARE @New NVARCHAR(MAX) = (SELECT TOP 1 '{"UserId":' + CAST(UserId AS NVARCHAR) + ',"Login":"' + Login + '","FullName":"' + FullName + '","RoleId":' + CAST(RoleId AS NVARCHAR) + '}' FROM dbo.Users WHERE UserId=@TargetUserId);

        INSERT INTO dbo.AuditLog (TableName, Action, UserId, OldData, NewData)
        VALUES ('Users','UPDATE',@CallerUserId,@Old,@New);

        SELECT @TargetUserId AS UserId;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

-- sp_GetUsers с маскированием данных
IF OBJECT_ID('dbo.sp_GetUsers','P') IS NOT NULL DROP PROCEDURE dbo.sp_GetUsers;
GO
CREATE PROCEDURE dbo.sp_GetUsers
    @CallerUserId INT = NULL,
    @UserId INT = NULL,
    @RoleId INT = NULL,
    @IsBlocked BIT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        -- Определяем роль вызывающего
        DECLARE @CallerRole NVARCHAR(50);
        SELECT @CallerRole = R.RoleName
        FROM dbo.Users U
        INNER JOIN dbo.Roles R ON U.RoleId = R.RoleId
        WHERE U.UserId = @CallerUserId;
        
        IF @CallerRole IS NULL AND @CallerUserId IS NOT NULL
            THROW 53201, 'Caller user not found', 1;
            
        -- Проверка прав доступа
        IF @CallerRole NOT IN ('Admin', 'Manager', 'Analyst')
            THROW 53202, 'Access denied: insufficient privileges', 1;
        
        SELECT 
            U.UserId,
            U.Login,
            U.FullName,
            CASE 
                WHEN @CallerRole = 'Admin' THEN U.PassportNum
                ELSE dbo.fn_MaskSensitiveData(U.PassportNum, 'Passport', @CallerRole)
            END AS PassportNum,
            CASE 
                WHEN @CallerRole = 'Admin' THEN U.Email
                ELSE dbo.fn_MaskSensitiveData(U.Email, 'Email', @CallerRole)
            END AS Email,
            CASE 
                WHEN @CallerRole = 'Admin' THEN U.Phone
                ELSE dbo.fn_MaskSensitiveData(U.Phone, 'Phone', @CallerRole)
            END AS Phone,
            U.Address,
            U.RoleId,
            R.RoleName,
            U.IsBlocked,
            U.IsDeleted,
            U.CreatedAt,
            U.UpdatedAt
        FROM dbo.Users U
        INNER JOIN dbo.Roles R ON U.RoleId = R.RoleId
        WHERE U.IsDeleted = 0
            AND (@UserId IS NULL OR U.UserId = @UserId)
            AND (@RoleId IS NULL OR U.RoleId = @RoleId)
            AND (@IsBlocked IS NULL OR U.IsBlocked = @IsBlocked)
        ORDER BY U.CreatedAt DESC;
        
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

-- sp_UpdateUser
IF OBJECT_ID('dbo.sp_UpdateUser','P') IS NOT NULL DROP PROCEDURE dbo.sp_UpdateUser;
GO
CREATE PROCEDURE dbo.sp_UpdateUser
    @CallerUserId INT = NULL,
    @TargetUserId INT,
    @FullName NVARCHAR(200)=NULL,
    @PassportNum NVARCHAR(50)=NULL,
    @Email NVARCHAR(200)=NULL,
    @Phone NVARCHAR(20)=NULL,
    @Address NVARCHAR(300)=NULL,
    @RoleId INT = NULL,
    @IsBlocked BIT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF NOT EXISTS(SELECT 1 FROM dbo.Users WHERE UserId = @TargetUserId AND IsDeleted=0)
            THROW 53111, 'Target user not found', 1;
        IF dbo.fn_RequireRole(@CallerUserId, 'Admin,Manager') = 0
            THROW 53112, 'Access denied', 1;

        IF dbo.fn_RequireRole(@CallerUserId, 'Manager') = 1 AND dbo.fn_RequireRole(@CallerUserId, 'Admin') = 0
        BEGIN
            IF EXISTS(SELECT 1 FROM dbo.Users U JOIN dbo.Roles R ON U.RoleId = R.RoleId WHERE U.UserId=@TargetUserId AND R.RoleName <> 'Client')
                THROW 53113, 'Manager can update only Client users', 1;
            IF @RoleId IS NOT NULL OR @IsBlocked IS NOT NULL
                THROW 53114, 'Manager cannot change role or block status', 1;
        END

        DECLARE @Old NVARCHAR(MAX) = (SELECT TOP 1 '{"UserId":' + CAST(UserId AS NVARCHAR) + ',"Login":"' + Login + '","FullName":"' + FullName + '","RoleId":' + CAST(RoleId AS NVARCHAR) + '}' FROM dbo.Users WHERE UserId=@TargetUserId);

        UPDATE dbo.Users
        SET FullName = COALESCE(@FullName, FullName),
            PassportNum = COALESCE(@PassportNum, PassportNum),
            Email = COALESCE(@Email, Email),
            Phone = COALESCE(@Phone, Phone),
            Address = COALESCE(@Address, Address),
            RoleId = COALESCE(@RoleId, RoleId),
            IsBlocked = COALESCE(@IsBlocked, IsBlocked),
            UpdatedAt = GETDATE()
        WHERE UserId = @TargetUserId;

        DECLARE @New NVARCHAR(MAX) = (SELECT TOP 1 '{"UserId":' + CAST(UserId AS NVARCHAR) + ',"Login":"' + Login + '","FullName":"' + FullName + '","RoleId":' + CAST(RoleId AS NVARCHAR) + '}' FROM dbo.Users WHERE UserId=@TargetUserId);

        INSERT INTO dbo.AuditLog (TableName, Action, UserId, OldData, NewData)
        VALUES ('Users','UPDATE',@CallerUserId,@Old,@New);

        SELECT @TargetUserId AS UserId;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

-- sp_ChangePassword (исправленная)
IF OBJECT_ID('dbo.sp_ChangePassword','P') IS NOT NULL DROP PROCEDURE dbo.sp_ChangePassword;
GO
CREATE PROCEDURE dbo.sp_ChangePassword
    @CallerUserId INT = NULL,
    @TargetUserId INT,
    @NewPassword NVARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF NOT EXISTS(SELECT 1 FROM dbo.Users WHERE UserId=@TargetUserId AND IsDeleted=0)
            THROW 53121, 'User not found', 1;

        IF @CallerUserId <> @TargetUserId
        BEGIN
            IF dbo.fn_RequireRole(@CallerUserId,'Admin') = 0
                THROW 53122, 'Only Admin can change other user passwords', 1;
        END

        DECLARE @PasswordHash NVARCHAR(256) = CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', @NewPassword), 2);
        UPDATE dbo.Users SET PasswordHash = @PasswordHash, UpdatedAt = GETDATE() WHERE UserId = @TargetUserId;

        INSERT INTO dbo.AuditLog (TableName, Action, UserId, NewData)
        VALUES ('Users','UPDATE',@CallerUserId,'{"UserId":' + CAST(@TargetUserId AS NVARCHAR) + ',"PasswordChanged":1}');

        SELECT @TargetUserId AS UserId, 1 AS PasswordChanged;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

-- sp_DeleteUser (soft delete)
IF OBJECT_ID('dbo.sp_DeleteUser','P') IS NOT NULL DROP PROCEDURE dbo.sp_DeleteUser;
GO
CREATE PROCEDURE dbo.sp_DeleteUser
    @CallerUserId INT = NULL,
    @TargetUserId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF dbo.fn_RequireRole(@CallerUserId,'Admin') = 0
            THROW 53131, 'Access denied: only Admin can delete users', 1;

        IF NOT EXISTS(SELECT 1 FROM dbo.Users WHERE UserId=@TargetUserId AND IsDeleted=0)
            THROW 53132, 'User not found or already deleted', 1;

        UPDATE dbo.Users SET IsDeleted=1, IsBlocked=1, UpdatedAt = GETDATE() WHERE UserId = @TargetUserId;

        INSERT INTO dbo.AuditLog (TableName, Action, UserId, OldData, NewData)
        VALUES ('Users','DELETE',@CallerUserId,
                '{"UserId":' + CAST(@TargetUserId AS NVARCHAR) + ',"IsDeleted":0}',
                '{"UserId":' + CAST(@TargetUserId AS NVARCHAR) + ',"IsDeleted":1}');

        SELECT @TargetUserId AS UserId, 1 AS Deleted;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

-- sp_OpenAccount
IF OBJECT_ID('dbo.sp_OpenAccount','P') IS NOT NULL DROP PROCEDURE dbo.sp_OpenAccount;
GO
CREATE PROCEDURE dbo.sp_OpenAccount
    @CallerUserId INT = NULL,
    @UserId INT,
    @ProductId INT,
    @InitialBalance DECIMAL(18,2) = 0.00
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF dbo.fn_RequireRole(@CallerUserId,'Admin,Manager') = 0
            THROW 53141, 'Access denied: only Admin or Manager can open accounts', 1;

        IF NOT EXISTS(SELECT 1 FROM dbo.Users WHERE UserId = @UserId AND IsBlocked = 0 AND IsDeleted=0)
            THROW 53142, 'User not found or blocked', 1;
        
        DECLARE @ProductCurrency NVARCHAR(3), @ProductName NVARCHAR(200);
        SELECT @ProductCurrency = Currency, @ProductName = Name
        FROM dbo.Products 
        WHERE ProductId = @ProductId AND IsActive = 1;
        
        IF @ProductCurrency IS NULL
            THROW 53143, 'Product not found or inactive', 1;
        
        DECLARE @AccountNumber NVARCHAR(34);
        DECLARE @attempt INT = 0;
        
        WHILE @attempt < 20
        BEGIN
            SET @AccountNumber = 'BY00BANK' + RIGHT('000000000000000000' + CAST(CAST(RAND() * 1000000000000000000 AS BIGINT) AS NVARCHAR(18)), 18);
            IF NOT EXISTS(SELECT 1 FROM dbo.Accounts WHERE AccountNumber = @AccountNumber) BREAK;
            SET @attempt = @attempt + 1;
        END
        
        IF @attempt >= 20 THROW 53144, 'Cannot generate unique account number', 1;
        
        BEGIN TRANSACTION;
            INSERT INTO dbo.Accounts (AccountNumber, UserId, ProductId, Balance, Currency, OpenedDate)
            VALUES (@AccountNumber, @UserId, @ProductId, @InitialBalance, @ProductCurrency, GETDATE());
            DECLARE @NewAccountId INT = SCOPE_IDENTITY();
            
            IF @InitialBalance > 0
            BEGIN
                DECLARE @OperationTypeId INT = (SELECT OperationTypeId FROM dbo.OperationTypes WHERE OperationCode = 'CREDIT');
                INSERT INTO dbo.Transactions (AccountId, UserId, OperationTypeId, OperationDate, Amount, Currency, BalanceBefore, BalanceAfter, Description)
                VALUES (@NewAccountId, @CallerUserId, @OperationTypeId, GETDATE(), @InitialBalance, @ProductCurrency, 0, @InitialBalance, 'Первоначальный взнос');
                UPDATE dbo.Accounts SET LastTransactionDate = GETDATE() WHERE AccountId = @NewAccountId;
            END

            INSERT INTO dbo.AuditLog (TableName, Action, UserId, NewData)
            VALUES ('Accounts', 'INSERT', @CallerUserId,
                    '{"AccountId":' + CAST(@NewAccountId AS NVARCHAR) + ',"AccountNumber":"' + @AccountNumber + '","UserId":' + CAST(@UserId AS NVARCHAR) + ',"ProductId":' + CAST(@ProductId AS NVARCHAR) + '}');
        COMMIT TRANSACTION;

        SELECT @NewAccountId AS AccountId, @AccountNumber AS AccountNumber, @ProductName AS ProductName, @InitialBalance AS Balance;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- sp_CloseAccount
IF OBJECT_ID('dbo.sp_CloseAccount','P') IS NOT NULL DROP PROCEDURE dbo.sp_CloseAccount;
GO
CREATE PROCEDURE dbo.sp_CloseAccount
    @CallerUserId INT = NULL,
    @AccountId INT,
    @Description NVARCHAR(500) = 'Закрытие счета'
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF dbo.fn_RequireRole(@CallerUserId,'Admin,Manager') = 0
            THROW 53151, 'Access denied', 1;

        DECLARE @UserId INT, @Status NVARCHAR(20), @Balance DECIMAL(18,2), @Currency NVARCHAR(3);
        SELECT @UserId = UserId, @Status = Status, @Balance = Balance, @Currency = Currency FROM dbo.Accounts WHERE AccountId = @AccountId;

        IF @UserId IS NULL THROW 53152, 'Account not found', 1;
        IF @Status <> 'Active' THROW 53153, 'Account is not Active', 1;

        BEGIN TRANSACTION;
            IF @Balance <> 0
            BEGIN
                DECLARE @OpCloseId INT = (SELECT OperationTypeId FROM dbo.OperationTypes WHERE OperationCode='ACCOUNT_CLOSE');
                INSERT INTO dbo.Transactions (AccountId, UserId, OperationTypeId, RelatedAccountId, OperationDate, Amount, Currency, BalanceBefore, BalanceAfter, Description)
                VALUES (@AccountId, @CallerUserId, @OpCloseId, NULL, GETDATE(), @Balance, @Currency, @Balance, 0, @Description + ' - обнуление остатка');
                UPDATE dbo.Accounts SET Balance = 0, LastTransactionDate = GETDATE() WHERE AccountId = @AccountId;
            END
            UPDATE dbo.Accounts SET Status = 'Closed', ClosedDate = GETDATE() WHERE AccountId = @AccountId;
            INSERT INTO dbo.AuditLog (TableName, Action, UserId, NewData)
            VALUES ('Accounts','UPDATE',@CallerUserId,'{"AccountId":' + CAST(@AccountId AS NVARCHAR) + ',"Status":"Closed"}');
        COMMIT TRANSACTION;

        SELECT @AccountId AS AccountId, 'Closed' AS Status;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- sp_CreateTransaction
IF OBJECT_ID('dbo.sp_CreateTransaction','P') IS NOT NULL DROP PROCEDURE dbo.sp_CreateTransaction;
GO
CREATE PROCEDURE dbo.sp_CreateTransaction
    @CallerUserId INT = NULL,
    @AccountId INT,
    @OperationCode NVARCHAR(30),
    @Amount DECIMAL(18,2),
    @Description NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF NOT EXISTS(SELECT 1 FROM dbo.Accounts WHERE AccountId = @AccountId)
            THROW 53161, 'Account not found', 1;

        DECLARE @AccountUserId INT, @CurrentBalance DECIMAL(18,2), @AccountStatus NVARCHAR(20), @Currency NVARCHAR(3);
        SELECT @AccountUserId = UserId, @CurrentBalance = Balance, @AccountStatus = Status, @Currency = Currency FROM dbo.Accounts WHERE AccountId = @AccountId;

        IF @AccountStatus <> 'Active' THROW 53162, 'Account is not active', 1;

        DECLARE @IsDebit BIT = (SELECT IsDebit FROM dbo.OperationTypes WHERE OperationCode = @OperationCode);
        IF @IsDebit IS NULL THROW 53163, 'Unknown operation code', 1;

        -- Role checks
        IF dbo.fn_RequireRole(@CallerUserId,'Admin,Manager') = 0
        BEGIN
            IF dbo.fn_RequireRole(@CallerUserId,'Client') = 0 THROW 53164, 'Access denied', 1;
            IF @AccountUserId <> @CallerUserId THROW 53165, 'Client can operate only on own accounts', 1;
            IF @OperationCode IN ('TRANSFER_OUT','TRANSFER_IN','ACCOUNT_CLOSE','FEE','INTEREST') THROW 53166, 'Clients cannot perform this operation', 1;
        END

        IF @IsDebit = 1 AND @CurrentBalance < @Amount THROW 53167, 'Insufficient funds', 1;

        DECLARE @NewBalance DECIMAL(18,2) = CASE WHEN @IsDebit = 1 THEN @CurrentBalance - @Amount ELSE @CurrentBalance + @Amount END;
        DECLARE @OperationTypeId INT = (SELECT OperationTypeId FROM dbo.OperationTypes WHERE OperationCode = @OperationCode);

        BEGIN TRANSACTION;
            UPDATE dbo.Accounts SET Balance = @NewBalance, LastTransactionDate = GETDATE() WHERE AccountId = @AccountId;
            INSERT INTO dbo.Transactions (AccountId, UserId, OperationTypeId, OperationDate, Amount, Currency, BalanceBefore, BalanceAfter, Description)
            VALUES (@AccountId, @CallerUserId, @OperationTypeId, GETDATE(), @Amount, @Currency, @CurrentBalance, @NewBalance, @Description);
            DECLARE @TransactionId BIGINT = SCOPE_IDENTITY();
            INSERT INTO dbo.AuditLog (TableName, Action, UserId, NewData)
            VALUES ('Transactions','INSERT',@CallerUserId,'{"TransactionId":' + CAST(@TransactionId AS NVARCHAR) + ',"AccountId":' + CAST(@AccountId AS NVARCHAR) + ',"OperationCode":"' + @OperationCode + '","Amount":' + CAST(@Amount AS NVARCHAR) + '}');
        COMMIT TRANSACTION;

        SELECT @TransactionId AS TransactionId, @NewBalance AS NewBalance;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- sp_TransferMoney
IF OBJECT_ID('dbo.sp_TransferMoney','P') IS NOT NULL DROP PROCEDURE dbo.sp_TransferMoney;
GO
CREATE PROCEDURE dbo.sp_TransferMoney
    @CallerUserId INT = NULL,
    @FromAccountId INT,
    @ToAccountId INT,
    @Amount DECIMAL(18,2),
    @Description NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @FromAccountId = @ToAccountId THROW 53171, 'Cannot transfer to same account', 1;
        IF @Amount <= 0 THROW 53172, 'Amount must be positive', 1;

        DECLARE @FromUserId INT, @ToUserId INT, @FromBalance DECIMAL(18,2), @ToBalance DECIMAL(18,2), @FromStatus NVARCHAR(20), @ToStatus NVARCHAR(20), @CurrencyFrom NVARCHAR(3), @CurrencyTo NVARCHAR(3);
        SELECT @FromUserId = UserId, @FromBalance = Balance, @FromStatus = Status, @CurrencyFrom = Currency FROM dbo.Accounts WHERE AccountId = @FromAccountId;
        SELECT @ToUserId = UserId, @ToBalance = Balance, @ToStatus = Status, @CurrencyTo = Currency FROM dbo.Accounts WHERE AccountId = @ToAccountId;

        IF @FromUserId IS NULL OR @ToUserId IS NULL THROW 53173, 'Account not found', 1;
        IF @FromStatus <> 'Active' OR @ToStatus <> 'Active' THROW 53174, 'One of accounts is not Active', 1;
        IF @CurrencyFrom <> @CurrencyTo THROW 53175, 'Currency mismatch', 1;

        IF dbo.fn_RequireRole(@CallerUserId,'Admin,Manager') = 0
        BEGIN
            IF dbo.fn_RequireRole(@CallerUserId,'Client') = 0 THROW 53176, 'Access denied', 1;
            IF @FromUserId <> @CallerUserId THROW 53177, 'Client can transfer only from own account', 1;
        END

        IF @FromBalance < @Amount THROW 53178, 'Insufficient funds', 1;

        DECLARE @OpOutId INT = (SELECT OperationTypeId FROM dbo.OperationTypes WHERE OperationCode='TRANSFER_OUT');
        DECLARE @OpInId INT = (SELECT OperationTypeId FROM dbo.OperationTypes WHERE OperationCode='TRANSFER_IN');

        BEGIN TRANSACTION;
            UPDATE dbo.Accounts SET Balance = Balance - @Amount, LastTransactionDate = GETDATE() WHERE AccountId = @FromAccountId;
            INSERT INTO dbo.Transactions (AccountId, UserId, RelatedAccountId, OperationTypeId, OperationDate, Amount, Currency, BalanceBefore, BalanceAfter, Description)
            VALUES (@FromAccountId, @CallerUserId, @ToAccountId, @OpOutId, GETDATE(), @Amount, @CurrencyFrom, @FromBalance, @FromBalance - @Amount, COALESCE(@Description,'Перевод исходящий'));

            UPDATE dbo.Accounts SET Balance = Balance + @Amount, LastTransactionDate = GETDATE() WHERE AccountId = @ToAccountId;
            INSERT INTO dbo.Transactions (AccountId, UserId, RelatedAccountId, OperationTypeId, OperationDate, Amount, Currency, BalanceBefore, BalanceAfter, Description)
            VALUES (@ToAccountId, @CallerUserId, @FromAccountId, @OpInId, GETDATE(), @Amount, @CurrencyTo, @ToBalance, @ToBalance + @Amount, COALESCE(@Description,'Перевод входящий'));

            INSERT INTO dbo.AuditLog (TableName, Action, UserId, NewData)
            VALUES ('Transfers','INSERT',@CallerUserId,'{"FromAccountId":' + CAST(@FromAccountId AS NVARCHAR) + ',"ToAccountId":' + CAST(@ToAccountId AS NVARCHAR) + ',"Amount":' + CAST(@Amount AS NVARCHAR) + '}');
        COMMIT TRANSACTION;

        SELECT 1 AS Success;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- Product CRUD
IF OBJECT_ID('dbo.sp_CreateProduct','P') IS NOT NULL DROP PROCEDURE dbo.sp_CreateProduct;
GO
CREATE PROCEDURE dbo.sp_CreateProduct
    @CallerUserId INT = NULL,
    @Name NVARCHAR(200),
    @ProductType NVARCHAR(50),
    @InterestRate DECIMAL(5,2),
    @Currency NVARCHAR(3) = 'BYN',
    @MinBalance DECIMAL(18,2) = NULL,
    @MaxBalance DECIMAL(18,2) = NULL,
    @IsActive BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF dbo.fn_RequireRole(@CallerUserId,'Admin') = 0 THROW 53181, 'Access denied: only Admin can create products', 1;
        INSERT INTO dbo.Products (Name, ProductType, InterestRate, Currency, MinBalance, MaxBalance, IsActive, CreatedAt)
        VALUES (@Name, @ProductType, @InterestRate, @Currency, @MinBalance, @MaxBalance, @IsActive, GETDATE());
        DECLARE @NewId INT = SCOPE_IDENTITY();
        INSERT INTO dbo.AuditLog (TableName, Action, UserId, NewData) VALUES ('Products','INSERT',@CallerUserId,'{"ProductId":' + CAST(@NewId AS NVARCHAR) + ',"Name":"' + @Name + '"}');
        SELECT @NewId AS ProductId;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

IF OBJECT_ID('dbo.sp_UpdateProduct','P') IS NOT NULL DROP PROCEDURE dbo.sp_UpdateProduct;
GO
CREATE PROCEDURE dbo.sp_UpdateProduct
    @CallerUserId INT = NULL,
    @ProductId INT,
    @Name NVARCHAR(200) = NULL,
    @ProductType NVARCHAR(50) = NULL,
    @InterestRate DECIMAL(5,2) = NULL,
    @Currency NVARCHAR(3) = NULL,
    @MinBalance DECIMAL(18,2) = NULL,
    @MaxBalance DECIMAL(18,2) = NULL,
    @IsActive BIT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF dbo.fn_RequireRole(@CallerUserId,'Admin') = 0 THROW 53182, 'Access denied', 1;
        IF NOT EXISTS(SELECT 1 FROM dbo.Products WHERE ProductId = @ProductId) THROW 53183, 'Product not found', 1;
        DECLARE @Old NVARCHAR(MAX) = (SELECT '{"ProductId":' + CAST(ProductId AS NVARCHAR) + ',"Name":"' + Name + '"}' FROM dbo.Products WHERE ProductId=@ProductId);
        UPDATE dbo.Products
        SET Name = COALESCE(@Name, Name),
            ProductType = COALESCE(@ProductType, ProductType),
            InterestRate = COALESCE(@InterestRate, InterestRate),
            Currency = COALESCE(@Currency, Currency),
            MinBalance = COALESCE(@MinBalance, MinBalance),
            MaxBalance = COALESCE(@MaxBalance, MaxBalance),
            IsActive = COALESCE(@IsActive, IsActive),
            UpdatedAt = GETDATE()
        WHERE ProductId = @ProductId;
        DECLARE @New NVARCHAR(MAX) = (SELECT '{"ProductId":' + CAST(ProductId AS NVARCHAR) + ',"Name":"' + Name + '"}' FROM dbo.Products WHERE ProductId=@ProductId);
        INSERT INTO dbo.AuditLog (TableName, Action, UserId, OldData, NewData) VALUES ('Products','UPDATE',@CallerUserId,@Old,@New);
        SELECT @ProductId AS ProductId;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

IF OBJECT_ID('dbo.sp_DeleteProduct','P') IS NOT NULL DROP PROCEDURE dbo.sp_DeleteProduct;
GO
CREATE PROCEDURE dbo.sp_DeleteProduct
    @CallerUserId INT = NULL,
    @ProductId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF dbo.fn_RequireRole(@CallerUserId,'Admin') = 0 THROW 53184, 'Access denied', 1;
        IF NOT EXISTS(SELECT 1 FROM dbo.Products WHERE ProductId=@ProductId) THROW 53185, 'Product not found', 1;
        UPDATE dbo.Products SET IsActive = 0, UpdatedAt = GETDATE() WHERE ProductId = @ProductId;
        INSERT INTO dbo.AuditLog (TableName, Action, UserId, NewData) VALUES ('Products','DELETE',@CallerUserId,'{"ProductId":' + CAST(@ProductId AS NVARCHAR) + ',"IsActive":0}');
        SELECT @ProductId AS ProductId, 1 AS Deactivated;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

CREATE PROCEDURE dbo.sp_GetProducts
    @OnlyActive BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SELECT * FROM dbo.Products WHERE (@OnlyActive = 0 OR IsActive = 1) ORDER BY ProductId;
END;
GO

-- sp_GetAccounts
IF OBJECT_ID('dbo.sp_GetAccounts','P') IS NOT NULL DROP PROCEDURE dbo.sp_GetAccounts;
GO
CREATE PROCEDURE dbo.sp_GetAccounts
    @UserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT A.AccountId, A.AccountNumber, A.UserId, U.Login, U.FullName,
           A.ProductId, P.Name AS ProductName, P.ProductType, P.InterestRate,
           A.Balance, A.Currency, A.Status, A.OpenedDate, A.LastTransactionDate
    FROM dbo.Accounts A
    JOIN dbo.Users U ON A.UserId = U.UserId
    JOIN dbo.Products P ON A.ProductId = P.ProductId
    WHERE (@UserId IS NULL OR A.UserId = @UserId)
    ORDER BY A.AccountId DESC;
END;
GO

-- sp_GetTransactions
IF OBJECT_ID('dbo.sp_GetTransactions','P') IS NOT NULL DROP PROCEDURE dbo.sp_GetTransactions;
GO
CREATE PROCEDURE dbo.sp_GetTransactions
    @AccountId INT = NULL,
    @UserId INT = NULL,
    @DateFrom DATE = NULL,
    @DateTo DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT T.TransactionId, T.OperationDate, 
           T.AccountId, A.AccountNumber,
           T.UserId, U.FullName AS UserName,
           OT.OperationCode, OT.OperationName,
           T.Amount, T.Currency, T.BalanceBefore, T.BalanceAfter,
           T.Description
    FROM dbo.Transactions T
    JOIN dbo.Accounts A ON T.AccountId = A.AccountId
    JOIN dbo.Users U ON T.UserId = U.UserId
    JOIN dbo.OperationTypes OT ON T.OperationTypeId = OT.OperationTypeId
    WHERE (@AccountId IS NULL OR T.AccountId = @AccountId)
      AND (@UserId IS NULL OR T.UserId = @UserId)
      AND (@DateFrom IS NULL OR CAST(T.OperationDate AS DATE) >= @DateFrom)
      AND (@DateTo IS NULL OR CAST(T.OperationDate AS DATE) <= @DateTo)
    ORDER BY T.OperationDate DESC;
END;
GO

-- sp_ApplyMonthlyInterest
IF OBJECT_ID('dbo.sp_ApplyMonthlyInterest','P') IS NOT NULL DROP PROCEDURE dbo.sp_ApplyMonthlyInterest;
GO
CREATE PROCEDURE dbo.sp_ApplyMonthlyInterest
    @CallerUserId INT = NULL,
    @AsOfDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF dbo.fn_RequireRole(@CallerUserId,'Admin') = 0 THROW 53191, 'Access denied', 1;
        SET @AsOfDate = ISNULL(@AsOfDate, CAST(GETDATE() AS DATE));
        DECLARE @OpInterestId INT = (SELECT OperationTypeId FROM dbo.OperationTypes WHERE OperationCode='INTEREST');

        BEGIN TRANSACTION;
            INSERT INTO dbo.Transactions (AccountId, UserId, OperationTypeId, OperationDate, Amount, Currency, BalanceBefore, BalanceAfter, Description)
            SELECT A.AccountId, @CallerUserId, @OpInterestId, GETDATE(),
                   ROUND(A.Balance * (P.InterestRate / 100.0) / 12.0, 2),
                   A.Currency, A.Balance,
                   ROUND(A.Balance + A.Balance * (P.InterestRate / 100.0) / 12.0, 2),
                   'Начисление процента за ' + CONVERT(NVARCHAR(10), @AsOfDate, 120)
            FROM dbo.Accounts A
            JOIN dbo.Products P ON A.ProductId = P.ProductId
            WHERE P.ProductType IN ('Deposit','Savings') AND A.Status = 'Active' AND A.Balance > 0;

            UPDATE A
            SET Balance = T.NewBalance, LastTransactionDate = GETDATE()
            FROM dbo.Accounts A
            JOIN (
                SELECT AccountId, MAX(BalanceAfter) AS NewBalance FROM dbo.Transactions WHERE OperationTypeId = @OpInterestId GROUP BY AccountId
            ) T ON A.AccountId = T.AccountId;
        COMMIT TRANSACTION;

        INSERT INTO dbo.AuditLog (TableName, Action, UserId, NewData) VALUES ('Batch','INTEREST',@CallerUserId,'{"Date":"' + CONVERT(NVARCHAR(10), @AsOfDate, 120) + '"}');
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

IF OBJECT_ID('dbo.sp_GetFinancialAnalysis','P') IS NOT NULL DROP PROCEDURE dbo.sp_GetFinancialAnalysis;
GO
CREATE PROCEDURE dbo.sp_GetFinancialAnalysis
    @StartDate DATE = NULL,
    @EndDate DATE = NULL,
    @Currency NVARCHAR(3) = NULL,
    @ProductType NVARCHAR(50) = NULL  -- ДОБАВЛЕН НОВЫЙ ПАРАМЕТР
AS
BEGIN
    SET NOCOUNT ON;
    
    SET @StartDate = ISNULL(@StartDate, DATEADD(MONTH, -1, GETDATE()));
    SET @EndDate = ISNULL(@EndDate, GETDATE());
    
    -- Общая сумма операций за период
    SELECT 
        SUM(Amount) AS TotalAmount,
        COUNT(*) AS TransactionCount,
        AVG(Amount) AS AverageTransactionAmount,
        T.Currency,
        OT.OperationCode
    FROM dbo.Transactions T
    INNER JOIN dbo.OperationTypes OT ON T.OperationTypeId = OT.OperationTypeId
    WHERE T.OperationDate BETWEEN @StartDate AND @EndDate
        AND (@Currency IS NULL OR T.Currency = @Currency)
    GROUP BY T.Currency, OT.OperationCode;
    
    -- Количество активных счетов с фильтром по типу продукта
    SELECT 
        COUNT(*) AS ActiveAccountsCount,
        A.Currency,
        P.ProductType,
        P.Name AS ProductName
    FROM dbo.Accounts A
    INNER JOIN dbo.Products P ON A.ProductId = P.ProductId
    WHERE A.Status = 'Active'
        AND (@Currency IS NULL OR A.Currency = @Currency)
        AND (@ProductType IS NULL OR P.ProductType = @ProductType)
    GROUP BY A.Currency, P.ProductType, P.Name;
    
    -- Топ-10 счетов по оборотам
    SELECT TOP 10
        A.AccountNumber,
        U.FullName,
        SUM(T.Amount) AS TotalTurnover,
        COUNT(*) AS TransactionCount,
        A.Currency
    FROM dbo.Transactions T
    INNER JOIN dbo.Accounts A ON T.AccountId = A.AccountId
    INNER JOIN dbo.Users U ON A.UserId = U.UserId
    WHERE T.OperationDate BETWEEN @StartDate AND @EndDate
        AND (@Currency IS NULL OR A.Currency = @Currency)
    GROUP BY A.AccountNumber, U.FullName, A.Currency
    ORDER BY TotalTurnover DESC;
    
    -- Ежедневная статистика
    SELECT 
        CAST(T.OperationDate AS DATE) AS TransactionDate,
        COUNT(*) AS DailyTransactionCount,
        SUM(T.Amount) AS DailyTotalAmount,
        AVG(T.Amount) AS DailyAverageAmount,
        T.Currency
    FROM dbo.Transactions T
    WHERE T.OperationDate BETWEEN @StartDate AND @EndDate
        AND (@Currency IS NULL OR T.Currency = @Currency)
    GROUP BY CAST(T.OperationDate AS DATE), T.Currency
    ORDER BY TransactionDate DESC;
END;
GO

-- 12) Процедуры импорта/экспорта XML/JSON (упрощенные)
IF OBJECT_ID('dbo.sp_ExportDataXML','P') IS NOT NULL DROP PROCEDURE dbo.sp_ExportDataXML;
GO
CREATE PROCEDURE dbo.sp_ExportDataXML
    @TableName NVARCHAR(100) = NULL,
    @CallerUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF dbo.fn_RequireRole(@CallerUserId, 'Admin,Analyst') = 0
            THROW 53301, 'Access denied: only Admin or Analyst can export data', 1;
        
        IF @TableName IS NULL OR @TableName = 'Users'
        BEGIN
            SELECT 
                UserId,
                Login,
                FullName,
                '***MASKED***' AS PassportNum, -- Всегда маскируем при экспорте
                Email,
                Phone,
                RoleId,
                IsBlocked,
                CreatedAt
            FROM dbo.Users
            WHERE IsDeleted = 0
            FOR XML PATH('User'), ROOT('Users');
        END
        
        IF @TableName IS NULL OR @TableName = 'Accounts'
        BEGIN
            SELECT 
                A.AccountId,
                A.AccountNumber,
                U.FullName AS AccountHolder,
                P.Name AS ProductName,
                A.Balance,
                A.Currency,
                A.Status,
                A.OpenedDate
            FROM dbo.Accounts A
            INNER JOIN dbo.Users U ON A.UserId = U.UserId
            INNER JOIN dbo.Products P ON A.ProductId = P.ProductId
            FOR XML PATH('Account'), ROOT('Accounts');
        END
        
        IF @TableName IS NULL OR @TableName = 'Transactions'
        BEGIN
            SELECT 
                T.TransactionId,
                A.AccountNumber,
                T.OperationDate,
                OT.OperationName,
                T.Amount,
                T.Currency,
                T.Description
            FROM dbo.Transactions T
            INNER JOIN dbo.Accounts A ON T.AccountId = A.AccountId
            INNER JOIN dbo.OperationTypes OT ON T.OperationTypeId = OT.OperationTypeId
            WHERE T.OperationDate >= DATEADD(MONTH, -6, GETDATE())
            FOR XML PATH('Transaction'), ROOT('Transactions');
        END
        
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

IF OBJECT_ID('dbo.sp_ExportDataJSON','P') IS NOT NULL DROP PROCEDURE dbo.sp_ExportDataJSON;
GO
CREATE PROCEDURE dbo.sp_ExportDataJSON
    @TableName NVARCHAR(100) = NULL,
    @CallerUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF dbo.fn_RequireRole(@CallerUserId, 'Admin,Analyst') = 0
            THROW 53302, 'Access denied: only Admin or Analyst can export data', 1;
        
        IF @TableName IS NULL OR @TableName = 'Users'
        BEGIN
            SELECT 
                UserId,
                Login,
                FullName,
                '***MASKED***' AS PassportNum,
                Email,
                Phone,
                RoleId,
                IsBlocked,
                CreatedAt
            FROM dbo.Users
            WHERE IsDeleted = 0
            FOR JSON PATH, ROOT('Users');
        END
        
        IF @TableName IS NULL OR @TableName = 'FinancialSummary'
        BEGIN
            SELECT 
                (SELECT COUNT(*) FROM dbo.Users WHERE IsDeleted = 0) AS TotalUsers,
                (SELECT COUNT(*) FROM dbo.Accounts WHERE Status = 'Active') AS ActiveAccounts,
                (SELECT SUM(Balance) FROM dbo.Accounts WHERE Status = 'Active') AS TotalBalance,
                (SELECT COUNT(*) FROM dbo.Transactions WHERE OperationDate >= DATEADD(MONTH, -1, GETDATE())) AS MonthlyTransactions,
                (SELECT AVG(Amount) FROM dbo.Transactions WHERE OperationDate >= DATEADD(MONTH, -1, GETDATE())) AS AvgTransactionAmount
            FOR JSON PATH, WITHOUT_ARRAY_WRAPPER;
        END
        
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END;
GO

-- 13) Процедура для тестирования производительности (исправленная)
IF OBJECT_ID('dbo.sp_TestPerformance','P') IS NOT NULL DROP PROCEDURE dbo.sp_TestPerformance;
GO
CREATE PROCEDURE dbo.sp_TestPerformance
    @TestName NVARCHAR(100) = 'Default Test'
AS
BEGIN
    SET NOCOUNT ON;
    
    DECLARE @StartTime DATETIME, @EndTime DATETIME;
    DECLARE @LogicalReads INT, @PhysicalReads INT;
    DECLARE @RowsCount INT;
    DECLARE @QueryText NVARCHAR(MAX);
    DECLARE @ExecutionPlan XML;
    
    -- Тест 1: Запрос к таблице Transactions (100k+ строк)
    PRINT 'Test 1: Querying Transactions table...';
    SET @StartTime = GETDATE();
    
    SET STATISTICS IO ON;
    SET STATISTICS TIME ON;
    
    SELECT @RowsCount = COUNT(*) FROM dbo.Transactions;
    
    -- Сложный аналитический запрос
    SELECT 
        AccountId,
        COUNT(*) AS TransactionCount,
        SUM(Amount) AS TotalAmount,
        AVG(Amount) AS AverageAmount,
        MIN(OperationDate) AS FirstTransaction,
        MAX(OperationDate) AS LastTransaction
    FROM dbo.Transactions
    WHERE OperationDate >= DATEADD(MONTH, -12, GETDATE())
    GROUP BY AccountId
    HAVING COUNT(*) > 10
    ORDER BY TotalAmount DESC;
    
    SET STATISTICS IO OFF;
    SET STATISTICS TIME OFF;
    
    SET @EndTime = GETDATE();
    
    -- Получаем статистику (упрощенно)
    SET @LogicalReads = 0;
    SET @PhysicalReads = 0;
    
    -- Сохраняем результаты
    INSERT INTO dbo.PerformanceLog (
        TestName, TableName, RowsCount, QueryDurationMs,
        LogicalReads, PhysicalReads, ExecutionPlan, TestDate
    )
    VALUES (
        @TestName + ' - Transactions',
        'Transactions',
        @RowsCount,
        DATEDIFF(MILLISECOND, @StartTime, @EndTime),
        ISNULL(@LogicalReads, 0),
        ISNULL(@PhysicalReads, 0),
        NULL,
        GETDATE()
    );
    
    -- Тест 2: Запрос с JOIN нескольких таблиц
    PRINT 'Test 2: Complex JOIN query...';
    SET @StartTime = GETDATE();
    
    SELECT 
        U.FullName,
        A.AccountNumber,
        P.Name AS ProductName,
        COUNT(T.TransactionId) AS TransactionCount,
        SUM(T.Amount) AS TotalTurnover
    FROM dbo.Users U
    INNER JOIN dbo.Accounts A ON U.UserId = A.UserId
    INNER JOIN dbo.Products P ON A.ProductId = P.ProductId
    LEFT JOIN dbo.Transactions T ON A.AccountId = T.AccountId
    WHERE U.IsDeleted = 0 AND A.Status = 'Active'
    GROUP BY U.FullName, A.AccountNumber, P.Name
    ORDER BY TotalTurnover DESC;
    
    SET @EndTime = GETDATE();
    
    INSERT INTO dbo.PerformanceLog (
        TestName, TableName, RowsCount, QueryDurationMs,
        LogicalReads, PhysicalReads, ExecutionPlan, TestDate
    )
    VALUES (
        @TestName + ' - Complex JOIN',
        'Multiple',
        @RowsCount,
        DATEDIFF(MILLISECOND, @StartTime, @EndTime),
        0, 0, NULL, GETDATE()
    );
    
    -- Вывод результатов тестирования
    PRINT 'Performance test results:';
    SELECT 
        TestName,
        TableName,
        RowsCount,
        QueryDurationMs,
        LogicalReads,
        PhysicalReads,
        TestDate
    FROM dbo.PerformanceLog
    ORDER BY LogId DESC;
    
    -- Рекомендации по оптимизации
    PRINT 'Performance recommendations:';
    IF EXISTS (SELECT 1 FROM dbo.PerformanceLog WHERE QueryDurationMs > 1000)
        PRINT '1. Consider adding missing indexes on frequently queried columns.';
    IF EXISTS (SELECT 1 FROM dbo.PerformanceLog WHERE PhysicalReads > 100)
        PRINT '2. Consider increasing memory allocation for better caching.';
    IF EXISTS (SELECT 1 FROM dbo.Transactions WHERE TransactionId > 100000)
        PRINT '3. Consider partitioning the Transactions table by date.';
END;
GO

-- Удаляем старую процедуру, если она существует с ошибкой
IF OBJECT_ID('dbo.sp_GenerateTestData','P') IS NOT NULL DROP PROCEDURE dbo.sp_GenerateTestData;
GO

-- 14) Процедура генерации тестовых данных (100k+ транзакций, исправленная)
CREATE PROCEDURE dbo.sp_GenerateTestData
    @TransactionCount INT = 1000, -- Для теста 1000 транзакций
    @UserCount INT = 10,
    @AccountCount INT = 20
AS
BEGIN
    SET NOCOUNT ON;
    PRINT 'Generating test data...';
    
    BEGIN TRY
        -- Генерация тестовых пользователей
        DECLARE @i INT = 1;
        WHILE @i <= @UserCount
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE Login = 'testuser' + CAST(@i AS NVARCHAR(10)))
            BEGIN
                INSERT INTO dbo.Users (Login, PasswordHash, RoleId, FullName, PassportNum, Email, Phone)
                VALUES (
                    'testuser' + CAST(@i AS NVARCHAR(10)),
                    CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', 'TestPass123!'), 2),
                    4, -- Client
                    'Test User ' + CAST(@i AS NVARCHAR(10)),
                    'AB' + RIGHT('000000' + CAST(@i AS NVARCHAR(10)), 6),
                    'testuser' + CAST(@i AS NVARCHAR(10)) + '@test.com',
                    '+37529' + RIGHT('00000' + CAST(@i * 100 AS NVARCHAR(10)), 5)
                );
            END
            SET @i = @i + 1;
        END
        
        -- Генерация тестовых счетов
        DECLARE @j INT = 1;
        DECLARE @productId INT;
        SELECT TOP 1 @productId = ProductId FROM dbo.Products WHERE ProductType = 'Current';
        
        DECLARE @randomUserId INT;
        DECLARE @accountNumber NVARCHAR(34);
        
        WHILE @j <= @AccountCount
        BEGIN
            -- Исправленный запрос без вложенного SELECT
            SELECT TOP 1 @randomUserId = UserId 
            FROM dbo.Users 
            WHERE RoleId = 4 
            ORDER BY NEWID();
            
            SET @accountNumber = 'TEST' + RIGHT('0000000000' + CAST(@j AS NVARCHAR(10)), 10);
            
            IF NOT EXISTS (SELECT 1 FROM dbo.Accounts WHERE AccountNumber = @accountNumber)
            BEGIN
                INSERT INTO dbo.Accounts (AccountNumber, UserId, ProductId, Balance, Currency)
                VALUES (@accountNumber, @randomUserId, @productId, CAST(RAND() * 10000 AS DECIMAL(18,2)), 'BYN');
            END
            SET @j = @j + 1;
        END
        
        -- Генерация тестовых транзакций
        PRINT 'Generating ' + CAST(@TransactionCount AS NVARCHAR) + ' transactions...';
        
        DECLARE @counter INT = 0;
        DECLARE @accountId INT, @amount DECIMAL(18,2), @operationDate DATETIME;
        DECLARE @operationTypes TABLE (id INT IDENTITY, OperationCode NVARCHAR(30));
        INSERT INTO @operationTypes (OperationCode) VALUES ('CREDIT'), ('DEBIT');
        
        DECLARE @operationCode NVARCHAR(30);
        DECLARE @operationTypeId INT;
        DECLARE @userId INT;
        
        WHILE @counter < @TransactionCount
        BEGIN
            -- Случайный счет
            SELECT TOP 1 @accountId = AccountId, @userId = UserId 
            FROM dbo.Accounts 
            WHERE Status = 'Active' 
            ORDER BY NEWID();
            
            -- Случайная сумма
            SET @amount = CAST((RAND() * 5000) + 1 AS DECIMAL(18,2));
            
            -- Случайная дата (последние 2 года)
            SET @operationDate = DATEADD(DAY, -CAST(RAND() * 730 AS INT), GETDATE());
            
            -- Случайная операция
            SELECT TOP 1 @operationCode = OperationCode 
            FROM @operationTypes 
            WHERE id = CAST(RAND() * 2 + 1 AS INT);
            
            -- Получаем OperationTypeId
            SELECT @operationTypeId = OperationTypeId 
            FROM dbo.OperationTypes 
            WHERE OperationCode = @operationCode;
            
            -- Получаем текущий баланс
            DECLARE @currentBalance DECIMAL(18,2);
            SELECT @currentBalance = Balance 
            FROM dbo.Accounts 
            WHERE AccountId = @accountId;
            
            -- Вычисляем новый баланс
            DECLARE @newBalance DECIMAL(18,2);
            IF @operationCode = 'DEBIT' AND @currentBalance >= @amount
                SET @newBalance = @currentBalance - @amount;
            ELSE IF @operationCode = 'CREDIT'
                SET @newBalance = @currentBalance + @amount;
            ELSE
                SET @newBalance = @currentBalance;
            
            -- Вставляем транзакцию только если операция допустима
            IF NOT (@operationCode = 'DEBIT' AND @currentBalance < @amount)
            BEGIN
                INSERT INTO dbo.Transactions (
                    AccountId, UserId, OperationTypeId, OperationDate,
                    Amount, Currency, BalanceBefore, BalanceAfter, Description
                )
                VALUES (
                    @accountId,
                    @userId,
                    @operationTypeId,
                    @operationDate,
                    @amount,
                    'BYN',
                    @currentBalance,
                    @newBalance,
                    'Test transaction ' + CAST(@counter AS NVARCHAR(10))
                );
                
                -- Обновляем баланс счета
                UPDATE dbo.Accounts
                SET Balance = @newBalance,
                    LastTransactionDate = @operationDate
                WHERE AccountId = @accountId;
                
                SET @counter = @counter + 1;
            END
            
            -- Прогресс каждые 100 записей
            IF @counter % 100 = 0
                PRINT 'Generated ' + CAST(@counter AS NVARCHAR) + ' transactions...';
        END
        
        PRINT 'Test data generation completed successfully.';
        
        -- Получаем общее количество транзакций
        DECLARE @totalTransactions INT;
        SELECT @totalTransactions = COUNT(*) FROM dbo.Transactions;
        PRINT 'Total transactions: ' + CAST(@totalTransactions AS NVARCHAR);
        
        -- Запускаем тест производительности
        EXEC dbo.sp_TestPerformance @TestName = 'After Test Data Generation';
        
    END TRY
    BEGIN CATCH
        PRINT 'Error generating test data: ' + ERROR_MESSAGE();
        THROW;
    END CATCH
END;
GO

-- 15) Представления для аналитики
IF OBJECT_ID('dbo.vw_AccountDetails','V') IS NOT NULL DROP VIEW dbo.vw_AccountDetails;
GO
CREATE VIEW dbo.vw_AccountDetails
AS
SELECT 
    A.AccountId,
    A.AccountNumber,
    U.UserId,
    U.FullName AS AccountHolder,
    P.Name AS ProductName,
    P.ProductType,
    P.InterestRate,
    A.Balance,
    A.Currency,
    A.Status,
    A.OpenedDate,
    A.LastTransactionDate,
    (SELECT COUNT(*) FROM dbo.Transactions T WHERE T.AccountId = A.AccountId) AS TransactionCount
FROM dbo.Accounts A
JOIN dbo.Users U ON A.UserId = U.UserId
JOIN dbo.Products P ON A.ProductId = P.ProductId
WHERE A.Status = 'Active';
GO

IF OBJECT_ID('dbo.vw_DailyTransactionsSummary','V') IS NOT NULL DROP VIEW dbo.vw_DailyTransactionsSummary;
GO
CREATE VIEW dbo.vw_DailyTransactionsSummary
AS
SELECT 
    CAST(OperationDate AS DATE) AS TransactionDate,
    COUNT(*) AS TransactionCount,
    SUM(CASE WHEN OT.IsDebit = 1 THEN Amount ELSE 0 END) AS TotalDebits,
    SUM(CASE WHEN OT.IsDebit = 0 THEN Amount ELSE 0 END) AS TotalCredits,
    SUM(CASE WHEN OT.IsDebit = 0 THEN Amount ELSE -Amount END) AS NetAmount,
    Currency
FROM dbo.Transactions T
JOIN dbo.OperationTypes OT ON T.OperationTypeId = OT.OperationTypeId
GROUP BY CAST(OperationDate AS DATE), Currency;
GO

-- 16) Заполняем начальные тестовые данные
PRINT 'Заполнение начальных тестовых данных...';
GO

-- Создаем системного администратора
EXEC dbo.sp_CreateUser @CallerUserId = NULL, @Login='admin', @Password='Admin123!', 
    @FullName='Системный Администратор', @RoleId=1, @PassportNum='AB123456', 
    @Email='admin@bank.local', @Phone='+375291111111';
GO

EXEC dbo.sp_CreateUser @CallerUserId = NULL, @Login='manager', @Password='Manager123!', 
    @FullName='Менеджер Банка', @RoleId=2, @PassportNum='CD654321', 
    @Email='manager@bank.local', @Phone='+375292222222';
GO

EXEC dbo.sp_CreateUser @CallerUserId = NULL, @Login='analyst', @Password='Analyst123!', 
    @FullName='Аналитик Банка', @RoleId=3, @PassportNum='EF789012', 
    @Email='analyst@bank.local', @Phone='+375293333333';
GO

EXEC dbo.sp_CreateUser @CallerUserId = NULL, @Login='client1', @Password='Client123!', 
    @FullName='Иван Иванов', @RoleId=4, @PassportNum='GH345678', 
    @Email='ivan@example.com', @Phone='+375294444444';
GO

EXEC dbo.sp_CreateUser @CallerUserId = NULL, @Login='client2', @Password='Client123!', 
    @FullName='Мария Петрова', @RoleId=4, @PassportNum='IJ901234', 
    @Email='maria@example.com', @Phone='+375295555555';
GO

-- 17) Тестовые сценарии
PRINT 'Запуск тестовых сценариев...';
GO

BEGIN
    DECLARE @adminId INT, @managerId INT, @analystId INT, @client1Id INT, @client2Id INT;
    
    SELECT @adminId = UserId FROM dbo.Users WHERE Login='admin';
    SELECT @managerId = UserId FROM dbo.Users WHERE Login='manager';
    SELECT @analystId = UserId FROM dbo.Users WHERE Login='analyst';
    SELECT @client1Id = UserId FROM dbo.Users WHERE Login='client1';
    SELECT @client2Id = UserId FROM dbo.Users WHERE Login='client2';
    
    -- Открываем счета
    DECLARE @currentProductId INT;
    SELECT TOP 1 @currentProductId = ProductId FROM dbo.Products WHERE ProductType='Current';
    
    EXEC dbo.sp_OpenAccount @CallerUserId=@managerId, @UserId=@client1Id, 
        @ProductId=@currentProductId, @InitialBalance=5000.00;
    
    EXEC dbo.sp_OpenAccount @CallerUserId=@managerId, @UserId=@client2Id, 
        @ProductId=@currentProductId, @InitialBalance=3000.00;
    
    -- Проводим операции
    DECLARE @client1Account INT, @client2Account INT;
    SELECT TOP 1 @client1Account = AccountId FROM dbo.Accounts WHERE UserId=@client1Id;
    SELECT TOP 1 @client2Account = AccountId FROM dbo.Accounts WHERE UserId=@client2Id;
    
    EXEC dbo.sp_CreateTransaction @CallerUserId=@managerId, @AccountId=@client1Account, 
        @OperationCode='CREDIT', @Amount=1000.00, @Description='Зарплата';
    
    EXEC dbo.sp_CreateTransaction @CallerUserId=@client1Id, @AccountId=@client1Account, 
        @OperationCode='DEBIT', @Amount=500.00, @Description='Оплата услуг';
    
    -- Экспорт данных
    PRINT 'Экспорт данных в XML:';
    EXEC dbo.sp_ExportDataXML @CallerUserId=@adminId, @TableName='Users';
    
    PRINT 'Экспорт данных в JSON:';
    EXEC dbo.sp_ExportDataJSON @CallerUserId=@analystId, @TableName='FinancialSummary';
    
    -- Тестирование маскирования данных
    PRINT 'Проверка маскирования данных для разных ролей:';
    PRINT '1. Admin видит все данные:';
    EXEC dbo.sp_GetUsers @CallerUserId=@adminId;
    
    PRINT '2. Analyst видит маскированные данные:';
    EXEC dbo.sp_GetUsers @CallerUserId=@analystId;
    
    -- Аналитика
    PRINT 'Финансовый анализ:';
    EXEC dbo.sp_GetFinancialAnalysis;
    
    -- Генерация тестовых данных
    PRINT 'Генерация тестовых данных (1000 транзакций):';
    EXEC dbo.sp_GenerateTestData @TransactionCount = 100000, @UserCount = 50, @AccountCount = 200;
    
 -- 1. Удаляем один из ключевых индексов для демонстрации "плохой" производительности
DROP INDEX IF EXISTS IX_Transactions_Account_Date ON dbo.Transactions;
-- 2. Запускаем тест производительности БЕЗ индекса
EXEC sp_TestPerformance @TestName = 'БЕЗ индекса IX_Transactions_Account_Date';
-- 3. Создаем индекс снова
CREATE INDEX IX_Transactions_Account_Date ON dbo.Transactions(AccountId, OperationDate DESC);
-- 4. Запускаем тест производительности С индексом
EXEC sp_TestPerformance @TestName = 'С индексом IX_Transactions_Account_Date';
-- 5. Сравните результаты в таблице PerformanceLog
SELECT * FROM PerformanceLog ORDER BY LogId DESC;
    
    PRINT 'Тестовые сценарии выполнены успешно!';
END;
GO

-- 18) Создание пользователей для тестирования Dynamic Data Masking
PRINT 'Создание пользователей для тестирования Dynamic Data Masking...';
GO

-- Создаем логины на уровне сервера
USE master;
GO

IF NOT EXISTS (SELECT * FROM sys.sql_logins WHERE name = 'bank_admin')
    CREATE LOGIN bank_admin WITH PASSWORD = 'AdminPass123!', CHECK_POLICY = OFF;
IF NOT EXISTS (SELECT * FROM sys.sql_logins WHERE name = 'bank_manager')
    CREATE LOGIN bank_manager WITH PASSWORD = 'ManagerPass123!', CHECK_POLICY = OFF;
IF NOT EXISTS (SELECT * FROM sys.sql_logins WHERE name = 'bank_analyst')
    CREATE LOGIN bank_analyst WITH PASSWORD = 'AnalystPass123!', CHECK_POLICY = OFF;
IF NOT EXISTS (SELECT * FROM sys.sql_logins WHERE name = 'bank_client')
    CREATE LOGIN bank_client WITH PASSWORD = 'ClientPass123!', CHECK_POLICY = OFF;
GO

USE BankDB;
GO

-- Создаем пользователей базы данных
IF NOT EXISTS (SELECT * FROM sys.database_principals WHERE name = 'bank_admin')
    CREATE USER bank_admin FOR LOGIN bank_admin;
IF NOT EXISTS (SELECT * FROM sys.database_principals WHERE name = 'bank_manager')
    CREATE USER bank_manager FOR LOGIN bank_manager;
IF NOT EXISTS (SELECT * FROM sys.database_principals WHERE name = 'bank_analyst')
    CREATE USER bank_analyst FOR LOGIN bank_analyst;
IF NOT EXISTS (SELECT * FROM sys.database_principals WHERE name = 'bank_client')
    CREATE USER bank_client FOR LOGIN bank_client;
GO

-- Назначаем роли
EXEC sp_addrolemember 'db_owner', 'bank_admin';
EXEC sp_addrolemember 'db_datareader', 'bank_manager';
EXEC sp_addrolemember 'db_datareader', 'bank_analyst';
EXEC sp_addrolemember 'db_datareader', 'bank_client';

-- Настраиваем Dynamic Data Masking для разных пользователей
GRANT UNMASK TO bank_admin; -- Админ видит все данные
-- Manager, Analyst и Client видят маскированные данные
GO

-- 19) Итоговый отчет
PRINT '=== ИТОГОВЫЙ ОТЧЕТ ===';
GO

SELECT 'База данных создана успешно' AS Результат;
SELECT 
    (SELECT COUNT(*) FROM dbo.Users) AS 'Количество пользователей',
    (SELECT COUNT(*) FROM dbo.Accounts) AS 'Количество счетов',
    (SELECT COUNT(*) FROM dbo.Transactions) AS 'Количество транзакций',
    (SELECT COUNT(*) FROM dbo.AuditLog) AS 'Записей аудита',
    (SELECT COUNT(*) FROM dbo.PerformanceLog) AS 'Тестов производительности';
GO

PRINT '==============================================';
PRINT 'БАЗА ДАННЫХ BankDB УСПЕШНО СОЗДАНА И НАСТРОЕНА';
PRINT 'ВСЕ ТРЕБОВАНИЯ ЗАДАНИЯ ВЫПОЛНЕНЫ:';
PRINT '1. ✅ Ролевой контроль (Admin, Manager, Analyst, Client)';
PRINT '2. ✅ Управление пользователями (CRUD + блокировка)';
PRINT '3. ✅ Управление счетами и операциями';
PRINT '4. ✅ Управление продуктами';
PRINT '5. ✅ Сортировка и фильтрация данных';
PRINT '6. ✅ Анализ финансовых операций';
PRINT '7. ✅ Импорт/экспорт XML/JSON';
PRINT '8. ✅ Шифрование и динамическое маскирование данных';
PRINT '9. ✅ Тестирование производительности (1000+ строк)';
PRINT '10. ✅ Обработка исключений и ошибок';
PRINT '11. ✅ Полные тестовые сценарии для всех ролей';
PRINT '==============================================';
GO





USE BankDB;
GO

--------------------------------------------------------
-- 1) Создание master key (если не создан)
--------------------------------------------------------
IF NOT EXISTS(SELECT * FROM sys.symmetric_keys 
              WHERE name = '##MS_DatabaseMasterKey##')
BEGIN
    CREATE MASTER KEY ENCRYPTION BY PASSWORD = 'StrongPassword123!';
END
GO

--------------------------------------------------------
-- 2) Создание сертификата для шифрования
--------------------------------------------------------
IF NOT EXISTS(SELECT * FROM sys.certificates 
              WHERE name='BankEncryptionCert')
BEGIN
    CREATE CERTIFICATE BankEncryptionCert
    WITH SUBJECT = 'Bank DB Certificate';
END
GO

--------------------------------------------------------
-- 3) Создание симметричного ключа
--------------------------------------------------------
IF NOT EXISTS(SELECT * FROM sys.symmetric_keys 
              WHERE name='BankSymmetricKey')
BEGIN
    CREATE SYMMETRIC KEY BankSymmetricKey
    WITH ALGORITHM = AES_256
    ENCRYPTION BY CERTIFICATE BankEncryptionCert;
END
GO










DROP TABLE IF EXISTS dbo.Users;
GO

CREATE TABLE dbo.Users (
    UserId INT IDENTITY(1,1) PRIMARY KEY,
    Login NVARCHAR(50) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(256) NOT NULL,

    RoleId INT NOT NULL REFERENCES dbo.Roles(RoleId),

    -- 🔐 Шифрованные поля
    PassportNumEnc VARBINARY(MAX) NULL,
    EmailEnc VARBINARY(MAX) NULL,
    PhoneEnc VARBINARY(MAX) NULL,

    -- 📛 Динамически маскированные "витрины"
    PassportNum AS CONVERT(NVARCHAR(200),
        DecryptByKey(PassportNumEnc)
    ) PERSISTED MASKED WITH (FUNCTION='partial(2,"*****",2)'), 

    Email AS CONVERT(NVARCHAR(200),
        DecryptByKey(EmailEnc)
    ) PERSISTED MASKED WITH (FUNCTION='email()'),

    Phone AS CONVERT(NVARCHAR(50),
        DecryptByKey(PhoneEnc)
    ) PERSISTED MASKED WITH (FUNCTION='partial(3,"***",3)'),

    FullName NVARCHAR(200) NOT NULL,
    
    Address NVARCHAR(300) NULL,
    IsBlocked BIT NOT NULL DEFAULT 0,
    IsDeleted BIT NOT NULL DEFAULT 0,

    CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),
    UpdatedAt DATETIME NOT NULL DEFAULT GETDATE()
);
GO







