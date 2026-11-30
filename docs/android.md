# App Android na Play Store

O app do aluno já funciona como app instalável pelo navegador. Para entrar na Play Store ele é **empacotado**: um arquivo Android que abre `evolutionbjj.com.br` em tela cheia, com o ícone e o nome do Studio. Nada do app é reescrito, e tudo o que é publicado no site chega ao app sem reenviar nada à loja.

Conferido em 30/11/2026. As regras do Google mudam; as fontes estão no fim.

## O que já está pronto (no site e neste repositório)

| Item | Onde | Para quê |
|---|---|---|
| Manifesto do app, ícones, service worker | `site/manifest.webmanifest`, `site/img/app/`, `site/sw.js` | O PWABuilder lê daqui o nome, as cores e os ícones |
| Página pública para excluir a conta | `https://evolutionbjj.com.br/excluir-conta` | O Google exige um link web, além do botão dentro do app |
| Política de privacidade | `https://evolutionbjj.com.br/privacidade` | Campo obrigatório da ficha |
| Arquivo de vínculo do app | `site/.well-known/assetlinks.json` | Faz o app abrir sem a barra do navegador. Fica vazio até existir a chave (passo 3) |
| Material da loja | `docs/loja-android/` | 6 capturas 1080×1920, imagem de destaque 1024×500, ícone 512×512 |

## Decisão antes de começar: tipo de conta no Google Play

| | Conta de organização (CNPJ) | Conta pessoal (CPF) |
|---|---|---|
| Exige | Número D-U-N-S da empresa (gratuito, pode levar até 30 dias) | Documento de identidade |
| Teste obrigatório | Não | 12 testadores por 14 dias seguidos, em teste fechado, antes de pedir a publicação |
| Aparece na loja | Nome da empresa | Nome da pessoa |
| iPhone depois | O mesmo D-U-N-S serve para a conta da Apple | Não ajuda |

Recomendação: se o Studio tem CNPJ, conta de organização no CNPJ do Studio, pedindo o D-U-N-S já. Sem CNPJ, conta pessoal do dono do Studio; os 12 testadores saem dos próprios alunos com Android.

A taxa de cadastro é paga uma vez, no cartão, na criação da conta.

## Passo a passo

### 1. Criar a conta no Google Play Console (você)

1. Abra <https://play.google.com/console/signup> com a conta Google que será a dona do app. Use uma conta do Studio, não a pessoal de um funcionário.
2. Escolha o tipo de conta (tabela acima), preencha os dados e pague a taxa.
3. Faça a verificação de identidade que o Google pedir. O resto só anda depois dela.

### 2. Gerar o pacote no PWABuilder (5 minutos; você ou o Cowork, prompt A)

1. Abra <https://www.pwabuilder.com> e cole **`https://evolutionbjj.com.br/entrar?app`**. Com o endereço da página inicial ele não encontra o app.
2. Clique em **Package For Stores** e, no cartão Android, em **Generate Package**.
3. Na aba **Google Play**, confira os campos:

| Campo | Valor |
|---|---|
| Package ID | `br.com.evolutionbjj.app` (não dá para trocar depois) |
| App name | `Studio Evolution BJJ` |
| Short name | `Evolution` |
| Host | `evolutionbjj.com.br` |
| Start URL | `/entrar.html?app` |
| Version / Version code | `1.0.0.0` / `1` |
| Cores (todas) | `#14110d` |
| Display mode | Standalone |
| Notification delegation | Ligado |
| Location delegation, Google Play billing, ChromeOS only, Meta Quest compatible | Desligados |
| Fallback behavior | Custom Tabs |
| Signing key | **New** |
| Key country code | `BR` |

4. Clique em **Download Package** e guarde o arquivo `.zip`.

O `.zip` traz o pacote para a loja (`.aab`), um APK de teste, a chave de assinatura (`signing.keystore` e `signing-key-info.txt`) e um `assetlinks.json`.

**A chave é um segredo.** Guarde o `.zip` inteiro em dois lugares seguros (por exemplo, o cofre de senhas e um drive do Studio). Não mande a chave nem as senhas por chat, e-mail ou WhatsApp. Sem ela não se envia atualização do pacote.

### 3. Ligar o app ao site (você manda, o Claude publica)

