import esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "EUConsentPassportSDK",
  outfile: "dist/index.global.js",
  target: ["es2020"]
});

await esbuild.build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  minify: true,
  format: "esm",
  outfile: "dist/index.esm.js",
  target: ["es2020"]
});
