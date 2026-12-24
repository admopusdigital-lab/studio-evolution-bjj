# Operação: testes, monitoramento e cópia de segurança

Três rotinas automáticas no GitHub Actions (aba **Actions** do repositório).

## Testes (a cada push)

`.github/workflows/testes.yml` monta o site e roda `tests/fumaca.js`: abre as seis páginas públicas no celular e no
computador, faz um agendamento completo, passa por todas as abas do painel (com a chamada, a TV e o editor da grade)
e abre o app com o link do QR da TV. O banco é simulado (`tests/simulador.js`, com os alunos fictícios de
`tests/dados-de-exemplo.js`): nenhum teste toca os dados do Studio.

Para rodar na máquina: `bash scripts/montar-site.sh && node tests/fumaca.js` (precisa do Playwright com o Chromium).

Se o teste ficar vermelho, o site continua publicado (o deploy é outro fluxo), mas é sinal de que algo quebrou:
abra a execução e veja qual verificação falhou.

## Monitoramento (de hora em hora)

`.github/workflows/monitor.yml` confere se as páginas do site, o app, o painel, o login e o banco respondem. Se algo
cair, a execução fica vermelha e o GitHub manda e-mail para quem cuida do repositório (Settings → Notifications →
Actions, no perfil de quem recebe). As chamadas de hora em hora também mantêm o projeto do Supabase ativo.

## Cópia de segurança do banco (toda segunda de madrugada)

`.github/workflows/copia.yml` faz o `pg_dump` dos dados do Studio (schemas `public` e `privado`), restaura num
Postgres vazio dentro da própria execução e confere que todas as tabelas voltaram com o mesmo número de linhas.
Só depois criptografa a cópia (AES-256, com a senha do segredo `BACKUP_SENHA`) e guarda como artefato por 30 dias.

Para ligar, crie dois segredos em **Settings → Secrets and variables → Actions → New repository secret**:

1. `SUPABASE_DB_URL`: no Supabase, **Connect** (botão no topo do projeto) → **Session pooler** → copie a URI e troque
   `[YOUR-PASSWORD]` pela senha do banco. Use o *Session pooler*: a conexão direta não funciona nos servidores do GitHub.
2. `BACKUP_SENHA`: uma senha longa, guardada também fora do GitHub (sem ela a cópia não abre).

Os dois ficam só no GitHub; não mande nenhum dos dois por chat ou e-mail. Depois, em **Actions → Cópia de segurança →
Run workflow**, rode uma vez para conferir.

### Para restaurar

1. Baixe o artefato `copia-do-banco` da execução (Actions → Cópia de segurança → a execução → Artifacts).
2. Abra: `gpg --decrypt copia-AAAA-MM-DD.dump.gpg > copia.dump` (pede a `BACKUP_SENHA`).
3. Restaure num projeto do Supabase: `pg_restore --no-owner --no-privileges -d "<URI do Session pooler>" copia.dump`.

A cópia traz os dados do Studio (alunos, presenças, graduações, mensalidades, interessados e o resto). As contas de
login ficam no Supabase Auth: num projeto novo, os acessos são recriados pelo painel (Acessos).

## Câmera do tatame, fase 1 (um celular como câmera)

Piloto: só o professor assiste. Nada aparece no app dos alunos nem para a equipe.

1. **Banco.** No Supabase, SQL Editor, New query: colar `supabase/atualizar-2026-11-28.sql` inteiro e Run (pode rodar mais de uma vez). Cria a tabela `camera_links`, que só o professor lê, e a função que o app usa no piloto.
2. **Cloudflare.** Na conta onde o site está: ativar o Stream (pago), depois Stream, Live inputs, Create live input (nome: Tatame 1). Copiar os dois endereços de WebRTC: o de envio (`.../webRTC/publish`) e o de assistir (`.../webRTC/play`). O de envio é uma chave: quem tem, transmite. Não mandar por mensagem.
3. **Painel.** Em Câmeras, colar os dois endereços e salvar. Escolher as turmas com câmera.
4. **Celular que filma.** Abrir `evolutionbjj.com.br/transmitir` (ou o código que aparece no painel), entrar como professor com "Manter conectado", permitir a câmera e tocar em Ligar. Deixar deitado, no suporte e na tomada.

Como funciona: a página fica aberta com a tela acesa e transmite sozinha 5 minutos antes de cada aula das turmas com câmera, até o fim (1 hora). Sem som e sem gravação. A cada 30 segundos manda um sinal ao painel; é por ele que o painel mostra "No ar", "aguardando" ou "sem sinal" e que o botão Pausar chega ao celular.

