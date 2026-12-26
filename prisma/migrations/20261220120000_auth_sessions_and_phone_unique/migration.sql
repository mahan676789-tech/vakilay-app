-- Preflight canonical Iranian phone forms without deeply nested replace() calls.
-- Character-wise recursion stays within SQLite parser limits on Windows as well.
CREATE TEMP TABLE "_AuthPhoneCanonicalGuard" ("userId" TEXT NOT NULL PRIMARY KEY, "canonical" TEXT NOT NULL UNIQUE);
WITH RECURSIVE phone_chars("userId", "phone", "pos", "compact") AS (
  SELECT "id", "phone", 1, '' FROM "User" WHERE "phone" IS NOT NULL
  UNION ALL
  SELECT "userId", "phone", "pos" + 1,
    "compact" || CASE substr("phone", "pos", 1)
      WHEN '۰' THEN '0' WHEN '٠' THEN '0'
      WHEN '۱' THEN '1' WHEN '١' THEN '1'
      WHEN '۲' THEN '2' WHEN '٢' THEN '2'
      WHEN '۳' THEN '3' WHEN '٣' THEN '3'
      WHEN '۴' THEN '4' WHEN '٤' THEN '4'
      WHEN '۵' THEN '5' WHEN '٥' THEN '5'
      WHEN '۶' THEN '6' WHEN '٦' THEN '6'
      WHEN '۷' THEN '7' WHEN '٧' THEN '7'
      WHEN '۸' THEN '8' WHEN '٨' THEN '8'
      WHEN '۹' THEN '9' WHEN '٩' THEN '9'
      WHEN char(9) THEN '' WHEN char(10) THEN '' WHEN char(13) THEN ''
      WHEN char(1564) THEN '' WHEN char(8204) THEN '' WHEN char(8205) THEN ''
      WHEN char(8206) THEN '' WHEN char(8207) THEN ''
      WHEN char(8234) THEN '' WHEN char(8235) THEN '' WHEN char(8236) THEN ''
      WHEN char(8237) THEN '' WHEN char(8238) THEN ''
      WHEN char(8294) THEN '' WHEN char(8295) THEN '' WHEN char(8296) THEN '' WHEN char(8297) THEN ''
      WHEN ' ' THEN '' WHEN '-' THEN '' WHEN '(' THEN '' WHEN ')' THEN ''
      WHEN '.' THEN '' WHEN '+' THEN ''
      ELSE substr("phone", "pos", 1)
    END
  FROM phone_chars WHERE "pos" <= length("phone")
), compact_phones AS (
  SELECT "userId", "compact" FROM phone_chars WHERE "pos" > length("phone")
), normalized AS (
  SELECT "userId", CASE
    WHEN "compact" LIKE '0098%' AND length("compact") = 14 THEN '0' || substr("compact", 5)
    WHEN "compact" LIKE '98%' AND length("compact") = 12 THEN '0' || substr("compact", 3)
    WHEN "compact" LIKE '9%' AND length("compact") = 10 THEN '0' || "compact"
    ELSE "compact"
  END AS "canonical"
  FROM compact_phones
)
INSERT INTO "_AuthPhoneCanonicalGuard" ("userId", "canonical") SELECT "userId", "canonical" FROM normalized;

-- Only after the unique canonical guard has accepted every row, store the
-- normalized value. This keeps legacy aliases reachable by canonical login and
-- prevents later registrations from duplicating a lone formatted number.
UPDATE "User" SET "phone" = (
  SELECT "canonical" FROM "_AuthPhoneCanonicalGuard" WHERE "userId" = "User"."id"
) WHERE "phone" IS NOT NULL;
DROP TABLE "_AuthPhoneCanonicalGuard";

-- AlterTable
ALTER TABLE "User" ADD COLUMN "googleSub" TEXT;

-- CreateTable
CREATE TABLE "AuthSession" (
    "tokenHash" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuthRateLimit" (
    "keyHash" TEXT NOT NULL PRIMARY KEY,
    "windowStart" DATETIME NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "AuthSession_userId_idx" ON "AuthSession"("userId");

-- CreateIndex
CREATE INDEX "AuthSession_expiresAt_idx" ON "AuthSession"("expiresAt");

-- CreateIndex
CREATE INDEX "AuthRateLimit_expiresAt_idx" ON "AuthRateLimit"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "User_googleSub_key" ON "User"("googleSub");
