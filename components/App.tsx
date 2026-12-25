'use client';
import { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './store';
import { moved, Nav } from './ui';
import { Login, Welcome } from './screens/Login';
import { Home } from './screens/Home';
import { Ops } from './screens/Ops';
import { Add } from './screens/Add';
import { Edit } from './screens/Edit';
import { Stats } from './screens/Stats';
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

function Screens() {
  const { ready, data, toast, lang } = useStore();
  const route = useRoute();
  if (!ready) return <main className="phone" aria-busy="true" />;
  let screen, tab = true;
  if (!data) { screen = <Login />; tab = false; }
  else if (!data.profile.agreed) { screen = <Welcome />; tab = false; }
  else if (route === 'manual') { screen = <Edit />; tab = false; }
  else if (route.startsWith('edit-')) { screen = <Edit key={route} id={route.slice(5)} />; tab = false; }
  else if (route === 'limits') { screen = <LimitsScreen />; tab = false; }
  else if (route === 'profile') { screen = <ProfileScreen />; tab = false; }
  else if (route === 'upload') { screen = <Upload />; tab = false; }
  else if (/^report-\d{4}-\d\d$/.test(route)) { screen = <ReportScreen key={route} month={route.slice(7)} />; tab = false; }
  else if (route === 'review') { screen = <Review />; tab = false; }
  else if (route === 'people') { screen = <People />; tab = false; }
  else if (route === 'receipt') { screen = <ReceiptScreen />; tab = false; }
  else if (route === 'plans') { screen = <Plans />; tab = false; }
  else if (route === 'toi' || route === 'toi-debt') { screen = <Toi key={route} tab={route === 'toi' ? 'toi' : 'debt'} />; tab = false; }
  else if (route.startsWith('cash')) { screen = <Cash key={route} id={route.slice(5)} />; tab = false; }
  else if (route === 'alerts') { screen = <Alerts />; tab = false; }
  else if (route === 'ops') screen = <Ops />;
  else if (route === 'add') screen = <Add />;
  else if (route === 'stats') screen = <Stats />;
  else if (route === 'chat') screen = <Chat />;
  else screen = <Home />;
  return (
    <main key={lang} className={tab ? 'phone tabbed' : 'phone'}>
      {screen}
      {tab && <Nav at={['ops', 'add', 'stats', 'chat'].includes(route) ? route : 'home'} />}
      <div className={tab ? 'toast up' : 'toast'} role="status">
        {toast && <div><span>{toast.text}</span>{toast.undo && <button onClick={toast.undo}>{toast.label}</button>}</div>}
      </div>
    </main>
  );
}

export default function App() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator && !process.env.NEXT_PUBLIC_PREVIEW) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return <StoreProvider><Screens /></StoreProvider>;
}
