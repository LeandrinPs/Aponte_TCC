package com.aponte.Entity;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(
    name = "sugestoes",
    indexes = {
      @Index(name = "idx_sugestao_usuario_data", columnList = "id_user,criado_em"),
      @Index(name = "idx_sugestao_status_data", columnList = "status,criado_em")
    })
@Getter
@Setter
public class Sugestao {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  // Vínculos opcionais para preservar o histórico ao excluir uma conta/cadastro.
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "id_user")
  private Usuario usuario;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 40)
  private TipoSugestao tipo;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "id_estabelecimento")
  private Estabelecimentos estabelecimento;

  @Column(name = "google_place_id", length = 255)
  private String googlePlaceId;

  @Column(name = "nome_estabelecimento", length = 100)
  private String nomeEstabelecimento;

  @Column(length = 300)
  private String endereco;

  @Column(nullable = false, length = 2000)
  private String descricao;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 10)
  private StatusSugestao status = StatusSugestao.PENDENTE;

  @Column(name = "resposta_administrador", length = 500)
  private String respostaAdministrador;

  @Column(name = "criado_em", nullable = false, updatable = false)
  private Instant criadoEm;

  @Column(name = "analisado_em")
  private Instant analisadoEm;

  @PrePersist
  void criada() {
    if (criadoEm == null) criadoEm = Instant.now();
  }
}
