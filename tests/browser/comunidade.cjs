// Spring/segurança/H2 reais; apenas Google, GPS e ViaCEP usam fixtures explícitas.
const { chromium, expect } = require("playwright/test");
const fs = require("node:fs"),
  path = require("node:path"),
  base = process.argv[2];
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base || ""))
  throw new Error("Execute pelo ComunidadeNavegadorIT com H2 isolado.");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox"],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    permissions: ["geolocation"],
    geolocation: { latitude: -20.2839, longitude: -50.2464 },
  });
  await require("./sdk-comunidade.cjs")(context);
  await context.route("https://viacep.com.br/**", (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        cep: "15685-000",
        logradouro: "Rua fornecida pelo ViaCEP",
        bairro: "Centro postal",
        localidade: "Ouroeste",
        uf: "SP",
      }),
    }),
  );
  const page = await context.newPage(),
    erros = [],
    verificacoes = [];
  let confirmar = true;
  page.on("pageerror", (e) => {
    erros.push({
      pagina: new URL(page.url()).pathname,
      mensagem: e.message,
      stack: e.stack,
    });
    console.log("ERRO_JS", e.stack);
  });
  page.on("dialog", (d) => (confirmar ? d.accept() : d.dismiss()));
  const registrar = (...itens) => {
    verificacoes.push(...itens);
    console.log("PASS: " + itens.join("; "));
  };
  const art = path.join(__dirname, "artifacts");
  fs.mkdirSync(art, { recursive: true });
  const ir = async (p) => {
    await page.goto(base + p, { waitUntil: "domcontentloaded" });
    if (p.startsWith("/map.html")) await page.evaluate(() => initMap());
  };
  const api = (url, method = "GET", body) =>
    page.evaluate(
      async (a) =>
        Aponte.api(a.url, {
          method: a.method,
          ...(a.body ? { body: a.body } : {}),
        }),
      { url, method, body },
    );
  const login = async (nome, senha = "SenhaComunidade123!") => {
    await ir("/entra.html");
    await page.locator("#email").fill(nome);
    await page.locator("#password").fill(senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.waitForURL((u) => u.pathname !== "/entra.html");
  };
  const proprio = (nome) =>
    api("/api/admin/estabelecimentos", "POST", {
      nome,
      descricao: "Descrição própria para a comunidade",
      rua: "Rua própria",
      numero: "12",
      bairro: "Centro",
      cidade: "Ouroeste",
      estado: "SP",
      cep: "15685000",
      latitude: "-20.2839",
      longitude: "-50.2464",
      categoria: "pizzarias",
      tags: ["italiana"],
      icone: "auto",
    });
  const escolher = async (id) => {
    await page.locator("#estabelecimento-selecionado").selectOption(String(id));
    await expect(page.locator("#quantidade-itens")).toContainText("cadastrado");
  };
  const enviarSugestao = async (descricao) => {
    await expect(page.locator("#sugestao-form")).toBeVisible();
    await page.locator("#sugestao-descricao").fill(descricao);
    await page
      .getByRole("button", { name: "Enviar sugestão", exact: true })
      .click();
    await expect(page.locator("#sugestao-status")).toContainText(
      "Sugestão enviada",
    );
  };
  const abrirMapa = async (id) =>
    ir("/map.html?" + (typeof id === "number" ? "id=" + id : "placeId=" + id));
  const linhas = () =>
    page.evaluate(() => __linhasRotas.filter((l) => l.map).length);
  try {
    await login("admin:comunidade-teste");
    const e = await proprio("Restaurante Comunidade"),
      vazio = await proprio("Local sem cardápio"),
      removivel = await proprio("Cadastro para desvincular");
    await ir("/admin/cardapios");
    await escolher(e.id);
    await expect(page.locator("#admin-avaliacoes")).toHaveCount(0);
    await expect(page.locator("#tabela-usuarios")).toHaveCount(0);
    await page.locator("#novo-item").click();
    await page.locator("#item-nome").fill("Pizza da comunidade");
    await page.locator("#item-descricao").fill("Molho, queijo e manjericão.");
    await page.locator("#item-preco").fill("-1");
    expect(
      await page.locator("#item-preco").evaluate((n) => n.checkValidity()),
    ).toBe(false);
    await page.locator("#item-preco").fill("39,90");
    await page
      .getByRole("button", { name: "Salvar item", exact: true })
      .click();
    await expect(page.locator("#item-modal")).toBeHidden();
    await expect(page.locator("#admin-cardapios")).toContainText(/39,90/);
    await page.getByRole("button", { name: "Editar item" }).click();
    await page.locator("#item-preco").fill("41,50");
    await page
      .getByRole("button", { name: "Salvar item", exact: true })
      .click();
    await expect(page.locator("#admin-cardapios")).toContainText("41,50");
    await page.getByRole("button", { name: "Editar item" }).click();
    await page.locator("#item-nome").fill("Não salvar");
    await page.getByRole("button", { name: "Cancelar", exact: true }).click();
    await expect(page.locator("#admin-cardapios")).not.toContainText(
      "Não salvar",
    );
    confirmar = false;
    await page.getByRole("button", { name: "Excluir item" }).click();
    confirmar = true;
    expect((await api("/api/cardapios?id=" + e.id)).length).toBe(1);
    await page.getByRole("button", { name: "Excluir item" }).click();
    await page.getByRole("button", { name: "Desfazer", exact: true }).click();
    expect((await api("/api/cardapios?id=" + e.id)).length).toBe(1);
    await page.getByRole("button", { name: "Excluir item" }).click();
    await expect
      .poll(async () => (await api("/api/cardapios?id=" + e.id)).length, {
        timeout: 12000,
      })
      .toBe(0);
    await api("/api/admin/cardapios", "POST", {
      referencia: { id: e.id },
      dados: {
        nome: "Pizza da comunidade",
        descricao: "Molho, queijo e manjericão.",
        preco: "41.50",
      },
    });
    await page.screenshot({
      path: path.join(art, "comunidade-cardapios.png"),
      fullPage: true,
    });
    await ir("/admin/avaliacoes");
    await expect(page.locator("#item-form")).toHaveCount(0);
    await expect(page.locator("#admin-cardapios")).toHaveCount(0);
    registrar(
      "Cardápios e avaliações separados; modal cadastra/edita, valida preço, cancela e exclui com confirmação/desfazer",
    );
    await api("/api/usuarios", "POST", {
      nome: "Pessoa Comunidade",
      email: "comunidade@teste.test",
      senha: "SenhaComunidade123!",
      confirmacaoSenha: "SenhaComunidade123!",
    });
    await api("/api/usuarios", "POST", {
      nome: "Outra Pessoa",
      email: "outra-comunidade@teste.test",
      senha: "SenhaComunidade123!",
      confirmacaoSenha: "SenhaComunidade123!",
    });
    await page.evaluate(async () => {
      const c = await Aponte.api("/api/csrf");
      await fetch("/logout", {
        method: "POST",
        headers: { [c.headerName]: c.token },
      });
    });
    await ir(`/sugestoes.html?tipo=ATUALIZACAO_ESTABELECIMENTO&id=${e.id}`);
    await expect(page.locator("#sugestao-acesso")).toContainText(
      "Entre com uma conta",
    );
    await page.getByRole("link", { name: "Entrar na minha conta" }).click();
    await page.locator("#email").fill("comunidade@teste.test");
    await page.locator("#password").fill("SenhaComunidade123!");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.waitForURL("**/sugestoes.html?*");
    await expect(page.locator("#sugestao-local")).toHaveValue(String(e.id));
    await enviarSugestao("Atualização de estabelecimento da comunidade");
    await ir("/sugestoes.html");
    await page.locator("#sugestao-nome").fill("Novo lugar sugerido");
    await page.locator("#sugestao-endereco").fill("Rua independente, 42");
    await page.screenshot({
      path: path.join(art, "comunidade-sugestao.png"),
      fullPage: true,
    });
    await enviarSugestao("Novo estabelecimento sugerido");
    await abrirMapa(vazio.id);
    await page.getByRole("tab", { name: "Cardápio", exact: true }).click();
    await expect(page.locator("#itens-cardapio")).toContainText(
      "Cardápio ainda indisponível",
    );
    await page
      .getByRole("link", { name: "Sugerir cardápio", exact: true })
      .click();
    await expect(page.locator("#sugestao-tipo")).toHaveValue("NOVO_CARDAPIO");
    await expect(page.locator("#sugestao-local")).toHaveValue(String(vazio.id));
    await enviarSugestao("Novo cardápio: Prato R$ 20,00");
    await abrirMapa(e.id);
    await page.getByRole("tab", { name: "Cardápio", exact: true }).click();
    await expect(page.locator("#itens-cardapio")).toContainText("41,50");
    await expect(page.locator("#itens-cardapio")).toContainText(
      "1 item cadastrado",
    );
    await page
      .getByRole("link", { name: "Sugerir atualização do cardápio" })
      .click();
    await enviarSugestao("Atualização de cardápio: novo preço R$ 42,00");
    await page.route("**/api/cardapios?**", (r) =>
      r.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ mensagem: "Indisponível" }),
      }),
    );
    await abrirMapa(e.id);
    await page.getByRole("tab", { name: "Cardápio", exact: true }).click();
    await expect(page.locator("#itens-cardapio")).toContainText(
      "Não foi possível carregar",
    );
    await expect(page.locator("#itens-cardapio")).not.toContainText(
      "Cardápio ainda indisponível",
    );
    await expect(page.locator("#resumo-avaliacoes")).toContainText(
      "Ainda não avaliado",
    );
    await page.unroute("**/api/cardapios?**");
    const minhas = await api("/api/me/sugestoes");
    expect(new Set(minhas.map((s) => s.tipo)).size).toBe(4);
    expect(minhas.every((s) => s.status === "PENDENTE")).toBe(true);
    await ir("/perfil.html#sugestoes");
    await expect(page.locator("#minhas-sugestoes article")).toHaveCount(4);
    await expect(page.locator("#sugestoes")).toBeVisible();
    await abrirMapa(e.id);
    await page.getByRole("tab", { name: "Sobre", exact: true }).click();
    await expect(page.locator("#descricao-propria")).toContainText(
      "Descrição própria",
    );
    await expect(page.locator("#sobre-tags")).toContainText("Italiana");
    await expect(page.locator("#sobre-origem")).toContainText(
      "Cadastro próprio",
    );
    await expect(page.locator("#sugerir-alteracao")).toHaveAttribute(
      "href",
      new RegExp("id=" + e.id),
    );
    await abrirMapa("Google-Comunidade");
    await page.getByRole("tab", { name: "Sobre", exact: true }).click();
    await expect(page.locator("#descricao-propria")).toContainText(
      "Descrição não fornecida",
    );
    await expect(page.locator("#sobre-origem")).toHaveText("Google Places");
    await page
      .getByRole("link", { name: "Sugerir alteração", exact: true })
      .click();
    await expect(page.locator("#sugestao-local")).toHaveValue("google");
    await enviarSugestao("Informação própria sobre local Google");
    registrar(
      "Quatro tipos enviados pela interface; contexto preservado após login; perfil e abas Sobre/Cardápio; referência Google mínima",
    );
    await login("admin:comunidade-teste");
    const antes = await api("/api/admin/estabelecimentos"),
      itensAntes = await api("/api/cardapios?id=" + e.id);
    await ir("/admin/sugestoes");
    let cards = page.locator("#admin-sugestoes article");
    await expect(cards).toHaveCount(5);
    const aprovar = cards.filter({ hasText: "Novo estabelecimento sugerido" });
    await aprovar.locator("select").selectOption("APROVADA");
    await aprovar
      .locator("textarea")
      .fill("Obrigado. Verificaremos o cadastro manualmente.");
    await aprovar.getByRole("button", { name: "Registrar análise" }).click();
    await expect(cards).toHaveCount(4);
    const recusar = cards.filter({ hasText: "novo preço R$ 42,00" });
    await recusar.locator("select").selectOption("RECUSADA");
    await recusar.locator("textarea").fill("Precisamos de mais informações.");
    await recusar.getByRole("button", { name: "Registrar análise" }).click();
    await expect(cards).toHaveCount(3);
    expect(await api("/api/admin/estabelecimentos")).toEqual(antes);
    expect(await api("/api/cardapios?id=" + e.id)).toEqual(itensAntes);
    await page.locator("#sugestoes-estado").selectOption("APROVADA");
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText("Aprovada");
    await login("comunidade@teste.test");
    await ir("/perfil.html#sugestoes");
    await expect(page.locator("#minhas-sugestoes")).toContainText(
      "Verificaremos o cadastro manualmente",
    );
    await expect(page.locator("#minhas-sugestoes")).toContainText("Recusada");
    await login("outra-comunidade@teste.test");
    await ir("/perfil.html#sugestoes");
    await expect(page.locator("#minhas-sugestoes article")).toHaveCount(0);
    expect(
      await page.evaluate(async (id) => {
        try {
          await Aponte.api("/api/me/sugestoes/" + id);
          return 200;
        } catch (e) {
          return e.status;
        }
      }, minhas[0].id),
    ).toBe(404);
    registrar(
      "Admin aprova/recusa com resposta sem aplicar dados; perfil acompanha; outra conta não lê sugestões privadas",
    );
    // Acessibilidade: opções independentes, combinadas, persistidas e acessíveis por teclado.
    await ir("/index.html");
    const toggle = page.getByRole("button", {
      name: "Opções de acessibilidade",
    });
    await expect(toggle).toBeVisible();
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.locator("#acessibilidade-opcoes button[aria-pressed]"),
    ).toHaveCount(3);
    await expect(
      page.getByRole("button", { name: "Aumentar texto", exact: true }),
    ).toBeFocused();
    const tamanhoAntes = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.documentElement).fontSize),
    );
    for (const nome of ["Aumentar texto", "Alto contraste", "Destacar links"]) {
      await page.getByRole("button", { name: "Restaurar padrão" }).click();
      await page.getByRole("button", { name: nome, exact: true }).click();
      await expect(
        page.locator('#acessibilidade-opcoes button[aria-pressed="true"]'),
      ).toHaveCount(1);
    }
    await page.getByRole("button", { name: "Restaurar padrão" }).click();
    for (const nome of ["Aumentar texto", "Alto contraste", "Destacar links"]) {
      await page.getByRole("button", { name: nome, exact: true }).click();
      await expect(
        page.getByRole("button", { name: nome, exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
    }
    expect(
      await page.evaluate(() =>
        parseFloat(getComputedStyle(document.documentElement).fontSize),
      ),
    ).toBeGreaterThan(tamanhoAntes);
    await page.keyboard.press("Escape");
    await expect(page.locator("#acessibilidade-opcoes")).toBeHidden();
    await expect(toggle).toBeFocused();
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/a11y-texto/);
    await expect(page.locator("html")).toHaveClass(/a11y-contraste/);
    await ir("/sobre.html");
    await expect(page.locator("html")).toHaveClass(/a11y-links/);
    expect(
      await page
        .locator("footer a")
        .first()
        .evaluate((n) => getComputedStyle(n).textDecorationLine),
    ).toContain("underline");
    await toggle.click();
    await page.getByRole("button", { name: "Restaurar padrão" }).click();
    for (const k of ["texto", "contraste", "links"])
      expect(
        await page
          .locator("html")
          .evaluate((n, k) => n.classList.contains("a11y-" + k), k),
      ).toBe(false);
    await page.keyboard.press("Escape");
    registrar(
      "Acessibilidade: três opções independentes/combinadas, localStorage, navegação, restauração e teclado",
    );
    // Rotas: chamadas somente sob solicitação, sem substituir marcadores/filtros.
    await abrirMapa(e.id);
    expect(await page.evaluate(() => __pedidosRotas.length)).toBe(0);
    const marcadoresAntes = await page.evaluate(
      () => __marcadores.filter((m) => m.map).length,
    );
    await page.locator("#rota-restaurante").click();
    await expect(page.locator("#rota-resumo")).toContainText("2,4 km");
    await expect(page.locator("#rota-resumo")).toContainText("7 min");
    expect(await linhas()).toBe(1);
    expect(await page.evaluate(() => __pedidosRotas.length)).toBe(1);
    await page.locator("#rota-modo").selectOption("WALKING");
    await expect(page.locator("#rota-resumo")).toContainText("30 min");
    await expect(page.locator("#rota-resumo")).toContainText(
      "Aviso de trajeto simulado",
    );
    expect(await linhas()).toBe(1);
    await page.locator("#rota-modo").selectOption("BICYCLING");
    await expect.poll(() => page.evaluate(() => __pedidosRotas.length)).toBe(3);
    await expect(page.locator("#rota-resumo")).toContainText("7 min");
    expect(await linhas()).toBe(1);
    expect(
      await page.locator("#abrir-rota-google").getAttribute("href"),
    ).toContain("travelmode=bicycling");
    expect(
      await page.evaluate(() => __marcadores.filter((m) => m.map).length),
    ).toBe(marcadoresAntes);
    await page.locator("#limpar-rota").click();
    expect(await linhas()).toBe(0);
    await expect(page.locator("#painel-rota")).toBeHidden();
    await page.evaluate(() => {
      __adiarRotas = true;
    });
    await page.locator("#rota-restaurante").click();
    await expect
      .poll(() => page.evaluate(() => __rotasPendentes.length))
      .toBe(1);
    await page.locator("#rota-restaurante").click();
    expect(await page.evaluate(() => __rotasPendentes.length)).toBe(1);
    await page.locator("#limpar-rota").click();
    await page.evaluate(() => {
      __rotasPendentes[0]();
      __adiarRotas = false;
    });
    await expect(page.locator("#painel-rota")).toBeHidden();
    expect(await linhas()).toBe(0);
    // Seleção de outro local enquanto a API está pendente: resposta antiga ignorada.
    await page.evaluate(() => {
      __adiarRotas = true;
    });
    await page.locator("#rota-restaurante").click();
    await expect
      .poll(() => page.evaluate(() => __rotasPendentes.length))
      .toBe(2);
    await page.evaluate(() =>
      abrirPainel({ id: "Google-Comunidade", displayName: "Destino Google" }),
    );
    await page.evaluate(() => {
      __rotasPendentes[1]();
      __adiarRotas = false;
    });
    expect(await linhas()).toBe(0);
    await expect(page.locator("#painel-rota")).toBeHidden();
    await page.locator("#rota-restaurante").click();
    await expect(page.locator("#rota-resumo")).toContainText("2,4 km");
    expect(
      await page.locator("#abrir-rota-google").getAttribute("href"),
    ).toContain("destination_place_id=Google-Comunidade");
    for (const flag of ["__semRota", "__apiRotasIndisponivel"]) {
      await page.evaluate((flag) => (window[flag] = true), flag);
      await page.locator("#calcular-rota").click();
      await expect(page.locator("#rota-status")).toContainText(
        flag === "__semRota"
          ? "Nenhum trajeto"
          : "serviço de rotas não está disponível",
      );
      await expect(page.locator("#rota-resumo")).toBeEmpty();
      expect(await linhas()).toBe(0);
      await page.evaluate((flag) => (window[flag] = false), flag);
    }
    for (const erro of [
      "PERMISSION_DENIED",
      "RESOURCE_EXHAUSTED",
      "NETWORK_ERROR",
    ]) {
      await page.evaluate((erro) => (__erroRota = erro), erro);
      await page.locator("#calcular-rota").click();
      await expect(page.locator("#rota-status")).toContainText(
        erro === "RESOURCE_EXHAUSTED"
          ? "limite de consultas"
          : erro === "NETWORK_ERROR"
            ? "Confira a conexão"
            : "serviço de rotas",
      );
      await expect(page.locator("#rota-resumo")).toBeEmpty();
    }
    await page.evaluate(() => {
      __erroRota = null;
      RotasAponte.selecionar({
        id: 999,
        nome: "Sem coordenadas",
        lat: null,
        lng: null,
      });
    });
    await page.locator("#rota-restaurante").click();
    await expect(page.locator("#rota-status")).toContainText(
      "coordenadas do destino",
    );
    await abrirMapa(vazio.id);
    await page.evaluate(() => {
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: { getCurrentPosition: (_, falha) => falha({ code: 1 }) },
      });
    });
    await page.locator("#rota-restaurante").click();
    await expect(page.locator("#rota-status")).toContainText(
      "Localização não autorizada",
    );
    expect(await page.evaluate(() => __pedidosRotas.length)).toBe(0);
    registrar(
      "Rotas próprias/Google e três meios; métricas/avisos; uma linha por rota; limpar, respostas antigas, duplicações, erros e link alternativo",
    );
    await login("admin:comunidade-teste");
    await ir("/admin/cardapios?googlePlaceId=Google-Cardapio-Comunidade");
    await expect(page.locator("#quantidade-itens")).toContainText("0 itens");
    await page.locator("#novo-item").click();
    await page.locator("#item-nome").fill("Prato vinculado ao Google");
    await page.locator("#item-descricao").fill("Informação própria do Aponte");
    await page.locator("#item-preco").fill("25,00");
    await page
      .getByRole("button", { name: "Salvar item", exact: true })
      .click();
    await expect(page.locator("#admin-cardapios")).toContainText("25,00");
    expect(
      (await api("/api/cardapios?googlePlaceId=Google-Cardapio-Comunidade"))
        .length,
    ).toBe(1);
    await page.reload();
    await expect(page.locator("#admin-cardapios")).toContainText(
      "Prato vinculado ao Google",
    );
    registrar(
      "Cardápio de referência Google cadastrado manualmente, consultado e reaberto sem duplicação",
    );
    // Geocodificação: não consulta na abertura; preserva dados próprios e limita persistência à fonte independente.
    await login("admin:comunidade-teste");
    await ir(`/admin/estabelecimentos/${e.id}`);
    await expect(page.locator("#estabelecimento-form")).toHaveAttribute(
      "aria-busy",
      "false",
    );
    // Adiar a criação do marcador e editar coordenadas reproduz a condição corrigida anteriormente.
    await page.evaluate(() => {
      const original = google.maps.importLibrary;
      google.maps.importLibrary = (nome) =>
        nome === "marker"
          ? new Promise(
              (resolve) =>
                (window.__libMarcador = () => original(nome).then(resolve)),
            )
          : original(nome);
      window.__initCadastro = initMapaCadastro();
    });
    await expect
      .poll(() => page.evaluate(() => typeof __libMarcador))
      .toBe("function");
    await page.locator("#latitude").fill("-20.2840");
    await page.locator("#longitude").fill("-50.2465");
    await page.locator("#nome").focus();
    await page.evaluate(() => __libMarcador());
    await page.evaluate(() => __initCadastro);
    expect(await page.evaluate(() => __pedidosGeocoder.length)).toBe(0);
    const clicar = async (lat, lng) =>
      page.evaluate(
        ({ lat, lng }) =>
          mapaCadastro.listeners.click({
            latLng: { lat: () => lat, lng: () => lng },
          }),
        { lat, lng },
      );
    await clicar(-20.2841, -50.2466);
    await expect(page.locator("#endereco-google")).toBeVisible();
    await expect(page.locator("#google-endereco-rua")).toHaveValue(
      "Rua Google temporária",
    );
    await expect(page.locator("#google-endereco-numero")).toHaveValue("999");
    await expect(page.locator("#rua")).toHaveValue("Rua própria");
    await expect(page.locator("#numero")).toHaveValue("12");
    await expect(page.locator("#latitude")).toHaveValue("-20.284100");
    expect(
      await page.evaluate(() =>
        Object.keys(
          Object.fromEntries(
            new FormData(document.getElementById("estabelecimento-form")),
          ),
        ).some((k) => k.includes("google-endereco")),
      ),
    ).toBe(false);
    await page.locator("#usar-cep-google").click();
    await expect(page.locator("#rua")).toHaveValue("Rua fornecida pelo ViaCEP");
    await expect(page.locator("#numero")).toHaveValue("12");
    await expect(page.locator("#estado")).toHaveValue("SP");
    await expect(page.locator("#cep")).toHaveValue("15685000");
    await page.locator("#salvar-estabelecimento").click();
    await page.waitForURL("**/admin/estabelecimentos?id=" + e.id);
    expect((await api("/api/estabelecimentos/" + e.id)).dadosProprios.rua).toBe(
      "Rua fornecida pelo ViaCEP",
    );
    await ir(`/admin/estabelecimentos/${e.id}`);
    await expect(page.locator("#estabelecimento-form")).toHaveAttribute(
      "aria-busy",
      "false",
    );
    await page.evaluate(() => initMapaCadastro());
    await page.evaluate(() => {
      __adiarGeocoder = true;
    });
    await clicar(-20.28, -50.24);
    await expect
      .poll(() => page.evaluate(() => __geocoderPendentes.length))
      .toBe(1);
    await clicar(-20.29, -50.25);
    await expect
      .poll(() => page.evaluate(() => __geocoderPendentes.length))
      .toBe(2);
    await page.evaluate(() =>
      __geocoderPendentes[1]([
        {
          types: ["route"],
          long_name: "Última seleção",
          short_name: "Última seleção",
        },
      ]),
    );
    await expect(page.locator("#google-endereco-rua")).toHaveValue(
      "Última seleção",
    );
    await page.evaluate(() => __geocoderPendentes[0](__enderecoTeste));
    await expect(page.locator("#google-endereco-rua")).toHaveValue(
      "Última seleção",
    );
    await expect(page.locator("#google-endereco-numero")).toHaveValue(
      "Não informado",
    );
    await expect(page.locator("#usar-cep-google")).toBeHidden();
    await expect(page.locator("#latitude")).toHaveValue("-20.290000");
    await clicar(-20.3, -50.26);
    await expect
      .poll(() => page.evaluate(() => __geocoderPendentes.length))
      .toBe(3);
    await page.locator("#rua").fill("Alteração manual preservada");
    await page.evaluate(() => {
      __geocoderPendentes[2](__enderecoTeste);
      __adiarGeocoder = false;
    });
    await expect(page.locator("#endereco-google")).toBeHidden();
    await expect(page.locator("#rua")).toHaveValue(
      "Alteração manual preservada",
    );
    let responderCep;
    await page.route("https://viacep.com.br/ws/11111111/json/", async (r) => {
      await new Promise((resolve) => {
        responderCep = () =>
          r
            .fulfill({
              contentType: "application/json",
              body: JSON.stringify({
                cep: "11111-111",
                logradouro: "CEP antigo",
                bairro: "Bairro antigo",
                localidade: "Cidade antiga",
                uf: "RJ",
              }),
            })
            .catch(() => {})
            .finally(resolve);
      });
    });
    await page.locator("#cep").fill("11111111");
    await expect.poll(() => !!responderCep).toBe(true);
    await clicar(-20.305, -50.265);
    await expect(page.locator("#endereco-google")).toBeVisible();
    await responderCep();
    await expect(page.locator("#rua")).toHaveValue(
      "Alteração manual preservada",
    );
    await expect(page.locator("#estado")).toHaveValue("SP");
    await page.unroute("https://viacep.com.br/ws/11111111/json/");
    await page.evaluate(() => {
      __erroGeocoder = true;
    });
    await clicar(-20.31, -50.27);
    await expect(page.locator("#endereco-status")).toContainText(
      "Não foi possível consultar",
    );
    await expect(page.locator("#latitude")).toHaveValue("-20.310000");
    await page.screenshot({
      path: path.join(art, "comunidade-endereco.png"),
      fullPage: true,
    });
    registrar(
      "Endereço por clique: componentes/UF/CEP, ViaCEP, edição manual, dados incompletos, resposta antiga/falha; marcador assíncrono preservado",
    );
    // Regressão das interações, e exclusões com sugestões associadas em transações reais.
    await login("comunidade@teste.test");
    await ir("/index.html");
    await api("/api/me/favoritos", "POST", { id: e.id });
    const av = await api("/api/me/avaliacoes", "POST", {
      referencia: { id: e.id },
      dados: { nota: 4, comentario: "Avaliação da comunidade" },
    });
    await api("/api/me/avaliacoes/" + av.id, "PUT", {
      nota: 5,
      comentario: "Comentário editado",
    });
    expect((await api("/api/avaliacoes/resumo?id=" + e.id)).media).toBe(5);
    await api("/api/me/sugestoes", "POST", {
      tipo: "NOVO_CARDAPIO",
      estabelecimentoId: removivel.id,
      descricao: "Histórico de local removido",
    });
    await login("admin:comunidade-teste");
    await api("/api/admin/estabelecimentos/" + removivel.id, "DELETE");
    const hist = (await api("/api/admin/sugestoes")).find(
      (s) => s.descricao === "Histórico de local removido",
    );
    expect(hist.estabelecimentoId).toBeNull();
    expect(hist.descricao).toBe("Histórico de local removido");
    await login("outra-comunidade@teste.test");
    await ir("/index.html");
    const outraSugestao = await api("/api/me/sugestoes", "POST", {
      tipo: "NOVO_ESTABELECIMENTO",
      nomeEstabelecimento: "Local da outra conta",
      endereco: "Rua própria, 1",
      descricao: "Histórico após exclusão de conta",
    });
    const outraConta = await api("/api/me");
    await login("admin:comunidade-teste");
    await api("/api/admin/usuarios/" + outraConta.id, "DELETE");
    const semAutor = (await api("/api/admin/sugestoes")).find(
      (s) => s.id === outraSugestao.id,
    );
    expect(semAutor.usuarioId).toBeNull();
    expect(semAutor.autor).toBe("Conta excluída");
    await ir("/admin/avaliacoes?id=" + e.id);
    await expect(page.locator("#admin-avaliacoes")).toContainText(
      "Comentário editado",
    );
    await page.getByRole("button", { name: "Remover avaliação" }).click();
    await expect
      .poll(async () => (await api("/api/avaliacoes?id=" + e.id)).length, {
        timeout: 12000,
      })
      .toBe(0);
    await login("comunidade@teste.test");
    await ir("/favoritos.html");
    await expect(page.locator("#lista-favoritos")).toContainText(
      "Restaurante Comunidade",
    );
    await page.getByRole("button", { name: "Remover favorito" }).click();
    await expect(page.locator("#lista-favoritos article")).toHaveCount(0);
    registrar(
      "Favoritos e avaliações CRUD/moderação mantidos; exclusão de cadastro/conta desvincula sugestões sem apagar histórico ou outras contas",
    );
    // Telas alteradas em três larguras, com as três preferências ativas.
    for (const width of [1440, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const rota of [
        "/index.html",
        "/sugestoes.html",
        "/perfil.html#sugestoes",
        "/map.html?id=" + e.id,
      ]) {
        await ir(rota);
        await expect(toggle).toBeVisible();
        await toggle.click();
        for (const nome of [
          "Aumentar texto",
          "Alto contraste",
          "Destacar links",
        ]) {
          const b = page.getByRole("button", { name: nome, exact: true });
          if ((await b.getAttribute("aria-pressed")) !== "true")
            await b.click();
        }
        await page.keyboard.press("Escape");
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        ).toBe(true);
        if (rota.startsWith("/map")) {
          await page
            .getByRole("tab", { name: "Cardápio", exact: true })
            .click();
          await expect(page.locator("#itens-cardapio")).toContainText("41,50");
          await expect
            .poll(() =>
              page.evaluate(() => {
                const a = document
                    .getElementById("acessibilidade")
                    .getBoundingClientRect(),
                  m = document.getElementById("map").getBoundingClientRect();
                return (
                  a.top < m.bottom &&
                  a.bottom > m.bottom - 48 &&
                  a.right > m.right - 140
                );
              }),
            )
            .toBe(false);
        }
      }
    }
    await page.screenshot({
      path: path.join(art, "comunidade-mobile.png"),
      fullPage: true,
    });
    await login("admin:comunidade-teste");
    for (const rota of [
      "/admin/cardapios?id=" + e.id,
      "/admin/sugestoes",
      "/admin/avaliacoes?id=" + e.id,
    ]) {
      await ir(rota);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      ).toBe(true);
    }
    await page.screenshot({
      path: path.join(art, "comunidade-admin.png"),
      fullPage: true,
    });
    expect(erros).toEqual([]);
    registrar(
      "1440/768/390px: formulário, perfil, cardápio/Sobre, páginas administrativas e acessibilidade sem overflow ou erros JavaScript",
    );
    const resultado = {
      resultado: "PASS",
      banco: "H2 isolado",
      google: "SDK/Routes/Geocoding simulados",
      viacep: "Resposta HTTP simulada",
      verificacoes,
    };
    fs.writeFileSync(
      path.join(art, "comunidade-resultado.json"),
      JSON.stringify(resultado, null, 2) + "\n",
    );
    console.log(JSON.stringify(resultado));
  } catch (e) {
    await page
      .screenshot({
        path: path.join(art, "comunidade-falha.png"),
        fullPage: true,
      })
      .catch(() => {});
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
