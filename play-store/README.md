# Preparação Android / Google Play

**Status:** projeto-fonte e materiais da ficha preparados; o app ainda não foi criado no Play Console, não há AAB assinado e nada foi publicado.

## Implementação incluída

O wrapper Android usa Capacitor 8.6.2 e empacota localmente os arquivos web da raiz do repositório. O projeto foi configurado para `compileSdkVersion 36` e `targetSdkVersion 36`, exigido pelo Google Play para novos apps móveis desde 31/08/2026; Capacitor 8.x dá suporte a API 36 e a versão mínima Android definida é API 24. A versão inicial do app está em `versionName 1.0.0` e `versionCode 1`. O conteúdo principal roda sem conta, sem anúncios, sem analytics e sem serviço remoto.

O `appId` técnico proposto é `com.ivan419419.rotadosabercnh`. É um candidato: confirmar antes de criar o app no Play Console, pois o nome de pacote não pode ser trocado/reutilizado depois do primeiro envio. A política de privacidade está em `../privacidade.html`; o rascunho da ficha e Data safety está em `store-listing.md`. Ícone, feature graphic, capturas e arte-fonte ficam em `assets/`.

## Build local

No diretório `play-store/`:

```sh
npm ci
npm run android:add   # somente na primeira criação da plataforma Android
npm run sync          # copia o site e sincroniza o projeto Android
```

Depois, abra `android/` no Android Studio, instale o SDK Android 36, teste em dispositivos e gere um Android App Bundle (`.aab`) assinado para o canal de teste. Configure uma chave de upload própria ou use Play App Signing quando iniciar o fluxo oficial. Não compartilhe nem comite keystores ou senhas.

## Antes de enviar ao Play Console

1. Confirmar o ID de pacote, o e-mail público de suporte e o público-alvo.
2. Criar/validar a conta de desenvolvedor e então criar a ficha, sem publicar até aprovação explícita.
3. Conferir a política de privacidade e Data safety contra o AAB final e os SDKs incluídos.
4. Preencher classificação indicativa, anúncios, público-alvo e declarações de conteúdo no Console.
5. Se a conta for pessoal e tiver sido criada após 13/11/2023, concluir teste fechado com pelo menos 12 testadores continuamente inscritos por 14 dias antes de solicitar acesso à produção.
6. Enviar o AAB para revisão somente depois de testar a versão release e reunir os materiais finais.

## Requisitos oficiais consultados

- [Nível de API alvo do Google Play](https://support.google.com/googleplay/android-developer/answer/11926878?hl=pt-BR)
- [Criar e configurar um app](https://support.google.com/googleplay/android-developer/answer/9859152?hl=pt-BR)
- [Preparar app para revisão e política de privacidade](https://support.google.com/googleplay/android-developer/answer/9859455?hl=pt-BR)
- [Política de dados do usuário e Data safety](https://support.google.com/googleplay/android-developer/answer/10144311?hl=pt-BR)
- [Teste exigido para novas contas pessoais](https://support.google.com/googleplay/android-developer/answer/14151465?hl=pt-BR)
- [Capacitor: target SDK](https://capacitorjs.com/docs/android/setting-target-sdk)
- [Pré-visualizações e imagens da ficha](https://support.google.com/googleplay/android-developer/answer/9866151?hl=pt-BR)
