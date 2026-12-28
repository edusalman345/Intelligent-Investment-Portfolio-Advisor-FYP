# Local academic PSX storage policy

Owner revision, 2026-12-29. Applies only to restricted local academic
development. This replaces the earlier virtual drive checklist. BitLocker,
VeraCrypt, encrypted virtual drives and whole-drive encryption are optional
unless required by the applicable PSX grant or another binding obligation.
The [public notice](https://www.psx.com.pk/psx/product-and-services/data-services-vending)
does not establish the conditions of a private academic grant. If terms
conflict, stop the affected operation and obtain clarification.

- Store workbooks, temporary data, database files, logs, backups, extracts
  and trained artifacts outside Git in restricted local folders. Allow only
  the owner and required local service identities. Check inherited access,
  links, writers, temporary paths and sync exclusions before processing.
- Use bounded in-memory parsing or restricted scratch space. Keep database
  traffic on loopback with separate least-privilege accounts. Protect
  credentials outside source, logs and screenshots. Keep original data,
  nulls, flags, source provenance and audit records intact.
- Keep private data out of CI, remote storage, public demonstrations and
  redistribution. Apply grant limits on use, retention and disposal.
  Local storage approval alone does not authorize display or ML.
- The [intake and database controls](PSX_C3_PREPARATION.md#conditions-before-any-official-dry-run)
  now accept written owner authorization for local academic development. No production or hosting policy is changed.

Prior inspection verified owner and SYSTEM access on both custody folders.
The default temporary location was outside those folders. No OneDrive root overlap was detected. Other sync and backup exclusions
remain unverified.
