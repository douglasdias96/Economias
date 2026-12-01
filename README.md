# Meu Financeiro

Controle financeiro pessoal com lançamentos presentes e futuros (React + Vite + Supabase), instalável no celular como PWA.

## 1. Banco (Supabase)
1. Crie um projeto em https://supabase.com
2. SQL Editor → cole e execute `supabase/schema.sql` (tabelas, RLS e categorias padrão)
3. Settings → API: copie **Project URL** e **anon key**
4. Authentication → crie seu usuário. Depois, em Sign In / Providers, desative novos cadastros se for só para você.
   (Crie a conta **depois** de rodar o SQL, para ganhar as categorias padrão.)

## 2. Rodar local
```bash
cp .env.example .env     # preencha URL e anon key
npm install
npm run dev              # abre também na rede: http://SEU-IP:5173 (celular no mesmo Wi-Fi)
```

## 3. Acessar de qualquer lugar (celular)
1. Suba para o GitHub (o `.env` já está no `.gitignore`)
2. Vercel → Import Project → em Environment Variables adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`
3. Abra a URL no celular → menu do navegador → "Adicionar à tela inicial"
4. No Supabase, em Authentication → URL Configuration, coloque a URL da Vercel em Site URL

## Como funciona
- Cada lançamento tem **vencimento** e **status** (pago/pendente). Pendente com data futura = previsão.
- **Saldo hoje** = saldo inicial das contas + tudo que já foi pago/recebido.
- **Saldo previsto** = saldo inicial + tudo (pago ou não) até o fim do mês selecionado.
- Lançamentos podem ser **mensais (12 meses)** ou **parcelados**.
