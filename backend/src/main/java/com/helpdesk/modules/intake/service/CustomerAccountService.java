package com.helpdesk.modules.intake.service;

import com.helpdesk.modules.identity.service.CustomerAccountPort;
import com.helpdesk.modules.intake.entity.Customer;
import com.helpdesk.modules.intake.repository.CustomerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class CustomerAccountService implements CustomerAccountPort {

    private final CustomerRepository customerRepository;

    public CustomerAccountService(CustomerRepository customerRepository) {
        this.customerRepository = customerRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Long> findCustomerIdByUserId(Long userId) {
        return customerRepository.findByUserId(userId).map(Customer::getId);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Long, Long> findCustomerIdsByUserIds(Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, Long> result = new HashMap<>();
        for (Customer c : customerRepository.findByUserIdIn(userIds)) {
            if (c.getUserId() != null) {
                result.put(c.getUserId(), c.getId());
            }
        }
        return result;
    }

    @Override
    @Transactional
    public Long createVerifiedCustomerForUser(Long userId, String fullName, String email, String phone) {
        return customerRepository.findByUserId(userId)
                .map(Customer::getId)
                .orElseGet(() -> customerRepository.save(
                        new Customer(userId, fullName, email, phone, true)
                ).getId());
    }
}
