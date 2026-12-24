package com.helpdesk.modules.identity.repository;

import com.helpdesk.modules.identity.entity.ChannelAccount;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.Optional;

public interface ChannelAccountRepository extends JpaRepository<ChannelAccount, Long> {

    @EntityGraph(attributePaths = "channel")
    Optional<ChannelAccount> findByAccountCode(String accountCode);

    @EntityGraph(attributePaths = "channel")
    java.util.List<ChannelAccount> findAllByOrderByIdAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from ChannelAccount a join fetch a.channel where a.accountCode = :code")
    Optional<ChannelAccount> lockByAccountCode(@Param("code") String code);

    @EntityGraph(attributePaths = "channel")
    @Query("select a from ChannelAccount a where a.id = :id")
    Optional<ChannelAccount> findWithChannelById(@Param("id") Long id);

    boolean existsByAccountCode(String accountCode);
}
