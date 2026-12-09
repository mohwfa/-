import { createRoot } from 'react-dom/client';
import '@fontsource/cairo/300.css';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/500.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/cairo/900.css';
import App from './App.tsx';
import './index.css';
import './theme-dark.css';
import { loadBundle } from './utils/storage';

// إلغاء إمكانية تغيير الأرقام في حقول الإدخال عبر عجلة التمرير في الفأرة (Disable number change on mouse wheel)
document.addEventListener(
  'wheel',
  (event) => {
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLInputElement && activeEl.type === 'number') {
      activeEl.blur();
    }
    const target = event.target;
    if (target instanceof HTMLInputElement && target.type === 'number') {
      target.blur();
    }
  },
  { capture: true, passive: true }
);

const root = createRoot(document.getElementById('root')!);

loadBundle()
  .then((bundle) => root.render(<App initialBundle={bundle} />))
  .catch((err) => {
    console.error('Failed to load data', err);
    const el = document.getElementById('root')!;
    el.innerHTML = '';
    const box = document.createElement('div');
    box.setAttribute(
      'style',
      'max-width:560px;margin:80px auto;padding:24px;border-radius:16px;background:#fff1f2;color:#881337;font-family:Cairo,sans-serif;direction:rtl'
    );
    box.innerHTML = '<h2 style="font-weight:800;margin-bottom:8px">تعذر تحميل البيانات</h2>';
    const p = document.createElement('pre');
    p.style.whiteSpace = 'pre-wrap';
    p.textContent = String(err);
    box.appendChild(p);
    el.appendChild(box);
  });
