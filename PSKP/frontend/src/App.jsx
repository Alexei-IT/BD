import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import AnalystDashboard from './pages/AnalystDashboard'
import ManagerDashboard from './pages/ManagerDashboard'
import ProtectedRoute from './components/ProtectedRoute'
import RoleProtectedRoute from './components/RoleProtectedRoute'
import RoleBasedRedirect from './components/RoleBasedRedirect'
import Navbar from './components/Navbar'
import './App.css'
import './components/common.css'

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <Navbar />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analyst"
              element={
                <RoleProtectedRoute allowedRoles={['Analyst', 'Admin']}>
                  <AnalystDashboard />
                </RoleProtectedRoute>
              }
            />
            <Route
              path="/manager"
              element={
                <RoleProtectedRoute allowedRoles={['Manager', 'Admin']}>
                  <ManagerDashboard />
                </RoleProtectedRoute>
              }
            />
            <Route path="/" element={<RoleBasedRedirect />} />
          </Routes>
        </div>
      </Router>
    </AuthProvider>
  )
}

export default App

