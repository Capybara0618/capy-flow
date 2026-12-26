package cn.capyflow.studio;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@Configuration
class AccessConfig {
    private final Environment env;
    private final String allowedId;
    final boolean githubEnabled;

    AccessConfig(Environment env) {
        this.env = env;
        allowedId = env.getProperty("CAPY_GITHUB_AUTHOR_ID", "");
        githubEnabled = allowedId.matches("[1-9][0-9]*")
            && !env.getProperty("CAPY_GITHUB_CLIENT_ID", "").isBlank()
            && !env.getProperty("CAPY_GITHUB_SECRET", "").isBlank();
        if ("live".equals(env.getProperty("CAPY_DEPLOY")) &&
            (!githubEnabled || !"https://capyflow.cn".equals(env.getProperty("CAPY_ORIGIN")) ||
             !env.getProperty("server.servlet.session.cookie.secure", Boolean.class, false))) {
            throw new IllegalStateException("正式站需要指定 GitHub 作者、正式地址和 HTTPS 会话");
        }
    }

    @Bean BCryptPasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean UserDetailsService author(BCryptPasswordEncoder encoder) throws IOException {
        String hash = env.getProperty("CAPY_OWNER_HASH", "");
        if (hash.isBlank()) {
            String code = Files.readString(Path.of(env.getRequiredProperty("CAPY_OWNER_FILE"))).strip();
            if (code.length() < 20 || code.length() > 64) throw new IllegalStateException("请重新生成本机作者登录码");
            hash = encoder.encode(code);
        }
        return new InMemoryUserDetailsManager(User.withUsername("author").password(hash).roles("AUTHOR").build());
    }

    static OAuth2User verifiedAuthor(OAuth2User user, String id) {
        Object actual = user.getAttribute("id");
        if (!(actual instanceof Number) || !id.equals(actual.toString())) {
            throw new OAuth2AuthenticationException("wrong_author");
        }
        return new DefaultOAuth2User(List.of(new SimpleGrantedAuthority("ROLE_AUTHOR")),
            Map.of("id", actual), "id");
    }

    private ClientRegistrationRepository github() {
        var registration = CommonOAuth2Provider.GITHUB.getBuilder("github")
            .clientId(env.getRequiredProperty("CAPY_GITHUB_CLIENT_ID"))
            .clientSecret(env.getRequiredProperty("CAPY_GITHUB_SECRET"))
            .scope("read:user")
            .redirectUri(env.getRequiredProperty("CAPY_ORIGIN") + "/api/login/oauth2/code/github")
            .build();
        return new InMemoryClientRegistrationRepository(registration);
    }

    @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/session", "/api/public/**", "/api/media/**", "/api/login",
                    "/api/logout", "/api/oauth2/**", "/api/login/oauth2/**").permitAll()
                .requestMatchers("/api/owner/**").hasRole("AUTHOR")
                .anyRequest().denyAll())
            .requestCache(cache -> cache.disable())
            .exceptionHandling(config -> config
                .authenticationEntryPoint((req, res, ex) -> res.setStatus(401))
                .accessDeniedHandler((req, res, ex) -> res.setStatus(403)))
            .formLogin(form -> form
                .loginPage("/studio/").loginProcessingUrl("/api/login")
                .successHandler((req, res, auth) -> res.setStatus(204))
                .failureHandler((req, res, ex) -> res.setStatus(401)))
            .logout(logout -> logout.logoutUrl("/api/logout")
                .invalidateHttpSession(true).clearAuthentication(true)
                .deleteCookies("CAPY_STUDIO")
                .logoutSuccessHandler((req, res, auth) -> res.setStatus(204)));

        if (githubEnabled) {
            var service = new DefaultOAuth2UserService();
            http.oauth2Login(oauth -> oauth.clientRegistrationRepository(github())
                .loginPage("/studio/")
                .authorizationEndpoint(a -> a.baseUri("/api/oauth2/authorization"))
                .redirectionEndpoint(r -> r.baseUri("/api/login/oauth2/code/*"))
                .userInfoEndpoint(u -> u.userService(req -> verifiedAuthor(service.loadUser(req), allowedId)))
                .successHandler((req, res, auth) -> res.sendRedirect("/studio/"))
                .failureHandler((req, res, ex) -> {
                    boolean wrong = ex instanceof OAuth2AuthenticationException e
                        && "wrong_author".equals(e.getError().getErrorCode());
                    res.sendRedirect("/studio/?login=" + (wrong ? "mismatch" : "cancelled"));
                }));
        }
        return http.build();
    }

    static boolean owner(Authentication auth) {
        return auth != null && auth.isAuthenticated() && auth.getAuthorities().stream()
            .anyMatch(a -> "ROLE_AUTHOR".equals(a.getAuthority()));
    }
}

@RestController
class SessionApi {
    private final AccessConfig config;
    SessionApi(AccessConfig config) { this.config = config; }

    @GetMapping("/api/session")
    Map<String, Object> session(Authentication auth, CsrfToken token) {
        return Map.of("authenticated", AccessConfig.owner(auth), "githubEnabled", config.githubEnabled,
            "csrf", token.getToken());
    }
}
