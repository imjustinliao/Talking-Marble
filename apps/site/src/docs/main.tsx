import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../kit/kit.css';
import './docs.css';
import { Foot, Top } from '../kit/Page';
import { Docs } from './Docs';

createRoot(document.getElementById('root')!).render(<StrictMode><Top /><main id="main" tabIndex={-1}><Docs /></main><div className="docs__foot" data-read><Foot /></div></StrictMode>);
