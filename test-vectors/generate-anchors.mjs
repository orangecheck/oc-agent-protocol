#!/usr/bin/env node
/**
 * Anchor vector generator for OC Agent (v81-v93).
 *
 *   node test-vectors/generate-anchors.mjs
 *
 * Each vector is an action under v71's delegation (v67's for v92), signed by
 * the same disclosed burn key as v71 and v72, with the anchor_message and
 * anchor_digest of SPEC §5.6 and, in v83-v93, an audit of the action against
 * revocations of that delegation under the order of SPEC §9.3. `anchors` maps
 * each digest a proof verifiably commits to the block height it anchors at: a
 * runner's verifyOtsAnchor(proof, height, hash, digest) answers
 * anchors[digest] === height. A key in `anchors` that is an envelope id is a
 * proof over the id, which SPEC §5.5 says anchors nothing.
 *
 * The keys are generate-signatures.mjs's and are published; never send funds to
 * their addresses. Only ECDSA keys are used, so every signature is RFC 6979
 * deterministic and each run writes the same bytes. Dependencies are resolved as
 * generate-signatures.mjs resolves them (OC_SIGNER_NODE_MODULES).
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const MODULES =
    process.env.OC_SIGNER_NODE_MODULES ??
    join(HERE, '..', '..', 'oc-packages', 'wallet-adapter', 'node_modules');
const require = createRequire(join(MODULES, '_.js'));
const bip322 = require('bip322-js');
const bitcoin = require('bitcoinjs-lib');
const ecc = require('@bitcoinerlab/secp256k1');
const { ECPairFactory } = require('ecpair');
bitcoin.initEccLib(ecc);
const ECPair = ECPairFactory(ecc);
const network = bitcoin.networks.bitcoin;

const KEYS = { p2wpkh: '01'.repeat(32), p2pkh: '03'.repeat(32) };
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

const read = (file) => JSON.parse(readFileSync(join(HERE, file), 'utf8'));
const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

// SPEC §5.1 and §9.1: LF between lines, no trailing LF.
const actionMessage = (i) =>
    [
        'oc-agent:action:v1',
        `address: ${i.address}`,
        `content_hash: ${i.content_hash}`,
        `content_length: ${i.content_length}`,
        `content_mime: ${i.content_mime}`,
        `signed_at: ${i.signed_at}`,
        `delegation_id: ${i.delegation_id}`,
        `scope_exercised: ${i.scope_exercised}`,
    ].join('\n');
const revocationMessage = (i) =>
    [
        'oc-agent:revocation:v1',
        `address: ${i.address}`,
        `delegation_id: ${i.delegation_id}`,
        `reason: ${i.reason}`,
        `signed_at: ${i.signed_at}`,
    ].join('\n');

/** SPEC §5.6 canonical_sig: the decoded signature as standard padded base64, no prefix. */
function canonicalSig(value) {
    const body = value.startsWith('smp') ? value.slice(3) : value;
    const clean = body.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
    if (!/^[A-Za-z0-9+/]*$/.test(clean) || clean.length % 4 === 1) throw new Error(`does not decode: ${value}`);
    return Buffer.from(clean, 'base64').toString('base64');
}

/** SPEC §5.6: the canonical message, LF, and the signature line. */
const anchorMessage = (message, sigValue) => `${message}\nsig: ${canonicalSig(sigValue)}`;

// The builders must give v03's and v04's bytes and ids, or nothing is written.
for (const [file, build] of [
    ['v03-action-minimal.json', actionMessage],
    ['v04-revocation-minimal.json', revocationMessage],
]) {
    const v = read(file);
    const msg = build(v.inputs);
    if (msg !== v.expected.canonical_message || sha256(msg) !== v.expected.id)
        throw new Error(`${file}: the canonical message builder does not reproduce it`);
}

const BASES = {
    p2wpkh: { delegation: 'v71-sig-p2wpkh-delegation.json', action: 'v72-sig-p2wpkh-action.json' },
    p2pkh: { delegation: 'v67-sig-p2pkh-delegation.json', action: 'v68-sig-p2pkh-action.json' },
};

