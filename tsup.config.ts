import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: false, // rollup-plugin-dts crashes against TS 7's compiler API; tsc emits declarations instead (see build script)
  sourcemap: true,
  clean: true,
  treeshake: true,
  minify: true,
});
