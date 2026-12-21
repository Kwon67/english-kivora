# Ligar o login com Google

O código já está pronto. O botão "Entrar com Google" pergunta ao Supabase se o Google está ligado: assim que as credenciais forem salvas lá, ele passa a funcionar em até um minuto, sem variável na Vercel e sem novo deploy.

Enquanto o Google estiver desligado, a produção mostra só o formulário de e-mail, e a prévia mostra o botão com um aviso.

## 1. Google Cloud (console.cloud.google.com/auth/overview)

1. Crie ou escolha um projeto e clique em **Get started**.
2. **App Information**: App name `Kivora English` e User support email.
3. **Audience**: `External`.
4. **Contact Information**: seu e-mail. Leia e aceite a política do Google.
5. **Branding**: Application home page `https://kivoraenglish.com.br`, privacy policy `https://kivoraenglish.com.br/privacy`, terms of service `https://kivoraenglish.com.br/terms`, Authorized domains `kivoraenglish.com.br` e `odnsaeyrvhbpjtqkvzff.supabase.co`.
6. **Data Access**: só `openid`, `.../auth/userinfo.email` e `.../auth/userinfo.profile`. O `openid` é adicionado à mão.
7. **Clients** > **Create client** > Application type `Web application`.
   - Authorized JavaScript origins: `https://kivoraenglish.com.br`
   - Authorized redirect URIs: `https://odnsaeyrvhbpjtqkvzff.supabase.co/auth/v1/callback`
8. Clique em **Create** e guarde o Client ID e o Client secret na hora. O Google só mostra o secret inteiro uma vez.
9. **Audience** > **Publish app**, para sair do modo de teste.

## 2. Supabase

1. **Authentication** > **URL Configuration** > **Redirect URLs**, adicione:
   - `https://kivoraenglish.com.br/auth/callback`
   - `https://*-kwon67s-projects.vercel.app/auth/callback` (para testar nas prévias)
2. **Authentication** > **Sign In / Providers** > **Google**: ligue, cole o Client ID e o Client secret e salve.

O secret fica só no Supabase. Ele não vai para o repositório, para a Vercel nem para mensagens.

## Nome que aparece na tela do Google

Até o Google verificar a marca, a tela dele mostra `odnsaeyrvhbpjtqkvzff.supabase.co` no lugar de Kivora English. O login funciona do mesmo jeito. Para trocar, peça a verificação em **Branding** (o domínio precisa estar confirmado no Search Console) ou use um domínio próprio no Supabase, que é um adicional pago.

## 3. Banco

`supabase/migrations/20261221203757_google_sign_in_usernames.sql` já está aplicada (21/12/2026). Quem chega pelo Google recebe o primeiro nome como usuário, com um sufixo curto se já existir. Antes, duas pessoas com o mesmo começo de e-mail (ana@gmail.com e ana@outlook.com) não conseguiam as duas criar conta.

## O que acontece com cada pessoa

- **Conta nova:** passa pela introdução e começa no A1, como no cadastro por e-mail.
- **Já tem conta com o mesmo e-mail:** o Supabase liga o Google à conta existente. A senha continua valendo.
- **Tem verificação em duas etapas:** continua precisando digitar o código.
- **Desiste ou dá erro no Google:** volta para o login com um aviso.
- **Abriu dentro do Instagram, Facebook ou TikTok:** o Google bloqueia esses navegadores, então o Kivora pede para abrir no Safari ou no Chrome.
