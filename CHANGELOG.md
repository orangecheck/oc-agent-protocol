# Changelog

All notable changes to the OC Agent Protocol specification.

## [Unreleased]

### Changed — 2026-12-27

- **§8 guarantee table and §14 checklist; PROTOCOL's action commitments; SECURITY guarantees 1 and 2, T8 and compliance 1.** Wording only, no wire or verification change. A signature proves who signed, not when: `issued_at` and `signed_at` are the signers' own statements (§12), and an anchor, outside the signature, bounds the signing by its block (§5). Either the principal or the agent may revoke, whatever `revocation.holders` says (§9). A verifier rejects a delegation or action with unknown `v` and never refuses a revocation over it (§9).
- **LIFECYCLE §1.1 to §1.3 and §3; SPEC §1 and §3.** The notes say what §8.3, §8.4, §9.3 and §9.5 say: the canonical message is what the id covers (`revocation.holders` is outside it); the bond check is optional, for a verifier whose policy requires a bond; an action's anchor is compared against an anchored revocation, and against an unanchored one both `signed_at` claims are, so a backdated action is caught only when the revocation is anchored; an action is in its window when `issued_at <= signed_at < expires_at`. §1 (Actors) and §3 (the envelope table and the authenticity rules) say the principal or the agent may sign a revocation, as §9.5 does; LIFECYCLE §1.3 says a revoker. No canonical-message, id, signature or vector change.
- **WHY.md, why scope strings.** The scope string is read where the client shows it; the wallet signs the delegation's id (SPEC §4.5), not the scope text. No rule changes.

### Changed — 2026-12-18

- **§8.1 step 5a, the key holder's read floor.** A verifier that checks key holders reads the principal's key-holder records to the read floor of OC Attest `KEY-HOLDER.md` §7, no longer §10.4's; step 8a, `SUB-DELEGATION.md` and `FEDERATION.md` read as step 5a does. Key records carry a write quorum of their own, three (`KEY-HOLDER.md` 1.1.0 §9), so that floor is three of five. §10.4 is unchanged: a revocation's absence keeps the write quorum of 2 (§9.4) and the floor of four of five. No canonical-message, id, signature or vector change.

### Changed — 2026-12-11

- **§8.4 step 15c, clarified.** `D.bond` declares sats only. The attestation's `sats_bonded`, resolved now, must still be at least `D.bond.sats` whatever the caller's policy, as §11's `E_BOND_UNVERIFIED` row says; a policy threshold above `D.bond.sats` has already refused at step 14. `days_unspent` is checked against the caller's policy alone. No canonical-message, id or signature change.
- **A delegation declares sats only, in the prose too.** §2's attestation reference, §12.4, `PROTOCOL.md`'s example delegation and `LIFECYCLE.md`'s bond row no longer read as if a delegation declares days; `LIFECYCLE.md` named a `bond.days` field the envelope does not have. Non-normative.

### Added — 2026-12-11

- **Bond vectors v103 and v104.** v103 is v01's delegation, which carries no bond, under a policy that requires one: `E_NO_BOND` (§8.4 step 13). v104 is v02's bond, declared at 500000 sats, under a policy that requires 600000: `E_BOND_UNMET` (step 14), though the attestation bonds 600000 sats now.

### Changed — 2026-12-09

- **Reference relay set** (§10.1): names `nostr.mom` and `nostr-01.yakihonne.com` in place of `relay.damus.io` and `nostr.oxtr.dev`, as `@orangecheck/nostr-core` 0.8.4 and 0.9.1's default set does and the reference app now uses. Non-normative; nothing a client MUST do changes.

## [2.1.0] — 2026-12-02 — the key holder

**Minor release.** No canonical-message, id or signature change. A verifier that does not check key holders gives the same result as 2.0.0 for every envelope.

### Added — 2026-11-30

- **§11 names the federation codes.** `E_FEDERATION_DESCRIPTOR_MISMATCH`, `E_FEDERATION_THRESHOLD_MISMATCH`, `E_FEDERATION_BELOW_THRESHOLD`, `E_FEDERATION_UNKNOWN_GUARDIAN` and `E_FEDERATION_DUPLICATE_GUARDIAN`, the codes vectors v20–v24 give, are listed with the rest, and `FEDERATION.md` §3.3 steps 3–7 and §4 name the one each gives. A federation revocation short of M is `E_FEDERATION_BELOW_THRESHOLD`. No result changes.
- **§8.1 step 5a and §8.2 step 8a, the key holder (optional).** A verifier MAY judge a delegation's signature for `principal.address`, and an action's for `signer.address`, under OC Attest `KEY-HOLDER.md` 1.0 §8, reading the address's key-holder records from the relays of step 7 to §10.4's read floor. A delegation carries no anchor and is judged with no evidence. An action is judged with the height of its verified anchor, or none while it is pending, so one anchored at or below a takeover's since block is refused and one anchored below the custodial binding's own anchor is plain Bitcoin. A refusal is the new code `E_KEY_HOLDER_REFUSED` (§11), not `E_BAD_ACTION_STAMP`. An unread key holder is a check not performed: the verifier fails for now or reports it unchecked, and never refuses for it. A revocation is not judged (§9.5, `FEDERATION.md` §4): it only ends what its signer granted. A verifier that skips the steps MUST NOT report the key holder as checked, and they become a MUST at this spec's next major. Additive: no result a verifier gave before changes. `SUB-DELEGATION.md` §2.2 step 3c judges each link, and `FEDERATION.md` §3.3 step 9 counts toward the threshold only the guardian signatures it accepts, unchecked when the unread ones would reach it. It runs once steps 1–8 pass, so `E_KEY_HOLDER_REFUSED` there means at least M signatures verified and the rule brought the accepted count below M; a delegation that fails an earlier step keeps that step's code. §8.5, §12.2 and §14 say the same. Vectors v94–v102 carry a `key_holder_check` block.

## [2.0.0] — 2026-11-29 — an anchor covers the signed envelope

**Major release.** An audit can now give a different result from 1.11 for the same envelopes (v83: ok becomes `E_REVOKED`; an anchor over an id stops counting), and a change of result in a spec at 1.0 or later takes a major. No canonical-message, id or signature change; `v` stays 1. What changes is which anchors count, and what an audit does with a revocation that is not anchored. An anchor over an id, as 1.11 made them, no longer counts: stamp the envelope's `anchor_digest` again.

### Changed

