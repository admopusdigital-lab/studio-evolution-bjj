-- Studio Evolution BJJ · atualização do banco de 09/12/2026, em uma colada só.
-- Colar tudo no Supabase → SQL Editor → New query → Run. Pode rodar mais de uma vez.
-- Traz de novo a parte de 03/12 (quem já rodou não perde nada) e acrescenta a de hoje:
-- 1) ranking do app: a turma inteira, as aulas de antes no ano e o professor fora · 2) excluir aluno de vez

-- ===================== 20261203120000_ranking_inteiro_ano =====================
-- Studio Evolution BJJ · ranking de frequência do app: a turma inteira e, no ano, as aulas de antes do app.
-- 1) Antes a função devolvia só os 10 primeiros da turma e a linha de quem está olhando. Agora devolve todos os alunos
--    ativos do grupo (Adulto e Feminino juntos; Kids 1 e Kids 2 juntos) que têm pelo menos uma aula no período.
-- 2) Parâmetro novo p_antes: quando o app pede o ranking do ANO, soma as aulas de antes do app que o professor lançou
--    na ficha (alunos.aulas_antes), desde que tenham sido lançadas neste ano. No ranking do mês elas não entram.
--    As aulas de antes não têm data uma a uma: entram inteiras no ano em que foram lançadas e não passam para o ano seguinte.
-- 3) O professor não entra no ranking, mesmo quando tem cadastro de aluno para marcar presença (como já era no painel).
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
          -- o professor fica fora do ranking, mesmo com cadastro de aluno para marcar presença (a mesma regra do painel,
          -- P.ehProfessor): a conta de professor ligada ao cadastro, ou o nome dele (aqui só o resumo md5 do nome, sem acento e em minúsculas)
          and not exists (select 1 from public.perfis pf where pf.id = a.conta and pf.papel = 'professor')
          and md5(regexp_replace(btrim(translate(lower(a.nome), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')), '\s+', ' ', 'g')) <> 'f4f7d0d377f0a74899008807dd10608c'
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

-- ===================== 20261209120000_excluir_aluno =====================
-- Studio Evolution BJJ · excluir aluno de vez (09/12/2026).
-- O painel já tinha "Desativar aluno" (sai das listas, o histórico fica). Esta função apaga o cadastro DE VERDADE:
-- o aluno e tudo que é dele saem do banco pelas regras de cascata (presenças, reservas, mensalidades, cobranças,
-- graduações, pedidos da loja, técnicas, avisos). Um interessado que tinha virado este aluno só perde o vínculo.
-- O login do app sai junto (com o perfil, o progresso nos vídeos e os aparelhos de aviso), desde que seja só deste
-- aluno: conta de professor ou de equipe nunca, e a conta de quem é responsável por outro aluno (família) também não.
-- Travas: só o professor dono do Studio (a equipe de gestão não exclui) e a palavra EXCLUIR digitada.
-- A foto no armazenamento é apagada pelo painel (o banco não apaga arquivos).
-- Rodar no SQL Editor do Supabase (pode rodar mais de uma vez).
create or replace function public.excluir_aluno(p_aluno uuid, p_confirma text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.alunos;
  conta_apagada boolean := false;
begin
  if not privado.eh_professor() then
    raise exception 'Só o professor dono do Studio pode excluir um aluno.' using errcode = '42501';
  end if;
  if upper(btrim(coalesce(p_confirma, ''))) <> 'EXCLUIR' then
    raise exception 'Digite EXCLUIR para confirmar.' using errcode = 'P0003';
  end if;
  select * into a from public.alunos where id = p_aluno for update;
  if a.id is null then
    raise exception 'Esse aluno não existe mais (talvez já tenha sido excluído).' using errcode = 'P0002';
  end if;

  delete from public.alunos where id = a.id;

  if a.conta is not null
     and not exists (select 1 from public.alunos x where x.conta = a.conta or x.responsavel_conta = a.conta)
     and not exists (select 1 from public.perfis p where p.id = a.conta and p.papel <> 'aluno') then
    -- se o banco não deixar apagar o login aqui, o aluno sai do mesmo jeito e o login fica sem cadastro (não vê nada)
    begin
      delete from auth.users where id = a.conta;
      conta_apagada := found;
    exception when others then
      conta_apagada := false;
    end;
  end if;

  return json_build_object('ok', true, 'nome', a.nome, 'tinha_conta', a.conta is not null, 'conta_apagada', conta_apagada);
end;
$$;
revoke all on function public.excluir_aluno(uuid, text) from public, anon;
grant execute on function public.excluir_aluno(uuid, text) to authenticated;
