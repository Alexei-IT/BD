import React, { createContext, useState, useContext, useEffect } from 'react'
import axios from 'axios'

const AuthContext = createContext()

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [token, setToken] = useState(localStorage.getItem('token'))

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
      fetchUser()
    } else {
      setLoading(false)
    }
  }, [token])

  const fetchUser = async () => {
    try {
      const response = await axios.get('/api/auth/me')
      const userData = response.data.user
      console.log('Получены данные пользователя:', userData)
      
      // Нормализуем данные пользователя для единообразного использования
      const normalizedUser = {
        ...userData,
        userId: userData.userId || userData.UserId,
        login: userData.login || userData.Login,
        fullName: userData.fullName || userData.FullName,
        roleName: userData.roleName || userData.RoleName,
        role: userData.role || userData.Role || userData.roleName || userData.RoleName,
        email: userData.email || userData.Email,
        phone: userData.phone || userData.Phone,
        address: userData.address || userData.Address,
      }
      
      setUser(normalizedUser)
    } catch (error) {
      console.error('Ошибка получения пользователя:', error)
      console.error('Детали:', error.response?.data)
      logout()
    } finally {
      setLoading(false)
    }
  }

  const login = async (login, password) => {
    try {
      const response = await axios.post('/api/auth/login', { login, password })
      const { token: newToken, user: userData } = response.data
      
      // Нормализуем данные пользователя
      const normalizedUser = {
        ...userData,
        userId: userData.userId || userData.UserId,
        login: userData.login || userData.Login,
        fullName: userData.fullName || userData.FullName,
        roleName: userData.roleName || userData.RoleName,
        role: userData.role || userData.Role || userData.roleName || userData.RoleName,
        email: userData.email || userData.Email,
        phone: userData.phone || userData.Phone,
        address: userData.address || userData.Address,
      }
      
      localStorage.setItem('token', newToken)
      setToken(newToken)
      setUser(normalizedUser)
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`
      
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.error || 'Ошибка авторизации'
      }
    }
  }

  const register = async (userData) => {
    try {
      await axios.post('/api/auth/register', userData)
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.error || 'Ошибка регистрации'
      }
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    setToken(null)
    setUser(null)
    delete axios.defaults.headers.common['Authorization']
  }

  const value = {
    user,
    login,
    register,
    logout,
    loading,
    isAuthenticated: !!user
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

