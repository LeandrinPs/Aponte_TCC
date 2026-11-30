# Comunidade, usabilidade, acessibilidade e recursos geográficos

Implementação sobre `master` em `9ad4a1e` (30/11/2026), preservando o trabalho
anterior, incluindo ilustrações, ausência de fotografias, cor do painel e a
verificação de `marcadorCadastro` antes de atribuir `position`.

## Funcionalidades

### Cardápios e moderação

`/admin/cardapios` contém somente seleção de estabelecimento e manutenção de
itens. O modal tem nome, descrição e preço, com labels, validação, salvar e
cancelar. Aceita vírgula decimal e envia uma representação decimal textual ao
`BigDecimal` existente. Não há novos campos em `Cardapio`. Exclusões usam
confirmação e a janela de desfazer de sete segundos já existente.

`/admin/avaliacoes` é independente e mantém a moderação. A página de
estabelecimentos oferece links para as duas áreas, sem formulário misto.
Cadastros próprios e referências Google são suportados. Um link de sugestão de
cardápio Google pode abrir o gerenciamento pelo Place ID; somente o cadastro
manual de um item pelo administrador utiliza o mecanismo existente para criar a
referência interna necessária. Aprovar a sugestão não cria essa referência.

Na aba pública Cardápio: contagem, nome, descrição, preço em reais, aviso sobre
possíveis alterações e ação de sugestão contextual. Ausência de itens e falha de
comunicação são estados distintos. A falha ao carregar o cardápio não impede as
avaliações. A área e o link externo já existente de cardápio oficial permanecem.

### Sugestões

São aceitos exatamente quatro tipos: novo estabelecimento, atualização de
estabelecimento, novo cardápio e atualização de cardápio. Estados: pendente,
aprovada e recusada. A descrição é textual; não há editor de cardápio, chat,
e-mail ou aplicação automática de dados.

O formulário público está em `/sugestoes.html`, acessível pelo rodapé e pelas
abas Sobre e Cardápio. O perfil possui **Minhas sugestões**; o menu administrativo
possui **Sugestões**, com filtro simples de estado, autor, descrição, datas,
resposta opcional e decisão. Uma sugestão analisada não recebe outra decisão.

A autoria vem exclusivamente da sessão. Usuários consultam somente seus envios;
um ID pertencente a outro usuário retorna 404. Administradores consultam todos e
registram decisões. Senhas, hashes e e-mails não fazem parte do DTO de sugestões.
O visitante recebe orientação para entrar. A referência selecionada é preservada
no retorno ao formulário após o login, com destino restrito à página local.

Para um novo local, nome/endereço são informados pelo usuário. Para locais próprios
existentes, é usada a associação ao registro; para Google, somente o Place ID é
mantido como referência estruturada. Nome/endereço transitórios do Places não são
copiados para a entidade. O texto da contribuição é o conteúdo informado pelo
usuário, sujeito à análise administrativa.

### Acessibilidade e Sobre

O botão circular compartilhado nas páginas públicas oferece três controles
independentes: aumentar texto moderadamente, alto contraste e destacar links.
**Restaurar padrão** desativa os três. Preferências booleanas são salvas em
`localStorage`; falhas de armazenamento não impedem o uso dos controles.

O menu usa botão com `aria-expanded`/`aria-controls`, opções com `aria-pressed`,
foco visível, navegação por Tab e fechamento por Escape com retorno do foco. A
posição se adapta à rolagem móvel para liberar a faixa de atribuição do mapa.
Alto contraste atua nos componentes do Aponte, sem filtros sobre mapa, fotos ou
marcas. Não se afirma conformidade integral com WCAG ou outras normas.

A aba Sobre apresenta descrição fornecida (ou mensagem de ausência), categoria,
tags reconhecidas, origem e sugestão de alteração. Não inventa descrições Google,
nem acrescenta atributos persistentes. A página institucional `sobre.html` não
foi alterada.

### Rotas