Se algo falhar:
- **"Celular sem sinal"** no painel: a página fechou, o celular reiniciou ou ficou sem internet. Abrir a página de novo; ela volta sozinha ao modo câmera.
- **"O link de envio não foi aceito"**: endereço colado errado, ou a entrada foi apagada na Cloudflare. Colar de novo em Câmeras.
- **Imagem travando**: internet de envio fraca. A página mostra a taxa (Mbps); abaixo de 1 Mbps a imagem perde qualidade.
- **"O vídeo não passou pela rede deste lugar"**: a Cloudflare aceitou, mas a rede bloqueia transmissão ao vivo (tráfego UDP). Testar com o Wi-Fi desligado, pelo 4G; se funcionar, o bloqueio é do roteador ou do provedor da academia.
- **"A câmera não está transmitindo agora"** ao clicar em Ver ao vivo: a Cloudflare responde assim (código 409) quando ninguém está enviando. Conferir se o celular mostra "No ar".
- **Tela apaga**: tocar uma vez na tela. Em aparelho antigo, deixar a tela sempre ligada nos ajustes.

### Piloto no app (algumas pessoas assistem)

**A tela Ao vivo (desde 28/11):** o cartão "Câmera do tatame" no Início abre a tela Ao vivo, que é uma tela do app, com a barra de baixo. No ar: o vídeo com o nome da câmera, a hora, o nome de quem assiste atravessado, o tempo de aula e o aviso de privacidade. Fechada: quando a câmera abre, quanto falta e as próximas transmissões. O botão de virar a tela deita o vídeo no celular inteiro. Ainda não existem: troca entre câmeras (há uma só) e lembrete automático da transmissão.

No painel, em Câmeras, bloco "Piloto no app": escolher o aluno e clicar em Liberar no app. Só aparece na lista quem já tem acesso ao app. Vale para a conta do próprio aluno e para a do responsável dele.

Quem foi liberado vê o cartão "Câmera do tatame" no Início do app: fora do ar, com a próxima transmissão; no ar, com o botão Assistir ao vivo. O vídeo toca sem som, com o nome de quem assiste por cima. Quem não foi liberado não vê nada. Para tirar alguém, clicar em Tirar na mesma lista.

Como a regra funciona: o app não lê a tabela da câmera. Ele chama a função `camera_ao_vivo()`, que só responde para quem está na lista e só entrega o endereço de assistir enquanto a câmera está no ar (sinal do celular há menos de 90 segundos e sem pausa). O endereço de envio nunca sai por ela.

Limite do piloto: o endereço de assistir é fixo. Quem assistiu uma vez poderia guardá-lo e abrir de novo sempre que a câmera estiver no ar, mesmo depois de sair da lista. Por isso o piloto é para pessoas de confiança; para as famílias, entra o link assinado por pessoa e horário. Ao encerrar o piloto com alguém, o seguro é apagar a entrada na Cloudflare e criar outra.

Custo: a conta precisa da assinatura do Cloudflare Stream (a partir de US$ 5 por mês; um plano Pro ou Business do domínio já inclui) e paga US$ 1 a cada 1.000 minutos assistidos. Enviar o vídeo não é cobrado; transmitir sem ninguém assistindo não gera custo de entrega.

Antes de abrir para as famílias (fase seguinte): ligar "Require signed URLs" na entrada da Cloudflare e criar a função que entrega o link por pessoa, turma, aceite e horário. Hoje o endereço de assistir funciona para quem o tiver, por isso fica guardado só para o professor.

## Excluir a conta pelo app (exigência das lojas)

No Perfil do app, o aluno tem "Excluir minha conta": digita EXCLUIR e o login dele é apagado na hora. A matrícula, as presenças e os pagamentos continuam com o Studio (o cadastro só perde o vínculo com a conta). Professor e equipe não são excluídos por ali.

Para ativar: no Supabase, Edge Functions, Deploy a new function, nome `excluir-conta`, colar `supabase/functions/excluir-conta/index.ts` e, em Advanced settings, desligar Verify JWT. Enquanto a função não existir, o app avisa que a exclusão ainda não foi ativada.

A Play Store pede também um link web para o mesmo pedido: é a página `site/excluir-conta.html` (`/excluir-conta`), que explica o caminho pelo app, o pedido pelo WhatsApp para quem está sem acesso, o que é apagado e o que continua com o Studio. Se a regra da exclusão mudar, mude a página junto.

## App Android na Play Store

O passo a passo completo (conta no Google Play, pacote pelo PWABuilder, ficha da loja, formulários e prompts para o Cowork) está em `docs/android.md`; as imagens da ficha, em `docs/loja-android/`.

