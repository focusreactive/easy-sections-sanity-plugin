# Easy Sections

## Releasing

The npm package `sanity-plugin-easy-sections` is published only by GitHub Actions
(`.github/workflows/publish.yml`), through npm trusted publishing. No npm token exists for it.

1. Bump `version` in `packages/sanity-plugin-easy-sections/package.json` (and the lockfile: run `npm install`).
2. Commit to `main`.
3. Tag the commit with the same version and a `v` prefix, then push the tag:
   `git tag v0.1.6 && git push origin v0.1.6`.
4. The workflow checks that the tag matches the version, typechecks, builds, and waits in the `npm` environment until
   Oleg approves the run. Then it publishes with provenance. A prerelease version (`0.2.0-beta.1`) goes to the `next`
   dist-tag.

Never run `npm publish` locally.
