package com.aponte.DTO;

import com.aponte.Entity.*;
import java.time.Instant;

public record SugestaoDTO(
    Long id,
    Long usuarioId,
    String autor,
    TipoSugestao tipo,
    Long estabelecimentoId,
    String googlePlaceId,
    String nomeEstabelecimento,
    String endereco,
    String descricao,
    StatusSugestao status,
    String respostaAdministrador,
    Instant criadoEm,
    Instant analisadoEm) {
  public static SugestaoDTO de(Sugestao s) {
    var e = s.getEstabelecimento();
    var u = s.getUsuario();
    return new SugestaoDTO(
        s.getId(),
        u == null ? null : u.getId(),
        u == null ? "Conta excluída" : u.getNome(),
        s.getTipo(),
        e == null ? null : e.getId(),
        s.getGooglePlaceId(),
        e == null ? s.getNomeEstabelecimento() : e.getNome(),
        s.getEndereco(),
        s.getDescricao(),
        s.getStatus(),
        s.getRespostaAdministrador(),
        s.getCriadoEm(),
        s.getAnalisadoEm());
  }
}
