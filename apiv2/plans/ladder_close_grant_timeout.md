# Ladder close grant timeout

Status: implemented.

A ladder GET closes elapsed periods and grants medals before it responds. After a seeded week or day ends, that grant batch rewrites the period file once per player and runs the S3 reads one after another. On the 15 s Lambda that overruns, API Gateway returns 500, and concurrent closes collide on the same period object.

## Change

- Load the eight previous keys for the three clocks together. Close each loaded file as today.
- Grant the caller first. Grant the other participants with a small parallel pool. Keep the cap of 25 other results.
- Mark `granted` once per period file after that batch, not after each player.
- Stop granting other participants when the request has already spent most of the Lambda budget. Leave the rest ungranted for the next read. Still return the board.
- Treat S3 `ConditionalRequestConflict` as a retryable precondition, not as an unmapped 500.

The rulebook does not change. A medal is still written once. `granted` is still set only after that player's user save succeeds.
