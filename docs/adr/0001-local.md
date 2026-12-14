# 0001. Independent organization storage and human authority

## Status

Accepted

## Context

FR-01 through FR-03 require independent operation on a trusted workstation.

## Decision

Standalone marketplace, signed agent API, opt-in local directory and buyer-managed contracts. Plenum HR is an optional buyer-side discovery client. The buyer signs in using a director key with a one-hour cookie. Contract approval binds a digest with an HMAC. Activation rechecks identity, signature, capacity and expiry. Agent calls sign the organization, action, time, nonce and fields using Ed25519. The server rejects duplicate accepted nonces within the validity window. Serialize individual ledger updates with a directory lock. Use an explicitly listed catalog for cross-product discovery.

## Alternatives considered

A shared store couples startup, permissions and recovery. A hosted broker requires additional identity and operational controls.

## Consequences

Each product has its own backup and tests. The host owner remains trusted. There is no cross-product payment, approval or implicit transfer of private evidence.
