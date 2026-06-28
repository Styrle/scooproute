ALTER TABLE "demand_zones" ADD COLUMN "cell_key" text NOT NULL;--> statement-breakpoint
ALTER TABLE "demand_zones" ADD COLUMN "scoops_requested" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX "demand_zones_computed_at_idx" ON "demand_zones" USING btree ("computed_at");--> statement-breakpoint
CREATE INDEX "demand_zones_cell_computed_idx" ON "demand_zones" USING btree ("cell_key","computed_at");