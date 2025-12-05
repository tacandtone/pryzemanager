-- CreateTable
CREATE TABLE "part_price_items" (
    "id" TEXT NOT NULL,
    "price_list_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "amount" DECIMAL(18,4) NOT NULL,
    "start_at" TIMESTAMP(3),
    "end_at" TIMESTAMP(3),
    "conditions" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "part_price_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "part_price_items_part_id_start_at_end_at_idx" ON "part_price_items"("part_id", "start_at", "end_at");

-- CreateIndex
CREATE INDEX "part_price_items_conditions_idx" ON "part_price_items" USING GIN ("conditions");

-- AddForeignKey
ALTER TABLE "part_price_items" ADD CONSTRAINT "part_price_items_price_list_id_fkey" FOREIGN KEY ("price_list_id") REFERENCES "price_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_price_items" ADD CONSTRAINT "part_price_items_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "product_parts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
