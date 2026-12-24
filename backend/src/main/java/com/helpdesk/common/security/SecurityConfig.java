package com.helpdesk.common.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.io.IOException;
import java.net.URI;
import java.time.Clock;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final RateLimitFilter rateLimitFilter;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final List<String> allowedOrigins;
    private final boolean swaggerPublic;

    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            ObjectProvider<RateLimitFilter> rateLimitFilterProvider,
            ObjectMapper objectMapper,
            Clock clock,
            @Value("${app.cors.allowed-origins:http://localhost:5173,http://localhost:3000}") String allowedOriginsCsv,
            @Value("${app.swagger.public:false}") boolean swaggerPublic
    ) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.rateLimitFilter = rateLimitFilterProvider != null ? rateLimitFilterProvider.getIfAvailable() : null;
        this.objectMapper = objectMapper;
        this.clock = clock;
        this.swaggerPublic = swaggerPublic;
        this.allowedOrigins = Arrays.stream(allowedOriginsCsv.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .toList();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(eh -> eh
                        .authenticationEntryPoint((req, res, ex) ->
                                writeProblem(res, req, HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED,
                                        "Phiên đăng nhập không hợp lệ hoặc đã hết hạn."))
                        .accessDeniedHandler((req, res, ex) ->
                                writeProblem(res, req, HttpStatus.FORBIDDEN, ErrorCode.FORBIDDEN,
                                        "Bạn không có quyền truy cập tài nguyên này.")))
                .authorizeHttpRequests(auth -> {
                    // Actuator Health
                    auth.requestMatchers("/actuator/health").permitAll();
                    // OpenAPI & Swagger UI (only when enabled)
                    if (swaggerPublic) {
                        auth.requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll();
                    }
                    // Public Auth endpoints
                    auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/auth/refresh").permitAll()
                            // Public Reference Data & Public KB & Web Intake / External Webhooks
                            .requestMatchers(HttpMethod.GET, "/api/v1/products", "/api/v1/categories", "/api/v1/customer/kb/articles/**").permitAll()
                            .requestMatchers("/api/v1/guest/chat", "/api/v1/guest/chat/finish", "/api/v1/guest/cart", "/api/v1/products/*/comments").permitAll()
                            .requestMatchers("/api/v1/customer/chat", "/api/v1/customer/chat/finish", "/api/v1/customer/chat/claim", "/api/v1/customer/cart", "/api/v1/customer/cart/merge").hasRole("CUSTOMER")
                            .requestMatchers(HttpMethod.GET, "/api/v1/webhooks/facebook/messenger").permitAll()
                            .requestMatchers(HttpMethod.POST, "/api/v1/intake/web-requests", "/api/v1/webhooks/**").permitAll()
                            // Customer Portal (strictly CUSTOMER)
                            .requestMatchers("/api/v1/customer/tickets/**").hasRole("CUSTOMER")
                            .requestMatchers("/api/v1/department/**").hasRole("DEPARTMENT_SUPERVISOR")
                            .requestMatchers(HttpMethod.GET, "/api/v1/tickets/*", "/api/v1/tickets/*/messages",
                                    "/api/v1/tickets/*/handoff").hasAnyRole("AGENT", "SUPERVISOR", "DEPARTMENT_SUPERVISOR")
                            .requestMatchers(HttpMethod.POST, "/api/v1/tickets/*/messages", "/api/v1/tickets/*/messages/*/retry",
                                    "/api/v1/tickets/*/transfer").hasAnyRole("AGENT", "SUPERVISOR", "DEPARTMENT_SUPERVISOR")
                            .requestMatchers(HttpMethod.GET, "/api/v1/staff/purchases/**").hasAnyRole("AGENT", "SUPERVISOR", "DEPARTMENT_SUPERVISOR")
                            .requestMatchers("/api/v1/tickets/**").hasAnyRole("AGENT", "SUPERVISOR")
                            .requestMatchers("/api/v1/notifications/**", "/api/v1/ai/**", "/api/v1/kb/**").hasAnyRole("AGENT", "SUPERVISOR")
                            .requestMatchers(HttpMethod.GET, "/api/v1/routing/tickets/*/classifications").hasAnyRole("AGENT", "SUPERVISOR")
                            .requestMatchers("/api/v1/reports/**", "/api/v1/routing/**", "/api/v1/sla/**",
                                    "/api/v1/admin/routing/**", "/api/v1/admin/sla/**", "/api/v1/admin/categories/**",
                                    "/api/v1/admin/teams/**").hasRole("SUPERVISOR")
                            .requestMatchers(HttpMethod.POST, "/api/v1/admin/users").hasRole("SUPERVISOR")
                            .requestMatchers(HttpMethod.GET, "/api/v1/admin/users", "/api/v1/admin/channels", "/api/v1/admin/inbound-events").hasRole("SUPERVISOR")
                            .requestMatchers("/api/v1/admin/**").hasRole("SUPERVISOR")
                            // Attachments (upload/download checked in service layer)
                            .requestMatchers("/api/v1/attachments/**").authenticated()
                            // All other endpoints require authentication
                            .anyRequest().authenticated();
                })
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        if (rateLimitFilter != null) {
            http.addFilterBefore(rateLimitFilter, JwtAuthenticationFilter.class);
        }

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Idempotency-Key", "X-Request-Id"));
        config.setExposedHeaders(List.of("X-Request-Id"));
        config.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    private void writeProblem(
            HttpServletResponse response,
            HttpServletRequest request,
            HttpStatus status,
            ErrorCode errorCode,
            String detail
    ) throws IOException {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(status, detail);
        pd.setTitle(status.getReasonPhrase());
        pd.setType(URI.create("https://helpdesk.local/errors/" + errorCode.name().toLowerCase().replace('_', '-')));
        pd.setInstance(URI.create(request.getRequestURI()));
        pd.setProperty("errorCode", errorCode.name());
        pd.setProperty("timestamp", Instant.now(clock).toString());
        pd.setProperty("traceId", "req-" + UUID.randomUUID().toString().substring(0, 8));

        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        objectMapper.writeValue(response.getWriter(), pd);
    }
}
