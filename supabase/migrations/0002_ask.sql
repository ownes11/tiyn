-- Лимит вопросов к ИИ. Лежит в отдельной схеме, которую API Supabase наружу не отдаёт: сюда ходит только функция ask.
-- Ни почты, ни имени, ни текста вопроса здесь нет: who это необратимый отпечаток аккаунта Google.
create schema if not exists ai;

create table ai.setup (
  id     boolean primary key default true check (id),
  -- Подписывает вход и превращает аккаунт в отпечаток. Создаётся сам, знать его никому не нужно
  secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into ai.setup default values on conflict do nothing;

create table ai.questions (
  id         bigint generated always as identity primary key,
  who        text not null,
  at         timestamptz not null default now(),
  -- busy: ждём ответ, done: ответ получен и вопрос списан, off: не по теме, failed: ошибка
  state      text not null default 'busy' check (state in ('busy', 'done', 'off', 'failed')),
  tokens_in  integer,
  tokens_out integer
);
create index questions_who on ai.questions (who, at desc);
create index questions_at on ai.questions (at desc);

alter table ai.setup enable row level security;
alter table ai.questions enable row level security;
revoke all on schema ai from public;

/* Неделя начинается в понедельник в 00:00 по времени Казахстана, это UTC+5 */
create function ai.week_start() returns timestamptz language sql stable as $$
  select (date_trunc('week', (now() at time zone 'UTC') + interval '5 hours') - interval '5 hours') at time zone 'UTC'
$$;

/* Ответ, который не пришёл за 5 минут, уже не придёт: такой вопрос не списываем */
create function ai.used(p_who text) returns integer language sql stable as $$
  select count(*)::int from ai.questions
  where who = p_who and at >= ai.week_start() and (state = 'done' or (state = 'busy' and at > now() - interval '5 minutes'))
$$;

/* Занимает вопрос до обращения к ИИ, поэтому два одновременных запроса не обойдут лимит.
   p_tries ограничивает и бесплатные попытки (ошибки, вопросы не по теме), p_day защищает общий счёт. */
create function ai.take(p_who text, p_limit integer, p_tries integer, p_day integer, out id bigint, out why text)
language plpgsql as $$
begin
  perform pg_advisory_xact_lock(71001);
  delete from ai.questions q where q.at < now() - interval '60 days';
  if ai.used(p_who) >= p_limit then why := 'limit'; return; end if;
  if (select count(*) from ai.questions q where q.who = p_who and q.at >= ai.week_start()) >= p_tries then why := 'tries'; return; end if;
  if (select count(*) from ai.questions q where q.at > now() - interval '1 day') >= p_day then why := 'day'; return; end if;
  insert into ai.questions (who) values (p_who) returning questions.id into id;
end $$;
revoke all on all functions in schema ai from public;
