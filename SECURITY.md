# OC Agent — Security Model

A consolidated view of what the protocol proves, what it does not prove, the trust assumptions it relies on, and the threat model it targets. For the normative rules, see [`SPEC.md`](./SPEC.md) §12. This document expands on that section for implementers and auditors.

---

## 1. Summary of guarantees

A **full verification** (§SPEC 8) of an agent-action `A` against its cited delegation `D` establishes, under the usual Bitcoin cryptographic assumptions:

1. **Grant authenticity.** The holder of `D.principal.address`'s private key produced the BIP-322 signature `D.sig.value`. `D.issued_at` is a field the principal signed, not a time the signature proves.
2. **Action authenticity.** The holder of `A.signer.address`'s private key produced the BIP-322 signature `A.sig.value`. `A.signed_at` is the agent's own statement (§SPEC 12): live verification bounds it by the verifier's clock, and a checked anchor bounds the signing from above.
3. **Delegation linkage.** `A` cites a specific delegation (`A.delegation_id === D.id`) and was signed by the delegated agent (`A.signer.address === D.agent.address`).
4. **Scope containment.** `A.scope_exercised` is a sub-scope of at least one scope in `D.scopes`, per the deterministic sub-scope relation (§SPEC 7.4).
5. **Temporal window.** `D.issued_at <= A.signed_at < D.expires_at`, and, in live verification, `D` is in force at the time of verification.
6. **Revocation absence.** No revocation targeting `D.id` is in effect at the time of verification (live verification), and none is effective before `A.signed_at` (per §SPEC 9.3, using OTS anchor block comparison when available). In an audit, an unanchored revocation dated at or before the action leaves it `E_REVOCATION_UNPLACED`, never revoked.
7. **Content integrity.** If the verifier has the content bytes, `H(bytes) === A.content.hash`.
8. **Priority against revocation (when OTS-anchored).** `A`'s signature was anchored to a Bitcoin block strictly before any competing revocation's anchor. Each anchor covers the signed envelope (`anchor_digest`, §SPEC 5.6), so it dates a signature, not a text anyone could have stamped before it was signed.
9. **Bond (when present and re-verified).** `D.principal.address`, or a wallet linked to it now (SPEC §8.4 step 15), currently holds UTXOs satisfying the declared `bond.sats` × `bond.attestation_id`.

These guarantees compose. An application layer built on OC Agent can claim each separately.

## 2. What OC Agent does NOT prove

The protocol is narrow by design. It does **not** prove:

### 2.1 That the agent actually performed the declared action

A stamped agent-action proves "the agent's key signed a commitment to doing X." It does not prove X actually happened in the physical world. Downstream evidence (HTTP server logs, Lightning preimage, published Nostr event ids, received goods) is still required to confirm the action's real-world effect.

Verifiers interested in "did it happen" MAY pair an agent-action with independent evidence — e.g., hash the response body and confirm it matches a re-computed artifact. OC Agent produces the authorization artifact; it does not produce the action artifact.

### 2.2 That the action was in the principal's interest

Scope containment is necessary, not sufficient. A delegation granting `ln:send(max_sats<=1000)` admits any payment under 1000 sats within the window. Whether the specific payment was something the principal *wanted* is a higher-layer concern — the bond (§2.7) is what binds the agent's misbehavior to reputational cost.

### 2.3 Confidentiality of the grant or the action content

