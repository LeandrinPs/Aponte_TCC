"use strict";
(async () => {
  const alvo = document.getElementById("minhas-sugestoes");
  try {
    const itens = await Aponte.api("/api/me/sugestoes");
    alvo.replaceChildren();
    if (!itens.length)
      alvo.append(
        Aponte.el(
          "p",
          "vazio",
          "Você ainda não enviou sugestões. Conhece um lugar? Contribua com o Aponte.",
        ),
      );
    for (const s of itens) alvo.append(SugestoesUI.cartao(s));
  } catch (err) {
    alvo.textContent =
      "Não foi possível carregar suas sugestões. Atualize a página para tentar novamente.";
  }
})();
