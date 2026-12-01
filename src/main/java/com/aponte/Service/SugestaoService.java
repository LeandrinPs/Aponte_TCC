package com.aponte.Service;

import com.aponte.DTO.*;
import com.aponte.Entity.*;
import com.aponte.Exception.*;
import com.aponte.Repository.*;
import com.aponte.Security.AcessoAtual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.annotation.Validated;

@Service
@Validated
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SugestaoService {
  private final SugestaoRepository sugestoes;
  private final UsuarioRepository usuarios;
  private final EstabelecimentosRepository estabelecimentos;
  private final AcessoAtual acesso;

  @Transactional
  public SugestaoDTO enviar(@NotNull @Valid SugestaoEnvioDTO dados) {
    // Mesmo bloqueio da exclusão de usuário: evita criar um vínculo durante a remoção da conta.
    var usuario =
        usuarios
            .buscarParaAtualizar(acesso.usuarioId())
            .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
    var s = new Sugestao();
    s.setUsuario(usuario);
    s.setTipo(dados.tipo());
    s.setDescricao(dados.descricao().strip());
    if (dados.tipo() == TipoSugestao.NOVO_ESTABELECIMENTO) {
      if (dados.estabelecimentoId() != null || dados.googlePlaceId() != null)
        throw new IllegalArgumentException("Novo estabelecimento deve ser informado manualmente");
      if (dados.nomeEstabelecimento() == null
          || dados.nomeEstabelecimento().isBlank()
          || dados.endereco() == null
          || dados.endereco().isBlank())
        throw new IllegalArgumentException("Informe nome e endereço do novo estabelecimento");
      s.setNomeEstabelecimento(dados.nomeEstabelecimento().strip());
      s.setEndereco(dados.endereco().strip());
    } else {
      if ((dados.estabelecimentoId() == null) == (dados.googlePlaceId() == null))
        throw new IllegalArgumentException("Informe uma única referência ao estabelecimento");
      if (dados.estabelecimentoId() != null) {
        var e =
            estabelecimentos
                .buscarParaAtualizar(dados.estabelecimentoId())
                .orElseThrow(
                    () -> new RecursoNaoEncontradoException("Estabelecimento não encontrado"));
        if (e.getGooglePlaceId() != null) s.setGooglePlaceId(e.getGooglePlaceId());
        else s.setEstabelecimento(e);
      } else s.setGooglePlaceId(dados.googlePlaceId());
      // Não copiar nomes, endereços ou respostas do Places para a sugestão.
    }
    return SugestaoDTO.de(Persistencia.gravar(() -> sugestoes.saveAndFlush(s)));
  }

  public List<SugestaoDTO> minhas() {
    return sugestoes.findByUsuario_IdOrderByCriadoEmDescIdDesc(acesso.usuarioId()).stream()
        .map(SugestaoDTO::de)
        .toList();
  }

  public SugestaoDTO minha(@NotNull @Positive Long id) {
    return SugestaoDTO.de(
        sugestoes
            .findByIdAndUsuario_Id(id, acesso.usuarioId())
            .orElseThrow(() -> new RecursoNaoEncontradoException("Sugestão não encontrada")));
  }

  public List<SugestaoDTO> listar(StatusSugestao status) {
    acesso.exigirAdministrador();
    return (status == null
            ? sugestoes.findAllByOrderByCriadoEmDescIdDesc()
            : sugestoes.findByStatusOrderByCriadoEmDescIdDesc(status))
        .stream().map(SugestaoDTO::de).toList();
  }

  @Transactional
  public SugestaoDTO analisar(
      @NotNull @Positive Long id, @NotNull @Valid SugestaoAnaliseDTO dados) {
    acesso.exigirAdministrador();
    if (dados.status() == StatusSugestao.PENDENTE)
      throw new IllegalArgumentException("Escolha aprovar ou recusar");
    var s =
        sugestoes
            .buscarParaAnalisar(id)
            .orElseThrow(() -> new RecursoNaoEncontradoException("Sugestão não encontrada"));
    if (s.getStatus() != StatusSugestao.PENDENTE)
      throw new ConflitoException("Esta sugestão já foi analisada");
    s.setStatus(dados.status());
    s.setAnalisadoEm(Instant.now());
    s.setRespostaAdministrador(
        dados.respostaAdministrador() == null ? null : dados.respostaAdministrador().strip());
    // Aprovar registra somente a decisão; nunca aplica dados no estabelecimento/cardápio.
    return SugestaoDTO.de(Persistencia.gravar(() -> sugestoes.saveAndFlush(s)));
  }
}