Mande ao Claude **só o conteúdo do arquivo `assetlinks.json`** que veio no `.zip`. Ele tem o nome do pacote e o código público da chave; é feito para ficar visível no site. Nunca mande o `signing-key-info.txt` nem o `.keystore`.

Com isso o Claude preenche `site/.well-known/assetlinks.json` e publica. A partir daí o APK de teste já abre sem a barra do navegador.

### 4. Criar o app e preencher a ficha (você ou o Cowork, prompt B)

No Play Console: **Criar app** → nome `Studio Evolution BJJ`, idioma Português (Brasil), tipo App, Gratuito. Depois preencha o que o painel listar em "Configurar o app", com os textos e as respostas das seções abaixo.

### 5. Enviar o pacote para teste

1. Em **Testar e lançar**, crie uma versão de **Teste fechado** (conta pessoal) ou de **Teste interno** (conta de organização, para conferir antes de publicar).
2. Envie o arquivo `.aab` do `.zip`. Aceite a **Assinatura de apps do Google Play** quando ele oferecer.
3. Cadastre os e-mails dos testadores e mande a eles o link de participação.

### 6. Segundo código do vínculo (você manda, o Claude publica)

Com a Assinatura de apps, a loja reassina o app com uma chave do Google. Em **Testar e lançar → Configuração → Assinatura de apps** (pode aparecer como "Integridade do app"), copie o **SHA-256 do certificado da chave de assinatura do app** e mande ao Claude. Sem esse segundo código, o app baixado da loja mostra a barra do navegador.

### 7. Publicar

- **Conta pessoal:** mantenha 12 testadores participando por 14 dias seguidos no teste fechado. Depois o painel libera o botão para pedir acesso à produção; a aprovação não é automática.
- **Conta de organização:** crie a versão de produção direto.

Na produção, escolha Brasil como país e envie para revisão.

## Ficha da loja

- **Nome do app:** `Studio Evolution BJJ`
- **Descrição curta (até 80):** `Marque sua aula, confirme a presença e estude as técnicas da sua faixa.`
- **Categoria:** Esportes
- **Site:** `https://evolutionbjj.com.br`
- **Política de privacidade:** `https://evolutionbjj.com.br/privacidade`
- **E-mail de contato:** um e-mail do Studio (fica público na loja)
- **Ícone:** `docs/loja-android/icone-512.png`
- **Imagem de destaque:** `docs/loja-android/destaque-1024x500.png`
- **Capturas de tela do telefone:** os seis arquivos `captura-*.jpg`, na ordem do número

**Descrição completa:**

```text
O app do aluno do Studio Evolution BJJ, academia de jiu-jitsu da Equipe TRUE em Sorocaba/SP.

Com ele você:
• vê a aula do dia e marca a sua vaga em um toque;
• confirma a presença com o código da aula;
• acompanha a sua faixa, os graus e quantas aulas faltam para o próximo;
• estuda os movimentos da sua faixa em vídeo, com teste no final;
• recebe os recados do professor e os avisos de aula no celular;
• consulta a mensalidade e faz pedidos da loja do Studio.

No Kids, o responsável acompanha a criança pela própria conta.

O acesso é para alunos e responsáveis: o login é criado pelo Studio na matrícula.

Ainda não treina com a gente? Agende uma aula experimental em evolutionbjj.com.br.
```

As capturas usam um aluno de exemplo (nome fictício) e imagens que já estão no site do Studio.

## Respostas dos formulários ("Conteúdo do app")

São declarações do Studio ao Google. As respostas abaixo seguem a política de privacidade publicada; confira antes de enviar.

| Formulário | Resposta |
|---|---|
| Anúncios | Não contém anúncios |
| Acesso ao app | Parte do app é restrita por login. Informe um **aluno de exemplo** criado no painel só para a revisão (e-mail e senha digitados direto no Play Console) |
| Classificação do conteúdo | Sem violência, sexo, linguagem imprópria, drogas ou jogos de azar. Não há chat nem publicação de conteúdo entre usuários |
| Público-alvo | 18 anos ou mais. Se adolescentes têm login próprio, marque também 13–15 e 16–17. Não marque abaixo de 13: no Kids a conta é do responsável |
| App de notícias, app governamental, recursos financeiros, saúde | Não |
| Exclusão de conta | O app permite criar conta: sim (criada pelo Studio). Link: `https://evolutionbjj.com.br/excluir-conta` |

**Segurança dos dados:**

