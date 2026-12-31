const axios = require('axios');

const ID = /^\d{1,20}$/;

exports.main = async (event, callback) => {
  // Todas as saídas têm sempre os mesmos campos, para o workflow ramificar por "resultado".
  const saida = {
    resultado: '', // inscrito | ja_inscrito | ignorado | erro
    success: false,
    alreadyEnrolled: false,
    message: '',
    dealId: '',
    contactId: '',
    ownerId: '',
    userId: '',
    sequenceId: '',
    enrollmentId: '',
    currentEnrollmentId: '',
    currentSequenceId: '',
  };
  const sair = (resultado, message, extra = {}) =>
    callback({
      outputFields: {
        ...saida,
        ...extra,
        resultado,
        message,
        success: resultado === 'inscrito' || resultado === 'ja_inscrito',
        alreadyEnrolled: resultado === 'ja_inscrito',
      },
    });

  const token = process.env.HUBSPOT_ACCESS_TOKEN;
  if (!token) return sair('erro', 'Secret HUBSPOT_ACCESS_TOKEN não configurado');

  saida.sequenceId = String(event.inputFields?.sequenceId ?? '').trim();
  if (!ID.test(saida.sequenceId)) return sair('erro', 'Entrada sequenceId ausente ou inválida');

  saida.dealId = String(event.object?.objectId ?? '');
  if (!ID.test(saida.dealId)) return sair('erro', 'Negócio não identificado');

  // São até 5 chamadas: 5 x 3,5s cabem no limite de 20s da ação.
  const api = axios.create({
    baseURL: 'https://api.hubapi.com',
    timeout: 3500,
    headers: { Authorization: `Bearer ${token}` },
  });

  let etapa = 'buscar contato do negócio';
  try {
    const { data: associacoes } = await api.get(
      `/crm/v4/objects/deal/${saida.dealId}/associations/contact`
    );
    // Regra atual: usa o primeiro contato associado.
    saida.contactId = String(associacoes.results?.[0]?.toObjectId ?? '');
    if (!saida.contactId) return sair('ignorado', 'Negócio sem contato associado');

    etapa = 'buscar proprietário do contato';
    const { data: contato } = await api.get(`/crm/v3/objects/contacts/${saida.contactId}`, {
      params: { properties: 'hubspot_owner_id' },
    });
    saida.ownerId = String(contato.properties?.hubspot_owner_id ?? '');
    if (!saida.ownerId) return sair('ignorado', 'Contato sem proprietário');

    etapa = 'buscar dados do proprietário';
    const { data: owner } = await api.get(`/crm/v3/owners/${saida.ownerId}`);
    saida.userId = String(owner.userId ?? '');
    if (!saida.userId || !owner.email) {
      return sair('ignorado', 'Proprietário sem usuário ou e-mail');
    }

    // Só o 404 significa "não inscrito". Qualquer outra falha interrompe,
    // para nunca inscrever sem ter certeza.
    etapa = 'verificar inscrição atual';
    const { data: atual } = await api
      .get(`/automation/v4/sequences/enrollments/contact/${saida.contactId}`)
      .catch((err) => {
        if (err.response?.status === 404) return { data: null };
        throw err;
      });
    if (atual?.id) {
      return sair('ja_inscrito', 'Contato já está inscrito em uma sequence', {
        currentEnrollmentId: String(atual.id),
        currentSequenceId: String(atual.sequenceId ?? ''),
      });
    }

    etapa = 'inscrever na sequence';
    const { data: inscricao } = await api.post(
      '/automation/v4/sequences/enrollments',
      { contactId: saida.contactId, senderEmail: owner.email, sequenceId: saida.sequenceId },
      { params: { userId: saida.userId } }
    );
    return sair('inscrito', 'Contato inscrito com sucesso', {
      enrollmentId: String(inscricao?.id ?? ''),
    });
  } catch (err) {
    const status = err.response?.status;
    console.error('Falha no custom code', {
      dealId: saida.dealId,
      etapa,
      status: status ?? 'sem resposta',
    });
    // Erro temporário: relança o erro original para o HubSpot tentar de novo.
    if (status === 429 || status >= 500) throw err;
    return sair('erro', `Falha ao ${etapa} (${status ?? 'sem resposta'})`);
  }
};