O arquivo `site/.well-known/assetlinks.json` liga o site ao app Android. Ele leva o nome do pacote e os códigos públicos (SHA-256) das duas chaves: a que o PWABuilder gerou e a da Assinatura de apps do Google Play. Com ele errado ou vazio, o app abre com a barra do navegador. A chave de assinatura em si (`signing.keystore` e as senhas) nunca entra neste repositório.

## Notificações push (avisos no celular do aluno)

- **Aluno:** ao abrir o app, quem ainda não tem os avisos ativos vê o pedido "Ative os avisos" ("Agora não" adia por 3 dias; o prazo é `DIAS` em `site/app-push.js`). Também dá para ativar em Perfil, engrenagem (Ajustes), "Avisos neste aparelho". No iPhone só funciona com o app na Tela de Início (Safari, Compartilhar, Adicionar à Tela de Início). "Enviar um teste" mostra o aviso chegando.
- **Professor e equipe:** no painel, Hoje, "Aviso pelo app": escolher para quem (todos ou uma turma), título e mensagem. Chega na conta do aluno e na do responsável. Para escrever com o nome de cada aluno ou para um aluno só, use a aba Avisos (abaixo).

Para ativar:
1. Banco: rodar `supabase/atualizar-2026-11-28.sql` (traz as tabelas das notificações).
2. Função: no Supabase, Edge Functions, Deploy a new function, nome `push`, colar `supabase/functions/push/index.ts`, desligar Verify JWT.

As chaves que assinam os envios são criadas pela função na primeira chamada e ficam em `push_chaves`, que ninguém lê pelo app. Não há chave para copiar nem guardar. Aparelho que não existe mais sai da lista sozinho.

## Avisos por aluno (aba Avisos do painel)

O professor (ou quem da equipe tem a área Alunos) escreve um recado para um aluno, vários, uma turma ou todos.

- **Nome de cada um:** onde o texto tiver `{nome}`, cada aluno lê o próprio primeiro nome. O botão "Inserir o primeiro nome" põe o `{nome}` onde está o cursor. A prévia mostra como chega no celular.
- **Quem recebe:** quem ativou os avisos no app recebe a notificação na hora (na conta do aluno e na do responsável). Quem não ativou vê o recado ao abrir o app, porque ele fica guardado. Aluno sem conta no app não recebe: a lista marca "Sem conta no app".
- **Ao tocar no aviso:** o app abre na tela escolhida (Início, Agendar, Movimentos ou Perfil).
- **Histórico:** os últimos envios, com quantos celulares receberam e quantos alunos já leram.
- **Atalhos:** na ficha do aluno, "Mandar aviso"; no Hoje, "Aviso para um aluno".
- **Limites:** 60 envios por hora, 200 alunos por envio, título de 60 letras e mensagem de 240. "Todos" pede confirmação.

Para ativar (as duas partes, em qualquer ordem):
1. Banco: rodar `supabase/atualizar-2026-11-29.sql` no SQL Editor. Traz de novo o que era de 28/11 e acrescenta a tabela `avisos`. Pode rodar mais de uma vez.
2. Função: no Supabase, Edge Functions, `push`, colar o `supabase/functions/push/index.ts` novo no lugar do código e clicar em Deploy (Verify JWT continua desligado).

Enquanto faltar uma das duas, a aba mostra o aviso com o link do arquivo. Com a função antiga, o envio sai igual para todos e o painel não deixa mandar texto com `{nome}`. Sem o SQL, a notificação chega, mas o recado não fica guardado no app.

O recado guardado fica em `avisos` (um por aluno, já com o nome). O aluno e o responsável só leem os próprios; marcar como lido passa por `aviso_lido`. Quantos aparelhos cada aluno tem com aviso ativo vem de `push_alcance`, que só responde à equipe.

## App do aluno: carregando, sem conexão e primeiro acesso

- **Carregando:** até os dados do aluno chegarem, o app mostra a forma dos cartões (esqueleto). Dados de exemplo só existem na demonstração (site sem o sistema ligado).
- **Sem conexão:** o app guarda no aparelho (`evo-guardado`, no armazenamento do navegador) o último estado do aluno: cadastro sem contato, presenças, graus, mensalidades e vagas marcadas. Sem sinal, abre com esses dados e a barra "Sem conexão · dados das …". Sem nada guardado, ou se o servidor falhar na primeira abertura, aparece a tela "Sem conexão com o Studio" com "Tentar de novo". Sair da conta apaga a cópia.
- **Conta sem cadastro:** a tela "Falta ligar o seu cadastro" aparece quando o e-mail do login não está em nenhum aluno. Resolve no painel, na ficha do aluno.
- **Erros:** o aluno só vê as mensagens escritas para ele (as do banco com código `P0…`, como "A turma já está cheia"). Qualquer outro erro vira uma frase simples.
- **Primeiros passos:** o cartão do Início aparece para quem ainda não tem aula registrada (nem aulas de antes do app) e some depois da primeira aula ou com os três passos feitos.
- **Ajustes:** a conta (avisos, tema, senha, privacidade, sair, excluir) fica na engrenagem do Perfil.

