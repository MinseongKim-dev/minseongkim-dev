import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './styles/theme.css';
import { applyTheme, readTheme } from './app/theme';
import App from './App.tsx';
import { AuthProvider } from './contexts/AuthContext.tsx';

applyTheme(readTheme());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
);