- O app coleta dados: **sim**. Compartilha com terceiros: **não** (Supabase e Cloudflare são prestadores de serviço do Studio).
- Dados criptografados em trânsito: **sim**. O usuário pode pedir a exclusão: **sim**.

| Tipo de dado | Coletado | Obrigatório | Finalidade |
|---|---|---|---|
| Nome | Sim | Sim | Funcionalidade do app, gerenciamento da conta |
| E-mail | Sim | Sim | Funcionalidade do app, gerenciamento da conta |
| Telefone | Sim | Sim | Funcionalidade do app |
| IDs do usuário | Sim | Sim | Funcionalidade do app, gerenciamento da conta |
| Outras informações (data de nascimento) | Sim | Sim | Funcionalidade do app |
| Histórico de compras (mensalidades e pedidos da loja) | Sim | Sim | Funcionalidade do app |
| Fotos (foto de perfil) | Sim | Opcional | Funcionalidade do app |
| Interações com o app (presenças, aulas marcadas, vídeos e testes) | Sim | Sim | Funcionalidade do app |
| IDs do dispositivo ou outros (endereço das notificações) | Sim | Opcional | Funcionalidade do app |
| Localização, contatos, mensagens, áudio, arquivos, saúde, navegação | Não | | |

Ponto de atenção: a foto de perfil e o primeiro nome aparecem para os colegas da mesma turma. Se a revisão perguntar sobre conteúdo de usuários, a resposta é que o professor modera e pode remover qualquer foto pelo painel.

## Prompt A para o Cowork: gerar o pacote

```text
Preciso que você gere o pacote Android do app do Studio Evolution BJJ no site PWABuilder. Use o meu navegador.

REGRAS
- O arquivo baixado contém uma chave de assinatura (signing.keystore) e as senhas dela (signing-key-info.txt). Não abra, não leia e não escreva o conteúdo desses dois arquivos na conversa nem em outro arquivo.
- Não crie conta, não faça login e não pague nada. Se o site pedir qualquer uma dessas coisas, pare e me avise.
- Se algum campo ou botão estiver diferente do descrito, pare e me descreva o que viu.

PASSOS
1. Abra https://www.pwabuilder.com e, no campo de endereço do site, cole exatamente: https://evolutionbjj.com.br/entrar?app
2. Espere o relatório. O esperado é aparecer o nome "Evolution" com o ícone dourado "EVO" e nenhum item vermelho em "Action Items". Se aparecer "Missing Name" ou "did not find a manifest", pare: o endereço foi colado errado.
3. Clique em "Package For Stores" e, no cartão do Android, em "Generate Package".
4. Na aba "Google Play", preencha:
   - Package ID: br.com.evolutionbjj.app
   - App name: Studio Evolution BJJ
   - Short name: Evolution
5. Abra "All Settings" e confira, sem mudar o que já estiver igual:
   - Host: evolutionbjj.com.br
   - Start URL: /entrar.html?app
   - Version: 1.0.0.0 e Version code: 1
   - Display mode: Standalone
   - Notification delegation: ligado
   - Location delegation: desligado
   - Google Play billing: desligado
   - ChromeOS only e Meta Quest compatible: desligados
   - Fallback behavior: Custom Tabs
   - Signing key: New
   - No bloco da chave, troque o código do país (Key country code) de US para BR. Deixe os outros campos da chave como estão.
6. Clique em "Download Package" e espere o download do arquivo .zip terminar.
7. Mova o .zip para uma pasta chamada "Studio Evolution - Android" dentro de Documentos. Não descompacte em pasta sincronizada pública.
8. Abra o .zip só para listar os nomes dos arquivos, e abra somente o arquivo assetlinks.json.

NO FINAL, me diga:
- o caminho completo do .zip no computador;
- a lista de nomes de arquivos dentro dele;
- o conteúdo do assetlinks.json, copiado inteiro (ele é público);
- qualquer coisa diferente do esperado.
Não inclua nada do signing-key-info.txt nem do signing.keystore.
```

## Prompt B para o Cowork: ficha e formulários no Play Console

Use depois que a conta do Play Console estiver verificada.

