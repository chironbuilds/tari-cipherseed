// Regression test for the vendored hash-wasm patch (vendor/hash-wasm-patched/) — upstream Tari
// accepts an explicitly empty seed passphrase ("", distinct from omitting one entirely, which uses
// Tari's own default string), but unpatched hash-wasm rejects any zero-length Argon2 password.
import { describe, expect, it } from "vitest";
import { decipherSeed, encipherSeed, randomWalletSeed } from "../src/cipherSeed";

describe("empty passphrase", () => {
  it("encipherSeed accepts an explicitly empty passphrase without throwing", async () => {
    const seed = randomWalletSeed();
    await expect(encipherSeed(seed, "")).resolves.toBeInstanceOf(Uint8Array);
  }, 20_000);

  it("round-trips through an empty passphrase", async () => {
    const seed = randomWalletSeed();
    const enciphered = await encipherSeed(seed, "");
    const deciphered = await decipherSeed(enciphered, "");
    expect(deciphered).toEqual(seed);
  }, 20_000);

  it("an empty passphrase and the default passphrase produce different ciphertext", async () => {
    const seed = randomWalletSeed();
    const withEmpty = await encipherSeed(seed, "");
    const withDefault = await encipherSeed(seed); // uses Tari's default passphrase
    expect(withEmpty).not.toEqual(withDefault);
  }, 20_000);

  it("decrypting an empty-passphrase seed with the default passphrase fails closed", async () => {
    const seed = randomWalletSeed();
    const enciphered = await encipherSeed(seed, "");
    await expect(decipherSeed(enciphered)).rejects.toThrow();
  }, 20_000);
});
