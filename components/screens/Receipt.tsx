'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { newId, useData, useStore } from '../store';
import { CatGrid, CatIcon, Chips, go, Head, Icon, Sheet, useMoney } from '../ui';
import { readPhoto, readQr, warmUp } from '../../lib/scan';
import { emptyReceipt, fromQr, fromText, priceChange, receiptCat, sameOp, type Receipt } from '../../lib/receipt';
import { cat as catOf, OUT, ruleFor, SOURCES } from '../../lib/categories';
import { dayMonth } from '../../lib/dates';
import { num } from '../../lib/format';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';
import type { Op, Source } from '../../lib/types';

type Step = 'pick' | 'qr' | 'ocr' | 'form';
export function ReceiptScreen() {
  const { now, putOps, deleteOps, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const [step, setStep] = useState<Step>('pick');
  const [part, setPart] = useState(0);
  const [r, setR] = useState<Receipt>(emptyReceipt);
  const [cat, setCat] = useState<string | null>(null);
  const [source, setSource] = useState<Source>('cash');
  const [img, setImg] = useState<string | null>(null);
  const [how, setHow] = useState<'qr' | 'photo' | 'none'>('none');
  const [join, setJoin] = useState(true);
  const [reading, setReading] = useState(false), [cats, setCats] = useState(false);
  /** Номер снимка: ответ по старому фото не должен попасть в новый чек */
  const run = useRef(0);
  useEffect(() => { warmUp(); return () => { run.current++; }; }, []);
  useEffect(() => () => { if (img) URL.revokeObjectURL(img); }, [img]);

  const take = async (file: File) => {
    const id = ++run.current, live = () => run.current === id;
    setImg(URL.createObjectURL(file)); setCat(null); setJoin(true); setReading(false); setPart(0); setR(emptyReceipt); setStep('qr');
    let found: Receipt | null = null, angle: number | undefined;
    try { for (const x of await readQr(file)) { found = fromQr(x.text); if (found) { angle = x.angle; break; } } } catch { /* дальше попробуем прочитать текст */ }
    if (!live()) return;
    // Сумма и дата из QR-кода уже точные: показываем их сразу, а магазин и товары дочитываем с фото
    if (found) { setR(found); setHow('qr'); setReading(true); setStep('form'); } else setStep('ocr');
    let text: Receipt | null = null;
    try { text = fromText(await readPhoto(file, p => live() && setPart(p), angle), now); } catch { if (!found && live()) say(t('Не получилось прочитать фото. Введите сумму вручную.')); }
    if (!live()) return;
    setReading(false);
    if (!found) { setR(text ?? emptyReceipt); setHow(text?.sum ? 'photo' : 'none'); setStep('form'); return; }
    const sum = found.sum, items = text?.items ?? [], fits = Math.abs((text?.sum ?? 0) - sum) < 1 || Math.abs(items.reduce((s, x) => s + x.sum, 0) - sum) < 1;
    setR(x => ({ ...x, shop: x.shop || text?.shop || '', items: x.items.length || !fits ? x.items : items }));
  };

  const up = (p: Partial<Receipt>) => setR({ ...r, ...p });
  const date = r.date || now, category = cat ?? receiptCat(r, profile.rules);
  const twin = useMemo(() => (r.sum ? sameOp(ops, { sum: r.sum, date, url: r.url }) : null), [ops, r.sum, date, r.url]);
  const again = !!twin && !!r.url && twin.url === r.url;
  const total = r.items.reduce((s, x) => s + x.sum, 0), ok = r.sum > 0 && date <= now;
  const save = () => {
    const items = r.items.filter(x => x.name.trim() && x.sum > 0);
    if (twin && (join || again)) {
      const op: Op = { ...twin, items: items.length ? items : twin.items, url: r.url || twin.url };
      putOps([op]);
      say(t('Чек добавлен к операции «{0}»', show(twin.title)), () => putOps([twin]));
    } else {
      const title = r.shop.trim() || t('Чек');
      const op: Op = { id: newId(), kind: 'out', title: title.slice(0, 60), amount: r.sum, cat: profile.rules[ruleFor({ title, kind: 'out' })] && !cat ? profile.rules[ruleFor({ title, kind: 'out' })] : category, source, date, note: '', excluded: false, createdAt: Date.now(), items: items.length ? items : undefined, url: r.url || undefined };
      putOps([op]);
      say(t('Чек сохранён'), () => deleteOps([op.id]), t('Отменить'));
    }
    go('home');
  };
  const pick = (id: string, label: string, camera: boolean, cls: string) => (
    <label className={'btn filebtn ' + cls}><Icon n={camera ? 'camera' : 'image'} s={22} />{label}<input id={id} type="file" accept="image/*" capture={camera ? 'environment' : undefined} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) take(f); }} /></label>
  );

  if (step !== 'form') return (
    <div className="page">
      <Head title={t('Чек')} to="add" />
      <section className="shot">
        {img ? <img src={img} alt={t('Фото чека')} /> : <span className="frame"><Icon n="qr" s={72} /></span>}
        {step === 'pick' ? <p>{t('Снимите чек целиком, вместе с QR-кодом. Наклон Tiyn выправит сам.')}</p>
          : <><p role="status">{step === 'qr' ? t('Ищем QR-код…') : part < 0.35 ? t('Готовим распознавание, в первый раз это дольше…') : t('Читаем текст чека: {0}%', Math.round(part * 100))}</p><div className="track"><i style={{ width: (step === 'qr' ? 5 : 5 + part * 95) + '%' }} /></div></>}
      </section>
      {step === 'pick' && <>
        {pick('shot', t('Сфотографировать чек'), true, '')}
        {pick('photo', t('Выбрать фото'), false, 'ghost')}
        <button className="textbtn" onClick={() => { setR(emptyReceipt); setHow('none'); setStep('form'); }}>{t('Ввести чек вручную')}</button>
        <p className="info"><Icon n="shield" s={20} /><span>{t('Фото распознаётся на вашем устройстве. Из QR-кода Tiyn берёт точную сумму и дату, а магазин и товары читает с фото, поэтому их стоит проверить.')}</span></p></>}
    </div>
  );
  return (
    <>
      <div className="page">
        <Head title={t('Чек')} to="add" />
        <p className={how === 'none' ? 'verdict' : how === 'qr' ? 'verdict ok' : 'verdict bad'}><Icon n={how === 'qr' ? 'check' : 'warn'} s={18} /><span>{how === 'qr' ? t('Сумма и дата взяты из QR-кода, они точные. Магазин и товары проверьте.') : how === 'photo' ? (r.guess ? t('Строка «Итого» не прочиталась. Мы сложили цены товаров, сверьте сумму с чеком.') : t('QR-код не нашёлся, поэтому всё прочитано с фото. Проверьте сумму.')) : t('Заполните поля сами или попробуйте другое фото.')}</span></p>
        {img && <details className="card fold"><summary><b>{t('Показать фото')}</b><Icon n="down" s={16} /></summary><img className="thumb" src={img} alt={t('Фото чека')} /></details>}
        {twin && <section className="card stack"><p>{again ? t('Этот чек уже сохранён: {0}, {1}.', show(twin.title), dayMonth(twin.date)) : t('Такая покупка уже есть: {0}, {1}, {2}. Второй раз её считать не нужно.', show(twin.title), money(twin.amount), dayMonth(twin.date))}</p>
          {!again && <div className="seg"><button aria-pressed={join} onClick={() => setJoin(true)}>{t('Добавить чек к ней')}</button><button aria-pressed={!join} onClick={() => setJoin(false)}>{t('Это другая покупка')}</button></div>}</section>}
        <section className="card stack">
          <label htmlFor="r-sum">{t('Сумма')}, ₸</label><input id="r-sum" className="field" inputMode="numeric" value={r.sum ? num(r.sum) : ''} onChange={e => up({ guess: undefined, sum: Number(e.target.value.replace(/\D/g, '').slice(0, 9)) })} />
          <label htmlFor="r-date">{t('Дата')}</label><input id="r-date" className="field" type="date" max={now} value={date} onChange={e => e.target.value && up({ date: e.target.value })} />
          {(!twin || (!join && !again)) && <>
            <label htmlFor="r-shop">{t('Магазин')}</label><input id="r-shop" className="field" maxLength={60} placeholder={t('Например, Magnum')} value={r.shop} onChange={e => up({ shop: e.target.value })} />
            <span className="lab">{t('Категория')}</span><button className="found wide" onClick={() => setCats(true)}><CatIcon id={category} /><b className="grow">{t(catOf(category).name)}</b><Icon n="down" s={16} /></button>
            <span className="lab">{t('Чем платили')}</span><Chips wrap label={t('Чем платили')} value={source} onPick={setSource} items={(Object.keys(SOURCES) as Source[]).map(s => [s, t(SOURCES[s])] as [Source, string])} /></>}
        </section>
        <section className="card stack">
          {reading && <div className="stack" style={{ gap: 8 }}><small role="status">{t('Читаем магазин и товары с фото…')}</small><div className="load"><i /></div></div>}
          <div className="row"><h2>{t('Товары')}</h2>{r.items.length > 0 && <small>{t('{0} из {1}', money(total), money(r.sum))}</small>}</div>
          {r.items.map((x, i) => { const p = priceChange(ops, x, date, twin?.id); return (
            <div className="item" key={i}><input id={'it-n' + i} className="field" aria-label={t('Название товара')} value={x.name} onChange={e => up({ items: r.items.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)) })} />
              <input id={'it-s' + i} className="field price" inputMode="numeric" aria-label={t('Цена')} value={x.sum ? num(x.sum) : ''} onChange={e => up({ items: r.items.map((y, j) => (j === i ? { ...y, sum: Number(e.target.value.replace(/\D/g, '').slice(0, 8)) } : y)) })} />
              <button className="ico" onClick={() => up({ items: r.items.filter((_, j) => j !== i) })} aria-label={t('Убрать товар')}><Icon n="x" s={16} /></button>
              {p && <small className={p.pct > 0 ? 'err' : 'in'}>{p.pct > 0 ? '+' : '−'}{Math.abs(p.pct)}% · {t('{0} стоил {1}', dayMonth(p.date), money(p.was))}</small>}</div>); })}
          <button className="textbtn" onClick={() => up({ items: [...r.items, { name: '', sum: 0 }] })}>{t('Добавить товар')}</button>
          {r.url && <a className="link2" href={r.url} target="_blank" rel="noreferrer noopener">{t('Открыть чек на сайте ОФД')}</a>}
        </section>
      </div>
      <div className="bar two"><button className="btn plain" onClick={() => { run.current++; setReading(false); setStep('pick'); setImg(null); setR(emptyReceipt); }}>{t('Другое фото')}</button><button className="btn" disabled={!ok} onClick={save}>{!r.sum ? t('Введите сумму') : t('Сохранить')}</button></div>
      <Sheet open={cats} onClose={() => setCats(false)} title={t('Категория')}><CatGrid label={t('Категория')} ids={OUT.map(c => c.id).filter(c => c !== 'withdraw')} value={category} onPick={c => { setCat(c); setCats(false); }} /></Sheet>
    </>
  );
}
