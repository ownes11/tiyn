-- Проверка: один пользователь не видит и не меняет данные другого.
-- Запуск на пустой локальной базе PostgreSQL: psql -v ON_ERROR_STOP=1 -f tests/rls.sql
create role anon nologin; create role authenticated nologin;
create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
\ir ../supabase/migrations/0001_init.sql
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000a';
insert into operations (id, kind, title, amount, cat, source, date, own, stmt, items, url) values ('1', 'out', 'Такси', 1500.50, 'transport', 'cash', '2026-12-25', 'refund', 'kaspi-1', '[{"name":"Поездка","sum":1500.5}]', 'https://example.kz/?s=1500.50');
insert into profiles (name, statements, removed) values ('А', '[{"id":"kaspi-1"}]', '{x}');
set app.uid = '00000000-0000-0000-0000-00000000000b';
insert into operations (id, kind, title, amount, cat, source, date) values ('1', 'out', 'Кофе', 900, 'cafe', 'cash', '2026-12-25');
do $$ declare n int; begin
  if (select count(*) from operations) <> 1 or (select title from operations) <> 'Кофе' then raise exception 'видны чужие операции'; end if;
  if (select count(*) from profiles) <> 0 then raise exception 'виден чужой профиль'; end if;
  update operations set amount = 1 where title = 'Такси'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'изменена чужая операция'; end if;
  delete from operations where title = 'Такси'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'удалена чужая операция'; end if;
  begin
    insert into operations (user_id, id, kind, title, amount, cat, source, date) values ('00000000-0000-0000-0000-00000000000a', '2', 'out', 'Подлог', 1, 'other', 'cash', '2026-12-25');
    raise exception 'удалось записать операцию другому';
  exception when insufficient_privilege then null; end;
  begin
    update operations set user_id = '00000000-0000-0000-0000-00000000000a', id = '3';
    raise exception 'удалось передать операцию другому';
  exception when insufficient_privilege then null; end;
end $$;
reset role; set role anon;
do $$ begin
  begin perform * from public.operations; raise exception 'данные видны без входа';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
\echo RLS OK
