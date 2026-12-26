package cn.capyflow.studio;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import static org.junit.jupiter.api.Assertions.*;

class RulesTest {
    private DefaultOAuth2User github(long id) {
        return new DefaultOAuth2User(List.of(new SimpleGrantedAuthority("OAUTH2_USER")),
            Map.of("id",id,"login","same-display-name"), "id");
    }

    @Test void githubAuthorIsSelectedByNumericId() {
        var author = AccessConfig.verifiedAuthor(github(12345), "12345");
        assertTrue(author.getAuthorities().contains(new SimpleGrantedAuthority("ROLE_AUTHOR")));
        assertEquals(Set.of("id"),author.getAttributes().keySet());
        assertThrows(OAuth2AuthenticationException.class, () -> AccessConfig.verifiedAuthor(github(98765), "12345"));
        assertThrows(OAuth2AuthenticationException.class, () -> AccessConfig.verifiedAuthor(github(12345), ""));
    }

    @Test void partialConfigurationKeepsGithubOff() {
        var env = new MockEnvironment().withProperty("CAPY_GITHUB_CLIENT_ID","fictitious-id");
        assertFalse(new AccessConfig(env).githubEnabled);
        env.setProperty("CAPY_GITHUB_SECRET", "fixture");
        env.setProperty("CAPY_GITHUB_AUTHOR_ID", "nickname");
        assertFalse(new AccessConfig(env).githubEnabled);
        env.setProperty("CAPY_GITHUB_AUTHOR_ID", "12345");
        assertTrue(new AccessConfig(env).githubEnabled);
    }

    @Test void articleValidationAllowsAnUnfinishedDraft() {
        var blank = new Draft("", "", "tech", "", "");
        assertDoesNotThrow(blank::check);
        assertThrows(Problem.class,blank::checkPublication);
        assertThrows(Problem.class, () -> new Draft("a","b","none","","").check());
        assertThrows(Problem.class, () -> new Draft("文".repeat(121),"b","tech","","").check());
        assertDoesNotThrow(()->new Draft("晚安🌛", "诗歌", "essay", "", "").checkPublication());
    }

    @Test void mediaReferencesMustBeInlineImages() {
        UUID a = UUID.randomUUID(), b = UUID.randomUUID();
        String valid = "![水豚](/api/media/" + a + ")";
        String code = "~~~md\n![示例](/api/media/" + b + ")\n~~~";
        assertEquals(Set.of(a),MediaApi.references(valid + "\n\n" + valid + "\n\n" + code));
        assertTrue(MediaApi.references("[普通链接](/api/media/" + b + ")").isEmpty());
        assertTrue(MediaApi.references("![外部图片](https://example.org/api/media/" + b + ")").isEmpty());
    }
}
