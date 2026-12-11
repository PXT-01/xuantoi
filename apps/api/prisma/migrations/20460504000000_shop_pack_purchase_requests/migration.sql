CREATE TABLE "ShopPackPurchaseRequest" (
    "idempotencyKey" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    CONSTRAINT "ShopPackPurchaseRequest_pkey" PRIMARY KEY ("idempotencyKey"),
    CONSTRAINT "ShopPackPurchaseRequest_purchaseId_fkey"
        FOREIGN KEY ("purchaseId") REFERENCES "ShopPackPurchase"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ShopPackPurchaseRequest_purchaseId_idx"
    ON "ShopPackPurchaseRequest"("purchaseId");

INSERT INTO "ShopPackPurchaseRequest" ("idempotencyKey", "purchaseId")
SELECT "idempotencyKey", "id"
FROM "ShopPackPurchase"
WHERE "idempotencyKey" IS NOT NULL;
