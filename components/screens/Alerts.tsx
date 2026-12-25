'use client';
import { useEffect, useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Head, Icon, Switch, useMoney } from '../ui';
import { ALERT_KINDS, alerts } from '../../lib/alerts';
import { t } from '../../lib/i18n';

export function Alerts() {
  const { now, setProfile } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const list = useMemo(() => alerts(ops, profile, now), [ops, profile, now]);
  // Точки «новое» оставляем до ухода с экрана, а счётчик на главной гасим сразу
  const [seen] = useState(() => new Set(profile.seen));
  useEffect(() => { const ids = list.map(a => a.id); if (ids.some(i => !profile.seen.includes(i))) setProfile({ seen: [...new Set([...profile.seen, ...ids])].slice(-300) }); }, [list]);
  const mask = (s: string) => (profile.hideSums ? s.replace(/\d[\d\u00a0]*(,\d\d)?\u00a0₸/g, money(0)) : s);
  return (
    <div className="page">
      <Head title={t('Уведомления')} to="home" />
      {list.length ? <section className="card">{list.map(a => (
        <a className="noteline" key={a.id} href={'#' + a.to}><span className={'round s ' + a.tone}><Icon n={a.icon} s={18} /></span><span className="grow"><b>{mask(a.title)}</b><small>{mask(a.text)}</small></span>{!seen.has(a.id) && <i className="new" aria-label={t('новое')} />}</a>))}</section>
        : <div className="card center"><b>{t('Пока всё спокойно')}</b><p className="muted">{t('Здесь появятся предупреждения о лимитах, списаниях, долгах и неразобранных наличных.')}</p></div>}
      <section className="card stack"><h2>{t('О чём сообщать')}</h2>
        {ALERT_KINDS.map(([k, a, b]) => <Switch key={k} title={t(a)} hint={t(b)} on={!profile.off.includes(k)} onChange={on => setProfile({ off: on ? profile.off.filter(x => x !== k) : [...profile.off, k] })} />)}</section>
      <p className="muted">{t('Уведомления видны, когда вы открываете Tiyn. На экран блокировки они пока не приходят, для этого нужен сервер.')}</p>
    </div>
  );
}