- **§5.5, §5.6 (new), §9.2.** An action's or a revocation's OTS anchor covers `anchor_digest`, the SHA-256 of its canonical message followed by LF and a `sig: ` line carrying the signature in standard padded base64. A proof over the `id` anchors nothing: the id leaves out the signature, so its bytes can exist before anyone signs them. `canonical_sig` is defined in §5.6 itself: the verifier's BIP-322 base64 decode of `sig.value` (`smp` prefix dropped, whitespace ignored, either RFC 4648 alphabet, padding optional), re-encoded as RFC 4648 §4 padded base64, so every text of one signature has one digest. It equals OC Vote's `canonical_sig`. Copies with different signature bytes each have their own, and an envelope's anchor is the lowest verified anchor among its copies.
- **§5.5, §8.6.** An anchor shows that the signature existed when its block was mined. It bounds the signing from above and never fixes `signed_at`. An audit reports the anchor's block height; a caller comparing it with `expires_at` allows for a header's time.
- **§9.3, §8.1 step 7, §8.6, §11.** The order in an audit is a table. An anchored revocation revokes an action anchored in its block or later, and one not anchored. A revocation that is not anchored never revokes in an audit: dated at or before the action it gives the new `E_REVOCATION_UNPLACED`, which neither accepts nor refuses the action and which a site shows as "revocation time unknown"; dated after it, it has no effect. In 1.11 an anchored revocation revoked an action with no anchor whatever the dates, as it still does, and the two `signed_at` values decided whenever the revocation had no verified anchor. Live verification is unchanged.
- **§8.2 step 8.** The base stamp check walks the proof from `anchor_digest`, not `id`.
- **§12, §14, SUB-DELEGATION.md §2.2, FEDERATION.md §4, PROTOCOL.md, LIFECYCLE.md, SECURITY.md.** The same rules. A federation revocation has no anchor form yet and counts as not anchored. SECURITY adds T9b–T9f, lists the forms of a signature that verify (§3.3: a legacy BIP-137 signature has up to eight), and says that a record without an anchor of its own, such as an agent-sworn OC Pledge, is ordered against a revocation only by its claimed date (§3.4).
- **Test vectors v81–v93** (`generate-anchors.mjs`). Each carries an `anchor_check` block: the anchor message and digest, and in v83–v93 an audit against revocations with the anchors a verifier has checked, the expected outcome, and the outcome under 1.11.

### Added

- **§8.4 step 15, a linked wallet (optional).** A verifier MAY accept a bond attestation by a wallet address linked to `principal.address` under OC Attest `KEY-HOLDER.md` §8.1, a proposal: the link, asked about now, is to the principal and its verdict is accept. No money is kept at an orangecheck account's identity address, so this is how its delegations carry a bond. Additive: a verifier that does not read wallet links refuses such an attestation, as 1.11.1 does. §2, §4.4, §8.5, §11, §14, PROTOCOL.md and SECURITY.md say the same. Vectors v79–v80 carry a `bond_check`, and a `wallet_link_check` beside it.

### Changed — 2026-11-26

- **§3, WHY.** The list of kind 30078's users names all four that publish on it: OC Attest, OC Lock, OC Pledge and OC Chat. Both already link the public family registry. No kind or `d`-tag change.

## [1.11.1] — 2026-11-25 — errata: a bond is the principal's own attestation

**Errata release. No envelope, canonical-message or signature change, and no
id changes.** §4.4 already required `bond.attestation_id` to name an
attestation signed by `principal.address`. §8.4 step 15 now checks it.

- **§8.4 step 15.** The bond check requires, against the attestation as
  resolved now: its id is `bond.attestation_id`, its address is
  `principal.address`, and its declared `sats_bonded` and `days_unspent`
  still hold or exceed the caller's policy. Else `E_BOND_UNVERIFIED`.
- **§2, §4.4.** A verifier that cares about stake MUST check that the
  attestation was signed by `principal.address`, as step 15 does.
- **§8.5, §11.** `E_BOND_UNVERIFIED` absent means the bond is an attestation
  of the principal's own address; the code also covers an attestation that is
  not the principal's.
- **§14.** New checklist item for the step 15 address check.
- **`SECURITY.md` T10.** The same check.
- **Vectors v77–v78.** v02's delegation with a `bond_check`: the principal's
  own attestation is accepted (v77); one whose address is not
  `principal.address` is refused with `E_BOND_UNVERIFIED` (v78).

## [1.11.0] — 2026-11-21 — a relay has answered only when it answered in full

**Minor release. No envelope, canonical-message or scope grammar change.**

- **§6, §9.4, §10.1, SUB-DELEGATION §4.1 event content** (2026-11-11). An
  event's content is the envelope as JSON, and a publisher SHOULD write its
  canonical JSON. A reader parses the content and recomputes the id from the
  fields, and does not hash the bytes of the content, so content that differs
  from the canonical JSON in key order, whitespace or the final LF is still
  the same envelope. §6 no longer lists event content among the places
  canonical bytes are required. Nothing already published becomes
  non-conformant.
- **FEDERATION §2** (2026-11-11). A guardian's address takes the same four
  types as SPEC §2, P2SH-P2WPKH included; the reference verifier never
  limited guardians to three.
- **§2, SECURITY** (2026-11-11). §2 names P2SH-P2WPKH among actor addresses,
  as §8.1 and §8.2 already check it and v69 and v70 sign from one. SECURITY's
  BIP-322 row names the same four types and the vectors that carry them, and
  says `@orangecheck/bip322` checks P2TR on the key path and not P2WSH.
- **§6** (2026-11-11). Says the canonical JSON bytes, with their final LF,
  serialize an envelope and never feed an id, which `H` takes over the
  canonical message with no trailing LF. A canonical JSON string without the
  LF is the same canonicalization.
- **Signature vectors v67–v76** (added 2026-11-11). v01's
  delegation and v03's action, signed by one disclosed burn key per address
  type as both principal and agent: P2PKH in BIP-137 form; P2SH-P2WPKH, P2WPKH
  and P2TR in BIP-322 simple form. Each MUST verify. v75 is v72 with one
  signature byte flipped, which MUST NOT (`E_BAD_ACTION_STAMP`); v76 is v71
  with one flipped, which MUST NOT (`E_BAD_SIG`). Each carries a
  `signature_check` block; `test-vectors/generate-signatures.mjs` writes them.
  Non-normative; nothing a client MUST do changes.
- **§3, SUB-DELEGATION §4, WHY.** The family's kind range is 30078–30115
  (OC Chat claims 30110–30115), not 30078–30099, and §3 and WHY link the
  public family registry. WHY's list names 30082 as OC Vote's reveal, which
  it is, not a tally, and adds 30086. No kind or `d`-tag change.
- **§7.5 erratum.** The blanket grant is written `http:request`, with no
  constraint list. §7.1's grammar, where every constraint names a key, never
  admitted the example `http:request(*)`, and neither did the reference
  agent-core.
- **§9.4.** A revoking client SHOULD keep publishing until at least two of
  the relays verifiers ask serve the revocation back, the write quorum §10.4's
  read floor assumes, and SHOULD report it as not yet in effect until then.
