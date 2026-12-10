-- Migration 004 (v2): integridade, segurança e performance
-- Segura para rodar mais de uma vez. Execute no SQL Editor do Supabase.

-- 1) Índice composto para a listagem do dashboard (filtra por usuário, ordena por data)
CREATE INDEX IF NOT EXISTS idx_maintenance_reports_user_date
  ON maintenance_reports (user_id, date DESC, created_at DESC);

-- 2) Número de relatório único por usuário (evita duplicidade em criação simultânea).
--    Só é criado se ainda não houver duplicatas; caso haja, o NOTICE lista o que corrigir.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM maintenance_reports
    WHERE report_number IS NOT NULL
    GROUP BY user_id, report_number HAVING COUNT(*) > 1
  ) THEN
    RAISE NOTICE 'Existem report_number duplicados por usuário. Corrija-os e rode esta migration novamente para criar o índice único.';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS uq_maintenance_reports_user_report_number
      ON maintenance_reports (user_id, report_number)
      WHERE report_number IS NOT NULL;
  END IF;
END $$;

-- 3) Limites de tamanho em campos de texto livre (defesa contra payloads abusivos)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_observations_len') THEN
    ALTER TABLE maintenance_reports
      ADD CONSTRAINT chk_observations_len CHECK (observations IS NULL OR char_length(observations) <= 10000) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_line_items_is_array') THEN
    ALTER TABLE maintenance_reports
      ADD CONSTRAINT chk_line_items_is_array CHECK (jsonb_typeof(line_items) = 'array' AND jsonb_array_length(line_items) <= 200) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_parts_description_len') THEN
    ALTER TABLE maintenance_report_parts
      ADD CONSTRAINT chk_parts_description_len CHECK (description IS NULL OR char_length(description) <= 2000) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_parts_quantity_non_negative') THEN
    ALTER TABLE maintenance_report_parts
      ADD CONSTRAINT chk_parts_quantity_non_negative CHECK (quantity IS NULL OR quantity >= 0) NOT VALID;
  END IF;
END $$;

-- 4) user_id e created_at não podem ser alterados depois de criados
CREATE OR REPLACE FUNCTION protect_report_immutable_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.user_id := OLD.user_id;
  NEW.created_at := OLD.created_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_maintenance_reports_immutable ON maintenance_reports;
CREATE TRIGGER protect_maintenance_reports_immutable
  BEFORE UPDATE ON maintenance_reports
  FOR EACH ROW
  EXECUTE FUNCTION protect_report_immutable_columns();

-- 5) search_path fixo na função de updated_at (recomendação do Supabase Advisor)
ALTER FUNCTION update_updated_at_column() SET search_path = public;

-- 6) Políticas RLS otimizadas: (select auth.uid()) é avaliado uma vez por query,
--    não uma vez por linha. Mesmo comportamento, bem mais rápido em tabelas grandes.
DROP POLICY IF EXISTS "Users can view their own reports" ON maintenance_reports;
DROP POLICY IF EXISTS "Users can create reports" ON maintenance_reports;
DROP POLICY IF EXISTS "Users can update their own reports" ON maintenance_reports;
DROP POLICY IF EXISTS "Users can delete their own reports" ON maintenance_reports;

CREATE POLICY "Users can view their own reports" ON maintenance_reports
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can create reports" ON maintenance_reports
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can update their own reports" ON maintenance_reports
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can delete their own reports" ON maintenance_reports
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can manage parts of their own reports" ON maintenance_report_parts;
CREATE POLICY "Users can manage parts of their own reports" ON maintenance_report_parts
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM maintenance_reports r WHERE r.id = report_id AND r.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM maintenance_reports r WHERE r.id = report_id AND r.user_id = (SELECT auth.uid())));
