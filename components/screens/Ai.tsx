'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { blocks, digest, Names, nbsp } from '../../lib/ai';
import { googleButton, leave, leftNow, refresh, type Quota } from '../../lib/cloud';
import { dayMonth } from '../../lib/dates';
import { free } from '../../lib/free';
import { t } from '../../lib/i18n';
import { Mic } from '../Mic';
import { useData, useDraft, useStore } from '../store';
import { ask, forget, later, retry, stop, useMind, useSession, useTalk, type Msg } from '../talk';
import { Icon, openOps, OpRow, Sheet, Top, useMask, Way } from '../ui';

/** Это Tiyn посчитает сам */
const EASY = ['Сколько ушло на кафе в этом месяце?', 'На что уходит больше всего?', 'Самая большая трата в прошлом месяце', 'Сколько пришло в этом году?'];
/** Здесь нужно подумать, это для ИИ */
const HARD = ['На чём я могу сэкономить?', 'Почему расходы выросли?', 'Хватит ли денег до конца месяца?', 'Можно купить телефон за 250 000 ₸?'];
const WHY: Record<string, string> = {
  usage_limit: 'Закончился лимит вашего Claude. Он обновится позже, тогда и спросите ещё раз.',
  rate_limited: 'Слишком много вопросов подряд. Подождите минуту и повторите.',
  session_expired: 'Войдите в Claude заново и обновите страницу.',
  refused: 'На такой вопрос помощник не отвечает. Спросите иначе.',
  empty_completion: 'Ответа не получилось. Задайте вопрос проще.',
  none: 'На такой вопрос ответит ИИ, но на этом сайте он ещё не подключён. Пока спросите о сумме: «Сколько ушло на кафе за год?», «Сколько я перевёл маме?» или «Самая большая трата за месяц».',
  setup: 'ИИ на сервере ещё не настроен. Вопрос не списан.',
  overloaded: 'ИИ сейчас перегружен. Вопрос не списан, попробуйте через минуту.',
  network: 'Нет связи с сервером. Проверьте интернет и повторите.',
  day: 'Сегодня помощнику задали слишком много вопросов. Вопрос не списан, попробуйте завтра.',
  tries: 'На этой неделе было слишком много попыток. Попробуйте в понедельник.',
};
const FINAL = ['session_expired', 'refused', 'limit', 'tries', 'day', 'none', 'setup'];
const Orb = ({ own }: { own?: boolean }) => <span className={own ? 'orb small own' : 'orb small'}><Icon n={own ? 'keys' : 'aiOn'} s={16} /></span>;
const cap = (x: string) => t(x).replace(/(\d) (?=\d|₸)/g, '$1\u00a0');

function Answer({ m, names }: { m: Msg; names: Names }) {
  const hide = useData().profile.hideSums;
  const mask = (s: string) => (hide ? s.replace(/\d[\d\u00a0.,]*\s?(тыс\.?|млн|мың)?\s?(₸|тенге|теңге|тг)/g, '•••••\u00a0₸') : s);
  return <>{blocks(mask(nbsp(names.show(m.a)))).map((b, i) => b.kind === 'p' ? <p key={i}>{b.lines[0]}</p>
    : b.kind === 'ul' ? <ul key={i}>{b.lines.map((x, j) => <li key={j}>{x}</li>)}</ul> : <ol key={i}>{b.lines.map((x, j) => <li key={j}>{x}</li>)}</ol>)}</>;
}
/** Ответ, который посчитало само приложение */
function Own({ m, deeper }: { m: Msg; deeper?: () => void }) {
  const mask = useMask(), a = m.own!;
  return <>
    <p>{mask(a.text)}</p>
    {a.rows.length > 0 && <div className="rows">{a.rows.map((r, i) => <div key={r[0] + i}><span className="grow"><b>{r[0]}</b><small>{mask(r[1])}</small></span><b>{mask(r[2])}</b></div>)}</div>}
    {a.note && <p className="muted">{mask(a.note)}</p>}
    <div className="after">{a.open && a.rows.length > 0 && <button className="textbtn" onClick={() => openOps(a.open!)}>{t('Показать операции')}</button>}{deeper && <button className="textbtn" onClick={deeper}>{t('Спросить у ИИ')}</button>}</div>
    <small className="by">{t('Посчитал Tiyn, вопрос к ИИ не списан')}</small></>;
}
/** На чём основан ответ ИИ: операции можно открыть и проверить */
function Proof({ m }: { m: Msg }) {
  const { ops } = useData(), list = (m.ops ?? []).flatMap(id => ops.find(o => o.id === id) ?? []), mask = useMask();
  return <>
    {list.length > 0 && <div className="proof"><small>{t('Ответ опирается на эти операции')}</small>{list.map(o => <OpRow key={o.id} op={o} meta={dayMonth(o.date)} />)}</div>}
    {!!m.sums?.length && <p className="muted">{t('ИИ посчитал сам, проверьте: {0}.', mask(m.sums.slice(0, 3).map(x => Number(x).toLocaleString('ru-RU').replace(/\s/g, '\u00a0') + '\u00a0₸').join(', ')))}</p>}</>;
}
const left = (n: number, all: number) => t('Осталось {0} из {1}', n, all);
function Left({ q }: { q: Quota & { left: number } }) {
  return <div className="quota"><span aria-hidden="true">{Array.from({ length: Math.min(10, q.limit) }, (_, i) => <i key={i} className={i < q.left ? 'on' : ''}><Icon n="aiOn" s={18} /></i>)}</span>
    <span><b>{left(q.left, q.limit)}</b><small>{q.left ? t('вопросов к ИИ на этой неделе') : t('Новые вопросы {0}', dayMonth(q.next))}</small></span></div>;
}
function Login({ q, onDone }: { q: string; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null), { lang } = useStore(), [err, setErr] = useState(''), [n, setN] = useState(0);
  useEffect(() => {
    let on = true;
    setErr('');
    googleButton(box.current!, lang, document.documentElement.dataset.look === 'dark', () => on, e => { if (on) { if (e) setErr(e.code); else onDone(); } }).catch(e => on && setErr(e?.code ?? 'network'));
    return () => { on = false; };
  }, [n]);
  return <>
    <p className="ask still">{q}</p>
    <p>{t('На этот вопрос ответит ИИ. Войдите через Google, чтобы получить 3 вопроса в неделю. Всё остальное в Tiyn работает без входа.')}</p>
    <div className="gbtn" ref={box} />
    {err && <p className="err" role="alert">{err === 'network' ? t('Не получилось связаться с Google. Проверьте интернет и повторите.') : t('Войти не получилось. Попробуйте ещё раз.')} <button className="link2 bare" onClick={() => setN(n + 1)}>{t('Повторить')}</button></p>}
    <p className="muted">{t('Почту и имя сервер не сохраняет. У него остаётся только шифр аккаунта, чтобы считать вопросы.')}</p></>;
}

