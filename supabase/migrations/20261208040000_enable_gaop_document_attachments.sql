alter table public.direct_message_media
  drop constraint if exists direct_message_media_expiry_rule;

alter table public.direct_message_media
  add constraint direct_message_media_expiry_rule
  check (
    (media_kind = 'audio' and delete_after is null and fallback_delete_at is null)
    or
    (media_kind in ('image','video','document') and delete_after is not null and fallback_delete_at is null)
  );

drop policy if exists "Conversation members upload own media metadata" on public.direct_message_media;
create policy "Conversation members upload own media metadata"
on public.direct_message_media
for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and play_count = 0
  and (
    (media_kind = 'audio' and delete_after is null and fallback_delete_at is null)
    or
    (media_kind in ('image','video','document') and delete_after is not null and fallback_delete_at is null)
  )
  and exists (
    select 1 from public.direct_conversations c
    where c.id = direct_message_media.conversation_id
      and ((select auth.uid()) = c.user_a or (select auth.uid()) = c.user_b)
  )
);
