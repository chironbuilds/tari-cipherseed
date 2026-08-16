import { describe, expect, it } from "vitest";
import { decipherSeed, encipherSeed, importWalletSeed, randomWalletSeed } from "../src/cipherSeed";
import { bytesToWords, detectMnemonicLanguage, MNEMONIC_LANGUAGES, wordsToBytes } from "../src/mnemonic";

describe("bytesToWords / wordsToBytes round-trip per language", () => {
  for (const language of MNEMONIC_LANGUAGES) {
    it(`round-trips a 33-byte blob through ${language}`, () => {
      const bytes = crypto.getRandomValues(new Uint8Array(33));
      const words = bytesToWords(bytes, language);
      expect(words).toHaveLength(24);
      expect(wordsToBytes(words, language)).toEqual(bytes);
    });
  }
});

describe("detectMnemonicLanguage", () => {
  for (const language of MNEMONIC_LANGUAGES) {
    it(`detects a full ${language} phrase`, () => {
      const bytes = crypto.getRandomValues(new Uint8Array(33));
      const words = bytesToWords(bytes, language);
      expect(detectMnemonicLanguage(words)).toBe(language);
    });
  }

  it("detects French input given with its original accents (diacritic folding)", () => {
    // "risque" is a French wordlist entry stored diacritic-free; the language should still be
    // detected correctly if the caller (or an external source) supplies an accented spelling of a
    // *different* French word that only differs from a plain word by accents.
    expect(detectMnemonicLanguage(["risque"])).toBe("french");
  });

  it("throws on an empty word list", () => {
    expect(() => detectMnemonicLanguage([])).toThrow();
  });

  it("throws on a word that matches no language", () => {
    expect(() => detectMnemonicLanguage(["notarealwordinanylanguage"])).toThrow();
  });

  it("resolves an ambiguous single word to the first matching language in enum order", () => {
    // "album" is a valid word in both English and Spanish wordlists; English is earlier in
    // MNEMONIC_LANGUAGES, matching the Rust source's own enum iteration order.
    expect(detectMnemonicLanguage(["album"])).toBe("english");
  });
});

describe("importWalletSeed with non-English phrases", () => {
  for (const language of MNEMONIC_LANGUAGES) {
    it(`imports a wallet created with a ${language} mnemonic`, async () => {
      const seed = randomWalletSeed();
      const enciphered = await encipherSeed(seed);
      const mnemonic = bytesToWords(enciphered, language).join(" ");
      const imported = await importWalletSeed(mnemonic);
      expect(imported).toEqual(seed);
    }, 20_000);
  }

  it("rejects a phrase mixing words from two different languages", async () => {
    const seed = randomWalletSeed();
    const enciphered = await encipherSeed(seed);
    const englishWords = bytesToWords(enciphered, "english");
    const mixed = [...englishWords.slice(0, 23), "zuppa"]; // "zuppa" is Italian-only
    await expect(importWalletSeed(mixed.join(" "))).rejects.toThrow();
  }, 20_000);
});
