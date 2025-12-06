import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import UsersManagement from '../components/UsersManagement';
import AccountsManagement from '../components/AccountsManagement';
import TransactionsManagement from '../components/TransactionsManagement';
import './ManagerDashboard.css';

const ManagerDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('users');

  const getTabs = () => {
    return [
      { id: 'users', label: 'Клиенты' },
      { id: 'accounts', label: 'Счета' },
      { id: 'transactions', label: 'Транзакции' },
    ];
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'users':
        return <UsersManagement />;
      case 'accounts':
        return <AccountsManagement />;
      case 'transactions':
        return <TransactionsManagement />;
      default:
        return <UsersManagement />;
    }
  };

  if (!user) {
    return <div className="loading">Загрузка...</div>;
  }

  return (
    <div className="manager-dashboard">
      <div className="container">
        <div className="dashboard-header">
          <h1>Панель менеджера</h1>
          <p className="dashboard-subtitle">
            Добро пожаловать, {user?.fullName || user?.FullName || user?.login || user?.Login || 'Менеджер'}!
          </p>
        </div>

        <div className="dashboard-tabs">
          {getTabs().map((tab) => (
            <button
              key={tab.id}
              className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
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

export default ManagerDashboard;


