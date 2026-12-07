-- Apply after 004. Only replaces the save and audit functions, without rewriting existing data.
begin;
do $$ begin
 if to_regprocedure('public.app_activity(text,bigint)') is null then raise exception 'شغّل ترقية 004 لسجل النشاط أولًا'; end if;
end $$;
create or replace function public.save_accounting_state(expected_version bigint, new_data jsonb)
returns bigint language plpgsql security invoker set search_path = public as $$
declare current_data jsonb; current_version bigint; entry jsonb; line jsonb; account jsonb; item jsonb; d numeric; c numeric; seen text[]; n integer;
begin
 select data,version into current_data,current_version from public.accounting_state where id=1 for update;
 if not found then raise exception 'غير مصرح بالدخول'; end if;
 if current_version<>expected_version then raise exception 'تم تعديل البيانات من جهاز آخر. تم تحديثها؛ أعد المحاولة.'; end if;
 if jsonb_typeof(new_data->'accounts') is distinct from 'array' or jsonb_typeof(new_data->'centers') is distinct from 'array' or jsonb_typeof(new_data->'entries') is distinct from 'array' then raise exception 'بنية بيانات غير صالحة'; end if;

 if exists(select 1 from jsonb_array_elements(new_data->'accounts') x group by x->>'id' having count(*)>1) or exists(select 1 from jsonb_array_elements(new_data->'accounts') x group by x->>'code' having count(*)>1) or exists(select 1 from jsonb_array_elements(new_data->'centers') x group by x->>'id' having count(*)>1) or exists(select 1 from jsonb_array_elements(new_data->'centers') x group by x->>'code' having count(*)>1) then raise exception 'الأكواد والمعرفات يجب أن تكون فريدة'; end if;
 for account in select value from jsonb_array_elements(new_data->'accounts') loop
  if coalesce(account->>'name','')='' or coalesce(account->>'id','')='' or coalesce(account->>'code','')='' or (account->>'type') not in ('asset','liability','equity','revenue','expense') or account->>'type' is null then raise exception 'حساب غير صالح'; end if;
  if coalesce(account->>'parentId','')<>'' and not exists(select 1 from jsonb_array_elements(new_data->'accounts') p where p->>'id'=account->>'parentId' and p->>'type'=account->>'type') then raise exception 'الحساب الرئيسي غير صالح'; end if;
  item:=account;seen:=array[]::text[];
  while coalesce(item->>'parentId','')<>'' loop
   if item->>'id'=any(seen) then raise exception 'تسلسل دائري في الحسابات'; end if;
   seen:=array_append(seen,item->>'id');select value into item from jsonb_array_elements(new_data->'accounts') p where p->>'id'=item->>'parentId';
  end loop;
 end loop;
 for item in select value from jsonb_array_elements(new_data->'centers') loop
  if coalesce(item->>'name','')='' or coalesce(item->>'code','')='' or coalesce(item->>'id','')='' then raise exception 'مركز تكلفة غير صالح'; end if;
  seen:=array[]::text[];
  while coalesce(item->>'parentId','')<>'' loop
   if item->>'id'=any(seen) then raise exception 'تسلسل دائري في مراكز التكلفة'; end if;
   seen:=array_append(seen,item->>'id');select value into item from jsonb_array_elements(new_data->'centers') p where p->>'id'=item->>'parentId';
   if item is null then raise exception 'المركز الرئيسي غير صالح'; end if;
  end loop;
 end loop;
 if exists(select 1 from jsonb_array_elements(new_data->'entries') x group by x->>'id' having count(*)>1) or exists(select 1 from jsonb_array_elements(new_data->'entries') x group by x->>'number' having count(*)>1) then raise exception 'رقم قيد مكرر'; end if;
 n:=0;
 for entry in select value from jsonb_array_elements(new_data->'entries') order by (value->>'number')::integer loop
  n:=n+1;
  if coalesce(entry->>'number','') !~ '^[1-9][0-9]*$' or coalesce(entry->>'description','')='' or coalesce(entry->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' or jsonb_typeof(entry->'lines') is distinct from 'array' or jsonb_array_length(entry->'lines')<2 then raise exception 'قيد غير مكتمل'; end if;
  perform (entry->>'date')::date;
  d:=0;c:=0;
  for line in select value from jsonb_array_elements(entry->'lines') loop
   if coalesce(line->>'debit','') !~ '^\d+$' or coalesce(line->>'credit','') !~ '^\d+$' then raise exception 'المبالغ يجب أن تكون هللات صحيحة'; end if;
   if ((line->>'debit')::numeric>0)=((line->>'credit')::numeric>0) then raise exception 'حدد طرفًا واحدًا لكل سطر'; end if;
   d:=d+(line->>'debit')::numeric;c:=c+(line->>'credit')::numeric;
   if not exists(select 1 from jsonb_array_elements(new_data->'accounts') a where a->>'id'=line->>'accountId') then raise exception 'حساب غير موجود'; end if;
   if exists(select 1 from jsonb_array_elements(new_data->'accounts') a where a->>'parentId'=line->>'accountId' or (a->>'id'=line->>'accountId' and (coalesce(a->>'parentId','')='' or a->>'isGroup'='true'))) then raise exception 'التسجيل على الحسابات الفرعية فقط'; end if;
   if coalesce(line->>'centerId','')<>'' and not exists(select 1 from jsonb_array_elements(new_data->'centers') a where a->>'id'=line->>'centerId') then raise exception 'مركز التكلفة غير موجود'; end if;
  end loop;
  if d<>c or d=0 then raise exception 'القيد غير متوازن'; end if;
 end loop;

 -- Drafts are stored separately and never contribute to posted reports.
 if new_data ? 'draftEntries' and jsonb_typeof(new_data->'draftEntries') is distinct from 'array' then raise exception 'قائمة المسودات غير صالحة'; end if;
 if exists(select 1 from jsonb_array_elements(coalesce(new_data->'draftEntries','[]'::jsonb)) x group by x->>'id' having count(*)>1) or exists(select 1 from jsonb_array_elements(new_data->'entries') p join jsonb_array_elements(coalesce(new_data->'draftEntries','[]'::jsonb)) draft_row on p->>'id'=draft_row->>'id') then raise exception 'معرف قيد مكرر'; end if;
 for entry in select value from jsonb_array_elements(coalesce(new_data->'draftEntries','[]'::jsonb)) loop
  if coalesce(entry->>'id','')='' or trim(coalesce(entry->>'description',''))='' or coalesce(entry->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' or jsonb_typeof(entry->'lines') is distinct from 'array' then raise exception 'بيانات المسودة غير مكتملة'; end if;
  perform (entry->>'date')::date;
  for line in select value from jsonb_array_elements(entry->'lines') loop
   if coalesce(line->>'debit','') !~ '^\d+$' or coalesce(line->>'credit','') !~ '^\d+$' or ((line->>'debit')::numeric>0 and (line->>'credit')::numeric>0) then raise exception 'مبالغ المسودة غير صالحة'; end if;
   if coalesce(line->>'accountId','')<>'' and not exists(select 1 from jsonb_array_elements(new_data->'accounts') a where a->>'id'=line->>'accountId' and coalesce(a->>'parentId','')<>'' and coalesce(a->>'isGroup','false')<>'true' and not exists(select 1 from jsonb_array_elements(new_data->'accounts') child_row where child_row->>'parentId'=a->>'id')) then raise exception 'اختر آخر حساب فرعي فقط للمسودة'; end if;
   if coalesce(line->>'centerId','')<>'' and not exists(select 1 from jsonb_array_elements(new_data->'centers') center_row where center_row->>'id'=line->>'centerId') then raise exception 'مركز تكلفة المسودة غير موجود'; end if;
  end loop;
 end loop;

 -- Preserve posted journal numbers when saving a balanced revision in place.
 if exists (select 1 from jsonb_array_elements(current_data->'entries') previous
   join jsonb_array_elements(new_data->'entries') revised on revised->>'id'=previous->>'id'
   where revised->'number' is distinct from previous->'number') then
   raise exception 'لا يمكن تغيير رقم قيد مرحّل';
 end if;
 -- Keep classifications stable for posted accounts.
 if exists(select 1 from jsonb_array_elements(current_data->'accounts') old join jsonb_array_elements(new_data->'accounts') fresh on old->>'id'=fresh->>'id' where old->>'type'<>fresh->>'type' and exists(select 1 from jsonb_array_elements(current_data->'entries') e cross join lateral jsonb_array_elements(e->'lines') l where l->>'accountId'=old->>'id')) then raise exception 'لا يمكن تغيير تصنيف حساب مرتبط بقيود'; end if;
 perform set_config('ghaith.validated','yes',true);
 new_data:=jsonb_set(new_data,'{journalWorkflowVersion}','2'::jsonb,true);
 update public.accounting_state set data=new_data,version=version+1,updated_at=now() where id=1 returning version into current_version;
 return current_version;
end;$$;
create or replace function public.log_accounting_change() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $$
declare r record; actor_email_value text; actor_name_value text; actor_role_value text;
 action_value text; number_value text; count_events integer:=0;
begin
 select u.email,coalesce(nullif(m.display_name,''),u.email),m.role
 into actor_email_value,actor_name_value,actor_role_value
 from auth.users u left join public.accounting_members m on m.user_id=u.id where u.id=auth.uid();
 for r in
  with previous as (
   select e->>'id' id,e,'posted' status from jsonb_array_elements(coalesce(old.data->'entries','[]')) e
   union all select e->>'id',e,'draft' from jsonb_array_elements(coalesce(old.data->'draftEntries','[]')) e
  ), next_entries as (
   select e->>'id' id,e,'posted' status from jsonb_array_elements(coalesce(new.data->'entries','[]')) e
   union all select e->>'id',e,'draft' from jsonb_array_elements(coalesce(new.data->'draftEntries','[]')) e
  )
  select coalesce(n.id,p.id) id,p.e old_entry,n.e new_entry,p.status old_status,n.status new_status
  from previous p full join next_entries n on n.id=p.id
  where p.e is distinct from n.e or p.status is distinct from n.status
  or old.data->'entryDocuments'->coalesce(n.id,p.id) is distinct from new.data->'entryDocuments'->coalesce(n.id,p.id)
 loop
  action_value:=case
   when r.old_entry is null then case when r.new_status='draft' then 'إنشاء مسودة' else 'إضافة وترحيل قيد' end
   when r.new_entry is null then case when r.old_status='draft' then 'حذف مسودة' else 'حذف قيد' end
   when r.old_status<>r.new_status then case when r.new_status='draft' then 'تحويل إلى مسودة' else 'ترحيل القيد' end
   when r.new_status='draft' then 'تعديل مسودة'
   when (r.new_entry - 'documentLinks' - 'attachments') is distinct from (r.old_entry - 'documentLinks' - 'attachments') then 'تعديل قيد مرحّل'
   else 'تحديث مستندات القيد' end;
  number_value:=case when coalesce(r.new_status,r.old_status)='draft' then 'D-'||coalesce(r.new_entry->>'draftNumber',r.old_entry->>'draftNumber','؟') else '#'||coalesce(r.new_entry->>'number',r.old_entry->>'number','؟') end;
  insert into public.accounting_audit(actor,actor_email,actor_name,actor_role,entry_id,entry_number,action,description)
  values(auth.uid(),actor_email_value,actor_name_value,actor_role_value,r.id,number_value,action_value,
   action_value||' '||number_value||' — '||left(coalesce(r.new_entry->>'description',r.old_entry->>'description',''),500));
  count_events:=count_events+1;
 end loop;
 if count_events=0 or new.data->'accounts' is distinct from old.data->'accounts' or new.data->'centers' is distinct from old.data->'centers' or new.data->'restoreToken' is distinct from old.data->'restoreToken' then
  action_value:=case
   when new.data->'restoreToken' is distinct from old.data->'restoreToken' then 'استرجاع نسخة احتياطية'
   when new.data->'accounts' is distinct from old.data->'accounts' then 'تحديث شجرة الحسابات'
   when new.data->'centers' is distinct from old.data->'centers' then 'تحديث مراكز التكلفة'
   when new.data->'journalTemplates' is distinct from old.data->'journalTemplates' then 'تحديث القوالب'
   when new.data->'financeAccounts' is distinct from old.data->'financeAccounts' then 'تحديث الحسابات المالية'
   else 'تحديث البيانات المحاسبية' end;
  insert into public.accounting_audit(actor,actor_email,actor_name,actor_role,action,description)
  values(auth.uid(),actor_email_value,actor_name_value,actor_role_value,action_value,action_value);
 end if;
 return new;
end $$;
commit;
