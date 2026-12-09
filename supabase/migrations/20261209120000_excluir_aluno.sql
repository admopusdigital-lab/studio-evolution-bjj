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
