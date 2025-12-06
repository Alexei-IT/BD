const express = require("express");
const router = express.Router();
const { getPool, sql } = require("../config/db");

// Получить список ролей (доступно всем авторизованным)
router.get("/", async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT RoleId, RoleName, Description 
      FROM dbo.Roles 
      ORDER BY RoleId
    `);

    res.json({ roles: result.recordset });
  } catch (error) {
    console.error("Ошибка получения ролей:", error);
    res.status(500).json({
      error: "Ошибка при получении ролей",
      message: error.message,
    });
  }
});

module.exports = router;





