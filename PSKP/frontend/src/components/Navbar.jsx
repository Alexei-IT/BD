import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './Navbar.css'

const Navbar = () => {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-brand">
          Банковская система
        </Link>
        <div className="navbar-menu">
          {isAuthenticated ? (
            <>
              <span className="navbar-user">
                {user?.fullName || user?.FullName || user?.login || user?.Login} ({user?.roleName || user?.RoleName || user?.role || user?.Role})
              </span>
              {(user?.roleName === 'Analyst' || user?.RoleName === 'Analyst') && (
                <Link to="/analyst" className="navbar-link">
                  Аналитика
                </Link>
              )}
              {(user?.roleName === 'Manager' || user?.RoleName === 'Manager') && (
                <Link to="/manager" className="navbar-link">
                  Менеджер
                </Link>
              )}
              {(user?.roleName === 'Admin' || user?.RoleName === 'Admin' || user?.roleName === 'Client' || user?.RoleName === 'Client') && (
                <Link to="/dashboard" className="navbar-link">
                  Главная
                </Link>
              )}
              <button onClick={handleLogout} className="btn-logout">
                Выйти
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="navbar-link">
                Вход
              </Link>
              <Link to="/register" className="navbar-link">
                Регистрация
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export default Navbar


