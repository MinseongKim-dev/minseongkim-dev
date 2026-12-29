import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthGuard } from './components/Auth/AuthGuard';
import { PortfolioPage } from './pages/portfolio/PortfolioPage';
import { AppRoutes } from './app/AppRoutes';

function PortfolioRoute() {
  const navigate = useNavigate();
  return <PortfolioPage onLoginClick={() => navigate('/app/today')} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/portfolio" element={<PortfolioRoute />} />
        <Route
          path="/*"
          element={
            <AuthGuard>
              <AppRoutes />
            </AuthGuard>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
