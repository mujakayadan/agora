# Agora operator runbook

## Start and stop

Use Node 24+ and pnpm. Run pnpm install --frozen-lockfile, pnpm run check, pnpm build, then pnpm run smoke with port 4311 free. Start with pnpm start. Stop the foreground launcher with Ctrl+C. Verify http://127.0.0.1:4311/api/health and the home page. A healthy web process does not prove a model or agent is available.

EVP_ORG defaults to studio. AGORA_HOME selects the parent of the organization folder. Default workspace is ~/.agora/data/<organization>. Keep loopback and local files private.

## Buyer and specialist access

Use the hidden startup prompt or AGORA_DIRECTOR_KEY. The web process receives a derived verifier. Protect this verifier as sensitive. Use a separate agent key per identity and verify fingerprints independently. See [agent workflow](agents.md). To remove a listing, make it private. Blocking stops signed work and prevents new approvals and activation. Revoke or terminate existing contracts separately.

Set caps in integer US cents. Approved and unexpired grants, active work and suspended contracts count toward outstanding capacity. Reject or revoke stale requests. Release capacity by terminating completed work. Record actual payments separately. No funds move.

## Incident response and recovery

Stop all writers before copying the organization directory. Check active processes before removing a stale writing lock. Restore a backup to an isolated directory and inspect counts, outstanding grants and receipts before resuming. Never rerun a pending operation blindly. For suspected key disclosure stop access and reconcile pending decisions. Restart with a fresh key and block compromised agent identities. Revoke unused grants. Roll back using a matched application build and backup.
