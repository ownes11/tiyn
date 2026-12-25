'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useData, useStore } from '../store';
import { go, Head, Icon, useMoney } from '../ui';
import { readStatement } from '../../lib/bank/pdf';
import { StatementError, type Statement, type StatementErrorCode } from '../../lib/bank/statement';
import { coverage, dropStatement, foreignOf, merge, statementId } from '../../lib/import';
import { addMonths, monthOf, monthShort, span } from '../../lib/dates';
import { plural, tenge } from '../../lib/format';
import { sameLimits } from '../../lib/demo';
import { t } from '../../lib/i18n';

interface Row { id: number; name: string; file: File; state: 'work' | 'ok' | 'err'; st?: Statement; code?: StatementErrorCode; pass?: string }
const BANK = { kaspi: 'Kaspi', halyk: 'Halyk' };
const ERR: Record<StatementErrorCode, [string, string]> = {
  unknown: ['Это не выписка Kaspi Gold или Halyk', 'Другие банки и справки Tiyn пока не читает.'],
  deposit: ['Это выписка по депозиту', 'Нужна выписка по карте: Kaspi Gold или карта Halyk.'],
  notext: ['В файле нет текста', 'Похоже, это фото или скан. Скачайте выписку в приложении банка в формате PDF.'],
  password: ['Файл защищён паролем', 'Введите пароль от файла. Он нигде не сохраняется.'],
  broken: ['Файл не открывается', 'Он повреждён или это не PDF. Скачайте выписку ещё раз.'],
  load: ['Не загрузилась программа для чтения PDF', 'Проверьте интернет, уберите файл и выберите его снова.'],
  empty: ['В выписке нет операций', 'Выберите в банке период, за который были операции.'],
};

