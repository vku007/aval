# API v2 plans

Working design notes. They are **not** current ops docs. For what is live, use [../README.md](../README.md), [../API_DOCUMENTATION.md](../API_DOCUMENTATION.md), and [../../AUTH.md](../../AUTH.md).

New plans stay in this folder (project rule).

Deployment review, stored for later remediation: [well_architected_review.md](./well_architected_review.md). It is not a live ops doc. Start with the "Do First" list when that work begins.

Campaign editor hosting: [campaign_editor_deploy.md](./campaign_editor_deploy.md). The code is in the repo. It is not applied, and the editor is not on the public site.

Chapter I as a played run: [chapter_i_gameplay.md](./chapter_i_gameplay.md). The rules it follows are [campaigns.md](./campaigns.md).

Campaign map screen: [campaign_map_hud.md](./campaign_map_hud.md). Pictures, the hint line, the message line, and the tile dock. Built on `CampaignMapScene`. Commands stay in [campaigns_ui.md](./campaigns_ui.md).

Marketplace visit: [marketplace_modal.md](./marketplace_modal.md) is the visit. [marketplace_modal_implementation.md](./marketplace_modal_implementation.md) is the build, and it is in the client. [marketplace_modal_ui.md](./marketplace_modal_ui.md) is the look. [marketplace_modal_ui_implementation.md](./marketplace_modal_ui_implementation.md) is the build of that look, and it is in the client.

Campaign score, pace formula: [campaign_score_pace.md](./campaign_score_pace.md). Eight victories in sixteen turns score 1000. Chapter I ruleset 2. A run already started keeps the weights it copied.

Login and register fields: [login_html_fields.md](./login_html_fields.md). The card stays in Phaser. The boxes are HTML inputs.

Menu account button: [menu_account_button.md](./menu_account_button.md) is the design. [menu_account_button_ui.md](./menu_account_button_ui.md) is the UI plan. Implemented in the html5Simple menu.

Skin editor: [skin_editor.md](./skin_editor.md) is the design. [skin_editor_agent_implementation.md](./skin_editor_agent_implementation.md) is the build order. The editor is in the html5Simple Tests scene.

Skin holder: [skin_holder.md](./skin_holder.md). Every scene owns a `SkinHolder`. A skinned scene loads `resources/skins/{ClassName}{version}skin.json` and mounts that heat field. Implemented in html5Simple.
