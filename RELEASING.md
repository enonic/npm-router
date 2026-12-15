# Releasing @enonic/router

The default branch is `master`. Branch pushes and pull requests run CI.
A push of a matching `v*` tag starts the release workflow.

## Check a release locally

Use Node.js 24 with npm 11.5.1 or newer. Start from a clean checkout.

```sh
npm ci
npm test
npm run test:pack
npm publish ./enonic-router-*.tgz --access public --dry-run
```

The pack test builds the tarball and runs the router suite against its
contents. To check both XP engines, run
`XP_DIST=/path/to/unpacked-xp-8-sdk npm run test:engines`.

## First publication

Check whether `@enonic/router` already has npm package settings. If it does,
configure trusted publishing before pushing the first release tag.

If the package does not yet exist, an authorized Enonic npm maintainer can
bootstrap it from the reviewed commit on `master`. After the checks above, sign
in to npm with two-factor authentication and publish the tested tarball once
using `npm publish ./enonic-router-0.1.0.tgz --access public`. Do this only when
ready for the public release. Skip the automated publish for that version.

## Set up GitHub Actions on npm

In the npm package settings, add a [trusted publisher](https://docs.npmjs.com/trusted-publishers/)
for GitHub Actions. Use organization `enonic`, repository `npm-router`, and
workflow filename `release.yml`. Leave the environment blank and allow
`npm publish`. The workflow uses OIDC and needs no stored npm token.
Configure it close to the first automated release so the publisher can be
validated within npm's activation window.

## Subsequent releases

1. Update the version in `package.json` and `package-lock.json` with
   `npm version <version> --no-git-tag-version`. Merge the change into `master`.
2. After CI passes, tag the reviewed commit with `v` followed by that exact
   version and push only that tag. For example, for version `0.1.1`, run
   `git tag -a v0.1.1 -m "Release 0.1.1"` and `git push origin v0.1.1`.
3. Verify the release workflow and check `npm view @enonic/router dist-tags`.

The workflow checks that the commit is on `master` and the tag matches the
package version. Stable versions use `latest` and prereleases use `beta`.
