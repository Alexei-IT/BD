const express = require("express");
const router = express.Router();
const { getPool, sql } = require("../config/db");
const { authenticateToken } = require("../middleware/auth");

// Получить транзакции с пагинацией
router.get("/", authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();

    // Client может видеть только свои транзакции
    const roleName = req.user.roleName || req.user.role;
    const accountId = req.query.accountId
      ? parseInt(req.query.accountId)
      : null;
    const userId =
      roleName === "Client"
        ? req.user.userId
        : req.query.userId
        ? parseInt(req.query.userId)
        : null;
    const dateFrom = req.query.dateFrom || null;
    const dateTo = req.query.dateTo || null;

    // Оптимизированная загрузка: сначала 100 последних, потом можно загрузить еще 50
    const limit = parseInt(req.query.limit) || 100; // По умолчанию 100 последних транзакций
    const offset = parseInt(req.query.offset) || 0; // Смещение для загрузки еще

    console.log("Запрос транзакций:", {
      callerRole: roleName,
      callerUserId: req.user.userId,
      accountId,
      userId,
      dateFrom,
      dateTo,
      limit,
      offset,
    });

    // Используем оптимизированный запрос с OFFSET/FETCH для быстрой загрузки
    // Это использует индексы эффективно и не загружает все данные в память

    // Сначала получаем общее количество (быстрый COUNT)
    let countQuery = `
      SELECT COUNT(*) as TotalCount
      FROM dbo.Transactions T
      WHERE 1=1
    `;
    const countRequest = pool.request();

    if (userId) {
      countQuery += ` AND T.UserId = @UserId`;
      countRequest.input("UserId", sql.Int, userId);
    }
    if (accountId) {
      countQuery += ` AND T.AccountId = @AccountId`;
      countRequest.input("AccountId", sql.Int, accountId);
    }
    if (dateFrom) {
      countQuery += ` AND CAST(T.OperationDate AS DATE) >= @DateFrom`;
      countRequest.input("DateFrom", sql.Date, dateFrom);
    }
    if (dateTo) {
      countQuery += ` AND CAST(T.OperationDate AS DATE) <= @DateTo`;
      countRequest.input("DateTo", sql.Date, dateTo);
    }

    const countResult = await countRequest.query(countQuery);
    const totalCount = countResult.recordset[0]?.TotalCount || 0;

    // Получаем только нужные записи с OFFSET/FETCH (использует индексы)
    // ВАЖНО: OFFSET и FETCH должны быть числами, не параметрами для правильной работы
    let dataQuery = `
      SELECT 
        T.TransactionId, 
        T.OperationDate,
        T.AccountId,
        A.AccountNumber,
        T.UserId,
        U.FullName,
        OT.OperationCode,
        OT.OperationName,
        T.Amount,
        T.Currency,
        T.BalanceBefore,
        T.BalanceAfter,
        T.Description
      FROM dbo.Transactions T
      INNER JOIN dbo.Accounts A ON T.AccountId = A.AccountId
      INNER JOIN dbo.Users U ON T.UserId = U.UserId
      INNER JOIN dbo.OperationTypes OT ON T.OperationTypeId = OT.OperationTypeId
      WHERE 1=1
    `;

    const dataRequest = pool.request();
    if (userId) {
      dataQuery += ` AND T.UserId = @UserId`;
      dataRequest.input("UserId", sql.Int, userId);
    }
    if (accountId) {
      dataQuery += ` AND T.AccountId = @AccountId`;
      dataRequest.input("AccountId", sql.Int, accountId);
    }
    if (dateFrom) {
      dataQuery += ` AND CAST(T.OperationDate AS DATE) >= @DateFrom`;
      dataRequest.input("DateFrom", sql.Date, dateFrom);
    }
    if (dateTo) {
      dataQuery += ` AND CAST(T.OperationDate AS DATE) <= @DateTo`;
      dataRequest.input("DateTo", sql.Date, dateTo);
    }

    // Используем индекс по OperationDate для быстрой сортировки
    // ВАЖНО: OFFSET и FETCH должны использовать параметры правильно
    dataQuery += ` ORDER BY T.OperationDate DESC`;
    dataQuery += ` OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY`;

    // Убеждаемся, что offset и limit - это числа
    const safeOffset = Math.max(0, parseInt(offset) || 0);
    const safeLimit = Math.max(1, Math.min(1000, parseInt(limit) || 100)); // Максимум 1000 за раз

    dataRequest.input("Offset", sql.Int, safeOffset);
    dataRequest.input("Limit", sql.Int, safeLimit);

    // Логируем финальный запрос для отладки
    console.log("Выполняемый SQL запрос (с параметрами):", {
      offset: safeOffset,
      limit: safeLimit,
      userId,
      accountId,
      dateFrom,
      dateTo,
    });

    const result = await dataRequest.query(dataQuery);
    const paginatedTransactions = result.recordset || [];
    const hasMore = safeOffset + safeLimit < totalCount;

    console.log(
      "Результат запроса транзакций:",
      paginatedTransactions.length,
      "из",
      totalCount,
      "транзакций (offset:",
      safeOffset,
      "limit:",
      safeLimit,
      "hasMore:",
      hasMore,
      ")"
    );

    // ВАЖНО: Проверяем, что действительно вернулось ограниченное количество
    if (paginatedTransactions.length > safeLimit) {
      console.warn("ВНИМАНИЕ: Вернулось больше транзакций, чем запрошено!", {
        requested: safeLimit,
        received: paginatedTransactions.length,
        totalCount: totalCount,
      });
    }

    res.json({
      transactions: paginatedTransactions,
      pagination: {
        limit: safeLimit,
        offset: safeOffset,
        totalCount,
        hasMore,
        loaded: paginatedTransactions.length + safeOffset,
      },
    });
  } catch (error) {
    console.error("Ошибка получения транзакций:", error);
    console.error("Детали ошибки:", error.message);
    console.error("Stack:", error.stack);

    // Если это ошибка от хранимой процедуры с кодом 53100-53199, возвращаем 400
    const statusCode =
      error.number >= 53100 && error.number <= 53199 ? 400 : 500;

    res.status(statusCode).json({
      error: "Ошибка при получении транзакций",
      message: error.message,
    });
  }
});

