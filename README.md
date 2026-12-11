# Wrapper Android do Rota do Saber CNH

Este é o projeto Capacitor/Gradle do app. Os arquivos web de origem ficam em `../site/`. O build copia a página, `auth.js`, questões, política de privacidade, manifesto e ícone para `dist/`, e gera `dist/supabase-config.json` a partir da configuração local.

## Login e progresso

O app usa o mesmo código `site/auth.js` do site: autenticação por e-mail/senha, sessão persistente, leitura de `progresso_transito` e gravação do último resultado por módulo. No site, a configuração vem de `/api/supabase-config`; no Capacitor, o build lê `play-store/.env.local` e grava um JSON com o mesmo formato, usando o helper comum em `../shared/supabase-config.cjs`.

A configuração local usa somente URL e chave publicável. Essa chave é intencionalmente visível ao cliente; não coloque `service_role` ou outra chave secreta no pacote. O app precisa de internet para autenticar e sincronizar.

## Gerar o bundle

Na pasta `play-store/`:

```sh
npm ci
npm run sync
cd android
./gradlew bundleRelease
```

`npm run sync` monta os arquivos web e sincroniza o projeto Android, mas não gera APK/AAB. O comando Gradle seguinte gera o AAB. O projeto usa Capacitor 8.6.2, Android Gradle Plugin 8.13.0, Gradle 8.14.3, API 36 e API mínima 24. É necessário JDK 17 ou superior e um Android SDK compatível. Leia o README na raiz do pacote para as limitações do Termux e instruções de segurança.

O `appId` técnico é `com.ivan419419.rotadosabercnh`. Nenhum keystore acompanha o pacote. Não publique na Play Store sem a autorização necessária.
