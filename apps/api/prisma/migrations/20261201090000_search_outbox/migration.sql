CREATE TABLE "SearchOutbox" (
  "productId" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "version" BIGINT NOT NULL DEFAULT 1,
  CONSTRAINT "SearchOutbox_pkey" PRIMARY KEY ("productId")
);
CREATE INDEX "SearchOutbox_createdAt_idx" ON "SearchOutbox"("createdAt");

CREATE OR REPLACE FUNCTION enqueue_search_product(product_key TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF product_key IS NOT NULL THEN
    INSERT INTO "SearchOutbox" ("productId", "createdAt")
    VALUES (product_key, CURRENT_TIMESTAMP)
    ON CONFLICT ("productId") DO UPDATE SET
      "createdAt" = EXCLUDED."createdAt",
      "version" = "SearchOutbox"."version" + 1;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION enqueue_search_product_row()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE product_key TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF TG_TABLE_NAME = 'Product' THEN product_key := OLD.id;
    ELSIF TG_TABLE_NAME IN ('ProductVariant', 'ProductImage', 'ProductCategory') THEN product_key := OLD."productId";
    END IF;
    PERFORM enqueue_search_product(product_key);
    RETURN OLD;
  END IF;
  IF TG_TABLE_NAME = 'Product' THEN product_key := NEW.id;
  ELSE product_key := NEW."productId";
  END IF;
  PERFORM enqueue_search_product(product_key);
  RETURN NEW;
END;
$$;

CREATE TRIGGER search_outbox_product
AFTER INSERT OR UPDATE OR DELETE ON "Product"
FOR EACH ROW EXECUTE FUNCTION enqueue_search_product_row();
CREATE TRIGGER search_outbox_variant
AFTER INSERT OR UPDATE OR DELETE ON "ProductVariant"
FOR EACH ROW EXECUTE FUNCTION enqueue_search_product_row();
CREATE TRIGGER search_outbox_image
AFTER INSERT OR UPDATE OR DELETE ON "ProductImage"
FOR EACH ROW EXECUTE FUNCTION enqueue_search_product_row();
CREATE TRIGGER search_outbox_product_category
AFTER INSERT OR UPDATE OR DELETE ON "ProductCategory"
FOR EACH ROW EXECUTE FUNCTION enqueue_search_product_row();

CREATE OR REPLACE FUNCTION enqueue_search_category_products()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE category_key TEXT;
BEGIN
  category_key := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  PERFORM enqueue_search_product(pc."productId")
  FROM "ProductCategory" pc WHERE pc."categoryId" = category_key;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;
CREATE TRIGGER search_outbox_category
AFTER INSERT OR UPDATE OR DELETE ON "Category"
FOR EACH ROW EXECUTE FUNCTION enqueue_search_category_products();

CREATE OR REPLACE FUNCTION enqueue_search_brand_products()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM enqueue_search_product(p.id) FROM "Product" p WHERE p."brandId" = OLD.id;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    PERFORM enqueue_search_product(p.id) FROM "Product" p WHERE p."brandId" = NEW.id;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;
CREATE TRIGGER search_outbox_brand
AFTER INSERT OR UPDATE OR DELETE ON "Brand"
FOR EACH ROW EXECUTE FUNCTION enqueue_search_brand_products();

CREATE OR REPLACE FUNCTION enqueue_search_attribute_products()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE category_key TEXT;
BEGIN
  category_key := CASE WHEN TG_OP = 'DELETE' THEN OLD."categoryId" ELSE NEW."categoryId" END;
  PERFORM enqueue_search_product(p.id)
  FROM "Product" p
  JOIN "ProductCategory" pc ON pc."productId" = p.id
  JOIN "Category" c ON c.id = pc."categoryId"
  WHERE c.id = category_key OR c."parentId" = category_key;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;
CREATE TRIGGER search_outbox_attribute
AFTER INSERT OR UPDATE OR DELETE ON "AttributeDefinition"
FOR EACH ROW EXECUTE FUNCTION enqueue_search_attribute_products();