O módulo utiliza `google.maps.importLibrary("routes")` e
`Route.computeRoutes()`, conforme a documentação oficial consultada em 30/11/2026.
Solicita apenas caminho, distância, duração e avisos. Desenha polilinhas retornadas
pela API e enquadra o trajeto; preserva os marcadores e filtros.

Carro é o padrão; há também caminhada e bicicleta. Consultas ocorrem por clique
em Rotas/Calcular ou mudança explícita do meio de transporte com a seção ativa.
Não há rastreamento, recálculo por movimento/zoom, trânsito avançado ou múltiplas
paradas. Uma posição recente é reutilizada somente com permissão de geolocalização
concedida. Ela e o trajeto ficam apenas em memória, sem persistência.

Cancelar, fechar o painel ou selecionar outro local remove as linhas e invalida
respostas antigas. Chamadas duplicadas enquanto a mesma solicitação está pendente
são ignoradas. Ausência de coordenadas, localização negada/indisponível, serviço
indisponível, cotas, ausência de trajeto e conexão têm mensagens sem inventar
métricas. O link para o Google Maps continua disponível, com transporte e Place ID.
Avisos retornados pela API são exibidos junto ao resumo.

Fontes oficiais:

- [Routes Library: visão geral](https://developers.google.com/maps/documentation/javascript/routes/overview)
- [Calcular e desenhar uma rota](https://developers.google.com/maps/documentation/javascript/routes/get-a-route)
- [Referência Route e campos](https://developers.google.com/maps/documentation/javascript/reference/route)

### Endereço por seleção no mapa

Somente um clique explícito inicia o `Geocoder` da Maps JavaScript API. Coordenadas
continuam sendo atualizadas imediatamente; não há consulta ao abrir um cadastro,
mover/alterar o zoom ou editar campos. Componentes brasileiros são reconhecidos,
com CEP numérico, UF e ausência explícita de dados incompletos. Respostas não são
combinadas para inventar um endereço.

**Decisão de armazenamento:** os componentes retornados pelo Google preenchem uma
prévia temporária, somente leitura, sem `name` no formulário, sem inclusão no DTO,
banco ou armazenamento do navegador. A confirmação do administrador não é tratada
como autorização contratual para armazenar conteúdo Google permanentemente.

Quando há CEP, **Preencher pelo ViaCEP** obtém os dados dessa fonte independente
para os campos persistentes. Campos já preenchidos só são substituídos após ação
confirmada; o número é preservado e deve ser informado pelo administrador. Também
permanece possível digitar um endereço próprio, obtido independentemente. Assim,
não se entrega cópia permanente automática de endereços/números Google. Caso um
contrato específico permita outro uso, essa permissão exige avaliação antes de
alterar o fluxo; esta implementação não presume tal permissão.

Uma revisão compartilhada entre mapa, CEP e edição manual descarta respostas
antigas; consultas ViaCEP anteriores são abortadas. Seleções consecutivas e
alterações manuais não são sobrescritas por respostas atrasadas. Se qualquer API
falhar, o cadastro manual e as coordenadas continuam utilizáveis.

Fontes oficiais:

- [Geocoding Service no JavaScript](https://developers.google.com/maps/documentation/javascript/geocoding)
- [Políticas de uso e armazenamento](https://developers.google.com/maps/documentation/geocoding/policies)
- [Termos específicos do Google Maps Platform](https://cloud.google.com/maps-platform/terms/maps-service-terms)

## Estrutura persistente e exclusões

A única entidade nova é `Sugestao` (`sugestoes`). Os dois enums não são entidades.
Campos: ID, usuário opcional, tipo, referência opcional a local próprio ou Place
ID, nome/endereço para novo local, descrição, estado, resposta e datas. Há índices
por usuário/data e estado/data. Limites: nome 100, endereço 300, descrição 2.000,
resposta 500 e Place ID 255 caracteres.

As associações opcionais não têm cascade de exclusão. Na exclusão administrativa
de um usuário, a autoria de suas sugestões é desvinculada dentro da mesma
transação; o histórico permanece com “Conta excluída”. Ao excluir um local próprio,
as sugestões são desvinculadas e permanecem no histórico. As regras anteriores
para favoritos, avaliações e cardápios continuam valendo: vínculos que já impediam
a exclusão de um local continuam impedindo. Dados de outras contas são preservados.

[MIGRACAO_SUGESTOES.sql](MIGRACAO_SUGESTOES.sql) contém somente a criação aditiva da
nova tabela, para revisão/execução manual se necessária no MySQL. Não foi executado
contra o banco do desenvolvedor. Nenhuma tabela existente foi alterada ou excluída.
A definição JPA também permite que o processo de schema já adotado pelo projeto
crie a estrutura; não houve alteração de `ddl-auto` ou outro parâmetro.

## Endpoints e permissões

| Método e caminho | Permissão | Função |
| --- | --- | --- |
| `GET /sugestoes.html` | Público | Formulário/orientação para login |
| `GET /admin/sugestoes` | ADMIN | Página de análise |
| `POST /api/me/sugestoes` | USER + CSRF | Enviar com autoria da sessão |
| `GET /api/me/sugestoes` | USER | Listar próprios envios |
| `GET /api/me/sugestoes/{id}` | USER autor | Consultar envio próprio |
| `GET /api/admin/sugestoes?status=...` | ADMIN | Listar/analisar por estado |
| `PUT /api/admin/sugestoes/{id}` | ADMIN + CSRF | Aprovar/recusar e responder |

O único ajuste na cadeia de segurança permite a página pública de orientação
`/sugestoes.html`. As regras existentes de `/api/me/**` e `/api/admin/**` protegem
os novos endpoints; o Service também valida identidade/permissões. CSRF e os
fluxos de autenticação convencional/Google permanecem ativos. Endpoints de
cardápios, avaliações e favoritos foram reutilizados.

## Como demonstrar manualmente

1. Entrar como administrador, abrir Cardápios, escolher um local e adicionar/editar
   um item usando preço como `39,90`. Excluir e testar Desfazer antes de sete segundos.
   Abrir Avaliações e conferir a separação das duas áreas.
2. Como usuário, abrir um local no mapa. Na aba Cardápio, conferir itens ou o estado
   indisponível. Usar Sugerir cardápio/atualização e conferir a referência preenchida.
   Na aba Sobre, usar Sugerir alteração. Pelo rodapé, sugerir um novo estabelecimento.
3. Abrir Perfil → Minhas sugestões. Como administrador, aprovar uma e recusar outra,
   com resposta opcional. Voltar ao perfil e conferir os estados; verificar que o
   cadastro/cardápio não mudou por causa da aprovação.
4. Abrir o botão de acessibilidade por teclado, ativar cada preferência, recarregar,
   navegar e restaurar. Testar Escape e uma tela estreita.
5. No mapa, usar Rotas, permitir localização e alternar entre carro, caminhada e
   bicicleta. Conferir resumo, avisos, limpar e a alternativa Google Maps.
6. No cadastro administrativo, selecionar um ponto. Conferir a sugestão temporária
   e testar ViaCEP/edição manual. Fazer duas seleções rápidas e conferir que a última
   prevalece. Abrir um registro existente e confirmar que não há consulta automática.

## O que verificar manualmente no Google Cloud

Sem alterar arquivos ou credenciais nesta entrega, o desenvolvedor deve verificar
Maps JavaScript API, Routes API e Geocoding API no projeto correto, restrições da
chave e referenciadores HTTP da aplicação, permissões de API, cotas, faturamento e
termos aplicáveis. Geolocalização depende de permissão do navegador e contexto
seguro (HTTPS ou localhost). A versão carregada do SDK deve oferecer a biblioteca
`routes`; se não oferecer, a alternativa externa permanece. Map ID e estilo do
mapa-base ficam sob manutenção manual, conforme solicitado.

## Testes executados e resultados

Ambiente: JDK 21.0.2, Maven 3.9.9, Node 24 e Playwright 1.62.1 com Chromium
headless. Todos os resultados abaixo correspondem às execuções concluídas nesta
entrega, após os ajustes relevantes.

| Execução | Resultado final |
| --- | --- |
| `mvn test` | **67 testes Java aprovados**: 57 existentes e 10 de sugestões |
| `node --test tests/frontend/*.test.cjs` | **7 aprovados**: 5 de exploração e 2 de componentes de endereço |
| `mvn -Dtest=ComunidadeNavegadorIT test` | Aprovado; fluxo completo das funcionalidades novas |
| `mvn -Dtest=ImagensNavegadorIT test` | Aprovado; fotografias/ilustrações, cadastro sem foto e integridade dos vínculos |
| `mvn -Dtest=RegressoesNavegadorIT test` | Aprovado; **5 roteiros anteriores**: fluxo, modernização, mapa simulado, exploração e desfazer |
| `mvn -DskipTests package` | Compilação e empacotamento aprovados |
| Sintaxe dos JavaScript alterados e `git diff --check` | Aprovados |
| Comparação byte a byte de `application.properties`, `painel.css` e perfil de testes existente | Idênticos à base |

Os três runners de navegador são executados separadamente para manter seus
contextos de teste isolados. Utilizam o perfil H2 já existente, porta aleatória,
contas fictícias e uploads temporários. `configuracao.cjs` é exclusivamente um
auxiliar dos testes antigos: recebe argumentos do runner e mantém compatibilidade
com a invocação anterior. Não escreve em `process.env` nem altera configurações da
aplicação. Node/Playwright e Chromium devem estar instalados; os runners usam
`/usr/bin/chromium`. As dependências dos roteiros estão no `package.json` existente
em `tests/browser/`.

Cobertura observada:

- Quatro tipos de sugestão; autor da sessão; visitante/admin impedidos de enviar;
  CSRF; limites e referências inválidas; consulta privada; análise, resposta,
  filtro, persistência e impossibilidade de aplicação automática/reanálise.
- Exclusão de usuário/local com sugestões: histórico preservado e associação
  removida; favorito existente continua impedindo a exclusão do local.
- Seleção, cadastro, edição, cancelamento, preço inválido, exclusão e desfazer de
  itens; manutenção manual de referência Google; cardápio público e falha de
  comunicação distinta da ausência de itens.
- Descrição/categorias/origem nas abas Sobre próprias e Google; ações de sugestão
  com referência preenchida e retorno após login; acompanhamento no perfil.
- Três preferências de acessibilidade isoladas e combinadas, persistência,
  restauração, teclado e faixa de atribuição livre durante a rolagem móvel.
- Rotas próprias/Google, três transportes, distância/duração/avisos, limpar,
  substituição e descarte de resposta antiga; duplicação pendente bloqueada;
  localização negada, ausência de coordenadas/trajeto, serviço, cota e conexão.
- Geocodificação somente por clique, UF/CEP, ausência de número, dados próprios
  preservados, ViaCEP, resposta antiga, seleção consecutiva e edição manual.
  Foi reproduzida a inicialização atrasada do marcador sem o erro de `position`.
- Regressões de cadastro/login, OAuth2 nos testes existentes, perfil, favoritos,
  avaliações CRUD/moderação, fotos/galerias, exclusões, categorias/filtros e pinos.
- Telas novas em 1440, 768 e 390 px, incluindo as preferências ativas; ausência de
  overflow horizontal e de erros JavaScript nas execuções finais.

Os testes detectaram e permitiram corrigir o estado JPA após a desvinculação das
sugestões, a posição móvel do botão de acessibilidade e o fechamento simultâneo de
avisos Bootstrap. Nas execuções finais listadas, não restaram falhas.

**Limitações verificáveis:** o Google Maps/Places/Routes/Geocoding é substituído
explicitamente por fixtures nos testes de contrato; GPS e a resposta HTTP do
ViaCEP também são controlados. Nenhuma rota real ou resposta real de geocodificação
foi alegada como validada. O fluxo externo de login Google não foi realizado com
uma conta real; a suíte OAuth2 existente passou. Serviços Spring, sessão, CSRF,
autorização, persistência H2 e uploads/exclusão física foram exercitados de fato.
O MySQL do desenvolvedor não foi acessado ou modificado.

Resultados JSON e capturas são gerados em `tests/browser/artifacts/` (ignorados
pelo Git). Logs dos navegadores ficam em `target/comunidade-browser.log`,
`target/ilustrativas-browser.log` e `target/regressao-*.log`. Não há novas
dependências de produção.

## Verificação de configuração

**`src/main/resources/application.properties` permaneceu exatamente igual ao
estado inicial.** Comparação byte a byte com a base e SHA-256:

```text
1e3a168ce09016f22699f05f0b622c537310bc13b430d1ad750d92f9693c7671
```

Nenhum `application-*.properties` foi criado ou alterado. Credenciais, variáveis
de ambiente, Map ID, cores/estilos do mapa-base e configurações das APIs não foram
modificados. As configurações auxiliares de Maven e JDK estão fora do projeto e
não são configurações da aplicação.

## Arquivos criados

- [docs/COMUNIDADE_USABILIDADE.md](../docs/COMUNIDADE_USABILIDADE.md)
- [docs/MIGRACAO_SUGESTOES.sql](../docs/MIGRACAO_SUGESTOES.sql)
- [src/main/java/com/aponte/Controller/SugestaoController.java](../src/main/java/com/aponte/Controller/SugestaoController.java)
- [src/main/java/com/aponte/DTO/SugestaoAnaliseDTO.java](../src/main/java/com/aponte/DTO/SugestaoAnaliseDTO.java)
- [src/main/java/com/aponte/DTO/SugestaoDTO.java](../src/main/java/com/aponte/DTO/SugestaoDTO.java)
- [src/main/java/com/aponte/DTO/SugestaoEnvioDTO.java](../src/main/java/com/aponte/DTO/SugestaoEnvioDTO.java)
- [src/main/java/com/aponte/Entity/StatusSugestao.java](../src/main/java/com/aponte/Entity/StatusSugestao.java)
- [src/main/java/com/aponte/Entity/Sugestao.java](../src/main/java/com/aponte/Entity/Sugestao.java)
- [src/main/java/com/aponte/Entity/TipoSugestao.java](../src/main/java/com/aponte/Entity/TipoSugestao.java)
- [src/main/java/com/aponte/Repository/SugestaoRepository.java](../src/main/java/com/aponte/Repository/SugestaoRepository.java)
- [src/main/java/com/aponte/Service/SugestaoService.java](../src/main/java/com/aponte/Service/SugestaoService.java)
- [src/main/resources/static/css/acessibilidade.css](../src/main/resources/static/css/acessibilidade.css)
- [src/main/resources/static/js/acessibilidade.js](../src/main/resources/static/js/acessibilidade.js)
- [src/main/resources/static/js/admin-avaliacoes.js](../src/main/resources/static/js/admin-avaliacoes.js)
- [src/main/resources/static/js/admin-cardapios.js](../src/main/resources/static/js/admin-cardapios.js)
- [src/main/resources/static/js/admin-geocodificacao.js](../src/main/resources/static/js/admin-geocodificacao.js)
- [src/main/resources/static/js/admin-lugares.js](../src/main/resources/static/js/admin-lugares.js)
- [src/main/resources/static/js/admin-sugestoes.js](../src/main/resources/static/js/admin-sugestoes.js)
- [src/main/resources/static/js/comunidade-painel.js](../src/main/resources/static/js/comunidade-painel.js)
- [src/main/resources/static/js/endereco-utils.js](../src/main/resources/static/js/endereco-utils.js)
- [src/main/resources/static/js/minhas-sugestoes.js](../src/main/resources/static/js/minhas-sugestoes.js)
- [src/main/resources/static/js/rotas.js](../src/main/resources/static/js/rotas.js)
- [src/main/resources/static/js/sugestoes-ui.js](../src/main/resources/static/js/sugestoes-ui.js)
- [src/main/resources/static/js/sugestoes.js](../src/main/resources/static/js/sugestoes.js)
- [src/main/resources/templates/admin/avaliacoes.html](../src/main/resources/templates/admin/avaliacoes.html)
- [src/main/resources/templates/admin/cardapios.html](../src/main/resources/templates/admin/cardapios.html)
- [src/main/resources/templates/admin/sugestoes.html](../src/main/resources/templates/admin/sugestoes.html)
- [src/main/resources/templates/sugestoes.html](../src/main/resources/templates/sugestoes.html)
- [src/test/java/com/aponte/ComunidadeNavegadorIT.java](../src/test/java/com/aponte/ComunidadeNavegadorIT.java)
- [src/test/java/com/aponte/RegressoesNavegadorIT.java](../src/test/java/com/aponte/RegressoesNavegadorIT.java)
- [src/test/java/com/aponte/SugestoesIntegrationTest.java](../src/test/java/com/aponte/SugestoesIntegrationTest.java)
- [tests/browser/comunidade.cjs](../tests/browser/comunidade.cjs)
- [tests/browser/configuracao.cjs](../tests/browser/configuracao.cjs)
- [tests/browser/sdk-comunidade.cjs](../tests/browser/sdk-comunidade.cjs)
- [tests/frontend/endereco.test.cjs](../tests/frontend/endereco.test.cjs)

## Arquivos modificados

- [src/main/java/com/aponte/Config/SegurancaConfig.java](../src/main/java/com/aponte/Config/SegurancaConfig.java)
- [src/main/java/com/aponte/Controller/PaginasController.java](../src/main/java/com/aponte/Controller/PaginasController.java)
- [src/main/java/com/aponte/Service/EstabelecimentosService.java](../src/main/java/com/aponte/Service/EstabelecimentosService.java)
- [src/main/java/com/aponte/Service/UsuarioService.java](../src/main/java/com/aponte/Service/UsuarioService.java)
- [src/main/resources/static/css/admin.css](../src/main/resources/static/css/admin.css)
- [src/main/resources/static/css/integracao.css](../src/main/resources/static/css/integracao.css)
- [src/main/resources/static/js/admin-avisos.js](../src/main/resources/static/js/admin-avisos.js)
- [src/main/resources/static/js/admin-form.js](../src/main/resources/static/js/admin-form.js)
- [src/main/resources/static/js/admin.js](../src/main/resources/static/js/admin.js)
- [src/main/resources/static/js/app.js](../src/main/resources/static/js/app.js)
- [src/main/resources/static/js/cep.js](../src/main/resources/static/js/cep.js)
- [src/main/resources/static/js/map.js](../src/main/resources/static/js/map.js)
- [src/main/resources/static/js/perfil.js](../src/main/resources/static/js/perfil.js)
- [src/main/resources/templates/admin/estabelecimentos.html](../src/main/resources/templates/admin/estabelecimentos.html)
- [src/main/resources/templates/admin/formulario.html](../src/main/resources/templates/admin/formulario.html)
- [src/main/resources/templates/fragmentos.html](../src/main/resources/templates/fragmentos.html)
- [src/main/resources/templates/map.html](../src/main/resources/templates/map.html)
- [src/main/resources/templates/perfil.html](../src/main/resources/templates/perfil.html)
- [tests/browser/apoio.cjs](../tests/browser/apoio.cjs)
- [tests/browser/fluxo.cjs](../tests/browser/fluxo.cjs)
- [tests/browser/mapa-simulado.cjs](../tests/browser/mapa-simulado.cjs)
- [tests/browser/modernizacao.cjs](../tests/browser/modernizacao.cjs)
