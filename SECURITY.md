# Security

How Orbhoarder protects players' data, the limits of that protection, and how to report a problem. What data is collected and where it goes is in [PRIVACY.md](./PRIVACY.md). The full checklist of app hardening (Electron windows, the local server, input checks, CI) with its status is in [SECURITY-BASELINE.md](./SECURITY-BASELINE.md).

Written from the code in December 2026 (the code after 1.0.109, including private sharing from [#576](https://github.com/Deathloom/awakened-poe-trade/pull/576)).

## Reporting a vulnerability

Please don't post it in a public place (Discord channels, GitHub pull requests or discussions). Send it privately to the maintainer, **Deathloom**, as a direct message in the Orbhoarder Discord server, with:

- what you found and which part it is in (the app, the login service, a Path of Building fork),
- the steps or a small example that shows it,
- the version (Orbhoarder window → Settings → About).

You'll get an answer as soon as the maintainer can; this is a hobby project, so there is no fixed response time. Security fixes go into the next test build and stable release, and the changelog says what was fixed once players have the update.

**Supported versions:** the newest stable release, and the newest test build for testers. Older versions get fixes only by updating.

## Private build sharing

Private sharing is used with the Discord sign-in once the login service has it set up (see [PRIVACY.md](./PRIVACY.md#build-sharing-and-the-login-service)). Code: `main/src/pob/vault-crypto.ts`, `private-vault.ts`, `private-gateway.ts`, `private-key-store.ts`, and the login service in `worker/src/v2/`.

| What | How |
|---|---|
| Where encryption happens | On the player's PC, in Orbhoarder. Path of Building's sync talks to a small local gateway on `127.0.0.1` under a random secret path; the gateway encrypts before upload and decrypts after download. The PoB forks allow plain HTTP only to `127.0.0.1:<port>/`, never through a proxy or a redirect. |
| Build files | AES-256-GCM with a random 96-bit nonce per write, gzip before encryption. The account, file id and key version are bound in as additional data, so a file can't be swapped for another or moved. File details (path, hash, size) are encrypted the same way. |
| File names on the service | HMAC-SHA256 of the path with a key only the owner has |
| Each player's keys | An X25519 key pair, an ML-KEM-768 (FIPS 203) key pair and a versioned AES-256 vault key, made on the PC with Node's crypto module (no added crypto library) |
| Sharing a key with a friend | Sealed to the friend's public key with hybrid X25519 + ML-KEM-768. Both shared secrets go into one HKDF-SHA256 (salted with both ciphertexts and the recipient's whole public key), then AES-256-GCM. It stays safe as long as either X25519 or ML-KEM-768 holds, so recorded traffic can't be opened later with a quantum computer. |
| Access requests | The asker's name and message are sealed to the owner's public key. The seal is bound to a hash of the asker's public key, so the service can't swap in a key of its own: the owner's PC opens the note only with the key the request carries, and a request it can't check is shown as unchecked and can't be approved. |
| Key check codes | Each player has a short code from a hash of their public key (Build sharing → Private sharing → Account). Compare it with your friend in a separate message before approving. Keys of approved friends are pinned: a later key change isn't followed silently. |
| Taking access away | Remove deletes the friend's access and your PC makes a new vault key and encrypts your builds again |
| Keys on the PC | Encrypted with Electron's `safeStorage` (Windows DPAPI, tied to your Windows user). Without it nothing is written to disk. |
| Recovery code | 160 random bits, shown once. scrypt (N = 2^15, r = 8, p = 1) turns it into the key that encrypts the key backup kept on the service, so a new PC can restore. The service can't open the backup. |
| Who you are to the service | `a_` + HMAC-SHA256 of your Discord ID with a service secret. The Discord ID and name are not stored or logged. |
| Sign-in tokens | Signed by the service; they expire after 8 hours and renew for up to 30 days. Kept in Windows Credential Manager. |
| Abuse limits | Per-account limits on storage, files, writes per day, access requests per day, pending requests and approvals; a calls-per-minute limit; a block list of account codes; optional minimum Discord account age when the group opens sign-in to everyone. |
| Service logs | Cloudflare request logs and traces off; only the stack of an unexpected error is logged. |

## Updates

| What | How |
|---|---|
| Where updates come from | This repository's GitHub releases, over HTTPS. electron-updater checks the installer's SHA-512 from `latest.yml`. |
| Update signature | The app installs an update only with a valid **Ed25519** signature over `orb-update-v1\|<version>\|<installer SHA-512>` (`main/src/update-signature.ts`). The Release workflow signs with a key kept as a secret of the `release` environment, checks that it matches the app's public key before it builds, and doesn't publish a release without the signature. This applies to updates installed by a version that has the check (from the release that includes #576). |
| First install | The installer isn't Windows code-signed (SmartScreen warns). Each installer has a GitHub build provenance attestation: `gh attestation verify Orbhoarder-Setup-x.y.z.exe -R Deathloom/awakened-poe-trade`. Stable releases are built only from `master`. |
| Path of Building | Downloaded from our forks at a pinned commit. Every file is checked against that commit's manifest; a change in a fork reaches players only after a pull request here moves the pin. |

## Dependencies and checks

- Exact versions in `package.json` (`save-exact`), lockfiles committed, CI installs with `npm ci`.
- CI fails when a dependency that ships in the app has a known high or critical advisory (`npm audit --omit=dev --audit-level=high`). Build-only tools are watched by Dependabot.
- GitHub Actions pinned to full commit SHAs, least `permissions`, protected `master` and `dev`, secret scanning with push protection, OpenSSF Scorecard.
- Details: [SECURITY-BASELINE.md](./SECURITY-BASELINE.md).

## Known limits

These are true by design or not solved yet:

- **Whoever ships the app can change it.** The person who holds the update signing key (today the maintainer) could ship a version that sends your keys or builds elsewhere. Encryption protects you from the service, GitHub and anyone who gets into them, not from a malicious app release. Pinned dependencies, the public code and the signed, attested releases make that visible, not impossible.
- **The operator can link account codes to Discord IDs they already know.** They hold the hash key, so they can compute the code for a known Discord ID.
- **The service sees the shape of sharing:** account codes, who asked or approved whom, file counts and sizes, and the day of last use. Not names or build contents.
- **The friends' trade board is not encrypted.** Every signed-in player and the operator can read it.
- **A removed friend keeps what they already pulled.** Removal stops new access; it can't erase copies.
- **The sign-in carries your Discord refresh token** encrypted with the service's secret, so whoever holds that secret could use it with Discord's `identify` and `guilds.members.read` scopes.
- **Older GitHub-backed sharing was not encrypted.** It is switched off (`LEGACY_GITHUB = "off"`, 13 Dec 2026), but what it uploaded stays in POE-Builds/poe-builds until the operator removes it. See [PRIVACY.md](./PRIVACY.md#older-sharing-github-backed).
- **Sign-in is open to any Discord account** at least 14 days old. Abuse limits: per-account calls per minute, daily writes and access requests, storage per account, caps on new accounts per day and in total (`MAX_NEW_ACCOUNTS_PER_DAY`, `MAX_ACCOUNTS`), and `BLOCKED_ACCOUNTS` to shut out an account code.
- **Losing the recovery code** and the PC means the encrypted builds on the service can't be opened. The builds on your PC are unaffected.
- **The phone link is plain HTTP on your home network**, protected by a key. Accepted for home networks only.
- **No Windows code signing** (see Updates).
- Open items are listed at the end of [PRIVACY.md](./PRIVACY.md#open-items).
