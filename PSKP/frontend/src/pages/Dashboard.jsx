import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import UsersManagement from '../components/UsersManagement';
import AccountsManagement from '../components/AccountsManagement';
import TransactionsManagement from '../components/TransactionsManagement';
import AnalyticsDashboard from '../components/AnalyticsDashboard';
import ProductsManagement from '../components/ProductsManagement';
import './Dashboard.css';

const Dashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');

  const renderContent = () => {
    const roleName = user?.roleName || user?.role;
    
    switch (activeTab) {
      case 'profile':
        return <ProfileView />;
      case 'users':
        return roleName === 'Admin' || roleName === 'Manager' ? (
          <UsersManagement />
        ) : (
          <div className="error-message">У вас нет доступа к этой странице</div>
        );
      case 'accounts':
        return <AccountsManagement />;
      case 'transactions':
        return <TransactionsManagement />;
      case 'products':
        return roleName === 'Admin' ? (
          <ProductsManagement />
        ) : (
          <div className="error-message">У вас нет доступа к этой странице</div>
        );
      case 'analytics':
        return roleName === 'Admin' || roleName === 'Analyst' ? (
          <AnalyticsDashboard />
        ) : (
          <div className="error-message">У вас нет доступа к этой странице</div>
        );
      default:
        return <ProfileView />;
    }
  };

  const getTabs = () => {
    const roleName = user?.roleName || user?.role;
    console.log('Текущая роль пользователя:', roleName, user);
    
    const tabs = [
      { id: 'profile', label: 'Профиль', icon: '👤' },
      { id: 'accounts', label: 'Счета', icon: '🏦' },
      { id: 'transactions', label: 'Транзакции', icon: '💳' },
    ];

    if (roleName === 'Admin' || roleName === 'Manager') {
      tabs.push({ id: 'users', label: 'Пользователи', icon: '👥' });
    }

    if (roleName === 'Admin') {
      tabs.push({ id: 'products', label: 'Продукты', icon: '📦' });
    }

    if (roleName === 'Admin' || roleName === 'Analyst') {
      tabs.push({ id: 'analytics', label: 'Аналитика', icon: '📊' });
    }

    return tabs;
  };

  return (
    <div className="dashboard-container">
      <div className="container">
        <div className="dashboard-header">
          <h1>Добро пожаловать, {user?.fullName || user?.login}!</h1>
          <p className="dashboard-subtitle">Панель управления банковской системой</p>
        </div>

        <div className="dashboard-tabs">
          {getTabs().map((tab) => (
            <button
              key={tab.id}
              className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span className="tab-icon">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="dashboard-content">
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

const ProfileView = () => {
  const { user } = useAuth();

  return (
    <div className="profile-view">
      <h2>Профиль пользователя</h2>
      <div className="profile-card">
        <div className="profile-info">
          <div className="info-row">
            <strong>Логин:</strong>
            <span>{user?.login}</span>
          </div>
          <div className="info-row">
            <strong>ФИО:</strong>
            <span>{user?.fullName}</span>
          </div>
          <div className="info-row">
            <strong>Роль:</strong>
            <span>{user?.roleName}</span>
          </div>
          {user?.email && (
            <div className="info-row">
              <strong>Email:</strong>
              <span>{user?.email}</span>
            </div>
          )}
          {user?.phone && (
            <div className="info-row">
              <strong>Телефон:</strong>
              <span>{user?.phone}</span>
            </div>
          )}
          {user?.address && (
            <div className="info-row">
              <strong>Адрес:</strong>
              <span>{user?.address}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
