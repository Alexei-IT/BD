import React, { useState, useEffect } from 'react';
import { accountsAPI, productsAPI, usersAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './AccountsManagement.css';

const AccountsManagement = () => {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [users, setUsers] = useState([]);

  const roleName = user?.roleName || user?.RoleName || user?.role || user?.Role;

  useEffect(() => {
    if (user) {
    loadAccounts();
    if (roleName === 'Admin' || roleName === 'Manager') {
      loadUsers();
    }
    }
  }, [user]);

  const loadAccounts = async () => {
    try {
      setLoading(true);
      setError('');
      
      if (!user) {
        setError('Пользователь не авторизован');
        setLoading(false);
        return;
      }

      const response = await accountsAPI.getAll();
      
      if (!response || !response.data) {
        setError('Неверный формат ответа от сервера');
        setAccounts([]);
        return;
      }

      const accounts = response.data.accounts || [];
      setAccounts(Array.isArray(accounts) ? accounts : []);
      console.log('Загружено счетов:', accounts.length);
      
      if (accounts.length === 0 && !error) {
        console.log('Счета не найдены (это нормально, если у пользователя нет счетов)');
      }
    } catch (err) {
      console.error('Ошибка загрузки счетов:', err);
      console.error('Детали:', err.response?.data);
      console.error('Статус:', err.response?.status);
      
      const errorMessage = err.response?.data?.error 
        || err.response?.data?.message 
        || err.message 
        || 'Ошибка загрузки счетов';
      
      setError(errorMessage);
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await usersAPI.getAll({ roleId: 4 }); // Только клиенты
      setUsers(response.data.users || []);
    } catch (err) {
      console.error('Ошибка загрузки пользователей:', err);
    }
  };

  const handleCloseAccount = async (accountId) => {
    if (!window.confirm('Вы уверены, что хотите закрыть этот счет?')) {
      return;
    }

    try {
      await accountsAPI.close(accountId);
      await loadAccounts();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка закрытия счета');
    }
  };

  if (loading && accounts.length === 0) {
    return <div className="loading">Загрузка...</div>;
  }

  const canCreateAccount = roleName === 'Admin' || roleName === 'Manager';

  return (
    <div className="accounts-management">
      <div className="section-header">
        <h2>Банковские счета</h2>
        {canCreateAccount && (
          <button className="btn btn-primary" onClick={() => setShowCreateForm(true)}>
            Открыть счет
          </button>
        )}
      </div>

      {error && <div className="error-message">{error}</div>}

      {showCreateForm && (
        <CreateAccountForm
          users={users}
          onClose={() => setShowCreateForm(false)}
          onSuccess={() => {
            setShowCreateForm(false);
            loadAccounts();
          }}
        />
      )}

      <div className="accounts-grid">
        {accounts.map((account) => (
          <div key={account.AccountId} className="account-card">
            <div className="account-header">
              <h3>{account.ProductName}</h3>
              <span className={`account-status ${account.Status.toLowerCase()}`}>
                {account.Status}
              </span>
            </div>
            <div className="account-body">
              <p className="account-number">Номер счета: {account.AccountNumber || account.accountNumber || 'Не указан'}</p>
              {canCreateAccount && (account.FullName || account.fullName) && (
                <p className="account-holder">Владелец: {account.FullName || account.fullName}</p>
              )}
              <p className="account-balance">
                Баланс: <strong>
                  {(account.Balance || account.balance || 0).toFixed(2)} {account.Currency || account.currency || 'BYN'}
                </strong>
              </p>
              <p className="account-type">Тип: {account.ProductType || account.productType || 'Не указан'}</p>
              {(account.InterestRate || account.interestRate) > 0 && (
                <p className="account-interest">Процентная ставка: {account.InterestRate || account.interestRate}%</p>
              )}
              {(account.OpenedDate || account.openedDate) && (
              <p className="account-date">
                  Открыт: {new Date(account.OpenedDate || account.openedDate).toLocaleDateString('ru-RU')}
              </p>
              )}
            </div>
            {canCreateAccount && account.Status === 'Active' && (
              <div className="account-actions">
                <button
                  className="btn-small btn-danger"
                  onClick={() => handleCloseAccount(account.AccountId)}
                >
                  Закрыть счет
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {accounts.length === 0 && !loading && !error && (
        <div className="empty-state">
          <p>У вас пока нет счетов</p>
          {canCreateAccount && (
            <p style={{ marginTop: '10px', color: '#666' }}>
              Нажмите "Открыть счет" чтобы создать новый счет
            </p>
          )}
        </div>
      )}

      {accounts.length === 0 && !loading && error && (
        <div className="empty-state">
          <p style={{ color: '#d32f2f' }}>{error}</p>
          <button className="btn btn-secondary" onClick={loadAccounts} style={{ marginTop: '10px' }}>
            Попробовать снова
          </button>
        </div>
      )}
    </div>
  );
};

const CreateAccountForm = ({ users, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    userId: '',
    productId: '',
    initialBalance: 0,
  });
  const [products, setProducts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      const response = await productsAPI.getAll(true);
      setProducts(response.data.products || []);
    } catch (err) {
      console.error('Ошибка загрузки продуктов:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await accountsAPI.create({
        userId: parseInt(formData.userId),
        productId: parseInt(formData.productId),
        initialBalance: parseFloat(formData.initialBalance) || 0,
      });
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка открытия счета');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h3>Открыть счет</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label>Клиент *</label>
            <select
              value={formData.userId}
              onChange={(e) => setFormData({ ...formData, userId: e.target.value })}
              required
            >
              <option value="">Выберите клиента</option>
              {users.map((u) => (
                <option key={u.UserId} value={u.UserId}>
                  {u.FullName} ({u.Login})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Продукт *</label>
            <select
              value={formData.productId}
              onChange={(e) => setFormData({ ...formData, productId: e.target.value })}
              required
            >
              <option value="">Выберите продукт</option>
              {products.map((product) => (
                <option key={product.ProductId} value={product.ProductId}>
                  {product.Name} ({product.ProductType}) - {product.InterestRate}%
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Начальный баланс</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={formData.initialBalance}
              onChange={(e) => setFormData({ ...formData, initialBalance: e.target.value })}
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Открытие...' : 'Открыть счет'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AccountsManagement;

