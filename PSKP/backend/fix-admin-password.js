// Скрипт для обновления паролей тестовых пользователей
require("dotenv").config();
const { getPool, sql } = require("./config/db");

async function fixPasswords() {
  try {
    const pool = await getPool();

    console.log("Обновление паролей тестовых пользователей...\n");

    // Список пользователей и их паролей
    const users = [
      { login: "admin", password: "Admin123!" },
      { login: "manager", password: "Manager123!" },
      { login: "analyst", password: "Analyst123!" },
      { login: "client1", password: "Client123!" },
      { login: "client2", password: "Client123!" },
    ];

    for (const user of users) {
      // ВАЖНО: Используем SQL Server для хеширования пароля
      // Это гарантирует совместимость с проверкой пароля при авторизации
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
            `✓ Пароль обновлен для пользователя: ${user.login} (${
              userData.FullName || "N/A"
            })`
          );
        } else {
          console.log(`⚠ Пользователь не найден: ${user.login}`);
        }
      }
    }

    console.log("\n✓ Обновление завершено!");
    console.log("\nТеперь можно войти с паролями:");
    console.log("  admin / Admin123!");
    console.log("  manager / Manager123!");
    console.log("  analyst / Analyst123!");
    console.log("  client1 / Client123!");
    console.log("  client2 / Client123!");

    await pool.close();
  } catch (error) {
    console.error("Ошибка:", error);
  }
}

fixPasswords();