```text
Preciso que você preencha a ficha do app "Studio Evolution BJJ" no Google Play Console. Use o meu navegador, onde já estou logado em https://play.google.com/console.

REGRAS
- Se aparecer login, verificação de identidade, pagamento ou contrato para aceitar, pare e me chame.
- Não envie nada para revisão e não publique nenhuma versão. Só preencha e salve.
- Onde for pedido e-mail, telefone, endereço ou login de teste, pare e me peça para digitar. Não invente esses dados.
- Os nomes dos menus podem estar um pouco diferentes. Se não achar um item, me descreva o que aparece.
- As respostas estão neste documento: https://raw.githubusercontent.com/admopusdigital-lab/studio-evolution-bjj/main/docs/android.md (seções "Ficha da loja" e "Respostas dos formulários"). Use exatamente o que está lá.

PASSOS
1. Se o app ainda não existir, clique em "Criar app": nome "Studio Evolution BJJ", idioma padrão Português (Brasil), tipo App, Gratuito. Pare antes de aceitar as declarações e me chame.
2. Baixe estas imagens para a pasta "Studio Evolution - Android" em Documentos:
   https://raw.githubusercontent.com/admopusdigital-lab/studio-evolution-bjj/main/docs/loja-android/icone-512.png
   https://raw.githubusercontent.com/admopusdigital-lab/studio-evolution-bjj/main/docs/loja-android/destaque-1024x500.png
   https://raw.githubusercontent.com/admopusdigital-lab/studio-evolution-bjj/main/docs/loja-android/captura-1-inicio.jpg
   https://raw.githubusercontent.com/admopusdigital-lab/studio-evolution-bjj/main/docs/loja-android/captura-2-presenca.jpg
   https://raw.githubusercontent.com/admopusdigital-lab/studio-evolution-bjj/main/docs/loja-android/captura-3-movimentos.jpg
   https://raw.githubusercontent.com/admopusdigital-lab/studio-evolution-bjj/main/docs/loja-android/captura-4-aula.jpg
   https://raw.githubusercontent.com/admopusdigital-lab/studio-evolution-bjj/main/docs/loja-android/captura-5-perfil.jpg
   https://raw.githubusercontent.com/admopusdigital-lab/studio-evolution-bjj/main/docs/loja-android/captura-6-avisos.jpg
3. Na ficha principal da loja, preencha nome, descrição curta e descrição completa, e envie o ícone, a imagem de destaque e as seis capturas de telefone, na ordem do número.
4. Nas configurações da loja, escolha a categoria Esportes e preencha o site. Pare e me peça o e-mail de contato.
5. Em "Conteúdo do app", preencha cada formulário com as respostas do documento: política de privacidade, anúncios, classificação do conteúdo, público-alvo, segurança dos dados e exclusão de conta. Em "Acesso ao app", pare e me peça para digitar o login de teste.
6. Salve cada seção. Não clique em enviar para revisão.

NO FINAL, me diga:
- quais seções ficaram completas e quais ficaram pendentes, e por quê;
- qualquer pergunta dos formulários que não tinha resposta no documento, com o texto exato da pergunta.
```

## Depois de publicado

- **Mudanças no app** (telas, textos, funções) continuam indo pelo site. Não precisa reenviar nada à loja.
- **Pacote novo** só quando mudar o nome, o ícone ou quando o Google subir a versão mínima do Android (costuma ser uma vez por ano, em agosto). No PWABuilder, escolha **Use mine** em Signing key, envie a mesma chave, mantenha o mesmo Package ID e aumente o Version code.
- **Se o app abrir com a barra do navegador:** o `assetlinks.json` do site está sem um dos dois códigos (passos 3 e 6) ou o Package ID não bate.

## Fontes

- Teste fechado com 12 testadores (contas pessoais): <https://support.google.com/googleplay/android-developer/answer/14151465>
- Dados exigidos para criar a conta e D-U-N-S: <https://support.google.com/googleplay/android-developer/answer/13628312>
- Exclusão de conta (botão no app e link web): <https://support.google.com/googleplay/android-developer/answer/13327111>
- Tamanhos das imagens da ficha: <https://support.google.com/googleplay/android-developer/answer/9866151>
- Versão do Android exigida (API 36 desde 31/08/2026): <https://developer.android.com/google/play/requirements/target-sdk>
- PWABuilder gera pacote com API 36 desde 07/08/2026: <https://github.com/pwa-builder/PWABuilder/issues/6159>
- Vínculo entre app e site (assetlinks): <https://developer.android.com/training/app-links/configure-assetlinks>
