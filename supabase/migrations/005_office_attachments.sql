-- Add Office documents to the journal attachments bucket's existing allowlist.
update storage.buckets as bucket
set allowed_mime_types = array(
  select distinct mime
  from unnest(bucket.allowed_mime_types || array[
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]) as formats(mime)
  order by mime
)
where bucket.id = 'attachments' and bucket.allowed_mime_types is not null;
