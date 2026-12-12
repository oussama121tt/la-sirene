-- Un univers modifié (nom, activation) ou supprimé : les produits de toutes ses
-- familles et sous-familles sont réindexés.
CREATE OR REPLACE FUNCTION enqueue_search_universe_products()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE universe_key TEXT;
BEGIN
  universe_key := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  PERFORM enqueue_search_product(pc."productId")
  FROM "ProductCategory" pc
  JOIN "Category" c ON c.id = pc."categoryId"
  LEFT JOIN "Category" parent ON parent.id = c."parentId"
  WHERE c."universeId" = universe_key OR parent."universeId" = universe_key;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;
CREATE TRIGGER search_outbox_universe
AFTER UPDATE OR DELETE ON "Universe"
FOR EACH ROW EXECUTE FUNCTION enqueue_search_universe_products();

-- Une famille modifiée (activation, univers) : ses sous-familles aussi.
CREATE OR REPLACE FUNCTION enqueue_search_category_products()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE category_key TEXT;
BEGIN
  category_key := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  PERFORM enqueue_search_product(pc."productId")
  FROM "ProductCategory" pc
  WHERE pc."categoryId" = category_key
     OR pc."categoryId" IN (SELECT c.id FROM "Category" c WHERE c."parentId" = category_key);
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;
