const express = require("express");
const router = express.Router();
const { getPool, sql } = require("../config/db");
const { authenticateToken } = require("../middleware/auth");

// Финансовая аналитика (Analyst/Admin)
router.get("/financial", authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    
    const startDate = req.query.startDate || null;
    const endDate = req.query.endDate || null;
    const currency = req.query.currency || null;
    const productType = req.query.productType || null;

    const result = await pool
      .request()
      .input("StartDate", sql.Date, startDate)
      .input("EndDate", sql.Date, endDate)
      .input("Currency", sql.NVarChar, currency)
      .input("ProductType", sql.NVarChar, productType)
      .execute("dbo.sp_GetFinancialAnalysis");

    // Процедура возвращает несколько результирующих наборов
    const recordsets = result.recordsets;
    
    res.json({
      transactionSummary: recordsets[0] || [],
      activeAccounts: recordsets[1] || [],
      topAccounts: recordsets[2] || [],
      dailyStatistics: recordsets[3] || [],
    });
  } catch (error) {
    console.error("Ошибка получения аналитики:", error);
    res.status(500).json({
      error: "Ошибка при получении финансовой аналитики",
      message: error.message,
    });
  }
});

// Начислить проценты (Admin)
router.post("/apply-interest", authenticateToken, async (req, res) => {
  try {
    const { asOfDate } = req.body;

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("AsOfDate", sql.Date, asOfDate || null)
      .execute("dbo.sp_ApplyMonthlyInterest");

    res.json({
      message: "Проценты успешно начислены",
    });
  } catch (error) {
    console.error("Ошибка начисления процентов:", error);
    const statusCode = error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при начислении процентов",
      message: error.message,
    });
  }
});

module.exports = router;





