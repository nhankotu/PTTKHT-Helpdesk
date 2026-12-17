package com.helpdesk.modules.identity;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.modules.identity.dto.ChangePasswordRequest;
import com.helpdesk.modules.identity.entity.AppUser;
import com.helpdesk.modules.identity.repository.AppUserRepository;
import com.helpdesk.modules.identity.repository.RefreshTokenRepository;
import com.helpdesk.modules.identity.service.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ChangePasswordTest {
    private final AppUserRepository users = mock(AppUserRepository.class);
    private final RefreshTokenRepository tokens = mock(RefreshTokenRepository.class);
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private final AppUser user = new AppUser("Test", "user@test.local", encoder.encode("previous"), null);
    private final AuthService service;

    @SuppressWarnings("unchecked")
    ChangePasswordTest() {
        ObjectProvider<RefreshTokenRepository> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(tokens);
        when(users.findForUpdateById(1L)).thenReturn(Optional.of(user));
        when(users.findById(1L)).thenReturn(Optional.of(user));
        service = new AuthService(users, null, null, encoder, null, null, provider,
                Clock.fixed(Instant.EPOCH, ZoneOffset.UTC));
    }

    @Test
    void rejectsWrongCurrentOrUnchangedPassword() {
        for (String current : new String[]{"wrong", "previous"}) {
            assertThrows(BusinessException.class, () ->
                    service.changePassword(1L, new ChangePasswordRequest(current, "previous")));
        }
        assertTrue(encoder.matches("previous", user.getPasswordHash()));
        assertEquals(0, user.getTokenVersion());
        verifyNoInteractions(tokens);
    }

    @Test
    void replacesHashAndRevokesSessions() {
        service.changePassword(1L, new ChangePasswordRequest("previous", "replacement"));
        assertTrue(encoder.matches("replacement", user.getPasswordHash()));
        assertFalse(encoder.matches("previous", user.getPasswordHash()));
        assertEquals(1, user.getTokenVersion());
        verify(tokens).revokeAllActiveByUserId(1L, Instant.EPOCH);
    }
}
