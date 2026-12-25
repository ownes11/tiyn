'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { blocks, digest, Names, nbsp } from '../../lib/ai';
import { t } from '../../lib/i18n';
import { isPreview } from '../../lib/platform';
import { Mic } from '../Mic';
import { useData, useDraft, useStore } from '../store';
import { ask, forget, retry, stop, useClaude, useTalk, type Msg } from '../talk';
import { Icon, Sheet, Top, Way } from '../ui';

const ASKS = ['На что уходит больше всего?', 'На чём я могу сэкономить?', 'Почему расходы выросли?', 'Хватит ли денег до конца месяца?', 'Можно купить телефон за 250 000 ₸?'];
const WHY: Record<string, string> = {
  usage_limit: 'Закончился лимит вашего Claude. Он обновится позже, тогда и спросите ещё раз.',
  rate_limited: 'Слишком много вопросов подряд. Подождите минуту и повторите.',
  session_expired: 'Войдите в Claude заново и обновите страницу.',
  refused: 'На такой вопрос помощник не отвечает. Спросите иначе.',
  empty_completion: 'Ответа не получилось. Задайте вопрос проще.',
};
const Orb = () => <span className="orb small"><Icon n="aiOn" s={16} /></span>;

function Answer({ m, names }: { m: Msg; names: Names }) {
  const hide = useData().profile.hideSums;
  const mask = (s: string) => (hide ? s.replace(/\d[\d\u00a0.,]*\s?(тыс\.?|млн|мың)?\s?(₸|тенге|теңге|тг)/g, '•••••\u00a0₸') : s);
  return <>{blocks(mask(nbsp(names.show(m.a)))).map((b, i) => b.kind === 'p' ? <p key={i}>{b.lines[0]}</p>
    : b.kind === 'ul' ? <ul key={i}>{b.lines.map((x, j) => <li key={j}>{x}</li>)}</ul> : <ol key={i}>{b.lines.map((x, j) => <li key={j}>{x}</li>)}</ol>)}</>;
}

