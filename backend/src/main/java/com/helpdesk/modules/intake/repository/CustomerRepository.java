package com.helpdesk.modules.intake.repository;

import com.helpdesk.modules.intake.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface CustomerRepository extends JpaRepository<Customer, Long> {

    Optional<Customer> findByUserId(Long userId);

    List<Customer> findByUserIdIn(Collection<Long> userIds);
}
