-- Workspaces: every Table, Guest and Group now belongs to a workspace.
-- Existing rows are moved into the fixed private workspace (id 'private')
-- before the new columns become required, so this is safe on a non-empty database.

-- 1. Workspace table and the private workspace
CREATE TABLE "Workspace" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Workspace_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Workspace_isDemo_createdAt_idx" ON "Workspace"("isDemo", "createdAt");

INSERT INTO "Workspace" ("id", "name", "isDemo", "updatedAt")
VALUES ('private', 'Private workspace', false, CURRENT_TIMESTAMP);

-- 2. Drop constraints that change shape
ALTER TABLE "Guest" DROP CONSTRAINT "Guest_tableId_fkey";
ALTER TABLE "Guest" DROP CONSTRAINT "Guest_groupId_fkey";
DROP INDEX "Group_name_key";
DROP INDEX "Guest_tableId_idx";
DROP INDEX "Guest_groupId_idx";
DROP INDEX "Guest_order_idx";

-- 3. Add workspaceId (nullable), backfill, then require it
ALTER TABLE "Group" ADD COLUMN "workspaceId" TEXT;
ALTER TABLE "Table" ADD COLUMN "workspaceId" TEXT;
ALTER TABLE "Guest" ADD COLUMN "workspaceId" TEXT;

UPDATE "Group" SET "workspaceId" = 'private';
UPDATE "Table" SET "workspaceId" = 'private';
UPDATE "Guest" SET "workspaceId" = 'private';

ALTER TABLE "Group" ALTER COLUMN "workspaceId" SET NOT NULL;
ALTER TABLE "Table" ALTER COLUMN "workspaceId" SET NOT NULL;
ALTER TABLE "Guest" ALTER COLUMN "workspaceId" SET NOT NULL;

-- 4. Table ordering and new default name
ALTER TABLE "Table" ADD COLUMN "order" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Table" ALTER COLUMN "name" SET DEFAULT 'Table';

-- 5. Composite primary keys (workspaceId, id)
ALTER TABLE "Group" DROP CONSTRAINT "Group_pkey",
ADD CONSTRAINT "Group_pkey" PRIMARY KEY ("workspaceId", "id");

ALTER TABLE "Table" DROP CONSTRAINT "Table_pkey",
ADD CONSTRAINT "Table_pkey" PRIMARY KEY ("workspaceId", "id");

ALTER TABLE "Guest" DROP CONSTRAINT "Guest_pkey",
ADD CONSTRAINT "Guest_pkey" PRIMARY KEY ("workspaceId", "id");

-- 6. Indexes
CREATE UNIQUE INDEX "Group_workspaceId_name_key" ON "Group"("workspaceId", "name");
CREATE INDEX "Guest_workspaceId_tableId_idx" ON "Guest"("workspaceId", "tableId");
CREATE INDEX "Guest_workspaceId_groupId_idx" ON "Guest"("workspaceId", "groupId");
CREATE INDEX "Guest_workspaceId_order_idx" ON "Guest"("workspaceId", "order");

-- 7. Foreign keys
ALTER TABLE "Group" ADD CONSTRAINT "Group_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Table" ADD CONSTRAINT "Table_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Guest" ADD CONSTRAINT "Guest_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Composite FKs: a guest can only reference a table/group in its own workspace.
-- MATCH SIMPLE (the default) skips the check when tableId/groupId is NULL.
ALTER TABLE "Guest" ADD CONSTRAINT "Guest_workspaceId_tableId_fkey" FOREIGN KEY ("workspaceId", "tableId") REFERENCES "Table"("workspaceId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "Guest" ADD CONSTRAINT "Guest_workspaceId_groupId_fkey" FOREIGN KEY ("workspaceId", "groupId") REFERENCES "Group"("workspaceId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;
