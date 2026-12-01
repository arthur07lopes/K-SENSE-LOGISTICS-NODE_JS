# K-SENSE LOGISTICS

Aplicação web educacional que demonstra, em um único sistema local, o cadastro de produtos, o controle de estoque e o registro de expedições.

> **Importante:** este projeto é demonstrativo. As empresas e marcas exibidas não são parceiras do projeto. Uma expedição confirmada atualiza apenas os dados locais: nenhum pedido é enviado a uma loja ou fabricante.

## Navegação

- [O que o sistema faz](#o-que-o-sistema-faz)
- [Requisitos](#requisitos)
- [Instalação e primeiro acesso](#instalação-e-primeiro-acesso)
- [Como testar um fluxo](#como-testar-um-fluxo)
- [Configuração](#configuração)
- [Stripe](#stripe)
- [Erros comuns](#erros-comuns)
- [API demonstrativa](#api-demonstrativa)
- [Comandos disponíveis](#comandos-disponíveis)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Acessibilidade](#acessibilidade)
- [Limites e segurança](#limites-e-segurança)
- [Solução de problemas](#solução-de-problemas)

## O que o sistema faz

O K-SENSE LOGISTICS oferece:

- cadastro e autenticação de usuários;
- cadastro, edição e consulta de produtos;
- arquivamento e exclusão permanente de produtos sem histórico associado;
- prévia de logo para marcas reconhecidas, incluindo KaBuM!, no formulário de produto;
- controle de entradas e saídas do estoque;
- cadastro demonstrativo de empresas destinatárias;
- criação, revisão e registro local de expedições somente após confirmação do pagamento Stripe;
- aba de histórico com pagamentos concluídos, pendentes e não concluídos;
- geração local de documento demonstrativo em PDF para qualquer expedição, sem depender da Stripe;
- checkout Stripe de teste para concluir expedições.

O sistema usa páginas renderizadas no servidor com EJS. Os dados ficam em arquivos SQLite no computador em que a aplicação é executada. A interface e este guia estão em português.

## Requisitos

- Node.js 22 ou superior;
- npm;
- navegador atualizado.

Confira as versões instaladas:

```sh
node --version
npm --version
```

## Instalação e primeiro acesso

### 1. Baixe o projeto

Se ainda não clonou o repositório, abra um terminal e execute:

```sh
git clone https://github.com/arthur07lopes/K-SENSE-LOGISTICS-NODE_JS.git
cd K-SENSE-LOGISTICS-NODE_JS
```

Se já clonou, apenas abra o terminal na pasta `K-SENSE-LOGISTICS-NODE_JS`.

### 2. Crie sua configuração local

O arquivo `.env` guarda chaves e configurações privadas. Ele não deve ser enviado ao GitHub. Se ainda não tiver um `.env`, crie-o a partir do exemplo.

No Windows PowerShell:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

No macOS ou Linux:

```sh
test -f .env || cp .env.example .env
```

Gere um segredo aleatório para a sessão:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Abra `.env`, cole o segredo no campo `SESSION_SECRET` e salve. Ele precisa ter pelo menos 32 caracteres. Não use o valor de exemplo nem compartilhe ou publique o `.env`.

### 3. Instale e inicie a aplicação

Use `npm ci` para instalar exatamente as dependências registradas no arquivo de lock:

```sh
npm ci
npm run dev
```

O servidor fica rodando nesse terminal. Abra [http://localhost:3000](http://localhost:3000) no navegador e crie uma conta pela tela **Cadastro**. O sistema não cria uma conta de usuário automaticamente.

Na primeira inicialização, o sistema prepara o banco SQLite, os registros demonstrativos de empresas e um produto de exemplo. Esses registros são dados fictícios para testar as telas.

Para executar os testes, abra outro terminal na pasta do projeto e rode `npm test`.

## Como testar um fluxo

1. Crie uma conta e entre no sistema.
2. Em **Produtos**, cadastre um produto ou use o produto demonstrativo.
3. Em **Estoque**, registre uma entrada para que haja unidades disponíveis.
4. Em **Expedição**, selecione produtos e uma empresa destinatária.
5. Revise os dados e selecione **Pagar e confirmar expedição**.
6. Conclua o pagamento no checkout de teste. A confirmação local depende do webhook assinado da Stripe.

O registro não transmite compras ou pedidos para as empresas exibidas.

## Configuração

As opções ficam no arquivo `.env`, que é local e não deve ser enviado ao repositório.

| Variável | Obrigatória | Padrão / finalidade |
| --- | --- | --- |
| `NODE_ENV` | Não | `development`. Use `production` somente em uma implantação devidamente configurada. |
| `PORT` | Não | `3000`, porta local do servidor. |
| `APP_BASE_URL` | Não | `http://localhost:<PORT>`. Se alterar a porta, atualize também esta URL. |
| `SESSION_SECRET` | **Sim** | Segredo aleatório com pelo menos 32 caracteres. |
| `DATABASE_STORAGE` | Não | `storage/k-sense.sqlite`, banco de dados principal. |
| `SESSION_DATABASE` | Não | `storage/sessions.sqlite`, armazenamento das sessões. |
| `STRIPE_SECRET_KEY` | Não | Chave Stripe de teste `rk_test_` (preferida) ou `sk_test_`. |
| `STRIPE_WEBHOOK_SECRET` | Não | Segredo de assinatura do webhook de teste, começando com `whsec_`. |
| `STRIPE_CURRENCY` | Não | `brl`. |

O servidor continua disponível sem Stripe para consultar produtos e o estoque. Para concluir uma expedição, o checkout e o webhook Stripe precisam estar configurados; sem pagamento confirmado, a expedição não é concluída. Enquanto o checkout estiver aberto ou um pagamento assíncrono aguardar confirmação, o estoque fica reservado. Na página de detalhes da expedição, use **Abrir ou tentar novamente o checkout** para retornar ao checkout ou tentar de novo.

## Stripe

Para experimentar o checkout, use uma [sandbox da Stripe](https://docs.stripe.com/sandboxes.md), que é um ambiente isolado de teste, e credenciais de teste dessa sandbox. Nunca coloque chaves reais de produção neste projeto. Prefira uma chave restrita de teste (`rk_test_`) com apenas as permissões necessárias para criar e consultar sessões de Checkout.

1. Configure `STRIPE_SECRET_KEY` no `.env` com a chave restrita de teste `rk_test_`. Uma chave de teste `sk_test_` também é aceita, mas concede permissões mais amplas.
2. Deixe a aplicação rodando em um terminal.
3. [Instale a Stripe CLI](https://docs.stripe.com/stripe-cli) e confirme que ela está autenticada e conectada à mesma sandbox da chave. Se necessário, execute `stripe login`.
4. Em um segundo terminal, inicie o encaminhamento local de webhooks:

   ```sh
   stripe listen --forward-to localhost:3000/webhooks/stripe
   ```

5. Copie o segredo de assinatura `whsec_` exibido pela CLI para `STRIPE_WEBHOOK_SECRET` no `.env`.
6. Reinicie a aplicação para carregar as variáveis e inicie o checkout pelo próprio sistema.

Uma expedição fica pendente enquanto o checkout aguarda pagamento. O servidor confirma a expedição apenas depois de validar a assinatura do webhook e conferir o identificador, o valor e a moeda da sessão. Se a sessão expirar ou o pagamento assíncrono falhar, a expedição é marcada como não concluída e o saldo reservado é restaurado. Consulte **Pagamentos** para acompanhar o estado local.

O retorno do navegador ao checkout **não** confirma o pagamento. Mantenha a Stripe CLI ouvindo durante os testes locais; se ela estiver parada, os eventos não chegarão ao servidor. Em um endpoint hospedado, configure os eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` e `checkout.session.expired`.

A tela de detalhes e a aba **Pagamentos** permitem baixar um PDF demonstrativo da expedição em qualquer estado de pagamento. O arquivo é montado somente com os dados locais e não consulta a Stripe; o status nele reflete o que foi registrado localmente, que pode depender do webhook para acompanhar o provedor. Esse PDF **não é uma nota fiscal, não tem validade fiscal nem substitui uma NF-e**. A emissão fiscal válida precisa ser feita pelo vendedor por um sistema fiscal autorizado.

Ao abrir **Pagamentos**, o servidor tenta reconciliar expedições pendentes com sessão Stripe vinculada. Ele consulta a Stripe e só confirma o pagamento se o valor, a moeda e o identificador corresponderem. Essa verificação ajuda a recuperar uma confirmação de pagamento perdida, mas não substitui o webhook: o webhook continua necessário para confirmação em tempo real e pagamentos assíncronos.

### Proteções do fluxo de pagamento

- A aplicação usa Checkout Sessions para pagamento único e não fixa `payment_method_types`; os métodos elegíveis são definidos pela configuração da Stripe.
- O webhook verifica a assinatura usando o corpo original da requisição. A expedição só é confirmada quando o pagamento está pago e a sessão corresponde ao registro local.
- A validação compara o identificador da sessão, o total e a moeda antes de confirmar. Eventos repetidos são deduplicados pelo ID do evento Stripe.
- Tentativas repetidas reutilizam a mesma chave de idempotência para aquela tentativa, evitando criar sessões duplicadas quando a resposta anterior da Stripe foi incerta.
- Uma falha temporária ou um pagamento assíncrono ainda em processamento mantém a expedição pendente; os detalhes permitem tentar abrir novamente o checkout sem reservar o estoque uma segunda vez.

## Erros comuns

### A página mostra “Esta página não existe” ao revisar a expedição

O formulário deve enviar `POST /shipments/preview`. Se o navegador mostrar `POST /shipments/previa`, atualize os arquivos do projeto e reinicie o servidor.

### A Stripe informa que a chave ou a permissão é inválida

Confirme que `STRIPE_SECRET_KEY` é uma chave de teste da sandbox usada pela Stripe CLI. Para uma chave `rk_test_`, confira se ela tem permissão para criar e consultar sessões do Checkout. Não use uma chave de produção: o projeto rejeita chaves `sk_live_` e `rk_live_`.

### O pagamento continua pendente

Confirme que a Stripe CLI continua rodando no segundo terminal, que `STRIPE_WEBHOOK_SECRET` contém o segredo `whsec_` dessa execução do `stripe listen` e que a aplicação foi reiniciada depois da alteração. Verifique também se os eventos listados na seção **Stripe** estão habilitados. Para um pagamento assíncrono, aguarde o evento de sucesso ou falha. Enquanto isso, o estoque fica reservado; não crie uma segunda expedição para o mesmo pagamento.

### O checkout foi fechado ou a conexão caiu

Abra os detalhes da expedição e use **Abrir ou tentar novamente o checkout**. Uma sessão ainda aberta será reutilizada; uma sessão expirada poderá gerar uma nova tentativa. Se a Stripe estiver confirmando um pagamento assíncrono, a expedição permanece pendente até chegar o evento correspondente.

### A Stripe rejeita um valor muito baixo

O checkout deste projeto exige um total mínimo de **R$ 0,50**. Confira o preço dos itens e a quantidade antes de iniciar o pagamento.

### O webhook recebe HTTP 400 ou HTTP 500

HTTP 400 indica assinatura ou conteúdo inválido: confira se o segredo `whsec_` corresponde ao `stripe listen` atualmente ativo e se o corpo da requisição está sendo encaminhado sem alteração. HTTP 500 indica falha interna durante o processamento; consulte o terminal do servidor e mantenha o listener ativo para que a Stripe possa tentar entregar o evento novamente.

Se o webhook retornar HTTP 409, a sessão não corresponde ao total, à moeda ou ao identificador registrado localmente. Consulte o terminal do servidor; não altere o status do pagamento manualmente.

### A aplicação informa que `SESSION_SECRET` é obrigatório

Gere um valor aleatório conforme as instruções de instalação, coloque-o em `SESSION_SECRET` no `.env` e reinicie o servidor. O valor precisa ter pelo menos 32 caracteres.

## API demonstrativa

Há rotas JSON locais sob `/api/v1`:

| Método | Caminho | Uso |
| --- | --- | --- |
| `GET` | `/api/v1/status` | Verificar o estado da aplicação. |
| `GET` | `/api/v1/products` | Consultar produtos ativos. |
| `GET` | `/api/v1/companies` | Consultar empresas demonstrativas ativas. |
| `POST` | `/api/v1/stock-movements` | Registrar uma entrada ou saída de estoque. |

Essas rotas são parte da aplicação demonstrativa, não uma API pública para integração comercial. Todas exigem uma sessão autenticada; requisições que alteram dados também passam pela proteção CSRF da aplicação.

## Comandos disponíveis

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento e reinicia o Node.js quando arquivos JavaScript monitorados mudam. |
| `npm start` | Inicia o servidor sem reinício automático. |
| `npm run check` | Verifica a sintaxe dos arquivos principais do servidor. |
| `npm test` | Executa os testes automatizados do projeto. |
| `npm run db:seed` | Prepara as tabelas e os registros demonstrativos. |

## Estrutura do projeto

```text
src/
  app.js                         Configuração do Express, middleware e rotas
  server.js                      Inicialização do servidor
  config/ambiente.js             Configurações de ambiente
  config/banco-de-dados.js       Conexão com o banco SQLite
  config/sessao.js               Configuração da sessão
  database/semente.js            Preparação dos dados demonstrativos
  middlewares/                   Autenticação, validação, CSRF e tratamento de erros
  modules/                       Controladores, serviços, validadores e rotas por domínio
views/                           Páginas e componentes EJS com nomes em português
public/
  assets/                        Imagens e outros recursos com nomes em português
  css/                           Estilos com nomes em português
  js/app.js                      JavaScript principal do navegador
  js/previa-expedicao.js         Interações da prévia da expedição
tests/                           Testes automatizados com nomes em português
storage/                         Bancos SQLite locais
```

Os arquivos próprios do projeto usam nomes em português; `app.js` e `server.js` foram mantidos conforme solicitado. Arquivos convencionais exigidos pelas ferramentas, como `package.json`, `.gitignore` e `README.md`, também permanecem com os nomes padrão.

## Acessibilidade

A interface oferece controles para ampliar o texto e ativar um tema de alto contraste. As preferências ficam salvas neste navegador. O site também inclui rótulos nos campos, navegação por teclado, link para pular ao conteúdo principal, anúncios de estado para leitores de tela, suporte a movimento reduzido, cores do sistema de alto contraste e texto que pode ser ampliado pelo zoom do navegador.

Para validar alterações, teste com teclado, zoom ampliado e um leitor de tela, como o NVDA no Windows. Esses recursos são uma base de acessibilidade e não representam certificação WCAG; ainda podem existir barreiras que dependam de avaliação com pessoas usuárias de tecnologias assistivas.

## Limites e segurança

- As empresas listadas são registros de demonstração; não representam parceria, autorização ou integração com serviços externos.
- A aplicação não envia pedidos às empresas. A confirmação de uma expedição atualiza apenas os dados locais.
- O servidor pode iniciar sem Stripe, mas expedições exigem checkout e webhook configurados. Este projeto aceita apenas chaves Stripe de teste (`rk_test_` ou `sk_test_`).
- O fluxo demonstrativo não implementa reembolsos, disputas/chargebacks ou conciliação contábil. Não use para cobrar pagamentos reais.
- O SQLite local é apropriado para demonstração e desenvolvimento, não para executar várias instâncias em produção.
- O uso de `sequelize.sync()` simplifica a demonstração. Uma aplicação de produção precisa de migrações e de um plano de backup.
- Não use dados pessoais ou dados reais de pagamento em testes locais.
- Antes de qualquer uso comercial, faça uma revisão de segurança e implemente, entre outros requisitos, monitoramento, logs, backups e controles de implantação adequados.

## Solução de problemas

### A porta 3000 já está em uso

Encerre o outro servidor pelo terminal em que ele foi iniciado ou escolha outra porta no `.env`. Se mudar `PORT`, mantenha `APP_BASE_URL` correspondente, por exemplo `http://localhost:3001`.

### As alterações não aparecem no navegador

Confirme que o servidor foi iniciado na pasta deste projeto. `npm start` não reinicia automaticamente: interrompa-o com `Ctrl+C` e inicie novamente, ou use `npm run dev` durante o desenvolvimento. Atualize a página depois que o servidor iniciar.

### Um logo ou uma imagem não carrega

Algumas imagens são obtidas de endereços externos. Verifique a conexão e o endereço da imagem; a indisponibilidade da origem externa não impede o uso dos demais recursos do sistema.
