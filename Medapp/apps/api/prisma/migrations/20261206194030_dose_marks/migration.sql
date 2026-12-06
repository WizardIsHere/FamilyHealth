-- AlterTable
ALTER TABLE "DoseLog" ADD COLUMN     "markedById" TEXT,
ADD COLUMN     "note" TEXT,
ADD COLUMN     "selfMarked" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "DoseLog" ADD CONSTRAINT "DoseLog_markedById_fkey" FOREIGN KEY ("markedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
