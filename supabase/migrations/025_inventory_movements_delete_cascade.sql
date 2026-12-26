-- O app pede confirmação explícita antes de excluir itens com movimentações.
-- O cascade só permite que essa exclusão confirmada remova o histórico junto.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.inventory_movements'::regclass
      AND conname = 'inventory_movements_inventory_item_id_fkey'
      AND confdeltype = 'c'
  ) THEN
    ALTER TABLE public.inventory_movements
      DROP CONSTRAINT IF EXISTS inventory_movements_inventory_item_id_fkey;

    ALTER TABLE public.inventory_movements
      ADD CONSTRAINT inventory_movements_inventory_item_id_fkey
      FOREIGN KEY (inventory_item_id)
      REFERENCES public.inventory_items(id)
      ON DELETE CASCADE;
  END IF;
END
$$;
