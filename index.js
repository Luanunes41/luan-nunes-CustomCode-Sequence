const axios = require("axios");

exports.main = async (event, callback) => {
    const token = process.env.HUBSPOT_ACCESS_TOKEN;
    const sequenceId = event.inputFields["sequenceId"] || "xxxxxxxx";

    // Em workflow de Negócio, esse é o ID do negócio inscrito
    const dealId = event.object?.objectId?.toString();

    if (!token) {
        return callback({
            outputFields: {
                success: false,
                message: "Secret 'sequence' não configurado."
            }
        });
    }

    if (!dealId) {
        return callback({
            outputFields: {
                success: false,
                message: "dealId não recebido pelo evento."
            }
        });
    }

    const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
    };

    try {
        // 1) Busca contatos associados ao negócio
        const assocRes = await axios.get(
            `https://api.hubapi.com/crm/v4/objects/deal/${dealId}/associations/contact`,
            { headers }
        );

        const associatedContacts = assocRes.data?.results || [];
        if (!associatedContacts.length) {
            return callback({
                outputFields: {
                    success: false,
                    dealId,
                    message: "Negócio sem contato associado."
                }
            });
        }

        // pega o primeiro contato associado
        const contactId = String(associatedContacts[0].toObjectId || associatedContacts[0].id || "");

        if (!contactId) {
            return callback({
                outputFields: {
                    success: false,
                    dealId,
                    message: "Não foi possível identificar o contactId associado."
                }
            });
        }

        // 2) Busca owner do contato
        const contactRes = await axios.get(
            `https://api.hubapi.com/crm/v3/objects/contacts/${contactId}?properties=hubspot_owner_id`,
            { headers }
        );

        const ownerId = contactRes.data?.properties?.hubspot_owner_id;

        if (!ownerId) {
            return callback({
                outputFields: {
                    success: false,
                    dealId,
                    contactId,
                    message: "Contato sem proprietário definido."
                }
            });
        }

        // 3) Busca userId e email do owner
        const ownerRes = await axios.get(
            `https://api.hubapi.com/crm/v3/owners/${ownerId}`,
            { headers }
        );

        const userId = ownerRes.data?.userId;
        const senderEmail = ownerRes.data?.email;

        if (!userId) {
            return callback({
                outputFields: {
                    success: false,
                    dealId,
                    contactId,
                    ownerId: String(ownerId),
                    message: "Owner sem userId."
                }
            });
        }

        if (!senderEmail) {
            return callback({
                outputFields: {
                    success: false,
                    dealId,
                    contactId,
                    ownerId: String(ownerId),
                    message: "Owner sem email."
                }
            });
        }

        // 4) Verifica se já está em sequence
        try {
            const statusRes = await axios.get(
                `https://api.hubapi.com/automation/v4/sequences/enrollments/contact/${contactId}`,
                { headers }
            );

            if (statusRes?.data?.id) {
                return callback({
                    outputFields: {
                        success: true,
                        alreadyEnrolled: true,
                        currentEnrollmentId: String(statusRes.data.id || ""),
                        currentSequenceId: String(statusRes.data.sequenceId || ""),
                        dealId,
                        contactId,
                        ownerId: String(ownerId),
                        userId: String(userId),
                        senderEmail,
                        message: "Contato já está inscrito em uma sequence."
                    }
                });
            }
        } catch (e) {
            // segue se não houver enrollment ativo
        }

        // 5) Inscreve na sequence
        const enrollRes = await axios.post(
            `https://api.hubapi.com/automation/v4/sequences/enrollments?userId=${encodeURIComponent(userId)}`,
            {
                contactId: String(contactId),
                senderEmail: String(senderEmail),
                sequenceId: String(sequenceId)
            },
            { headers }
        );

        return callback({
            outputFields: {
                success: true,
                alreadyEnrolled: false,
                enrollmentId: String(enrollRes.data?.id || ""),
                dealId,
                contactId,
                ownerId: String(ownerId),
                userId: String(userId),
                senderEmail,
                sequenceId: String(sequenceId),
                message: "Contato inscrito com sucesso."
            }
        });
    } catch (error) {
        return callback({
            outputFields: {
                success: false,
                status: String(error.response?.status || ""),
                message: JSON.stringify(error.response?.data || error.message)
            }
        });
    }
};