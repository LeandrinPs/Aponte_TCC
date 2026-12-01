"use strict";
let sequenciaModeracao = 0,
  estabelecimentoModeracao;
async function carregarModeracao(e) {
  const seq = ++sequenciaModeracao;
  if (!e) return;
  document.getElementById("avaliacoes-titulo").textContent =
    e.dadosProprios?.nome || e.googlePlaceId;
  const alvo = document.getElementById("admin-avaliacoes");
  alvo.textContent = "Carregando avaliações…";
  const itens = await Aponte.api(
    "/api/avaliacoes?" + Aponte.consulta(Aponte.referencia(e)),
  );
  if (seq !== sequenciaModeracao) return;
  alvo.replaceChildren();
  if (!itens.length)
    alvo.append(Aponte.el("p", "vazio", "Nenhuma avaliação do Aponte."));
  for (const a of itens) {
    const linha = Aponte.el("article", "avaliacao-item");
    linha.dataset.exclusao = "avaliacao:" + a.id;
    linha.append(
      Aponte.el("strong", "", `${a.nota}/5 — usuário ${a.usuarioId}`),
      Aponte.el("p", "", a.comentario || "Sem comentário"),
    );
    const excluir = Aponte.el(
      "button",
      "btn btn-outline-danger",
      "Remover avaliação",
    );
    excluir.onclick = () =>
      AdminAvisos.agendar({
        chave: "avaliacao:" + a.id,
        descricao: "Avaliação",
        verificar: async () => ({
          permitida: true,
          mensagem:
            "O estabelecimento e as demais avaliações serão preservados.",
        }),
        confirmacao: "Remover esta avaliação?",
        executar: () =>
          Aponte.api("/api/admin/avaliacoes/" + a.id, { method: "DELETE" }),
        atualizar: () => carregarModeracao(estabelecimentoModeracao),
      });
    linha.append(excluir);
    alvo.append(linha);
  }
  AdminAvisos.aplicar();
}
AdminLugares.carregar((e) => {
  estabelecimentoModeracao = e;
  return carregarModeracao(e);
});