## Movimentos com vídeo em pé (gravado para Shorts)

- **O professor não escolhe o formato.** Cola o link do YouTube (o de Shorts também vale) e o sistema descobre sozinho se o vídeo é em pé. O formulário avisa: "em pé (Shorts): no app ele abre em tela cheia".
- **No app:** com a maioria dos vídeos em pé, a biblioteca vira uma grade de cartões em pé. A aula de vídeo em pé ocupa a tela (o topo e a barra do app saem) e o quiz fica logo abaixo. Vídeo deitado continua como antes, preso no topo da aula.
- **Como descobre:** pela capa do YouTube na proporção original (`oardefault.jpg`), que só vem em pé nos Shorts. O resultado fica guardado em cada aparelho (`evo-mov-formato`); nada vai para o banco.
- **Se um vídeo em pé aparecer deitado:** confira se ele foi publicado no YouTube como Short (até 3 minutos, em pé). Vídeo em pé que o YouTube não trata como Short pode não ter a capa em pé.

## Ranking inteiro no app e aulas de antes no ano (03/12/2026)

O ranking de frequência do Início do app mostra a lista inteira que o banco manda, sem botão de "ver mais". No período **Ano**, soma as aulas de antes do app que o professor lançou na ficha do aluno.

1. Banco: rodar `supabase/atualizar-2026-12-03.sql` no SQL Editor (pode rodar mais de uma vez, inclusive por cima de uma versão anterior do arquivo). Sem ela, o banco continua mandando só os 10 primeiros da turma e a linha de quem está olhando, e o ano conta só as presenças registradas; o app funciona dos dois jeitos.
2. Com ela, o banco manda todos os alunos ativos da turma com pelo menos uma aula no período. No ano, entram as aulas de antes do app lançadas **neste ano** (elas não têm data uma a uma, então entram inteiras no ano em que foram lançadas e não passam para o ano seguinte). No mês elas não entram.
3. O que aparece de cada aluno não muda: primeiro nome, inicial do sobrenome, faixa, foto (se tiver) e número de aulas. Adulto e Feminino formam um ranking; Kids 1 e Kids 2, outro.
4. No painel, Frequência → Ranking → "Este ano" faz a mesma conta, para o professor ver os mesmos números do app.
5. O professor não entra no ranking do app, mesmo com cadastro de aluno para marcar presença: sai quem tem a conta de professor ligada ao cadastro ou o nome dele, a mesma regra que o painel já usava.

## Kids 1 e Kids 2 nas duas turmas; excluir aluno de vez (09/12/2026)

**Kids.** No app, quem é do Kids 1 vê e marca também as aulas do Kids 2, e vice-versa (no Início, em "Marcar aula", e na Agenda). A turma do cadastro continua sendo a do aluno; o banco já aceitava a reserva em qualquer horário, então isso não precisa de atualização no banco. Na chamada do painel, quem marcou numa aula da outra turma aparece como "confirmou".

**Excluir aluno.** Na ficha do aluno, aba Dados, o professor dono vê "Excluir do sistema" (a equipe de gestão não vê). Ele pede para digitar EXCLUIR e apaga de vez:
- o cadastro e todo o histórico: presenças, reservas, mensalidades (inclusive as pagas, que somem dos números do Financeiro), cobranças, graduações, pedidos da loja, técnicas, avisos e a foto;
- o login do app, quando é só desse aluno. Se o login é de um responsável que cuida de outro aluno da família, ele fica.
Um interessado que tinha virado esse aluno só perde o vínculo. Não dá para desfazer: para só tirar das listas e guardar o histórico, continua existindo "Desativar aluno".

1. Banco: rodar `supabase/atualizar-2026-12-09.sql` no SQL Editor (pode rodar mais de uma vez). Ele traz de novo a parte de 03/12 (ranking) e acrescenta a função `excluir_aluno`. Sem ele, o botão avisa que falta a atualização e não apaga nada.

**Presença de um dia que já passou.** No painel, em Hoje, o seletor acima das aulas (setas ou calendário) abre a chamada de qualquer dia do último ano. É só marcar quem veio; a presença entra na data da aula e conta no ranking, na meta e no grau. O código e a TV são só para as aulas de hoje. O aluno não marca dia passado pelo app: o código vence no dia, e quem confirma depois é o professor.
