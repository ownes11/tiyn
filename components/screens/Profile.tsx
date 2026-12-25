'use client';
import { useState } from 'react';
import { useData, useStore } from '../store';
import { Coin, go, Head, Icon } from '../ui';
import { useDemo } from './Home';
import { cat, SOURCES } from '../../lib/categories';
import { plural } from '../../lib/format';

export function ProfileScreen() {
  const { logout, wipe, setProfile, putOps, deleteOps, say, now } = useStore();
  const { profile, ops } = useData();
  const addDemo = useDemo();
  const [name, setName] = useState(profile.name);
  const [ask, setAsk] = useState(false);
  const demo = ops.filter(o => o.demo);
  const clean = name.trim().replace(/\s+/g, ' ');
  const exportCsv = () => {
    // Кавычки удваиваем, а ячейки, похожие на формулы, обезвреживаем для Excel
    const cell = (v: string | number) => { const s = String(v); return '"' + (typeof v === 'string' && /^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; };
    const rows = [['Дата', 'Вид', 'Название', 'Категория', 'Источник', 'Сумма', 'Комментарий'], ...[...ops].sort((a, b) => a.date.localeCompare(b.date)).map(o => [o.date, o.kind === 'in' ? 'доход' : 'расход', o.title, cat(o.cat).name, SOURCES[o.source], o.amount, o.note])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv' }));
    a.download = `tiyn-${now}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <div className="page">
      <Head title="Профиль" to="home" />
      <section className="card stack">
        <div className="who"><Coin size={56}>{profile.name.charAt(0)}</Coin><span><b>{profile.name}</b><small>+7 {profile.phone.replace(/(\d{3})(\d{3})(\d\d)(\d\d)/, '$1 $2 $3 $4')}</small></span></div>
        <label htmlFor="pname">Имя</label>
        <div className="inline"><input id="pname" className="field" maxLength={24} value={name} onChange={e => setName(e.target.value)} />
          {clean && clean !== profile.name && <button className="btn" onClick={() => { setProfile({ name: clean }); setName(clean); say('Имя изменено'); }}>Сохранить</button>}</div>
      </section>
      <a className="way" href="#limits"><span className="grow"><b>Лимиты</b><small>Сколько можно тратить в месяц и по категориям</small></span><Icon n="right" s={18} /></a>
      <section className="card stack">
        <h2>Данные</h2>
        <p className="muted">{ops.length ? `${ops.length} ${plural(ops.length, 'операция', 'операции', 'операций')} в этом браузере. На другом устройстве их не будет, пока не подключена общая база.` : 'Операций пока нет.'}</p>
        {demo.length > 0
          ? <button className="btn ghost" onClick={() => { deleteOps(demo.map(o => o.id)); say('Выдуманные операции убраны', () => { putOps(demo); say('Вернули'); }); }}>Убрать выдуманные операции ({demo.length})</button>
          : <button className="btn ghost" onClick={() => { addDemo(); go('home'); }}>Добавить выдуманные операции</button>}
        {!process.env.NEXT_PUBLIC_PREVIEW && ops.length > 0 && <button className="btn ghost" onClick={exportCsv}>Скачать таблицу CSV</button>}
      </section>
      <button className="textbtn" onClick={logout}>Выйти</button>
      {ask ? <div className="card stack"><b>Удалить все данные?</b><p className="muted">Операции, лимиты и профиль исчезнут из этого браузера. Вернуть их не получится.</p><div className="two"><button className="btn ghost" onClick={() => setAsk(false)}>Отмена</button><button className="btn red" onClick={wipe}>Удалить</button></div></div>
        : <button className="textbtn red" onClick={() => setAsk(true)}>Удалить все мои данные</button>}
    </div>
  );
}
