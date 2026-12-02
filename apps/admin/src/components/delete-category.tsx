'use client';

import { categoriesApi, type Category } from '../lib/categories';
import { confirmHide, hiddenByCategory } from '../lib/confirm-hide';
import { ConfirmDelete } from './confirm-delete';

export function DeleteCategory({
  category,
  onCancel,
  onDone,
}: {
  category: Category;
  onCancel: () => void;
  onDone: () => void;
}) {
  return (
    <ConfirmDelete
      question={`Supprimer définitivement « ${category.name} » ?`}
      remove={() => categoriesApi.remove(category.id)}
      deactivate={
        category.isActive
          ? async () => {
              // Refus : on referme sans rien changer.
              if (confirmHide(hiddenByCategory(category), 'catégorie')) {
                await categoriesApi.update(category.id, { isActive: false });
              }
            }
          : undefined
      }
      onCancel={onCancel}
      onDone={onDone}
    />
  );
}