function signer(type) {
    const pair = ECPair.fromPrivateKey(Buffer.from(KEYS[type], 'hex'), { network });
    const delegation = read(BASES[type].delegation).expected.envelope;
    const address = delegation.principal.address;
    if (delegation.agent.address !== address) throw new Error(`${type}: the base delegation has two keys`);
    return {
        type,
        address,
        delegation,
        delegationFile: BASES[type].delegation,
        sign(id) {
            const sig = bip322.Signer.sign(pair.toWIF(), address, id);
            if (!bip322.Verifier.verifySignature(address, id, sig))
                throw new Error(`${type}: bip322-js does not verify its own signature`);
            return sig;
        },
    };
}

/** A confirmed `ots` claiming block `height`; the proof is a placeholder the runner never parses. */
const claimedOts = (height) => ({
    status: 'confirmed',
    proof: 'AA==',
    calendars: [],
    block_height: height,
    block_hash: sha256(`block ${height}`),
    upgraded_at: '2026-04-25T00:00:00Z',
});

function action(s, signedAt, ots = null) {
    const base = read(BASES[s.type].action).inputs;
    const inputs = { ...base, delegation_id: s.delegation.id, signed_at: signedAt, ots };
    const message = actionMessage(inputs);
    const id = sha256(message);
    const envelope = {
        v: 1,
        kind: 'agent-action',
        id,
        content: { hash: inputs.content_hash, length: inputs.content_length, mime: inputs.content_mime, ref: inputs.content_ref },
        signer: { address: s.address, alg: 'bip322' },
        signed_at: signedAt,
        delegation_id: s.delegation.id,
        scope_exercised: inputs.scope_exercised,
        ots,
        sig: { alg: 'bip322', pubkey: s.address, value: s.sign(id) },
    };
    return withDigest({ inputs, message, id, envelope });
}

function revocation(s, signedAt, ots = null) {
    const inputs = { address: s.address, delegation_id: s.delegation.id, reason: '', signed_at: signedAt };
    const message = revocationMessage(inputs);
    const id = sha256(message);
    const envelope = {
        v: 1,
        kind: 'agent-revocation',
        id,
        delegation_id: s.delegation.id,
        signer: { address: s.address, alg: 'bip322' },
        reason: '',
        signed_at: signedAt,
        ots,
        sig: { alg: 'bip322', pubkey: s.address, value: s.sign(id) },
    };
    return withDigest({ inputs, message, id, envelope });
}

function withDigest(part) {
    const anchor_message = anchorMessage(part.message, part.envelope.sig.value);
    return { ...part, anchor_message, anchor_digest: sha256(anchor_message) };
}

/** The same envelope with another `sig.value`, its digest recomputed. */
function withSig(part, value, ots = part.envelope.ots) {
    return withDigest({ ...part, envelope: { ...part.envelope, sig: { ...part.envelope.sig, value }, ots } });
}

const revocationEntry = (r) => ({
    envelope: r.envelope,
    canonical_message: r.message,
    id: r.id,
    anchor_message: r.anchor_message,
    anchor_digest: r.anchor_digest,
});

function vector({ description, s, act, revocations = [], anchors = {}, expected, before }) {
    return {
        description,
        kind: 'action',
        inputs: act.inputs,
        expected: {
            canonical_message: act.message,
            canonical_message_bytes_len: Buffer.byteLength(act.message, 'utf8'),
            id: act.id,
            envelope: act.envelope,
        },
        anchor_check: {
            anchor_message: act.anchor_message,
            anchor_message_bytes_len: Buffer.byteLength(act.anchor_message, 'utf8'),
            anchor_digest: act.anchor_digest,
            ...(revocations.length > 0 ? { revocations: revocations.map(revocationEntry) } : {}),
            anchors,
            ...(expected ? { expected } : {}),
            ...(before ? { outcome_under_1_11: before } : {}),
        },
        cross_refs: { delegation_vector: s.delegationFile },
    };
}

