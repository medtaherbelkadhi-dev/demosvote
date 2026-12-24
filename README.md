# DemosVote: smart contract security audit

Security audit of a vulnerable Solidity voting contract: **13 vulnerabilities found, exploited and fixed**, with Foundry tests for each step.

Academic project by **Mohamed Taher Belkadhi** and **Iheb Bani Hamad**. [Version française](README.fr.md)

> `src/DemosVote_vulnerable.sol` was provided with the assignment. It is intentionally vulnerable: never deploy it.

## What we did

1. **Audit:** manual review of the original contract, with 13 findings mapped to the OWASP Smart Contract Top 10 where applicable
2. **Attack:** proof-of-concept exploits and 21 tests showing that the attacks succeed
3. **Fix:** a secured version of the contract, with each correction marked `[F1]` to `[F13]`
4. **Verify:** 33 tests showing that the attacks now fail

## Main findings

| Severity | Count | Examples |
|---|---:|---|
| Critical | 6 | Missing access control, admin takeover, double voting through re-registration |
| High | 3 | Early closing or cancellation by anyone, incomplete reset between ballots |
| Medium | 3 | Unvalidated parameters, wrong winner on a tie, visible votes |
| Minor | 1 | Sensitive actions without events |

**Known limits of the secured version:** the administrator remains trusted, and votes stay visible in public blockchain transactions.

## Run the tests

Install [Foundry](https://book.getfoundry.sh/), then:

```bash
forge build
forge test
```

The full audit is in [docs/audit.md](docs/audit.md) (in French).
