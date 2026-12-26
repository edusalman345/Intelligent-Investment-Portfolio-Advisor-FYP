# Node dependency remediation

26 December 2026, branch `chore/ci-dependency-remediation`, base `042ed02`.
Node 24.22.1 and npm 11.19.1 on Windows. The
[Ubuntu audit on PR #6](https://github.com/edusalman345/Intelligent-Investment-Portfolio-Advisor-FYP/actions/runs/51922465991/job/160532742363)
used the same baseline manifests and lock. It reported 16 affected packages
(1 moderate, 13 high, 2 critical). Local `npm audit --audit-level=moderate --json`
reported eight (1 moderate, 5 high, 2 critical). Both reports contained the
same 11 unique advisory identifiers. Ubuntu additionally counted the eight
lint packages listed below that depend on vulnerable minimatch.
The semver advisory applied to two release lines.

## Dependency paths and decisions

Paths start at the root workspace unless prefixed with web. The versions
in the right column are the selected fixes in the lockfile. Each keeps the
currently used major of the affected package. Use `npm ci` from the root.

| Affected package and baseline | Exposure and path | Advisory and first patched release on the affected line | Change and compatibility checks |
| --- | --- | --- | --- |
| cross-spawn 7.0.6, transitive, critical | Development, ESLint > cross-spawn | Windows command and argument handling [GHSA-ghv9-86vm-4v8m] and [GHSA-m6qr-m48x-3xhh] 7.1.0, [GHSA-w3gc-668g-rf8f] 7.1.1 | Resolve 7.1.1 within ESLint's range. Exercise Windows lint and process startup. |
| minimatch 11.0.1, transitive, high | Development, ESLint and TypeScript ESLint paths below | Pattern compilation [GHSA-cf2h-pxjq-68xw] 11.0.7, escaping [GHSA-c859-jr93-m5j4] 11.0.8 | Raise the existing override to 11.0.10. The initial 11.0.8 candidate introduced a low cache issue [GHSA-3924-r96c-gp9w] affecting 11.0.6 through 11.0.9. Keep Node 24 and exercise lint globs. |
| parse5 8.0.1, transitive, high | Development, web > jsdom > parse5 | Surrogate parsing [GHSA-wp8c-jm64-5g84] 8.1.1 | Resolve 8.1.1. Its required HTML decoder entities moves from 8.1.0 to 9.0.0. Check DOM tests. |
| react-router 7.18.4, transitive, high | Runtime, web > react-router-dom > react-router | SSR manifest expansion [GHSA-2rq8-3rm6-2w8f] and deserialization [GHSA-qhgm-jj2j-75wj] 7.18.5 | Resolve 7.18.5. The application uses browser routing. Check navigation, protected pages and build output. |
| react-router-dom 7.18.4, direct, high | Runtime, web > react-router-dom | Via its exact react-router dependency, [GHSA-2rq8-3rm6-2w8f] and [GHSA-qhgm-jj2j-75wj] | Raise the web minimum and lock to 7.18.5 to select the matching core. |
| semver 6.3.1 (two copies) and 7.8.5, transitive, moderate | Development, web > @vitejs/plugin-react > @babel/core > semver and via @babel/helper-compilation-targets, plus typescript-eslint > @typescript-eslint/typescript-estree > semver | Range parsing [GHSA-rfgr-cjwv-66j6] 6.3.2 and 7.8.6 | Resolve 6.3.2 twice and 7.8.6 once, preserving both majors. Check transpilation and lint. |
| vite 7.3.7, direct, critical | Development, web > vite, shared by plugin-react, Tailwind and Vitest | Exposed development server [GHSA-p4f5-76q4-ffq7] 7.3.8 | Raise the web minimum and lock to 7.3.8. Keep loopback binding, exercise build and browser tests. |
| ws 8.22.0, transitive, high | Development, web > jsdom > ws | Automatic pong memory growth [GHSA-37g9-w4hg-h9qr] 8.23.0 | Resolve 8.23.0 in jsdom's range. Check DOM tests. |

## Eight additional Ubuntu findings

These are development-only, high-severity dependency findings. Each path
ends in minimatch and shares [GHSA-cf2h-pxjq-68xw] and [GHSA-c859-jr93-m5j4].
For every row the remediation is to resolve minimatch 11.0.10 and keep the
parent versions. No additional parent advisory appeared in the audit.
The existing override selects major 11 beyond the parents' declared 10.x
ranges, so check `npm ls minimatch` and `npm run lint` whenever upgrading
these tools. Remove the override when parent ranges admit safe versions.

| Package | Relationship | Representative dependency path |
| --- | --- | --- |
| eslint 10.12.0 | Direct | eslint > minimatch |
| @eslint/config-array 0.23.5 | Transitive | eslint > @eslint/config-array > minimatch |
| typescript-eslint 8.71.1 | Direct | typescript-eslint > @typescript-eslint/typescript-estree > minimatch |
| @typescript-eslint/typescript-estree 8.71.1 | Transitive | typescript-eslint > @typescript-eslint/typescript-estree > minimatch |
| @typescript-eslint/parser 8.71.1 | Transitive | typescript-eslint > @typescript-eslint/parser > @typescript-eslint/typescript-estree > minimatch |
| @typescript-eslint/utils 8.71.1 | Transitive | typescript-eslint > @typescript-eslint/utils > @typescript-eslint/typescript-estree > minimatch |
| @typescript-eslint/type-utils 8.71.1 | Transitive | typescript-eslint > @typescript-eslint/eslint-plugin > @typescript-eslint/type-utils > @typescript-eslint/typescript-estree > minimatch |
| @typescript-eslint/eslint-plugin 8.71.1 | Transitive | typescript-eslint > @typescript-eslint/eslint-plugin > @typescript-eslint/utils > @typescript-eslint/typescript-estree > minimatch |

## Verification

On Windows, `npm ci`, `npm ls minimatch`, `npm run lint`,
`npm run typecheck`, `npm run test` (76 web and 33 API), `npm run build`
and `npm audit --audit-level=moderate` passed. The final explicit audit
reported zero vulnerabilities. The intermediate 11.0.8 candidate had
nine low findings including the same eight dependent lint packages.
No forced audit fix, threshold change or script permission change was used.
Keep the manifests and lockfile together. A revert restores the vulnerable
dependency graph and requires renewed review before release.

[GHSA-ghv9-86vm-4v8m]: https://github.com/advisories/GHSA-ghv9-86vm-4v8m
[GHSA-m6qr-m48x-3xhh]: https://github.com/advisories/GHSA-m6qr-m48x-3xhh
[GHSA-w3gc-668g-rf8f]: https://github.com/advisories/GHSA-w3gc-668g-rf8f
[GHSA-cf2h-pxjq-68xw]: https://github.com/advisories/GHSA-cf2h-pxjq-68xw
[GHSA-c859-jr93-m5j4]: https://github.com/advisories/GHSA-c859-jr93-m5j4
[GHSA-wp8c-jm64-5g84]: https://github.com/advisories/GHSA-wp8c-jm64-5g84
[GHSA-2rq8-3rm6-2w8f]: https://github.com/advisories/GHSA-2rq8-3rm6-2w8f
[GHSA-qhgm-jj2j-75wj]: https://github.com/advisories/GHSA-qhgm-jj2j-75wj
[GHSA-rfgr-cjwv-66j6]: https://github.com/advisories/GHSA-rfgr-cjwv-66j6
[GHSA-p4f5-76q4-ffq7]: https://github.com/advisories/GHSA-p4f5-76q4-ffq7
[GHSA-37g9-w4hg-h9qr]: https://github.com/advisories/GHSA-37g9-w4hg-h9qr
[GHSA-3924-r96c-gp9w]: https://github.com/advisories/GHSA-3924-r96c-gp9w
