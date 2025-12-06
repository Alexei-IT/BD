import React, { useState, useEffect } from 'react';
import { usersAPI, rolesAPI } from '../services/api';
import './UsersManagement.css';

const UsersManagement = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await usersAPI.getAll();
      setUsers(response.data.users || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка загрузки пользователей');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (userId) => {
    if (!window.confirm('Вы уверены, что хотите удалить этого пользователя?')) {
      return;
    }

    try {
      await usersAPI.delete(userId);
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка удаления пользователя');
    }
  };

  const handleBlock = async (userId, isBlocked) => {
    try {
      await usersAPI.update(userId, { isBlocked: !isBlocked });
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка изменения статуса');
    }
  };

  if (loading) {
    return <div className="loading">Загрузка...</div>;
  }

  return (
    <div className="users-management">
      <div className="section-header">
        <h2>Управление пользователями</h2>
        <button className="btn btn-primary" onClick={() => setShowCreateForm(true)}>
Создать пользователя
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {showCreateForm && (
        <CreateUserForm
          onClose={() => setShowCreateForm(false)}
          onSuccess={() => {
            setShowCreateForm(false);
            loadUsers();
          }}
        />
      )}

      {editingUser && (
        <EditUserForm
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSuccess={() => {
            setEditingUser(null);
            loadUsers();
          }}
        />
      )}

      <div className="users-table">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Логин</th>
              <th>ФИО</th>
              <th>Роль</th>
              <th>Email</th>
              <th>Телефон</th>
              <th>Статус</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.UserId}>
                <td>{user.UserId}</td>
                <td>{user.Login}</td>
                <td>{user.FullName}</td>
                <td>{user.RoleName}</td>
                <td>{user.Email || '-'}</td>
                <td>{user.Phone || '-'}</td>
                <td>
                  <span className={`status ${user.IsBlocked ? 'blocked' : 'active'}`}>
                    {user.IsBlocked ? 'Заблокирован' : 'Активен'}
                  </span>
                </td>
                <td>
                  <button
                    className="btn-small btn-secondary"
                    onClick={() => setEditingUser(user)}
                  >
                    Редактировать
                  </button>
                  <button
                    className="btn-small"
                    onClick={() => handleBlock(user.UserId, user.IsBlocked)}
                  >
                    {user.IsBlocked ? 'Разблокировать' : 'Заблокировать'}
                  </button>
                  <button
                    className="btn-small btn-danger"
                    onClick={() => handleDelete(user.UserId)}
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const CreateUserForm = ({ onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    login: '',
    password: '',
    fullName: '',
    roleId: 4, // Client по умолчанию
    passportNum: '',
    email: '',
    phone: '',
    address: '',
  });
  const [roles, setRoles] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadRoles();
  }, []);

  const loadRoles = async () => {
    try {
      const response = await rolesAPI.getAll();
      setRoles(response.data.roles || []);
    } catch (err) {
      console.error('Ошибка загрузки ролей:', err);
      // Fallback на хардкод
      setRoles([
        { RoleId: 1, RoleName: 'Admin' },
        { RoleId: 2, RoleName: 'Manager' },
        { RoleId: 3, RoleName: 'Analyst' },
        { RoleId: 4, RoleName: 'Client' },
      ]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await usersAPI.create(formData);
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка создания пользователя');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h3>Создать пользователя</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          {error && <div className="error-message">{error}</div>}
          
          <div className="form-group">
            <label>Логин *</label>
            <input
              type="text"
              value={formData.login}
              onChange={(e) => setFormData({ ...formData, login: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>Пароль *</label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>ФИО *</label>
            <input
              type="text"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>Роль *</label>
            <select
              value={formData.roleId}
              onChange={(e) => setFormData({ ...formData, roleId: parseInt(e.target.value) })}
              required
            >
              {roles.map((role) => (
                <option key={role.RoleId} value={role.RoleId}>
                  {role.RoleName}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Телефон</label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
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

const EditUserForm = ({ user, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    fullName: user.FullName || '',
    email: user.Email || '',
    phone: user.Phone || '',
    address: user.Address || '',
    passportNum: user.PassportNum || '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await usersAPI.update(user.UserId, formData);
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка обновления пользователя');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h3>Редактировать пользователя: {user.Login}</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          {error && <div className="error-message">{error}</div>}
          
          <div className="form-group">
            <label>ФИО *</label>
            <input
              type="text"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Телефон</label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Адрес</label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UsersManagement;