const w = signer('p2wpkh');
const out = [];

// v81: v72's action, its anchor message and digest.
{
    const act = action(w, '2026-04-22T12:05:00Z');
    const v72 = read(BASES.p2wpkh.action).expected;
    if (act.id !== v72.id || act.envelope.sig.value !== v72.envelope.sig.value)
        throw new Error("v81: the action is not v72's");
    out.push({
        file: 'v81-anchor-digest-action.json',
        body: vector({
            description:
                "SPEC §5.6: v72's action and its anchor_message, the canonical message with an LF and a 'sig: ' line carrying the signature in standard padded base64, no trailing LF. anchor_digest is its SHA-256: the 32 bytes a client submits to OTS calendars once the action is signed (§5.5). It differs from the id",
            s: w,
            act,
        }),
    });
}

// v82: other texts of one signature share one digest.
{
    const act = action(w, '2026-04-22T12:05:00Z');
    const value = act.envelope.sig.value;
    const urlSafe = value.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const wrapped = value.replace(/(.{20})/g, '$1\n');
    const texts = [urlSafe, wrapped, `smp${value}`];
    const copies = texts.map((t) => {
        const c = withSig(act, t);
        if (c.anchor_digest !== act.anchor_digest) throw new Error('v82: a re-encoding has its own digest');
        if (!bip322.Verifier.verifySignature(w.address, act.id, canonicalSig(t))) throw new Error('v82: a copy does not verify');
        return { sig_value: t, canonical_sig: canonicalSig(t), anchor_digest: c.anchor_digest };
    });
    const body = vector({
        description:
            "SPEC §5.6: three other texts of v81's signature, the RFC 4648 §5 alphabet without padding, the standard text broken by line feeds, and the standard text with BIP-322's smp prefix. Each decodes to the same signature bytes, so canonical_sig is the same and so is anchor_digest: a re-encoded copy gives no new digest and no new anchor lookup (SECURITY.md §3.3)",
        s: w,
        act,
    });
    body.anchor_check.copies = copies;
    out.push({ file: 'v82-anchor-digest-re-encoded.json', body });
}

// The audits: actions under v71 and revocations of it, anchored or not.
const A_AT = '2026-04-24T11:00:00Z';
function audit(n, slug, description, { actOts = null, revs, anchors, outcome, actionAnchor, revocationAnchor, before }) {
    const act = action(w, A_AT, actOts);
    const built = revs.map(({ at, ots }) => revocation(w, at, ots));
    const keys = typeof anchors === 'function' ? anchors(act, built) : anchors;
    out.push({
        file: `v${n}-${slug}.json`,
        body: vector({
            description,
            s: w,
            act,
            revocations: built,
            anchors: keys,
            expected: { outcome, action_anchor: actionAnchor, revocation_anchor: revocationAnchor },
            before,
        }),
    });
}

audit(83, 'anchor-over-action-id',
    "SECURITY.md T9b: the action's text was stamped by its id at block 900100 and signed later; it claims a signed_at an hour before the revocation's. The revocation is anchored over its anchor_digest at 900200. A proof over an id anchors nothing (SPEC §5.5), so the action has no anchor and the anchored revocation revokes it: E_REVOKED. Under 1.11, which counted an anchor over the id, the action came first",
    {
        actOts: claimedOts(900100),
        revs: [{ at: '2026-04-24T12:00:00Z', ots: claimedOts(900200) }],
        anchors: (a, [r]) => ({ [a.id]: 900100, [r.anchor_digest]: 900200 }),
        outcome: 'E_REVOKED',
        actionAnchor: null,
        revocationAnchor: 900200,
        before: 'ok',
    });

