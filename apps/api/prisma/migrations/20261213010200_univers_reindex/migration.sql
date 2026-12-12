-- Les produits d'une base existante n'ont pas encore le champ « univers »
-- dans l'index de recherche (le rattachement de Pêche a été fait avant la
-- création des déclencheurs) : tous sont remis en file pour la réindexation.
SELECT enqueue_search_product("id") FROM "Product";
