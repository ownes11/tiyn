'use client';
import { useEffect, useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Coin, go, Head, LangSeg, Way } from '../ui';
import { useDemo } from './Home';
import { alerts } from '../../lib/alerts';
import { unknown } from '../../lib/review';
import { sameLimits } from '../../lib/demo';
import { toCsv } from '../../lib/export';
import { canSave, saveFile } from '../../lib/platform';
import { plural } from '../../lib/format';
import { t } from '../../lib/i18n';

export function ProfileScreen() {
  const { logout, wipe, setProfile, putOps, deleteOps, say, now } = useStore();
  const { profile, ops } = useData();
  const addDemo = useDemo();
  const [name, setName] = useState(profile.name);
  const [ask, setAsk] = useState(false);
  const [csv, setCsv] = useState(false);
  useEffect(() => { let on = true; canSave().then(x => on && setCsv(x)); return () => { on = false; }; }, []);
  const demo = ops.filter(o => o.demo);
  const clean = name.trim().replace(/\s+/g, ' ');
  const news = useMemo(() => alerts(ops, profile, now).filter(a => !profile.seen.includes(a.id)).length, [ops, profile, now]);
  const check = useMemo(() => unknown(ops, profile.rules).length, [ops, profile.rules]);
  const dropDemo = () => {
    const limits = profile.limits;
    deleteOps(demo.map(o => o.id));
    if (sameLimits(limits)) setProfile({ limits: { total: 0, cats: {} } });
    say(t('Выдуманные операции убраны'), () => { putOps(demo); setProfile({ limits }); say(t('Вернули')); });
  };
  return (
    <div className="page">
      <Head title={t('Профиль')} to="home" />
      <section className="card stack">
        <div className="who"><Coin size={56}>{profile.name.charAt(0)}</Coin><span><b>{profile.name}</b><small>+7 {profile.phone.replace(/(\d{3})(\d{3})(\d\d)(\d\d)/, '$1 $2 $3 $4')}</small></span></div>
        <label htmlFor="pname">{t('Имя')}</label>
        <div className="inline"><input id="pname" className="field" maxLength={24} value={name} onChange={e => setName(e.target.value)} />
          {clean && clean !== profile.name && <button className="btn" onClick={() => { setProfile({ name: clean }); setName(clean); say(t('Имя изменено')); }}>{t('Сохранить')}</button>}</div>
        <div className="row"><b>{t('Язык')}</b><LangSeg /></div>
      </section>
      <Way to="upload" icon="file" title={t('Выписки')} hint={t('Загруженные файлы и периоды')} />
      <Way to="alerts" icon="bell" tone="r" title={t('Уведомления')} hint={t('Что новое и о чём сообщать')} badge={news} />
      <Way to="review" icon="check" tone="y" title={t('Уточнить категории')} hint={t('Места, которые Tiyn не узнал')} badge={check} />
      <Way to="limits" icon="chart" title={t('Лимиты')} hint={t('Сколько можно тратить в месяц и по категориям')} />
      <Way to="plans" icon="repeat" tone="g" title={t('Регулярные платежи')} hint={t('Подписки, рассрочки, аренда')} />
      <Way to="toi" icon="cal" tone="y" title={t('Той и қарыз')} hint={t('Подарки на тои, кто кому должен')} />
      <Way to="people" icon="user" title={t('Переводы людям')} hint={t('За что вы переводите и кому')} />
      <Way to="cash" icon="cash" tone="g" title={t('Наличные')} hint={t('Куда ушли снятые деньги')} />
      <section className="card stack">
        <h2>{t('Данные')}</h2>
        <p className="muted">{ops.length ? t('{0} {1} в этом браузере. На другом устройстве их не будет, пока не подключена общая база.', ops.length, plural(ops.length, 'операция', 'операции', 'операций')) : t('Операций пока нет.')}</p>
        {demo.length > 0
          ? <button className="btn ghost" onClick={dropDemo}>{t('Убрать выдуманные операции ({0})', demo.length)}</button>
          : !profile.statements.length && <button className="btn ghost" onClick={() => { addDemo(); go('home'); }}>{t('Добавить выдуманные операции')}</button>}
        {csv && ops.length > 0 && <button className="btn ghost" onClick={async () => { if (!(await saveFile(`tiyn-${now}.csv`, toCsv(ops), 'text/csv'))) say(t('Файл не сохранён')); }}>{t('Скачать таблицу CSV')}</button>}
      </section>
      <button className="textbtn" onClick={logout}>{t('Выйти')}</button>
      {ask ? <div className="card stack"><b>{t('Удалить все данные?')}</b><p className="muted">{t('Операции, выписки, лимиты и профиль исчезнут из этого браузера. Вернуть их не получится.')}</p><div className="two"><button className="btn ghost" onClick={() => setAsk(false)}>{t('Отмена')}</button><button className="btn red" onClick={wipe}>{t('Удалить')}</button></div></div>
        : <button className="textbtn red" onClick={() => setAsk(true)}>{t('Удалить все мои данные')}</button>}
    </div>
  );
}
