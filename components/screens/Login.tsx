'use client';
import { useState, type FormEvent } from 'react';
import { useDraft, useStore } from '../store';
import { Coin, go, Icon, LangSeg } from '../ui';
import { t } from '../../lib/i18n';

const fmtPhone = (d: string) => [d.slice(0, 3), d.slice(3, 6), d.slice(6, 8), d.slice(8, 10)].filter(Boolean).join(' ');
/** Убираем код страны, если номер вставили целиком: +7 701…, 8 701… */
const digits = (s: string) => { const d = s.replace(/\D/g, ''); return (d.length > 10 && /^[78]/.test(d) ? d.slice(1) : d).slice(0, 10); };

export function Login() {
  const { login } = useStore();
  const [name, setName, clearName] = useDraft('name', '');
  const [phone, setPhone, clearPhone] = useDraft('phone', '');
  const [tried, setTried] = useState(false);
  const clean = name.trim().replace(/\s+/g, ' ');
  const badName = tried && !clean, badPhone = tried && phone.length !== 10;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!clean) return document.getElementById('name')?.focus();
    if (phone.length !== 10) return document.getElementById('phone')?.focus();
    go('home');
    clearName(); clearPhone();
    login(clean.charAt(0).toUpperCase() + clean.slice(1), phone);
  };
  return (
    <form className="login" onSubmit={submit} noValidate>
      <div className="row"><Coin size={64}>T</Coin><LangSeg /></div>
      <h1>{t('Вход в Tiyn')}</h1>
      <p className="muted">{t('Карты, наличные и чеки в одном месте')}</p>
      <label htmlFor="name">{t('Ваше имя')}</label>
      <input id="name" className="field" autoComplete="given-name" maxLength={24} placeholder={t('Например, Айдана')} value={name} onChange={e => setName(e.target.value)} aria-invalid={badName} aria-describedby="name-hint" />
      <small id="name-hint" className={badName ? 'err' : ''}>{badName ? t('Напишите имя, чтобы продолжить') : ''}</small>
      <label htmlFor="phone">{t('Номер телефона')}</label>
      <div className="field phonebox" data-bad={badPhone}>
        <span>+7</span>
        <input id="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="700 000 00 00" value={fmtPhone(phone)} onChange={e => setPhone(digits(e.target.value))} aria-invalid={badPhone} aria-describedby="phone-hint" />
      </div>
      <small id="phone-hint" className={badPhone ? 'err' : ''}>{badPhone ? t('После +7 должно быть 10 цифр') : t('Можно выдуманный. Он остаётся на этом устройстве, SMS пока не отправляем.')}</small>
      <div className="grow" />
      <button className="btn" type="submit">{t('Продолжить')}</button>
    </form>
  );
}

export function Welcome() {
  const { data, setProfile } = useStore();
  const [ok, setOk] = useState(false);
  const points = [
    t('Загрузите выписки Kaspi и Halyk, и Tiyn покажет, на что ушли деньги'),
    t('Наличные записывайте словами или по чеку'),
    t('Выписки читаются прямо в браузере и никуда не отправляются'),
    t('Удалить всё можно в любой момент в профиле'),
  ];
  return (
    <div className="login welcome">
      <div className="row wide"><span /><LangSeg /></div>
      <Coin size={88}>T</Coin>
      <h1>{t('{0}, добро пожаловать', data!.profile.name)}</h1>
      <p className="muted">{t('Каждый тиын на счету')}</p>
      <ul className="points">{points.map(p => <li key={p}><span><Icon n="check" s={16} w={2.5} /></span>{p}</li>)}</ul>
      <div className="grow" />
      <label className="agree"><input id="agree" type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />
        <span>{t('Согласен(на) на обработку данных, которые я введу и загружу')}<small>{t('Это учебная версия. Данные остаются на этом устройстве.')}</small></span></label>
      <button className="btn" disabled={!ok} onClick={() => setProfile({ agreed: true })}>{t('Начать')}</button>
    </div>
  );
}
