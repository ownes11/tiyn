'use client';
import { useEffect, useMemo, useState } from 'react';
import { newId, useData, useStore } from '../store';
import { Chips, go, Head, Icon, useMoney } from '../ui';
import { readPhoto, readQr } from '../../lib/scan';
import { emptyReceipt, fromQr, fromText, priceChange, receiptCat, sameOp, type Receipt } from '../../lib/receipt';
import { OUT, ruleFor, SOURCES } from '../../lib/categories';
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
  useEffect(() => () => { if (img) URL.revokeObjectURL(img); }, [img]);

  const take = async (file: File) => {
    setImg(URL.createObjectURL(file)); setCat(null); setJoin(true); setStep('qr');
    let found: Receipt | null = null;
    try { found = (await readQr(file)).map(fromQr).find(Boolean) ?? null; } catch { /* дальше попробуем прочитать текст */ }
    // Текст читаем и после QR: в самом коде нет названия магазина и позиций
    setStep('ocr'); setPart(0);
    let text: Receipt | null = null;
    try { text = fromText(await readPhoto(file, setPart), now); } catch { if (!found) say(t('Не получилось прочитать фото. Введите сумму вручную.')); }
    const items = text?.items ?? [], fits = !found || Math.abs((text?.sum ?? 0) - found.sum) < 1 || Math.abs(items.reduce((s, x) => s + x.sum, 0) - found.sum) < 1;
    setR(found ? { ...found, shop: text?.shop ?? '', items: fits ? items : [] } : text ?? { ...emptyReceipt });
    setHow(found ? 'qr' : text?.sum ? 'photo' : 'none');
    setStep('form');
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
    <label className={'btn filebtn ' + cls}><Icon n={camera ? 'camera' : 'file'} s={20} />{label}<input id={id} type="file" accept="image/*" capture={camera ? 'environment' : undefined} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) take(f); }} /></label>
  );

  if (step !== 'form') return (
    <div className="page">
      <Head title={t('Чек')} to="add" />
      <section className="shot">
        {img ? <img src={img} alt={t('Фото чека')} /> : <span className="frame"><Icon n="qr" s={64} w={1.4} /></span>}
        {step === 'pick' ? <p>{t('Снимите весь чек вместе с QR-кодом, ровно и при хорошем свете')}</p>
          : <><p role="status">{step === 'qr' ? t('Ищем QR-код…') : part < 0.35 ? t('Готовим распознавание, в первый раз это дольше…') : t('Читаем текст чека: {0}%', Math.round(part * 100))}</p><div className="track"><i style={{ width: (step === 'qr' ? 5 : 5 + part * 95) + '%' }} /></div></>}
      </section>
      {step === 'pick' && <>
        {pick('shot', t('Сфотографировать чек'), true, '')}
        {pick('photo', t('Выбрать фото'), false, 'ghost')}
        <button className="textbtn" onClick={() => { setR(emptyReceipt); setHow('none'); setStep('form'); }}>{t('Ввести чек вручную')}</button>
        <p className="info"><Icon n="lock" s={18} /><span>{t('Фото распознаётся на вашем устройстве. Из QR-кода Tiyn берёт точную сумму и дату, а магазин и товары читает с фото, поэтому их стоит проверить.')}</span></p></>}
    </div>
  );
  return (
    <>
      <div className="page withbar">
        <Head title={t('Чек')} to="add" />
        <p className={how === 'none' ? 'verdict' : how === 'qr' ? 'verdict ok' : 'verdict bad'}><Icon n={how === 'qr' ? 'check' : 'warn'} s={18} /><span>{how === 'qr' ? t('Сумма и дата взяты из QR-кода, они точные. Магазин и товары проверьте.') : how === 'photo' ? t('QR-код не нашёлся, поэтому всё прочитано с фото. Проверьте сумму.') : t('Заполните поля сами или попробуйте другое фото.')}</span></p>
        {img && <details className="card fold"><summary><b>{t('Показать фото')}</b></summary><img className="thumb" src={img} alt={t('Фото чека')} /></details>}
        {twin && <section className="card stack"><p>{again ? t('Этот чек уже сохранён: {0}, {1}.', show(twin.title), dayMonth(twin.date)) : t('Такая покупка уже есть: {0}, {1}, {2}. Второй раз её считать не нужно.', show(twin.title), money(twin.amount), dayMonth(twin.date))}</p>
          {!again && <div className="seg"><button aria-pressed={join} onClick={() => setJoin(true)}>{t('Добавить чек к ней')}</button><button aria-pressed={!join} onClick={() => setJoin(false)}>{t('Это другая покупка')}</button></div>}</section>}
        <section className="card stack">
          <label htmlFor="r-sum">{t('Сумма')}, ₸</label><input id="r-sum" className="field" inputMode="numeric" value={r.sum ? num(r.sum) : ''} onChange={e => up({ sum: Number(e.target.value.replace(/\D/g, '').slice(0, 9)) })} />
          <label htmlFor="r-date">{t('Дата')}</label><input id="r-date" className="field" type="date" max={now} value={date} onChange={e => e.target.value && up({ date: e.target.value })} />
          {(!twin || (!join && !again)) && <>
            <label htmlFor="r-shop">{t('Магазин')}</label><input id="r-shop" className="field" maxLength={60} placeholder={t('Например, Magnum')} value={r.shop} onChange={e => up({ shop: e.target.value })} />
            <label htmlFor="r-cat">{t('Категория')}</label><select id="r-cat" className="field pick" value={category} onChange={e => setCat(e.target.value)}>{OUT.map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select>
            <span className="lab">{t('Чем платили')}</span><Chips wrap label={t('Чем платили')} value={source} onPick={setSource} items={(Object.keys(SOURCES) as Source[]).map(s => [s, t(SOURCES[s])] as [Source, string])} /></>}
        </section>
        <section className="card stack">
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
      <div className="bar two"><button className="btn ghost" onClick={() => { setStep('pick'); setImg(null); setR(emptyReceipt); }}>{t('Другое фото')}</button><button className="btn" disabled={!ok} onClick={save}>{!r.sum ? t('Введите сумму') : t('Сохранить')}</button></div>
    </>
  );
}
