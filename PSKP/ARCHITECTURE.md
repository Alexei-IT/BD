# Архитектура взаимодействия приложения и базы данных

## Общая схема взаимодействия

```
┌─────────────┐         ┌─────────────┐         ┌─────────────┐
│  Frontend  │ ───────> │   Backend   │ ───────> │     БД     │
│   React    │  HTTP   │   Express    │   SQL    │ SQL Server │
└────────────┘         └─────────────┘         └─────────────┘
```

## Детальное описание взаимодействия

### 1. Frontend (React)

#### Компоненты и их функции:

**AuthContext (`context/AuthContext.jsx`)**

- Управляет состоянием аутентификации
- Хранит JWT токен в localStorage
- Автоматически добавляет токен в заголовки всех запросов
- Нормализует данные пользователя для единообразного использования

**API Service (`services/api.js`)**

- Создает единый экземпляр Axios с базовой конфигурацией
- Настраивает interceptors для автоматической авторизации
- Обрабатывает ошибки 401 (автоматический logout)
- Предоставляет структурированные методы для каждого ресурса

**Компоненты управления:**

- `UsersManagement` - управление пользователями
- `AccountsManagement` - управление счетами
- `TransactionsManagement` - управление транзакциями (с пагинацией)
- `ProductsManagement` - управление продуктами
- `AnalyticsDashboard` - финансовая аналитика

### 2. Backend (Express.js)

#### Структура:

**Middleware (`middleware/auth.js`)**

- `authenticateToken` - проверяет JWT токен из заголовка Authorization
- `generateToken` - создает JWT токен с данными пользователя (userId, login, roleId, roleName)

**Routes (`routes/*.js`)**

- Все маршруты защищены middleware `authenticateToken`
- Получают данные пользователя из JWT токена (`req.user`)
- Вызывают хранимые процедуры через пул соединений
- Обрабатывают ошибки и возвращают стандартизированные ответы

**Database Config (`config/db.js`)**

- Управляет пулом соединений с SQL Server
- Поддерживает connection string и обычную конфигурацию
- Автоматически пробует разные варианты подключения
- Graceful shutdown при завершении приложения

### 3. База данных (SQL Server)

#### Архитектура:

**Хранимые процедуры (Stored Procedures)**

- Вся бизнес-логика реализована в хранимых процедурах
- Все процедуры начинаются с префикса `sp_`
- Процедуры проверяют права доступа через функцию `fn_RequireRole`
- Возвращают стандартизированные коды ошибок (53100-53199)

**Основные хранимые процедуры:**

1. **sp_GetUsers** - получение списка пользователей

   - Автоматически применяет маскирование данных в зависимости от роли
   - Фильтрация по userId, roleId, isBlocked

2. **sp_CreateUser** - создание пользователя

   - Хеширует пароль (SHA2_256)
   - Проверяет права доступа (Admin/Manager)
   - Валидирует данные
   - Записывает в AuditLog

3. **sp_UpdateUser** - обновление пользователя

   - Проверяет права доступа
   - Валидирует изменения
   - Аудит изменений

4. **sp_DeleteUser** - удаление пользователя (soft delete)

   - Только для Admin
   - Устанавливает IsDeleted = 1

5. **sp_GetAccounts** - получение счетов

   - Client видит только свои счета
   - Admin/Manager видят все счета
   - Фильтрация по userId

6. **sp_OpenAccount** - открытие счета

   - Проверяет права (Admin/Manager)
   - Валидирует данные
   - Создает счет с начальным балансом

7. **sp_CloseAccount** - закрытие счета

   - Проверяет права (Admin/Manager)
   - Валидирует возможность закрытия
   - Обновляет статус счета

8. **sp_GetTransactions** - получение транзакций

   - Client видит только свои транзакции
   - Admin/Manager/Analyst видят все транзакции
   - Фильтрация по accountId, userId, dateFrom, dateTo

9. **sp_CreateTransaction** - создание транзакции

   - Проверяет права доступа
   - Валидирует сумму и баланс
   - Обновляет баланс счета
   - Создает запись в Transactions

10. **sp_TransferMoney** - перевод между счетами

    - Проверяет права доступа
    - Валидирует достаточность средств
    - Создает две транзакции (списание и пополнение)
    - Обновляет балансы обоих счетов

