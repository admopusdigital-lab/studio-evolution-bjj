-- Studio Evolution BJJ · atualização do banco de 03/12/2026, em uma colada só.
-- Colar tudo no Supabase → SQL Editor → New query → Run. Pode rodar mais de uma vez (inclusive por cima da versão anterior deste arquivo).
-- Uma parte só, o ranking de frequência do app: mostra a turma inteira e, no ano, soma as aulas de antes do app.

-- ===================== 20261203120000_ranking_inteiro_ano =====================
-- Studio Evolution BJJ · ranking de frequência do app: a turma inteira e, no ano, as aulas de antes do app.
-- 1) Antes a função devolvia só os 10 primeiros da turma e a linha de quem está olhando. Agora devolve todos os alunos
--    ativos do grupo (Adulto e Feminino juntos; Kids 1 e Kids 2 juntos) que têm pelo menos uma aula no período.
-- 2) Parâmetro novo p_antes: quando o app pede o ranking do ANO, soma as aulas de antes do app que o professor lançou
--    na ficha (alunos.aulas_antes), desde que tenham sido lançadas neste ano. No ranking do mês elas não entram.
--    As aulas de antes não têm data uma a uma: entram inteiras no ano em que foram lançadas e não passam para o ano seguinte.
-- O resto não muda: só o primeiro nome e a inicial do sobrenome, só para quem tem conta de aluno, professor ou equipe.
-- A função antiga (2 parâmetros) sai para dar lugar à nova (3); quem chama sem p_antes continua funcionando.
-- Rodar no SQL Editor do Supabase (pode rodar mais de uma vez).
do $mig$
declare
  -- quem pode ver sem ser aluno: a equipe de gestão, se o banco já tem essa função (atualização de 24/11); senão, o professor
  guarda text := case when to_regprocedure('privado.equipe()') is not null then 'privado.equipe()' else 'privado.eh_professor()' end;
begin
  drop function if exists public.ranking_frequencia(integer, uuid);
  execute format($f$
    create or replace function public.ranking_frequencia(p_dias integer default 30, p_aluno uuid default null, p_antes boolean default false)
    returns table (posicao integer, nome text, faixa text, graus smallint, aulas integer, eu boolean, foto text)
    language sql
    stable
    security definer
    set search_path = ''
    as $fn$
      with me as (
        select a.id, a.turma from public.alunos a where a.id = privado.aluno_da_conta(p_aluno)
      ), grupo as (
        select case when (select turma from me) in ('kids1', 'kids2') then array['kids1', 'kids2']::text[] else array['adulto', 'feminino']::text[] end as g
      ), base as (
        select a.id, a.nome, a.faixa, a.graus, a.foto,
          count(p.id)::integer
          + case when coalesce(p_antes, false) and a.aulas_antes > 0
                  and (a.aulas_antes_ate is null or a.aulas_antes_ate >= date_trunc('year', now() at time zone 'America/Sao_Paulo')::date)
                 then a.aulas_antes else 0 end as aulas
        from public.alunos a
        left join public.presencas p on p.aluno = a.id
          and p.data > (now() at time zone 'America/Sao_Paulo')::date - greatest(1, least(coalesce(p_dias, 30), 400))
        where a.ativo and a.turma = any ((select g from grupo)::text[])
        group by a.id
      ), r as (
        select b.*, rank() over (order by b.aulas desc)::integer as pos from base b where b.aulas > 0
      )
      select r.pos,
        split_part(trim(r.nome), ' ', 1) || coalesce(' ' || upper(left(nullif(split_part(trim(r.nome), ' ', 2), ''), 1)) || '.', ''),
        r.faixa, r.graus, r.aulas, r.id = (select id from me), r.foto
      from r
      where (exists (select 1 from me) or %s)
      order by r.pos, r.nome;
    $fn$;
  $f$, guarda);
end
$mig$;
revoke all on function public.ranking_frequencia(integer, uuid, boolean) from public, anon;
grant execute on function public.ranking_frequencia(integer, uuid, boolean) to authenticated;