Delegations and agent-actions are public by construction. Any confidentiality requirement is met by **wrapping** the envelope in [OC Lock](https://github.com/orangecheck/oc-lock-protocol) to the intended recipient. The wrapped envelope gains confidentiality; the unwrapped envelope is what participates in authority verification.

### 2.4 Agent key rotation

If the agent's Bitcoin key is compromised or retired, the principal MUST issue a new delegation to a new agent address and revoke the old delegation. The protocol does not re-bind prior actions to a new agent key — actions remain signed by the key that existed when they were produced, permanently.

### 2.5 Sender / agent anonymity

All addresses in the envelope are plaintext. Anonymity requires signing from an address with no transaction history and no OrangeCheck attestation — which sacrifices the bond signal. Protocol-level mix-style anonymity is not part of v1.

### 2.6 Post-quantum authenticity

secp256k1 signatures break under a cryptographically relevant quantum adversary. A future v2 is expected to add an SLH-DSA or ML-DSA signature alongside BIP-322 for hybrid security.

### 2.7 On-chain enforcement of the bond

The bond is a **publicly auditable reputational signal**, not escrow. The declared sats remain in the principal's wallet and remain spendable. If the agent misbehaves within scope, there is no smart contract that automatically debits the bond. The guarantee the bond provides is:

- A verifier can re-resolve `bond.attestation_id` against current chain state.
- If the principal moves the UTXOs after declaring them, the attestation breaks and every past delegation citing that attestation loses its bond signal — publicly, permanently.

This is the same trust architecture as OrangeCheck itself: reputation priced in sats × time, paid for by keeping the UTXOs unspent.

## 3. Threat model

### 3.1 In-scope threats

**T1 — Forged delegation.** Attacker produces a delegation envelope claiming to come from `bc1qalice`. Mitigated by BIP-322: without Alice's private key the signature fails verification.

**T2 — Forged agent-action.** Attacker produces an action envelope claiming to come from the delegated agent. Mitigated by BIP-322 against the agent's address.

**T3 — Scope escalation.** Attacker produces an action with `scope_exercised` wider than any granted scope in the cited delegation. Mitigated by the sub-scope algorithm (§SPEC 7.4); a permissive verifier MUST still enforce sub-scope containment.

**T3a — Scope claim that misdescribes the content.** An agent repeats the grant's values in `scope_exercised` (`mime=text/plain`, `max_bytes<=10`) while the content it signs is something else. Mitigated by §SPEC 8.3 step 12a: content-bound keys are read from the signed content, never from the claim (vectors v64–v66).

**T4 — Wrong-agent action.** Attacker attempts to use delegation D to authorize action A where A was signed by a different address. Mitigated by the `agent.address` ↔ `signer.address` equality check (§SPEC 8.3 step 10).

**T5 — Use after expiry.** An action is presented after `D.expires_at`. A live verifier checks `D` at the time of verification (§SPEC 8.1 step 6), so it refuses the action whatever `signed_at` it carries, and it bounds `signed_at` to its own clock (§SPEC 8.3 step 11a).

**T6 — Replay across delegations.** An action produced under delegation D1 is re-cited against a different delegation D2 with similar scopes. Mitigated by `delegation_id` being a hash of D's canonical message — no two distinct delegations have the same id.

**T7 — Revocation denial / censorship.** An attacker-friendly Nostr relay withholds a revocation from verifiers, or anyone floods a delegation's `t` tag so the revocation falls out of a relay's answer. Mitigated by recommending publication to ≥3 diverse relays, and by the read rule of §SPEC 10.4: a verifier MAY treat the delegation as unrevoked only when at least the read floor of the relays asked (those asked, less the write quorum of 2, plus one, and never fewer than one) answered in full, each read paged to a short page, and none was cut off, consistent with OC Lock §3.5. A relay that rejected the query, closed it, timed out, or whose read was cut off at a full page has not answered, and a cut-off relay blocks the conclusion: flooding only the relays that hold a revocation must leave the check unchecked, never unrevoked.

**T8 — Revocation forgery.** Attacker publishes a revocation for D claiming to come from the principal. Mitigated by the revocation's BIP-322 signature, which must be the principal's or the agent's: either may revoke, whatever `revocation.holders` says (§SPEC 9).

**T9 — Priority manipulation.** An action's `signed_at` is set earlier than a revocation. A live verifier refuses every action while a revocation is in effect (§SPEC 8.1 step 7) and bounds `signed_at` to its clock, so the claimed time decides nothing. In an audit (§SPEC 8.6), an anchored revocation is what decides: an action that is not anchored, or is anchored in the revocation's block or later, is revoked (§SPEC 9.3). Against a revocation that is not anchored, an audit compares the two claimed times, so an agent that dates an action before it is not caught, anchored action or not (vector v93). Anchor every revocation that may be weighed in an audit.

**T9b — Pre-stamped action text.** Every field of an action is public or chosen by its maker, so anyone can build the canonical message of an action under `D` and stamp its `id` while `D` is in force, and whoever later holds the agent's key (the agent after a revocation, or a thief) signs it. Mitigated by §SPEC 5.5–5.6 (2.0.0): an anchor counts only over `anchor_digest`, which covers the signature, and a proof over an `id` anchors nothing (vector v83). An anchor now shows the agent's signature existed by its block.

**T9c — Pre-stamped revocation text.** The same move against a revocation: its text stamped early and signed later, ordering it before every action anchored after the early block. Mitigated the same way (vector v84).

**T9d — Backdated revocation.** A revocation's `signed_at` is the revoker's claim, so the principal (or the agent, §SPEC 9.5) can sign one today dated before any action. Mitigated by §SPEC 9.3 (2.0.0): in an audit an unanchored revocation never refuses an action; one dated at or before it gives `E_REVOCATION_UNPLACED`, which a site shows as "revocation time unknown" and neither drops nor counts as in force (vectors v85, v86).

**T9e — Withheld revocation.** An anchor dates a signature, never its publication. A principal can sign a revocation, anchor it, and keep it back; once published, it orders before every action anchored after its block, though live verifiers acted on those actions in good faith while it was unseen. Accepted: the protocol cannot prove when an envelope was first published. A verifier that acted live keeps its own record that it found no revocation at the read floor (§SPEC 10.4) when it did.

**T9f — Claimed anchor.** `ots` is outside the signature, so anyone can republish a real revocation or action with `ots.status: "confirmed"` and a height of their choosing. Mitigated by §SPEC 9.3: an anchor counts only when the verifier has checked its proof against the envelope's `anchor_digest` and the block header; a claim alone is absent (vector v91).

**T9a — Repeated action.** The same action is presented twice within the freshness bound. A verifier that acts on actions acts on each `A.id` once (§SPEC 8.3 step 11b).

**T10 — Bond misrepresentation.** A delegation declares `bond.sats = 10_000_000` but the principal does not actually hold that amount. Mitigated by attestation re-resolution: verifiers who care about the bond resolve `bond.attestation_id` against current chain state, confirm it is the principal's or a linked wallet's (SPEC §8.4 step 15), and treat any divergence as `E_BOND_UNVERIFIED`.

**T11 — Unregistered scope confusion.** Attacker crafts a scope with an unknown product/verb hoping a permissive verifier treats it as a wildcard grant. Mitigated by §SPEC 7.3: strict-mode verifiers reject unknown products/verbs; permissive mode reads the scope like any other, so an action exercises it only by naming the same product and verb and meeting every constraint. Unknown never means broader.

**T12 — Scope-key confusion.** Attacker adds an unregistered constraint key (`lock:seal(zzz=...)`) hoping a verifier ignores it and widens the effective grant. Mitigated by §SPEC 7.6: strict mode rejects; permissive mode accepts the key and it still binds, so an exercised scope must meet it (vector v49).

**T13 — Malicious aggregator / relay.** A Nostr relay modifies or reorders events. Authenticity is rooted in BIP-322 inside the envelope; relay misbehavior cannot forge signatures. Relays can only delay or hide events, which is the §T7 threat.

### 3.2 Out-of-scope threats

- **Compromise of the principal's Bitcoin key.** If an attacker holds `principal.sk`, they can issue arbitrary delegations. Key management is the wallet's responsibility.
- **Compromise of the agent's Bitcoin key.** If an attacker holds `agent.sk`, they can exercise the delegation up to its scope, expiry, and bond. Mitigations: short expiry, tight scope, and the agent's own revocation on suspected compromise, which every verifier honours (SPEC §9.5).
- **Side-channel disclosure of action content.** The envelope's `content.hash` is public; if `content.ref` is public too, anyone who can fetch those bytes sees them. Wrap in OC Lock if confidentiality is needed.
- **Social engineering of the principal.** A principal tricked into signing a scope that looks narrow but isn't (homograph attacks, misleading UI) is outside the protocol's threat model. Mitigation: wallet UIs should render scopes in a canonical form and flag unregistered products/verbs.
- **Denial of service at the agent or verifier.** Not a cryptographic concern.

### 3.3 Other forms of a signature

An envelope's `id` is bound into the message its signature signs, so another form of a signature signs the same envelope and changes nothing in it. Another base64 text of a signature is not another form: `anchor_digest` hashes the decoded signature in canonical text (§SPEC 5.6), so every re-encoding has one digest (vector v82). What remains is these, read on the reference verifier, `@orangecheck/bip322`:

- A BIP-322 simple signature from a P2WPKH or P2SH-P2WPKH address has no second form: it is held to strict DER, low S, `SIGHASH_ALL`, minimal CompactSizes and a witness that parses exactly.
- A P2TR signature has none either. Schnorr signatures are non-malleable, and the 64-byte and 65-byte forms sign different sighashes, so neither is made from the other.
- A legacy BIP-137 signature has up to eight forms that verify. The verifier reads only the recovery id from the header byte, so four header bytes carry one signature, and each also verifies with S replaced by n − S and the recovery parity flipped.

Each such form is another copy with its own `anchor_digest`, so an action or a revocation has at most eight anchor lookups per signature. Each is made only after the signature it comes from, so it never anchors the envelope earlier, and the lowest anchor among the copies counts (§SPEC 5.5). Test vector v92 pins one.

### 3.4 Records without an anchor of their own

The order of §SPEC 9.3 needs an anchor on the envelope it places. A record outside this spec that cites a delegation and carries no anchor, such as an OC Pledge sworn by an agent, is placed against a revocation only by its own claimed date. Whoever holds the agent's key after a revocation can sign such a record dated before it, and a reader that orders by dates lists it as made while the delegation was in force. This stays open until such records carry an anchor over their signed bytes; until then a reader MUST report their order against a revocation as a claim.

## 4. Trust assumptions

| Assumption | Dependency | Notes |
|---|---|---|
| secp256k1 signatures are unforgeable | Bitcoin | Holds at current parameter sizes under classical adversaries. |
| BIP-322 correctly implemented across address types | Signer + verifier libraries | Pin to audited implementations; cover each address type in SPEC §2 (P2WPKH, P2SH-P2WPKH, P2TR, P2PKH): v67–v74 carry one real signature for each. `@orangecheck/bip322`, the verifier agent-cli uses, checks P2TR on the key path only and does not check P2WSH. |
| SHA-256 collision resistance | RFC 6234 | Holds at current parameter sizes. |
| OpenTimestamps calendars do not backdate | OTS | Required only if anchoring is used. Submitting to ≥2 independent calendars further reduces risk. |
| Bitcoin block headers are available to the verifier | Bitcoin / SPV / bundled headers | Full nodes, SPV clients, and pre-computed header bundles all suffice. |
| Nostr relays have at-least-one honest availability | Nostr | Publish to ≥3 diverse relays to approximate this. |
| Wallet UI faithfully renders the signing message | Wallet vendor | Out-of-scope mitigation: implementers publish canonical-message samples so users can compare. |

## 5. Implementation requirements

A compliant implementation MUST:

1. Never accept a delegation or action whose `v` is unknown. Decide a revocation on its signed bytes only, never refusing or skipping one over `v`, `id`, `kind`, `sig.pubkey` or `sig.alg` (§SPEC 9).
2. Reconstruct the canonical message bit-for-bit from the envelope fields and compare the hash to the declared `id` before trusting any field.
3. Verify the BIP-322 signature before evaluating scopes, bonds, or any field with semantic weight.
4. Reject envelopes with unknown scope products or verbs in strict mode; in permissive mode, accept them and apply every constraint as written (§SPEC 7.4).
5. Compute the sub-scope relation (§SPEC 7.4) deterministically: same inputs on different implementations MUST produce the same accept/reject answer.
6. Cross-reference `A.delegation_id` with `D.id`, `A.signer.address` with `D.agent.address`, and `A.signed_at` with `D`'s temporal window before accepting. When the result decides whether to act, verify live: check `D` and every link at the time of verification, bound `A.signed_at` to the verifier's clock, and act on each `A.id` once (§SPEC 8.1 steps 6–7, §SPEC 8.3 steps 11a–11b).
7. Query revocation feeds (Nostr kind-30085 by `#t` with the cited delegation id, §SPEC 9.4) before reporting `OK`, unless the caller explicitly opts out of revocation checking. A relay that rejected the query, did not reply, or whose read was cut off (a full page it could not page past, or a stop part way) is not evidence that no revocation exists (§SPEC 10.4). Unless at least the read floor of relays asked, never fewer than one, answered in full and none was cut off, report the result as unchecked for revocation, never as unrevoked.
8. When bond policy is in effect, re-resolve `bond.attestation_id` against current chain state — never trust the declared `sats` field alone.
9. Produce error codes per §SPEC 11.
10. Count an OTS anchor only after checking its proof against the `anchor_digest` (§SPEC 5.6) of a copy whose signature verified, and against Bitcoin block headers; never against `id`, and never on the envelope's own `ots.status`. Take the lowest such anchor among an envelope's copies (§SPEC 5.5).
11. In an audit, order an action against a revocation by §SPEC 9.3's table: never `E_REVOKED` from a revocation that is not anchored, and `E_REVOCATION_UNPLACED`, never a clean result, when one is dated at or before the action.

A compliant implementation SHOULD:

- Anchor agent-actions to OpenTimestamps, over their `anchor_digest`, when the delegation is high-stakes or long-lived.
- Anchor revocations to OpenTimestamps, over their `anchor_digest`, when priority ordering against an action is anticipated.
- Publish `sig.value` in standard padded base64 with no whitespace (RFC 4648 §4).
- Publish delegations to at least three diverse Nostr relays.
- Wrap sensitive delegations in OC Lock rather than publishing them in the clear.
- Render scope strings to the user in canonical form before signing.

## 6. Reporting vulnerabilities

Security concerns: open a private security advisory on [github.com/orangecheck/oc-agent-protocol](https://github.com/orangecheck/oc-agent-protocol) or email `security@ochk.io`.

Do not file vulnerabilities as public issues.

We aim to reply to every report within 30 days. We can't promise a time to a fix yet.

## 7. Known limitations and future work

See [`SPEC.md`](./SPEC.md) §17 for the non-normative roadmap. v1 explicitly defers:

- On-chain bond slashing.
- Privacy-preserving (encrypted) scopes with public verifiability. Encrypted scopes for named recipients shipped in v1.2 ([`PRIVATE-SCOPE.md`](./PRIVATE-SCOPE.md)), and sub-delegation in v1.1 ([`SUB-DELEGATION.md`](./SUB-DELEGATION.md)).
- Multi-principal joint delegations.
- Post-quantum hybrid signatures.
- Per-action bond increments.

Each is a spec-level addition that composes with v1 rather than breaking it.
