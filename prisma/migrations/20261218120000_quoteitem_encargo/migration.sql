-- carga_general: la carga va en el cajón o contenedor de encargos (+25% sobre m³ × tarifa).
ALTER TABLE "QuoteItem" ADD COLUMN "encargo" BOOLEAN NOT NULL DEFAULT false;
