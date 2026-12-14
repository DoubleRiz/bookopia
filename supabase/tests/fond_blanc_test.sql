-- Fond blanc : aucun thème ne colore le fond des doubles pages.
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

select is(
  (select count(*) from public.theme where palette->>'fond' <> '#FFFFFF'),
  0::bigint,
  'Chaque thème du catalogue a un fond blanc'
);

select throws_ok(
  $$ update public.theme set palette = jsonb_set(palette, '{fond}', '"#FAF7F2"')
     where id = '00000000-0000-4000-a000-000000000001' $$,
  '23514', null,
  'Un thème ne peut pas recevoir un fond coloré'
);

select * from finish();
rollback;
