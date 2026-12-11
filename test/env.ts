// Variáveis de ambiente exclusivas dos testes de integração (banco de teste separado).
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5436/walletzmed_test?schema=public';
process.env.JWT_SECRET =
  'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres-0123456789';
process.env.BCRYPT_COST = '4';
process.env.CNPJ_LOOKUP_PROVIDER = 'none';
process.env.NODE_ENV = 'test';
