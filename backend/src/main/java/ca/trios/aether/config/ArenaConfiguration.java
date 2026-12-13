package ca.trios.aether.config;

import ca.trios.aether.api.RequestLimits;
import ca.trios.aether.application.ArenaService;
import ca.trios.aether.domain.RandomSource;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.MapperFeature;
import com.fasterxml.jackson.databind.cfg.CoercionAction;
import com.fasterxml.jackson.databind.cfg.CoercionInputShape;
import com.fasterxml.jackson.databind.type.LogicalType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.time.Clock;
import java.time.Duration;
import java.util.Random;
import java.util.function.Supplier;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
class ArenaConfiguration {
    @Bean
    Clock arenaClock() {
        return Clock.systemUTC();
    }

    @Bean
    Supplier<RandomSource> combatRandomSources() {
        return () -> new Random()::nextInt;
    }

    @Bean
    ArenaService arenaService(Clock clock, Supplier<RandomSource> randomSources,
                              @Value("${aether.sessions.character-capacity}") int characterCapacity,
                              @Value("${aether.sessions.character-lifetime}") Duration characterLifetime,
                              @Value("${aether.sessions.battle-capacity}") int battleCapacity,
                              @Value("${aether.sessions.battle-lifetime}") Duration battleLifetime) {
        return new ArenaService(clock, randomSources, characterCapacity, characterLifetime, battleCapacity, battleLifetime);
    }

    @Bean
    SessionCleanup sessionCleanup(ArenaService arena) {
        return new SessionCleanup(arena);
    }

    record SessionCleanup(ArenaService arena) {
        @Scheduled(fixedDelayString = "${aether.sessions.cleanup-interval}")
        public void removeExpiredSessions() {
            arena.removeExpired();
        }
    }

    @Bean
    WebMvcConfigurer apiInterceptors(RequestLimits limits) {
        return new WebMvcConfigurer() {
            @Override
            public void addInterceptors(InterceptorRegistry registry) {
                registry.addInterceptor(limits).addPathPatterns("/api/v1/**");
            }
        };
    }

    @Bean
    Jackson2ObjectMapperBuilderCustomizer strictRequests() {
        return builder -> {
            builder.featuresToEnable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES,
                    DeserializationFeature.FAIL_ON_NUMBERS_FOR_ENUMS, DeserializationFeature.FAIL_ON_TRAILING_TOKENS,
                    JsonParser.Feature.STRICT_DUPLICATE_DETECTION);
            builder.featuresToDisable(MapperFeature.ALLOW_COERCION_OF_SCALARS,
                    DeserializationFeature.ACCEPT_FLOAT_AS_INT);
            builder.postConfigurer(mapper -> mapper.coercionConfigFor(LogicalType.Textual)
                    .setCoercion(CoercionInputShape.Integer, CoercionAction.Fail)
                    .setCoercion(CoercionInputShape.Float, CoercionAction.Fail)
                    .setCoercion(CoercionInputShape.Boolean, CoercionAction.Fail));
        };
    }
}
