-- AlterTable
ALTER TABLE "price_book_versions" ADD COLUMN     "based_on_version_id" TEXT,
ADD COLUMN     "conflict_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "needs_update" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "price_book_versions_based_on_version_id_idx" ON "price_book_versions"("based_on_version_id");

-- AddForeignKey
ALTER TABLE "price_book_versions" ADD CONSTRAINT "price_book_versions_based_on_version_id_fkey" FOREIGN KEY ("based_on_version_id") REFERENCES "price_book_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
