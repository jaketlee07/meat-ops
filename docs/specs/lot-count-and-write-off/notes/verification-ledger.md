# Verification ledger: lot-count-and-write-off

Execution observations, newest last. Each entry names the task, the command, and the observed result.

## Gates before EXECUTE

- Pre-EXECUTE reviews closed on 2026-12-07 after five rounds. The raw reports, the dispositions for each round, and the reviewed copies of the spec and plan are in the ignored `.context/reviews/lot-count-spec/` folder of the main `meat-ops` folder. Every finding was accepted and repaired, so none went to adjudication.
  - Round 1, whole documents: shaping-reviewer 20 findings, adversarial-reviewer 10, security-reviewer 4.
  - Round 2, whole documents: security-reviewer Clean; shaping-reviewer 9; adversarial-reviewer 4.
  - Round 3, the round 2 repairs only: shaping-reviewer 6; adversarial-reviewer 5, three of them the same as shaping's.
  - Round 4, the round 3 repairs only: shaping-reviewer 3; adversarial-reviewer 1, the same as shaping's first.
  - Round 5, the round 4 repairs only: adversarial-reviewer Clean; shaping-reviewer 1 Nit (an Ask first entry restated AC-0059 rather than citing it), fixed as a wording correction that cites AC-0059, with the meaning unchanged, so no further review ran.
- The coordinating session's amendment on 2026-12-07 (AC-0064: the global setup grants back `select` on `lots` and `lot_adjustments`) took two adversarial-reviewer rounds on the change alone:
  - Round 6: 3 findings (a staged run a test's own restore could pass, no task required the ledger record, the entry left no room for the block's comment), all accepted and repaired.
  - Round 7: Clean.
- The security reviewer's Not checked notes go to the implementation-stage security review: the dependency audit, Next.js's built-in Origin check for server actions, hosted log settings for a failed call's note, the session lifecycle, how the panel encodes the note, and which raw database texts can reach AC-0045's last case.
- `lint-contract-item-alignment.py --no-since`: 0 findings over 64 criteria. `lint-spec-status.py`: spec metadata clean. Em dashes in `spec.md` and `plan.md`: 0.
