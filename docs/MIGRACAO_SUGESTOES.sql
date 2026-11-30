-- MySQL: revisão e execução manual, se necessário. NÃO executado por esta entrega.
-- Cria somente a nova estrutura; nenhuma tabela existente é alterada ou esvaziada.
CREATE TABLE IF NOT EXISTS sugestoes (
  id BIGINT NOT NULL AUTO_INCREMENT,
  id_user BIGINT NULL,
  tipo ENUM('NOVO_ESTABELECIMENTO','ATUALIZACAO_ESTABELECIMENTO','NOVO_CARDAPIO','ATUALIZACAO_CARDAPIO') NOT NULL,
  id_estabelecimento BIGINT NULL,
  google_place_id VARCHAR(255) NULL,
  nome_estabelecimento VARCHAR(100) NULL,
  endereco VARCHAR(300) NULL,
  descricao VARCHAR(2000) NOT NULL,
  status ENUM('PENDENTE','APROVADA','RECUSADA') NOT NULL,
  resposta_administrador VARCHAR(500) NULL,
  criado_em DATETIME(6) NOT NULL,
  analisado_em DATETIME(6) NULL,
  PRIMARY KEY (id),
  INDEX idx_sugestao_usuario_data (id_user, criado_em),
  INDEX idx_sugestao_status_data (status, criado_em),
  CONSTRAINT fk_sugestao_usuario FOREIGN KEY (id_user) REFERENCES usuario (id_user),
  CONSTRAINT fk_sugestao_estabelecimento FOREIGN KEY (id_estabelecimento) REFERENCES estabelecimentos (id_estabelecimento)
);