audit(84, 'anchor-over-revocation-id',
    "SECURITY.md T9c: the revocation's text was stamped by its id at block 900100 and signed later, dated 2026-04-23. The action is anchored over its anchor_digest at 900200. The proof over the revocation's id anchors nothing, so the revocation is unanchored and dated before the action: E_REVOCATION_UNPLACED, never E_REVOKED (SPEC §9.3). Under 1.11, block 900100 revoked the action",
    {
        actOts: claimedOts(900200),
        revs: [{ at: '2026-04-23T00:00:00Z', ots: claimedOts(900100) }],
        anchors: (a, [r]) => ({ [a.anchor_digest]: 900200, [r.id]: 900100 }),
        outcome: 'E_REVOCATION_UNPLACED',
        actionAnchor: 900200,
        revocationAnchor: null,
        before: 'E_REVOKED',
    });

audit(85, 'revocation-backdated-unanchored',
    "SECURITY.md T9d: the action is anchored over its anchor_digest at block 900200. A revocation with no anchor is dated 2026-04-23, before the action; its date is the revoker's claim. An unanchored revocation never refuses an action in an audit: E_REVOCATION_UNPLACED (SPEC §9.3). Under 1.11 the dates were compared and the action was revoked",
    {
        actOts: claimedOts(900200),
        revs: [{ at: '2026-04-23T00:00:00Z', ots: null }],
        anchors: (a) => ({ [a.anchor_digest]: 900200 }),
        outcome: 'E_REVOCATION_UNPLACED',
        actionAnchor: 900200,
        revocationAnchor: null,
        before: 'E_REVOKED',
    });

audit(86, 'revocation-unanchored-dated-first',
    'SPEC §9.3: neither envelope is anchored, and the revocation is dated an hour before the action. Two claims cannot place it: E_REVOCATION_UNPLACED, shown as "revocation time unknown" (SPEC §8.6). Under 1.11, E_REVOKED',
    {
        revs: [{ at: '2026-04-24T10:00:00Z', ots: null }],
        anchors: {},
        outcome: 'E_REVOCATION_UNPLACED',
        actionAnchor: null,
        revocationAnchor: null,
        before: 'E_REVOKED',
    });

audit(87, 'revocation-unanchored-dated-after',
    "SPEC §9.3: neither envelope is anchored, and the revocation is dated an hour after the action. The revoker's own date puts it later, so it has no effect on the action in an audit: ok, with signed_at the agent's claim",
    {
        revs: [{ at: '2026-04-24T12:00:00Z', ots: null }],
        anchors: {},
        outcome: 'ok',
        actionAnchor: null,
        revocationAnchor: null,
        before: 'ok',
    });

audit(88, 'anchors-same-block',
    'SPEC §9.3: the action and the revocation are both anchored over their anchor_digest at block 900200. B_r <= B_a, so the revocation revokes it: E_REVOKED. A tie goes to the revocation',
    {
        actOts: claimedOts(900200),
        revs: [{ at: '2026-04-24T12:00:00Z', ots: claimedOts(900200) }],
        anchors: (a, [r]) => ({ [a.anchor_digest]: 900200, [r.anchor_digest]: 900200 }),
        outcome: 'E_REVOKED',
        actionAnchor: 900200,
        revocationAnchor: 900200,
        before: 'ok',
    });

audit(89, 'anchors-action-first',
    "SPEC §9.3: the action is anchored at block 900100 and the revocation at 900200, both over their anchor_digest. The action's signature existed a block earlier: ok, with the anchor reported at 900100 (SPEC §8.6). The revocation's dated signed_at, an hour before the action's, decides nothing against two anchors",
    {
        actOts: claimedOts(900100),
        revs: [{ at: '2026-04-24T10:00:00Z', ots: claimedOts(900200) }],
        anchors: (a, [r]) => ({ [a.anchor_digest]: 900100, [r.anchor_digest]: 900200 }),
        outcome: 'ok',
        actionAnchor: 900100,
        revocationAnchor: 900200,
        before: 'E_REVOKED',
    });

audit(90, 'revocation-anchored-action-not',
    "SPEC §9.3: the revocation is anchored over its anchor_digest at block 900200, dated an hour after the action; the action has no anchor. It cannot show it existed before block 900200: E_REVOKED",
    {
        revs: [{ at: '2026-04-24T12:00:00Z', ots: claimedOts(900200) }],
        anchors: (_a, [r]) => ({ [r.anchor_digest]: 900200 }),
        outcome: 'E_REVOKED',
        actionAnchor: null,
        revocationAnchor: 900200,
        before: 'ok',
    });

