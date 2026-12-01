/**
 * ÉCLAT NAIL DESIGN - Notifications & Integrations
 * Gerencia notificações locais (Web Notifications API), mensagens WhatsApp e alertas de manutenção.
 * Apresentado exclusivamente como um App de Agendamento.
 */

class NotificationService {
  constructor() {
    this.hasSupport = 'Notification' in window;
    this.permission = this.hasSupport ? Notification.permission : 'unsupported';
  }

  async requestPermission() {
    if (!this.hasSupport) {
      this.showToast('Seu navegador não oferece suporte nativo a notificações web.', 'warning');
      return false;
    }

    try {
      const res = await Notification.requestPermission();
      this.permission = res;
      if (res === 'granted') {
        this.showToast('Notificações ativadas! Você receberá lembretes dos seus agendamentos no celular.', 'success');
        this.notify('Éclat - App de Agendamento', {
          body: 'Notificações ativadas! Cuidar de você é nossa prioridade ✨',
          icon: './assets/icons/icon.svg'
        });
        return true;
      } else if (res === 'denied') {
        this.showToast('Permissão de notificações recusada. Você pode ativá-la nas configurações do navegador.', 'info');
        return false;
      }
    } catch (err) {
      console.error('Erro ao pedir permissão de notificação:', err);
      return false;
    }
  }

  notify(title, options = {}) {
    if (this.hasSupport && this.permission === 'granted') {
      try {
        const notif = new Notification(title, {
          icon: options.icon || './assets/icons/icon.svg',
          badge: './assets/icons/icon.svg',
          vibrate: [200, 100, 200],
          ...options
        });
        return notif;
      } catch (e) {
        console.warn('Falha ao emitir notificação direta:', e);
      }
    }
    this.showToast(options.body || title, 'info');
  }

  showToast(message, type = 'info', duration = 4000) {
    let container = document.getElementById('eclat-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'eclat-toast-container';
      container.className = 'eclat-toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `eclat-toast toast-${type}`;

    let icon = '✨';
    if (type === 'success') icon = '💖';
    if (type === 'warning') icon = '⚠️';
    if (type === 'error') icon = '❌';

    toast.innerHTML = `
      <div class="toast-icon">${icon}</div>
      <div class="toast-content">${message}</div>
      <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 400);
    }, duration);
  }

  generateWhatsAppLink(appointment, settings) {
    const phone = (settings.phone || '5563984800460').replace(/\D/g, '');
    const dateFormatted = this.formatDate(appointment.date);
    const total = (appointment.priceTotal || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const hasSignal = appointment.signalValue && appointment.signalValue > 0;
    const sinal = (appointment.signalValue || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const restante = ((appointment.priceTotal || 0) - (appointment.signalValue || 0)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    let paymentBlock = '';
    if (!appointment.priceTotal || appointment.priceTotal === 0) {
      paymentBlock = `• *Valor:* A combinar diretamente com você! ✨`;
    } else if (hasSignal) {
      paymentBlock = `• *Valor Total:* ${total}\n• *Sinal de 50% (Reserva):* ${sinal}\n• *Restante no Atendimento:* ${restante}\n📌 *Comprovante do sinal via PIX em anexo.*`;
    } else {
      paymentBlock = `• *Valor Total:* ${total}\n• *Forma de Pagamento:* Pagamento no local no dia do atendimento.`;
    }

    const businessName = settings.appName || 'Éclat';
    const text = 
`✨ *OLÁ! AGENDAMENTO PELO APP ${businessName.toUpperCase()}* ✨

Oi! Acabei de fazer meu agendamento pelo aplicativo e estou super animada para meu momento de cuidado! 💅🌸

📋 *DETALHES DO MEU AGENDAMENTO:*
• *Cliente:* ${appointment.clientName}
• *Serviço:* ${appointment.serviceName}
• *Data:* ${dateFormatted}
• *Horário:* ${appointment.time}
• *Duração:* ~${appointment.duration} min

💰 *VALORES & PAGAMENTO:*
${paymentBlock}

${appointment.notes ? `📝 *Observação:* ${appointment.notes}\n` : ''}
Muito obrigada e até logo! ✨💖`;

    return `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
  }

  /**
   * Gera a mensagem do lembrete de manutenção com a opção de agendar pelo app
   * Informa os dias restantes (ex: faltando de 10 a 30 dias para a manutenção)
   */
  generateMaintenanceReminderLink(client, item, settings, diffDays = null) {
    const phone = (client.phone || '').replace(/\D/g, '');
    const clientName = client.name || 'Cliente';
    const technique = item.technique || 'seu procedimento';
    const appUrl = settings.appUrl || window.location.href.split('#')[0].split('?')[0];

    // Texto personalizado de acordo com os dias restantes
    let timingMsg = '';
    if (diffDays !== null) {
      if (diffDays >= 10 && diffDays <= 30) {
        timingMsg = `Faltam apenas *${diffDays} dias* para a data ideal da manutenção do seu *${technique}*! 💅`;
      } else if (diffDays > 0 && diffDays < 10) {
        timingMsg = `Atenção: faltam apenas *${diffDays} dias* para o prazo da manutenção do seu *${technique}*! 💅`;
      } else if (diffDays === 0) {
        timingMsg = `Hoje é a data recomendada para a manutenção do seu *${technique}*! 💅`;
      } else if (diffDays < 0) {
        timingMsg = `O prazo recomendado para a manutenção do seu *${technique}* venceu há *${Math.abs(diffDays)} dias*! 💅`;
      }
    } else {
      timingMsg = `Está chegando o prazo recomendado para a manutenção do seu *${technique}*! 💅`;
    }

    const text =
`Olá, *${clientName}*! Tudo bem? Passando com muito carinho pelo app *Éclat Nails* ✨🌸

${timingMsg}

Cuidar do seu modelo no prazo certo garante que suas unhas fiquem impecáveis, evitando quebras, descolamentos e infiltrações.

📲 *Você já pode escolher seu dia e horário favorito direto pelo nosso app de agendamento:*
👉 Acesse agora: ${appUrl}

(Ou se preferir, me responda por aqui com os dias e horários que você tem preferência!)

Te espero para continuarmos cuidando de você ✨💖`;

    return `https://api.whatsapp.com/send?phone=55${phone}&text=${encodeURIComponent(text)}`;
  }

  formatDate(dateStr) {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }
}

window.notificationService = new NotificationService();
