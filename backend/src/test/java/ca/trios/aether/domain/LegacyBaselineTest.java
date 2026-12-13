package ca.trios.aether.domain;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import javax.tools.ToolProvider;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LegacyBaselineTest {
    @Test
    void unchangedF00HarnessPassesAgainstArchivedSources(@TempDir Path buildDirectory) throws Exception {
        Path repo = Path.of("..");
        List<String> arguments = new ArrayList<>(List.of("--release", "21", "-d", buildDirectory.toString()));
        try (var sources = Files.walk(repo.resolve("legacy-java"))) {
            sources.filter(path -> path.toString().endsWith(".java")).sorted()
                    .map(Path::toString).forEach(arguments::add);
        }
        arguments.add(repo.resolve("docs/checks/LegacyBaseline.java").toString());
        ByteArrayOutputStream diagnostics = new ByteArrayOutputStream();
        int compilation = ToolProvider.getSystemJavaCompiler().run(null, diagnostics, diagnostics,
                arguments.toArray(String[]::new));
        assertEquals(0, compilation, () -> diagnostics.toString(StandardCharsets.UTF_8));

        Path java = ProcessHandle.current().info().command().map(Path::of).orElseThrow();
        Path transcript = buildDirectory.resolve("baseline.txt");
        Process baseline = new ProcessBuilder(java.toString(), "-cp", buildDirectory.toString(), "LegacyBaseline")
                .redirectErrorStream(true).redirectOutput(transcript.toFile()).start();
        try {
            assertTrue(baseline.waitFor(15, TimeUnit.SECONDS), "Legacy baseline did not finish");
            String output = Files.readString(transcript);
            assertEquals(0, baseline.exitValue(), output);
            assertEquals(List.of(
                    "PASS species catalog, rolled ranges and fixed endpoints",
                    "PASS all weapons and attack choices, exact RNG bounds, threshold equality and damage",
                    "PASS all wardgear, post-reduction thresholds, miss wear and negative protection",
                    "PASS input retry, player-first turns, both knockout paths and fresh replay state"),
                    output.lines().toList());
        } finally {
            if (baseline.isAlive()) {
                baseline.destroyForcibly();
            }
        }
    }
}
