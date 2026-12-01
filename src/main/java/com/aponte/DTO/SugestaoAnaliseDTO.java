package com.aponte.DTO;

import com.aponte.Entity.StatusSugestao;
import jakarta.validation.constraints.*;

public record SugestaoAnaliseDTO(
    @NotNull StatusSugestao status, @Size(max = 500) String respostaAdministrador) {}
