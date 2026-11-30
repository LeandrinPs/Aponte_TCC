package com.aponte.Service;

import com.aponte.DTO.*;
import com.aponte.Entity.Usuario;
import com.aponte.Exception.*;
import com.aponte.Repository.*;
import com.aponte.Security.AcessoAtual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.annotation.Validated;

@Service
@Validated
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UsuarioService {
  private final UsuarioRepository usuarios;
  private final FavoritosRepository favoritos;
  private final AvaliacaoRepository avaliacoes;
  private final PasswordEncoder senhas;
  private final AcessoAtual acesso;
  private final ImagensService imagens;
  private final SugestaoRepository sugestoes;

  @Transactional
  public UsuarioDTO cadastrar(@NotNull @Valid UsuarioCadastroDTO dados) {
    validarTamanhoSenha(dados.senha());
    String email = normalizarEmail(dados.email());
    if (usuarios.existsByEmailIgnoreCase(email))
      throw new ConflitoException("E-mail já cadastrado");
    Usuario usuario = new Usuario();
    usuario.setNome(dados.nome().strip());
    usuario.setEmail(email);
    usuario.setSenha(senhas.encode(dados.senha()));
    return UsuarioDTO.de(Persistencia.gravar(() -> usuarios.saveAndFlush(usuario)));
  }

  public UsuarioDTO buscarPorId(@NotNull @Positive Long id) {
    acesso.exigirProprioOuAdministrador(id);
    return UsuarioDTO.de(exigirExistente(id));
  }

  public UsuarioDTO buscarMeuPerfil() {
    return UsuarioDTO.de(exigirExistente(acesso.usuarioId()));
  }

  public UsuarioDTO buscarPorEmail(@NotBlank @Email @Size(max = 50) String email) {
    acesso.exigirAdministrador();
    return UsuarioDTO.de(
        usuarios
            .findByEmailIgnoreCase(normalizarEmail(email))
            .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado")));
  }

  public List<UsuarioDTO> listar() {
    acesso.exigirAdministrador();
    return usuarios.findAll().stream().map(UsuarioDTO::de).toList();
  }

  public boolean existeEmail(@NotBlank @Email @Size(max = 50) String email) {
    acesso.exigirAdministrador();
    return usuarios.existsByEmailIgnoreCase(normalizarEmail(email));
  }

  @Transactional
  public UsuarioDTO atualizarMeuPerfil(@NotNull @Valid UsuarioAtualizacaoDTO dados) {
    return atualizar(exigirParaAtualizar(acesso.usuarioId()), dados);
  }

  @Transactional
  public UsuarioDTO atualizarComoAdministrador(
      @NotNull @Positive Long id, @NotNull @Valid UsuarioAtualizacaoDTO dados) {
    acesso.exigirAdministrador();
    return atualizar(exigirParaAtualizar(id), dados);
  }

  @Transactional
  public void alterarMinhaSenha(
      @NotBlank String senhaAtual, @NotBlank @Size(min = 8, max = 72) String novaSenha) {
    Usuario usuario = exigirParaAtualizar(acesso.usuarioId());
    if (usuario.getSenha() == null || !senhas.matches(senhaAtual, usuario.getSenha())) {
      throw new AccessDeniedException("Senha atual incorreta");
    }
    validarTamanhoSenha(novaSenha);
    usuario.setSenha(senhas.encode(novaSenha));
    Persistencia.gravar(() -> usuarios.saveAndFlush(usuario));
  }

  public EstadoExclusaoDTO verificarExclusao(@NotNull @Positive Long id) {
    acesso.exigirAdministrador();
    exigirExistente(id);
    long f = favoritos.countByUsuario_Id(id), a = avaliacoes.countByUsuario_Id(id);
    return new EstadoExclusaoDTO(
        true,
        "A conta, seus "
            + f
            + " favoritos e "
            + a
            + " avaliações serão removidos. A autoria das sugestões será desvinculada, mantendo o"
            + " histórico. Dados de outras contas serão preservados.",
        f,
        a,
        0);
  }

  @Transactional
  public void excluir(@NotNull @Positive Long id) {
    acesso.exigirAdministrador();
    Usuario usuario = exigirParaAtualizar(id);
    Persistencia.executar(
        () -> {
          sugestoes.findByUsuario_IdOrderByCriadoEmDescIdDesc(id).forEach(s -> s.setUsuario(null));
          sugestoes.flush();
          favoritos.deleteByUsuario_Id(id);
          avaliacoes.deleteByUsuario_Id(id);
          usuarios.delete(usuario);
          usuarios.flush();
        });
    imagens.removerAposConfirmacao(usuario.getFotoPerfil());
  }

  private UsuarioDTO atualizar(Usuario usuario, UsuarioAtualizacaoDTO dados) {
    String email = normalizarEmail(dados.email());
    if (usuarios.existsByEmailIgnoreCaseAndIdNot(email, usuario.getId())) {
      throw new ConflitoException("E-mail já cadastrado");
    }
    usuario.setNome(dados.nome().strip());
    usuario.setEmail(email);
    if (dados.cidade() != null)
      usuario.setCidade(dados.cidade().isBlank() ? null : dados.cidade().strip());
    if (dados.estado() != null)
      usuario.setEstado(dados.estado().isBlank() ? null : dados.estado().toUpperCase(Locale.ROOT));
    return UsuarioDTO.de(Persistencia.gravar(() -> usuarios.saveAndFlush(usuario)));
  }

  @Transactional
  public UsuarioDTO definirFoto(@NotNull org.springframework.web.multipart.MultipartFile arquivo) {
    Usuario u =
        usuarios
            .buscarParaAtualizar(acesso.usuarioId())
            .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
    String nova = imagens.salvar(arquivo);
    imagens.removerSeRollback(nova);
    String antiga = u.getFotoPerfil();
    u.setFotoPerfil(nova);
    var resultado = UsuarioDTO.de(Persistencia.gravar(() -> usuarios.saveAndFlush(u)));
    imagens.removerAposConfirmacao(antiga);
    return resultado;
  }

  @Transactional
  public void removerFoto() {
    Usuario u =
        usuarios
            .buscarParaAtualizar(acesso.usuarioId())
            .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
    String antiga = u.getFotoPerfil();
    u.setFotoPerfil(null);
    Persistencia.gravar(() -> usuarios.saveAndFlush(u));
    imagens.removerAposConfirmacao(antiga);
  }

  private Usuario exigirParaAtualizar(Long id) {
    return usuarios
        .buscarParaAtualizar(id)
        .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
  }

  private Usuario exigirExistente(Long id) {
    return usuarios
        .findById(id)
        .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário não encontrado"));
  }

  private static String normalizarEmail(String email) {
    return email.strip().toLowerCase(Locale.ROOT);
  }

  private static void validarTamanhoSenha(String senha) {
    if (senha.getBytes(StandardCharsets.UTF_8).length > 72) {
      throw new IllegalArgumentException("A senha deve ter no máximo 72 bytes em UTF-8");
    }
  }
}
