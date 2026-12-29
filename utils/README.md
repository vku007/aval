# Utils

Python helpers for ladder seed data. Run them from the repository root.

The local scripts talk to the files under `apiv2/.local-data`, which `npm run dev` in `apiv2` uses as `DATA_DIR`. They do not call AWS and they do not need the server to be stopped.

The cloud scripts write the same documents to `s3://data-1-088455116440/json/`. They look up the viewer in Cognito. They do not create Cognito accounts.

The local client always signs in as `test-admin`. A ladder board is folded from period files, not from a scan of user documents. Coins and medals sit on the user file and do not move a board by themselves.

## Seed ladder users

`seed_ladder_users.py` writes 100 players so the open day, week, and season boards have rows.

Each `ladder-seed-NNN` user gets gold, silver, copper, and a mix of finish, mastery, and ladder medals. The same finishes are appended to the current UTC day, ISO week, and season period files. Scores, silver, and campaign counts differ, so the three boards are not copies of each other.

Test Admin is placed on those boards as well (12th of 101 on the seeded score, 1613 points) and receives 3 gold, 11 silver, 2 copper, and three medals. That grant happens once. Campaigns, settings, and any finish already stored for Test Admin are left in place. An existing finish is added to the seeded score.

```bash
python3 utils/seed_ladder_users.py
```

Preview the period keys and the file paths without writing:

```bash
python3 utils/seed_ladder_users.py --dry-run
```

Fewer players, or a data directory that is not the default:

```bash
python3 utils/seed_ladder_users.py --count 40
python3 utils/seed_ladder_users.py --data-dir apiv2/.local-data
```

`--count` is from 1 to 500. The default viewer id is `test-admin`.

```bash
python3 utils/seed_ladder_users.py --viewer-id test-admin
```

Reload the ladder scene after the script finishes. The next ladder GET reads the new files. Running the seed again replaces the seeded finishes and does not add the coins or the medals a second time.

## Remove them

`remove_ladder_users.py` deletes the `ladder-seed-NNN` user files and their ladder history files. It strips every finish whose instance id starts with `ladder-seed-` from the period files. Closed-period results for those ids are dropped too. Test Admin's user file stays. Seed medals on that user are removed, and the coin grant is subtracted once, never below zero. A finish that was already on a period file before the seed stays.

```bash
python3 utils/remove_ladder_users.py
```

See what would be deleted:

```bash
python3 utils/remove_ladder_users.py --dry-run
```

Same data directory and viewer id you passed to the seed:

```bash
python3 utils/remove_ladder_users.py --data-dir apiv2/.local-data --viewer-id test-admin
```

## Cloud seed

`seed_ladder_users_cloud.py` writes the same 100 `ladder-seed-NNN` players, coins, medals, and open-period finishes to the API data bucket. Those ids are S3 user files. They cannot sign in.

The viewer is a Cognito user. The default email is `test-admin@vkp-test.local`. Pass the email of the account you will open the live ladder with. A write needs `--yes`. `--dry-run` prints the bucket keys and writes nothing.

```bash
python3 utils/seed_ladder_users_cloud.py --dry-run
python3 utils/seed_ladder_users_cloud.py --yes
python3 utils/seed_ladder_users_cloud.py --yes --viewer-email admin@vkp-consulting.fr
python3 utils/seed_ladder_users_cloud.py --yes --count 40
```

Reload the live ladder scene after the script finishes. Running the seed again replaces the seeded finishes and does not add the coins or the medals a second time.

## Remove the cloud seed

```bash
python3 utils/remove_ladder_users_cloud.py --dry-run
python3 utils/remove_ladder_users_cloud.py --yes
python3 utils/remove_ladder_users_cloud.py --yes --viewer-email admin@vkp-consulting.fr
```

Use the same viewer email you passed to the seed. The marker object stores the viewer id, so a later remove still finds that user if the marker is present.
