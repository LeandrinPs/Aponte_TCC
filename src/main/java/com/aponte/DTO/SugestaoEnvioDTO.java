package com.aponte.DTO;

import com.aponte.Entity.TipoSugestao;
import jakarta.validation.constraints.*;

public record SugestaoEnvioDTO(
    @NotNull TipoSugestao tipo,
    @Positive Long estabelecimentoId,
    @Size(max = 255) @Pattern(regexp = "\\S+") String googlePlaceId,
    @Size(max = 100) String nomeEstabelecimento,
    @Size(max = 300) String endereco,
    @NotBlank @Size(max = 2000) String descricao) {}
