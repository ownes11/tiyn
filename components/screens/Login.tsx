'use client';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useDraft, useStore } from '../store';
import { go, Icon, LangSeg, Logo, Stars } from '../ui';
import { NewPin, PinPad } from '../Pin';
import { known, tries, type Known } from '../../lib/storage';
import { canLock } from '../../lib/lock';
import { fromBackup } from '../../lib/backup';
import { plural } from '../../lib/format';
import { t } from '../../lib/i18n';

export const fmtPhone = (d: string) => [d.slice(0, 3), d.slice(3, 6), d.slice(6, 8), d.slice(8, 10)].filter(Boolean).join(' ');
/** Убираем код страны, если номер вставили целиком: +7 701…, 8 701… */
const digits = (s: string) => { const d = s.replace(/\D/g, ''); return (d.length > 10 && /^[78]/.test(d) ? d.slice(1) : d).slice(0, 10); };

function Gate({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return <div className="gate"><header className="art"><Stars /><i className="limb" aria-hidden="true"><i /></i><div className="row"><span className="logo"><Logo />Tiyn</span><LangSeg /></div><h1>{title}</h1>{text && <p>{text}</p>}</header><div className="body">{children}</div></div>;
}

export function Login() {
  const { create, enter, restore, say } = useStore();
  const [list, setList] = useState<Known[]>([]), [fresh, setFresh] = useState(false);
  const [name, setName, clearName] = useDraft('name', '');
  const [phone, setPhone, clearPhone] = useDraft('phone', '');
  const [tried, setTried] = useState(false);
  useEffect(() => setList(known.list()), []);
  const clean = name.trim().replace(/\s+/g, ' '), twin = list.find(k => k.phone === phone);
  const badName = tried && !clean, badPhone = tried && phone.length !== 10;
  const open = (k: Known) => { clearName(); clearPhone(); go('home'); enter(k.phone); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!clean) return document.getElementById('name')?.focus();
    if (phone.length !== 10) return document.getElementById('phone')?.focus();
    if (twin) return;
    clearName(); clearPhone(); go('home');
    create(clean.charAt(0).toUpperCase() + clean.slice(1), phone);
  };
  const fromFile = async (file: File) => {
    const d = fromBackup(await file.text());
    if (!d || d.profile.phone.length !== 10) return say(t('Это не резервная копия Tiyn'));
    if (list.some(k => k.phone === d.profile.phone)) return say(t('Этот профиль уже есть здесь. Откройте его и восстановите копию в настройках.'));
    go('home');
    await create(d.profile.name, d.profile.phone);
    restore(d);
    say(t('Восстановили {0} {1}', d.ops.length, plural(d.ops.length, 'операцию', 'операции', 'операций')));
  };
  const file = <label className="textbtn filebtn"><Icon n="undo" s={18} />{t('Восстановить из резервной копии')}<input id="restore" type="file" accept="application/json,.json" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) fromFile(f); }} /></label>;

  if (list.length && !fresh) return (
    <Gate title={t('С возвращением')} text={t('Профили на этом устройстве')}>
      <div className="group">{list.map(k => <button key={k.phone} className="way" onClick={() => open(k)}><span className="ava" style={{ width: 44, height: 44, fontSize: 18 }}>{(k.name || '•').charAt(0)}</span><span className="grow"><b>{k.name || t('Профиль')}</b><small>+7 {fmtPhone(k.phone)}</small></span>{k.locked && <Icon n="lock" s={20} />}<Icon n="right" s={16} /></button>)}</div>
      <button className="btn ghost" onClick={() => setFresh(true)}><Icon n="plus" s={18} />{t('Создать новый профиль')}</button>
      {file}
    </Gate>
  );
  return (
    <Gate title={t('Все траты в одном месте')} text={t('Kaspi, Halyk, наличные и чеки')}>
      <form className="stack" style={{ gap: 8 }} onSubmit={submit} noValidate>
        <label htmlFor="name">{t('Ваше имя')}</label>
        <input id="name" className="field" autoComplete="given-name" maxLength={24} placeholder={t('Например, Айдана')} value={name} onChange={e => setName(e.target.value)} aria-invalid={badName} aria-describedby="name-hint" />
        {badName && <small id="name-hint" className="err">{t('Напишите имя, чтобы продолжить')}</small>}
        <label htmlFor="phone">{t('Номер телефона')}</label>
        <div className="field phonebox" data-bad={badPhone}>
          <span>+7</span>
          <input id="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="700 000 00 00" value={fmtPhone(phone)} onChange={e => setPhone(digits(e.target.value))} aria-invalid={badPhone} aria-describedby="phone-hint" />
        </div>
        {twin ? <div className="verdict bad"><Icon n="info" s={18} /><span className="grow">{t('Профиль с этим номером уже есть на этом устройстве.')} <button type="button" className="link2 bare" onClick={() => open(twin)}>{t('Открыть его')}</button></span></div>
          : <small id="phone-hint" className={badPhone ? 'err' : ''}>{badPhone ? t('После +7 должно быть 10 цифр') : t('Можно выдуманный. Он остаётся на этом устройстве, SMS пока не отправляем.')}</small>}
        <button className="btn" style={{ marginTop: 10 }} type="submit">{t('Создать профиль')}</button>
      </form>
      {list.length > 0 && <button className="textbtn" onClick={() => setFresh(false)}>{t('Назад к профилям')}</button>}
      {file}
    </Gate>
  );
}

