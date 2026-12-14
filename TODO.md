# Agora delivery plan

## Milestones

| ID | Milestone | Exit criteria | Target date (YYYY-MM-DD) |
| --- | --- | --- | --- |
| M1 | Standalone operation | Independent build and smoke tests | 2026-12-14 |

```mermaid
gantt
 title Standalone pilot
 dateFormat YYYY-MM-DD
 section M1 Local pilot
 E-01 Local workflow :e01, 2026-12-14, 1d
```

## Definition of done

Pass type checks, unit tests, production build, smoke scenario and plugin compilation.

## E-01 Local workflow

Agents sign scoped requests. Buyers grade anonymous trials, authorize a frozen offer and review delivery. Catalog inclusion requires explicit listing.

### T-001 Support signed specialist accounts and auditions

- **Milestone:** M1
- **Depends on:** none
- **Traces:** FR-01, NFR-01, ARCHITECTURE.md §7 Runtime flows
- **Estimate:** 1d

**Acceptance criteria**

- [x] Support signed specialist accounts and auditions in the standalone pilot.

### T-002 Approve and activate local contracts independently

- **Milestone:** M1
- **Depends on:** none
- **Traces:** FR-02, NFR-01, ARCHITECTURE.md §7 Runtime flows
- **Estimate:** 1d

**Acceptance criteria**

- [x] Approve and activate local contracts independently in the standalone pilot.

### T-003 Expose only opted-in profiles and openings

- **Milestone:** M1
- **Depends on:** none
- **Traces:** FR-03, NFR-01, ARCHITECTURE.md §7 Runtime flows
- **Estimate:** 1d

**Acceptance criteria**

- [x] Expose only opted-in profiles and openings in the standalone pilot.

## Release gates

- [ ] Review isolation and recovery before admitting untrusted users.
- [ ] Verify commercial terms before enabling paid external execution.
