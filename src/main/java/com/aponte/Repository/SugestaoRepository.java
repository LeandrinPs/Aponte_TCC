package com.aponte.Repository;

import com.aponte.Entity.*;
import jakarta.persistence.LockModeType;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface SugestaoRepository extends JpaRepository<Sugestao, Long> {
  @EntityGraph(attributePaths = {"usuario", "estabelecimento"})
  List<Sugestao> findByUsuario_IdOrderByCriadoEmDescIdDesc(Long id);

  @EntityGraph(attributePaths = {"usuario", "estabelecimento"})
  List<Sugestao> findByStatusOrderByCriadoEmDescIdDesc(StatusSugestao status);

  @EntityGraph(attributePaths = {"usuario", "estabelecimento"})
  List<Sugestao> findAllByOrderByCriadoEmDescIdDesc();

  Optional<Sugestao> findByIdAndUsuario_Id(Long id, Long usuarioId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select s from Sugestao s where s.id=:id")
  Optional<Sugestao> buscarParaAnalisar(@Param("id") Long id);

  List<Sugestao> findByEstabelecimento_Id(Long id);
}
