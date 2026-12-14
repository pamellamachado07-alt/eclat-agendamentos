/**
 * ÉCLAT NAIL DESIGN - Client Application Logic
 * Interface do cliente, fluxo de agendamento em passos (Wizard), validações e PWA
 */

class ClientApp {
  constructor() {
    this.storage = window.appStorage;
    this.notifications = window.notificationService;

    // Estado do agendamento atual
    this.bookingState = {
      step: 1,
      selectedService: null,
      selectedDate: null,
      selectedTime: null,
      clientName: '',
      clientPhone: '',
      notes: '',
      appliedPromo: null,
      createdAppointment: null
    };

    this.deferredInstallPrompt = null;
  }

  init() {
    this.setupPWA();
    this.renderHeader();
    this.renderNoticesAndPromos();
    this.renderHomeCompanies();
    this.attachEventListeners();
    this.updateNotificationButtonState();

    // Registrar Service Worker se suportado
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Falha no registro do Service Worker:', err);
      });
    }

    // Sincronizar empresas e dados da nuvem (Supabase) para que links exclusivos (?empresa=...) abram em qualquer celular
    this.syncCloudOnLoad();

    // Abrir modal de cadastro de empresa automaticamente se link for de cadastro
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('cadastro') || urlParams.get('cadastrar') || urlParams.get('nova_empresa')) {
      setTimeout(() => {
        if (window.adminPanel && typeof window.adminPanel.openRegisterCompanyModal === 'function') {
          window.adminPanel.openRegisterCompanyModal();
        }
      }, 300);
    }
  }

  async syncCloudOnLoad() {
    if (!this.storage || typeof this.storage.syncFromCloud !== 'function') return;
    const urlParams = new URLSearchParams(window.location.search);
    const empresaParam = urlParams.get('empresa') || urlParams.get('c') || null;

    const result = await this.storage.syncFromCloud(empresaParam);
    if (result && result.ok) {
      this.renderHeader();
      this.renderNoticesAndPromos();
      this.renderHomeCompanies();

      // Se o painel admin estiver aberto, atualiza a aba ativa com os dados novos da nuvem
      if (window.adminPanel && window.adminPanel.isAuthenticated) {
        if (window.adminPanel.currentTab === 'master-companies' && typeof window.adminPanel.renderMasterCompaniesTab === 'function') {
          window.adminPanel.renderMasterCompaniesTab();
        } else if (typeof window.adminPanel.renderDashboard === 'function') {
          window.adminPanel.renderDashboard();
        }
      }
    }
  }

  setupPWA() {
    const installBtn = document.getElementById('btn-pwa-install');
    const installBanner = document.getElementById('pwa-install-banner');

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      if (installBtn) installBtn.style.display = 'inline-flex';
      if (installBanner) installBanner.classList.add('visible');
    });

    window.addEventListener('appinstalled', () => {
      this.deferredInstallPrompt = null;
      if (installBtn) installBtn.style.display = 'none';
      if (installBanner) installBanner.classList.remove('visible');
      this.notifications.showToast('Aplicativo Éclat instalado com sucesso!', 'success');
    });
  }

  promptPWAInstall() {
    if (this.deferredInstallPrompt) {
      this.deferredInstallPrompt.prompt();
      this.deferredInstallPrompt.userChoice.then((choiceResult) => {
        if (choiceResult.outcome === 'accepted') {
          console.log('Cliente aceitou instalar o PWA');
        }
        this.deferredInstallPrompt = null;
      });
    } else {
      // Abre modal com instruções simples para iOS Safari e Android Chrome
      this.showPWAInstructionsModal();
    }
  }

  showPWAInstructionsModal() {
    const modal = document.getElementById('pwa-modal');
    if (modal) modal.classList.add('active');
  }

  closePWAInstructionsModal() {
    const modal = document.getElementById('pwa-modal');
    if (modal) modal.classList.remove('active');
  }

  renderHeader() {
    const isDirect = this.storage.isDirectLink();
    const activeCompany = this.storage.getActiveCompany();
    const settings = this.storage.getSettings();

    const logoImg = document.getElementById('brand-logo-img');
    const logoPlaceholder = document.getElementById('brand-logo-placeholder');
    const brandTitle = document.getElementById('brand-title');
    const brandTagline = document.getElementById('brand-tagline');
    const registerBtn = document.getElementById('btn-header-register');
    const loginBtn = document.getElementById('btn-header-login');

    if (isDirect && activeCompany) {
      if (brandTitle) brandTitle.textContent = activeCompany.name || 'Agendamento Online';
      if (brandTagline) brandTagline.textContent = activeCompany.tagline || (activeCompany.ownerName ? `Por ${activeCompany.ownerName}` : 'Agendamento Online Exclusivo');
      if (registerBtn) {
        registerBtn.style.display = 'none';
      }
      if (loginBtn) {
        loginBtn.title = 'Acesso da Profissional';
        loginBtn.innerHTML = '🔑 <span>Entrar</span>';
      }

      const companyLogo = activeCompany.logoUrl || settings.logoUrl;
      if (companyLogo) {
        if (logoImg) {
          logoImg.src = companyLogo;
          logoImg.style.display = 'block';
        }
        if (logoPlaceholder) logoPlaceholder.style.display = 'none';
      } else {
        if (logoImg) logoImg.style.display = 'none';
        if (logoPlaceholder) {
          logoPlaceholder.style.display = 'flex';
          logoPlaceholder.textContent = (activeCompany.name || 'É').substring(0, 1).toUpperCase();
        }
      }
    } else {
      if (brandTitle) brandTitle.textContent = 'Éclat • Plataforma de Agendamentos';
      if (brandTagline) brandTagline.textContent = 'Software de Gestão & Agendamento para Profissionais da Beleza';
      if (registerBtn) {
        registerBtn.style.display = 'inline-flex';
        registerBtn.innerHTML = '✨ <span>Cadastrar Empresa</span>';
        registerBtn.title = 'Cadastre sua empresa e gere seu link exclusivo de agendamento';
        registerBtn.onclick = () => {
          const regSection = document.getElementById('platform-register-section');
          if (regSection) {
            regSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        };
      }
      if (loginBtn) {
        loginBtn.title = 'Entrar no Painel';
        loginBtn.innerHTML = '🔑 <span>Entrar</span>';
      }

      if (logoImg) logoImg.style.display = 'none';
      if (logoPlaceholder) {
        logoPlaceholder.style.display = 'flex';
        logoPlaceholder.textContent = 'É';
      }
    }
  }

  togglePlatformMode(showPlatform) {
    const directSection = document.getElementById('home-direct-company-section');
    const platformSection = document.getElementById('home-platform-section');
    const registerBtn = document.getElementById('btn-header-register');

    if (showPlatform) {
      if (directSection) directSection.style.display = 'none';
      if (platformSection) platformSection.style.display = 'block';
      if (registerBtn) {
        registerBtn.innerHTML = '🌸 <span>Agendar Horário</span>';
        registerBtn.title = 'Voltar para os agendamentos';
        registerBtn.onclick = () => this.togglePlatformMode(false);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (directSection) directSection.style.display = 'block';
      if (platformSection) platformSection.style.display = 'none';
      if (registerBtn) {
        registerBtn.innerHTML = '💼 <span>Para Profissionais</span>';
        registerBtn.title = 'Conheça o sistema para profissionais da beleza';
        registerBtn.onclick = () => this.togglePlatformMode(true);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  showHome() {
    this.showView('view-home');
  }

  onHeaderCompanyChange(companyId) {
    this.storage.setActiveCompanyId(companyId);
    this.renderHeader();
    this.renderNoticesAndPromos();
    this.renderHomeCompanies();
    const comp = this.storage.getActiveCompany();
    this.notifications.showToast(`Você selecionou: ${comp.name}`, 'info');
  }

  renderNoticesAndPromos() {
    const isDirect = this.storage.isDirectLink();
    const settings = this.storage.getSettings();
    const noticeBar = document.getElementById('top-notice-banner');
    const noticeText = document.getElementById('notice-text-content');

    if (noticeBar && noticeText) {
      if (isDirect && settings.noticeActive && settings.noticeText) {
        noticeText.textContent = settings.noticeText;
        noticeBar.style.display = 'flex';
      } else if (!isDirect) {
        noticeText.textContent = '✨ Éclat • O Software Completo de Agendamentos & Gestão para Profissionais da Beleza';
        noticeBar.style.display = 'flex';
      } else {
        noticeBar.style.display = 'none';
      }
    }

    const promos = this.storage.getPromotions(true);
    const directPromoContainer = document.getElementById('home-direct-promos-container');
    const directPromoSection = document.getElementById('home-direct-promos-section');

    if (directPromoContainer && directPromoSection) {
      if (promos.length === 0) {
        directPromoSection.style.display = 'none';
        directPromoContainer.innerHTML = '';
      } else {
        directPromoSection.style.display = 'block';
        directPromoContainer.innerHTML = promos.map(p => `
          <div class="promo-card" style="background: #ffffff; border: 1px solid var(--gold-border); border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(184, 134, 11, 0.08); display: flex; flex-direction: column;">
            ${p.photoUrl ? `
              <div class="promo-photo-frame" style="width: 100%; height: 180px; overflow: hidden;">
                <img src="${p.photoUrl}" alt="${p.title}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='./assets/icons/icon.svg'">
              </div>
            ` : ''}
            <div style="padding: 1.25rem; flex: 1; display: flex; flex-direction: column;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                <span class="badge badge-gold" style="font-weight: 700;">Destaque Exclusivo ✨</span>
                ${p.promoPrice ? `<strong style="font-size: 1.15rem; color: var(--gold-dark);">R$ ${Number(p.promoPrice).toFixed(2).replace('.', ',')}</strong>` : ''}
              </div>
              <h4 class="promo-title" style="margin: 0 0 0.5rem 0; font-size: 1.1rem; color: var(--gold-dark);">${p.title}</h4>
              <p class="promo-desc" style="color: var(--text-muted); font-size: 0.85rem; line-height: 1.45; flex: 1;">${p.description || ''}</p>
              
              <div style="margin-top: 1rem; padding-top: 0.75rem; border-top: 1px dashed var(--border-subtle); display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                <span class="text-xs text-muted">${p.discountCode ? `Cupom: <strong>${p.discountCode}</strong>` : 'Vagas Limitadas'}</span>
                <button class="btn btn-sm btn-gold" onclick="window.clientApp.applyPromoAndStart('${p.id}')">
                  Quero Esta Promoção 🌸
                </button>
              </div>
            </div>
          </div>
        `).join('');
      }
    }
  }

  applyPromoAndStart(promoId) {
    const promo = this.storage.getPromotions().find(p => p.id === promoId);
    if (promo) {
      this.bookingState.appliedPromo = promo;
      this.notifications.showToast(`Promoção "${promo.title}" ativada! Escolha seu serviço.`, 'success');
    }
    this.startBookingFlow();
  }

  /**
   * Renderiza a Página Inicial:
   * Se a cliente acessou pelo link exclusivo da empresa (ex: ?c=eclat),
   * mostra diretamente o espaço daquela profissional sem listar concorrentes!
   * Caso contrário, exibe a plataforma centralizada para atrair nail designers.
   */
  renderHomeCompanies() {
    const isDirect = this.storage.isDirectLink();
    const directSection = document.getElementById('home-direct-company-section');
    const platformSection = document.getElementById('home-platform-section');

    if (isDirect) {
      const comp = this.storage.getActiveCompany();
      if (directSection) directSection.style.display = 'block';
      if (platformSection) platformSection.style.display = 'none';

      if (comp) {
        const nameEl = document.getElementById('direct-company-name');
        const ownerEl = document.getElementById('direct-company-owner');
        const descEl = document.getElementById('direct-company-desc');
        const avatarEl = document.getElementById('direct-company-avatar');

        if (nameEl) nameEl.textContent = comp.name;
        if (ownerEl) ownerEl.textContent = comp.ownerName ? `Por ${comp.ownerName}` : 'Atendimento Especializado';
        if (descEl) descEl.textContent = comp.tagline || 'Agendamento online e cuidados exclusivos com hora marcada.';
        if (avatarEl) {
          if (comp.logoUrl) {
            avatarEl.innerHTML = `<img src="${comp.logoUrl}" alt="${comp.name}">`;
          } else {
            avatarEl.textContent = (comp.name || 'É').substring(0, 1).toUpperCase();
          }
        }

        // Renderiza serviços divididos por módulos no link direto
        const directServicesContainer = document.getElementById('home-direct-services-container');
        if (directServicesContainer) {
          const modules = this.storage.getModulesList(true);
          const services = this.storage.getServices(true);
          const urlModule = this.storage.getUrlModule();

          directServicesContainer.innerHTML = modules.map(mod => {
            if (urlModule && urlModule !== mod.id) return '';
            const modServices = services.filter(s => (s.module || 'nails') === mod.id);
            if (modServices.length === 0) return '';

            return `
              <div class="direct-module-block mb-4" style="background: #ffffff; border: 1px solid var(--border-subtle); border-radius: 10px; padding: 1.25rem;">
                <h3 style="font-size: 1.15rem; color: var(--gold-dark); margin: 0 0 0.75rem 0; display: flex; align-items: center; gap: 0.5rem;">
                  <span>${mod.icon}</span> ${mod.name}
                </h3>
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 0.85rem;">
                  ${modServices.map(s => `
                    <div class="service-card-mini" style="display: flex; gap: 0.75rem; padding: 0.85rem; border: 1px solid var(--border-subtle); border-radius: 8px; background: #FFFDFB;">
                      <div style="width: 65px; height: 65px; border-radius: 6px; overflow: hidden; flex-shrink: 0; border: 1px solid var(--border-subtle);">
                        <img src="${s.photoUrl || './assets/icons/icon.svg'}" alt="${s.name}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='./assets/icons/icon.svg'">
                      </div>
                      <div style="flex: 1; min-width: 0;">
                        <h4 style="margin: 0; font-size: 0.95rem; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${s.name}</h4>
                        <div style="display: flex; gap: 0.5rem; margin: 0.35rem 0; font-size: 0.8rem; color: var(--text-muted);">
                          <span>⏱️ ${s.duration} min</span>
                          ${Number(s.price || 0) > 0 ? `<strong style="color: var(--gold-dark);">R$ ${Number(s.price || 0).toFixed(2).replace('.', ',')}</strong>` : '<span class="badge" style="background: #FEF3C7; color: #92400E; font-size: 0.7rem;">Valor a Combinar</span>'}
                        </div>
                        <button class="btn btn-xs btn-gold" onclick="window.clientApp.startBookingFlow('${s.id}')">
                          Agendar 🌸
                        </button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            `;
          }).join('');
        }
      }
    } else {
      if (directSection) directSection.style.display = 'none';
      if (platformSection) platformSection.style.display = 'block';
    }
  }

  selectCompanyAndBook(companyId) {
    this.storage.setActiveCompanyId(companyId);
    this.renderHeader();
    const comp = this.storage.getActiveCompany();
    this.notifications.showToast(`Iniciando agendamento com: ${comp.name}`, 'info');
    this.startBookingFlow();
  }

  renderHomeServices() {
    // Mantido apenas caso haja container legado
    const container = document.getElementById('home-services-list');
    if (!container) return;
    this.renderHomeCompanies();
  }

  startBookingFlow(serviceId = null) {
    // Reset wizard
    this.bookingState.step = 1;
    this.bookingState.selectedDate = null;
    this.bookingState.selectedTime = null;
    this.bookingState.createdAppointment = null;
    this.selectedWizardModule = this.storage.getUrlModule() || 'all';

    if (serviceId) {
      this.bookingState.selectedService = this.storage.getServiceById(serviceId);
      this.goToStep(2);
    } else {
      this.bookingState.selectedService = null;
      this.goToStep(1);
    }

    this.showView('view-booking');
  }

  selectServiceAndProceed(serviceId) {
    this.bookingState.selectedService = this.storage.getServiceById(serviceId);
    this.goToStep(2);
    this.showView('view-booking');
  }

  goToStep(stepNumber) {
    this.bookingState.step = stepNumber;

    // Atualizar indicadores de progresso
    document.querySelectorAll('.wizard-step-bullet').forEach((el, idx) => {
      const stepIdx = idx + 1;
      el.classList.remove('active', 'completed');
      if (stepIdx === stepNumber) {
        el.classList.add('active');
      } else if (stepIdx < stepNumber) {
        el.classList.add('completed');
      }
    });

    // Alternar painéis
    document.querySelectorAll('.wizard-step-panel').forEach(panel => {
      panel.classList.remove('active');
    });

    const targetPanel = document.getElementById(`step-panel-${stepNumber}`);
    if (targetPanel) targetPanel.classList.add('active');

    // Inicializar conteúdo específico de cada passo
    if (stepNumber === 1) this.renderWizardStep1();
    if (stepNumber === 2) this.renderWizardStep2();
    if (stepNumber === 3) this.renderWizardStep3();
    if (stepNumber === 4) this.renderWizardStep4();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  setWizardModule(module) {
    this.selectedWizardModule = module;
    this.renderWizardStep1();
  }

  renderWizardStep1() {
    const listContainer = document.getElementById('wizard-services-list');
    if (!listContainer) return;

    if (!this.selectedWizardModule) {
      this.selectedWizardModule = this.storage.getUrlModule() || 'all';
    }

    // Atualizar estilo das abas de módulos no topo do wizard
    document.querySelectorAll('.module-filter-btn').forEach(btn => {
      const btnMod = btn.getAttribute('data-module');
      if (btnMod === this.selectedWizardModule) {
        btn.classList.add('btn-gold');
        btn.classList.remove('btn-gold-outline');
      } else {
        btn.classList.remove('btn-gold');
        btn.classList.add('btn-gold-outline');
      }
    });

    let services = this.storage.getServices(true);
    if (this.selectedWizardModule && this.selectedWizardModule !== 'all') {
      services = services.filter(s => (s.module || 'nails') === this.selectedWizardModule);
    }

    if (services.length === 0) {
      listContainer.innerHTML = `
        <div class="text-center p-4 text-muted">
          Nenhum procedimento disponível nesta categoria no momento.
        </div>
      `;
      return;
    }

    listContainer.innerHTML = services.map(s => {
      const isSelected = this.bookingState.selectedService && this.bookingState.selectedService.id === s.id;
      const priceNum = Number(s.price || 0);
      const isPriced = !isNaN(priceNum) && priceNum > 0;
      const signalVal = isPriced ? (priceNum * (Number(this.storage.getSettings().signalPercent || 50) / 100)) : 0;

      const priceTag = isPriced 
        ? `<span class="service-select-price">R$ ${priceNum.toFixed(2).replace('.', ',')}</span>`
        : `<span class="service-select-price" style="font-size: 0.85rem; color: var(--gold-primary);">Preço sob consulta</span>`;

      const signalTag = isPriced
        ? `<span class="badge-signal">Sinal (50%): R$ ${signalVal.toFixed(2).replace('.', ',')}</span>`
        : `<span class="badge-signal">Sinal a combinar no WhatsApp</span>`;

      return `
        <div class="service-select-item ${isSelected ? 'selected' : ''}" onclick="window.clientApp.pickService('${s.id}')">
          <div class="service-select-radio">
            <span class="radio-circle"></span>
          </div>
          <div class="service-select-info">
            <div class="service-select-header">
              <h4 class="service-select-title">${s.name}</h4>
              ${priceTag}
            </div>
            <p class="service-select-desc">${s.description}</p>
            <div class="service-select-footer flex-wrap">
              <span class="badge-time">⏱️ ${s.duration} min</span>
              ${s.maintenanceDays ? `<span class="badge-time">🔔 Retorno: ~${s.maintenanceDays} dias</span>` : ''}
              ${signalTag}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  pickService(serviceId) {
    this.bookingState.selectedService = this.storage.getServiceById(serviceId);
    this.renderWizardStep1();
    // Avança suavemente para o passo de data/horário
    setTimeout(() => {
      this.goToStep(2);
    }, 250);
  }

  renderWizardStep2() {
    const service = this.bookingState.selectedService;
    if (!service) {
      this.goToStep(1);
      return;
    }

    // Mini resumo do serviço escolhido no topo do passo
    const preview = document.getElementById('step-2-service-preview');
    if (preview) {
      preview.innerHTML = `
        <div class="selected-service-pill">
          <div>
            <strong>${service.name}</strong> • ⏱️ ${service.duration} min
          </div>
          <button class="btn btn-link btn-sm" onclick="window.clientApp.goToStep(1)">Alterar</button>
        </div>
      `;
    }

    // Definir data padrão se não houver (hoje ou amanhã)
    const dateInput = document.getElementById('booking-date-picker');
    const today = new Date().toISOString().split('T')[0];
    dateInput.min = today;

    // Calcular data limite (máximo 60 dias no futuro)
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + 60);
    dateInput.max = maxDate.toISOString().split('T')[0];

    if (!this.bookingState.selectedDate) {
      this.bookingState.selectedDate = today;
    }
    dateInput.value = this.bookingState.selectedDate;

    this.renderAvailableSlotsForDate(this.bookingState.selectedDate);
  }

  onDateChanged(newDateStr) {
    this.bookingState.selectedDate = newDateStr;
    this.bookingState.selectedTime = null;
    this.renderAvailableSlotsForDate(newDateStr);
  }

  renderAvailableSlotsForDate(dateStr) {
    const slotsGrid = document.getElementById('available-slots-grid');
    const slotsNotice = document.getElementById('slots-notice-message');
    const service = this.bookingState.selectedService;
    const duration = service ? service.duration : 60;

    const result = this.storage.getAvailableSlots(dateStr, duration);

    if (result.closed) {
      slotsGrid.innerHTML = '';
      slotsNotice.innerHTML = `
        <div class="alert alert-warning text-center">
          🌸 ${result.reason}
          <div class="mt-2 text-sm">Por favor, selecione outro dia no calendário acima.</div>
        </div>
      `;
      return;
    }

    slotsNotice.innerHTML = `
      <div class="slots-legend">
        <span><span class="legend-dot available"></span> Livre</span>
        <span><span class="legend-dot occupied"></span> Reservado / Indisponível</span>
      </div>
    `;

    if (result.slots.length === 0) {
      slotsGrid.innerHTML = `
        <div class="text-center text-muted p-4 col-12">
          Nenhum horário disponível para esta data. Que tal tentar o próximo dia útil?
        </div>
      `;
      return;
    }

    slotsGrid.innerHTML = result.slots.map(slot => {
      const isSelected = this.bookingState.selectedTime === slot.time;
      if (!slot.available) {
        return `
          <button type="button" class="slot-btn slot-occupied" disabled title="${slot.reason}">
            <span class="slot-time">${slot.time}</span>
            <span class="slot-label">Reservado</span>
          </button>
        `;
      }

      return `
        <button type="button" class="slot-btn slot-available ${isSelected ? 'selected' : ''}" 
                onclick="window.clientApp.pickTime('${slot.time}')">
          <span class="slot-time">${slot.time}</span>
          <span class="slot-label">Disponível</span>
        </button>
      `;
    }).join('');
  }

  pickTime(timeStr) {
    this.bookingState.selectedTime = timeStr;
    this.renderAvailableSlotsForDate(this.bookingState.selectedDate);
    
    // Habilita avanço
    const nextBtn = document.getElementById('btn-step-2-next');
    if (nextBtn) nextBtn.disabled = false;

    // Avança automaticamente após pequeno delay
    setTimeout(() => {
      this.goToStep(3);
    }, 250);
  }

  renderWizardStep3() {
    const service = this.bookingState.selectedService;
    const dateFormatted = this.notifications.formatDate(this.bookingState.selectedDate);
    const summaryHeader = document.getElementById('step-3-schedule-summary');

    if (summaryHeader) {
      summaryHeader.innerHTML = `
        <div class="schedule-summary-card">
          <div class="summary-line">
            <span class="summary-label">Serviço:</span>
            <span class="summary-val font-semibold">${service.name}</span>
          </div>
          <div class="summary-line">
            <span class="summary-label">Data & Horário:</span>
            <span class="summary-val">${dateFormatted} às <strong>${this.bookingState.selectedTime}</strong></span>
          </div>
          <div class="summary-line">
            <span class="summary-label">Duração estimada:</span>
            <span class="summary-val">~${service.duration} minutos</span>
          </div>
        </div>
      `;
    }

    // Preencher campos se já foram digitados
    const nameInput = document.getElementById('client-input-name');
    const phoneInput = document.getElementById('client-input-phone');
    const notesInput = document.getElementById('client-input-notes');

    if (nameInput) nameInput.value = this.bookingState.clientName;
    if (phoneInput) phoneInput.value = this.bookingState.clientPhone;
    if (notesInput) notesInput.value = this.bookingState.notes;
  }

  onPhoneInput(e) {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 11) val = val.substring(0, 11);

    if (val.length > 10) {
      val = val.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
    } else if (val.length > 6) {
      val = val.replace(/^(\d{2})(\d{4})(\d{0,4})$/, '($1) $2-$3');
    } else if (val.length > 2) {
      val = val.replace(/^(\d{2})(\d{0,5})$/, '($1) $2');
    }
    e.target.value = val;
  }

  submitStep3() {
    const nameInput = document.getElementById('client-input-name');
    const phoneInput = document.getElementById('client-input-phone');
    const notesInput = document.getElementById('client-input-notes');

    const name = nameInput.value.trim();
    const phoneClean = phoneInput.value.replace(/\D/g, '');

    if (!name || name.length < 3) {
      this.notifications.showToast('Por favor, digite seu nome completo para identificação.', 'warning');
      nameInput.focus();
      return;
    }

    if (!phoneClean || phoneClean.length < 10) {
      this.notifications.showToast('⚠️ O número de WhatsApp é OBRIGATÓRIO (com DDD) para agendar!', 'warning');
      phoneInput.focus();
      return;
    }

    this.bookingState.clientName = name;
    this.bookingState.clientPhone = phoneClean;
    this.bookingState.notes = notesInput.value.trim();

    this.goToStep(4);
  }

  renderWizardStep4() {
    const service = this.bookingState.selectedService;
    const settings = this.storage.getSettings();
    const dateFormatted = this.notifications.formatDate(this.bookingState.selectedDate);

    // Calcular valores e descontos
    let priceTotal = service.price;
    let discount = 0;

    if (this.bookingState.appliedPromo) {
      const p = this.bookingState.appliedPromo;
      if (p.discountPercent) {
        discount = (priceTotal * (p.discountPercent / 100));
      } else if (p.discountValue) {
        discount = p.discountValue;
      }
    }

    const comp = this.storage.getActiveCompany() || {};
    const requireSignal = comp.requireSignal !== false && settings.requireSignal !== false;
    const finalTotal = Math.max(0, priceTotal - discount);
    const signalPercent = settings.signalPercent || comp.signalPercent || 50;
    const signalVal = requireSignal ? (finalTotal * (signalPercent / 100)) : 0;
    const remainingVal = finalTotal - signalVal;

    const step4Container = document.getElementById('step-4-content');
    if (!step4Container) return;

    const signalBlock = (finalTotal <= 0) ? `
      <div class="review-item signal-row" style="background: #FFFBEB; border-color: #FCD34D;">
        <span style="color: #92400E;">Valor do Procedimento:</span>
        <span class="signal-highlight" style="color: #92400E; font-weight: 700;">A combinar no WhatsApp ✨</span>
      </div>
    ` : (requireSignal ? `
      <div class="review-item signal-row">
        <span>Sinal de Confirmação (${signalPercent}%):</span>
        <span class="signal-highlight">R$ ${signalVal.toFixed(2).replace('.', ',')}</span>
      </div>
      <div class="review-item text-muted text-sm">
        <span>Restante a acertar no dia:</span>
        <span>R$ ${remainingVal.toFixed(2).replace('.', ',')}</span>
      </div>
    ` : `
      <div class="review-item signal-row" style="background: #F0FDF4; border-color: #86EFAC;">
        <span style="color: #166534;">Forma de Pagamento:</span>
        <span class="signal-highlight" style="color: #166534; font-weight: 700;">Sem Sinal • Pagar no Dia ✨</span>
      </div>
    `);

    const paymentInstructionCard = (finalTotal <= 0) ? `
      <!-- Procedimento com preço sob consulta -->
      <div class="pix-instruction-card" style="border-left: 4px solid var(--gold-primary); background: #FFFDF5; padding: 1.25rem; border-radius: 8px;">
        <div class="pix-header">
          <span class="pix-badge">Confirmação de Horário</span>
          <span class="pix-tag-status">Sem Sinal Obrigatório</span>
        </div>
        <p class="pix-info-text">
          O valor deste procedimento será combinado diretamente com a profissional. Ao clicar em <strong>"Confirmar Meu Horário"</strong>, você será direcionada para o WhatsApp para confirmar os detalhes com a <strong>${settings.ownerName || comp.ownerName || 'Pamela Machado'}</strong>! 💖
        </p>
      </div>
    ` : (requireSignal ? `
      <!-- Instruções de Pagamento do Sinal com PIX -->
      <div class="pix-instruction-card">
        <div class="pix-header">
          <span class="pix-badge">Chave PIX para Confirmação</span>
          <span class="pix-tag-status">Aguardando Envio de Comprovante</span>
        </div>
        <p class="pix-info-text">
          Para garantir seu horário exclusivo e cobrir o preparo dos materiais descartáveis, 
          solicitamos o envio do sinal de <strong>${signalPercent}% (R$ ${signalVal.toFixed(2).replace('.', ',')})</strong> via PIX:
        </p>
        <div class="pix-key-box">
          <div class="pix-key-display">
            <span class="pix-key-type">${settings.pixType || comp.pixType || 'Chave'}:</span>
            <strong id="pix-key-text">${settings.pixKey || comp.pixKey || '63984800460'}</strong>
          </div>
          <button class="btn btn-sm btn-gold-outline" onclick="window.clientApp.copyPixKey('${settings.pixKey || comp.pixKey}')">
            📋 Copiar Chave
          </button>
        </div>
        <div class="pix-owner-text">
          Favorecido(a): <strong>${settings.pixOwner || comp.pixOwner || settings.ownerName || 'Profissional Responsável'}</strong>
        </div>
      </div>
    ` : `
      <!-- Sem Sinal Obrigatório -->
      <div class="pix-instruction-card" style="border-left: 4px solid #10B981; background: #F0FDF4; padding: 1.25rem; border-radius: 8px;">
        <div class="pix-header" style="margin-bottom: 0.5rem;">
          <span class="pix-badge" style="background: #10B981; color: white;">✨ Horário Garantido sem Sinal</span>
          <span class="pix-tag-status" style="color: #065F46; background: #DCFCE7;">Pagamento no Atendimento</span>
        </div>
        <p class="pix-info-text" style="color: #065F46; line-height: 1.45;">
          Esta empresa não exige pagamento de sinal antecipado! O valor total de <strong>R$ ${Number(finalTotal || 0).toFixed(2).replace('.', ',')}</strong> será pago diretamente no local no dia do seu atendimento.
        </p>
        ${(settings.pixKey || comp.pixKey) ? `
          <div class="text-xs text-muted mt-2" style="color: #047857;">
            💡 <em>Caso deseje adiantar o pagamento por PIX, a chave é: <strong>${settings.pixKey || comp.pixKey}</strong> (${settings.pixOwner || comp.pixOwner || ''})</em>
          </div>
        ` : ''}
      </div>
    `);

    step4Container.innerHTML = `
      <div class="confirmation-card">
        <!-- Mensagem Carinhosa de Parabéns -->
        <div class="heartfelt-message-banner">
          <div class="heartfelt-icon">✨🌸✨</div>
          <h3 class="heartfelt-title">Parabéns por reservar um momento para você!</h3>
          <p class="heartfelt-text">
            Cuidar de si é um ato de amor próprio e renovação. Suas unhas receberão todo o carinho, 
            técnica e dedicação que você merece. Mal podemos esperar pelo seu atendimento!
          </p>
        </div>

        <div class="review-box">
          <h4 class="review-box-title">Resumo do Agendamento</h4>
          <div class="review-item">
            <span>Cliente:</span>
            <strong>${this.bookingState.clientName}</strong>
          </div>
          <div class="review-item">
            <span>Serviço:</span>
            <strong>${service.name}</strong>
          </div>
          <div class="review-item">
            <span>Data & Horário:</span>
            <strong>${dateFormatted} às ${this.bookingState.selectedTime}</strong>
          </div>
          <div class="review-item">
            <span>Duração:</span>
            <span>~${service.duration} minutos</span>
          </div>
          ${discount > 0 ? `
          <div class="review-item text-success">
            <span>Desconto Especial (${this.bookingState.appliedPromo.title}):</span>
            <strong>- R$ ${discount.toFixed(2).replace('.', ',')}</strong>
          </div>` : ''}
          <div class="review-divider"></div>
          <div class="review-item text-lg">
            <span>Valor Total do Procedimento:</span>
            <span class="price-highlight">R$ ${finalTotal.toFixed(2).replace('.', ',')}</span>
          </div>
          ${signalBlock}
        </div>

        ${paymentInstructionCard}

        <!-- Botão Principal de Confirmação e Redirecionamento -->
        <div class="confirm-actions">
          <button class="btn btn-whatsapp btn-lg btn-block" onclick="window.clientApp.finalizeBookingAndOpenWhatsApp(${finalTotal}, ${signalVal}, ${discount})">
            <span>💬 ${requireSignal ? 'Confirmar Reserva & Enviar Comprovante no WhatsApp' : 'Confirmar Agendamento no WhatsApp'}</span>
          </button>
          <p class="text-xs text-muted text-center mt-2">
            * Ao clicar, seu horário será bloqueado no sistema e o WhatsApp abrirá com todos os dados preenchidos automaticamente.
          </p>
        </div>
      </div>
    `;
  }

  copyPixKey(key) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(key).then(() => {
        this.notifications.showToast('Chave PIX copiada para a área de transferência!', 'success');
      }).catch(() => {
        this.fallbackCopy(key);
      });
    } else {
      this.fallbackCopy(key);
    }
  }

  fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
    this.notifications.showToast('Chave PIX copiada!', 'success');
  }

  finalizeBookingAndOpenWhatsApp(priceTotal, signalValue, discount) {
    try {
      const cleanPhone = (this.bookingState.clientPhone || '').replace(/\D/g, '');
      if (!cleanPhone || cleanPhone.length < 10) {
        this.notifications.showToast('⚠️ O número de WhatsApp é obrigatório para concluir seu agendamento!', 'warning');
        this.goToStep(3);
        return;
      }

      const apptData = {
        clientName: this.bookingState.clientName,
        clientPhone: cleanPhone,
        serviceId: this.bookingState.selectedService.id,
        serviceName: this.bookingState.selectedService.name,
        date: this.bookingState.selectedDate,
        time: this.bookingState.selectedTime,
        duration: this.bookingState.selectedService.duration,
        priceTotal: priceTotal,
        signalValue: signalValue,
        discount: discount,
        signalStatus: signalValue > 0 ? 'PENDING' : 'EXEMPT', // Se não há sinal, fica Isento
        remainingStatus: 'PENDING',
        notes: this.bookingState.notes
      };

      // Gravação com verificação de colisão
      const created = this.storage.createAppointment(apptData);
      this.bookingState.createdAppointment = created;

      // Disparar notificação amigável no app
      this.notifications.showToast('Reserva pré-confirmada com sucesso! Abrindo seu WhatsApp...', 'success');
      this.notifications.notify('Agendamento Realizado ✨', {
        body: `Seu momento para ${created.serviceName} está reservado para ${this.notifications.formatDate(created.date)} às ${created.time}.`,
        icon: './assets/icons/icon.svg'
      });

      // Gerar link e redirecionar para o WhatsApp
      const settings = this.storage.getSettings();
      const whatsappUrl = this.notifications.generateWhatsAppLink(created, settings);

      // Disparo 100% automático pelo Robô Oficial do Éclat (para a cliente e para a profissional)
      const botBase = (typeof this.storage.getBotApiUrl === 'function') ? this.storage.getBotApiUrl() : '';
      if (botBase) {
        const dateFormatted = this.notifications.formatDate(created.date);
        const clientMsg =
          `✨ *${(settings.appName || 'Éclat').toUpperCase()}* ✨\n\n` +
          `Olá, *${created.clientName}*! Seu agendamento foi recebido com carinho 💖\n\n` +
          `💅 *Serviço:* ${created.serviceName}\n` +
          `📅 *Data:* ${dateFormatted}\n` +
          `⏰ *Horário:* ${created.time}\n\n` +
          `Qualquer dúvida é só responder por aqui! 🌸`;

        fetch(`${botBase}/api/whatsapp/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: created.clientPhone, message: clientMsg })
        }).catch(() => {});

        if (settings.phone) {
          const proMsg =
            `🔔 *Novo Agendamento no ${settings.appName || 'Éclat'}!*\n\n` +
            `• *Cliente:* ${created.clientName}\n` +
            `• *WhatsApp:* ${created.clientPhone}\n` +
            `• *Serviço:* ${created.serviceName}\n` +
            `• *Data:* ${dateFormatted} às ${created.time} ✨`;

          fetch(`${botBase}/api/whatsapp/send`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone: settings.phone, message: proMsg })
          }).catch(() => {});
        }
      }

      setTimeout(() => {
        window.open(whatsappUrl, '_blank');
      }, 700);

      // Exibir tela de sucesso no app
      this.renderBookingSuccessScreen(created);

    } catch (err) {
      this.notifications.showToast(err.message || 'Erro ao concluir reserva.', 'error');
    }
  }

  renderBookingSuccessScreen(appt) {
    const step4Container = document.getElementById('step-4-content');
    const settings = this.storage.getSettings();
    const dateFormatted = this.notifications.formatDate(appt.date);
    const whatsappUrl = this.notifications.generateWhatsAppLink(appt, settings);

    step4Container.innerHTML = `
      <div class="success-screen-card text-center">
        <div class="success-check-badge">🌸</div>
        <h2 class="success-title">Tudo Pronto para Cuidar de Você!</h2>
        <p class="success-subtitle">
          Seu agendamento foi registrado e o horário já está <strong>bloqueado</strong> para você.
        </p>

        <div class="success-details-card">
          <p><strong>${appt.clientName}</strong>, te esperamos no dia:</p>
          <div class="success-date-badge">
            📅 ${dateFormatted} às ${appt.time}
          </div>
          <p class="mt-2 text-sm text-muted">Procedimento: ${appt.serviceName}</p>
          <p class="text-sm">Sinal de Reserva (50%): <strong>R$ ${appt.signalValue.toFixed(2).replace('.', ',')}</strong></p>
        </div>

        <div class="mt-4">
          <a href="${whatsappUrl}" target="_blank" class="btn btn-whatsapp btn-block mb-2">
            💬 Reabrir WhatsApp da Pamela
          </a>
          <button class="btn btn-gold-outline btn-block" onclick="window.clientApp.showView('view-home')">
            Voltar para a Página Inicial
          </button>
        </div>
      </div>
    `;
  }

  showView(viewId) {
    document.querySelectorAll('.app-view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById(viewId);
    if (target) target.classList.add('active');
    try { localStorage.setItem('eclat_last_view', viewId === 'view-admin' ? 'view-admin' : 'view-home'); } catch (e) {}

    if (viewId === 'view-home') {
      try {
        if (window.location.hash === '#admin') {
          history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      } catch (e) {}
    }

    // Quando estiver no painel administrativo, oculta o cabeçalho público do cliente
    const appHeader = document.getElementById('app-header');
    if (appHeader) {
      appHeader.style.display = viewId === 'view-admin' ? 'none' : '';
    }

    // Atualiza navegação inferior
    document.querySelectorAll('.bottom-nav-item').forEach(item => {
      item.classList.remove('active');
      if (item.getAttribute('data-target-view') === viewId) {
        item.classList.add('active');
      }
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  attachEventListeners() {
    // Tecla de atalho para telefone
    const phoneInput = document.getElementById('client-input-phone');
    if (phoneInput) {
      phoneInput.addEventListener('input', (e) => this.onPhoneInput(e));
    }

    // Date picker change
    const datePicker = document.getElementById('booking-date-picker');
    if (datePicker) {
      datePicker.addEventListener('change', (e) => this.onDateChanged(e.target.value));
    }
  }

  async toggleNotifications() {
    await this.notifications.requestPermission();
    this.updateNotificationButtonState();
  }

  updateNotificationButtonState() {
    const btn = document.getElementById('btn-toggle-notifs');
    if (!btn) return;
    if (this.notifications.permission === 'granted') {
      btn.innerHTML = '🔔 Notificações Ativas';
      btn.classList.add('active');
    } else {
      btn.innerHTML = '🔔 Ativar Notificações no Celular';
      btn.classList.remove('active');
    }
  }

  showClientAppointmentsModal(searchPhone = null) {
    const modal = document.getElementById('client-appointments-modal');
    const container = document.getElementById('client-appointments-content');
    if (!modal || !container) return;

    // Se não passou telefone, usa o último cliente atendido ou Juliana Mendes para teste
    const phone = searchPhone || (this.bookingState.clientPhone || '11988776655');
    const timeline = this.storage.getClientProcedureTimeline(phone);
    const maintStatus = this.storage.getClientMaintenanceStatus(phone);

    let html = `
      <div class="mb-3 p-3" style="background: var(--bg-gold-light); border-radius: var(--radius-md); border: 1px solid var(--border-gold);">
        <div class="text-xs text-muted mb-1">Consultando histórico para o WhatsApp:</div>
        <div class="flex-gap align-center">
          <input type="tel" id="client-history-phone-input" class="form-control form-control-sm" value="${phone}" placeholder="DDD + Telefone">
          <button class="btn btn-sm btn-gold" onclick="window.clientApp.searchClientHistory()">
            Buscar
          </button>
        </div>
      </div>
    `;

    // Regra Inteligente de Manutenção: só lembra se NÃO agendou nada após 20 dias!
    if (maintStatus && maintStatus.needsReminder) {
      html += `
        <div class="alert-box mb-3 p-3" style="background: #FFF8E7; border-left: 4px solid var(--gold-primary); border-radius: var(--radius-sm);">
          <div class="flex-between">
            <strong style="color: #7D5C17;">🔔 Momento Ideal para Manutenção!</strong>
            <span class="badge badge-gold">${maintStatus.daysPassed} dias</span>
          </div>
          <p class="text-xs mt-1" style="color: #5A4010; line-height: 1.45;">
            Já se passaram mais de 20 dias desde o seu procedimento de <strong>${maintStatus.latestProc.serviceName}</strong> e você ainda não agendou seu retorno.
            Cuide da saúde das suas unhas e mantenha-as protegidas!
          </p>
          <button class="btn btn-sm btn-gold mt-2" onclick="window.clientApp.closeClientAppointmentsModal(); window.clientApp.startBookingFlow();">
            🌸 Agendar Minha Manutenção
          </button>
        </div>
      `;
    } else if (maintStatus && maintStatus.hasBookedAfter) {
      html += `
        <div class="alert-box mb-3 p-3" style="background: #EBF9F1; border-left: 4px solid #10B981; border-radius: var(--radius-sm);">
          <strong style="color: #065F46;">✅ Seu retorno já está garantido!</strong>
          <p class="text-xs mt-1 text-muted">
            Você já possui um agendamento marcado para <strong>${this.notifications.formatDate(maintStatus.futureAppt.date)}</strong> às ${maintStatus.futureAppt.time}.
          </p>
        </div>
      `;
    }

    if (timeline.length === 0) {
      html += `
        <div class="text-center p-4 text-muted">
          <div style="font-size: 2rem; margin-bottom: 0.5rem;">💅</div>
          <p class="text-sm">Nenhum procedimento encontrado para este número.</p>
          <button class="btn btn-sm btn-gold mt-2" onclick="window.clientApp.closeClientAppointmentsModal(); window.clientApp.startBookingFlow();">
            Agendar Meu Primeiro Horário ✨
          </button>
        </div>
      `;
    } else {
      html += `
        <h4 class="text-sm font-semibold mb-2">Linha do Tempo dos seus Procedimentos:</h4>
        <div class="timeline-container">
      `;

      timeline.forEach(item => {
        // NOTA: Para a cliente, NÃO EXIBE VALORES MONETÁRIOS OU PREÇOS
        html += `
          <div class="timeline-item">
            <div class="timeline-dot"></div>
            <div class="timeline-card">
              <div class="timeline-header">
                <span class="timeline-service-name">${item.serviceName}</span>
                <span class="badge ${item.isCompleted ? 'badge-success' : 'badge-gold'}">
                  ${item.isCompleted ? 'Realizado ✨' : 'Confirmado 📅'}
                </span>
              </div>
              <div class="timeline-date">
                📅 ${this.notifications.formatDate(item.date)} ${item.time ? 'às ' + item.time : ''}
              </div>
              <div class="timeline-meta mt-1">
                ⏱️ Duração média: ~${item.duration} min
                ${item.notes ? `<div class="mt-1" style="font-style: italic;">Obs: ${item.notes}</div>` : ''}
              </div>
            </div>
          </div>
        `;
      });

      html += `</div>`;
    }

    container.innerHTML = html;
    modal.classList.add('active');
  }

  searchClientHistory() {
    const input = document.getElementById('client-history-phone-input');
    const phone = input ? input.value.trim().replace(/\D/g, '') : '';
    if (phone) {
      this.showClientAppointmentsModal(phone);
    } else {
      this.notifications.showToast('Digite um número de telefone com DDD.', 'warning');
    }
  }

  closeClientAppointmentsModal() {
    const modal = document.getElementById('client-appointments-modal');
    if (modal) modal.classList.remove('active');
  }
}

// --- VITRINE INTERATIVA DE RECURSOS (ESTILO MIMOS & MAGIA) ---
const platformShowcases = {
  agenda: {
    badge: '📅 Agenda Inteligente',
    title: 'Sua agenda organizada, sem furos e sem papel',
    desc: 'Esqueça os cadernos e a confusão no WhatsApp. Suas clientes escolhem o dia e o horário disponível diretamente pelo seu link.',
    points: [
      'Bloqueio automático de horários já reservados por outras clientes',
      'Definição fácil de dias de folga, feriados e intervalos de almoço',
      'Acesso rápido pelo celular (iPhone e Android) e pelo computador'
    ],
    highlight: 'Horários sincronizados em tempo real sem sobreposição de atendimentos.'
  },
  whatsapp: {
    badge: '🤖 Robô de WhatsApp',
    title: 'O robô que fideliza e traz a cliente de volta sozinha',
    desc: 'O sistema acompanha o tempo de cada atendimento e, ao completar o ciclo de manutenção (ex: 20 dias), dispara o lembrete com emojis carinhosos e o link para ela remarcar.',
    points: [
      'Disparo 100% automático em segundo plano pelo seu próprio WhatsApp',
      'Mensagem personalizada com nome da cliente, serviço e link exclusivo',
      'Zero custo extra e sem mensalidade de plataformas de terceiros'
    ],
    highlight: 'Suas clientes nunca mais esquecem de fazer a manutenção no prazo certo.'
  },
  pix: {
    badge: '🔒 Sinal 50% via PIX',
    title: 'Sinal garantido no PIX para acabar de vez com faltas',
    desc: 'Acabe com clientes que marcam horário e não aparecem. O aplicativo instrui o pagamento de 50% de sinal no ato do agendamento.',
    points: [
      'O valor vai 100% direto para a sua chave PIX pessoal',
      'Gera botão de envio do comprovante direto no seu WhatsApp',
      'Garante o seu tempo reservado e valoriza a sua mão de obra'
    ],
    highlight: 'Zero taxa sobre o sinal. O valor cai direto na sua conta bancária.'
  },
  procedimentos: {
    badge: '💅 Procedimentos & Preços',
    title: 'Seus serviços com fotos, tempo e valores transparentes',
    desc: 'Cadastre unhas, banho de gel, alongamento, cílios e sobrancelhas com fotos reais do seu trabalho, tempo estimado e preço claro.',
    points: [
      'Separação por módulos elegantes (Nails, Cílios, Sobrancelhas)',
      'Possibilidade de definir prazos ideais de retorno para cada serviço',
      'Apresentação de alto padrão que valoriza sua autoridade'
    ],
    highlight: 'Sua cliente sabe exatamente o que vai receber e quanto vai pagar.'
  },
  clientes: {
    badge: '👥 Ficha de Clientes',
    title: 'Ficha completa e histórico de cada maravilhosa',
    desc: 'Tenha o histórico de atendimentos, formato de unha preferido (Stiletto, Almond, Quadrada), cores favoritas e histórico de saúde de cada cliente.',
    points: [
      'Histórico de todos os procedimentos já realizados',
      'Anotações de cuidados específicos, preferências e alergias',
      'Contato rápido no WhatsApp em 1 clique'
    ],
    highlight: 'Atendimento personalizado que faz cada cliente se sentir única e especial.'
  },
  financeiro: {
    badge: '💰 Relatório Financeiro',
    title: 'Clareza total do seu faturamento e lucro do mês',
    desc: 'Saiba com precisão quanto você faturou no dia, na semana e no mês. Tenha o controle do seu negócio na palma da mão.',
    points: [
      'Resumos automáticos de faturamento total e ticket médio',
      'Controle de pagamentos pendentes e confirmados',
      'Relatórios visuais para você acompanhar seu crescimento'
    ],
    highlight: 'Mais clareza para planejar suas metas e fazer seu espaço crescer.'
  },
  link: {
    badge: '🔗 Link Próprio Exclusivo',
    title: 'Seu link exclusivo para colocar na bio do Instagram',
    desc: 'Você recebe um link único com o nome do seu espaço (ex: ?empresa=seu-studio). Quando a cliente acessa, ela só vê você!',
    points: [
      'Sem anúncios de outras profissionais ou concorrentes',
      'Design elegante adaptado para celular (iPhone e Android)',
      'A cliente agenda em menos de 1 minuto sem precisar instalar nada'
    ],
    highlight: 'Sua marca em destaque com a sofisticação que ela merece.'
  }
};

window.selectShowcaseArea = function(key) {
  const data = platformShowcases[key];
  if (!data) return;

  document.querySelectorAll('.area-pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-area') === key);
  });

  const badgeEl = document.getElementById('showcase-badge');
  const titleEl = document.getElementById('showcase-title');
  const descEl = document.getElementById('showcase-desc');
  const pointsEl = document.getElementById('showcase-points');
  const highlightEl = document.getElementById('showcase-highlight');

  if (badgeEl) badgeEl.textContent = data.badge;
  if (titleEl) titleEl.textContent = data.title;
  if (descEl) descEl.textContent = data.desc;
  if (pointsEl) {
    pointsEl.innerHTML = data.points.map(p => `
      <li style="display: flex; align-items: flex-start; gap: 0.6rem; margin-bottom: 0.65rem; font-size: 0.92rem; color: #374151;">
        <span style="color: #D97706; font-weight: 700; font-size: 1.1rem; line-height: 1;">✓</span>
        <span>${p}</span>
      </li>
    `).join('');
  }
  if (highlightEl) highlightEl.textContent = data.highlight;
};

// Inicialização segura após a definição da classe ClientApp
function initClientApp() {
  if (!window.clientApp) {
    window.clientApp = new ClientApp();
    window.clientApp.init();

    // Mantém a profissional logada se ela estiver no painel (#admin)
    try {
      const loggedIn = localStorage.getItem('eclat_admin_logged_in') === 'true';
      const lastView = localStorage.getItem('eclat_last_view');
      const isHashAdmin = window.location.hash === '#admin';
      if (loggedIn && isHashAdmin && window.adminPanel) {
        window.adminPanel.openAdminPanel();
      }
    } catch (e) {
      console.warn('Não foi possível restaurar a sessão:', e);
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initClientApp);
} else {
  initClientApp();
}
