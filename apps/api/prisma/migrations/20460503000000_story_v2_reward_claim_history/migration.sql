BEGIN;

CREATE UNIQUE INDEX "CharacterStoryV2RewardClaim_characterId_questKey_claimedAt_key"
    ON "CharacterStoryV2RewardClaim"("characterId", "questKey", "claimedAt");

DROP INDEX "CharacterStoryV2RewardClaim_characterId_questKey_key";

COMMIT;
