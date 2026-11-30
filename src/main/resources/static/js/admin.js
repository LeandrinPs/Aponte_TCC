"use strict";
const { api, el, aviso } = Aponte;
let usuarioEditado = null;
let sequenciaUsuarios = 0,
  sequenciaEstabelecimentos = 0;
async function usuarios() {
  const seq = ++sequenciaUsuarios;
  const lista = await api("/api/admin/usuarios");
  if (seq !== sequenciaUsuarios) return;
  const tabela = document.getElementById("tabela-usuarios");
  tabela.replaceChildren();
  for (const u of lista) {
    const tr = el("tr");
    tr.dataset.exclusao = "usuario:" + u.id;
    tr.append(el("td", "", u.nome), el("td", "", u.email));
    const a = el("td", "acao-linha");
    const editar = el("button", "btn btn-outline-danger", "Editar");
    editar.onclick = () => {
      usuarioEditado = u.id;
      const f = document.getElementById("editar-usuario");
      f.hidden = false;
      f.elements.nome.value = u.nome;
      f.elements.email.value = u.email;
      f.scrollIntoView({ behavior: "smooth" });
    };
    const excluir = el("button", "btn btn-outline-secondary", "Excluir");
    excluir.onclick = () =>
      AdminAvisos.agendar({
        chave: "usuario:" + u.id,
        descricao: "Usuário " + u.nome,
        verificar: () => api(`/api/admin/usuarios/${u.id}/exclusao`),
        executar: () =>
          api(`/api/admin/usuarios/${u.id}`, { method: "DELETE" }),
        atualizar: usuarios,
        confirmacao: "Excluir este usuário e seus favoritos e avaliações?",
      });
    a.append(editar, excluir);
    tr.append(a);
    tabela.append(tr);
  }
  AdminAvisos.aplicar();
}
async function estabelecimentos() {
  const seq = ++sequenciaEstabelecimentos;
  const lista = await api("/api/admin/estabelecimentos");
  if (seq !== sequenciaEstabelecimentos) return;
  const tabela = document.getElementById("tabela-estabelecimentos");
  const referencias = document.getElementById("tabela-referencias-google");
  tabela.replaceChildren();
  referencias.replaceChildren();
  for (const e of lista) {
    const tr = el("tr");
    if (!e.googlePlaceId) tr.dataset.exclusao = "estabelecimento:" + e.id;
    tr.append(
      el("td", "", e.dadosProprios?.nome || e.googlePlaceId),
      el("td", "", e.googlePlaceId ? "Referência Google" : "Cadastro próprio"),
    );
    const a = el("td", "acao-linha");
    const ver = el("a", "btn btn-outline-secondary", "Mapa");
    ver.href = Aponte.linkMapa(e);
    a.append(ver);
    if (!e.googlePlaceId) {
      const editar = el("a", "btn btn-outline-danger", "Editar");
      editar.href = "/admin/estabelecimentos/" + e.id;
      a.append(editar);
      const excluir = el("button", "btn btn-outline-secondary", "Excluir");
      excluir.onclick = () =>
        AdminAvisos.agendar({
          chave: "estabelecimento:" + e.id,
          descricao: "Estabelecimento " + e.dadosProprios.nome,
          verificar: () => api(`/api/admin/estabelecimentos/${e.id}/exclusao`),
          executar: () =>
            api(`/api/admin/estabelecimentos/${e.id}`, { method: "DELETE" }),
          atualizar: async () => {
            await estabelecimentos();
          },
          confirmacao: "Excluir este cadastro próprio e suas fotografias?",
        });
      a.append(excluir);
    }
    for (const [area, nome] of [
      ["cardapios", "Cardápio"],
      ["avaliacoes", "Avaliações"],
    ]) {
      const link = el("a", "btn btn-outline-danger", nome);
      link.href = `/admin/${area}?id=${e.id}`;
      a.append(link);
    }
    tr.append(a);
    (e.googlePlaceId ? referencias : tabela).append(tr);
  }
  for (const [alvo, texto] of [
    [tabela, "Nenhum cadastro próprio."],
    [referencias, "Nenhuma referência Google associada."],
  ])
    if (!alvo.children.length) {
      const tr = el("tr"),
        td = el("td", "text-secondary", texto);
      td.colSpan = 3;
      tr.append(td);
      alvo.append(tr);
    }
  AdminAvisos.aplicar();
}
document
  .getElementById("editar-usuario")
  ?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = e.target.querySelector("button");
    Aponte.ocupado(b, true, "Salvando…");
    try {
      await api("/api/admin/usuarios/" + usuarioEditado, {
        method: "PUT",
        body: Object.fromEntries(new FormData(e.target)),
      });
      e.target.hidden = true;
      await usuarios();
      aviso("Usuário atualizado.");
    } catch (err) {
      aviso(err.message, true);
    } finally {
      Aponte.ocupado(b, false);
    }
  });
(async () => {
  try {
    if (document.getElementById("indicadores")) {
      const alvo = document.getElementById("indicadores");
      Aponte.skeleton(alvo);
      const r = await api("/api/admin/resumo");
      alvo.replaceChildren();
      Aponte.pronto(alvo);
      const labels = {
        usuarios: "Usuários",
        estabelecimentos: "Registros internos",
        proprios: "Estabelecimentos próprios",
        referenciasGoogle: "Referências Google",
        favoritos: "Favoritos",
        avaliacoes: "Avaliações do Aponte",
      };
      for (const [k, label] of Object.entries(labels)) {
        const col = el("div", "col-md-4");
        const card = el("div", "indicador");
        card.append(el("span", "", label), el("strong", "", r[k]));
        col.append(card);
        document.getElementById("indicadores").append(col);
      }
    }
    const dist = document.getElementById("distribuicao");
    if (dist) {
      const r = await api("/api/admin/resumo"),
        total = r.proprios + r.referenciasGoogle;
      dist.replaceChildren();
      if (!total)
        dist.append(
          el("p", "vazio", "Nenhum estabelecimento registrado ainda."),
        );
      else {
        const barra = el("div", "barra-origem"),
          a = el("span"),
          b = el("span");
        a.style.width = (100 * r.proprios) / total + "%";
        b.style.width = (100 * r.referenciasGoogle) / total + "%";
        barra.setAttribute("aria-hidden", "true");
        barra.append(a, b);
        const legenda = el("div", "legenda-origem");
        legenda.append(
          el("span", "", `${r.proprios} próprios`),
          el("span", "", `${r.referenciasGoogle} referências Google`),
        );
        dist.append(barra, legenda);
      }
    }
    if (document.getElementById("tabela-usuarios")) await usuarios();
    if (document.getElementById("tabela-estabelecimentos"))
      await estabelecimentos();
  } catch (e) {
    document.querySelectorAll("[aria-busy=true]").forEach((n) => {
      n.replaceChildren();
      Aponte.pronto(n);
    });
    aviso(e.message, true);
  }
})();

document.querySelectorAll(".admin-sidebar nav>a").forEach((a) => {
  if (a.pathname === location.pathname) a.classList.add("ativo");
});
