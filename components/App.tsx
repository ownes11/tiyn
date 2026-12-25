'use client';
import { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './store';
import { moved, Nav, Side } from './ui';
import { Lock, Login, Welcome } from './screens/Login';
import { Home } from './screens/Home';
import { Ops } from './screens/Ops';
import { Add } from './screens/Add';
import { Edit } from './screens/Edit';
import { Stats } from './screens/Stats';
import { More } from './screens/More';
import { Ai } from './screens/Ai';
import { LimitsScreen } from './screens/Limits';
import { Chat } from './screens/Chat';
import { ProfileScreen } from './screens/Profile';
import { Upload } from './screens/Upload';
import { ReportScreen } from './screens/Report';
import { Review } from './screens/Review';
import { People } from './screens/People';
import { ReceiptScreen } from './screens/Receipt';
import { Plans } from './screens/Plans';
import { Toi } from './screens/Toi';
import { Cash } from './screens/Cash';
import { Alerts } from './screens/Alerts';

function useRoute() {
  const [r, set] = useState('home');
  useEffect(() => {
    const f = (e?: Event) => { if (e) moved(); set(location.hash.slice(1) || 'home'); window.scrollTo(0, 0); };
    f();
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return r;
}

const TABS = ['home', 'ops', 'add', 'stats', 'ai'];
function screenOf(route: string) {
  if (route === 'manual') return <Edit />;
  if (route.startsWith('edit-')) return <Edit key={route} id={route.slice(5)} />;
  if (/^report-\d{4}-\d\d$/.test(route)) return <ReportScreen key={route} month={route.slice(7)} />;
  if (route === 'toi' || route === 'toi-debt') return <Toi key={route} tab={route === 'toi' ? 'toi' : 'debt'} />;
  if (route === 'cash' || route.startsWith('cash-')) return <Cash key={route} id={route.slice(5)} />;
  switch (route) {
    case 'limits': return <LimitsScreen />;
    case 'profile': return <ProfileScreen />;
    case 'upload': return <Upload />;
    case 'review': return <Review />;
    case 'people': return <People />;
    case 'receipt': return <ReceiptScreen />;
    case 'plans': return <Plans />;
    case 'alerts': return <Alerts />;
    case 'chat': return <Chat />;
    case 'ops': return <Ops />;
    case 'add': return <Add />;
    case 'stats': return <Stats />;
    case 'ai': return <Ai />;
    case 'more': return <More />;
    default: return <Home />;
  }
}

function Screens() {
  const { ready, data, locked, toast, lang } = useStore();
  const route = useRoute();
  if (!ready) return <main className="phone" aria-busy="true" />;
  const inside = !!data?.profile.agreed && !locked;
  const screen = locked ? <Lock /> : !data ? <Login /> : !data.profile.agreed ? <Welcome /> : screenOf(route);
  // Незнакомый адрес открывает главную, поэтому и меню отмечает главную
  const known = /^(manual|edit-|report-|toi|cash|limits|profile|upload|review|people|receipt|plans|alerts|chat|more)/.test(route), at = TABS.includes(route) ? route : known ? '' : 'home';
  // Из профиля удобно сразу перейти в другой раздел, поэтому меню внизу остаётся
  const menu = inside && (!!at || route === 'more');
  const side = at || (route.startsWith('toi') ? 'toi' : route.startsWith('cash') ? 'cash' : route.startsWith('report') ? 'stats' : route.startsWith('edit') ? 'ops' : ['manual', 'receipt'].includes(route) ? 'add' : route);
  return (
    <div className={inside ? 'app' : 'app solo'} key={lang}>
      {inside && <Side at={side} />}
      <main className={menu ? 'phone tabbed' : 'phone'}>
        {screen}
        {menu && <Nav at={at} />}
        <div className="toast" role="status">
          {toast && <div><span>{toast.text}</span>{toast.undo && <button onClick={toast.undo}>{toast.label}</button>}</div>}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator && !process.env.NEXT_PUBLIC_PREVIEW) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return <StoreProvider><Screens /></StoreProvider>;
}
