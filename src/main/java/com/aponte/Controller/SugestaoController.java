package com.aponte.Controller;

import com.aponte.DTO.*;
import com.aponte.Entity.StatusSugestao;
import com.aponte.Service.SugestaoService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class SugestaoController {
  private final SugestaoService sugestoes;

  @PostMapping("/api/me/sugestoes")
  @ResponseStatus(HttpStatus.CREATED)
  public SugestaoDTO enviar(@Valid @RequestBody SugestaoEnvioDTO dados) {
    return sugestoes.enviar(dados);
  }

  @GetMapping("/api/me/sugestoes")
  public List<SugestaoDTO> minhas() {
    return sugestoes.minhas();
  }

  @GetMapping("/api/me/sugestoes/{id}")
  public SugestaoDTO minha(@PathVariable Long id) {
    return sugestoes.minha(id);
  }

  @GetMapping("/api/admin/sugestoes")
  public List<SugestaoDTO> listar(@RequestParam(required = false) StatusSugestao status) {
    return sugestoes.listar(status);
  }

  @PutMapping("/api/admin/sugestoes/{id}")
  public SugestaoDTO analisar(@PathVariable Long id, @Valid @RequestBody SugestaoAnaliseDTO dados) {
    return sugestoes.analisar(id, dados);
  }
}
