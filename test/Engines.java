import com.enonic.xp.script.graal.GraalJSContextFactory;
import org.graalvm.polyglot.Engine;
import org.openjdk.nashorn.api.scripting.NashornScriptEngineFactory;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

// Execute the built CommonJS modules with the engines shipped in the XP SDK.
class Engines {
    static String module(String id, String file) throws IOException {
        return "modules['" + id + "'] = (function () { var module = {exports:{}}; "
            + "var exports = module.exports;\n" + Files.readString(Path.of(file))
            + "\nreturn module.exports; })();\n";
    }

    public static void main(String[] args) throws Exception {
        var script = "var modules = {}; function require(id) { return modules[id]; }\n"
            + module("./pattern", "dist/pattern.js")
            + module("./dist/index.js", "dist/index.js")
            + module("router", "index.cjs")
            + module("suite", "test/suite.cjs")
            + "require('suite')(require('router'));";

        var nashorn = new NashornScriptEngineFactory().getScriptEngine();
        System.out.println("Nashorn checks passed: " + nashorn.eval(script));
        try (var engine = Engine.create();
             var js = new GraalJSContextFactory(null, () -> engine).create()) {
            System.out.println("GraalJS checks passed: " + js.eval("js", script).asInt());
        }
    }
}
