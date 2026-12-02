CREATE OR REPLACE FUNCTION enqueue_search_product_row()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE product_key TEXT;
DECLARE old_status TEXT;
DECLARE new_status TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF TG_TABLE_NAME = 'Product' THEN product_key := OLD.id;
    ELSIF TG_TABLE_NAME IN ('ProductVariant', 'ProductImage', 'ProductCategory') THEN product_key := OLD."productId";
    END IF;
    PERFORM enqueue_search_product(product_key);
    RETURN OLD;
  END IF;
  IF TG_TABLE_NAME = 'ProductVariant' AND TG_OP = 'UPDATE' THEN
    IF OLD.sku IS NOT DISTINCT FROM NEW.sku
      AND OLD.label IS NOT DISTINCT FROM NEW.label
      AND OLD.attributes IS NOT DISTINCT FROM NEW.attributes
      AND OLD.price IS NOT DISTINCT FROM NEW.price
      AND OLD."compareAtPrice" IS NOT DISTINCT FROM NEW."compareAtPrice"
      AND OLD."isActive" IS NOT DISTINCT FROM NEW."isActive"
      AND OLD.position IS NOT DISTINCT FROM NEW.position THEN
      old_status := CASE WHEN OLD.stock > OLD."lowStockThreshold" THEN 'IN_STOCK'
        WHEN OLD.stock > 0 THEN 'LOW_STOCK' ELSE OLD.availability::text END;
      new_status := CASE WHEN NEW.stock > NEW."lowStockThreshold" THEN 'IN_STOCK'
        WHEN NEW.stock > 0 THEN 'LOW_STOCK' ELSE NEW.availability::text END;
      IF old_status = new_status THEN RETURN NEW; END IF;
    END IF;
  END IF;
  IF TG_TABLE_NAME = 'Product' THEN product_key := NEW.id;
  ELSE product_key := NEW."productId";
  END IF;
  PERFORM enqueue_search_product(product_key);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION enqueue_search_category_products()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE category_key TEXT;
BEGIN
  category_key := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  PERFORM enqueue_search_product(pc."productId")
  FROM "ProductCategory" pc
  JOIN "Category" c ON c.id = pc."categoryId"
  WHERE c.id = category_key OR c."parentId" = category_key;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION enqueue_search_attribute_products()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE old_category_key TEXT;
DECLARE new_category_key TEXT;
BEGIN
  old_category_key := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD."categoryId" END;
  new_category_key := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE NEW."categoryId" END;
  PERFORM enqueue_search_product(p.id)
  FROM "Product" p
  JOIN "ProductCategory" pc ON pc."productId" = p.id
  JOIN "Category" c ON c.id = pc."categoryId"
  WHERE c.id IN (old_category_key, new_category_key)
     OR c."parentId" IN (old_category_key, new_category_key);
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;