// Создать транзакцию (Admin/Manager/Client)
router.post("/", authenticateToken, async (req, res) => {
  try {
    const { accountId, operationCode, amount, description } = req.body;

    if (!accountId || !operationCode || amount === undefined) {
      return res.status(400).json({
        error: "AccountId, OperationCode и Amount обязательны",
      });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("AccountId", sql.Int, accountId)
      .input("OperationCode", sql.NVarChar, operationCode)
      .input("Amount", sql.Decimal(18, 2), amount)
      .input("Description", sql.NVarChar, description || null)
      .execute("dbo.sp_CreateTransaction");

    res.status(201).json({
      message: "Транзакция успешно создана",
      transaction: result.recordset[0],
    });
  } catch (error) {
    console.error("Ошибка создания транзакции:", error);
    const statusCode =
      error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при создании транзакции",
      message: error.message,
    });
  }
});

// Перевод денег
router.post("/transfer", authenticateToken, async (req, res) => {
  try {
    const { fromAccountId, toAccountId, amount, description } = req.body;

    if (!fromAccountId || !toAccountId || amount === undefined) {
      return res.status(400).json({
        error: "FromAccountId, ToAccountId и Amount обязательны",
      });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("FromAccountId", sql.Int, fromAccountId)
      .input("ToAccountId", sql.Int, toAccountId)
      .input("Amount", sql.Decimal(18, 2), amount)
      .input("Description", sql.NVarChar, description || null)
      .execute("dbo.sp_TransferMoney");

    res.json({
      message: "Перевод выполнен успешно",
      success: true,
    });
  } catch (error) {
    console.error("Ошибка перевода:", error);
    const statusCode =
      error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при выполнении перевода",
      message: error.message,
    });
  }
});

module.exports = router;
