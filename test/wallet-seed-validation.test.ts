// Regression tests for the WalletSeed shape guard (assertValidWalletSeed in cipherSeed.ts) and
// deriveAccountKeys' entropy-length check — both public-API boundaries that previously accepted
// malformed caller input silently (a wrong-length entropy/salt produced a garbled ciphertext
// instead of an error; an out-of-range birthday was silently truncated by u16le).
import { describe, expect, it } from "vitest";
import { encipherSeed, randomWalletSeed, serializeSeed, type WalletSeed } from "../src/cipherSeed";
import { deriveAccountKeys } from "../src/derivation";

function validSeed(): WalletSeed {
  return randomWalletSeed();
}

describe("WalletSeed shape validation", () => {
  it("rejects entropy that isn't exactly 16 bytes", async () => {
    const seed = { ...validSeed(), entropy: new Uint8Array(15) };
    await expect(encipherSeed(seed)).rejects.toThrow(/entropy must be 16 bytes/);
    expect(() => serializeSeed(seed)).toThrow(/entropy must be 16 bytes/);
  });

  it("rejects salt that isn't exactly 5 bytes", async () => {
    const seed = { ...validSeed(), salt: new Uint8Array(4) };
    await expect(encipherSeed(seed)).rejects.toThrow(/salt must be 5 bytes/);
    expect(() => serializeSeed(seed)).toThrow(/salt must be 5 bytes/);
  });

  it("rejects a birthday above u16 range instead of silently truncating it", async () => {
    const seed = { ...validSeed(), birthday: 70_000 };
    await expect(encipherSeed(seed)).rejects.toThrow(/birthday must be an integer in \[0, 65535\]/);
    expect(() => serializeSeed(seed)).toThrow(/birthday must be an integer in \[0, 65535\]/);
  });

  it("rejects a negative or non-integer birthday", async () => {
    await expect(encipherSeed({ ...validSeed(), birthday: -1 })).rejects.toThrow(/birthday must be an integer/);
    await expect(encipherSeed({ ...validSeed(), birthday: 1.5 })).rejects.toThrow(/birthday must be an integer/);
  });

  it("accepts a valid seed unchanged", async () => {
    const seed = validSeed();
    await expect(encipherSeed(seed)).resolves.toBeInstanceOf(Uint8Array);
    expect(() => serializeSeed(seed)).not.toThrow();
  });
});

describe("deriveAccountKeys entropy validation", () => {
  it("rejects entropy that isn't exactly 16 bytes", () => {
    expect(() => deriveAccountKeys(new Uint8Array(15), 0)).toThrow(/entropy must be 16 bytes/);
    expect(() => deriveAccountKeys(new Uint8Array(32), 0)).toThrow(/entropy must be 16 bytes/);
  });
});
