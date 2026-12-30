-- CampoTrace 69 / B. Solo cuando la versión 69 ya esté publicada.
begin;
set local lock_timeout='5s';
create or replace trigger ct69_lot_balance after insert or update of allocation_quantity,allocation_unit,organization_id,harvest_id
 on public.lots for each row execute function public.ct69_check_allocation('strict');
commit;
select 'CampoTrace 69B OK' as estado;
