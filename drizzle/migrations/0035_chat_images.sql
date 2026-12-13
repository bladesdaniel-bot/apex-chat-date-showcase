ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS image_path text;
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS image_path text;
CREATE POLICY "Members upload own chat images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Members delete own chat images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'chat-images' AND (storage.foldername(name))[1] = auth.uid()::text);