11. **sp_GetFinancialAnalysis** - финансовая аналитика

    - Доступна только Analyst и Admin
    - Возвращает несколько результирующих наборов:
      - Сводка по операциям
      - Активные счета
      - Топ счетов по оборотам
      - Ежедневная статистика

12. **sp_ApplyMonthlyInterest** - начисление процентов
    - Только для Admin
    - Начисляет проценты по депозитным и накопительным счетам
    - Создает транзакции начисления процентов

**Функции безопасности:**

1. **fn_RequireRole** - проверка роли пользователя

   - Принимает CallerUserId и требуемую роль
   - Возвращает 1 если доступ разрешен, иначе выбрасывает ошибку

2. **Dynamic Data Masking** - динамическое маскирование данных

   - Автоматически применяется в зависимости от роли
   - Маскирует чувствительные данные (паспорт, телефон, email)

3. **Encryption** - шифрование данных
   - Чувствительные поля зашифрованы в базе данных
   - Расшифровка происходит автоматически при доступе

**Таблицы:**

- `Users` - пользователи системы
- `Roles` - роли (Admin, Manager, Analyst, Client)
- `Accounts` - банковские счета
- `Products` - банковские продукты
- `Transactions` - транзакции
- `AuditLog` - журнал аудита всех операций

## Поток данных

### Пример: Получение списка транзакций

1. **Frontend:**

   ```javascript
   // TransactionsManagement.jsx
   const response = await transactionsAPI.getAll({
     accountId: filters.accountId,
     dateFrom: filters.dateFrom,
     dateTo: filters.dateTo,
     page: 1,
     pageSize: 50,
   });
   ```

2. **API Service:**

   ```javascript
   // services/api.js
   getAll: (params) => api.get("/transactions", { params });
   ```

   - Добавляет токен в заголовок Authorization
   - Отправляет GET запрос на `/api/transactions`

3. **Backend Route:**

   ```javascript
   // routes/transactions.js
   router.get("/", authenticateToken, async (req, res) => {
     // authenticateToken проверяет JWT токен
     // req.user содержит данные из токена

     const roleName = req.user.roleName;
     const userId = roleName === "Client" ? req.user.userId : null;

     // Вызов хранимой процедуры
     const result = await pool
       .request()
       .input("UserId", sql.Int, userId)
       .input("AccountId", sql.Int, accountId)
       .input("DateFrom", sql.Date, dateFrom)
       .input("DateTo", sql.Date, dateTo)
       .execute("dbo.sp_GetTransactions");

     // Применение пагинации
     const paginatedTransactions = result.recordset.slice(offset, offset + pageSize);

     res.json({
       transactions: paginatedTransactions,
       pagination: { ... }
     });
   });
   ```

4. **Database:**

   ```sql
   -- sp_GetTransactions
   CREATE PROCEDURE sp_GetTransactions
     @UserId INT = NULL,
     @AccountId INT = NULL,
     @DateFrom DATE = NULL,
     @DateTo DATE = NULL
   AS
   BEGIN
     -- Проверка прав доступа
     -- Client может видеть только свои транзакции
     -- Admin/Manager/Analyst видят все

     SELECT
       T.TransactionId,
       T.AccountId,
       A.AccountNumber,
       T.OperationCode,
       OT.OperationName,
       T.Amount,
       T.BalanceBefore,
       T.BalanceAfter,
       T.OperationDate,
       T.Description,
       A.Currency
     FROM Transactions T
     INNER JOIN Accounts A ON T.AccountId = A.AccountId
     INNER JOIN OperationTypes OT ON T.OperationCode = OT.OperationCode
     WHERE
       (@UserId IS NULL OR A.UserId = @UserId)
       AND (@AccountId IS NULL OR T.AccountId = @AccountId)
       AND (@DateFrom IS NULL OR T.OperationDate >= @DateFrom)
       AND (@DateTo IS NULL OR T.OperationDate <= @DateTo)
     ORDER BY T.OperationDate DESC;
   END
   ```

5. **Обработка результата:**
   - Backend применяет пагинацию
   - Возвращает JSON с транзакциями и информацией о пагинации
   - Frontend обновляет состояние компонента
   - Отображает транзакции в таблице

