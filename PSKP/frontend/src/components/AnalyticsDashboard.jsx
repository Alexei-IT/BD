import React, { useState, useEffect } from 'react';
import { analyticsAPI } from '../services/api';
import './AnalyticsDashboard.css';

const AnalyticsDashboard = () => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    currency: '',
    productType: '',
  });

  useEffect(() => {
    loadAnalytics();
  }, [filters]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const params = {
        startDate: filters.startDate || undefined,
        endDate: filters.endDate || undefined,
        currency: filters.currency || undefined,
        productType: filters.productType || undefined,
      };
      const response = await analyticsAPI.getFinancialAnalysis(params);
      setAnalytics(response.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка загрузки аналитики');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyInterest = async () => {
    if (!window.confirm('Начислить проценты по всем депозитным и накопительным счетам?')) {
      return;
    }

    try {
      await analyticsAPI.applyInterest();
      alert('Проценты успешно начислены!');
    } catch (err) {
      alert(err.response?.data?.error || 'Ошибка начисления процентов');
    }
  };

  if (loading && !analytics) {
    return <div className="loading">Загрузка аналитики...</div>;
  }

  return (
    <div className="analytics-dashboard">
      <div className="section-header">
        <h2>Финансовая аналитика</h2>
        <button className="btn btn-primary" onClick={handleApplyInterest}>
          Начислить проценты
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="filters">
        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
          placeholder="Дата от"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
          placeholder="Дата до"
        />
        <input
          type="text"
          value={filters.currency}
          onChange={(e) => setFilters({ ...filters, currency: e.target.value })}
          placeholder="Валюта (BYN)"
        />
        <button className="btn btn-secondary" onClick={() => setFilters({ startDate: '', endDate: '', currency: '', productType: '' })}>
          Сбросить
        </button>
      </div>

      {analytics && (
        <>
          <div className="analytics-grid">
            <div className="analytics-card">
              <h3>Сводка по операциям</h3>
              <div className="analytics-table">
                <table>
                  <thead>
                    <tr>
                      <th>Тип операции</th>
                      <th>Валюта</th>
                      <th>Сумма</th>
                      <th>Количество</th>
                      <th>Средняя сумма</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.transactionSummary?.map((item, idx) => (
                      <tr key={idx}>
                        <td>{item.OperationCode}</td>
                        <td>{item.Currency}</td>
                        <td>{item.TotalAmount?.toFixed(2) || 0}</td>
                        <td>{item.TransactionCount}</td>
                        <td>{item.AverageTransactionAmount?.toFixed(2) || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="analytics-card">
              <h3>Активные счета</h3>
              <div className="analytics-table">
                <table>
                  <thead>
                    <tr>
                      <th>Тип продукта</th>
                      <th>Валюта</th>
                      <th>Количество</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.activeAccounts?.map((item, idx) => (
                      <tr key={idx}>
                        <td>{item.ProductName}</td>
                        <td>{item.Currency}</td>
                        <td>{item.ActiveAccountsCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="analytics-card">
              <h3>Топ счетов по оборотам</h3>
              <div className="analytics-table">
                <table>
                  <thead>
                    <tr>
                      <th>Номер счета</th>
                      <th>Владелец</th>
                      <th>Оборот</th>
                      <th>Операций</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.topAccounts?.map((item, idx) => (
                      <tr key={idx}>
                        <td>{item.AccountNumber}</td>
                        <td>{item.FullName}</td>
                        <td>{item.TotalTurnover?.toFixed(2) || 0}</td>
                        <td>{item.TransactionCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="analytics-card">
              <h3>Ежедневная статистика</h3>
              <div className="analytics-table">
                <table>
                  <thead>
                    <tr>
                      <th>Дата</th>
                      <th>Операций</th>
                      <th>Сумма</th>
                      <th>Средняя сумма</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.dailyStatistics?.slice(0, 10).map((item, idx) => (
                      <tr key={idx}>
                        <td>{new Date(item.TransactionDate).toLocaleDateString('ru-RU')}</td>
                        <td>{item.DailyTransactionCount}</td>
                        <td>{item.DailyTotalAmount?.toFixed(2) || 0}</td>
                        <td>{item.DailyAverageAmount?.toFixed(2) || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AnalyticsDashboard;