- **§10.4, §8.1 step 7, §14 checklist; SECURITY T7 and §5 item 7.** A relay
  has answered only when it answered in full: each read paged with `until` to
  a page shorter than the `limit` asked. A read cut off at a full page, or one
  where the relay stopped answering, is not hearing back, as in OC Lock §3.5.
  "No revocation" stands only when at least the read floor of the relays asked
  (those asked, less the write quorum of 2, plus one) answered in full and no
  relay was cut off; otherwise it is unchecked, never unrevoked. Before, `EOSE`
  alone counted, and any one relay that answered could speak for the rest, so
  flooding only the relays holding a revocation left a non-holder to say the
  delegation was unrevoked.
- **§10.4, §9.4, SECURITY T7 and §5 item 7.** The read floor is never fewer
  than one, so a verifier that asks a single relay needs that relay to answer
  in full: silence alone is never "no revocation". §9.4's silent relay is
  therefore one of two or more asked, and when verifiers ask fewer than two
  relays, a revoking client publishes until every one serves it back. The
  family's readers, and agent-core's README example, already clamp it with
  `max(1, …)`.
- **§10.4.** A client verifies each event under NIP-01 (its `id` and its
  `sig`) before it merges or deduplicates answers across relays, and drops one
  that fails, so a relay serving junk under another event's id cannot displace
  that event, and a revocation cannot go missing that way.
- **§10.4.** Copies are never collapsed by an id before they are verified: a
  delegation id leaves out the principal's signature, and a revocation's
  stated `id` is a copy outside its signature (§9.1). A client considers each
  delegation copy and keeps every revocation whose signed bytes verify.
- **§7.6.** Names the product sections where a verifier reads a content
  key's value from the product envelope: OC Vote §10 item 9, OC Lock §7.5,
  OC Chat §12 and OC Pledge §7.3 step 4.

## [1.10.0] — 2026-10-25 — one reading for numbers and methods; unregistered keys bind

**No envelope, canonical-message or signature format change.** A scope with a
value that is not a decimal integer for an integer key, a `method` with a
lower-case letter, or hex, a MIME type, a bech32 address or a URL's scheme or
host with an upper-case letter, is now malformed.

- **§7.2 rule 4.** Values of typed keys have one spelling, in ASCII. An
  integer key (`kind`, the `max_*` keys) takes a decimal integer; `method` an
  RFC 9110 token with no lower-case letter; `node`, `poll_id` and
  `content_hash_prefix` lower-case hex; `mime` a lower-case type/subtype with
  no parameters; a bech32 or bech32m `recipient` or `counterparty` lower case,
  while a base58 address keeps its case; a URL (`origin`, `server`, `relay`)
  no backslash and a lower-case scheme and authority, its path as written. A
  scope with any other value for these keys is malformed
  (`E_BAD_SCOPE_GRAMMAR`), granted or exercised, in either mode. Rule 2's
  SHOULD on lower case becomes this MUST.
- **§7.4.** `!=` compares the values of an integer key as integers: `kind=00`
  does not meet `kind!=0`.
- **§7.2 rule 5, §7.4.** A registered prefix key (`content_hash_prefix` of
  `stamp:sign`) means "starts with": it is granted with `=`, an exercised value
  meets it by starting with it (`=abc` meets `=ab`), and `!=` on it is
  malformed. A key is a prefix key by registration, not by its name.
- **§8.3 step 12a.** Content-bound keys are read from the action's own signed
  content, never from the agent's claim: for `stamp:sign`, `mime` from
  `content.mime`, `max_bytes` from `content.length` and `content_hash_prefix`
  from `content.hash`. The values derived MUST meet a grant that admits the
  exercised scope, else `E_SCOPE_DENIED`, and a signer signs no action whose
  content falls outside its own claim. SECURITY T3a. Other values compare byte for byte, so a key whose
  values still have two spellings of the same thing (a URL with and without
  its default port) is granted with `=`.
- **§7.6.** Permissive mode accepts an unregistered key, and the key still
  binds: an exercised scope must meet it. The text said permissive mode
  ignored the key; `@orangecheck/agent-core` has always applied it. SECURITY
  T11, T12 and checklist item 4 say the same.
- **Vectors.** v43 (grants written with `!=`), v44 (`kind=1` meets
  `kind!=0`), v45 (`kind=00` does not: `E_SCOPE_DENIED`), v46 (`method=post`:
  `E_BAD_SCOPE_GRAMMAR`), v47 (`kind=abc`: `E_BAD_SCOPE_GRAMMAR`), v48 (an
  unregistered key read in permissive mode, with `expected.strict_outcome`)
  and v49 (an exercised scope without it: `E_SCOPE_DENIED`); v50 (upper-case
  hex), v51 (a mixed-case MIME type) and v52 (an upper-case bech32 address),
  each `E_BAD_SCOPE_GRAMMAR`, and v53 (a base58 address in its own case, which
  MUST verify); v54 (an upper-case URL host: `E_BAD_SCOPE_GRAMMAR`) and v55 (a
  URL path in mixed case, which MUST verify); v56 (a MIME type with
  parameters: `E_BAD_SCOPE_GRAMMAR`), v57 (`content_hash_prefix!=ab`:
  `E_BAD_SCOPE_GRAMMAR`), v58 (`content_hash_prefix=ab`), v59 (`=abc` under
  it, over content whose hash starts with `abc`, which MUST verify), v60 (a
  method with a Cyrillic letter: `E_BAD_SCOPE_GRAMMAR`), v61 (`=ac` under v58:
  `E_SCOPE_DENIED`), v62 (a `stamp:sign` grant bounding all three
  content-bound keys), v63 (content within it, which MUST verify), and v64 to
  v66 (content 999999 bytes long, of another mime, or with a hash outside the
  prefix, each under a claim that repeats the grant: `E_SCOPE_DENIED`). `inputs.scope_mode` names the mode a vector is read in.

**For implementers.** `@orangecheck/agent-core` 2.10.0 checks these values in
`validateScope`, and its `isSubScope` compares integer keys as integers under
`!=` and refuses a malformed value there too.

## [1.9.0] — 2026-10-24 — a revocation is decided on its signed bytes

**No envelope, canonical-message or signature format change.**

- **§9.1.** A signer MUST write the reason as printable ASCII (0x20–0x7E), at
  most 128 bytes. A verifier MUST NOT read the reason to decide: a revocation
  whose signature and revoker check out revokes whatever its reason holds. A
  reason shown to a person has its control, bidi, invisible and
  line-separating characters escaped. An absent or `null` reason is `""`.
- **§9.1.** `v`, `id`, `kind`, `sig.pubkey` and `sig.alg` are copies outside
  the signature; a verifier MUST NOT refuse or skip a revocation over them. It
  computes the id from the signed fields and checks the signature, and any
  anchor, against that id and the signed `signer.address`. It MAY flag a stated
  `id` or `kind` that differs.
