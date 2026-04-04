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

- `sequenceId` (opcional)
  - se não informado, usa o valor default definido no código

## Objeto esperado

- Workflow baseado em **Negócio (Deal)**

## Saídas

- `success`
- `alreadyEnrolled`
- `enrollmentId`
- `currentEnrollmentId`
- `currentSequenceId`
- `dealId`
- `contactId`
- `ownerId`
- `userId`
- `senderEmail`
- `message`

## Como funciona

O script usa o `objectId` do negócio inscrito no workflow, localiza o contato associado, identifica o proprietário do contato e usa esse contexto para inscrever o contato em uma sequence via API.

## Observações

- O código considera apenas o **primeiro contato associado**
- Se o contato já estiver em sequence, não faz nova inscrição
- O secret não deve ser commitado no repositório
- O `senderEmail` precisa estar conectado à conta HubSpot

## Melhorias futuras

- suportar múltiplos contatos associados
- permitir seleção de contato principal
- adicionar logs mais estruturados
- migrar endpoints para a convenção date-based quando aplicável
