import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Docs } from '../components/Docs';
import { Bar, Foot, Slab } from '../ui/Frame';
import '../styles/base.css';
import '../styles/docs.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Slab />
    <Bar page="docs" />
    <main id="main" tabIndex={-1}>
      <Docs />
    </main>
    <Foot />
  </StrictMode>,
);
