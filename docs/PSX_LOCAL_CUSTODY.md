# Restricted local processing checklist

## Decision on 2026-12-28

**Locked.** Academic permission confirmed by owner. The owner reports zero
encryption on all three host drives. Windows denied the local BitLocker
status query. The two custody directories showed only owner and SYSTEM
access, inherited by children, with no reparse flag on either directory.
Individual file ACLs, alternate links and writers remain unverified. No
workbook content was opened. Windows and Python resolve temporary files
to the unencrypted system drive. Neither the custody folders nor temporary
roots matched detected OneDrive environment or account roots. No running
OneDrive, Dropbox or Google Drive desktop client was detected. These
point-in-time checks cannot establish exclusions from backup, sync, search
indexing, telemetry or endpoint collection. Do not use the checkout for data.

## Proposed virtual drive, subject to approval

This host reports Windows Core (Home). [Manual BitLocker](https://support.microsoft.com/en-gb/windows/security/encryption/bitlocker-drive-encryption)
requires Pro, Enterprise or Education. On a supported machine an encrypted
[data VHD](https://learn.microsoft.com/en-us/windows/security/operating-system-security/data-protection/bitlocker/faq)
is an alternative. For this host consider a [VeraCrypt file container](https://veracrypt.io/en/Beginner%27s%20Tutorial.html).
No software installation, disk change or transfer has been performed.

1. Get approval for the software, driver, location, recovery arrangements
   and capacity. Check vendor signatures and organizational policy. Size
   for inputs, two database copies, indexes, WAL, peak spills and headroom.
   Choose an empty, ACL-restricted local folder excluded from all syncing
   and automatic backups. Review the host medium and residual copies.
2. In the wizard choose **Create an encrypted file container**, then
   **Standard VeraCrypt volume**. Give it a new, unused filename. Use a
   fixed-size container, AES and NTFS inside it. Use a unique strong
   passphrase held privately with approved offline recovery custody.
   Avoid password caching, auto-mount and auto-unlock. Only format the
   newly created container. Mount manually to an unused letter such as V.
3. With dummy files only, create separate input, database, temp, log and
   artifact directories. Remove broad inherited access inside the volume.
   Grant the custodian control, importer read-only input access and the
   dedicated local database identity access only to its own storage.
   Confirm the database process can see the mount in its login session.
   Check both the container and mounted paths in sync and backup policies.
4. Use a dedicated launcher. Verify the mounted volume identity, ACLs,
   available capacity and non-reparse directories before every start.
   Set process-only TEMP, TMP and TMPDIR to private directories on the
   volume before starting Python and PostgreSQL. Verify Python's resolved
   tempfile path, PostgreSQL data_directory, tablespaces, WAL, temp files
   and log destinations with synthetic spills. Refuse fallback to host
   storage. Keep secrets, paths and record contents out of logs.
5. Follow [C.3 restricted database procedure](PSX_C3_PREPARATION.md#restricted-local-database-procedure-for-a-future-approval)
   for a new loopback-only cluster and separate history database. Rehearse
   grants, migration replay, revocation and recovery on synthetic data.
   Never reuse the application database. Stop clients and PostgreSQL cleanly
   before dismounting. Test remount and restore from a separately approved
   encrypted backup. Do not copy a live cluster as a backup.
6. Have security review paging, hibernation, crash dumps, caches, antivirus
   uploads and the existing plaintext originals. A mounted volume cannot
   prevent memory spills or access by compromised processes. If spill
   controls cannot be verified, use a separately approved isolated host.
   No originals may be copied, moved or deleted under this checklist.

## Remaining approvals and implementation

- Human security review of Windows path containment, locked file handles,
  exclusive writers, storage, temporary processing, retention, incident
  response and disposal. Human DBA review of privileges, SQL, isolation,
  backup authorization and tested restoration. Record permitted users,
  duration and separate permissions for each downstream use.
- [Intake](../tools/psx/intake.py) authorizes generated fixtures only.
  A separately reviewed issuer and verifier must authenticate the grant,
  bind actor, operation, root, names, roles, independently trusted hashes,
  parser policy and private acceptance profile. Verify validity times and
  current revocation status at start and before releasing results. Fail
  closed on stale or unavailable status. Exercise expiry, tampering, replay
  and revocation during processing. A flag or self-issued manifest cannot
  establish authorization.
- Only after these gates and explicit authorization, perform a database-free
  dry run against the private checkpoint. Stop on any discrepancy. Require
  separate storage approval before COPY. Verify instrument identity and
  field semantics separately before display or analysis. Exclude unresolved
  opens. Keep all official records outside Git and hosted CI.
