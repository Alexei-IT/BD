import React from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const RoleProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, user, loading } = useAuth()

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh' 
      }}>
        <div>Загрузка...</div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  const roleName = user?.roleName || user?.RoleName || user?.role || user?.Role

  if (allowedRoles && !allowedRoles.includes(roleName)) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

export default RoleProtectedRoute


