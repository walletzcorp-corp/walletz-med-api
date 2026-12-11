-- Modo do acesso de suporte: READ (consulta) ou WRITE (consulta + cadastros).
ALTER TABLE "support_access" ADD COLUMN "access_mode" TEXT NOT NULL DEFAULT 'READ';
