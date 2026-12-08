# Bacci Eventos

App Android e iOS para administrar os eventos da igreja e as lanchonetes de cada evento.

Feito com **React Native (Expo SDK 58 + Expo Router)** e **Firebase (Authentication + Firestore)**, usando só planos gratuitos.

## Funcionalidades

- **Login com Google**, com lista de e-mails liberados (só quem está na lista usa o app).
- **Eventos**: nome, descrição, foto, data de início, data de fim e **expediente** (dias e horários de funcionamento; o botão "Preencher período" cria um dia para cada data do evento).
- **Lanchonetes**: nome, descrição, evento vinculado e produtos vinculados.
- **Produtos**: nome, descrição e preço.
- **PDV**: escolhe a lanchonete, toca nos produtos, escolhe a forma de pagamento (dinheiro, Pix ou cartão), calcula o troco e registra a venda. Mostra as últimas vendas e permite cancelar.
- **Relatórios**: por lanchonete (ou todas) e por período (hoje, 7 dias, mês, período do evento, tudo ou datas escolhidas). Mostra faturamento, nº de vendas, ticket médio, itens vendidos, totais por forma de pagamento, por produto e por dia, e permite compartilhar o resumo (WhatsApp etc.).
- Tela **Conta** (ícone 👤): sair e liberar/remover e-mails com acesso.

## Por que as fotos ficam no Firestore

Projetos novos do Firebase só conseguem criar bucket no **Cloud Storage** no plano pago (Blaze). Para continuar 100% no plano gratuito (Spark), a foto do evento é reduzida para no máximo 800 px de largura, comprimida em JPEG (normalmente 50 a 120 KB) e salva dentro do próprio documento do evento, como texto base64. O limite de um documento do Firestore é 1 MB, então sobra bastante espaço.

Com poucos eventos isso cabe com folga na cota gratuita (1 GB armazenado e 10 GB/mês de download). Se um dia o volume crescer muito, dá para trocar só o arquivo `src/lib/image.ts` para enviar a foto ao Cloudinary (plano gratuito) e guardar apenas a URL.

## Configuração (uma vez só)

### 1. Firebase

1. Crie um projeto em <https://console.firebase.google.com> (plano Spark, gratuito).
2. **Authentication > Método de login**: ative o **Google**.
3. **Firestore Database**: crie o banco (modo produção, região `southamerica-east1`).
4. **Firestore > Regras**: cole o conteúdo de [`firestore.rules`](firestore.rules) e publique (ou rode `npx firebase-tools deploy --only firestore:rules`).
5. **Configurações do projeto > Seus apps**:
   - Adicione um app **Web** e copie os valores do `firebaseConfig`.
   - Adicione um app **Android** com o pacote `com.bacci.eventos` e a **impressão digital SHA-1** da chave que assina o app (veja abaixo). Sem a SHA-1 o login Google falha no Android com `DEVELOPER_ERROR`.
   - Adicione um app **iOS** com o bundle ID `com.bacci.eventos`. Baixe o `GoogleService-Info.plist` só para copiar dois valores: `CLIENT_ID` e `REVERSED_CLIENT_ID`.
6. **Libere o primeiro acesso**: em **Firestore > Iniciar coleção**, crie a coleção `allowlist` com um documento cujo **ID é o seu e-mail Google em minúsculas** (ex.: `voce@gmail.com`) e qualquer campo (ex.: `admin: true`). Depois disso você libera as outras pessoas pelo próprio app, na tela Conta.

### 2. Variáveis de ambiente

Copie `.env.example` para `.env` e preencha:

| Variável | De onde vem |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_*` | `firebaseConfig` do app Web |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Authentication > Google > "Configuração do SDK da Web" > ID do cliente da Web |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | `CLIENT_ID` do `GoogleService-Info.plist` |
| `GOOGLE_IOS_URL_SCHEME` | `REVERSED_CLIENT_ID` do `GoogleService-Info.plist` |

Para builds no EAS, cadastre as mesmas variáveis com `npx eas-cli@latest env:create` (o `.env` não é enviado, pois está no `.gitignore`).

### 3. Rodar no celular

O login Google usa código nativo, então o app **não roda no Expo Go**: é preciso um *development build*.

```bash
npm install

# Opção A: build na nuvem com EAS (plano gratuito), funciona para Android e iOS
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android
# instale o APK gerado no celular e depois:
npm start

# Opção B: build local (precisa do Android Studio / Xcode)
npm run android
npm run ios
```

**SHA-1 do Android**: no build com EAS, rode `npx eas-cli@latest credentials` e copie a SHA-1 da keystore. No build local de debug, rode `cd android && ./gradlew signingReport`. Cadastre a SHA-1 no app Android do Firebase (pode cadastrar várias).

Para gerar um APK para distribuir entre os voluntários: `npx eas-cli@latest build --profile preview --platform android`.

## Estrutura

```
src/
  app/                  telas (Expo Router)
    (tabs)/             Eventos, Lanchonetes, Produtos, PDV, Relatórios
    event/[id].tsx      cadastro/edição de evento ("new" = novo)
    snackbar/[id].tsx   cadastro/edição de lanchonete
    product/[id].tsx    cadastro/edição de produto
    account.tsx         conta e lista de acesso
    login.tsx, unauthorized.tsx
  components/           componentes visuais e tema
  lib/
    firebase.ts         inicialização do Firebase
    auth.tsx            login Google + checagem da lista de acesso
    data.ts             leitura/escrita no Firestore
    reports.ts          cálculo dos relatórios
    image.ts            seleção e compressão da foto
firestore.rules         regras de segurança
```

## Modelo de dados (Firestore)

| Coleção | Campos |
| --- | --- |
| `events` | `name`, `description`, `photo` (data URI JPEG ou `null`), `startDate`, `endDate`, `schedule[]` (`date`, `opensAt`, `closesAt`) |
| `snackBars` | `name`, `description`, `eventId`, `productIds[]` |
| `products` | `name`, `description`, `priceCents` (preço em centavos) |
| `sales` | `snackBarId`, `eventId`, `items[]` (`productId`, `name`, `unitPriceCents`, `quantity`), `totalCents`, `paymentMethod`, `createdAt`, `createdBy`, `createdByName` |
| `allowlist` | documento com ID = e-mail liberado |

As vendas guardam nome e preço dos itens no momento da venda, então os relatórios não mudam se um produto for editado ou excluído depois.

## Comandos úteis

```bash
npm run typecheck   # checagem de tipos
npx expo-doctor     # diagnóstico do projeto
```