export function Ai() {
  const { now, lang, say } = useStore();
  const data = useData(), { ops, profile } = data;
  const { list, off, names, wait } = useTalk(), mind = useMind(), me = useSession();
  const [text, setText, clear] = useDraft('ai', ''), [look, setLook] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null), turn = useRef<HTMLElement>(null);
  const busy = list.at(-1)?.state === 'busy', last = list.at(-1), smart = !!mind && !off;
  const quota = mind === 'cloud' && me ? { ...me, left: leftNow(me, now) } : null;
  // Новый вопрос поднимаем наверх, чтобы ответ писался под ним на глазах
  const seen = useRef(last?.id);
  useEffect(() => { if (last && last.id !== seen.current) turn.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); seen.current = last?.id; }, [last?.id]);
  // Вопросы могли задать с другого устройства
  useEffect(() => { if (mind === 'cloud' && me) refresh().catch(() => {}); }, [mind, !!me]);
  const send = (q: string, deep = false) => { if (!q.trim() || busy) return; ask(q.trim(), data, now, lang, deep); clear(); };
  const sees = useMemo(() => { if (!look) return ''; const s = digest(ops, profile, now, names); return profile.hideSums ? s.replace(/(?<![\d-])\d{3,}(?![\d-])/g, '•••') : s; }, [look, ops, profile, now, names]);
  const easy = useMemo(() => (text.trim().length > 5 ? !!free(text, ops, now) : null), [text, ops, now]);

  const top = (
    <section className="aihero">
      <span className="orb"><Icon n="aiOn" s={30} /></span>
      <h2>{t('Спросите о своих деньгах обычными словами')}</h2>
      <p>{mind === null ? t('Простые вопросы о суммах Tiyn считает сам. ИИ для сложных вопросов на этом сайте ещё не подключён.') : t('Простое Tiyn считает сам и сразу. Сложное разбирает ИИ, и только по вашим данным.')}</p>
      {quota && <Left q={quota} />}
    </section>
  );
  if (!ops.length) return (
    <div className="page ai"><Top title={t('ИИ-помощник')} />{top}
      <Way solo to="upload" icon="file" title={t('Сначала загрузите выписку')} hint={t('Помощник отвечает по вашим операциям, а их пока нет')} /></div>
  );
  const why = (m: Msg) => m.code === 'limit' ? t('Вопросы на этой неделе закончились. Новые появятся {0}. Простые вопросы о суммах Tiyn считает без ограничений.', me ? dayMonth(me.next) : t('в понедельник'))
    : off === 'not_granted' ? t('Вы не разрешили Tiyn обращаться к Claude. Если передумали, обновите страницу и спросите ещё раз.') : off ? t(WHY.none) : mind === 'cloud' && m.code === 'upstream_error' ? t('ИИ не смог ответить. Вопрос не списан, попробуйте ещё раз.') : t(WHY[m.code!] ?? 'Связь прервалась. Попробуйте ещё раз.');
  return (
    <div className="page ai">
      <Top title={t('ИИ-помощник')} />
      {list.length > 0 ? <div className="talk">
        {list.map(m => (
          <section className="turn" key={m.id} ref={m === last ? turn : undefined}>
            <p className="ask">{m.q}</p>
            <div className="reply"><Orb own={!!m.own} /><div className="card" aria-busy={m.state === 'busy'}>
              {m.own ? <Own m={m} deeper={smart && !busy && m === last ? () => send(m.q, true) : undefined} /> : <>
                {m.a && <Answer m={m} names={names} />}
                {m.state === 'busy' && (m.a ? <span className="dots" aria-hidden="true"><i /><i /><i /></span> : <p className="muted">{t('Думает, обычно до минуты')} <span className="dots" aria-hidden="true"><i /><i /><i /></span></p>)}
                {m.state === 'done' && <Proof m={m} />}
                {m.off && mind === 'cloud' && <small className="by">{t('Вопрос не списан')}</small>}
                {m.state === 'stopped' && <p className="muted">{t('Вы остановили ответ')}</p>}
                {m.cut && <p className="muted">{t('Ответ получился слишком длинным и оборвался. Спросите о чём-то одном.')}</p>}
                {m.state === 'failed' && <><p className={m.code === 'limit' || m.code === 'none' ? '' : 'err'}>{why(m)}</p>
                  {!off && m === last && !FINAL.includes(m.code!) && <button className="btn plain" onClick={() => retry(m.id, data, now, lang)}>{t('Повторить')}</button>}</>}</>}
            </div></div>
          </section>
        ))}
        {!busy && last?.state === 'done' && !last.own && !last.off && <p className="info"><Icon n="info" s={20} /><span>{t('Помощник может ошибиться. Важные суммы проверьте в «Операциях».')}</span></p>}
        {!busy && <button className="textbtn fresh" onClick={() => { forget(); field.current?.focus({ preventScroll: true }); scrollTo(0, 0); }}>{t('Начать заново')}</button>}
      </div> : <>{top}
        <div className="tryask" role="group" aria-label={t('Посчитает Tiyn')}><h2>{t('Посчитает Tiyn, без ограничений')}</h2>{EASY.map(x => <button key={x} onClick={() => send(t(x))}>{cap(x)}</button>)}</div>
        {smart && <div className="tryask hard" role="group" aria-label={t('Разберёт ИИ')}><h2>{mind === 'cloud' ? t('Разберёт ИИ, 3 вопроса в неделю') : t('Разберёт ИИ')}</h2>{HARD.map(x => <button key={x} onClick={() => send(t(x), true)}><Icon n="ai" s={18} />{cap(x)}</button>)}</div>}
        {smart && <div className="info"><Icon n="shield" s={20} /><span>{t('Сложные вопросы разбирает Claude, модель компании Anthropic. С вопросом туда уходит сводка: суммы, названия магазинов и ИП, лимиты и последние 150 операций. Имена людей, телефон, номера карт и файлы выписок не отправляются.')}{mind === 'cloud' && ' ' + t('Сервер Tiyn вопросы и сводку не хранит.')} <button className="link2 bare" onClick={() => setLook(true)}>{t('Показать, что отправится')}</button></span></div>}
        {quota && <button className="textbtn fresh" onClick={() => { leave(); say(t('Вы вышли из ИИ-помощника')); }}>{t('Выйти из аккаунта помощника')}</button>}</>}
      <form className="composer" onSubmit={e => { e.preventDefault(); send(text); }}>
        {(easy !== null || (list.length > 0 && quota)) && !busy && <p className="cost">{easy === true ? t('Посчитаю сразу, без ИИ') : easy === false && quota ? (quota.left ? t('Это вопрос для ИИ. {0}', left(quota.left, quota.limit)) : t('Вопросы к ИИ закончились. Новые {0}', dayMonth(quota.next))) : easy === false ? (smart ? t('Это вопрос для ИИ') : t('Tiyn сам такое не посчитает')) : left(quota!.left, quota!.limit)}</p>}
        <div>
        <textarea ref={field} rows={1} maxLength={500} enterKeyHint="send" aria-label={t('Вопрос помощнику')} placeholder={t('Спросите о тратах')} value={text} onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} />
        <Mic onText={setText} />
        {busy ? <button type="button" className="send" onClick={stop} aria-label={t('Остановить ответ')}><Icon n="stop" s={18} /></button>
          : <button className="send" disabled={!text.trim()} aria-label={t('Отправить вопрос')}><Icon n="send" s={20} /></button>}
      </div></form>
      <span className="sr" role="status">{busy ? t('Помощник думает') : last?.state === 'done' ? t('Ответ готов') : ''}</span>
      <Sheet open={look} onClose={() => setLook(false)} title={t('Что отправится')}><p className="muted">{t('Эта сводка уходит вместе с вопросом. [P1], [P2] стоят вместо имён, настоящие имена подставляются только на вашем экране.')}</p><pre className="sees" tabIndex={0}>{sees}</pre></Sheet>
      <Sheet open={wait !== null} onClose={later} title={t('Вход для ИИ')}>{wait !== null && <Login q={wait} onDone={() => ask(wait, data, now, lang, true)} />}</Sheet>
    </div>
  );
}
