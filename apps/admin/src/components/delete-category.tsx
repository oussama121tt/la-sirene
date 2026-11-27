'use client';

import { categoriesApi, type Category } from '../lib/categories';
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
          ? () => categoriesApi.update(category.id, { isActive: false })
          : undefined
      }
      onCancel={onCancel}
      onDone={onDone}
    />
  );
}