- **FEDERATION.md §4.** A federation revocation stands on M signatures that
  verify from distinct guardians; extra entries beside them, and the
  `sig.alg` / `sig.threshold` copies, are passed over. A grant stays strict.
- **Vectors.** v34 (a reason outside ASCII), v35 (a tab and a line break),
  v36 (300 bytes), v37 (no `sig.pubkey`), v38 (`v` as text), v39 (a
  federation revocation with extra bad entries), v40 (a `null` reason), v41 (a
  stated id that differs) and v42 (another `kind`) each verify and revoke their
  delegation; `expected.delegation_outcome` is `E_REVOKED`, and v40–v42 list
  `expected.flags`.

**For implementers.** Revoking only removes authority, so nothing outside the
signed bytes may stop it. `@orangecheck/agent-core` 2.9.0 verifies this way;
its `authoredReasonProblem` is the signer's rule and `shownReason` the
display escape.

## [1.8.0] — 2026-10-22 — the agent may always revoke

**No envelope, canonical-message or signature format change.**

- **§9.5.** The delegation's principal and its agent may always sign a valid
  revocation, whatever `revocation.holders` says. `holders` is not part of the
  canonical message, so it is informational and decides nothing. A revocation
  signed by any other address is `E_REVOKER_UNAUTHORIZED`.
- **§4.4, §9.1, §11.** Say the same. FEDERATION.md §4, SUB-DELEGATION.md,
  LIFECYCLE.md and SECURITY.md follow.
- **Vectors.** v08's revoker is now a third party (`E_REVOKER_UNAUTHORIZED`).
  New v33: the agent's revocation of v01, whose `holders` is `["principal"]`,
  verifies.

**For implementers.** A verifier that decided the revoker from `holders` MUST
accept the agent's signature on every delegation.

## [1.7.0] — 2026-10-21 — live verification, and audits of past actions

**No envelope, canonical-message or signature format change.** Verification
now names its time. Live verification decides whether to act on an action,
and runs at the time of verification. An audit checks a past action as of its
own `signed_at`.

- **§8 (intro).** The two forms. A verifier deciding whether to act on an
  action MUST verify live.
- **§8.1 step 6.** The delegation, and under a chain every link, is checked at
  the time of verification.
- **§8.1 step 7.** A revocation in effect at or before the time of
  verification refuses the action, as does one whose effective time precedes
  the action's `signed_at`.
- **§8.3 step 11a (new).** Freshness: `signed_at` lies within the verifier's
  bound of the time of verification, 120 seconds RECOMMENDED. Else the new
  code `E_STALE`.
- **§8.3 step 11b (new).** Single use: a verifier that acts on actions acts on
  each action id once.
- **§8.6 (new).** Auditing a past action. The result says `signed_at` is the
  agent's claim unless a checked OTS anchor fixes it, and is never used to
  decide whether to act now.
- **§9.3.** When a revocation is in effect for live verification.
- **§11.** `E_STALE`; `E_REVOKED` covers a revocation in effect at the time of
  verification.
- **§12.2, §14.** An unanchored `signed_at` is the agent's statement; the
  compliance list names live verification.
- **SECURITY.md.** Guarantees 5 and 6, T5, T9, a new T9a, and requirement 6
  follow. §7 lists sub-delegation and encrypted scopes as shipped.
- **SUB-DELEGATION.md §2.2 step 5, PROTOCOL.md, WHY.md, LIFECYCLE.md** follow.
- **New vectors.** v30 (`E_REVOKED`), v31 (`E_EXPIRED`) and v32 (`E_STALE`)
  are live vectors, carrying `verified_at`, `max_skew_seconds` and
  `revocations` in their inputs. Every other vector's verdict is unchanged.

Reference implementation: `@orangecheck/agent-core` 2.7.0. `verifyAction` is
live verification; `verifyActionAsOfSignedAt` is the audit.

### Fixed — 2026-10-21

- **Reference relays** (§10.1): names the relays the reference app now uses. `relay.snort.social` and `offchain.pub` left them on 2026-10-21: snort kept none of the family events it accepted, and offchain refused events signed by fresh keys, which is how this spec says to publish (a fresh Nostr key per publish). `nostr.oxtr.dev` joined. Non-normative; nothing a client MUST do changes.

## [1.6.2] — 2026-10-21 — errata: scope values keep their case

**Errata release. No envelope or signature format change, and no change to
any id the reference implementation has produced.** §7.2 rule 2 said bare
tokens are lowercased unless the key is registered as case-sensitive. It is
withdrawn. Values are kept exactly as written, and §7.4 compares them byte for
byte. Producers SHOULD write hex, bech32 addresses and MIME types in
lowercase.

Why the rule, not the implementations, was wrong:

- **Folding case changes values that depend on it.** Only the four adapter
  keys were marked case-sensitive (1.4.0). Base58 addresses (`recipient`,
  `counterparty`), URL paths (`origin`, `server`, `relay`), MCP tool names
  (`tool`) and HTTP methods (`method`, case-sensitive under RFC 9110) were not.
  Lowercased, `1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2` is no longer an address.
- **Folding case widens a grant.** `mcp:invoke(tool=getWeather)` would also
  admit `tool=GetWeather`, a different tool on a server that tells them
  apart. Keeping case can only narrow a match.
- **Nothing implemented it.** The reference canonicalizer has always kept
  values as written, and no vector carried an upper-case value. The rule's own
  §7.3 example, `method=GET`, was not canonical under it.

An implementation that did lowercase computes a different id for any envelope
with an upper-case value; none is known. The 2026-10-21 relay read in 1.6.1
found no published delegation for this to affect.

- **§7.2 rule 2.** Reworded as above.
- **§7.6.** The four "case-sensitive" notes stay true; they no longer exempt
  anything.
- **New vector.** v29: an MCP tool name, a URL path and a base58 address with
  upper-case letters, kept in the canonical message and the id.
- **v09.** A smoke example cited §7.2 for lowercase product and verb; it cites
  §7.1, where that rule is.

Reference implementation: `@orangecheck/agent-core` 2.6.0 (unchanged
behaviour; adds a test that fails if values are folded).

## [1.6.1] — 2026-10-21 — errata: three vectors broke the 365-day limit

**Errata release. No envelope, canonical-message or signature format change.
The rule is unchanged.** §4.4 has always limited a delegation to 365 days from
`issued_at`. Three private-scope vectors expired in 2099, 26,663 days after
issue, and §8.1 did not say which step checks the limit or with which code. A
verifier that enforced §4.4 rejected three of the spec's own vectors.

