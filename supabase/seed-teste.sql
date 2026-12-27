-- Somente para o projeto Supabase de teste. Não é migration: nunca execute em
-- produção. Este seed remove e recria apenas os registros com esta marca.
begin;

-- Remova primeiro os filhos com chaves estrangeiras restritivas.
delete from public.inventory_movements
where position('PLENITUDE_SEED_TESTE' in coalesce(notes, '')) > 0;

delete from public.events
where position('PLENITUDE_SEED_TESTE' in coalesce(notes, '')) > 0;

delete from public.quotes
where position('PLENITUDE_SEED_TESTE' in coalesce(notes, '')) > 0;

delete from public.ceremonialistas
where position('PLENITUDE_SEED_TESTE' in coalesce(notes, '')) > 0;

delete from public.clients
where position('PLENITUDE_SEED_TESTE' in coalesce(notes, '')) > 0;

delete from public.services
where position('PLENITUDE_SEED_TESTE' in coalesce(description, '')) > 0;

delete from public.menus
where position('PLENITUDE_SEED_TESTE' in coalesce(description, '')) > 0;

delete from public.inventory_items
where position('PLENITUDE_SEED_TESTE' in coalesce(description, '')) > 0;

insert into public.clients (id, name, whatsapp, email, notes) values
  ('f4000000-0000-4000-8000-000000000001', 'Cliente Exemplo - Maria Teste', '(11) 90000-0001', 'maria.teste@example.invalid', 'PLENITUDE_SEED_TESTE - contato fictício'),
  ('f4000000-0000-4000-8000-000000000002', 'Cliente Exemplo - João Teste', '(11) 90000-0002', 'joao.teste@example.invalid', 'PLENITUDE_SEED_TESTE - contato fictício'),
  ('f4000000-0000-4000-8000-000000000003', 'Cliente Exemplo - Ana Teste', '(11) 90000-0003', 'ana.teste@example.invalid', 'PLENITUDE_SEED_TESTE - contato fictício');

insert into public.services (id, name, description, category, default_price) values
  ('f4100000-0000-4000-8000-000000000001', 'Serviço Exemplo - Cerimônia', 'PLENITUDE_SEED_TESTE - serviço fictício para demonstração', 'Cerimonial', 2400),
  ('f4100000-0000-4000-8000-000000000002', 'Serviço Exemplo - Mesa de doces', 'PLENITUDE_SEED_TESTE - serviço fictício para demonstração', 'Buffet', 850);

insert into public.menus (id, name, description) values
  ('f4200000-0000-4000-8000-000000000001', 'Cardápio Exemplo - Celebração', 'PLENITUDE_SEED_TESTE - cardápio fictício'),
  ('f4200000-0000-4000-8000-000000000002', 'Cardápio Exemplo - Mesa doce', 'PLENITUDE_SEED_TESTE - cardápio fictício');

insert into public.menu_services (menu_id, service_id, sort_order) values
  ('f4200000-0000-4000-8000-000000000001', 'f4100000-0000-4000-8000-000000000001', 0),
  ('f4200000-0000-4000-8000-000000000002', 'f4100000-0000-4000-8000-000000000002', 0);

insert into public.inventory_items (id, name, description, unit, quantity, minimum_quantity) values
  ('f4300000-0000-4000-8000-000000000001', 'Item Exemplo - Vaso de mesa', 'PLENITUDE_SEED_TESTE - item fictício', 'unidade', 24, 6),
  ('f4300000-0000-4000-8000-000000000002', 'Item Exemplo - Toalha', 'PLENITUDE_SEED_TESTE - item fictício', 'unidade', 18, 5);

insert into public.inventory_movements (inventory_item_id, movement_type, quantity, notes) values
  ('f4300000-0000-4000-8000-000000000001', 'in', 24, 'PLENITUDE_SEED_TESTE - entrada fictícia'),
  ('f4300000-0000-4000-8000-000000000002', 'in', 20, 'PLENITUDE_SEED_TESTE - entrada fictícia'),
  ('f4300000-0000-4000-8000-000000000002', 'out', 2, 'PLENITUDE_SEED_TESTE - saída fictícia');

