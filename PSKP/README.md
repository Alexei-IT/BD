# Банковская система

Веб-приложение для управления банковской системой с регистрацией, авторизацией и ролевым доступом.

## Технологии

- **Frontend:** React 18, React Router, Axios
- **Backend:** Node.js, Express, MSSQL
- **База данных:** SQL Server

## Быстрый старт

### 1. Настройка базы данных

Выполните скрипт `bd.sql` в SQL Server Management Studio для создания базы данных `BankDB`.

### 2. Настройка Backend

```bash
cd backend
npm install
```

Создайте файл `.env`:

```env
DB_SERVER=localhost
DB_NAME=BankDB
DB_USER=sa
DB_PASSWORD=your_password
JWT_SECRET=your-secret-key
PORT=3001
```

Запуск:

```bash
npm start
```

### 3. Настройка Frontend

```bash
cd frontend
npm install
```

Запуск:

```bash
npm run dev
```

Приложение будет доступно по адресу `http://localhost:5173`

## Тестовые учетные данные

- **Администратор:** `admin` / `Admin123!`
- **Менеджер:** `manager` / `Manager123!`
- **Аналитик:** `analyst` / `Analyst123!`
- **Клиент:** `client1` / `Client123!`

## Роли и доступ

- **Admin** - полный доступ ко всем функциям
- **Manager** - управление клиентами и счетами
- **Analyst** - просмотр аналитики и отчетов
- **Client** - просмотр своих счетов и транзакций

## Структура проекта

```
PSKP/
├── backend/          # Node.js API сервер
│   ├── config/      # Конфигурация БД
│   ├── middleware/  # Middleware (auth)
│   ├── routes/      # API маршруты
│   └── server.js    # Точка входа
├── frontend/        # React приложение
│   └── src/
│       ├── components/  # React компоненты
│       ├── pages/      # Страницы
│       ├── services/   # API клиент
│       └── context/   # Контекст авторизации
├── bd.sql           # SQL скрипт БД
└── fix-passwords.sql # Скрипт исправления паролей
```

## Исправление паролей тестовых пользователей

Если не можете войти с тестовыми данными, выполните скрипт `fix-passwords.sql` в SQL Server Management Studio.

## Документация

- `ARCHITECTURE.md` - архитектура системы
- `TROUBLESHOOTING.md` - решение проблем
