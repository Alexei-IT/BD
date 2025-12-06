import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import AnalyticsDashboard from '../components/AnalyticsDashboard';
import TransactionsManagement from '../components/TransactionsManagement';
import AccountsManagement from '../components/AccountsManagement';
import './AnalystDashboard.css';

const AnalystDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('analytics');

  const getTabs = () => {
    return [
      { id: 'analytics', label: 'Аналитика' },
      { id: 'transactions', label: 'Транзакции' },
      { id: 'accounts', label: 'Счета' },
    ];
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'analytics':
        return <AnalyticsDashboard />;
      case 'transactions':
        return <TransactionsManagement />;
      case 'accounts':
        return <AccountsManagement />;
      default:
        return <AnalyticsDashboard />;
    }
  };

  if (!user) {
    return <div className="loading">Загрузка...</div>;
  }

  return (
    <div className="analyst-dashboard">
      <div className="container">
        <div className="dashboard-header">
          <h1>Панель аналитика</h1>
          <p className="dashboard-subtitle">
            Добро пожаловать, {user?.fullName || user?.FullName || user?.login || user?.Login || 'Аналитик'}!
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

export default AnalystDashboard;
