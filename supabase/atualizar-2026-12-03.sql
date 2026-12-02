-- Studio Evolution BJJ · atualização do banco de 03/12/2026, em uma colada só.
-- Colar tudo no Supabase → SQL Editor → New query → Run. Pode rodar mais de uma vez.
-- Uma parte só: o ranking de frequência do app passa a mostrar todos os alunos da turma, não só os 10 primeiros.

-- ===================== 20261203120000_ranking_inteiro =====================
-- Studio Evolution BJJ · ranking de frequência inteiro no app.
-- Antes a função devolvia só os 10 primeiros da turma e a linha de quem está olhando. Agora devolve todos os alunos
-- ativos do grupo (Adulto e Feminino juntos; Kids 1 e Kids 2 juntos) que treinaram pelo menos uma vez no período.
-- O resto não muda: só o primeiro nome e a inicial do sobrenome, só para quem tem conta de aluno ou é professor.
-- Rodar no SQL Editor do Supabase (pode rodar mais de uma vez).
create or replace function public.ranking_frequencia(p_dias integer default 30, p_aluno uuid default null)
returns table (posicao integer, nome text, faixa text, graus smallint, aulas integer, eu boolean, foto text)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select a.id, a.turma from public.alunos a where a.id = privado.aluno_da_conta(p_aluno)
  ), grupo as (
    select case when (select turma from me) in ('kids1', 'kids2') then array['kids1', 'kids2']::text[] else array['adulto', 'feminino']::text[] end as g
  ), base as (
    select a.id, a.nome, a.faixa, a.graus, a.foto, count(p.id)::integer as aulas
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
  where (exists (select 1 from me) or privado.eh_professor())
  order by r.pos, r.nome;
$$;
revoke all on function public.ranking_frequencia(integer, uuid) from public, anon;
grant execute on function public.ranking_frequencia(integer, uuid) to authenticated;
