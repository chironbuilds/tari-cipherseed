// Public API surface. See README.md for usage; each module's own header comment documents
// exactly which upstream Rust source it reproduces byte-for-byte.

export {
  type WalletSeed,
  InvalidRecoveryPhraseError,
  randomWalletSeed,
  encipherSeed,
  decipherSeed,
  createWalletSeed,
  importWalletSeed,
  isPlausibleMnemonic,
  seedToMnemonic,
  serializeSeed,
  deserializeSeed,
} from "./cipherSeed";

export { type DerivedAccountKeys, deriveAccountKeys } from "./derivation";

export { bytesToWords, wordsToBytes } from "./mnemonic";

export { WORDLIST } from "./wordlist";

// Lower-level primitives, exported for anyone deriving a *different* key branch/label under
// Tari's KeyManagerDomain than the "account"/"view_only_key" pair `deriveAccountKeys` covers.
export { DomainSeparatedHasher, KEY_MANAGER_DOMAIN, KEY_MANAGER_DOMAIN_VERSION, keyManagerDomainHasher } from "./domainHash";
export { crc32 } from "./crc32";
