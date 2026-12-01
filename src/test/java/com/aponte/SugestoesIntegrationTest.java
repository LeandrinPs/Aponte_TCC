package com.aponte;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.aponte.Entity.*;
import com.aponte.Repository.*;
import com.aponte.Security.PrincipalAponte;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.*;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class SugestoesIntegrationTest {
  @Autowired MockMvc mvc;
  @Autowired UsuarioRepository usuarios;
  @Autowired AdministradorRepository administradores;
  @Autowired EstabelecimentosRepository estabelecimentos;
  @Autowired SugestaoRepository sugestoes;
  @Autowired CardapioRepository cardapios;
  @Autowired EntityManager em;
  final JsonMapper json = JsonMapper.builder().build();
  MockHttpSession usuario, outra, admin;
  Long usuarioId, estabelecimentoId;
  final String dados =
      """
      {"nome":"Local próprio","descricao":"Descrição original","rua":"Rua A","numero":"1","bairro":"Centro","cidade":"Cidade","estado":"SP","cep":"00000-000","latitude":"-20.28","longitude":"-50.24"}
      """;

  MockHttpSession sessao(PrincipalAponte p) {
    var s = new MockHttpSession();
    s.setAttribute(
        HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY,
        new SecurityContextImpl(
            UsernamePasswordAuthenticationToken.authenticated(p, null, p.getAuthorities())));
    return s;
  }

  @BeforeEach
  void preparar() throws Exception {
    var a = new Usuario();
    a.setNome("Autora");
    a.setEmail("sugestao@teste.test");
    a.setSenha("hash-ficticio");
    a = usuarios.saveAndFlush(a);
    usuarioId = a.getId();
    usuario = sessao(PrincipalAponte.usuario(a));
    var b = new Usuario();
    b.setNome("Outra pessoa");
    b.setEmail("outra-sugestao@teste.test");
    b.setSenha("hash-ficticio");
    b = usuarios.saveAndFlush(b);
    outra = sessao(PrincipalAponte.usuario(b));
    var gestor = new Administrador();
    gestor.setNome("gestor-sugestoes");
    gestor.setSenhahash("hash-ficticio");
    gestor = administradores.saveAndFlush(gestor);
    admin = sessao(PrincipalAponte.administrador(gestor));
    var r =
        enviar("/api/admin/estabelecimentos", dados, admin)
            .andExpect(status().isCreated())
            .andReturn();
    estabelecimentoId = json.readTree(r.getResponse().getContentAsString()).get("id").asLong();
  }

  ResultActions enviar(String url, String body, MockHttpSession s) throws Exception {
    return mvc.perform(
        post(url).session(s).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body));
  }

  String nova() {
    return "{\"tipo\":\"NOVO_ESTABELECIMENTO\",\"nomeEstabelecimento\":\"Novo"
        + " local\",\"endereco\":\"Rua B, 2\",\"descricao\":\"Descrição da sugestão\"}";
  }

  long criar() throws Exception {
    return json.readTree(
            enviar("/api/me/sugestoes", nova(), usuario)
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString())
        .get("id")
        .asLong();
  }

  @Test
  void quatroTiposPersistemSemCadastrarEstabelecimentosAutomaticamente() throws Exception {
    long total = estabelecimentos.count();
    enviar(
            "/api/me/sugestoes",
            nova().replace("}", ",\"usuarioId\":999999,\"status\":\"APROVADA\"}"),
            usuario)
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.usuarioId").value(usuarioId))
        .andExpect(jsonPath("$.autor").value("Autora"))
        .andExpect(jsonPath("$.status").value("PENDENTE"))
        .andExpect(jsonPath("$.criadoEm").isNotEmpty())
        .andExpect(jsonPath("$.senha").doesNotExist());
    for (String tipo :
        new String[] {"ATUALIZACAO_ESTABELECIMENTO", "NOVO_CARDAPIO", "ATUALIZACAO_CARDAPIO"})
      enviar(
              "/api/me/sugestoes",
              "{\"tipo\":\""
                  + tipo
                  + "\",\"estabelecimentoId\":"
                  + estabelecimentoId
                  + ",\"descricao\":\"Informações próprias\"}",
              usuario)
          .andExpect(status().isCreated())
          .andExpect(jsonPath("$.estabelecimentoId").value(estabelecimentoId));
    em.flush();
    em.clear();
    assertThat(sugestoes.count()).isEqualTo(4);
    assertThat(estabelecimentos.count()).isEqualTo(total);
    assertThat(cardapios.count()).isZero();
    mvc.perform(get("/api/me/sugestoes").session(usuario))
        .andExpect(jsonPath("$.length()").value(4));
  }

  @Test
  void googlePersisteApenasPlaceIdSemImportarNomeEnderecoOuCriarReferencia() throws Exception {
    long total = estabelecimentos.count();
    enviar(
            "/api/me/sugestoes",
            "{\"tipo\":\"NOVO_CARDAPIO\",\"googlePlaceId\":\"Place-Case_123\",\"nomeEstabelecimento\":\"Nome"
                + " transitório\",\"endereco\":\"Endereço transitório\",\"descricao\":\"Prato"
                + " informado pelo usuário\"}",
            usuario)
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.googlePlaceId").value("Place-Case_123"))
        .andExpect(jsonPath("$.nomeEstabelecimento").isEmpty())
        .andExpect(jsonPath("$.endereco").isEmpty());
    assertThat(estabelecimentos.count()).isEqualTo(total);
  }

  @Test
  void visitanteEAdministradorNaoEnviamEUsuarioNaoAnalisa() throws Exception {
    mvc.perform(
            post("/api/me/sugestoes")
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(nova()))
        .andExpect(status().isUnauthorized());
    enviar("/api/me/sugestoes", nova(), admin).andExpect(status().isForbidden());
    mvc.perform(
            post("/api/me/sugestoes")
                .session(usuario)
                .contentType(MediaType.APPLICATION_JSON)
                .content(nova()))
        .andExpect(status().isForbidden());
    mvc.perform(
            put("/api/admin/sugestoes/1")
                .session(usuario)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"APROVADA\"}"))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/admin/sugestoes").session(usuario)).andExpect(status().isForbidden());
  }

  @Test
  void somenteAutorConsultaSugestaoPrivada() throws Exception {
    long id = criar();
    mvc.perform(get("/api/me/sugestoes/" + id).session(usuario)).andExpect(status().isOk());
    mvc.perform(get("/api/me/sugestoes/" + id).session(outra)).andExpect(status().isNotFound());
    mvc.perform(get("/api/me/sugestoes").session(outra)).andExpect(jsonPath("$.length()").value(0));
  }

  @Test
  void validaTipoReferenciaLimitesECamposObrigatorios() throws Exception {
    for (String invalido :
        new String[] {
          "{}",
          nova().replace("NOVO_ESTABELECIMENTO", "MELHORIA_SITE"),
          nova().replace("Novo local", " "),
          nova().replace("Rua B, 2", ""),
          nova().replace("Descrição da sugestão", "x".repeat(2001)),
          "{\"tipo\":\"NOVO_CARDAPIO\",\"descricao\":\"x\"}",
          "{\"tipo\":\"NOVO_CARDAPIO\",\"googlePlaceId\":\"id com espaço\",\"descricao\":\"x\"}",
          "{\"tipo\":\"NOVO_CARDAPIO\",\"estabelecimentoId\":0,\"descricao\":\"x\"}",
          "{\"tipo\":\"NOVO_CARDAPIO\",\"estabelecimentoId\":"
              + estabelecimentoId
              + ",\"googlePlaceId\":\"Place\",\"descricao\":\"x\"}",
          nova().replace("}", ",\"estabelecimentoId\":" + estabelecimentoId + "}")
        }) enviar("/api/me/sugestoes", invalido, usuario).andExpect(status().isBadRequest());
    enviar(
            "/api/me/sugestoes",
            "{\"tipo\":\"NOVO_CARDAPIO\",\"estabelecimentoId\":99999999,\"descricao\":\"x\"}",
            usuario)
        .andExpect(status().isNotFound());
    assertThat(sugestoes.count()).isZero();
  }

  @Test
  void aprovarOuRecusarRegistraRespostaSemAplicarDadosEImpedeReanalise() throws Exception {
    for (String estado : new String[] {"APROVADA", "RECUSADA"}) {
      long id = criar();
      mvc.perform(
              put("/api/admin/sugestoes/" + id)
                  .session(admin)
                  .with(csrf())
                  .contentType(MediaType.APPLICATION_JSON)
                  .content(
                      "{\"status\":\""
                          + estado
                          + "\",\"respostaAdministrador\":\"Análise concluída\"}"))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.status").value(estado))
          .andExpect(jsonPath("$.respostaAdministrador").value("Análise concluída"))
          .andExpect(jsonPath("$.analisadoEm").isNotEmpty());
      mvc.perform(
              put("/api/admin/sugestoes/" + id)
                  .session(admin)
                  .with(csrf())
                  .contentType(MediaType.APPLICATION_JSON)
                  .content("{\"status\":\"APROVADA\"}"))
          .andExpect(status().isConflict());
      mvc.perform(get("/api/admin/sugestoes").param("status", estado).session(admin))
          .andExpect(jsonPath("$.length()").value(1));
    }
    assertThat(estabelecimentos.count()).isEqualTo(1);
    assertThat(cardapios.count()).isZero();
    assertThat(estabelecimentos.findById(estabelecimentoId).orElseThrow().getNome())
        .isEqualTo("Local próprio");
  }

  @Test
  void analiseValidaCsrfEstadoRespostaERegistroInexistente() throws Exception {
    long id = criar();
    for (String body :
        new String[] {
          "{\"status\":\"PENDENTE\"}",
          "{}",
          "{\"status\":\"APROVADA\",\"respostaAdministrador\":\"" + "x".repeat(501) + "\"}"
        })
      mvc.perform(
              put("/api/admin/sugestoes/" + id)
                  .session(admin)
                  .with(csrf())
                  .contentType(MediaType.APPLICATION_JSON)
                  .content(body))
          .andExpect(status().isBadRequest());
    mvc.perform(
            put("/api/admin/sugestoes/" + id)
                .session(admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"APROVADA\"}"))
        .andExpect(status().isForbidden());
    mvc.perform(
            put("/api/admin/sugestoes/99999999")
                .session(admin)
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"APROVADA\"}"))
        .andExpect(status().isNotFound());
  }

  @Test
  void excluirContaPreservaHistoricoAnonimizadoEOutrasContas() throws Exception {
    long id = criar();
    mvc.perform(delete("/api/admin/usuarios/" + usuarioId).session(admin).with(csrf()))
        .andExpect(status().isNoContent());
    em.flush();
    em.clear();
    assertThat(usuarios.existsById(usuarioId)).isFalse();
    assertThat(usuarios.count()).isEqualTo(1);
    mvc.perform(get("/api/admin/sugestoes").session(admin))
        .andExpect(jsonPath("$[0].id").value(id))
        .andExpect(jsonPath("$[0].usuarioId").isEmpty())
        .andExpect(jsonPath("$[0].autor").value("Conta excluída"));
  }

  @Test
  void excluirEstabelecimentoSemOutrosVinculosDesvinculaSomenteSugestao() throws Exception {
    enviar(
            "/api/me/sugestoes",
            "{\"tipo\":\"NOVO_CARDAPIO\",\"estabelecimentoId\":"
                + estabelecimentoId
                + ",\"descricao\":\"Prato próprio\"}",
            usuario)
        .andExpect(status().isCreated());
    mvc.perform(
            delete("/api/admin/estabelecimentos/" + estabelecimentoId).session(admin).with(csrf()))
        .andExpect(status().isNoContent());
    em.flush();
    em.clear();
    assertThat(estabelecimentos.existsById(estabelecimentoId)).isFalse();
    assertThat(sugestoes.count()).isEqualTo(1);
    mvc.perform(get("/api/me/sugestoes").session(usuario))
        .andExpect(jsonPath("$[0].estabelecimentoId").isEmpty())
        .andExpect(jsonPath("$[0].descricao").value("Prato próprio"));
  }

  @Test
  void favoritoContinuaImpedindoExclusaoDeEstabelecimentoComSugestao() throws Exception {
    enviar(
            "/api/me/sugestoes",
            "{\"tipo\":\"NOVO_CARDAPIO\",\"estabelecimentoId\":"
                + estabelecimentoId
                + ",\"descricao\":\"Prato próprio\"}",
            usuario)
        .andExpect(status().isCreated());
    enviar("/api/me/favoritos", "{\"id\":" + estabelecimentoId + "}", outra)
        .andExpect(status().isCreated());
    mvc.perform(
            delete("/api/admin/estabelecimentos/" + estabelecimentoId).session(admin).with(csrf()))
        .andExpect(status().isConflict());
    mvc.perform(get("/api/me/favoritos").session(outra)).andExpect(jsonPath("$.length()").value(1));
    mvc.perform(get("/api/me/sugestoes").session(usuario))
        .andExpect(jsonPath("$[0].estabelecimentoId").value(estabelecimentoId));
  }
}
