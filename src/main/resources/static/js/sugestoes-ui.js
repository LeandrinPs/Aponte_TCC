"use strict";
window.SugestoesUI = (() => {
  const tipos = {
    NOVO_ESTABELECIMENTO: "Novo estabelecimento",
    ATUALIZACAO_ESTABELECIMENTO: "Atualização de estabelecimento existente",
    NOVO_CARDAPIO: "Novo cardápio",
    ATUALIZACAO_CARDAPIO: "Atualização de cardápio existente",
  };
  const estados = {
    PENDENTE: "Pendente",
    APROVADA: "Aprovada",
    RECUSADA: "Recusada",
  };
  const data = (d) => (d ? new Date(d).toLocaleString("pt-BR") : "—");
  function link(tipo, ref) {
    return "/sugestoes.html?" + Aponte.consulta({ tipo, ...(ref || {}) });
  }
  function cartao(s) {
    const card = Aponte.el("article", "sugestao-cartao card card-body mb-3");
    card.dataset.sugestaoId = s.id;
    const titulo = Aponte.el("h3", "h5", tipos[s.tipo]),
      estado = Aponte.el(
        "span",
        "sugestao-estado " + s.status.toLowerCase(),
        estados[s.status],
      );
    const nome =
      s.nomeEstabelecimento ||
      (s.googlePlaceId
        ? "Estabelecimento do Google"
        : "Estabelecimento removido");
    card.append(titulo, estado, Aponte.el("strong", "mt-2", nome));
    if (s.estabelecimentoId || s.googlePlaceId) {
      const a = Aponte.el("a", "align-self-start", "Consultar no mapa");
      a.href = Aponte.linkMapa({
        id: s.estabelecimentoId,
        googlePlaceId: s.googlePlaceId,
      });
      card.append(a);
    }
    if (s.endereco) card.append(Aponte.el("p", "small", s.endereco));
    card.append(
      Aponte.el("p", "texto-preservado mt-3", s.descricao),
      Aponte.el("small", "", "Enviada em " + data(s.criadoEm)),
    );
    if (s.analisadoEm)
      card.append(
        Aponte.el("small", "", "Analisada em " + data(s.analisadoEm)),
      );
    if (s.respostaAdministrador)
      card.append(
        Aponte.el(
          "p",
          "texto-preservado mt-2",
          "Resposta da administração: " + s.respostaAdministrador,
        ),
      );
    return card;
  }
  return { tipos, estados, link, cartao };
})();
