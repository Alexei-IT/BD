import React, { useState, useEffect } from 'react';
import { transactionsAPI, accountsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './TransactionsManagement.css';

const TransactionsManagement = () => {
  const { user } = useAuth();
  const roleName = user?.roleName || user?.RoleName || user?.role || user?.Role;
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [pagination, setPagination] = useState({
    limit: 100, // Первая загрузка: 100 транзакций
    offset: 0,
    totalCount: 0,
    hasMore: false,
    loaded: 0
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const [filters, setFilters] = useState({
    accountId: '',
    dateFrom: '',
    dateTo: '',
  });

  // Загружаем счета при монтировании
  useEffect(() => {
    if (user) {
    loadAccounts();
    }
  }, [user]);

  // Сбрасываем offset и очищаем транзакции при изменении фильтров
  useEffect(() => {
    if (!user) return;
    
    setPagination(prev => ({ 
      ...prev, 
      offset: 0,
      limit: 100 // Первая загрузка всегда 100
    }));
    setTransactions([]); // Очищаем старые транзакции
    
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, filters.accountId, filters.dateFrom, filters.dateTo]);

  // Загружаем транзакции при изменении offset или первой загрузке
  useEffect(() => {
    if (!user) return;
    
    console.log('Загрузка транзакций. Параметры:', {
      limit: pagination.limit,
      offset: pagination.offset,
      accountId: filters.accountId,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo
    });

    loadTransactions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, pagination.offset, pagination.limit, filters.accountId, filters.dateFrom, filters.dateTo]);

  const loadAccounts = async () => {
    try {
      const response = await accountsAPI.getAll();
      setAccounts(response.data.accounts?.filter(a => a.Status === 'Active') || []);
    } catch (err) {
      console.error('Ошибка загрузки счетов:', err);
    }
  };

  const loadTransactions = async () => {
    try {
      setLoading(true);
      setError('');
      
      if (!user) {
        console.warn('Пользователь не авторизован');
        setError('Пользователь не авторизован');
        setLoading(false);
        return;
      }

      const params = {
        accountId: filters.accountId || undefined,
        dateFrom: filters.dateFrom || undefined,
        dateTo: filters.dateTo || undefined,
        limit: pagination.limit || 100,
        offset: pagination.offset || 0,
      };
      
      // Удаляем undefined значения из параметров
      Object.keys(params).forEach(key => {
        if (params[key] === undefined) {
          delete params[key];
        }
      });
      
      console.log('Отправка запроса транзакций с параметрами:', params);
      
      const response = await transactionsAPI.getAll(params);
      
      console.log('Получен ответ от сервера:', response);
      
      if (!response) {
        console.error('Пустой ответ от сервера');
        setError('Пустой ответ от сервера');
        setTransactions([]);
        setLoading(false);
        return;
      }

      if (!response.data) {
        console.error('Отсутствует data в ответе:', response);
        setError('Неверный формат ответа от сервера');
        setTransactions([]);
        setLoading(false);
        return;
      }

      const newTransactions = response.data.transactions || [];
      console.log('Получено транзакций:', newTransactions.length);
      
      if (!Array.isArray(newTransactions)) {
        console.error('Транзакции не являются массивом:', newTransactions);
        setError('Неверный формат данных транзакций');
        setTransactions([]);
        setLoading(false);
        return;
      }

      // Добавляем новые транзакции к существующим (если загружаем еще) или заменяем (если первая загрузка)
      if (pagination.offset === 0) {
        setTransactions(newTransactions);
      } else {
        setTransactions(prev => [...prev, ...newTransactions]);
      }
      
      // Обновляем информацию о пагинации
      if (response.data.pagination) {
        setPagination(prev => ({
          limit: response.data.pagination.limit || prev.limit,
          offset: response.data.pagination.offset || prev.offset,
          totalCount: response.data.pagination.totalCount,
          hasMore: response.data.pagination.hasMore,
          loaded: response.data.pagination.loaded || (prev.loaded + newTransactions.length),
        }));
        console.log('Обновлена пагинация. Загружено:', response.data.pagination.loaded, 'из', response.data.pagination.totalCount);
      } else {
        console.warn('Информация о пагинации отсутствует в ответе');
      }
      
      if (transactions.length === 0) {
        console.log('Транзакции не найдены (это нормально, если транзакций нет)');
      }
    } catch (err) {
      console.error('Ошибка загрузки транзакций:', err);
      console.error('Тип ошибки:', err.constructor.name);
      console.error('Детали ошибки:', {
        message: err.message,
        response: err.response?.data,
        status: err.response?.status,
        statusText: err.response?.statusText,
        config: err.config
      });
      
      let errorMessage = 'Ошибка загрузки транзакций';
      
      if (err.response) {
        // Ошибка от сервера
        errorMessage = err.response.data?.error 
          || err.response.data?.message 
          || `Ошибка сервера: ${err.response.status} ${err.response.statusText}`;
      } else if (err.request) {
        // Запрос отправлен, но ответа нет
        errorMessage = 'Сервер не отвечает. Проверьте, что backend запущен на порту 3001';
      } else {
        // Ошибка при настройке запроса
        errorMessage = err.message || 'Ошибка при отправке запроса';
      }
      
      setError(errorMessage);
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      // Увеличиваем offset на 50 для загрузки следующих транзакций
      setPagination(prev => ({
        ...prev,
        offset: prev.offset + prev.limit,
        limit: 50 // Следующие загрузки по 50
      }));
    } catch (err) {
      console.error('Ошибка при загрузке дополнительных транзакций:', err);
      setError('Ошибка при загрузке дополнительных транзакций');
    } finally {
      setLoadingMore(false);
    }
  };

  const canCreateTransaction = roleName === 'Admin' || roleName === 'Manager' || roleName === 'Client';

  // Показываем загрузку только при первой загрузке
  if (loading && transactions.length === 0 && pagination.offset === 0) {
    return <div className="loading">Загрузка транзакций...</div>;
  }

  return (
    <div className="transactions-management">
      <div className="section-header">
        <h2>Транзакции</h2>
        <div>
          {canCreateTransaction && (
            <>
              <button className="btn btn-secondary" onClick={() => setShowCreateForm(true)}>
                Создать операцию
              </button>
              <button className="btn btn-primary" onClick={() => setShowTransferForm(true)}>
                Перевод
              </button>
            </>
          )}
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="filters">
        <select
          value={filters.accountId}
          onChange={(e) => setFilters({ ...filters, accountId: e.target.value })}
        >
          <option value="">Все счета</option>
          {accounts.map((acc) => (
            <option key={acc.AccountId} value={acc.AccountId}>
              {acc.AccountNumber} - {acc.ProductName}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={filters.dateFrom}
          onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
          placeholder="Дата от"
        />
        <input
          type="date"
          value={filters.dateTo}
          onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
          placeholder="Дата до"
        />
        <button className="btn btn-secondary" onClick={() => setFilters({ accountId: '', dateFrom: '', dateTo: '' })}>
          Сбросить
        </button>
      </div>

      {showCreateForm && (
        <CreateTransactionForm
          accounts={accounts}
          onClose={() => setShowCreateForm(false)}
          onSuccess={() => {
            setShowCreateForm(false);
            // Сбрасываем offset и перезагружаем транзакции с начала
            setPagination(prev => ({ ...prev, offset: 0, limit: 100 }));
            setTransactions([]); // Очищаем для перезагрузки
            loadAccounts();
          }}
        />
      )}

      {showTransferForm && (
        <TransferForm
          accounts={accounts}
          onClose={() => setShowTransferForm(false)}
          onSuccess={() => {
            setShowTransferForm(false);
            // Сбрасываем offset и перезагружаем транзакции с начала
            setPagination(prev => ({ ...prev, offset: 0, limit: 100 }));
            setTransactions([]); // Очищаем для перезагрузки
            loadAccounts();
          }}
        />
      )}

      <div className="transactions-table">
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Счет</th>
              <th>Операция</th>
              <th>Сумма</th>
              <th>Баланс до</th>
              <th>Баланс после</th>
              <th>Описание</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((transaction) => {
              const transactionId = transaction.TransactionId || transaction.transactionId;
              const operationDate = transaction.OperationDate || transaction.operationDate;
              const accountNumber = transaction.AccountNumber || transaction.accountNumber;
              const operationCode = transaction.OperationCode || transaction.operationCode || '';
              const operationName = transaction.OperationName || transaction.operationName || operationCode;
              const amount = transaction.Amount || transaction.amount || 0;
              const currency = transaction.Currency || transaction.currency || 'BYN';
              const balanceBefore = transaction.BalanceBefore || transaction.balanceBefore || 0;
              const balanceAfter = transaction.BalanceAfter || transaction.balanceAfter || 0;
              const description = transaction.Description || transaction.description;
              
              return (
                <tr key={transactionId || `trans-${Math.random()}`}>
                  <td>{operationDate ? new Date(operationDate).toLocaleString('ru-RU', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit'
                  }) : '-'}</td>
                  <td>{accountNumber || '-'}</td>
                <td>
                    <span className={`operation-type ${operationCode}`}>
                      {operationName}
                  </span>
                </td>
                  <td className={operationCode.includes('CREDIT') || operationCode.includes('IN') ? 'amount-positive' : 'amount-negative'}>
                    {operationCode.includes('CREDIT') || operationCode.includes('IN') ? '+' : '-'}
                    {amount.toFixed(2)} {currency}
                </td>
                  <td>{balanceBefore.toFixed(2)}</td>
                  <td>{balanceAfter.toFixed(2)}</td>
                  <td>{description || '-'}</td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {transactions.length === 0 && !loading && !error && (
        <div className="empty-state">
          <p>Транзакций не найдено</p>
        </div>
      )}

      {transactions.length === 0 && !loading && error && (
        <div className="empty-state">
          <p style={{ color: '#d32f2f' }}>{error}</p>
          <button className="btn btn-secondary" onClick={loadTransactions} style={{ marginTop: '10px' }}>
            Попробовать снова
          </button>
        </div>
      )}

      {/* Информация о загруженных транзакциях */}
      {transactions.length > 0 && (
        <div className="transactions-info">
          <p>
            Показано <strong>{transactions.length}</strong> из <strong>{pagination.totalCount}</strong> транзакций
            {pagination.hasMore && ' • Можно загрузить еще'}
          </p>
        </div>
      )}

      {/* Кнопка "Загрузить еще" */}
      {transactions.length > 0 && pagination.hasMore && (
        <div className="load-more-container">
          <button
            className="btn btn-primary"
            onClick={handleLoadMore}
            disabled={loadingMore || loading}
          >
            {loadingMore || loading ? 'Загрузка...' : `Загрузить еще 50 транзакций`}
          </button>
        </div>
      )}
    </div>
  );
};

const CreateTransactionForm = ({ accounts, onClose, onSuccess }) => {
  const { user } = useAuth();
  const roleName = user?.roleName || user?.RoleName || user?.role || user?.Role;
  const [formData, setFormData] = useState({
    accountId: '',
    operationCode: 'CREDIT',
    amount: '',
    description: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Client может видеть только свои счета
  const userId = user?.userId || user?.UserId;
  const availableAccounts = roleName === 'Client'
    ? accounts.filter(acc => (acc.UserId || acc.userId) === userId)
    : accounts;

  const operationTypes = [
    { code: 'CREDIT', name: 'Пополнение' },
    { code: 'DEBIT', name: 'Списание' },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await transactionsAPI.create({
        accountId: parseInt(formData.accountId),
        operationCode: formData.operationCode,
        amount: parseFloat(formData.amount),
        description: formData.description,
      });
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка создания транзакции');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h3>Создать операцию</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label>Счет *</label>
            <select
              value={formData.accountId}
              onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
              required
            >
              <option value="">Выберите счет</option>
              {availableAccounts.map((acc) => (
                <option key={acc.AccountId} value={acc.AccountId}>
                  {acc.AccountNumber} - Баланс: {acc.Balance.toFixed(2)} {acc.Currency}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Тип операции *</label>
            <select
              value={formData.operationCode}
              onChange={(e) => setFormData({ ...formData, operationCode: e.target.value })}
              required
            >
              {operationTypes.map((op) => (
                <option key={op.code} value={op.code}>
                  {op.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Сумма *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>Описание</label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Создание...' : 'Создать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const TransferForm = ({ accounts, onClose, onSuccess }) => {
  const { user } = useAuth();
  const roleName = user?.roleName || user?.RoleName || user?.role || user?.Role;
  const [formData, setFormData] = useState({
    fromAccountId: '',
    toAccountId: '',
    amount: '',
    description: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Client может переводить только со своих счетов
  const userId = user?.userId || user?.UserId;
  const availableAccounts = roleName === 'Client'
    ? accounts.filter(acc => (acc.UserId || acc.userId) === userId)
    : accounts;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await transactionsAPI.transfer({
        fromAccountId: parseInt(formData.fromAccountId),
        toAccountId: parseInt(formData.toAccountId),
        amount: parseFloat(formData.amount),
        description: formData.description,
      });
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка выполнения перевода');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h3>Перевод денег</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label>Счет отправителя *</label>
            <select
              value={formData.fromAccountId}
              onChange={(e) => setFormData({ ...formData, fromAccountId: e.target.value })}
              required
            >
              <option value="">Выберите счет</option>
              {availableAccounts.map((acc) => (
                <option key={acc.AccountId} value={acc.AccountId}>
                  {acc.AccountNumber} - Баланс: {acc.Balance.toFixed(2)} {acc.Currency}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Счет получателя *</label>
            <select
              value={formData.toAccountId}
              onChange={(e) => setFormData({ ...formData, toAccountId: e.target.value })}
              required
            >
              <option value="">Выберите счет</option>
              {accounts
                .filter(acc => acc.AccountId.toString() !== formData.fromAccountId)
                .map((acc) => (
                  <option key={acc.AccountId} value={acc.AccountId}>
                    {acc.AccountNumber} - {acc.FullName || 'Владелец'}
                  </option>
                ))}
            </select>
          </div>

          <div className="form-group">
            <label>Сумма *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>Описание</label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Перевод...' : 'Перевести'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TransactionsManagement;

