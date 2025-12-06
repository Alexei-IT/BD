const sql = require("mssql");

// Если указан connection string, используем его
let config;
if (process.env.DB_CONNECTION_STRING) {
  // Используем connection string напрямую
  config = process.env.DB_CONNECTION_STRING;
} else {
  // Обычная конфигурация
  config = {
    server: process.env.DB_SERVER || "localhost",
    database: process.env.DB_NAME || "BankDB",
    user: process.env.DB_USER || "sa",
    password: process.env.DB_PASSWORD || "",
    options: {
      encrypt: false, // Для локального SQL Server
      trustServerCertificate: true,
      enableArithAbort: true,
      instanceName: process.env.DB_INSTANCE || undefined, // Для именованных экземпляров
      port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : undefined, // Явно указать порт если нужно
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
    },
  };
}

let pool = null;

async function getPool() {
  if (!pool) {
    try {
      // Если config - это connection string (строка)
      if (typeof config === "string") {
        console.log("Использование connection string для подключения...");
        pool = await sql.connect(config);
        console.log("✓ Подключение к базе данных установлено");
        return pool;
      }

      // Если config - это объект, пробуем разные варианты подключения
      const configs = [
        // Вариант 1: Текущая конфигурация
        config,
        // Вариант 2: Именованные каналы для локального подключения
        {
          ...config,
          server: "(local)",
        },
        // Вариант 3: Точка для локального подключения
        {
          ...config,
          server: ".",
        },
      ];

      let lastError = null;
      for (const tryConfig of configs) {
        try {
          const serverName =
            typeof tryConfig === "string"
              ? "connection string"
              : tryConfig.server;
          console.log(`Попытка подключения к ${serverName}...`);
          pool = await sql.connect(tryConfig);
          console.log("✓ Подключение к базе данных установлено");
          return pool;
        } catch (err) {
          lastError = err;
          const serverName =
            typeof tryConfig === "string"
              ? "connection string"
              : tryConfig.server;
          console.log(
            `✗ Не удалось подключиться к ${serverName}: ${err.message}`
          );
          if (pool) {
            try {
              await pool.close();
            } catch (e) {}
            pool = null;
          }
        }
      }

      // Если все попытки не удались, выбрасываем последнюю ошибку
      throw lastError || new Error("Не удалось подключиться к базе данных");
    } catch (err) {
      console.error("Ошибка подключения к базе данных:", err);
      console.error("Детали ошибки:", err.message);
      console.error("Код ошибки:", err.code);

      if (typeof config === "string") {
        console.error("Используется connection string");
      } else {
        console.error("Конфигурация:", {
          server: config.server,
          database: config.database,
          user: config.user,
          hasPassword: !!config.password,
        });
      }

      console.error("\nПопробуйте:");
      console.error("  1. node test-connection-string.js");
      console.error(
        "  2. powershell -ExecutionPolicy Bypass -File check-sql-server.ps1"
      );
      throw err;
    }
  }
  return pool;
}

async function closePool() {
  if (pool) {
    await pool.close();
    pool = null;
    console.log("Подключение к базе данных закрыто");
  }
}

module.exports = {
  getPool,
  closePool,
  sql,
};
