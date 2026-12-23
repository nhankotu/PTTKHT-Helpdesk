package com.helpdesk.common.security;

import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtTokenProvider jwtTokenProvider;
    private final TokenRevocationChecker tokenRevocationChecker;
    private final PrincipalScopeRefresher principalScopeRefresher;

    public JwtAuthenticationFilter(JwtTokenProvider jwtTokenProvider) {
        this(jwtTokenProvider, null, null);
    }

    public JwtAuthenticationFilter(
            JwtTokenProvider jwtTokenProvider,
            ObjectProvider<TokenRevocationChecker> tokenRevocationCheckerProvider
    ) {
        this(jwtTokenProvider, tokenRevocationCheckerProvider, null);
    }

    @Autowired
    public JwtAuthenticationFilter(
            JwtTokenProvider jwtTokenProvider,
            ObjectProvider<TokenRevocationChecker> tokenRevocationCheckerProvider,
            ObjectProvider<PrincipalScopeRefresher> principalScopeRefresherProvider
    ) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.tokenRevocationChecker = tokenRevocationCheckerProvider != null
                ? tokenRevocationCheckerProvider.getIfAvailable()
                : null;
        this.principalScopeRefresher = principalScopeRefresherProvider != null
                ? principalScopeRefresherProvider.getIfAvailable()
                : null;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            String token = header.substring(BEARER_PREFIX.length()).trim();
            try {
                HelpdeskUserPrincipal principal = jwtTokenProvider.parseAccessToken(token);
                if (tokenRevocationChecker != null
                        && !tokenRevocationChecker.isAccessTokenActive(principal.userId(), principal.tokenVersion())) {
                    SecurityContextHolder.clearContext();
                } else {
                    HelpdeskUserPrincipal effectivePrincipal = refreshTeamScopeIfNeeded(principal);
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(
                                    effectivePrincipal, null, effectivePrincipal.getAuthorities());
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            } catch (JwtException | IllegalArgumentException ex) {
                SecurityContextHolder.clearContext();
            }
        }
        filterChain.doFilter(request, response);
    }

    private HelpdeskUserPrincipal refreshTeamScopeIfNeeded(HelpdeskUserPrincipal principal) {
        if (principalScopeRefresher == null) {
            return principal;
        }
        boolean managesTeams = principal.hasRole("SUPERVISOR") || principal.hasRole("DEPARTMENT_SUPERVISOR");
        if (!principal.hasRole("AGENT") && !managesTeams) {
            return principal;
        }
        Set<Long> liveTeamIds = principalScopeRefresher.findActiveTeamIds(principal.userId(), managesTeams);
        return new HelpdeskUserPrincipal(
                principal.userId(),
                principal.email(),
                principal.roles(),
                liveTeamIds,
                principal.customerId(),
                principal.tokenVersion()
        );
    }
}
