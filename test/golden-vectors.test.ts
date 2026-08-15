// CipherSeed + account-key-derivation golden vectors, generated from the real upstream crates
// (tari_common_types v5.5.0-pre.1, tari_crypto v0.23.2, tari_hashing v5.5.0-pre.1 — the exact
// versions tari-ootle pins at the time these were generated) via a throwaway `cargo` harness:
// `CipherSeed::random()`, then its `entropy()`/`birthday()`, `encipher()` bytes, `to_mnemonic()`
// words, and (reimplementing `derive_ristretto_key` inline against the same tari_crypto/
// tari_hashing primitives, since that function lives in tari-ootle's wallet crate rather than
// tari_common_types) the derived account/view-only secret keys at indices 0 and 1. No
// known-answer vectors exist upstream for this format (every Rust test there is a
// self-consistent round-trip, per CipherSeed's own doc comment), so this is what "verified
// against the real engine" means here — self-generated, not upstream-provided, but produced by
// the actual unmodified crate. Byte-exact agreement here is the only thing standing between a
// recovery phrase and either losing funds or a wallet that silently doesn't interoperate with
// the official wallet daemon/Aurora.
//
// This suite needs the real (slow, ~46 MiB memory cost) Argon2d pass, unlike the fast
// self-consistency tests elsewhere in test/ — expect it to take longer than the rest of the
// suite combined.
import { describe, expect, it } from "vitest";
import { decipherSeed, encipherSeed } from "../src/cipherSeed";
import { deriveAccountKeys } from "../src/derivation";
import { bytesToWords } from "../src/mnemonic";

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const cipherSeedVectors = [
  {
    label: "default passphrase (None -> TARI_CIPHER_SEED)",
    passphrase: undefined as string | undefined,
    birthday: 1664,
    entropy: "3d78714125ebc4cf12d7063bc5e0c12a",
    salt: "1e7ec5002d",
    enciphered: "02f586981ca903db46200c4ff960df92d69001967a73d8581e7ec5002d39d6c119",
    mnemonic:
      "park bridge era mushroom also replace acquire around clarify loop hurry hard canvas lesson start inflict brand just sample arrange foam mixture attitude border",
    account0: "66e5591b5dc48f82f7615dc4db2758da6ed9df4e8def7032cf052784c247000d",
    viewOnly0: "e103fb7197f3d17d074b55051f02fcada921967eb5b35b5a2e1a78c4220eac06",
    account1: "8b1425e448f80af88e57207da50c2bfca926676c8d485ad97e934dcd5c643609",
  },
  {
    label: "custom passphrase",
    passphrase: "TestPassphrase123",
    birthday: 1664,
    entropy: "c61de85cecac74970f88dbd075230273",
    salt: "8cd354e91f",
    enciphered: "02ab57b5371c338a80ca01b393f67adca1df9a7c32c76dd68cd354e91fed36c2af",
    mnemonic:
      "gate gadget survey sell great card favorite achieve island surge dice build satisfy chase negative shrimp soap crew hawk next divert robust balance quit",
    account0: "ac922f991dffa999ab2b710a0374fd7da2945f9785300103d598212f9e8caf0d",
    viewOnly0: "8f917d6bcc1498ca5208ed945281efd95d0e9e8049cdac2fde7442c472318006",
    account1: "e5b67d6e4661d5ede44d3ab933f42fb6017e69e98587709b73870256fe33780c",
  },
];

describe.each(cipherSeedVectors)("golden vector: $label", (v) => {
  const entropy = hexToBytes(v.entropy);
  const seed = { birthday: v.birthday, entropy, salt: hexToBytes(v.salt) };

  it(
    "encipher matches the golden vector byte-for-byte",
    async () => {
      const enciphered = await encipherSeed(seed, v.passphrase);
      expect(toHex(enciphered)).toBe(v.enciphered);
    },
    20_000
  );

  it(
    "mnemonic encoding matches the golden vector",
    async () => {
      const enciphered = await encipherSeed(seed, v.passphrase);
      expect(bytesToWords(enciphered).join(" ")).toBe(v.mnemonic);
    },
    20_000
  );

  it(
    "decipher round-trips to the original seed",
    async () => {
      const enciphered = await encipherSeed(seed, v.passphrase);
      const deciphered = await decipherSeed(enciphered, v.passphrase);
      expect(toHex(deciphered.entropy)).toBe(v.entropy);
      expect(deciphered.birthday).toBe(v.birthday);
      expect(toHex(deciphered.salt)).toBe(v.salt);
    },
    20_000
  );

  it("derived account/view-only keys match the golden vector, including index 1", () => {
    const { ownerSecret: account0, viewSecret: viewOnly0 } = deriveAccountKeys(entropy, 0);
    const { ownerSecret: account1 } = deriveAccountKeys(entropy, 1);
    expect(toHex(account0)).toBe(v.account0);
    expect(toHex(viewOnly0)).toBe(v.viewOnly0);
    expect(toHex(account1)).toBe(v.account1);
  });
});

it("wrong passphrase fails closed (MAC mismatch, not silently different keys)", async () => {
  const v = cipherSeedVectors[1]!;
  const enciphered = hexToBytes(v.enciphered);
  await expect(decipherSeed(enciphered, "wrong passphrase")).rejects.toThrow();
});
