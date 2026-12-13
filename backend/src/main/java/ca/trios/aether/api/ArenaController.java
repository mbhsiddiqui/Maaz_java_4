package ca.trios.aether.api;

import ca.trios.aether.application.ArenaService;
import ca.trios.aether.application.ArenaViews;
import ca.trios.aether.domain.ArmourProfile;
import ca.trios.aether.domain.AttackType;
import ca.trios.aether.domain.Loadout;
import ca.trios.aether.domain.Species;
import ca.trios.aether.domain.WeaponProfile;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping(path = "/api/v1", produces = MediaType.APPLICATION_JSON_VALUE)
public class ArenaController {
    private static final String UUID_FORMAT = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
    private static final ArenaViews.Catalog CATALOG = ArenaViews.catalog();

    public record Health(String status) {}

    public record CharacterRequest(@NotNull String name, @NotNull Species species, @NotNull WeaponProfile weapon,
                                   @NotNull ArmourProfile armour, ArenaViews.Cosmetic cosmetic) {}

    public record BattleRequest(@NotNull @Pattern(regexp = UUID_FORMAT) String characterId) {}

    public record ActionRequest(@NotNull @Pattern(regexp = UUID_FORMAT) String actionId,
                                @NotNull @PositiveOrZero Long expectedRevision, @NotNull AttackType attackId) {}

    public record RematchRequest() {}

    private final ArenaService arena;

    public ArenaController(ArenaService arena) {
        this.arena = arena;
    }

    @GetMapping("/health")
    public Health health() {
        return new Health("UP");
    }

    @GetMapping("/catalog")
    public ArenaViews.Catalog catalog() {
        return CATALOG;
    }

    @PostMapping(path = "/characters", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ArenaViews.CharacterSheet createCharacter(@Valid @RequestBody CharacterRequest request) {
        var cosmetic = request.cosmetic() == null ? ArenaViews.Cosmetic.ASH : request.cosmetic();
        return arena.createCharacter(request.name(), cosmetic, new Loadout(request.species(), request.weapon(), request.armour()));
    }

    @PostMapping(path = "/battles", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ArenaViews.BattleUpdate createBattle(@Valid @RequestBody BattleRequest request) {
        return arena.createBattle(UUID.fromString(request.characterId()));
    }

    @GetMapping("/battles/{id}")
    public ArenaViews.BattleUpdate battle(@PathVariable UUID id) {
        return arena.getBattle(id);
    }

    @PostMapping(path = "/battles/{id}/actions", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ArenaViews.BattleUpdate act(@PathVariable UUID id, @Valid @RequestBody ActionRequest request) {
        return arena.act(id, UUID.fromString(request.actionId()), request.expectedRevision(), request.attackId());
    }

    @PostMapping(path = "/battles/{id}/rematch", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ArenaViews.BattleUpdate rematch(@PathVariable UUID id, @RequestBody(required = false) RematchRequest request) {
        return arena.rematch(id);
    }
}
