# Documentation Index

Living documentation for the VKP Consulting infrastructure and APIs.

## Project

- [README.md](README.md) — overview, endpoints, deploy, operations
- [INFRASTRUCTURE_OVERVIEW.md](INFRASTRUCTURE_OVERVIEW.md) — architecture, resources, request flows
- [AUTH.md](AUTH.md) — authentication and authorization (Cognito, JWT, roles)

## Infrastructure (Terraform)

- [terraform/README.md](terraform/README.md) — setup and day-to-day Terraform
- [terraform/QUICK_START.md](terraform/QUICK_START.md) — plan / apply / Lambda deploy
- [terraform/INFRASTRUCTURE_DATA.md](terraform/INFRASTRUCTURE_DATA.md) — current AWS resource IDs

## API v1 and Cognito triggers

- [lambda/README.md](lambda/README.md) — simple Lambda + trigger build/deploy

## API v2

- [apiv2/README.md](apiv2/README.md) — package layout, test, deploy
- [apiv2/API_DOCUMENTATION.md](apiv2/API_DOCUMENTATION.md) — endpoint reference (public / external / internal)
- [apiv2/src/domain/CLASS_DIAGRAM.md](apiv2/src/domain/CLASS_DIAGRAM.md) — domain and layer class diagrams
- [apiv2/src/domain/GAME_FLOW.md](apiv2/src/domain/GAME_FLOW.md) — class diagram walkthrough and external game flow
- [apiv2/TESTING_GUIDE.md](apiv2/TESTING_GUIDE.md) — Vitest and live Cognito checks
- [apiv2/plans/](apiv2/plans/) — design notes, not ops docs
- [apiv2/plans/chapter_i_gameplay.md](apiv2/plans/chapter_i_gameplay.md) — Chapter I, as a run plays
- [apiv2/plans/ladders.md](apiv2/plans/ladders.md) — ladders for published chapter finishes (design only)
- [apiv2/plans/ladders_implementation.md](apiv2/plans/ladders_implementation.md) — ladder build order (not implemented)
- [apiv2/plans/ladder_close_grant_timeout.md](apiv2/plans/ladder_close_grant_timeout.md) — keep ladder reads inside the Lambda timeout while a closed period grants medals
- [apiv2/plans/local_dev.md](apiv2/plans/local_dev.md) — local HTTP host and filesystem store
- [tools/campaign-editor/README.md](tools/campaign-editor/README.md) — local Chapter I editor
- [apiv2/plans/campaign_editor.md](apiv2/plans/campaign_editor.md) — campaign editor design
- [apiv2/plans/campaign_editor_build.md](apiv2/plans/campaign_editor_build.md) — campaign editor build tasks
- [apiv2/plans/campaign_editor_review.md](apiv2/plans/campaign_editor_review.md) — campaign editor design review
- [apiv2/plans/campaign_editor_deploy.md](apiv2/plans/campaign_editor_deploy.md) — campaign editor deployment plan (not implemented)

## Operations

- [scripts/README.md](scripts/README.md) — Cognito user and test helpers
- [utils/README.md](utils/README.md) — local and cloud ladder seed users
- [scripts/INTEGRATION_TEST_QUICKSTART.md](scripts/INTEGRATION_TEST_QUICKSTART.md) — auth/authorization test walkthrough
- [site/README.md](site/README.md) — static site map, auth pages, deploy
- [site/html5Simple/SCENES.md](site/html5Simple/SCENES.md) — Phaser scene copy and transitions
- [site/html5Simple/UI schema.md](site/html5Simple/UI%20schema.md) — Play-screen panels and layouts (including StagePanel)

## Historical notes

Completed migration and feature snapshots live in [obsolete/](obsolete/). Do not treat them as current docs.

---

**Last updated**: November 2026
