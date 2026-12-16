# HISTORICAL_FAILURE_DEPENDENCY_REPORT

**Package:** NXT-03.2B  
**Rule:** retain the existing baseline failures. Do not weaken assertions or change expected behaviour to make tests pass.

Historical fails carried from NXT-03.2 and reconfirmed by NXT-03.2A regression (**44 pass / 2 fail of 46**):

1. Personal S1 Life Operations **409**
2. Personal S2 Life score **`null !== 0`**

This 03.2B pass did **not** re-run those suites, because doing so would add more disposable writes and increase the PENDING outbox backlog. Dependence was assessed from source, schema inventory, and prior logs.

## S1 — `personal-s1-slice.test.ts` 409

Observed message: `You already have an active Life Operations moment.`  
Assertion: second `POST /v1/moments` expected **201**, received **409**.

### Test construction

`firstPersonalTypeCode()` runs:

```sql
SELECT code FROM core.moment_type WHERE domain_code = 'PERSONAL' AND status = 'ACTIVE' LIMIT 1
```

On the disposable database the unordered first row is:

| code | category |
|---|---|
| `LIFE_RECOVERY` | `LIFE_OPERATIONS` |

The first create uses that type. The second create uses the **same** `typeCode` and a `personalSetup.systemCode` of `FUTURE_BUILDING`.

### Uniqueness rule

`assertNoActivePersonalSystem` rejects a second ACTIVE/DRAFT Personal moment whose moment-type **category** matches. The check joins `core.moment_category.code`, not the setup `systemCode`. Two `LIFE_OPERATIONS` types cannot both be active for one user.

The second POST is therefore correctly 409 under current application rules. The test expected 201 because it treated the setup payload as a different life system while reusing the first Personal type code.

### Migration dependence

| Check | Result |
|---|---|
| Needs V129 profile columns | no — moment create does not select `birth_year` |
| Needs V130 `personal.bill` | no |
| Needs V131 movement columns | no |
| Needs V132 attention duration | no |
| Needs V133 packing columns | no |
| Would a HEAD-only schema change the 409 | no — uniqueness is application SQL on HEAD tables |

**Conclusion:** S1 is **not migration-dependent**. Restoring V129–V132 would not turn this assertion green. The assertion was not changed.

## S2 — `personal-s2-slice.test.ts` Life score

Assertion:

```ts
assert.equal(res.body.data.score, 0);
```

Live handler: GET `/v1/personal/life` → `getPersonalLife`. Empty Life uses `honestEmptyLife`, which sets `score: null` with comment: honest Life shell, no invented Figma scores.

The test still expects the older numeric empty score `0`. The live DTO now returns `null` for an empty Life score, while `dataQuality` remains `REAL` and `sectionQuality.score` remains `EMPTY_SUPPORTED`.

### Migration dependence

| Check | Result |
|---|---|
| GET Life needs V129 | no |
| GET Life needs V130–V132 | no |
| Disposable already has V129–V132 | yes — the failure still occurs |
| Score null is produced in `projection/service.ts` | yes |

A database lacking V129 can still serve Life if the Life query does not read profile demographic columns. The recorded failure happened on the disposable DB that already has V129–V132.

**Conclusion:** S2 is **not migration-dependent**. It is an application DTO honesty vs historical test expectation conflict. The assertion was not weakened. Expected behaviour was not changed to `null` in this package.

## Relationship to NXT-03.2A

NXT-03.2A regression kept both fails. They are not 03.2A account-association regressions. 03.2A suite itself was 7/7.

## Later work

A later dedicated test-contract pass may decide whether S1 should pick two different category types and whether S2 should expect honest `null`. That decision is outside NXT-03.2B. This package does not edit `personal-s1-slice.test.ts` or `personal-s2-slice.test.ts`.
