import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import '@fontsource/amiri-quran/arabic-400.css';
import '@fontsource/el-messiri/arabic-400.css';
import '@fontsource/el-messiri/arabic-700.css';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

if (import.meta.env.PROD && "serviceWorker" in navigator) { navigator.serviceWorker.register("/sw.js").catch(console.warn); }
