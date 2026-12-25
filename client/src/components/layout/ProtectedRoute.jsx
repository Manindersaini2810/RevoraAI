import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

export function ProtectedRoute({ children, allowRoles }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowRoles && user && !allowRoles.includes(user.role)) {
    return (
      <div className="card p-10 text-center max-w-md mx-auto my-12">
        <h2 className="text-base font-semibold text-foreground">Restricted View</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Your role ({user.role}) does not have permission to access this screen.
        </p>
      </div>
    );
  }

  return children;
}
