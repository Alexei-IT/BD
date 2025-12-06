const express = require("express");
const router = express.Router();
const { getPool, sql } = require("../config/db");
const { authenticateToken } = require("../middleware/auth");

// Получить счета
router.get("/", authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();

    // Client может видеть только свои счета, Admin/Manager - все
    const roleName = req.user.roleName || req.user.role;
    const userId =
      roleName === "Client"
        ? req.user.userId
        : req.query.userId
        ? parseInt(req.query.userId)
        : null;

    console.log("Запрос счетов:", {
      callerRole: roleName,
      callerUserId: req.user.userId,
      filterUserId: userId,
      userObject: req.user,
    });

    const result = await pool
      .request()
      .input("UserId", sql.Int, userId)
      .execute("dbo.sp_GetAccounts");

    console.log("Результат sp_GetAccounts:", result.recordset.length, "счетов");

    const accounts = result.recordset || [];

    res.json({ accounts: accounts });
  } catch (error) {
    console.error("Ошибка получения счетов:", error);
    console.error("Детали ошибки:", error.message);
    console.error("Stack:", error.stack);

    // Если это ошибка от хранимой процедуры с кодом 53100-53199, возвращаем 400
    const statusCode =
      error.number >= 53100 && error.number <= 53199 ? 400 : 500;

    res.status(statusCode).json({
      error: "Ошибка при получении счетов",
      message: error.message,
    });
  }
});

// Открыть счет (Admin/Manager)
router.post("/", authenticateToken, async (req, res) => {
  try {
    const { userId, productId, initialBalance } = req.body;

    if (!userId || !productId) {
      return res.status(400).json({
        error: "UserId и ProductId обязательны",
      });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("UserId", sql.Int, userId)
      .input("ProductId", sql.Int, productId)
      .input("InitialBalance", sql.Decimal(18, 2), initialBalance || 0)
      .execute("dbo.sp_OpenAccount");

    res.status(201).json({
      message: "Счет успешно открыт",
      account: result.recordset[0],
    });
  } catch (error) {
    console.error("Ошибка открытия счета:", error);
    const statusCode =
      error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при открытии счета",
      message: error.message,
    });
  }
});

// Закрыть счет (Admin/Manager)
router.post("/:accountId/close", authenticateToken, async (req, res) => {
  try {
    const { accountId } = req.params;
    const { description } = req.body;

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("AccountId", sql.Int, parseInt(accountId))
      .input("Description", sql.NVarChar, description || "Закрытие счета")
      .execute("dbo.sp_CloseAccount");

    res.json({
      message: "Счет успешно закрыт",
      account: result.recordset[0],
    });
  } catch (error) {
    console.error("Ошибка закрытия счета:", error);
    const statusCode =
      error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при закрытии счета",
      message: error.message,
    });
  }
});

module.exports = router;
