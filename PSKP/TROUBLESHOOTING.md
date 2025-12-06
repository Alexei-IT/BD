# Решение проблем

## Проблема: Не получается зарегистрироваться или войти

### Шаг 1: Проверка подключения к базе данных

Запустите тестовый скрипт:

```bash
cd backend
node test-connection.js
```

Этот скрипт проверит:

- Подключение к SQL Server
- Наличие таблиц
- Формат хранения паролей

### Шаг 2: Проверка настроек .env

Убедитесь, что файл `backend/.env` существует и содержит правильные настройки:

```env
DB_SERVER=localhost
DB_NAME=BankDB
DB_USER=sa
DB_PASSWORD=ваш_пароль
JWT_SECRET=your-secret-key-change-in-production
PORT=3001
```

### Шаг 3: Проверка базы данных

1. Откройте SQL Server Management Studio
2. Подключитесь к серверу
3. Убедитесь, что база данных `BankDB` существует
4. Проверьте наличие таблиц:
   ```sql
   SELECT * FROM dbo.Users;
   SELECT * FROM dbo.Roles;
   ```

### Шаг 4: Проверка формата хеша пароля

Выполните в SQL Server:

```sql
-- Проверяем формат хеша для пользователя admin
SELECT
    Login,
    PasswordHash,
    LEN(PasswordHash) AS HashLength,
    LEFT(PasswordHash, 10) AS HashStart
FROM dbo.Users
WHERE Login = 'admin';
```

Затем используйте тестовый endpoint:

```bash
curl -X POST http://localhost:3001/api/auth/test-hash \
  -H "Content-Type: application/json" \
  -d '{"password": "Admin123!"}'
```

Это покажет, как хранится хеш в базе и как он вычисляется в Node.js.

### Шаг 5: Проверка логов сервера

Запустите backend с подробным логированием:

```bash
cd backend
npm start
```

Попробуйте войти или зарегистрироваться и посмотрите на вывод в консоли. Там будут детали ошибок.

### Шаг 6: Типичные проблемы

#### Проблема: "Ошибка подключения к базе данных"

- Проверьте, что SQL Server запущен
- Проверьте правильность логина и пароля в .env
- Проверьте, что база данных BankDB существует

#### Проблема: "Роль Client не найдена"

- Убедитесь, что скрипт bd.sql выполнен полностью
- Проверьте наличие ролей: `SELECT * FROM dbo.Roles;`

#### Проблема: "Неверный логин или пароль" (при правильных данных)

- Возможно, проблема с форматом хеша пароля
- Используйте тестовый endpoint `/api/auth/test-hash` для диагностики
- Проверьте, что пароли в базе созданы через процедуру `sp_CreateUser`

### Шаг 7: Пересоздание тестовых пользователей

Если проблема с тестовыми пользователями, пересоздайте их:

```sql
-- Удаляем старых пользователей
DELETE FROM dbo.Users WHERE Login IN ('admin', 'manager', 'analyst', 'client1', 'client2');

-- Создаем заново
EXEC dbo.sp_CreateUser @CallerUserId = NULL, @Login='admin', @Password='Admin123!',
    @FullName='Системный Администратор', @RoleId=1, @PassportNum='AB123456',
    @Email='admin@bank.local', @Phone='+375291111111';

EXEC dbo.sp_CreateUser @CallerUserId = NULL, @Login='manager', @Password='Manager123!',
    @FullName='Менеджер Банка', @RoleId=2, @PassportNum='CD654321',
    @Email='manager@bank.local', @Phone='+375292222222';

EXEC dbo.sp_CreateUser @CallerUserId = NULL, @Login='analyst', @Password='Analyst123!',
    @FullName='Аналитик Банка', @RoleId=3, @PassportNum='EF789012',
    @Email='analyst@bank.local', @Phone='+375293333333';

EXEC dbo.sp_CreateUser @CallerUserId = NULL, @Login='client1', @Password='Client123!',
    @FullName='Иван Иванов', @RoleId=4, @PassportNum='GH345678',
    @Email='ivan@example.com', @Phone='+375294444444';
```

### Шаг 8: Проверка формата хеша в SQL Server

SQL Server использует `CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', @Password), 2)`, где:

- `HASHBYTES('SHA2_256', ...)` возвращает VARBINARY(32)
- `CONVERT(..., 2)` конвертирует в hex строку БЕЗ префикса 0x
- Результат - строка из 64 символов (hex)

В Node.js мы используем `crypto.createHash('sha256').digest('hex')`, который также возвращает 64-символьную hex строку.

Если форматы не совпадают, проверьте:

1. Кодировку (должна быть UTF-8)
2. Регистр символов (приводим к верхнему)
3. Наличие префиксов или пробелов
