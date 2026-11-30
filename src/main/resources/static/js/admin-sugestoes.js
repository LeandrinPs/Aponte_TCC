"use strict";
let sequenciaSugestoes = 0;
async function carregarSugestoes() {
  const seq = ++sequenciaSugestoes,
    alvo = document.getElementById("admin-sugestoes"),
    status = document.getElementById("sugestoes-estado").value;
  alvo.textContent = "Carregando sugestões…";
  try {
    const itens = await Aponte.api(
      "/api/admin/sugestoes" + (status ? "?status=" + status : ""),
    );
    if (seq !== sequenciaSugestoes) return;
    alvo.replaceChildren();
    if (!itens.length)
      alvo.append(Aponte.el("p", "vazio", "Nenhuma sugestão neste estado."));
    for (const s of itens) {
      const card = SugestoesUI.cartao(s);
      card.append(Aponte.el("p", "small mt-2", "Enviada por: " + s.autor));
      if (
        s.estabelecimentoId ||
        (s.googlePlaceId && s.tipo.includes("CARDAPIO"))
      ) {
        const link = Aponte.el(
          "a",
          "align-self-start mb-3",
          "Manutenção do cadastro/cardápio",
        );
        link.href = s.tipo.includes("CARDAPIO")
          ? "/admin/cardapios?" +
            Aponte.consulta(
              s.googlePlaceId
                ? { googlePlaceId: s.googlePlaceId }
                : { id: s.estabelecimentoId },
            )
          : "/admin/estabelecimentos/" + s.estabelecimentoId;
        card.append(link);
      }
      if (s.status === "PENDENTE") {
        const form = Aponte.el("form", "mt-3"),
          label = Aponte.el(
            "label",
            "form-label",
            "Resposta administrativa (opcional)",
          ),
          resposta = Aponte.el("textarea", "form-control mb-2");
        resposta.id = "resposta-" + s.id;
        label.htmlFor = resposta.id;
        resposta.maxLength = 500;
        resposta.rows = 2;
        const decisaoLabel = Aponte.el("label", "form-label", "Decisão"),
          decisao = Aponte.el("select", "form-select mb-2");
        decisao.id = "decisao-" + s.id;
        decisaoLabel.htmlFor = decisao.id;
        decisao.required = true;
        for (const [v, t] of [
          ["", "Selecione uma decisão"],
          ["APROVADA", "Aprovar"],
          ["RECUSADA", "Recusar"],
        ]) {
          const o = Aponte.el("option", "", t);
          o.value = v;
          decisao.append(o);
        }
        const enviar = Aponte.el(
          "button",
          "btn btn-danger",
          "Registrar análise",
        );
        enviar.type = "submit";
        form.append(label, resposta, decisaoLabel, decisao, enviar);
        form.onsubmit = async (event) => {
          event.preventDefault();
          Aponte.ocupado(enviar, true, "Registrando…");
          try {
            await Aponte.api("/api/admin/sugestoes/" + s.id, {
              method: "PUT",
              body: {
                status: decisao.value,
                respostaAdministrador: resposta.value,
              },
            });
            await carregarSugestoes();
            Aponte.aviso(
              "Análise registrada. Atualize os cadastros manualmente, se necessário.",
            );
          } catch (err) {
            Aponte.aviso(err.message, true);
          } finally {
            Aponte.ocupado(enviar, false);
          }
        };
        card.append(form);
      }
      alvo.append(card);
    }
  } catch (err) {
    if (seq === sequenciaSugestoes) {
      alvo.replaceChildren();
      Aponte.aviso(err.message, true);
    }
  }
}
document.getElementById("sugestoes-estado").onchange = carregarSugestoes;
carregarSugestoes();