- **v15, v16, v17.** `expires_at` is now `2026-04-29T12:00:00Z`, seven days
  after issue, as in v01. Expected verdicts are unchanged. The vectors store
  no id; the id derived from their inputs changes:
  - v15 `874116ba…c112` → `4ca90d58d23f26bbcaa636d8247c53c1dce1d6ba566471c7846b05ad14f8dc15`
  - v16 `d39d3e83…c1a6` → `190957432b11d74464d97b90299b667c76c7a96c3294566385545d32ab256b14`
  - v17 `7d988667…b6e4` → `1e61a6d769e5c0d707c60619d759097233b1ce4d950569c15001beb9eeab6c8a`
- **§8.1 step 2.** The shape check includes the §4.4 window: `expires_at >
  issued_at` and `expires_at - issued_at ≤ 365 days`, else `E_MALFORMED`. It
  does not depend on the verification time.
- **§4.4.** States the limit in seconds, 31,536,000, so a span that crosses
  29 February is measured the same way everywhere. A calendar year that
  includes one is 366 days and over the limit.
- **§11.** `E_MALFORMED` covers a window that breaks §4.4.
- **New vectors.** v27 (366 days, honest id) MUST be rejected with
  `E_MALFORMED`. v28 (exactly 365 days) MUST verify.

No delegation on `relay.ochk.io`, `relay.damus.io` or `nos.lol` was affected.
A read on 2026-10-21 (kinds 30083 and 30086, EOSE from all three) found no OC
Agent delegation or sub-delegation at all.

Reference implementation: `@orangecheck/agent-core` 2.6.0 enforces the window.
`@orangecheck/agent-signer` has refused to create a longer delegation since
its first release.

## [1.6.0] — 2026-10-20 — directory: sub-delegations findable by address

Additive. No envelope, canonical-message, id or signature change; verdicts on every
test vector are unchanged.

- **SUB-DELEGATION §4.1 / §4.2.** Sub-delegation events SHOULD carry two more `t`
  tags, `principal.address` and `agent.address`, as delegations do (§10.1), and a
  by-address query is defined. Events without them stay valid and are found by id.
- **WHY.md.** Kind 30084 is OC Agent's own action kind (OC Stamp's envelope
  structure on a kind of its own); the shared kind is 30083. The text had it the
  other way round.

## [1.5.0] — 2026-10-20 — directory: actions and sub-delegations findable by delegation id

Additive. **No envelope, canonical-message, id or signature change. Verdicts on
every existing test vector are unchanged.** The new tags are on the Nostr
event that carries an envelope, outside the canonical message and the
envelope id, so no artifact changes. 1.4.1 removed the action and
sub-delegation queries that relays reject and left no relay query that could
list either. This release adds the indexed tags those listings need.

### Added

- **§10.3 action event.** Publishers SHOULD add `["t", delegation_id]`. Query
  `REQ { "kinds": [30084], "#t": ["<delegation id>"] }` lists the tagged
  actions under a delegation. Keep only events whose `content.delegation_id`
  is the id asked for.
- **`SUB-DELEGATION.md` §4.1 sub-delegation event.** Publishers SHOULD add
  `["t", parent_id]` and `["t", root_delegation_id]`, one tag when the two are
  equal. §4.2 gives the query by parent or root id and the checks for each
  match. The envelope does not carry the root id, so a match by root is
  confirmed by assembling its chain.
- **§10.2.** Actions, revocations and sub-delegations all carry the delegation
  id they cite as a `t` tag in one form: 64 lowercase hex characters, no
  prefix, as revocations have since 1.2.1. One filter on kinds 30084–30086
  finds all three.
- **§10.4.** A relay that answered with no events has no event carrying the
  tag. Where the tag is SHOULD, that does not show the artifact is absent.

### Changed

- **§10.1.** The two `t` tags on a delegation event are a MUST. This states
  what publishers already emit. §10.1 also says outright that tags are outside
  the canonical message and id.
- **§10.1 co-claim note.** No longer recommends `#d`-prefix queries. Tag
  filters match whole values, so a prefix matches nothing. Stamp events tag
  `t` with `oc-stamp`, not `addr` and `hash`.
- **`SUB-DELEGATION.md` §4.2.** The by-id query drops `"limit": 1`. Any key can
  publish under any `d` value, so take the event whose envelope id matches and
  verifies, not the newest one. The §9 checklist fetches links by full `d`
  value, not by prefix.

### Evidence

Measured 2026-10-20, REQ only. On `relay.ochk.io`, `nos.lol` and
`relay.primal.net`, `#t` with a 64-hex delegation id on kind 30084, on kind
30086 and on kinds 30084–30086 together got `EOSE` from all three. `#t`
returned the indexed kind-30086 events those relays hold. Tag filters matched
whole values only: `#d` with a full value returned the event, and `#d` with
its prefix returned nothing on all three. A read of kinds 30083–30086 from
five relays found no event with an `oc-agent-` `d`-tag (`relay.damus.io`
refused the connection), so no published event is known to lack the new
tags.

### Migration

**None required.** Events without the new tags remain valid and are found by
id. No family publisher of kind 30084 or 30086 is active; publishers SHOULD
add the tags when they publish either kind.

## [1.4.1] — 2026-10-20 — errata: discovery queries that relays reject

**Errata release. No envelope, scope, or signature format changes — verdicts on
every existing test vector are unchanged.** The 1.2.1 errata fixed the
revocation query in §9.4. The same mistake remained in every other discovery
query the spec prescribed: each filtered on a multi-letter tag name, which
relays do not index.

### Fixes

- **§10.1 delegation event.** Lists the two `t` tags (principal address, agent
  address) as normative. §3 has directed verifiers to query `#t` since 1.2.1,
  and the reference publisher has emitted both since 2026-04-28; §10.1 did not
  list them.