export function Upload() {
  const { now, putOps, deleteOps, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const [rows, setRows] = useState<Row[]>([]);
  const [rates, setRates] = useState<Record<string, string>>({});
  const [drop, setDrop] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const id = useRef(0);
  const patch = (i: number, p: Partial<Row>) => setRows(r => r.map(x => (x.id === i ? { ...x, ...p } : x)));

  const read = async (row: Row) => {
    patch(row.id, { state: 'work', code: undefined });
    try { patch(row.id, { state: 'ok', st: await readStatement(row.file, row.pass) }); }
    catch (e) { patch(row.id, { state: 'err', code: e instanceof StatementError ? e.code : 'broken' }); }
  };
  const take = async (files: File[]) => {
    const list = files.map(file => ({ id: ++id.current, name: file.name, file, state: 'work' as const }));
    setRows(r => [...r, ...list]);
    for (const r of list) await read(r);
  };
  // Файл, который отправили в Tiyn кнопкой «Поделиться» в приложении банка
  useEffect(() => {
    (async () => {
      try {
        const c = await caches.open('tiyn-share'), keys = await c.keys(), files: File[] = [];
        for (const k of keys) { const r = await c.match(k); if (r) files.push(new File([await r.blob()], decodeURIComponent(r.headers.get('x-name') ?? 'PDF'))); await c.delete(k); }
        if (files.length) await take(files);
      } catch { /* обычное открытие экрана */ }
    })();
  }, []);

  const good = rows.filter(r => r.state === 'ok'), busy = rows.some(r => r.state === 'work');
  const statements = good.filter((r, i) => good.findIndex(x => statementId(x.st!) === statementId(r.st!)) === i).map(r => r.st!);
  const foreign = foreignOf(statements), rate = (c: string) => Number((rates[c] ?? String(profile.rates[c] ?? '')).replace(',', '.')) || 0;
  const ready = foreign.every(c => rate(c) > 0);
  const allRates = { ...profile.rates, ...Object.fromEntries(foreign.map(c => [c, rate(c)])) };
  const m = useMemo(() => (statements.length ? merge(ops, statements, { ...profile, rates: allRates }) : null), [rows, ops, profile, rates]);
  const own = m ? [...m.add, ...m.update].filter(o => o.own === 'own').length : 0;

  const save = () => {
    if (!m) return;
    const before = { statements: profile.statements, limits: profile.limits, rates: profile.rates }, old = ops.filter(o => m.remove.includes(o.id) || m.update.some(u => u.id === o.id));
    deleteOps(m.remove);
    putOps([...m.add, ...m.update]);
    setProfile({ statements: [...profile.statements.filter(s => !m.infos.some(i => i.id === s.id)), ...m.infos], rates: allRates, ...(ops.some(o => o.demo) && sameLimits(profile.limits) ? { limits: { total: 0, cats: {} } } : {}) });
    // Просим браузер не вычищать данные, когда на телефоне кончается место
    navigator.storage?.persist?.().catch(() => {});
    setRows([]);
    const n = m.add.length;
    say(n ? t('Добавили {0} {1}', n, plural(n, 'операцию', 'операции', 'операций')) : t('Все операции уже были загружены'), n ? () => { deleteOps(m.add.map(o => o.id)); putOps(old); setProfile(before); say(t('Отменили')); go('upload'); } : undefined, t('Отменить'));
    // Открываем месяц, в котором операций больше всего
    const count: Record<string, number> = {};
    for (const o of m.add.length ? m.add : ops.filter(o => m.infos.some(i => i.bank === o.source && i.from <= o.date && o.date <= i.to))) count[monthOf(o.date)] = (count[monthOf(o.date)] ?? 0) + 1;
    const best = Object.entries(count).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]));
    // Если последний месяц почти такой же полный, показываем его
    const last = best.filter(x => x[1] >= best[0][1] * 0.6).map(x => x[0]).sort().at(-1);
    go('report-' + (last ?? monthOf(now)));
  };
  const remove = (sid: string) => {
    const d = dropStatement(ops, profile.statements, sid), gone = ops.filter(o => d.remove.includes(o.id)), was = ops.filter(o => d.update.some(u => u.id === o.id)), before = profile.statements;
    deleteOps(d.remove); putOps(d.update);
    setProfile({ statements: before.filter(s => s.id !== sid) });
    setDrop(null);
    say(t('Выписка удалена'), () => { putOps([...gone, ...was]); setProfile({ statements: before }); say(t('Вернули')); });
  };

  const months = [3, 2, 1, 0].map(i => addMonths(monthOf(now), -i));
  const missing = months.slice(0, 3).reverse().find(x => { const c = (['kaspi', 'halyk'] as const).filter(b => profile.statements.some(s => s.bank === b)).map(b => coverage(profile.statements, b, x, now)); return c.length > 1 && c.some(y => y.full) && c.some(y => !y.days); });

  return (
    <>
      <div className="page">
        <Head title={t('Выписки')} to="add" />
        <label className={over ? 'dropzone over' : 'dropzone'} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take([...e.dataTransfer.files]); }}>
          <span className="round"><Icon n="upload" s={30} /></span>
          <b>{rows.length ? t('Добавить ещё файл') : t('Выберите PDF-файлы')}</b>
          <small>{t('Можно сразу два: Kaspi и Halyk. Банк Tiyn определит сам.')}</small>
          <input id="pdf" type="file" multiple accept="application/pdf,.pdf" onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) take(f); }} />
        </label>

        {rows.map(r => (
          <section className="card stack" key={r.id}>
            <div className="row"><span className="pdf">PDF</span>
              <span className="grow"><b className="fname">{r.name}</b><small>{r.state === 'work' ? t('Читаем файл…') : r.st ? `${BANK[r.st.bank]} *${r.st.account}, ${span(r.st.from, r.st.to)}, ${r.st.rows.length} ${plural(r.st.rows.length, 'операция', 'операции', 'операций')}` : t('Не прочитали')}</small></span>
              <button className="ico" onClick={() => setRows(x => x.filter(y => y.id !== r.id))} aria-label={t('Убрать файл')}><Icon n="x" s={18} /></button></div>
            {r.state === 'work' && <div className="load"><i /></div>}
            {r.st && <>
              <div className="pair"><div><b>{money(r.st.report?.out ?? r.st.rows.reduce((s, x) => s - (x.cur === 'KZT' && x.amount < 0 ? x.amount : 0), 0))}</b><small>{t('ушло')}</small></div>
                <div><b>{money(r.st.report?.in ?? r.st.rows.reduce((s, x) => s + (x.cur === 'KZT' && x.amount > 0 ? x.amount : 0), 0))}</b><small>{t('пришло')}</small></div></div>
              <p className={r.st.check === 'diff' || r.st.unread ? 'verdict bad' : r.st.check === 'ok' ? 'verdict ok' : 'verdict'}><Icon n={r.st.check === 'ok' && !r.st.unread ? 'check' : 'warn'} s={18} />
                <span>{r.st.unread ? t('Не удалось прочитать строк: {0}. Проверьте итог по банку.', r.st.unread) : r.st.check === 'ok' ? (r.st.report ? t('Прочитано всё: сумма операций сошлась с итогом банка') : t('Прочитано всё: сумма операций сошлась с остатками банка')) : r.st.check === 'diff' ? r.st.report ? t('С итогом банка не сходится {0}. Часть операций могла не прочитаться.', tenge(Math.abs(r.st.diff))) : t('С остатками банка не сходится {0}. Часть операций могла не прочитаться.', tenge(Math.abs(r.st.diff))) : t('В файле нет остатков, поэтому сверить сумму не с чем')}</span></p>
            </>}
            {r.code && <><p className="verdict bad"><Icon n="warn" s={18} /><span><b>{t(ERR[r.code][0])}</b> {t(ERR[r.code][1])}</span></p>
              {r.code === 'password' && <form className="inline" onSubmit={e => { e.preventDefault(); read(r); }}><input id={'pass-' + r.id} className="field" type="password" autoComplete="off" aria-label={t('Пароль от файла')} value={r.pass ?? ''} onChange={e => patch(r.id, { pass: e.target.value })} /><button className="btn">{t('Открыть')}</button></form>}</>}
          </section>
        ))}

        {foreign.length > 0 && <section className="card stack"><h2>{t('Нужен курс')}</h2><p className="muted">{t('В выписке есть суммы не в тенге. Впишите курс, по которому их считать.')}</p>
          {foreign.map(c => <div className="limrow" key={c}><label htmlFor={'rate-' + c}>1 {c} =</label><input id={'rate-' + c} className="field" inputMode="decimal" placeholder="₸" value={rates[c] ?? profile.rates[c] ?? ''} onChange={e => setRates({ ...rates, [c]: e.target.value.replace(/[^\d.,]/g, '') })} /></div>)}</section>}

        {m && !busy && <section className="card stack"><h2>{t('Что получится')}</h2>
          <dl className="lines">
            <div><dt>{t('Новых операций')}</dt><dd>{m.add.length}</dd></div>
            {m.dup > 0 && <div><dt>{t('Уже были, пропустим')}</dt><dd>{m.dup}</dd></div>}
            {own > 0 && <div><dt>{t('Между своими счетами, не траты')}</dt><dd>{own}</dd></div>}
            {m.joined > 0 && <div><dt>{t('Совпали с вашими записями')}</dt><dd>{m.joined}</dd></div>}
            {m.gone > 0 && <div><dt>{t('Вы удаляли раньше, не вернём')}</dt><dd>{m.gone}</dd></div>}
          </dl>
          {ops.some(o => o.demo) && <small>{t('Выдуманные операции уберём, чтобы они не смешались с настоящими.')}</small>}</section>}

        {!rows.length && <section className="card stack">
          <h2>{t('Что уже загружено')}</h2>
          <div className="cover"><span />{months.map(x => <small key={x}>{monthShort(x)}</small>)}
            {(['kaspi', 'halyk'] as const).flatMap(b => [<b key={b}>{BANK[b]}</b>, ...months.map(x => { const c = coverage(profile.statements, b, x, now), all = Number((x === monthOf(now) ? now : x + '-31').slice(8)); return <i key={b + x} className={b} role="img" aria-label={`${BANK[b]}, ${monthShort(x)}: ${c.from ? span(c.from, c.to!) : t('нет выписки')}`}><i style={{ width: Math.min(100, (c.days / all) * 100) + '%' }} /></i>; })])}</div>
          {missing && <p className="note">{t('За {0} загружен только один банк, поэтому месяц посчитан не полностью.', monthShort(missing).toLowerCase())}</p>}
          {[...profile.statements].sort((a, b) => b.to.localeCompare(a.to)).map(s => (
            <div key={s.id} className="stmt"><div className="row"><span className="grow"><b>{BANK[s.bank]} *{s.account}</b><small>{span(s.from, s.to)}, {s.count} {plural(s.count, 'операция', 'операции', 'операций')}{s.check === 'ok' ? ', ' + t('сошлась с банком') : ''}</small></span>
              <button className="chip" onClick={() => setDrop(drop === s.id ? null : s.id)}>{drop === s.id ? t('Отмена') : t('Удалить')}</button></div>
              {drop === s.id && <button className="btn red" onClick={() => remove(s.id)}>{t('Удалить выписку и её операции')}</button>}</div>
          ))}
          {!profile.statements.length && <p className="muted">{t('Пока ничего. Загрузите выписки двух банков за один месяц, тогда разбор будет полным.')}</p>}
        </section>}

        <details className="card fold" open={!profile.statements.length && !rows.length}><summary><b>{t('Где взять выписку')}</b><Icon n="down" s={16} /></summary>
          <h3>Kaspi</h3><ol><li>{t('Откройте «Мой Банк» и выберите Kaspi Gold')}</li><li>{t('Нажмите «Выписка» и выберите даты, лучше целый месяц')}</li><li>{t('Скачайте выписку в PDF и выберите файл здесь')}</li></ol>
          <h3>Halyk</h3><ol><li>{t('Откройте карту и выберите период выписки')}</li><li>{t('Нажмите значок PDF и сохраните файл')}</li><li>{t('Подойдёт и аналитический отчёт по всем счетам, хоть за год')}</li></ol></details>
        <p className="info"><Icon n="shield" s={20} /><span>{t('Файл читается на вашем устройстве и никуда не отправляется. ИИН и номер счёта Tiyn не сохраняет, только последние 4 цифры карты.')}</span></p>
      </div>
      {(m || busy) && <div className="bar"><button className="btn" disabled={busy || !m || !ready} onClick={save}>{busy ? t('Читаем файл…') : !ready ? t('Впишите курс') : m!.add.length ? t('Добавить {0} {1}', m!.add.length, plural(m!.add.length, 'операцию', 'операции', 'операций')) : t('Открыть разбор')}</button></div>}
    </>
  );
}