insert into public.service_materials (service_id, inventory_item_id, quantity) values
  ('f4100000-0000-4000-8000-000000000001', 'f4300000-0000-4000-8000-000000000001', 6),
  ('f4100000-0000-4000-8000-000000000002', 'f4300000-0000-4000-8000-000000000002', 4);

insert into public.quotes
  (id, name, client_id, venue, event_date, status, notes, menu_id, valid_until, deposit_percent)
values
  ('f4400000-0000-4000-8000-000000000001', 'Cliente Exemplo - Festa de demonstração', 'f4000000-0000-4000-8000-000000000001', 'Espaço Exemplo', current_date + 30, 'confirmed', 'PLENITUDE_SEED_TESTE - orçamento fictício confirmado com evento', 'f4200000-0000-4000-8000-000000000001', current_date + 20, 30),
  ('f4400000-0000-4000-8000-000000000002', 'Cliente Exemplo - Orçamento vence amanhã', 'f4000000-0000-4000-8000-000000000002', 'Salão Exemplo', current_date + 45, 'sent', 'PLENITUDE_SEED_TESTE - sinal em aberto; vence amanhã', 'f4200000-0000-4000-8000-000000000002', current_date + 1, 30),
  ('f4400000-0000-4000-8000-000000000003', 'Cliente Exemplo - Orçamento vencido', 'f4000000-0000-4000-8000-000000000003', 'Sítio Exemplo', current_date + 60, 'expired', 'PLENITUDE_SEED_TESTE - sinal em aberto; orçamento vencido', 'f4200000-0000-4000-8000-000000000001', current_date - 1, 30);

insert into public.quote_items (quote_id, service_id, description, quantity, unit_price) values
  ('f4400000-0000-4000-8000-000000000001', 'f4100000-0000-4000-8000-000000000001', 'Serviço fictício de cerimonial', 1, 2400),
  ('f4400000-0000-4000-8000-000000000002', 'f4100000-0000-4000-8000-000000000002', 'Mesa de doces fictícia', 1, 850),
  ('f4400000-0000-4000-8000-000000000003', 'f4100000-0000-4000-8000-000000000001', 'Serviço fictício de cerimonial', 1, 2400);

insert into public.events (id, quote_id, client_id, name, venue, event_date, notes) values
  ('f4500000-0000-4000-8000-000000000001', 'f4400000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000001', 'Cliente Exemplo - Evento de demonstração', 'Espaço Exemplo', current_date + 30, 'PLENITUDE_SEED_TESTE - evento fictício');

insert into public.guests (event_id, name, whatsapp, status, notes) values
  ('f4500000-0000-4000-8000-000000000001', 'Convidado Exemplo - Lucas', '(11) 90000-0101', 'confirmed', 'PLENITUDE_SEED_TESTE - convidado fictício'),
  ('f4500000-0000-4000-8000-000000000001', 'Convidada Exemplo - Bia', '(11) 90000-0102', 'pending', 'PLENITUDE_SEED_TESTE - convidada fictícia');

insert into public.ceremonialistas (event_id, name, whatsapp, email, specialty, notes) values
  ('f4500000-0000-4000-8000-000000000001', 'Cerimonialista Exemplo - Clara', '(11) 90000-0201', 'clara.teste@example.invalid', 'coordenacao', 'PLENITUDE_SEED_TESTE - cerimonialista fictícia'),
  ('f4500000-0000-4000-8000-000000000001', 'Cerimonialista Exemplo - Rafael', '(11) 90000-0202', 'rafael.teste@example.invalid', 'andamento', 'PLENITUDE_SEED_TESTE - cerimonialista fictício');

commit;
