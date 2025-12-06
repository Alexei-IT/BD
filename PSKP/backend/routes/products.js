const express = require("express");
const router = express.Router();
const { getPool, sql } = require("../config/db");
const { authenticateToken } = require("../middleware/auth");

// Получить продукты (доступно всем)
router.get("/", async (req, res) => {
  try {
    const pool = await getPool();
    const onlyActive = req.query.onlyActive !== "false";
    
    const result = await pool
      .request()
      .input("OnlyActive", sql.Bit, onlyActive ? 1 : 0)
      .execute("dbo.sp_GetProducts");

    res.json({ products: result.recordset });
  } catch (error) {
    console.error("Ошибка получения продуктов:", error);
    res.status(500).json({
      error: "Ошибка при получении продуктов",
      message: error.message,
    });
  }
});

// Создать продукт (Admin)
router.post("/", authenticateToken, async (req, res) => {
  try {
    const {
      name,
      productType,
      interestRate,
      currency,
      minBalance,
      maxBalance,
      isActive,
    } = req.body;

    if (!name || !productType || interestRate === undefined) {
      return res.status(400).json({
        error: "Name, ProductType и InterestRate обязательны",
      });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("Name", sql.NVarChar, name)
      .input("ProductType", sql.NVarChar, productType)
      .input("InterestRate", sql.Decimal(5, 2), interestRate)
      .input("Currency", sql.NVarChar, currency || "BYN")
      .input("MinBalance", sql.Decimal(18, 2), minBalance || null)
      .input("MaxBalance", sql.Decimal(18, 2), maxBalance || null)
      .input("IsActive", sql.Bit, isActive !== undefined ? isActive : 1)
      .execute("dbo.sp_CreateProduct");

    res.status(201).json({
      message: "Продукт успешно создан",
      productId: result.recordset[0].ProductId,
    });
  } catch (error) {
    console.error("Ошибка создания продукта:", error);
    const statusCode = error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при создании продукта",
      message: error.message,
    });
  }
});

// Обновить продукт (Admin)
router.put("/:productId", authenticateToken, async (req, res) => {
  try {
    const { productId } = req.params;
    const {
      name,
      productType,
      interestRate,
      currency,
      minBalance,
      maxBalance,
      isActive,
    } = req.body;

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("ProductId", sql.Int, parseInt(productId))
      .input("Name", sql.NVarChar, name || null)
      .input("ProductType", sql.NVarChar, productType || null)
      .input("InterestRate", sql.Decimal(5, 2), interestRate || null)
      .input("Currency", sql.NVarChar, currency || null)
      .input("MinBalance", sql.Decimal(18, 2), minBalance || null)
      .input("MaxBalance", sql.Decimal(18, 2), maxBalance || null)
      .input("IsActive", sql.Bit, isActive !== undefined ? isActive : null)
      .execute("dbo.sp_UpdateProduct");

    res.json({
      message: "Продукт успешно обновлен",
      productId: parseInt(productId),
    });
  } catch (error) {
    console.error("Ошибка обновления продукта:", error);
    const statusCode = error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при обновлении продукта",
      message: error.message,
    });
  }
});

// Удалить продукт (Admin)
router.delete("/:productId", authenticateToken, async (req, res) => {
  try {
    const { productId } = req.params;

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("ProductId", sql.Int, parseInt(productId))
      .execute("dbo.sp_DeleteProduct");

    res.json({
      message: "Продукт успешно деактивирован",
      product: result.recordset[0],
    });
  } catch (error) {
    console.error("Ошибка удаления продукта:", error);
    const statusCode = error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при удалении продукта",
      message: error.message,
    });
  }
});

module.exports = router;





