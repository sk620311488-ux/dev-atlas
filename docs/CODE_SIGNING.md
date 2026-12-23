# Windows code signing — readiness

DevAtlas 0.3.2 is unsigned. The existing published installer and release tag
are immutable; a future signed release must use a fresh version and tag.
A checksum verifies the downloaded bytes against the release manifest; it is
not a publisher signature or a guarantee of safety.

## Public trust path

Because DevAtlas is a public MIT-licensed desktop project, the
[SignPath Foundation](https://signpath.org/) free open-source program is an
option to investigate, subject to its [conditions](https://signpath.org/terms)
and acceptance. Project reputation, ownership and provenance are reviewed.
No approval, signing subscription, certificate, or shared OAuth account is
currently claimed. The Foundation would be the certificate publisher; do not
promise a publisher display name before acceptance. Identity, contractual and
age requirements must be respected by the authorized maintainer.

A self-signed certificate is not a solution for public trust. Microsoft
[describes SmartScreen reputation](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation);
a trusted signature is not a guarantee that warnings disappear immediately.
Do not disable Windows security or instruct users to trust an arbitrary root.

Before applying, confirm all bundled code/dependencies and license compliance,
the ownership and maintenance team, MFA, named review/approval responsibilities,
privacy disclosures (including optional waitlist/provider requests), transparent
install/uninstall behavior, release provenance, and verifiable project
reputation. Do not state that a service is providing signatures until it
actually approves the project. No private keys or provider secrets belong in
the repository, public Pages site, release asset, or renderer.

## Independent post-release verification

Download the exact versioned installer and accompanying SHA256SUMS.txt from
the official GitHub Release. On Windows, using the reviewed checkout:

```powershell
./scripts/verify-windows-release.ps1 -InstallerPath .\DevAtlas.Setup.0.3.2.exe -ChecksumPath .\SHA256SUMS.txt
```

This is read-only; the script does not install or run the downloaded program.
It refuses mismatched checksums, malformed manifests and invalid signatures.
It reports an unsigned installer explicitly, without implying a trusted
publisher. To verify a future signed release, pass `-RequireSignature` and
check the publisher against the independently confirmed signing identity.

Maintainers can also run **Verify published Windows release** in GitHub Actions
with a release version and optional required-signature check. It independently
downloads official assets and verifies the checksum and Windows Authenticode
status. It checks that a bad checksum and (when applicable) unsigned file
cannot pass a strict verification gate. The workflow never republishes or
changes release tags.

## Future signing gate (not yet enabled)

Once an eligible provider has approved DevAtlas and the maintainer has
configured it securely, build the binaries from reviewed source on CI, submit
the exact verified artifacts for manually approved signing, verify signatures
and expected publisher/timestamps for all required binaries, recalculate the
release checksum from the final **signed** installer, install and smoke test
those same bytes on Windows, then publish to a new immutable release.

Test on a representative physical Windows PC as well as the CI VM; a successful
CI installation is not a hardware or SmartScreen reputation test. No fee or
external account is required for the current verification script.