export function Ai() {
  const { now, lang } = useStore();
  const data = useData(), { ops, profile } = data;
  const { list, off, names } = useTalk(), can = useClaude();
  const [text, setText, clear] = useDraft('ai', ''), [look, setLook] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null), turn = useRef<HTMLElement>(null);
  const busy = list.at(-1)?.state === 'busy', last = list.at(-1), away = can === null || (off && off !== 'not_granted');
  // Новый вопрос поднимаем наверх, чтобы ответ писался под ним на глазах
  const seen = useRef(last?.id);
  useEffect(() => { if (last && last.id !== seen.current) turn.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); seen.current = last?.id; }, [last?.id]);
  const send = (q: string) => { if (!q.trim() || busy) return; ask(q.trim(), data, now, lang); clear(); };
  const sees = useMemo(() => { if (!look) return ''; const s = digest(ops, profile, now, names); return profile.hideSums ? s.replace(/(?<![\d-])\d{3,}(?![\d-])/g, '•••') : s; }, [look, ops, profile, now, names]);

  const chat = <Way solo to="chat" icon="chat" title={t('Вопросы о тратах')} hint={t('Готовые ответы, которые приложение считает само')} />;
  const top = (
    <section className="aihero">
      <span className="orb"><Icon n="aiOn" s={30} /></span>
      <h2>{t('Спросите о своих деньгах обычными словами')}</h2>
      <p>{t('Помощник видит ваши траты, доходы, лимиты и регулярные платежи и отвечает по ним.')}</p>
    </section>
  );
  // На своём сайте Claude нет: для него нужен сервер с ключом
  if (away && !isPreview) return (
    <div className="page ai"><Top title={t('ИИ-помощник')} />
      <section className="aihero">
        <span className="orb"><Icon n="aiOn" s={30} /></span>
        <h2>{t('ИИ-помощник на этом сайте не подключён')}</h2>
        <p>{t('На готовые вопросы о тратах приложение отвечает само, по вашим операциям.')}</p>
      </section>{chat}</div>
  );
  if (!list.length && (away || off)) return (
    <div className="page ai"><Top title={t('ИИ-помощник')} />{top}
      <p className="verdict bad" role="status"><Icon n="info" s={20} /><span>{away ? t('Здесь помощник недоступен. Он работает, когда Tiyn открыт на сайте или в приложении Claude и вы вошли в свой аккаунт.') : t('Вы не разрешили Tiyn обращаться к Claude. Если передумали, обновите страницу и спросите ещё раз.')}</span></p>
      {chat}</div>
  );
  if (!ops.length) return (
    <div className="page ai"><Top title={t('ИИ-помощник')} />{top}
      <Way solo to="upload" icon="file" title={t('Сначала загрузите выписку')} hint={t('Помощник отвечает по вашим операциям, а их пока нет')} /></div>
  );
  return (
    <div className="page ai">
      <Top title={t('ИИ-помощник')} />
      {list.length > 0 ? <div className="talk">
        {list.map(m => (
          <section className="turn" key={m.id} ref={m === last ? turn : undefined}>
            <p className="ask">{m.q}</p>
            <div className="reply"><Orb /><div className="card" aria-busy={m.state === 'busy'}>
              {m.a && <Answer m={m} names={names} />}
              {m.state === 'busy' && (m.a ? <span className="dots" aria-hidden="true"><i /><i /><i /></span> : <p className="muted">{t('Думает, обычно до минуты')} <span className="dots" aria-hidden="true"><i /><i /><i /></span></p>)}
              {m.state === 'stopped' && <p className="muted">{t('Вы остановили ответ')}</p>}
              {m.cut && <p className="muted">{t('Ответ получился слишком длинным и оборвался. Спросите о чём-то одном.')}</p>}
              {m.state === 'failed' && <><p className="err">{off === 'not_granted' ? t('Вы не разрешили Tiyn обращаться к Claude. Если передумали, обновите страницу и спросите ещё раз.') : off ? t('Помощник сейчас недоступен.') : t(WHY[m.code!] ?? 'Связь прервалась. Попробуйте ещё раз.')}</p>
                {!off && m === last && !['session_expired', 'refused'].includes(m.code!) && <button className="btn plain" onClick={() => retry(m.id, data, now, lang)}>{t('Повторить')}</button>}</>}
            </div></div>
          </section>
        ))}
        {!busy && last?.state === 'done' && <p className="info"><Icon n="info" s={20} /><span>{t('Помощник может ошибиться. Важные суммы проверьте в «Операциях».')}</span></p>}
        {!busy && <button className="textbtn fresh" onClick={() => { forget(); field.current?.focus(); }}>{t('Начать заново')}</button>}
      </div> : <>{top}
        <div className="tryask" role="group" aria-label={t('Примеры вопросов')}>{ASKS.map(x => <button key={x} onClick={() => send(t(x))}>{t(x).replace(/(\d) (?=\d|₸)/g, '$1\u00a0')}</button>)}</div>
        <div className="info"><Icon n="shield" s={20} /><span>{t('Отвечает Claude, модель компании Anthropic. С вопросом туда уходит сводка: суммы, названия магазинов и ИП, лимиты и последние 150 операций. Имена людей, телефон, номера карт и файлы выписок не отправляются.')} <button className="link2 bare" onClick={() => setLook(true)}>{t('Показать, что отправится')}</button></span></div>
        {chat}</>}
      {off ? chat : <form className="composer" onSubmit={e => { e.preventDefault(); send(text); }}><div>
        <textarea ref={field} rows={1} maxLength={500} enterKeyHint="send" aria-label={t('Вопрос помощнику')} placeholder={t('Спросите о тратах')} value={text} onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} />
        <Mic onText={setText} />
        {busy ? <button type="button" className="send" onClick={stop} aria-label={t('Остановить ответ')}><Icon n="stop" s={18} /></button>
          : <button className="send" disabled={!text.trim()} aria-label={t('Отправить вопрос')}><Icon n="send" s={20} /></button>}
      </div></form>}
      <span className="sr" role="status">{busy ? t('Помощник думает') : last?.state === 'done' ? t('Ответ готов') : ''}</span>
      <Sheet open={look} onClose={() => setLook(false)} title={t('Что отправится')}><p className="muted">{t('Эта сводка уходит вместе с вопросом. [P1], [P2] стоят вместо имён, настоящие имена подставляются только на вашем экране.')}</p><pre className="sees" tabIndex={0}>{sees}</pre></Sheet>
    </div>
  );
}
