# HubSpot Custom Code - Deal to Sequence Enrollment

Custom code action para HubSpot que:

1. recebe um negócio inscrito no workflow
2. busca o primeiro contato associado ao negócio
3. identifica o owner do contato
4. resolve o `userId` e `senderEmail` do owner
5. verifica se o contato já está inscrito em alguma sequence
6. inscreve o contato em uma sequence, se ainda não estiver

## Requisitos

- HubSpot Workflow com ação de Custom Code
- Secret configurado no workflow:
  - `HUBSPOT_ACCESS_TOKEN` = token de app privado / access token
- Seat compatível para uso de Sequences API
- E-mail do remetente conectado no HubSpot

## Inputs esperados

- `sequenceId` (obrigatório, só números)
  - sem ele, a ação para com `resultado = erro` e não inscreve ninguém

## Objeto esperado

- Workflow baseado em **Negócio (Deal)**

## Saídas

Todas as saídas vêm preenchidas em todos os casos. O que não se aplica vem vazio.

- `resultado`: use este campo para ramificar o workflow
  - `inscrito`: contato inscrito agora
  - `ja_inscrito`: já estava em uma sequence
  - `ignorado`: falta contato, proprietário, usuário ou e-mail
  - `erro`: falha que precisa de atenção, explicada em `message`
- `message`
- `success`
- `alreadyEnrolled`
- `enrollmentId`
- `currentEnrollmentId`
- `currentSequenceId`
- `sequenceId`
- `dealId`
- `contactId`
- `ownerId`
- `userId`

As saídas antigas `senderEmail` e `status` foram removidas. Se algum passo do workflow usa uma delas, ajuste antes de trocar o código.

## Como funciona

O script usa o `objectId` do negócio inscrito no workflow, localiza o contato associado, identifica o proprietário do contato e usa esse contexto para inscrever o contato em uma sequence via API.

## Observações

- O código considera apenas o **primeiro contato associado**
- Se o contato já estiver em sequence, não faz nova inscrição
- O secret não deve ser commitado no repositório
- O `senderEmail` precisa estar conectado à conta HubSpot

## Falhas e novas tentativas

- **429 e 5xx:** o erro é relançado para o HubSpot executar a ação de novo
- **Checagem de inscrição com falha:** a ação para, para nunca inscrever sem ter certeza. Só o 404 é tratado como "não inscrito"
- **Demais erros:** saem como `resultado = erro`, com a etapa e o código HTTP

## Testes

Testado em servidor local simulado. Falta validar em uma conta de teste do HubSpot:

- a resposta da API para um contato que nunca foi inscrito (o código espera 404)
- a resposta para um contato que já terminou uma sequence

Atenção: "Testar ação" no HubSpot executa de verdade e pode disparar a sequence. Use um contato com e-mail seu.

## Melhorias futuras

- suportar múltiplos contatos associados
- permitir seleção de contato principal
- migrar endpoints para a convenção date-based quando aplicável
