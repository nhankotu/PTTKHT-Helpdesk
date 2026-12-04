package com.helpdesk.modules.identity.service;

import com.helpdesk.common.security.TokenRevocationChecker;
import com.helpdesk.modules.identity.repository.AppUserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class IdentityTokenRevocationService implements TokenRevocationChecker {

    private final AppUserRepository appUserRepository;

    public IdentityTokenRevocationService(AppUserRepository appUserRepository) {
        this.appUserRepository = appUserRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isAccessTokenActive(Long userId, int tokenVersion) {
        if (userId == null) {
            return false;
        }
        return appUserRepository.findById(userId)
                .map(user -> user.isActive() && user.getTokenVersion() == tokenVersion)
                .orElse(false);
    }
}
