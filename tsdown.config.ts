import UnpluginTypia from "@typia/unplugin/rolldown";
import { defineConfig, type UserConfig } from "tsdown";

export default defineConfig((inlineConfig, _context) => {
  const production = !inlineConfig.watch;

  return {
    outDir: "lib",
    exports: true,
    platform: "node",
    target: "node20",
    dts: production,
    clean: production,
    format: ["esm", "cjs"],
    minify: production,
    sourcemap: !production,
    plugins: [UnpluginTypia({ cache: !production })],
  } satisfies UserConfig;
});
