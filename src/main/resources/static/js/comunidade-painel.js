"use strict";
window.ComunidadePainel = (() => {
  function preparar(ref) {
    document.getElementById("sugerir-alteracao").href = SugestoesUI.link(
      "ATUALIZACAO_ESTABELECIMENTO",
      ref,
    );
    document.getElementById("descricao-propria").textContent =
      "Descrição não fornecida.";
    for (const id of ["sobre-categoria", "sobre-tags", "sobre-origem"])
      document.getElementById(id).textContent = "Carregando…";
    if (ref.googlePlaceId) {
      document.getElementById("sobre-origem").textContent = "Google Places";
      document.getElementById("sobre-categoria").textContent =
        "Categoria não informada";
      document.getElementById("sobre-tags").textContent = "Não informadas";
    }
  }
  function sobre(ref, dados, place) {
    document.getElementById("descricao-propria").textContent =
      dados?.descricao || "Descrição não fornecida.";
    document.getElementById("sobre-categoria").textContent = dados
      ? Aponte.categorias[dados.categoria]?.nome || "Restaurante"
      : Aponte.classificar(place).nome;
    const principal = dados?.categoria || Aponte.classificar(place).chave;
    const tags =
      dados?.tags ||
      Object.entries(Aponte.categorias)
        .filter(([, d]) => d.tipos.some((t) => place?.types?.includes(t)))
        .map(([chave]) => chave);
    document.getElementById("sobre-tags").textContent =
      [...new Set(tags)]
        .filter((t) => t !== principal)
        .map((t) => Aponte.categorias[t]?.nome)
        .filter(Boolean)
        .join(", ") || "Não informadas";
    document.getElementById("sobre-origem").textContent = dados
      ? "Cadastro próprio do Aponte"
      : "Google Places";
    document.getElementById("sugerir-alteracao").href = SugestoesUI.link(
      "ATUALIZACAO_ESTABELECIMENTO",
      ref,
    );
  }
  function cardapio(ref, itens) {
    const alvo = document.getElementById("itens-cardapio");
    alvo.replaceChildren();
    if (!itens.length) {
      alvo.append(
        Aponte.el("h4", "h6", "Cardápio ainda indisponível"),
        Aponte.el(
          "p",
          "",
          "Conhece este estabelecimento? Ajude a comunidade do Aponte sugerindo seu cardápio.",
        ),
      );
    } else {
      alvo.append(
        Aponte.el(
          "p",
          "small",
          `${itens.length} ${itens.length === 1 ? "item cadastrado" : "itens cadastrados"}`,
        ),
      );
      for (const item of itens) {
        const linha = Aponte.el("article", "cardapio-item");
        const texto = Aponte.el("div");
        texto.append(
          Aponte.el("h4", "h6", item.nome),
          Aponte.el("p", "", item.descricao),
          Aponte.el(
            "strong",
            "cardapio-preco",
            new Intl.NumberFormat("pt-BR", {
              style: "currency",
              currency: "BRL",
            }).format(item.preco),
          ),
        );
        linha.append(texto);
        alvo.append(linha);
      }
      alvo.append(
        Aponte.el(
          "p",
          "small mt-3",
          "Os preços podem sofrer alterações. Confirme os valores com o estabelecimento.",
        ),
      );
    }
    const link = Aponte.el(
      "a",
      "btn btn-outline-danger mt-2",
      itens.length ? "Sugerir atualização do cardápio" : "Sugerir cardápio",
    );
    link.href = SugestoesUI.link(
      itens.length ? "ATUALIZACAO_CARDAPIO" : "NOVO_CARDAPIO",
      ref,
    );
    alvo.append(link);
  }
  function falhaCardapio() {
    document.getElementById("itens-cardapio").textContent =
      "Não foi possível carregar o cardápio. Verifique a conexão e selecione este estabelecimento novamente para tentar.";
  }
  return { preparar, sobre, cardapio, falhaCardapio };
})();
