const express = require("express");
const router = express.Router();
const { getPool, sql } = require("../config/db");
const { authenticateToken } = require("../middleware/auth");

// Получить список пользователей (с маскированием данных в зависимости от роли)
router.get("/", authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("UserId", sql.Int, req.query.userId || null)
      .input("RoleId", sql.Int, req.query.roleId || null)
      .input("IsBlocked", sql.Bit, req.query.isBlocked || null)
      .execute("dbo.sp_GetUsers");

    res.json({ users: result.recordset });
  } catch (error) {
    console.error("Ошибка получения пользователей:", error);
    res.status(500).json({
      error: "Ошибка при получении пользователей",
      message: error.message,
    });
  }
});

// Создать пользователя (Admin/Manager)
router.post("/", authenticateToken, async (req, res) => {
  try {
    const {
      login,
      password,
      fullName,
      roleId,
      passportNum,
      email,
      phone,
      address,
    } = req.body;

    if (!login || !password || !fullName || !roleId) {
      return res.status(400).json({
        error: "Логин, пароль, ФИО и роль обязательны",
      });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("Login", sql.NVarChar, login)
      .input("Password", sql.NVarChar, password)
      .input("FullName", sql.NVarChar, fullName)
      .input("RoleId", sql.Int, roleId)
      .input("PassportNum", sql.NVarChar, passportNum || null)
      .input("Email", sql.NVarChar, email || null)
      .input("Phone", sql.NVarChar, phone || null)
      .input("Address", sql.NVarChar, address || null)
      .execute("dbo.sp_CreateUser");

    res.status(201).json({
      message: "Пользователь успешно создан",
      user: result.recordset[0],
    });
  } catch (error) {
    console.error("Ошибка создания пользователя:", error);
    const statusCode = error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при создании пользователя",
      message: error.message,
    });
  }
});

// Обновить пользователя (Admin/Manager)
router.put("/:userId", authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const {
      fullName,
      passportNum,
      email,
      phone,
      address,
      roleId,
      isBlocked,
    } = req.body;

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("TargetUserId", sql.Int, parseInt(userId))
      .input("FullName", sql.NVarChar, fullName || null)
      .input("PassportNum", sql.NVarChar, passportNum || null)
      .input("Email", sql.NVarChar, email || null)
      .input("Phone", sql.NVarChar, phone || null)
      .input("Address", sql.NVarChar, address || null)
      .input("RoleId", sql.Int, roleId || null)
      .input("IsBlocked", sql.Bit, isBlocked !== undefined ? isBlocked : null)
      .execute("dbo.sp_UpdateUser");

    res.json({
      message: "Пользователь успешно обновлен",
      userId: parseInt(userId),
    });
  } catch (error) {
    console.error("Ошибка обновления пользователя:", error);
    const statusCode = error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при обновлении пользователя",
      message: error.message,
    });
  }
});

// Удалить пользователя (Admin)
router.delete("/:userId", authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("TargetUserId", sql.Int, parseInt(userId))
      .execute("dbo.sp_DeleteUser");

    res.json({
      message: "Пользователь успешно удален",
      userId: parseInt(userId),
    });
  } catch (error) {
    console.error("Ошибка удаления пользователя:", error);
    const statusCode = error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при удалении пользователя",
      message: error.message,
    });
  }
});

// Изменить пароль
router.post("/:userId/change-password", authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const { newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json({ error: "Новый пароль обязателен" });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input("CallerUserId", sql.Int, req.user.userId)
      .input("TargetUserId", sql.Int, parseInt(userId))
      .input("NewPassword", sql.NVarChar, newPassword)
      .execute("dbo.sp_ChangePassword");

    res.json({
      message: "Пароль успешно изменен",
      userId: parseInt(userId),
    });
  } catch (error) {
    console.error("Ошибка изменения пароля:", error);
    const statusCode = error.number >= 53100 && error.number <= 53199 ? 400 : 500;
    res.status(statusCode).json({
      error: "Ошибка при изменении пароля",
      message: error.message,
    });
  }
});

module.exports = router;





