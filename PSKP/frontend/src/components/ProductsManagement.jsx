import React, { useState, useEffect } from 'react';
import { productsAPI } from '../services/api';
import './ProductsManagement.css';

const ProductsManagement = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const response = await productsAPI.getAll(false); // Все продукты
      setProducts(response.data.products || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка загрузки продуктов');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (productId) => {
    if (!window.confirm('Вы уверены, что хотите деактивировать этот продукт?')) {
      return;
    }

    try {
      await productsAPI.delete(productId);
      await loadProducts();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка удаления продукта');
    }
  };

  if (loading) {
    return <div className="loading">Загрузка...</div>;
  }

  return (
    <div className="products-management">
      <div className="section-header">
        <h2>Банковские продукты</h2>
        <button className="btn btn-primary" onClick={() => setShowCreateForm(true)}>
Создать продукт
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {showCreateForm && (
        <CreateProductForm
          onClose={() => setShowCreateForm(false)}
          onSuccess={() => {
            setShowCreateForm(false);
            loadProducts();
          }}
        />
      )}

      {editingProduct && (
        <EditProductForm
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSuccess={() => {
            setEditingProduct(null);
            loadProducts();
          }}
        />
      )}

      <div className="products-grid">
        {products.map((product) => (
          <div key={product.ProductId} className="product-card">
            <div className="product-header">
              <h3>{product.Name}</h3>
              <span className={`product-status ${product.IsActive ? 'active' : 'inactive'}`}>
                {product.IsActive ? 'Активен' : 'Неактивен'}
              </span>
            </div>
            <div className="product-body">
              <p><strong>Тип:</strong> {product.ProductType}</p>
              <p><strong>Процентная ставка:</strong> {product.InterestRate}%</p>
              <p><strong>Валюта:</strong> {product.Currency}</p>
              {product.MinBalance !== null && (
                <p><strong>Мин. баланс:</strong> {product.MinBalance.toFixed(2)}</p>
              )}
              {product.MaxBalance !== null && (
                <p><strong>Макс. баланс:</strong> {product.MaxBalance.toFixed(2)}</p>
              )}
            </div>
            <div className="product-actions">
              <button
                className="btn-small btn-secondary"
                onClick={() => setEditingProduct(product)}
              >
                Редактировать
              </button>
              <button
                className="btn-small btn-danger"
                onClick={() => handleDelete(product.ProductId)}
              >
                Деактивировать
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const CreateProductForm = ({ onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    name: '',
    productType: 'Current',
    interestRate: 0,
    currency: 'BYN',
    minBalance: '',
    maxBalance: '',
    isActive: true,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const productTypes = ['Current', 'Deposit', 'Loan', 'Savings'];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await productsAPI.create({
        name: formData.name,
        productType: formData.productType,
        interestRate: parseFloat(formData.interestRate),
        currency: formData.currency,
        minBalance: formData.minBalance ? parseFloat(formData.minBalance) : null,
        maxBalance: formData.maxBalance ? parseFloat(formData.maxBalance) : null,
        isActive: formData.isActive,
      });
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка создания продукта');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h3>Создать продукт</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label>Название *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>Тип продукта *</label>
            <select
              value={formData.productType}
              onChange={(e) => setFormData({ ...formData, productType: e.target.value })}
              required
            >
              {productTypes.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Процентная ставка *</label>
            <input
              type="number"
              step="0.01"
              value={formData.interestRate}
              onChange={(e) => setFormData({ ...formData, interestRate: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>Валюта *</label>
            <input
              type="text"
              value={formData.currency}
              onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label>Минимальный баланс</label>
            <input
              type="number"
              step="0.01"
              value={formData.minBalance}
              onChange={(e) => setFormData({ ...formData, minBalance: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Максимальный баланс</label>
            <input
              type="number"
              step="0.01"
              value={formData.maxBalance}
              onChange={(e) => setFormData({ ...formData, maxBalance: e.target.value })}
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

const EditProductForm = ({ product, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    name: product.Name || '',
    productType: product.ProductType || '',
    interestRate: product.InterestRate || 0,
    currency: product.Currency || 'BYN',
    minBalance: product.MinBalance || '',
    maxBalance: product.MaxBalance || '',
    isActive: product.IsActive,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await productsAPI.update(product.ProductId, formData);
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка обновления продукта');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h3>Редактировать продукт</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label>Название</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Процентная ставка</label>
            <input
              type="number"
              step="0.01"
              value={formData.interestRate}
              onChange={(e) => setFormData({ ...formData, interestRate: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Минимальный баланс</label>
            <input
              type="number"
              step="0.01"
              value={formData.minBalance}
              onChange={(e) => setFormData({ ...formData, minBalance: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Максимальный баланс</label>
            <input
              type="number"
              step="0.01"
              value={formData.maxBalance}
              onChange={(e) => setFormData({ ...formData, maxBalance: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              />
              Активен
            </label>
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

export default ProductsManagement;