export function Welcome() {
  const { data, setProfile, setPin, say } = useStore();
  const [ok, setOk] = useState(false), [step, setStep] = useState(1);
  const points = [
    ['file', t('Загрузите выписки Kaspi и Halyk, и Tiyn покажет, на что ушли деньги')],
    ['cash', t('Наличные записывайте словами или по чеку')],
    ['shield', t('Выписки читаются прямо в браузере и никуда не отправляются')],
  ];
  const end = () => setProfile({ agreed: true });
  if (step === 2) return (
    <Gate title={t('Закройте профиль кодом')} text={t('Без него траты увидит любой, кто возьмёт ваш телефон.')}>
      <NewPin onSet={async p => { await setPin(p); say(t('Код поставлен')); end(); }} />
      <button className="textbtn" onClick={end}>{t('Пока без кода')}</button>
    </Gate>
  );
  return (
    <Gate title={t('{0}, добро пожаловать', data!.profile.name)} text={t('Каждый тиын на счету')}>
      <ul className="points">{points.map(([icon, p]) => <li key={icon}><span className="round"><Icon n={icon} s={22} /></span>{p}</li>)}</ul>
      <label className="agree"><input id="agree" type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />
        <span>{t('Согласен(на) на обработку данных, которые я введу и загружу')}<small>{t('Это учебная версия. Данные остаются на этом устройстве, пока вы сами не спросите ИИ-помощника.')}</small></span></label>
      <button className="btn" style={{ marginTop: 8 }} disabled={!ok} onClick={() => (canLock() ? setStep(2) : end())}>{t('Продолжить')}</button>
    </Gate>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export function Lock() {
  const { locked, unlock, logout, wipe } = useStore();
  const [bad, setBad] = useState(false), [busy, setBusy] = useState(false), [forgot, setForgot] = useState(false), [sure, setSure] = useState(false);
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((tries.get(locked!.phone).until - Date.now()) / 1000)));
  useEffect(() => { if (!left) return; const i = setTimeout(() => setLeft(Math.max(0, Math.ceil((tries.get(locked!.phone).until - Date.now()) / 1000))), 1000); return () => clearTimeout(i); }, [left]);
  const check = async (pin: string) => {
    setBusy(true);
    const wait = await unlock(pin);
    if (wait === null) return;
    setBusy(false); setBad(true); setLeft(wait);
  };
  if (forgot) return (
    <Gate title={t('Забыли код?')}>
      <p>{t('Данные зашифрованы этим кодом, поэтому восстановить их без него нельзя, даже нам.')}</p>
      <p className="muted">{t('Можно удалить профиль и начать заново. Если есть резервная копия, загрузите её после удаления, и всё вернётся.')}</p>
      {sure ? <div className="two"><button className="btn plain" onClick={() => setSure(false)}>{t('Отмена')}</button><button className="btn red" onClick={wipe}>{t('Удалить')}</button></div>
        : <button className="btn ghost" onClick={() => setSure(true)}>{t('Удалить профиль с этого устройства')}</button>}
      <button className="textbtn" onClick={() => { setForgot(false); setSure(false); }}>{t('Назад')}</button>
    </Gate>
  );
  return (
    <Gate title={locked!.name || t('Введите код')}>
      <p className={bad || left ? 'err center' : 'center'} role="status">{busy ? t('Проверяем…') : left ? t('Слишком много ошибок. Попробуйте через {0}', clock(left)) : bad ? t('Неверный код') : t('Введите код')}</p>
      <PinPad onDone={check} off={busy || left > 0} bad={bad} />
      <div className="row"><button className="textbtn" onClick={() => setForgot(true)}>{t('Забыли код?')}</button><button className="textbtn" onClick={logout}>{t('Другой профиль')}</button></div>
    </Gate>
  );
}
