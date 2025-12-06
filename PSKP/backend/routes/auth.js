const express = require("express");
const router = express.Router();
const crypto = require("crypto");
const { getPool, sql } = require("../config/db");
const { generateToken } = require("../middleware/auth");

// Регистрация (только для создания клиентов)
router.post("/register", async (req, res) => {
  try {
    const { login, password, fullName, passportNum, email, phone, address } =
      req.body;

    if (!login || !password || !fullName) {
      return res.status(400).json({ error: "Логин, пароль и ФИО обязательны" });
    }

    const pool = await getPool();

    // Проверяем, существует ли пользователь
    const checkUser = await pool
      .request()
      .input("login", sql.NVarChar, login)
      .query(
        "SELECT UserId FROM dbo.Users WHERE Login = @login AND IsDeleted = 0"
      );

    if (checkUser.recordset.length > 0) {
      return res
        .status(400)
        .json({ error: "Пользователь с таким логином уже существует" });
    }

    // Получаем RoleId для Client (обычно это 4)
    const roleResult = await pool
      .request()
      .input("roleName", sql.NVarChar, "Client")
      .query("SELECT RoleId FROM dbo.Roles WHERE RoleName = @roleName");

    if (roleResult.recordset.length === 0) {
      return res
        .status(500)
        .json({ error: "Роль Client не найдена в базе данных" });
    }

    const roleId = roleResult.recordset[0].RoleId;

    // ВСЕГДА используем SQL Server для хеширования пароля
    // Это гарантирует совместимость с проверкой пароля при авторизации
    // Используем прямой INSERT с хешированием через SQL Server
    const result = await pool
      .request()
      .input("Login", sql.NVarChar, login)
      .input("Password", sql.NVarChar, password) // Передаем пароль, SQL Server захеширует
      .input("FullName", sql.NVarChar, fullName)
      .input("RoleId", sql.Int, roleId)
      .input("PassportNum", sql.NVarChar, passportNum || null)
      .input("Email", sql.NVarChar, email || null)
      .input("Phone", sql.NVarChar, phone || null)
      .input("Address", sql.NVarChar, address || null).query(`
        INSERT INTO dbo.Users (Login, PasswordHash, RoleId, FullName, PassportNum, Email, Phone, Address, CreatedAt, UpdatedAt)
        VALUES (
          @Login, 
          CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', @Password), 2),
          @RoleId, 
          @FullName, 
          @PassportNum, 
          @Email, 
          @Phone, 
          @Address, 
          GETDATE(), 
          GETDATE()
        );
        SELECT SCOPE_IDENTITY() AS UserId;
      `);

    const userId = result.recordset[0].UserId;

    res.status(201).json({
      message: "Пользователь успешно зарегистрирован",
      userId: userId,
      login: login,
    });
  } catch (error) {
    console.error("Ошибка регистрации:", error);
    console.error("Детали ошибки:", error.message);
    console.error("Stack trace:", error.stack);
    res.status(500).json({
      error: "Ошибка при регистрации пользователя",
      details:
        process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

// Авторизация
router.post("/login", async (req, res) => {
  try {
    const { login, password } = req.body;

    if (!login || !password) {
      return res.status(400).json({ error: "Логин и пароль обязательны" });
    }

    const pool = await getPool();

    // Сначала получаем данные пользователя
    const userResult = await pool.request().input("Login", sql.NVarChar, login)
      .query(`
        SELECT 
          U.UserId, 
          U.Login, 
          U.PasswordHash,
          U.RoleId, 
          U.IsBlocked, 
          U.IsDeleted,
          R.RoleName, 
          U.FullName
        FROM dbo.Users U
        INNER JOIN dbo.Roles R ON U.RoleId = R.RoleId
        WHERE U.Login = @Login AND U.IsDeleted = 0
      `);

    if (userResult.recordset.length === 0) {
      return res.status(401).json({ error: "Неверный логин или пароль" });
    }

    const user = userResult.recordset[0];

    if (user.IsBlocked) {
      return res.status(403).json({ error: "Пользователь заблокирован" });
    }

    // Проверяем пароль отдельным запросом для надежности
    // Используем точное сравнение через SQL Server
    const passwordCheckResult = await pool
      .request()
      .input("Login", sql.NVarChar, login)
      .input("Password", sql.NVarChar, password).query(`
        SELECT 
          CASE 
            WHEN PasswordHash = CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', @Password), 2) 
            THEN 1 
            ELSE 0 
          END AS PasswordMatch,
          PasswordHash AS StoredHash,
          CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', @Password), 2) AS ComputedHash,
          LEN(PasswordHash) AS StoredHashLength,
          LEN(CONVERT(NVARCHAR(256), HASHBYTES('SHA2_256', @Password), 2)) AS ComputedHashLength
        FROM dbo.Users
        WHERE Login = @Login AND IsDeleted = 0
      `);

    if (passwordCheckResult.recordset.length === 0) {
      return res.status(401).json({ error: "Неверный логин или пароль" });
    }

    const passwordCheck = passwordCheckResult.recordset[0];
    const passwordValid = passwordCheck.PasswordMatch === 1;

    // Для отладки при неудаче
    if (!passwordValid) {
      console.log("=== Отладка проверки пароля ===");
      console.log("Логин:", login);
      console.log("Введенный пароль:", password);
      console.log("Хеш из БД:", passwordCheck.StoredHash);
      console.log("Вычисленный хеш:", passwordCheck.ComputedHash);
      console.log("Длина хеша из БД:", passwordCheck.StoredHashLength);
      console.log("Длина вычисленного хеша:", passwordCheck.ComputedHashLength);
      console.log("PasswordMatch (из SQL):", passwordCheck.PasswordMatch);

      // Проверяем сравнение вручную
      if (passwordCheck.StoredHash && passwordCheck.ComputedHash) {
        const stored = (passwordCheck.StoredHash || "").toString().trim();
        const computed = (passwordCheck.ComputedHash || "").toString().trim();
        console.log("Совпадают (строгое сравнение):", stored === computed);
        console.log(
          "Совпадают (без учета регистра):",
          stored.toUpperCase() === computed.toUpperCase()
        );

        // Показываем первые и последние символы для диагностики
        console.log("Первые 10 символов хеша из БД:", stored.substring(0, 10));
        console.log(
          "Первые 10 символов вычисленного хеша:",
          computed.substring(0, 10)
        );
        console.log(
          "Последние 10 символов хеша из БД:",
          stored.substring(stored.length - 10)
        );
        console.log(
          "Последние 10 символов вычисленного хеша:",
          computed.substring(computed.length - 10)
        );

        // Побайтовое сравнение
        if (stored !== computed) {
          for (let i = 0; i < Math.min(stored.length, computed.length); i++) {
            if (stored[i] !== computed[i]) {
              console.log(
                `Различие на позиции ${i}: '${
                  stored[i]
                }' (код: ${stored.charCodeAt(i)}) vs '${
                  computed[i]
                }' (код: ${computed.charCodeAt(i)})`
              );
              break;
            }
          }
        }
      }
      console.log("================================");
    }

    if (!passwordValid) {
      return res.status(401).json({ error: "Неверный логин или пароль" });
    }

    // Генерируем токен
    const token = generateToken({
      UserId: user.UserId,
      Login: user.Login,
      RoleId: user.RoleId,
      RoleName: user.RoleName,
    });

    res.json({
      message: "Авторизация успешна",
      token: token,
      user: {
        userId: user.UserId,
        login: user.Login,
        fullName: user.FullName,
        roleId: user.RoleId,
        roleName: user.RoleName,
      },
    });
  } catch (error) {
    console.error("Ошибка авторизации:", error);
    console.error("Детали ошибки:", error.message);
    console.error("Stack trace:", error.stack);
    res.status(500).json({
      error: "Ошибка при авторизации",
      details:
        process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

// Получение информации о текущем пользователе
router.get("/me", async (req, res) => {
  try {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({ error: "Токен отсутствует" });
    }

    const jwt = require("jsonwebtoken");
    const JWT_SECRET =
      process.env.JWT_SECRET || "your-secret-key-change-in-production";

    const decoded = jwt.verify(token, JWT_SECRET);

    const pool = await getPool();
    const result = await pool.request().input("userId", sql.Int, decoded.userId)
      .query(`
        SELECT U.UserId, U.Login, U.FullName, U.Email, U.Phone, U.Address,
               U.RoleId, R.RoleName, U.IsBlocked, U.CreatedAt
        FROM dbo.Users U
        INNER JOIN dbo.Roles R ON U.RoleId = R.RoleId
        WHERE U.UserId = @userId AND U.IsDeleted = 0
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: "Пользователь не найден" });
    }

    const userData = result.recordset[0];
    res.json({
      user: {
        userId: userData.UserId,
        login: userData.Login,
        fullName: userData.FullName,
        email: userData.Email,
        phone: userData.Phone,
        address: userData.Address,
        roleId: userData.RoleId,
        roleName: userData.RoleName,
        isBlocked: userData.IsBlocked,
        createdAt: userData.CreatedAt,
      },
    });
  } catch (error) {
    console.error("Ошибка получения информации о пользователе:", error);
    res
      .status(500)
      .json({ error: "Ошибка при получении информации о пользователе" });
  }
});

// Тестовый endpoint для проверки хеширования (только для разработки)
router.post("/test-hash", async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ error: "Пароль обязателен" });
    }

    // Node.js хеш
    const hashBuffer = crypto.createHash("sha256").update(password).digest();
    const nodeHash = hashBuffer.toString("hex").toUpperCase();

    // Проверяем, как хранится в базе
    const pool = await getPool();
    const testUser = await pool
      .request()
      .input("login", sql.NVarChar, "admin")
      .query("SELECT PasswordHash FROM dbo.Users WHERE Login = @login");

    let dbHash = null;
    if (testUser.recordset.length > 0) {
      dbHash = testUser.recordset[0].PasswordHash;
    }

    res.json({
      password: password,
      nodeHash: nodeHash,
      dbHash: dbHash,
      dbHashLength: dbHash ? dbHash.length : 0,
      nodeHashLength: nodeHash.length,
      match: dbHash
        ? nodeHash === dbHash.toUpperCase().replace(/^0X/, "")
        : false,
    });
  } catch (error) {
    console.error("Ошибка теста:", error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
