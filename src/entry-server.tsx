import './ssr-shim';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { AppContent } from './App';
import { AuthProvider } from './context/AuthContext';
import { ContentProvider } from './context/ContentContext';
import { LanguageProvider } from './i18n';

export function render(pathname = '/'): string {
  (globalThis as any).location.pathname = pathname;
  return renderToString(
    <AuthProvider>
      <ContentProvider>
        <LanguageProvider>
          <AppContent />
        </LanguageProvider>
      </ContentProvider>
    </AuthProvider>,
  );
}
