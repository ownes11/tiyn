'use client';
import { useStore } from '../store';
import { Icon, Way } from '../ui';
import { t } from '../../lib/i18n';

const ASKS = ['Почему расходы выросли?', 'На чём сэкономить 50 000 ₸?', 'Когда накоплю на отпуск?'];
/** Чтобы сумма не разрывалась между строками */
const solid = (s: string) => s.replace(/(\d) (?=\d|₸)/g, '$1\u00a0');
/** Макет будущего помощника: показывает, как он будет выглядеть. Ничего не отправляет и не отвечает, и прямо об этом говорит. */
export function Ai() {
  const { say } = useStore();
  const soon = () => say(t('Это макет: помощник пока не отвечает'));
  return (
    <div className="page ai">
      <h1>{t('ИИ-помощник')}<span className="mock">{t('Макет')}</span></h1>
      <section className="aihero">
        <span className="orb"><Icon n="aiOn" s={30} /></span>
        <h2>{t('Спросите о своих деньгах обычными словами')}</h2>
        <p>{t('Помощник ещё не подключён. Здесь показано, как он будет выглядеть.')}</p>
      </section>
      <section className="talk" aria-label={t('Пример разговора')}>
        <div className="row"><h2>{t('Пример разговора')}</h2><small>{t('Цифры выдуманы')}</small></div>
        <p className="ask">{solid(t('Можно купить телефон за 250 000 ₸?'))}</p>
        <div className="reply"><span className="orb small"><Icon n="aiOn" s={16} /></span>
          <div className="card"><p>{solid(t('Можно, но лучше после зарплаты 10 января. Если купить сейчас, на две недели останется 38 000 ₸.'))}</p>
            <div className="rows"><div><span className="grow">{t('Свободно сейчас')}</span><b>288 000 ₸</b></div><div><span className="grow">{t('После зарплаты')}</span><b>520 000 ₸</b></div></div></div></div>
      </section>
      <div className="tryask" role="group" aria-label={t('Примеры вопросов')}>{ASKS.map(x => <button key={x} onClick={soon}>{solid(t(x))}</button>)}</div>
      <Way solo to="chat" icon="chat" title={t('Вопросы о тратах')} hint={t('Готовые ответы по вашим операциям уже работают')} />
      <div className="composer"><button onClick={soon} aria-label={t('Написать помощнику, пока не работает')}><span className="grow">{t('Скоро здесь будет чат')}</span><Icon n="mic" s={22} /><i><Icon n="send" s={18} /></i></button></div>
    </div>
  );
}
