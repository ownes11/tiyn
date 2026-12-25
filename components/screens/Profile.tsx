'use client';
import { useEffect, useState } from 'react';
import { useData, useStore } from '../store';
import { go, Head, Icon, LangSeg, Seg, Sheet, Switch } from '../ui';
import { NewPin } from '../Pin';
import { useDemo } from './Home';
import { fmtPhone } from './Login';
import { sameLimits } from '../../lib/demo';
import { fromBackup, toBackup } from '../../lib/backup';
import { canLock } from '../../lib/lock';
import { toCsv } from '../../lib/export';
import { canSave, saveFile } from '../../lib/platform';
import { dayMonth } from '../../lib/dates';
import { plural } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Data } from '../../lib/types';

export function ProfileScreen() {
  const { logout, wipe, setProfile, putOps, deleteOps, restore, say, now, theme, pickTheme, hasPin, setPin, lock } = useStore();
  const { profile, ops } = useData();
  const addDemo = useDemo();
  const [name, setName] = useState(profile.name);
  const [ask, setAsk] = useState(false), [pin, setPinOpen] = useState(false), [csv, setCsv] = useState(false), [copy, setCopy] = useState<Data | null>(null), [safe, setSafe] = useState(false);
  useEffect(() => { let on = true; canSave().then(x => on && setCsv(x)); setSafe(canLock()); return () => { on = false; }; }, []);
  const demo = ops.filter(o => o.demo), clean = name.trim().replace(/\s+/g, ' '), count = (n: number) => `${n} ${plural(n, 'операция', 'операции', 'операций')}`;
  const dropDemo = () => {
    const limits = profile.limits;
    deleteOps(demo.map(o => o.id));
    if (sameLimits(limits)) setProfile({ limits: { total: 0, cats: {} } });
    say(t('Выдуманные операции убраны'), () => { putOps(demo); setProfile({ limits }); say(t('Вернули')); });
  };
  const keep = async () => { if (await saveFile(`tiyn-kopiya-${now}.json`, toBackup({ profile, ops }, now), 'application/json')) { setProfile({ backupAt: now }); say(t('Копия сохранена')); } else say(t('Файл не сохранён')); };
  const pick = async (f: File) => { const d = fromBackup(await f.text()); if (d) setCopy(d); else say(t('Это не резервная копия Tiyn')); };
  return (
    <div className="page">
      <Head title={t('Настройки')} to="more" />
      <section className="card stack">
        <div className="whoami"><span className="ava" style={{ width: 60, height: 60, fontSize: 24 }}>{profile.name.charAt(0)}</span><span><b>{profile.name}</b><small>+7 {fmtPhone(profile.phone)}</small></span></div>
        <label htmlFor="pname">{t('Имя')}</label>
        <div className="inline"><input id="pname" className="field" maxLength={24} value={name} onChange={e => setName(e.target.value)} />
          {clean && clean !== profile.name && <button className="btn" onClick={() => { setProfile({ name: clean }); setName(clean); say(t('Имя изменено')); }}>{t('Сохранить')}</button>}</div>
      </section>
      <section className="card stack">
        <div className="row"><b>{t('Язык')}</b><LangSeg /></div>
        <span className="lab">{t('Тема')}</span><Seg label={t('Тема')} value={theme} onPick={pickTheme} items={[['auto', t('Как в системе')], ['light', t('Светлая')], ['dark', t('Тёмная')]]} />
        <Switch on={profile.hideSums} onChange={hideSums => setProfile({ hideSums })} title={t('Скрывать суммы')} hint={t('Вместо денег будут точки')} />
      </section>
      <section className="card stack">
        <h2>{t('Защита')}</h2>
        {!safe ? <p className="muted">{t('Код здесь не работает: браузер разрешает шифрование только на защищённых страницах.')}</p> : hasPin ? <>
          <p className="verdict ok"><Icon n="shield" s={20} /><span>{t('Профиль закрыт кодом, данные на устройстве зашифрованы. Код понадобится, если Tiyn был свёрнут больше 5 минут.')}</span></p>
          <div className="two"><button className="btn ghost" onClick={() => setPinOpen(true)}>{t('Сменить код')}</button><button className="btn plain" onClick={lock}><Icon n="lock" s={20} />{t('Закрыть')}</button></div>
          <button className="textbtn" onClick={async () => { await setPin(null); say(t('Код снят')); }}>{t('Убрать код')}</button>
        </> : <><p className="muted">{t('Без кода траты увидит любой, кто возьмёт ваш телефон.')}</p><button className="btn" onClick={() => setPinOpen(true)}><Icon n="lock" s={20} />{t('Поставить код')}</button></>}
      </section>
      <section className="card stack">
        <h2>{t('Данные')}</h2>
        <p className="muted">{t('Операций: {0}. Они хранятся только в этом браузере: если очистить его данные, всё пропадёт. Иногда сохраняйте копию.', ops.length)}{profile.backupAt && ' ' + t('Последняя копия: {0}.', dayMonth(profile.backupAt))}</p>
        {csv && ops.length > 0 && <button className="btn ghost" onClick={keep}><Icon n="download" s={20} />{t('Сохранить резервную копию')}</button>}
        <label className="btn plain filebtn"><Icon n="undo" s={20} />{t('Восстановить из резервной копии')}<input id="restore" type="file" accept="application/json,.json" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pick(f); }} /></label>
        <small>{t('Файл копии не зашифрован. Храните его там, где его не увидят другие.')}</small>
        {csv && ops.length > 0 && <button className="textbtn" onClick={async () => { if (!(await saveFile(`tiyn-${now}.csv`, toCsv(ops), 'text/csv'))) say(t('Файл не сохранён')); }}>{t('Скачать таблицу CSV')}</button>}
        {demo.length > 0 ? <button className="textbtn" onClick={dropDemo}>{t('Убрать выдуманные операции ({0})', demo.length)}</button>
          : !profile.statements.length && <button className="textbtn" onClick={() => { addDemo(); go('home'); }}>{t('Добавить выдуманные операции')}</button>}
      </section>
      <p className="info"><Icon n="info" s={20} /><span>{t('Вид деятельности компаний взят из реестра юридических лиц Минюста РК в обработке OpenSanctions, лицензия CC BY-NC 4.0.')} <a href="https://www.opensanctions.org/datasets/kz_companies/" target="_blank" rel="noreferrer">OpenSanctions</a></span></p>
      <button className="textbtn" onClick={logout}><Icon n="exit" s={20} />{t('Выйти')}</button>
      {ask ? <div className="card stack"><b>{t('Удалить все данные?')}</b><p className="muted">{t('Операции, выписки, лимиты и профиль исчезнут из этого браузера. Вернуть их не получится.')}</p><div className="two"><button className="btn plain" onClick={() => setAsk(false)}>{t('Отмена')}</button><button className="btn red" onClick={wipe}>{t('Удалить')}</button></div></div>
        : <button className="textbtn red" onClick={() => setAsk(true)}><Icon n="trash" s={20} />{t('Удалить все мои данные')}</button>}
      <Sheet open={pin} onClose={() => setPinOpen(false)} title={hasPin ? t('Новый код') : t('Код-пароль')}><NewPin onSet={async p => { await setPin(p); setPinOpen(false); say(t('Код поставлен')); }} /><small className="center">{t('Код нельзя восстановить. Если забудете его, вернуть данные поможет только резервная копия.')}</small></Sheet>
      <Sheet open={!!copy} onClose={() => setCopy(null)} title={t('Восстановить эту копию?')}>{copy && <><p>{t('В копии: {0}. Сейчас в профиле: {1}. Нынешние данные заменятся на копию.', count(copy.ops.length), count(ops.length))}</p>
        <div className="two"><button className="btn plain" onClick={() => setCopy(null)}>{t('Отмена')}</button><button className="btn" onClick={() => { const undo = restore(copy); setCopy(null); say(t('Восстановили'), () => { undo(); say(t('Вернули')); }); }}>{t('Восстановить')}</button></div></>}</Sheet>
    </div>
  );
}
