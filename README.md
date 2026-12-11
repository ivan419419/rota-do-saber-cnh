# Rota do Saber CNH — pacote para Termux

Este pacote é uma cópia de trabalho atualizada do site-fonte e do wrapper Android Capacitor. O ZIP original e o repositório de origem foram preservados; nada foi publicado, nenhum banco foi alterado e nenhum APK/AAB ou keystore foi gerado ou incluído.

## Pastas principais

- `site/`: páginas e fontes web, incluindo `auth.js`, manifesto e ícone.
- `play-store/`: projeto Capacitor/Gradle e materiais Android.
- `api/`: função de configuração usada pelo site hospedado.
- `shared/`: helper único que lê e valida as variáveis do Supabase tanto para a API do site quanto para a geração da configuração Android.

## Supabase, login e sincronização

O pacote está configurado para o projeto novo `https://dpnjwqivamycwkzivycw.supabase.co`. A configuração local está em `play-store/.env.local`, usando `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. A chave incluída é a chave **publicável** fornecida; ela é destinada ao cliente e pode ser extraída do app. Não existe nem deve ser adicionada uma chave `service_role` ou outra chave secreta.

A API do site e o build Android usam `shared/supabase-config.cjs`, que retorna o mesmo objeto `{ url, publishableKey }` e rejeita outro projeto ou chave não pública. O site continua consultando `/api/supabase-config`; o build Capacitor gera `dist/supabase-config.json` a partir das mesmas variáveis. A cópia Android inclui `site/auth.js`, portanto reaproveita o mesmo fluxo de login, sessão, leitura do progresso e gravação do último resultado por módulo. A configuração é a única parte que escolhe entre a API hospedada e o JSON local.

O app precisa de internet para autenticar e sincronizar. A chave publicável não substitui as políticas de acesso do Supabase (RLS). O comportamento de login real e a leitura/escrita no projeto hospedado ainda dependem da validação no aparelho com a conta do usuário; os testes feitos no pacote local não usam a senha da conta nem modificam o banco.

Se a chave publicável for rotacionada, atualize `play-store/.env.local` antes do build. Também é possível definir `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` no ambiente; variáveis do ambiente têm precedência sobre o arquivo local.

## Build Android

O projeto usa Capacitor 8.6.2, Gradle 8.14.3, Android Gradle Plugin 8.13.0, `compileSdk`/`targetSdk` 36 e `minSdk` 24. O AGP 8.13 requer no mínimo JDK 17; instale também Node.js compatível com Capacitor 8 e o Android SDK com a plataforma 36 e Android Build Tools (35.0.0 ou posterior). Configure `ANDROID_HOME`/`ANDROID_SDK_ROOT` para o SDK.

No Termux, a partir da pasta extraída:

```sh
cd play-store
npm ci
npm run sync
cd android
./gradlew bundleRelease
```

`npm run sync` copia os arquivos web e gera a configuração local. A tarefa Gradle cria o bundle em `play-store/android/app/build/outputs/bundle/release/`. A primeira execução baixa o Gradle e dependências e precisa de espaço e internet. O projeto não traz assinatura de release: mantenha keystore e senhas fora deste pacote e do repositório. Os comandos não publicam o app.

## Limitação importante do Termux

O Termux não é um ambiente de build listado no fluxo oficial de linha de comando do Android. Em um aparelho ARM64, a instalação e a execução de ferramentas nativas do Android SDK — em especial `aapt2` — podem falhar por incompatibilidade de arquitetura, mesmo que Node, Java e Gradle estejam instalados. Portanto, o build direto no Termux não é garantido; pode exigir SDK/ferramentas compatíveis instalados manualmente. Se ocorrer erro de arquitetura em ferramenta do SDK, use um computador Linux/Windows/macOS com Android SDK ou outro ambiente de build compatível.

## Fontes oficiais

- [Build Android pela linha de comando e assinatura de App Bundles](https://developer.android.com/build/building-cmdline)
- [Compatibilidade do Android Gradle Plugin 8.13](https://developer.android.com/build/releases/past-releases/agp-8-13-0-release-notes)
- [Ferramentas de linha de comando e pacotes do Android SDK](https://developer.android.com/tools)