- **§10.2 delegation discovery.** `"#principal"` and `"#agent"` replaced by
  `"#t"`, with the content checks that a shared `t` namespace needs (the other
  party's address, and OC Stamp envelopes on the co-claimed kind).
- **§10.3 action discovery.** `"#delegation"` removed. Actions are found by id
  (`#d`). There is no conforming query for every action under a delegation:
  the event carries the delegation id only in a multi-letter tag, and adding
  an indexed one would change the event format.
- **§10.4 (new) reading relay replies.** Filters use `#d` and `#t` only. A
  relay has answered only when it sent `EOSE` and every event it returned
  matches the filter. A `CLOSED`, an error `NOTICE`, a dropped connection, a
  timeout or an off-filter event means "not heard back", never "absent". A
  verifier concludes "not revoked" only from relays that answered; if none
  did, revocation is unchecked.
- **§8.1 step 7, §9.4, §14.** Point at §10.4.
- **`SUB-DELEGATION.md` §4.** `"#parent"`, `"#root"` and `"#agent"` removed.
  Sub-delegations are found by id (`#d`), and §4.3 chain assembly says so. §3
  gives the one-query revocation lookup for a whole chain.
- **`PRIVATE-SCOPE.md` §9.** No longer calls the multi-letter tags indexable.
- **`SECURITY.md` §3.1 T7 and §5 item 7.** The revocation query is `#t`, not
  `#delegation`. "Found no revocation" counts only relays that answered.

### Evidence

Measured 2026-10-20, REQ only. `relay.ochk.io`, `nos.lol`, `relay.primal.net`
and `relay.damus.io` each rejected every filter removed above: three with
`CLOSED … unindexed tag filter`, `relay.ochk.io` with a `NOTICE` and no
`EOSE`. A REQ carrying a `#t` filter alongside an `#agent` filter was
rejected whole. `relay.snort.social` ignored `#agent` and returned 50
unrelated kind-30083 events. Every replacement filter got `EOSE` on all four
relays, and `#t` and `#d` returned matching events on kind 30085 from relays
holding them.

### Migration

**None required.** The same sweep found no kind 30083–30086 event carrying an
`oc-agent-` `d`-tag on any of the four relays, so nothing was published in a
shape these fixes would miss.

Reference implementation: `@orangecheck/agent-core` 2.5.1 (error text names
the `#t` query).

## [1.4.0] — 2026-10-19 — registry: the four agent-stack adapter scopes

Additive. No envelope, canonical-message or signature change.

- **§7.3 / §7.6.** Registered the scopes the published adapters exercise:
  `anthropic:tool` and `openai:function` with key `name`, and `vercel:tool`
  and `langgraph:tool` with key `verb`. Strict verifiers previously rejected
  every envelope those adapters produce as an unknown scope, so they verified
  only in permissive mode.
- **§15.** The product list now includes `pledge`, registered in 1.3.0, and
  the four adapter products.

Reference implementation: `@orangecheck/agent-core` 2.5.0.

## [1.3.0] — 2026-09-24 — registry: `pledge:create`

Additive. No envelope, canonical-message or signature change.

- **§7.3 / §7.6.** Registered `pledge:create` with keys `max_bond_sats`
  (integer), `mechanism` and `counterparty`, as defined by oc-pledge-protocol
  SPEC §7.3. Strict verifiers previously rejected it as an unknown scope.

Reference implementation: `@orangecheck/agent-core` 2.3.0.

## [1.2.2] — 2026-09-24 — errata: revocation authority and anchor priority

**Errata release. No envelope, scope, or signature format changes — verdicts on
every existing test vector are unchanged.**

### Fixes

- **§4.4 / §9.5 authorised revokers.** `revocation.holders` is not part of the
  delegation's canonical message, so it can only add the agent. The principal
  is always an authorised revoker.
- **§9.3 effective time.** An OTS anchor counts for priority only after its
  proof is verified to commit the envelope's own `id` at the declared block.
  An unverified anchor is treated as absent. A verified action anchor against
  an unanchored revocation falls back to comparing `signed_at`.
- **FEDERATION.md §4.** A federation revocation is bound to a delegation whose
  principal is the same federation.

Reference implementation: `@orangecheck/agent-core` 2.2.0.

## [1.2.1] — 2026-09-02 — errata: revocation was undiscoverable

**Errata release. No envelope, scope, or signature format changes — verdicts on
every existing test vector are unchanged.** Two statements in `SPEC.md`
described operations that Nostr does not provide, and the reference client
implemented them faithfully, so spec and client were wrong together and agreed
with each other.

### Fixes

- **§9.4 revocation publication + crawl query.** The revocation event carried
  the delegation id only in a multi-letter `delegation` tag, and the spec
  prescribed `REQ { "kinds": [30085], "#delegation": [...] }`. NIP-12 relays
  index **single-letter** tag names only, so that filter matches nothing on a
  conforming relay. A conforming verifier therefore found **no revocations and
  honoured a revoked delegation** — the worst available failure direction.
  The event now normatively carries `["t", delegation_id]` (alongside the
  existing `["t", signer.address]`), and the crawl query is `#t`. Because `t`
  is a shared namespace on these events, a matched event MUST be confirmed
  against `content.delegation_id`.
- **§3.3 kind-30083 disambiguation.** Previously read "Verifiers MUST filter by
  `#d` prefix", which is not an operation NIP-01 defines — tag filters are
  exact-match. Replaced with the implementable rule: query an indexed
  dimension you already know (`#t` address, or `#d` with a full
  `oc-agent-del:<id>`), then discard events whose `content.kind` is not
  `agent-delegation`.

### Migration

**None required.** A relay sweep on 2026-09-02 across `relay.ochk.io`,
`relay.damus.io`, `nos.lol`, `relay.snort.social` and `relay.primal.net` found
zero kind-3008x events carrying an `oc-agent-` `d`-tag prefix, so no published
revocation predates this fix. (The 447 events in that kind range belong to
unrelated applications — a reminder that 30080–30086 are generic NIP-78
addressable kinds, not a reserved allocation, and that the `d`-tag namespace
plus the content-`kind` check are both load-bearing rather than decorative.)

Reference client fix: `oc-agent-web` `lib/nostr/event.ts` +
`lib/nostr/client.ts`, with regression tests that fail against the pre-fix
event shape.

## [1.2.0] — 2026-04 — private-scope and federation principal

Two additive add-ons shipped as 1.2.0: `PRIVATE-SCOPE.md` and `FEDERATION.md` (both 2026-04-28).

### Private scope

Additive extension. No v1.0 / v1.1 envelope, scope, or signature format changes. Introduces an optional confidential mode for the delegation `scopes` field, an OC Lock dependency, four new error codes, and a verifier extension. v1.0 verifiers fail closed on private-mode envelopes (correct); v1.2 verifiers handle both modes.

#### Added

- **`PRIVATE-SCOPE.md`** — normative companion document. Defines the optional `scopes_encrypted` field as a wholesale OC Lock v2 `LockEnvelope` (`kind: "identity"`) wrapping a canonical JSON array of scope strings as its payload. Mutual exclusion with the v1.0 `scopes` field — exactly one MUST be present. Verifier algorithm extension (`SPEC.md` §8.1 PRE-VERIFICATION steps P1–P6: mutual exclusion, presence, issuer binding, inner-sig verify, decryption capability check, decrypt then proceed). Composition rules with v1.1 sub-delegation chains (each link MAY independently use private mode; mixed chains are valid). Three new threat-model entries (T17 relay-observable scope leakage RESOLVED, T18 recipient-identity leakage ACKNOWLEDGED, T19 forward-secrecy on key compromise, T20 cross-mode replay). Implementer's checklist and worked example.
- **Four new error codes** (added to `SPEC.md` §11):
  - `E_SCOPES_BOTH_PROVIDED` — envelope carries both `scopes` and `scopes_encrypted`.
  - `E_SCOPES_NEITHER_PROVIDED` — envelope carries neither.
  - `E_SCOPES_UNREADABLE` — verifier holds no key matching any recipient.
  - `E_BAD_LOCK_ENVELOPE` — the inner OC Lock envelope failed its own verification.
- **Test vectors v15–v17** in `test-vectors/`:
  - `v15-private-scope-minimal.json` (positive): single-recipient sealed-scope delegation.
  - `v16-private-scope-multi-recipient.json` (positive): two recipients (agent + verifier).
  - `v17-private-scope-no-key-fails-closed.json` (negative): verifier without a recipient key returns `E_SCOPES_UNREADABLE`.

#### Changed

- **`SPEC.md` §3** — envelope-family table notes the v1.2 confidential mode for delegations.
- **`SPEC.md` §11** — error table gains the four v1.2 codes.
- **`SPEC.md` §17** — privacy-preserving scope removed from "Future work" (now shipped); recipient-identity-confidential delegations added as a successor deferred item.

#### Backwards compatibility

A v1.0 / v1.1 verifier seeing a v1.2 private-mode envelope sees `scopes` is missing, fails `E_MALFORMED`. Correct fail-closed behavior — verifiers that don't understand scope encryption MUST NOT accept the delegation. A v1.2 verifier seeing a v1.0 / v1.1 public-mode envelope skips PRE-VERIFICATION and runs the standard algorithm with byte-identical results. **No existing test vector v01–v14 changes verdict under v1.2.**

#### Cryptographic dependency

Private-mode envelopes embed an OC Lock v2 `LockEnvelope` ([`oc-lock-protocol`](https://github.com/orangecheck/oc-lock-protocol) SPEC.md §4). OC Lock's `seal()` / `unseal()` provide X25519 KEM + AES-GCM AEAD + HKDF-SHA256 key derivation; a v1.2 implementation MUST consume these primitives unchanged. The reference SDK's `@orangecheck/agent-core` 0.3.0 declares `@orangecheck/lock-core` as a peer dependency.

### Federation principal

Additive extension. Introduces a `principal.alg = "federation"` opt-in case so a delegation can be authentic only when M-of-N declared guardians have BIP-322-signed the canonical message. Single-address delegations (the v1 / v1.1 / v1.2 case) are unchanged. The normative companion is [`FEDERATION.md`](./FEDERATION.md).

Normative. The federation-aware verifier path ships in `@orangecheck/agent-core` (`verifyFederationDelegation` / `verifyFederationRevocation`, conformant against vectors v18–v26). Federation-signing helpers (`@orangecheck/agent-signer`) and the federation `/signin` flow on `fleet.ochk.io` follow per FEDERATION.md §11.

#### Additions

- **`FEDERATION.md`** — normative companion document. Defines the federation descriptor (content-addressed guardian set + threshold), the canonical-message substitution (`principal: federation:<descriptor_id>` replaces the single-address `principal: <btc_address>` line), the new `sig.alg = "federation-bip322"` with a `signatures[]` array, verification rules, revocation rules, guardian rotation semantics, action-envelope posture (agent still signs alone), and at least 8 conformance vectors.
- **One new field-rule case** (added to `SPEC.md` §4.4): `principal.alg` MAY equal `"federation"` for v1.2 federation principals, in which case `principal.descriptor_id` and `principal.descriptor` are required and `sig.alg` MUST equal `"federation-bip322"`.
- **One new envelope-shape case** for revocation envelopes (analogous to delegation).
- **No existing test-vector verdicts change** under federation extension. v1 / v1.1 / v1.2-private-scope vectors remain byte-identical and pass under any v1.2-federation verifier.

#### Backward compatibility

A v1 / v1.1 verifier seeing a federation-principal envelope already rejects it under §4.4 (`principal.alg` MUST equal `"bip322"` in v1). The federation case is therefore safely publishable on existing relays — older verifiers fail closed. A v1.2-federation verifier MUST handle both single-address and federation principals.

## [1.1.0] — 2026-04 — sub-delegation

Additive extension. No v1.0 envelope, scope, or signature format changes. Introduces a new envelope kind, a new Nostr kind, four new error codes, and a chain-walking verifier procedure.

### Added

- **`SUB-DELEGATION.md`** — normative companion document. Defines the `agent-subdelegation` envelope (`v: 1`, `kind: "agent-subdelegation"`), Nostr kind **30086** (claimed exclusively by this spec), `d`-tag prefix `oc-agent-sub:`, file extension `.subdelegation`, MIME `application/vnd.oc-agent.subdelegation+json`. Specifies the chain-walking verifier algorithm with strict scope/temporal containment per link, default depth cap of 5 (`E_SUBDELEGATION_DEPTH_EXCEEDED`), revocation propagation by per-link lookup, three new security threats (T14 scope escalation, T15 chain-depth DoS, T16 cascade-revocation laundering), implementer's checklist, and a worked treasurer→finance-bot→vendor-bot example.
- **Four new error codes** (added to `SPEC.md` §11): `E_SUBDELEGATION_DEPTH_EXCEEDED`, `E_SUBDELEGATION_PRINCIPAL_MISMATCH`, `E_SUBDELEGATION_EXPIRES_EXTENDED`, `E_SUBDELEGATION_SCOPE_ESCALATED`. v1.0 codes apply uniformly to chain links where the failing check is identical at the per-envelope level.
- **`LIFECYCLE.md` §1.4** — sub-delegation lifecycle entry with cascade-by-parent-revocation semantics and the "no bond on a sub-delegation" stance.
- **Test vectors v10–v14** in `test-vectors/`:
  - `v10-subdelegation-minimal.json` (positive): minimal sub off v01.
  - `v11-subdelegation-chain-depth-3.json` (positive): depth-3 chain v01 → v10 → v11.
  - `v12-subdelegation-scope-escalated.json` (negative): scope expansion → `E_SUBDELEGATION_SCOPE_ESCALATED`.
  - `v13-subdelegation-expires-extended.json` (negative): window extends beyond parent → `E_SUBDELEGATION_EXPIRES_EXTENDED`.
  - `v14-subdelegation-principal-mismatch.json` (negative): wrong sub-principal → `E_SUBDELEGATION_PRINCIPAL_MISMATCH`.

### Changed

- **`SPEC.md` §3** — envelope-family table gains a `Sub-delegation (v1.1)` row; kind-registry note adds the kind-30086 claim.
- **`SPEC.md` §16** — IANA section lists kind 30086, `.subdelegation`, and the v1.1 MIME type.
- **`SPEC.md` §17** — sub-delegation removed from "Future work" (now shipped); bond layering on sub-delegations added as a successor deferred item.
- **`LIFECYCLE.md` §1** — corrected stale prose: kind 30083 is co-claimed (was: described as exclusive to OC Agent), kind 30084 is exclusive to OC Agent (was: described as "shared transport with OC Stamp"); action `d`-tag corrected from `oc-stamp:` to `oc-agent-act:`. These were inherited bugs from before the F1 SPEC corrections.

### Backwards compatibility

A v1.0 verifier encountering:
- A subdelegation envelope on Nostr kind 30086: ignored entirely (v1.0 verifiers don't subscribe to 30086).
- An action citing a subdelegation: `delegation_id` resolves only to a kind-30086 event; v1.0 verifier looks up at kind 30083, finds nothing, fails `E_DELEGATION_MISMATCH`. Correct fail-closed behavior.

A v1.1 verifier handling v1.0 envelopes: chain length 1 (`[D_root]`); step 3 of the algorithm has zero iterations; step 4 runs as a v1.0 action verification. Identical verdict to v1.0 verifiers. **No existing test vector v01–v09 changes verdict under the v1.1 algorithm.**

## Changes between 1.0.0 and 1.1.0 — 2026-04

### Added

- **`LIFECYCLE.md`** — normative companion document specifying per-kind lifecycles for delegation (30083), action (30084), and revocation (30085). Clarifies that actions are themselves non-revocable (only future actions on a delegation are denied by kind-30085, never past ones — priority via OTS anchor per `SPEC.md` §9.3); that revocations are themselves non-revocable (re-grant by publishing a new delegation); and that bond withdrawal works via UTXO spend with re-resolution at action-evaluation time per `SPEC.md` §8 / `E_BOND_UNVERIFIED`. Reaffirms that dashboard-local hide flags and NIP-09 deletion-request events have no protocol force. No protocol changes; clarification only.

### Changed

- **`SPEC.md` §3, §10, §16** — kind 30083 is now documented as **co-claimed** with [OC Stamp](https://github.com/orangecheck/oc-stamp-protocol). OC Agent uses `d`-tag prefix `oc-agent-del:`; OC Stamp uses `oc-stamp:`. The two are runtime-unambiguous via disjoint `d`-tag namespaces, distinct `event.tags` shape, and the envelope's internal `kind` field. Verifiers querying kind 30083 alone (no `#d` filter) MUST inspect envelope `kind` after fetching. No wire-format change; clarifies family-level reality. Companion change in `oc-stamp-protocol` mirrors this acknowledgement.
- **`SPEC.md` §7.3** — added an `Example scope string` column to the registered MVP scopes table, illustrating realistic constraint-list syntax for each of the 8 registered verbs (`lock:seal`, `lock:chat`, `stamp:sign`, `vote:cast`, `nostr:publish`, `http:request`, `ln:send`, `mcp:invoke`). No grammar change; readers no longer need to mentally fuse §7.3 + §7.6 to picture a real scope.

- **`SPEC.md` §3, §10.3, §16 — kind 30084 prose corrected.** Earlier wording said kind 30084 was "shared with OC Stamp for action transport." That was inaccurate: OC Stamp v1 publishes stamps on kind 30083, not 30084. Agent-actions reuse OC Stamp's envelope **structure** (canonical message, BIP-322 sig, OTS anchor field) on a distinct Nostr kind (30084) that is exclusive to this spec. No wire-format change; on-the-wire behavior of every existing implementation was already aligned with this corrected description. Verifier disambiguation simplifies — a `kinds: [30084]` filter alone suffices for agent-actions.

- **`test-vectors/`** — added 4 negative vectors and the negative-vector schema. The original 5 vectors all asserted canonical-message round-trip (positive path); the new vectors assert specific verifier rejections per §8.1 / §11:
  - `v06-action-scope-denied.json` — action exercises a recipient not granted by v01 → `E_SCOPE_DENIED` (§8.1 step 12, §7.4).
  - `v07-action-out-of-window.json` — action signed after v01's `expires_at` → `E_OUT_OF_WINDOW` (§8.1 step 11).
  - `v08-revocation-unauthorized-signer.json` — revocation of v01 signed by the agent address (not in `revocation.holders`) → `E_REVOKER_UNAUTHORIZED` (§9.2, §8.1 step 7).
  - `v09-delegation-malformed-scope.json` — delegation with a scope string missing its operator (`recipient bc1q…` instead of `recipient=bc1q…`) → `E_BAD_SCOPE_GRAMMAR` (§7.1, §8.1 step 4); plus 5 additional malformed-scope examples for implementer smoke-test coverage (no verb, empty parens, empty value, case violation, ordered-op with non-integer).
  - `test-vectors/README.md` documents the negative-vector schema (`"negative": true`, `expected.error_code`, `expected.spec_reference`, `harness_assertion`) so new vectors of either flavor can be added consistently.

## [1.0.0] — 2026-04

Initial release of the OC Agent Protocol specification.

### Added

- Delegation envelope (`kind: "agent-delegation"`, Nostr kind 30083) — principal-signed grant of scoped authority to an agent address, bounded by expiry and optional OrangeCheck-referenced bond.
- Agent-action envelope (`kind: "agent-action"`, Nostr kind 30084 shared with OC Stamp) — agent-signed exercise of a delegation. Strict extension of [OC Stamp v1](https://github.com/orangecheck/oc-stamp-protocol) with `delegation_id` and `scope_exercised` fields.
- Revocation envelope (`kind: "agent-revocation"`, Nostr kind 30085) — principal- or agent-signed termination of a delegation, OTS-anchorable for priority ordering.
- Scope grammar (§SPEC 7) — compact declarative `<product>:<verb>(<constraint-list>)` strings with a deterministic sub-scope relation. MVP registry of 8 scopes: `lock:seal`, `lock:chat`, `stamp:sign`, `vote:cast`, `nostr:publish`, `http:request`, `ln:send`, `mcp:invoke`.
- Full verification algorithm (§SPEC 8) — offline, pure-function of envelopes + Nostr + Bitcoin headers. No ochk.io endpoint required at verify time.
- Security model and threat analysis (`SECURITY.md`), covering 13 in-scope threats (T1–T13) and the implementation requirements for compliant libraries.
- Error code registry (§SPEC 11) with 17 codes.
- Test-vectors directory scaffold for cross-implementation conformance.

### Notes

- OC Agent composes with every sibling in the OrangeCheck stack: OrangeCheck attestations supply the bond; OC Lock can wrap sensitive delegations and action payloads; OC Stamp's canonical-message discipline underlies the agent-action envelope; OC Vote provides a registered `vote:cast` scope.
- Anchoring is optional but strongly recommended for any high-stakes delegation — priority ordering against revocations requires OTS.
- Nostr kind 30084 carries OC Agent actions, which reuse OC Stamp's envelope structure but live on a distinct Nostr kind (stamps go on 30083). Kind 30083 (delegation) is co-claimed with OC Stamp under disjoint `d`-tag prefixes (see Unreleased note); kind 30085 (revocation) is claimed exclusively by this spec.
