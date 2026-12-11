-- Sessões emitidas antes desta data deixam de valer (usado na redefinição de senha).
ALTER TABLE "app_user" ADD COLUMN "tokens_valid_after" TIMESTAMP(3);
