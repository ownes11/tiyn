'use client';
import { Head, SERVICES, useBadges, Way } from '../ui';
import { useData } from '../store';
import { t } from '../../lib/i18n';

export function More() {
  const { profile } = useData(), { news, sort } = useBadges(), num: Record<string, number> = { alerts: news, review: sort };
  return (
    <div className="page">
      <Head title={t('Профиль')} to="home" me={false} />
      <a className="way solo owner" href="#profile"><span className="ava vt-me" style={{ width: 60, height: 60, fontSize: 25 }}>{profile.name.charAt(0)}</span><span className="grow"><b>{profile.name}</b><small>+7 {profile.phone.replace(/(\d{3})(\d{3})(\d\d)(\d\d)/, '$1 $2 $3 $4')}</small></span></a>
      {SERVICES.map(([id, name, list]) => (
        <section key={id} className="stack" style={{ gap: 8 }}><h2>{t(name)}</h2>
          <div className="group">{list.map(([to, icon, tone, a, b]) => <Way key={to} to={to} icon={icon} tone={tone} title={t(a)} hint={t(b)} badge={num[to]} />)}</div></section>
      ))}
    </div>
  );
}
