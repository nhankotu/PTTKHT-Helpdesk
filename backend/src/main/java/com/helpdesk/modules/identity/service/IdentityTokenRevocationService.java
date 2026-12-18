package com.helpdesk.modules.identity.service;

import com.helpdesk.common.security.PrincipalScopeRefresher;
import com.helpdesk.common.security.TokenRevocationChecker;
import com.helpdesk.modules.identity.repository.AppUserRepository;
import com.helpdesk.modules.identity.repository.SupportTeamRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
public class IdentityTokenRevocationService implements TokenRevocationChecker, PrincipalScopeRefresher {

    private final AppUserRepository appUserRepository;
    private final SupportTeamRepository supportTeamRepository;

    public IdentityTokenRevocationService(AppUserRepository appUserRepository) {
        this(appUserRepository, null);
    }

    @Autowired
    public IdentityTokenRevocationService(
            AppUserRepository appUserRepository,
            SupportTeamRepository supportTeamRepository
    ) {
        this.appUserRepository = appUserRepository;
        this.supportTeamRepository = supportTeamRepository;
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

    @Override
    @Transactional(readOnly = true)
    public Set<Long> findActiveTeamIds(Long userId, boolean supervisor) {
        if (userId == null || supportTeamRepository == null) {
            return Set.of();
        }
        return supervisor ? Set.copyOf(supportTeamRepository.findSupervisedTeamIds(userId))
                : supportTeamRepository.findActiveTeamIdsForUser(userId);
    }
}
