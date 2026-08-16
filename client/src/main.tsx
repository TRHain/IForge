import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './state/AuthContext';
import { SystemStatusProvider } from './state/SystemStatusContext';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SystemStatusProvider>
          <App />
        </SystemStatusProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