### Пример: Создание транзакции

1. **Frontend:**

   ```javascript
   await transactionsAPI.create({
     accountId: 123,
     operationCode: "CREDIT",
     amount: 1000.0,
     description: "Пополнение счета",
   });
   ```

2. **Backend:**

   ```javascript
   router.post("/", authenticateToken, async (req, res) => {
     const result = await pool
       .request()
       .input("CallerUserId", sql.Int, req.user.userId)
       .input("AccountId", sql.Int, accountId)
       .input("OperationCode", sql.NVarChar, operationCode)
       .input("Amount", sql.Decimal(18, 2), amount)
       .input("Description", sql.NVarChar, description)
       .execute("dbo.sp_CreateTransaction");
   });
   ```

3. **Database:**
   ```sql
   -- sp_CreateTransaction
   CREATE PROCEDURE sp_CreateTransaction
     @CallerUserId INT,
     @AccountId INT,
     @OperationCode NVARCHAR(50),
     @Amount DECIMAL(18,2),
     @Description NVARCHAR(500) = NULL
   AS
   BEGIN
     -- Проверка прав доступа
     DECLARE @HasAccess BIT = dbo.fn_RequireRole(@CallerUserId, 'Admin,Manager,Client');

     IF @HasAccess = 0
       THROW 53100, 'Недостаточно прав для создания транзакции', 1;

     -- Получение текущего баланса
     DECLARE @CurrentBalance DECIMAL(18,2);
     SELECT @CurrentBalance = Balance FROM Accounts WHERE AccountId = @AccountId;

     -- Валидация для списания
     IF @OperationCode = 'DEBIT' AND @CurrentBalance < @Amount
       THROW 53101, 'Недостаточно средств на счете', 1;

     -- Вычисление нового баланса
     DECLARE @NewBalance DECIMAL(18,2);
     IF @OperationCode = 'CREDIT'
       SET @NewBalance = @CurrentBalance + @Amount;
     ELSE
       SET @NewBalance = @CurrentBalance - @Amount;

     -- Создание транзакции
     INSERT INTO Transactions (AccountId, OperationCode, Amount, BalanceBefore, BalanceAfter, OperationDate, Description)
     VALUES (@AccountId, @OperationCode, @Amount, @CurrentBalance, @NewBalance, GETDATE(), @Description);

     -- Обновление баланса счета
     UPDATE Accounts SET Balance = @NewBalance WHERE AccountId = @AccountId;

     -- Аудит
     INSERT INTO AuditLog (UserId, Action, TableName, RecordId, Details)
     VALUES (@CallerUserId, 'CREATE', 'Transactions', SCOPE_IDENTITY(), @Description);

     -- Возврат созданной транзакции
     SELECT * FROM Transactions WHERE TransactionId = SCOPE_IDENTITY();
   END
   ```

## Безопасность

### Многоуровневая защита:

1. **Frontend:**

   - JWT токены в localStorage
   - Автоматический logout при 401
   - Ролевой контроль доступа на UI

2. **Backend:**

   - Проверка JWT токена в middleware
   - Валидация входных данных
   - Ролевой контроль доступа

3. **Database:**
   - Все операции через хранимые процедуры
   - Проверка прав доступа в процедурах
   - Dynamic Data Masking
   - Шифрование чувствительных данных
   - Аудит всех операций

## Оптимизация производительности

1. **Пагинация:**

   - Ограничение количества записей (50 за раз)
   - Предотвращение перегрузки памяти

2. **Пул соединений:**

   - Переиспользование соединений
   - Максимум 10 одновременных соединений

3. **Индексы:**
   - Индексы на часто используемых полях
   - Оптимизация запросов

## Обработка ошибок

1. **Стандартизированные коды ошибок:**

   - 53100-53199 - ошибки бизнес-логики
   - 400 - ошибки валидации
   - 500 - внутренние ошибки сервера

2. **Логирование:**

   - Все ошибки логируются на backend
   - Детальная информация для отладки

3. **Пользовательские сообщения:**
   - Понятные сообщения об ошибках
   - Кнопки "Попробовать снова"


