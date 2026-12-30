-- CampoTrace 69 / A. Compatible con clientes 68A durante el despliegue.
-- PostgreSQL 15+. No asigna cantidades a registros existentes.
begin;
set local lock_timeout = '5s';
do $$
begin
 if current_setting('server_version_num')::int < 150000 or
    not (select relrowsecurity from pg_class where oid='public.lots'::regclass) or
    not (select relrowsecurity from pg_class where oid='public.harvests'::regclass) or
    not exists (select from pg_constraint where conrelid='public.lots'::regclass
                and conname='lots_harvest_organization_fk' and convalidated)
 then raise exception 'CT69: revisar PostgreSQL, RLS y las migraciones originales'; end if;
end $$;

alter table public.lots
 add column allocation_quantity numeric,
 add column allocation_unit text,
 add constraint ct69_amount_valid check (
   (allocation_quantity is null and allocation_unit is null) or
   (allocation_quantity is not null and allocation_unit is not null
    and organization_id is not null and harvest_id is not null
    and allocation_quantity > 0 and allocation_quantity <= 99999999999.999
    and allocation_quantity = round(allocation_quantity,3)
    and allocation_unit in ('kg','lb','g'))
 );
grant insert(allocation_quantity,allocation_unit), update(allocation_quantity,allocation_unit)
 on public.lots to authenticated;

-- Lock the parent in a separate statement BEFORE reading the sum. An AFTER
-- trigger sees all changes in this statement. Require fresh snapshots after
-- waiting, and use the same parent lock as edits to the harvest itself.
create function public.ct69_check_allocation() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
 h public.harvests%rowtype;
 used numeric;
 pending integer;
begin
 if tg_op='UPDATE' then
   if (old.organization_id,old.harvest_id) is distinct from (new.organization_id,new.harvest_id)
     then raise exception 'CT69_SOURCE'; end if;
   if (old.allocation_quantity,old.allocation_unit) is not distinct from
      (new.allocation_quantity,new.allocation_unit) then return null; end if;
   if new.allocation_quantity is null then raise exception 'CT69_REQUIRED'; end if;
 end if;
 if new.harvest_id is null then return null; end if;
 if current_setting('transaction_isolation') <> 'read committed' then
   raise exception 'CT69_ISOLATION';
 end if;
 select * into h from public.harvests
 where organization_id=new.organization_id and id=new.harvest_id for no key update;
 if not found then raise exception 'CT69_SOURCE'; end if;
 if new.allocation_unit is not null and new.allocation_unit<>h.unit then
   raise exception 'CT69_UNIT'; end if;
 if tg_op='INSERT' and not h.is_active then raise exception 'CT69_INACTIVE'; end if;
 if tg_op='UPDATE' and not h.is_active and old.allocation_quantity is not null
    and new.allocation_quantity > old.allocation_quantity then raise exception 'CT69_INACTIVE'; end if;
 select coalesce(sum(l.allocation_quantity),0), count(*) filter (where l.allocation_quantity is null)
 into used,pending from public.lots l
 where l.organization_id=h.organization_id and l.harvest_id=h.id;
 if used>h.quantity then raise exception 'CT69_LIMIT'; end if;
 if tg_op='INSERT' then
   if new.allocation_quantity is null and (tg_argv[0]='strict' or used>0) then
     raise exception 'CT69_REQUIRED'; end if;
   if new.allocation_quantity is not null and pending>0 then raise exception 'CT69_PENDING'; end if;
 end if;
 -- Reserve the smallest representable amount for each historical lot still pending.
 if used>0 and used+0.001*pending>h.quantity then raise exception 'CT69_PENDING'; end if;
 return null;
end $$;
revoke all on function public.ct69_check_allocation() from public,anon,authenticated;
create trigger ct69_lot_balance after insert or update of allocation_quantity,allocation_unit,organization_id,harvest_id
 on public.lots for each row execute function public.ct69_check_allocation('transition');

create function public.ct69_check_harvest() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare used numeric; n bigint; pending bigint;
begin
 if (new.quantity,new.unit) is not distinct from (old.quantity,old.unit) then return null; end if;
 if current_setting('transaction_isolation') <> 'read committed' then raise exception 'CT69_ISOLATION'; end if;
 select coalesce(sum(l.allocation_quantity),0), count(*), count(*) filter (where l.allocation_quantity is null)
 into used,n,pending from public.lots l
 where l.organization_id=new.organization_id and l.harvest_id=new.id;
 if n>0 and old.unit<>new.unit then raise exception 'CT69_UNIT'; end if;
 if used+pending*0.001>new.quantity then raise exception 'CT69_LIMIT'; end if;
 return null;
end $$;
revoke all on function public.ct69_check_harvest() from public,anon,authenticated;
create trigger ct69_harvest_balance after update of quantity,unit
 on public.harvests for each row execute function public.ct69_check_harvest();

-- Same RLS and SELECT privileges as the requesting user. Include inactive lots.
create view public.ct69_harvest_balance with (security_invoker=true) as
 select h.id,h.organization_id,h.planting_id,h.name,h.harvest_date,h.quantity,h.unit,
 h.notes,h.is_active,h.created_by,h.created_at,h.updated_at,
 a.allocated,a.pending_count,a.pending_id,
 case when a.pending_count=0 then h.quantity-a.allocated end as available
 from public.harvests h cross join lateral (
 select coalesce(sum(l.allocation_quantity),0) as allocated,
 count(*) filter (where l.allocation_quantity is null) as pending_count,
 min(l.id) filter (where l.allocation_quantity is null) as pending_id
 from public.lots l where l.organization_id=h.organization_id and l.harvest_id=h.id
 ) a;
revoke all on public.ct69_harvest_balance from public,anon,authenticated;
grant select on public.ct69_harvest_balance to authenticated;
comment on column public.lots.allocation_quantity is 'Source mass in harvest units, before processing. NULL means pending reconciliation.';
notify pgrst,'reload schema';
commit;
select 'CampoTrace 69A OK' as estado, count(*) filter (where pending_count>0) as cosechas_con_pendientes
from public.ct69_harvest_balance;
