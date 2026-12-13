ALTER TABLE public.messages ADD COLUMN audio_path text, ADD COLUMN audio_seconds integer;
ALTER TABLE public.chat_messages ADD COLUMN audio_path text, ADD COLUMN audio_seconds integer;
CREATE POLICY "Members upload own voice notes" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'voice-notes' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Members delete own voice notes" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'voice-notes' AND (storage.foldername(name))[1] = auth.uid()::text);