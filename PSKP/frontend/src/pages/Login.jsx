import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './Auth.css'

const Login = () => {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login: loginUser, user } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const result = await loginUser(login, password)

      if (result.success) {
        // Небольшая задержка для обновления контекста пользователя
        setTimeout(() => {
          // Используем RoleBasedRedirect логику для автоматического редиректа
          navigate('/')
        }, 200)
      } else {
        setError(result.error || 'Ошибка входа в систему')
        setLoading(false)
      }
    } catch (err) {
      console.error('Ошибка при входе:', err)
      setError(err.message || 'Произошла ошибка при входе в систему')
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>Вход в систему</h1>
        <p className="auth-subtitle">Войдите в свой аккаунт</p>

        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="login">Логин</label>
            <input
              type="text"
              id="login"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              required
              placeholder="Введите логин"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Пароль</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Введите пароль"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Вход...' : 'Войти'}
          </button>
        </form>

        <p className="auth-footer">
          Нет аккаунта? <Link to="/register" className="link">Зарегистрироваться</Link>
        </p>

        <div className="test-credentials">
          <p><strong>Тестовые учетные данные:</strong></p>
          <p>admin / Admin123! (Администратор)</p>
          <p>manager / Manager123! (Менеджер)</p>
          <p>analyst / Analyst123! (Аналитик)</p>
          <p>client1 / Client123! (Клиент)</p>
        </div>
      </div>
    </div>
  )
}

export default Login


