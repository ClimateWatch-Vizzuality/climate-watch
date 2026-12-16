---
layout: default
title: Release
permalink: /_docs/release
---

# Release

Changes reach production in two steps: pull requests merge into `develop`,
which is deployed to staging, and a release pull request merges `develop` into
`master`, which is deployed to production. The commands below are described on
the [Deploy](/climate-watch/_docs/deploy) page, including what they need
before they run.

## Branch rules

GitHub rulesets (Settings > Rules) enforce how changes reach each branch:

- `develop`: changes go through a pull request, merged with **Squash and merge**.
- `master`: changes go through a pull request, merged with **Create a merge commit**.

Repository admins can bypass the rules. Don't use that for releases: if
`master` is squash-merged, `develop`'s commits never enter `master`'s history,
and every comparison of the two branches lists old commits again.

## Steps

1. **Merge into `develop`.** Feature pull requests target `develop`.
2. **Deploy to staging.** `just deploy-staging` deploys `develop`. Add the
   `staging` label to each merged pull request whose changes are now on staging
   but not yet on production. Pull requests that only change tooling or
   infrastructure (`infrastructure/`, `justfile`, `Dockerfile`, docs) don't
   get it.
3. **Test on staging.** Check the changes in the
   [labelled pull requests](https://github.com/ClimateWatch-Vizzuality/climate-watch/pulls?q=is%3Apr+state%3Aclosed+label%3Astaging).
4. **Open the release pull request** from `develop` into `master`, titled
   "Release develop to production". Its Commits tab lists everything the merge
   brings in; the `staging` label list is the shorter list of site changes to
   check.
5. **Merge it with Create a merge commit.**
6. **Deploy to production.** `just deploy-production` deploys `origin/master`
   after you type `production`. `just rollback-production` switches back to
   the previous release if something is wrong.
7. **Check and tidy up.** `just rev-production` shows the commit production
   runs. Check the changes on the live site, then remove the `staging` label
   from the release pull request and the pull requests it shipped.

To see which commit each server runs, use `just rev-staging` and
`just rev-production`.

## Version numbers

Releases used to be numbered with [vizzuality/release](https://github.com/vizzuality/release)
(`npx release major|minor|patch`), which also wrote the
[changelog](https://github.com/ClimateWatch-Vizzuality/climate-watch/blob/develop/_docs/CHANGELOG.md).
That stopped after v2.22.0 in January 2023, and releases aren't numbered now.