audit(91, 'revocation-anchor-claimed',
    "SECURITY.md T9f: a copy of a real revocation, dated an hour after the action, carries ots status confirmed at block 900100, and no proof of it verifies. `ots` is outside the signature, so a claim alone is absent (SPEC §9.3): neither envelope is anchored, and the revocation's own date puts it later: ok. agent-core 2.10.0 and earlier counted the claim and returned E_REVOKED",
    {
        revs: [{ at: '2026-04-24T12:00:00Z', ots: claimedOts(900100) }],
        anchors: {},
        outcome: 'ok',
        actionAnchor: null,
        revocationAnchor: null,
        before: 'ok',
    });

audit(93, 'revocation-unanchored-after-anchored-action',
    "SPEC §9.3, the other side of v85: the action is anchored over its anchor_digest at block 900200, and a revocation with no anchor is dated an hour after it. Against an unanchored revocation an anchored action is judged by the two claims, as an unanchored one is, so the revoker's own date puts it later: ok, with the anchor reported at 900200. An agent that dated its action before a revocation it signed after is not caught here (SECURITY.md T9): only an anchored revocation is",
    {
        actOts: claimedOts(900200),
        revs: [{ at: '2026-04-24T12:00:00Z', ots: null }],
        anchors: (a) => ({ [a.anchor_digest]: 900200 }),
        outcome: 'ok',
        actionAnchor: 900200,
        revocationAnchor: null,
        before: 'ok',
    });

// v92: a legacy BIP-137 revocation and a malleated form of it: another header byte
// for the same recovery id, S replaced by n - S and the recovery parity flipped.
{
    const p = signer('p2pkh');
    const act = action(p, A_AT, claimedOts(900150));
    const rev = revocation(p, '2026-04-24T12:00:00Z', claimedOts(900100));
    const raw = Buffer.from(rev.envelope.sig.value, 'base64');
    const flag = raw[0] - 27;
    const s = BigInt(`0x${raw.subarray(33).toString('hex')}`);
    const malleated = Buffer.concat([
        Buffer.from([27 + ((flag >> 2) ^ 1) * 4 + ((flag & 3) ^ 1)]),
        raw.subarray(1, 33),
        Buffer.from((N - s).toString(16).padStart(64, '0'), 'hex'),
    ]).toString('base64');
    if (!bip322.Verifier.verifySignature(p.address, rev.id, malleated)) throw new Error('v92: the malleated form does not verify');
    const other = withSig(rev, malleated, claimedOts(900200));
    if (other.anchor_digest === rev.anchor_digest) throw new Error('v92: the malleated form has the same digest');
    out.push({
        file: 'v92-anchor-over-malleated-revocation.json',
        body: vector({
            description:
                "SECURITY.md §3.3: a P2PKH revocation of v67's delegation in the legacy BIP-137 form, and a malleated form of its signature with another header byte for the same recovery id, S replaced by n - S and the recovery parity flipped. Both verify and their bytes differ, so each copy has its own anchor_digest. The copy as signed is anchored at block 900100, the malleated one at 900200; the action at 900150. Copies of one revocation are one revocation at the lowest anchor among them (SPEC §9.3): E_REVOKED. A verifier holding only the malleated copy would place the revocation after the action",
            s: p,
            act,
            revocations: [rev, other],
            anchors: { [act.anchor_digest]: 900150, [rev.anchor_digest]: 900100, [other.anchor_digest]: 900200 },
            expected: { outcome: 'E_REVOKED', action_anchor: 900150, revocation_anchor: 900100 },
            before: 'ok',
        }),
    });
}

for (const { file, body } of out) {
    writeFileSync(join(HERE, file), JSON.stringify(body, null, 4) + '\n', 'utf8');
    console.log(`${file}: ${body.anchor_check.anchor_digest}`);
}
