# Bacci Eventos

App Android e iOS para administrar os eventos da igreja e as lanchonetes de cada evento.

Feito com **React Native (Expo SDK 58 + Expo Router)** e **Firebase (Authentication + Firestore)** pelo SDK nativo [`@react-native-firebase`](https://rnfirebase.io), usando só planos gratuitos.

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

## Impressão de tickets (Bluetooth)

Ao finalizar uma venda no PDV, o app imprime **um ticket por unidade** (3 pastéis = 3 tickets), com o evento, a lanchonete, o produto, o preço, "Ticket 1 de 3", o código da venda e a data/hora.

- Funciona com impressoras térmicas **genéricas de 58 mm, Bluetooth, ESC/POS** (as mais comuns, ex.: "Mini Thermal Printer", PT-210, MTP-II, Goojprt). Acentos são removidos porque cada impressora usa uma tabela de caracteres diferente.
- **Só Android** por enquanto. No iPhone a Apple não deixa apps usarem Bluetooth "clássico"; só daria com impressoras BLE.
- A chave **Imprimir tickets** no topo do PDV liga/desliga a impressão **neste celular**; a impressora escolhida também fica salva no aparelho.
- Para usar: pareie a impressora nas configurações de Bluetooth do Android (senha costuma ser `0000` ou `1234`), ligue a chave no PDV, toque em **Escolher impressora** e depois em **Testar**.
- Se a impressão falhar, a venda continua registrada e o app oferece **Tentar de novo**. Em "Últimas vendas" há **Reimprimir**.
- **Dois caixas:** use uma impressora por celular. A impressora Bluetooth clássica aceita só uma conexão por vez.
- O código nativo está em `modules/bluetooth-printer` (módulo Expo local, Kotlin). Por ter código nativo, é preciso gerar um novo build (`eas build`) depois desta mudança.

## Configuração (uma vez só)

### 1. Firebase

1. Crie um projeto em <https://console.firebase.google.com> (plano Spark, gratuito).
2. **Authentication > Método de login**: ative o **Google**.
3. **Firestore Database**: crie o banco (modo produção, região `southamerica-east1`).
4. **Firestore > Regras**: cole o conteúdo de [`firestore.rules`](firestore.rules) e publique (ou rode `npx firebase-tools deploy --only firestore:rules`).
5. **Configurações do projeto > Seus apps**:
   - Adicione um app **Android** com o pacote `com.bacci.eventos` e a **impressão digital SHA-1** da chave que assina o app (veja abaixo). Sem a SHA-1 o login Google falha no Android com `DEVELOPER_ERROR`. Baixe o `google-services.json`.
   - Adicione um app **iOS** com o bundle ID `com.bacci.eventos` e baixe o `GoogleService-Info.plist`.
   - Coloque os dois arquivos na raiz do projeto. Eles não são segredo (quem protege os dados são as regras do Firestore) e ficam no repositório para o EAS conseguir fazer o build. **Baixe o `google-services.json` de novo sempre que adicionar uma SHA-1**, porque é ele que leva o ID do cliente usado no login Google.
6. **Libere o primeiro acesso**: em **Firestore > Iniciar coleção**, crie a coleção `allowlist` com um documento cujo **ID é o seu e-mail Google em minúsculas** (ex.: `voce@gmail.com`) e qualquer campo (ex.: `admin: true`). Depois disso você libera as outras pessoas pelo próprio app, na tela Conta.

### 2. Configuração do app

Não há `.env`: o SDK nativo lê tudo dos dois arquivos acima, e o app pega o "ID do cliente da Web" para o login Google direto do `google-services.json`.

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
    firebase.ts         acesso ao Firebase (SDK nativo)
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
