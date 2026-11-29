// =====================================================================
//  Configuração do Portal de Obra
//  Enquanto SUPABASE_URL / SUPABASE_ANON_KEY estiverem vazios, o portal
//  funciona em MODO DEMONSTRAÇÃO (dados fictícios guardados no browser).
// =====================================================================
window.OBRA_CONFIG = {
  EMPRESA_NOME: 'A Sua Construtora',
  EMPRESA_LOGO: '',            // ex.: 'img/logo.png' (opcional)
  COR_PRINCIPAL: '#1f6f5c',    // cor da marca

  // Supabase > Project Settings > API
  // A "anon key" é pública por natureza: a segurança vem das regras RLS
  // definidas em supabase/schema.sql. NUNCA coloque aqui a "service_role" key.
  SUPABASE_URL: 'https://iwpcjobxlsnwkqrlomyr.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml3cGNqb2J4bHNud2txcmxvbXlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzAzMjQsImV4cCI6MjExMTU0NjMyNH0.7IfCpEpZZxxED8K7yc27C6RORjeHw5DTqkKkk22oC5s',
};
