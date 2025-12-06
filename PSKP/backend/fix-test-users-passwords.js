/**
 * Скрипт для исправления паролей тестовых пользователей
 *
 * Этот скрипт перехеширует пароли всех тестовых пользователей через SQL Server,
 * чтобы они совпадали с методом проверки при авторизации.
 *
 * Использование:
 * node fix-test-users-passwords.js
 */

require("dotenv").config();
const { getPool, sql } = require("./config/db");

async function fixTestUsersPasswords() {
  let pool;
  try {
    console.log("=== Исправление паролей тестовых пользователей ===");
    console.log("Подключение к базе данных...");

    pool = await getPool();
    console.log("✓ Подключение установлено");
    console.log("");

    // Список тестовых пользователей и их паролей
    const testUsers = [
      { login: "admin", password: "Admin123!" },
      { login: "manager", password: "Manager123!" },
      { login: "analyst", password: "Analyst123!" },
      { login: "client1", password: "Client123!" },
      { login: "client2", password: "Client123!" },
    ];

    let fixed = 0;
    let notFound = 0;

    for (const user of testUsers) {
      try {
        // Перехешируем пароль через SQL Server (тот же метод, что при авторизации)
        const result = await pool
          .request()
          .input("Login", sql.NVarChar, user.login)
          .input("Password", sql.NVarChar, user.password).query(`
            UPDATE dbo.Users
            SET PasswordHash = CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', @Password), 2),
                UpdatedAt = GETDATE()
            WHERE Login = @Login AND IsDeleted = 0;
            
            SELECT UserId, Login, FullName, 
                   CASE 
                     WHEN @@ROWCOUNT > 0 THEN 1 
                     ELSE 0 
                   END AS Updated
            FROM dbo.Users
            WHERE Login = @Login AND IsDeleted = 0;
          `);

        if (result.recordset.length > 0) {
          const userData = result.recordset[0];
          if (userData.Updated === 1) {
            console.log(
              `✓ Исправлен пароль для: ${user.login} (${
                userData.FullName || "N/A"
              })`
            );
            fixed++;
          } else {
            console.log(`⚠ Пользователь не найден: ${user.login}`);
            notFound++;
          }
        } else {
          console.log(`⚠ Пользователь не найден: ${user.login}`);
          notFound++;
        }
      } catch (error) {
        console.error(`✗ Ошибка при обновлении ${user.login}:`, error.message);
      }
    }

    console.log(`\n=== Результат ===`);
    console.log(`Исправлено: ${fixed}`);
    console.log(`Не найдено: ${notFound}`);
    console.log(`Всего обработано: ${testUsers.length}`);

    if (fixed > 0) {
      console.log("\n✓ Пароли успешно исправлены!");
      console.log("\nТеперь можно войти с паролями:");
      testUsers.forEach((u) => {
        console.log(`  ${u.login} / ${u.password}`);
      });
    }

    console.log("\n=== Готово ===");

    // Проверяем, что пароли действительно обновились
    console.log("\n=== Проверка обновленных паролей ===");
    try {
      const checkResult = await pool.request().query(`
          SELECT 
            Login,
            LEFT(PasswordHash, 20) + '...' AS PasswordHashPreview,
            LEN(PasswordHash) AS HashLength,
            UpdatedAt
          FROM dbo.Users
          WHERE Login IN ('admin', 'manager', 'analyst', 'client1', 'client2')
            AND IsDeleted = 0
          ORDER BY Login
        `);

      if (checkResult.recordset.length > 0) {
        console.log("Найдено пользователей:", checkResult.recordset.length);
        checkResult.recordset.forEach((u) => {
          console.log(
            `  ${u.Login}: хеш длиной ${u.HashLength}, обновлен ${u.UpdatedAt}`
          );
        });
      } else {
        console.log("⚠ Пользователи не найдены в базе данных!");
      }
    } catch (checkError) {
      console.error("Ошибка при проверке:", checkError.message);
    }

    // Закрываем пул соединений
    try {
      if (pool && pool.close) {
        await pool.close();
      }
    } catch (closeError) {
      // Игнорируем ошибки закрытия
    }
  } catch (error) {
    console.error("\n✗ Ошибка при исправлении паролей:", error);
    console.error("Детали:", error.message);
    if (error.stack) {
      console.error("Stack:", error.stack);
    }

    // Показываем полезную информацию
    if (error.message && error.message.includes("connect")) {
      console.error("\n⚠ Проблема с подключением к базе данных!");
      console.error("Проверьте:");
      console.error("  1. SQL Server запущен");
      console.error("  2. Файл .env в папке backend настроен правильно");
      console.error("  3. База данных BankDB существует");
    }
  } finally {
    setTimeout(() => process.exit(0), 2000);
  }
}

// Запускаем скрипт
fixTestUsersPasswords();


