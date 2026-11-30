"use strict";
let estabelecimentoCardapio,
  itemEditado = null,
  sequenciaCardapio = 0;
const itemForm = document.getElementById("item-form"),
  modalItem = new bootstrap.Modal(document.getElementById("item-modal"));
const dinheiro = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
async function carregarItens() {
  const e = estabelecimentoCardapio,
    seq = ++sequenciaCardapio;
  if (!e) return;
  const lista = document.getElementById("admin-cardapios");
  lista.textContent = "Carregando itens…";
  try {
    const itens = await Aponte.api(
      "/api/cardapios?" + Aponte.consulta(Aponte.referencia(e)),
    );
    if (seq !== sequenciaCardapio) return;
    lista.replaceChildren();
    document.getElementById("quantidade-itens").textContent =
      `${itens.length} ${itens.length === 1 ? "item cadastrado" : "itens cadastrados"}`;
    if (!itens.length)
      lista.append(
        Aponte.el(
          "p",
          "vazio",
          "Nenhum item cadastrado. Adicione o primeiro item deste cardápio.",
        ),
      );
    for (const item of itens) {
      const linha = Aponte.el("article", "cardapio-item");
      linha.dataset.exclusao = "cardapio:" + item.id;
      const texto = Aponte.el("div"),
        acoes = Aponte.el("div", "acao-linha");
      texto.append(
        Aponte.el("h3", "h6", item.nome),
        Aponte.el("p", "", item.descricao),
        Aponte.el("strong", "cardapio-preco", dinheiro.format(item.preco)),
      );
      const editar = Aponte.el(
        "button",
        "btn btn-outline-danger btn-sm",
        "Editar item",
      );
      editar.onclick = () => abrirItem(item);
      const excluir = Aponte.el(
        "button",
        "btn btn-outline-secondary btn-sm",
        "Excluir item",
      );
      excluir.onclick = () =>
        AdminAvisos.agendar({
          chave: "cardapio:" + item.id,
          descricao: "Item " + item.nome,
          verificar: async () => ({
            permitida: true,
            mensagem:
              "Somente este item será removido. O estabelecimento será preservado.",
          }),
          confirmacao: "Excluir este item do cardápio?",
          executar: () =>
            Aponte.api("/api/admin/cardapios/" + item.id, { method: "DELETE" }),
          atualizar: carregarItens,
        });
      acoes.append(editar, excluir);
      linha.append(texto, acoes);
      lista.append(linha);
    }
    AdminAvisos.aplicar();
  } catch (err) {
    if (seq === sequenciaCardapio) {
      lista.textContent =
        "Não foi possível carregar os itens. Selecione o estabelecimento novamente para tentar.";
      throw err;
    }
  }
}
function abrirItem(item = null) {
  if (!estabelecimentoCardapio) return;
  itemEditado = item?.id || null;
  itemForm.reset();
  document.getElementById("item-status").textContent = "";
  document.getElementById("item-titulo").textContent = item
    ? "Editar item"
    : "Novo item";
  document.getElementById("item-estabelecimento").textContent =
    estabelecimentoCardapio.dadosProprios?.nome ||
    estabelecimentoCardapio.googlePlaceId;
  if (item) {
    itemForm.elements.nome.value = item.nome;
    itemForm.elements.descricao.value = item.descricao;
    itemForm.elements.preco.value = Number(item.preco).toLocaleString("pt-BR", {
      useGrouping: false,
      minimumFractionDigits: 2,
    });
  }
  modalItem.show();
}
document
  .getElementById("item-modal")
  .addEventListener("shown.bs.modal", () => itemForm.elements.nome.focus());
document.getElementById("novo-item").onclick = () => abrirItem();
itemForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!estabelecimentoCardapio) return;
  const b = itemForm.querySelector('[type="submit"]');
  Aponte.ocupado(b, true, "Salvando…");
  try {
    const dados = Object.fromEntries(new FormData(itemForm));
    dados.preco = dados.preco.replace(",", ".");
    await Aponte.api(
      "/api/admin/cardapios" + (itemEditado ? "/" + itemEditado : ""),
      {
        method: itemEditado ? "PUT" : "POST",
        body: itemEditado
          ? dados
          : { referencia: Aponte.referencia(estabelecimentoCardapio), dados },
      },
    );
    modalItem.hide();
    await carregarItens();
    Aponte.aviso("Item salvo com sucesso.");
  } catch (err) {
    document.getElementById("item-status").textContent = err.message;
  } finally {
    Aponte.ocupado(b, false);
  }
});
AdminLugares.carregar(async (e) => {
  estabelecimentoCardapio = e;
  ++sequenciaCardapio;
  modalItem.hide();
  if (e) {
    document.getElementById("cardapio-titulo").textContent =
      e.dadosProprios?.nome || e.googlePlaceId;
    await carregarItens();
  }
});
