import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const RoleBasedRedirect = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading">Загрузка...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const roleName = user?.roleName || user?.RoleName || user?.role || user?.Role;

  // Редирект в зависимости от роли
  switch (roleName) {
    case 'Analyst':
      return <Navigate to="/analyst" replace />;
    case 'Manager':
      return <Navigate to="/manager" replace />;
    case 'Admin':
    case 'Client':
    default:
      return <Navigate to="/dashboard" replace />;
  }
};

export default RoleBasedRedirect;


