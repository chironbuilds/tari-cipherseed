# tari-cipherseed

An unofficial, dependency-light TypeScript port of the Tari protocol's `CipherSeed`
recovery-phrase format and Ristretto account-key derivation — byte-for-byte compatible with the
official Tari wallet daemon, Aurora, and desktop wallet.

Given a 24-word recovery phrase (or fresh randomness), this package can encipher/decipher the
underlying seed and derive the same account/view-key pairs the Rust wallet would, using nothing
but `@noble/hashes`, `@noble/ciphers`, and `hash-wasm` (for Argon2d) — no WASM build of the Tari
codebase required.

> **Not affiliated with, published by, or reviewed by The Tari Project.** See [LICENSE](./LICENSE)
> for the full disclaimer. Verify cryptographic correctness independently before trusting this
> with real funds — see [Testing](#testing) below for how it's checked against the real Rust
> implementation.

## Install

```sh
npm install tari-cipherseed
```

## Usage

```ts
import { createWalletSeed, importWalletSeed, deriveAccountKeys } from "tari-cipherseed";

// Create a new wallet
const { seed, mnemonic } = await createWalletSeed();
console.log(mnemonic); // 24 space-separated words

// Recover a wallet from its phrase
const recovered = await importWalletSeed(mnemonic);

// Derive account 0's owner (spend) key and view-only key
const { ownerSecret, viewSecret } = deriveAccountKeys(recovered.entropy, 0);
```

### API

- `createWalletSeed(): Promise<{ seed: WalletSeed; mnemonic: string }>` — generate a new random
  seed and its 24-word mnemonic.
- `importWalletSeed(mnemonic: string): Promise<WalletSeed>` — parse and decrypt a mnemonic back
  into a `WalletSeed`. Throws `InvalidRecoveryPhraseError` on a bad checksum, unknown word, wrong
  word count, or MAC failure.
- `isPlausibleMnemonic(mnemonic: string): boolean` — cheap, synchronous shape/checksum check
  (word count, wordlist membership, CRC32) that doesn't require the Argon2d pass — useful for
  live input validation before running the full (slower) `importWalletSeed`.
- `seedToMnemonic(seed: WalletSeed): Promise<string>` — re-derive the mnemonic for an
  already-decrypted seed (e.g. for a "reveal recovery phrase" UI).
- `randomWalletSeed(): WalletSeed` — generate seed material without encoding it to a mnemonic.
- `encipherSeed(seed: WalletSeed, passphrase?: string): Promise<Uint8Array>` /
  `decipherSeed(bytes: Uint8Array, passphrase?: string): Promise<WalletSeed>` — the raw 33-byte
  enciphered blob, if you want to handle mnemonic encoding yourself.
- `serializeSeed(seed: WalletSeed): string` / `deserializeSeed(s: string): WalletSeed` — cheap
  JSON-friendly (hex) encoding of a `WalletSeed` for storage, distinct from the mnemonic/enciphered
  forms.
- `deriveAccountKeys(entropy: Uint8Array, index: number): DerivedAccountKeys` — derive
  `{ ownerSecret, viewSecret }`, each a 32-byte little-endian Ristretto scalar reduced mod the
  group order, for the given account index.
- `bytesToWords` / `wordsToBytes` — the mnemonic ⇄ byte codec on its own (not standard BIP-39
  packing — see [Format notes](#format-notes)).
- `WORDLIST` — the 2048-word list used for encoding.
- Lower-level: `DomainSeparatedHasher`, `keyManagerDomainHasher`, `KEY_MANAGER_DOMAIN`,
  `KEY_MANAGER_DOMAIN_VERSION`, `crc32` — exposed for deriving a *different* key branch/label
  under Tari's `KeyManagerDomain` than the account/view-only pair `deriveAccountKeys` covers.

`encipherSeed`/`decipherSeed` accept an optional passphrase; if omitted, Tari's documented default
(`"TARI_CIPHER_SEED"`) is used, matching a wallet that never asked the user to set one. The
higher-level `createWalletSeed`/`importWalletSeed`/`seedToMnemonic` always use that default and
don't take a passphrase argument — a phrase created elsewhere *with* a custom seed passphrase
will fail to decrypt via `importWalletSeed` (with a clear `InvalidRecoveryPhraseError`, not a
silent wrong result). Call `decipherSeed(bytes, passphrase)` directly if you need to support one.

## Format notes

- **CipherSeed** (version 2): a 33-byte blob — `version(1) ‖ [birthday(2) ‖ entropy(16) ‖ mac(5)]
  encrypted(23) ‖ salt(5) ‖ crc32(4)` — encrypted with ChaCha20, keyed via Argon2d over the
  passphrase, reproducing `base_layer/common_types/src/seeds/cipher_seed.rs` from Tari's Rust
  codebase byte-for-byte.
- **Mnemonic codec**: 24 words encoding those 33 bytes. This is *not* standard BIP-39 (different
  bit-packing, checksum, and wordlist handling) — it's Tari's own scheme, so don't reuse a
  generic BIP-39 library for it.
- **Key derivation**: `derive_ristretto_key` (`crates/wallet/crypto/src/derive.rs` in
  `tari-project/tari-ootle`) — a domain-separated Blake2b-512 hash under `KeyManagerDomain`,
  label `"derive_key"`, chaining `entropy ‖ branch ‖ index (u64 LE)` (each field individually
  length-prefixed by the hasher, not pre-concatenated), wide-reduced mod the Ristretto255 group
  order `2^252 + 27742317777372353535851937790883648493`. Branch strings (`"account"` /
  `"view_only_key"`) match `KeyBranch::as_str()`.

## Testing

Two layers of tests:

- **Self-consistency tests** (`test/*.test.ts`, excluding `golden-vectors`) — round-trip and
  invariant checks (create→import, encipher→decipher, determinism, key uniqueness) that don't
  depend on external vectors.
- **Golden vectors** (`test/golden-vectors.test.ts`) — checked byte-for-byte against output
  produced by the real, unmodified upstream Rust crates (`tari_common_types`, `tari_crypto`,
  `tari_hashing`) via a throwaway `cargo` harness, covering `encipherSeed`/`decipherSeed`,
  mnemonic encoding, and `deriveAccountKeys` at multiple indices. This is what stands between a
  recovery phrase and either losing funds or a wallet that silently fails to interoperate with
  the official wallet daemon.

```sh
npm install
npm test
```

## License

BSD-3-Clause — see [LICENSE](./LICENSE), including the non-affiliation disclaimer.
