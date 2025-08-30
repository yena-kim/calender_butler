import React from 'react';
import { createRoot } from 'react-dom/client';
import './options.css';
import OptionsApp from './components/OptionsApp';

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<OptionsApp />);
} 