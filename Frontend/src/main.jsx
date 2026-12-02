import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { ToastProvider } from './context/ToastContext';
import { LocationProvider } from './context/LocationContext';
import { PwaInstallProvider } from './context/PwaInstallContext';
import './index.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeProvider>
        <PwaInstallProvider>
          <LanguageProvider>
            <AuthProvider>
              <LocationProvider>
                <NotificationProvider>
                  <ToastProvider>
                    <App />
                  </ToastProvider>
                </NotificationProvider>
              </LocationProvider>
            </AuthProvider>
          </LanguageProvider>
        </PwaInstallProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
