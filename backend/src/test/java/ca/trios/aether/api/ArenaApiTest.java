package ca.trios.aether.api;

import ca.trios.aether.application.ArenaService;
import ca.trios.aether.domain.RandomSource;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Queue;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "aether.sessions.character-capacity=3", "aether.sessions.character-lifetime=10m",
        "aether.sessions.battle-capacity=3", "aether.sessions.battle-lifetime=20m",
        "aether.requests.posts-per-minute=48"
})
@AutoConfigureMockMvc
class ArenaApiTest {
    private static final String API = "/api/v1";
    private static final String CHARACTERS = API + "/characters";
    private static final String BATTLES = API + "/battles";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ArenaService arena;
    @Autowired MutableClock clock;
    @Autowired ScriptedSources rolls;

    @BeforeEach
    void resetSessionsAndRandomness() {
        clock.advance(Duration.ofHours(1));
        arena.removeExpired();
        rolls.clear();
    }

    @Test
    void servesHealthAndDomainCatalog() throws Exception {
        mvc.perform(get(API + "/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
        mvc.perform(get(API + "/catalog"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.species.length()").value(3))
                .andExpect(jsonPath("$.species[2].id").value("ELF"))
                .andExpect(jsonPath("$.species[2].dexterity.min").value(200))
                .andExpect(jsonPath("$.species[2].dexterity.max").value(299))
                .andExpect(jsonPath("$.weapons[1].baseDamage").value(75))
                .andExpect(jsonPath("$.weapons[1].maxHitRoll").value(97))
                .andExpect(jsonPath("$.armour[0].initialProtection").value(50))
                .andExpect(jsonPath("$.attacks[2].id").value("SIGNATURE_STRIKE"))
                .andExpect(jsonPath("$.attacks[2].thresholdIncrease").value(6))
                .andExpect(jsonPath("$.cosmetics[0]").value("ASH"));
    }

    @Test
    void issuesUnicodeIdentityAndPreservesRolledAttributesWhenStartingBattles() throws Exception {
        rolls.use(bound -> bound - 1);
        JsonNode character = send(CHARACTERS, """
                {"name":"  Éowyn 李　","species":"ELF","weapon":"AETHERBLADE","armour":"WINDWOVEN","cosmetic":"TIDE"}
                """, 201);
        assertThat(UUID.fromString(character.path("id").asText()).version()).isEqualTo(4);
        assertThat(character.path("name").asText()).isEqualTo("Éowyn 李");
        assertThat(character.path("attributes").path("maxHealth").asInt()).isEqualTo(179);
        assertThat(character.path("attributes").path("dexterity").asInt()).isEqualTo(299);

        JsonNode first = newBattle(character);
        JsonNode second = newBattle(character);
        JsonNode state = first.path("battle");
        JsonNode player = state.path("player");
        assertThat(player.path("attributes")).isEqualTo(character.path("attributes"));
        assertThat(player.path("loadout")).isEqualTo(character.path("loadout"));
        assertThat(player.path("cosmetic").asText()).isEqualTo("TIDE");
        assertThat(player.path("health").asInt()).isEqualTo(179);
        assertThat(state.path("turn").asText()).isEqualTo("PLAYER");
        assertThat(state.path("revision").asLong()).isZero();
        assertThat(state.path("winner").isNull()).isTrue();
        assertThat(state.path("availableAttacks").size()).isEqualTo(3);
        assertThat(state.path("enemy").path("name").asText()).isEqualTo("Adversary");
        assertThat(first.path("events").isEmpty()).isTrue();
        assertThat(state.path("id")).isNotEqualTo(second.path("battle").path("id"));

        send(battlePath(first) + "/actions", action(UUID.randomUUID(), 0, "SWIFT_STRIKE"), 200);
        assertThat(fetch(battlePath(second))).isEqualTo(second);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{}",
            "{\"name\":\" \",\"species\":\"HUMAN\",\"weapon\":\"AETHERBLADE\",\"armour\":\"WINDWOVEN\"}",
            "{\"name\":\"1234567890123456789012345\",\"species\":\"HUMAN\",\"weapon\":\"AETHERBLADE\",\"armour\":\"WINDWOVEN\"}",
            "{\"name\":\"Bad\\tName\",\"species\":\"HUMAN\",\"weapon\":\"AETHERBLADE\",\"armour\":\"WINDWOVEN\"}",
            "{\"name\":5,\"species\":\"HUMAN\",\"weapon\":\"AETHERBLADE\",\"armour\":\"WINDWOVEN\"}",
            "{\"name\":\"Hero\",\"species\":0,\"weapon\":\"AETHERBLADE\",\"armour\":\"WINDWOVEN\"}",
            "{\"name\":\"Hero\",\"species\":\"HUMAN\",\"weapon\":\"AETHERBLADE\",\"armour\":\"WINDWOVEN\",\"cosmetic\":\"GOLD\"}",
            "{\"name\":\"Hero\",\"species\":\"HUMAN\",\"weapon\":\"AETHERBLADE\",\"armour\":\"WINDWOVEN\",\"strength\":500}",
            "{\"name\":\"Hero\",\"species\":\"HUMAN\",\"weapon\":\"AETHERBLADE\",\"armour\":\"WINDWOVEN\",\"seed\":1}",
            "{\"name\":\"Hero\",\"name\":\"Copy\",\"species\":\"HUMAN\",\"weapon\":\"AETHERBLADE\",\"armour\":\"WINDWOVEN\"}",
            "{\"name\":\"Hero\",\"species\":\"HUMAN\",\"weapon\":\"AETHERBLADE\",\"armour\":\"WINDWOVEN\"} {}",
            "{"
    })
    void rejectsInvalidCharacterInputs(String body) throws Exception {
        var error = send(CHARACTERS, body, 400);
        assertThat(error.path("code").asText()).isEqualTo("INVALID_REQUEST");
        assertThat(error.has("trace")).isFalse();
        assertThat(error.has("exception")).isFalse();
    }

    @Test
    void returnsOrderedPlayerAndEnemyEventsWithWearOnMisses() throws Exception {
        JsonNode start = newBattle(character("AETHERBLADE"));
        String path = battlePath(start);
        JsonNode result = send(path + "/actions", action(UUID.randomUUID(), 0, "CRUSHING_BLOW"), 200);
        JsonNode events = result.path("events");
        assertThat(events.size()).isEqualTo(2);
        JsonNode player = events.get(0);
        JsonNode enemy = events.get(1);
        assertThat(player.path("sequence").asInt()).isEqualTo(1);
        assertThat(enemy.path("sequence").asInt()).isEqualTo(2);
        assertThat(player.path("id").asText()).isEqualTo(start.path("battle").path("id").asText() + ":1");
        assertThat(player.path("id")).isNotEqualTo(enemy.path("id"));
        assertThat(player.path("actor").asText()).isEqualTo("PLAYER");
        assertThat(player.path("target").asText()).isEqualTo("ENEMY");
        assertThat(player.path("attack").asText()).isEqualTo("CRUSHING_BLOW");
        assertThat(player.path("hit").asBoolean()).isFalse();
        assertThat(player.path("damage").asInt()).isZero();
        assertThat(player.path("healthBefore")).isEqualTo(player.path("healthAfter"));
        assertThat(player.path("protectionBefore").asInt()).isEqualTo(50);
        assertThat(player.path("protectionAfter").asInt()).isEqualTo(49);
        assertThat(player.path("nextTurn").asText()).isEqualTo("ENEMY");
        assertThat(enemy.path("actor").asText()).isEqualTo("ENEMY");
        assertThat(enemy.path("target").asText()).isEqualTo("PLAYER");
        assertThat(enemy.path("attack").asText()).isEqualTo("SWIFT_STRIKE");
        assertThat(enemy.path("nextTurn").asText()).isEqualTo("PLAYER");
        assertThat(result.path("battle").path("turnsResolved").asInt()).isEqualTo(2);
        assertThat(result.path("battle").path("revision").asLong()).isEqualTo(1);
        assertThat(fetch(path)).isEqualTo(result);
    }

    @Test
    void replaysAnExactReceiptAfterLaterActionsAndRejectsChangedPayload() throws Exception {
        String path = battlePath(newBattle(character("AETHERBLADE")));
        UUID id = UUID.randomUUID();
        String original = action(id, 0, "SWIFT_STRIKE");
        JsonNode first = send(path + "/actions", original, 200);
        JsonNode second = send(path + "/actions", action(UUID.randomUUID(), 1, "CRUSHING_BLOW"), 200);
        assertThat(send(path + "/actions", original, 200)).isEqualTo(first);
        JsonNode conflict = send(path + "/actions", action(id, 2, "SIGNATURE_STRIKE"), 409);
        assertThat(conflict.path("code").asText()).isEqualTo("ACTION_ID_CONFLICT");
        assertThat(conflict.path("battle")).isEqualTo(second.path("battle"));
        assertThat(fetch(path)).isEqualTo(second);
    }

    @Test
    void resolvesConcurrentDuplicateRequestsOnlyOnce() throws Exception {
        String path = battlePath(newBattle(character("AETHERBLADE")));
        String body = action(UUID.randomUUID(), 0, "SWIFT_STRIKE");
        try (var executor = Executors.newFixedThreadPool(2)) {
            var ready = new CountDownLatch(2);
            var start = new CountDownLatch(1);
            Callable<JsonNode> submit = () -> {
                ready.countDown();
                assertThat(start.await(5, TimeUnit.SECONDS)).isTrue();
                return send(path + "/actions", body, 200);
            };
            var first = executor.submit(submit);
            var second = executor.submit(submit);
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            JsonNode result = first.get(5, TimeUnit.SECONDS);
            assertThat(second.get(5, TimeUnit.SECONDS)).isEqualTo(result);
            assertThat(result.path("battle").path("revision").asLong()).isEqualTo(1);
            assertThat(result.path("battle").path("turnsResolved").asInt()).isEqualTo(2);
            assertThat(fetch(path)).isEqualTo(result);
        }
    }

    @Test
    void rejectsStaleRevisionsAndMalformedActionsWithoutMutating() throws Exception {
        String path = battlePath(newBattle(character("AETHERBLADE")));
        JsonNode current = send(path + "/actions", action(UUID.randomUUID(), 0, "SWIFT_STRIKE"), 200);
        UUID next = UUID.randomUUID();
        JsonNode stale = send(path + "/actions", action(next, 0, "CRUSHING_BLOW"), 409);
        assertThat(stale.path("code").asText()).isEqualTo("STALE_REVISION");
        assertThat(stale.path("battle")).isEqualTo(current.path("battle"));

        String valid = action(next, 1, "CRUSHING_BLOW");
        for (String invalid : List.of(valid.replace("CRUSHING_BLOW", "UNKNOWN"),
                valid.replace("\"expectedRevision\":1", "\"expectedRevision\":1.5"),
                valid.replace("\"expectedRevision\":1", "\"expectedRevision\":\"1\""),
                valid.replace("\"expectedRevision\":1", "\"expectedRevision\":-1"),
                valid.replace(next.toString(), "invalid"), "{}")) {
            assertThat(send(path + "/actions", invalid, 400).path("code").asText()).isEqualTo("INVALID_REQUEST");
        }
        assertThat(fetch(path)).isEqualTo(current);
        assertThat(send(path + "/actions", valid, 200).path("battle").path("revision").asLong()).isEqualTo(2);
    }

    @Test
    void rejectsEvictedExactRetriesByRevisionAndRetainsRecentReceipts() throws Exception {
        String path = battlePath(newBattle(character("AETHERBLADE")));
        String oldest = action(UUID.randomUUID(), 0, "SWIFT_STRIKE");
        send(path + "/actions", oldest, 200);
        for (int revision = 1; revision < 32; revision++) {
            send(path + "/actions", action(UUID.randomUUID(), revision, "SWIFT_STRIKE"), 200);
        }
        String latest = action(UUID.randomUUID(), 32, "SWIFT_STRIKE");
        JsonNode current = send(path + "/actions", latest, 200);
        assertThat(send(path + "/actions", oldest, 409).path("code").asText()).isEqualTo("STALE_REVISION");
        assertThat(send(path + "/actions", latest, 200)).isEqualTo(current);
        assertThat(fetch(path)).isEqualTo(current);
    }

    @Test
    void capsActualDamageAtRemainingHealthAndPreventsRetaliationAfterVictory() throws Exception {
        JsonNode character = character("EARTHCLEAVER");
        rolls.use(bound -> 0, bound -> bound - 1);
        String path = battlePath(newBattle(character));
        String action = action(UUID.randomUUID(), 0, "SIGNATURE_STRIKE");
        JsonNode result = send(path + "/actions", action, 200);
        assertFinished(result, "PLAYER", 1);
        assertThat(result.path("events").get(0).path("damage").asInt()).isEqualTo(80);
        assertThat(result.path("battle").path("enemy").path("health").asInt()).isZero();
        assertThat(send(path + "/actions", action, 200)).isEqualTo(result);
        JsonNode rejected = send(path + "/actions", action(UUID.randomUUID(), 1, "SWIFT_STRIKE"), 409);
        assertThat(rejected.path("code").asText()).isEqualTo("BATTLE_FINISHED");
        assertThat(fetch(path)).isEqualTo(result);
    }

    @Test
    void handlesDefeatAndReturnsFreshRematchOnTheContinuingArenaSequence() throws Exception {
        JsonNode character = character("AETHERBLADE");
        Queue<Integer> arenaDraws = new ArrayDeque<>(List.of(0, 2, 0, 1, 2, 1, 2));
        rolls.use(bound -> {
            assertThat(bound).isEqualTo(3);
            return arenaDraws.remove();
        }, bound -> 0, bound -> 0, bound -> bound - 1, bound -> 0, bound -> 0);
        JsonNode start = newBattle(character);
        String path = battlePath(start);
        JsonNode early = send(path + "/rematch", "{}", 409);
        assertThat(early.path("code").asText()).isEqualTo("BATTLE_IN_PROGRESS");

        JsonNode defeat = send(path + "/actions", action(UUID.randomUUID(), 0, "SWIFT_STRIKE"), 200);
        assertFinished(defeat, "ENEMY", 2);

        rolls.use(bound -> 0, bound -> 0, bound -> 7, bound -> 0, bound -> 0, bound -> 9);
        JsonNode fresh = send(path + "/rematch", "{}", 200);
        JsonNode state = fresh.path("battle");
        assertThat(arenaDraws).isEmpty();
        assertThat(state.path("id")).isNotEqualTo(defeat.path("battle").path("id"));
        assertThat(state.path("turn").asText()).isEqualTo("PLAYER");
        assertThat(state.path("winner").isNull()).isTrue();
        assertThat(state.path("revision").asLong()).isZero();
        assertThat(state.path("turnsResolved").asInt()).isZero();
        assertThat(state.path("player").path("health").asInt()).isEqualTo(87);
        assertThat(state.path("player").path("protection").asInt()).isEqualTo(50);
        assertThat(state.path("player").path("loadout")).isEqualTo(character.path("loadout"));
        assertThat(state.path("enemy").path("loadout").path("species").asText()).isEqualTo("ELF");
        assertThat(state.path("enemy").path("loadout").path("weapon").asText()).isEqualTo("STORMLANCE");
        assertThat(state.path("enemy").path("health").asInt()).isEqualTo(89);
        assertThat(state.path("enemy").path("protection").asInt()).isEqualTo(100);
        assertThat(fresh.path("events").isEmpty()).isTrue();
        assertThat(send(path + "/rematch", "", 200)).isEqualTo(fresh);
        assertThat(fetch(path)).isEqualTo(defeat);
    }

    @Test
    void reportsMissingAndExpiredSessionsWithoutExpiringAnIndependentBattleEarly() throws Exception {
        String missing = BATTLES + "/" + UUID.randomUUID();
        mvc.perform(get(missing)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("SESSION_NOT_FOUND"));
        assertThat(send(missing + "/actions", action(UUID.randomUUID(), 0, "SWIFT_STRIKE"), 404)
                .path("code").asText()).isEqualTo("SESSION_NOT_FOUND");
        assertThat(send(missing + "/rematch", "{}", 404).path("code").asText()).isEqualTo("SESSION_NOT_FOUND");
        JsonNode character = character("AETHERBLADE");
        JsonNode battle = newBattle(character);
        clock.advance(Duration.ofMinutes(10));
        send(BATTLES, battleRequest(character), 404);
        assertThat(fetch(battlePath(battle))).isEqualTo(battle);
        clock.advance(Duration.ofMinutes(10));
        mvc.perform(get(battlePath(battle))).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("SESSION_NOT_FOUND"));
    }

    @Test
    void enforcesCapacityAndReclaimsExpiredEntries() throws Exception {
        JsonNode character = character("AETHERBLADE");
        character("AETHERBLADE");
        character("AETHERBLADE");
        assertThat(send(CHARACTERS, characterRequest("AETHERBLADE"), 429).path("code").asText())
                .isEqualTo("CAPACITY_REACHED");

        newBattle(character);
        newBattle(character);
        newBattle(character);
        assertThat(send(BATTLES, battleRequest(character), 429).path("code").asText()).isEqualTo("CAPACITY_REACHED");

        clock.advance(Duration.ofMinutes(20));
        arena.removeExpired();
        var replacement = newBattle(character("AETHERBLADE"));
        assertThat(replacement.path("battle").path("revision").asLong()).isZero();
    }

    @Test
    void boundsRequestBodiesAndRejectsUnapprovedCrossOriginCalls() throws Exception {
        assertThat(send(CHARACTERS, " ".repeat(4097), 413).path("code").asText()).isEqualTo("REQUEST_TOO_LARGE");
        mvc.perform(post(CHARACTERS).contentType(MediaType.TEXT_PLAIN).content("invalid"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.code").value("UNSUPPORTED_MEDIA_TYPE"));
        mvc.perform(options(CHARACTERS).header("Origin", "https://example.test")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
        mvc.perform(get(API + "/health")).andExpect(header().string("Cache-Control", "no-store"));
    }

    @Test
    void limitsPostRateAndRecoversAtWindowReset() throws Exception {
        var body = "{\"characterId\":\"" + UUID.randomUUID() + "\"}";
        for (int request = 0; request < 48; request++) {
            send(BATTLES, body, 404);
        }
        mvc.perform(post(BATTLES).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("RATE_LIMITED"))
                .andExpect(header().exists("Retry-After"));
        clock.advance(Duration.ofMinutes(1));
        send(BATTLES, body, 404);
    }

    private void assertFinished(JsonNode result, String winner, int turns) {
        JsonNode state = result.path("battle");
        assertThat(state.path("winner").asText()).isEqualTo(winner);
        assertThat(state.path("turn").isNull()).isTrue();
        assertThat(state.path("phase").asText()).isEqualTo(winner + "_WON");
        assertThat(state.path("availableAttacks").isEmpty()).isTrue();
        assertThat(state.path("turnsResolved").asInt()).isEqualTo(turns);
        assertThat(result.path("events").size()).isEqualTo(turns);
        assertThat(result.path("events").get(turns - 1).path("winner").asText()).isEqualTo(winner);
    }

    private JsonNode character(String weapon) throws Exception {
        return send(CHARACTERS, characterRequest(weapon), 201);
    }

    private String characterRequest(String weapon) {
        return """
                {"name":"Ari","species":"HUMAN","weapon":"%s","armour":"WINDWOVEN"}
                """.formatted(weapon);
    }

    private JsonNode newBattle(JsonNode character) throws Exception {
        return send(BATTLES, battleRequest(character), 201);
    }

    private String battleRequest(JsonNode character) {
        return "{\"characterId\":\"" + character.path("id").asText() + "\"}";
    }

    private String battlePath(JsonNode result) {
        return BATTLES + "/" + result.path("battle").path("id").asText();
    }

    private String action(UUID id, long revision, String attack) {
        return """
                {"actionId":"%s","expectedRevision":%d,"attackId":"%s"}
                """.formatted(id, revision, attack);
    }

    private JsonNode send(String path, String body, int expectedStatus) throws Exception {
        var request = post(path);
        if (!body.isEmpty()) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return json.readTree(mvc.perform(request)
                .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsByteArray());
    }

    private JsonNode fetch(String path) throws Exception {
        return json.readTree(mvc.perform(get(path)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray());
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class Fixtures {
        @Bean
        @Primary
        MutableClock testClock() {
            return new MutableClock();
        }

        @Bean
        @Primary
        Supplier<RandomSource> scriptedRandomSources(ScriptedSources sources) {
            return sources::nextSource;
        }

        @Bean
        ScriptedSources scriptedSources() {
            return new ScriptedSources();
        }
    }

    static final class MutableClock extends Clock {
        private volatile Instant now = Instant.parse("2026-01-01T00:00:00Z");

        void advance(Duration amount) {
            now = now.plus(amount);
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return Clock.fixed(instant(), zone);
        }
    }

    static final class ScriptedSources {
        private final Queue<RandomSource> sources = new ArrayDeque<>();

        void use(RandomSource... next) {
            sources.addAll(List.of(next));
        }

        RandomSource nextSource() {
            var next = sources.poll();
            return next == null ? bound -> 0 : next;
        }

        void clear() {
            sources.clear();
        }
    }
}
