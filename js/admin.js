/**
 * ÉCLAT NAIL DESIGN - Admin Panel Logic Multi-Empresas
 * Gerencia tanto o Acesso da Empresa (Dona / Profissional) quanto o Acesso Geral (Super Admin Master).
 */

class AdminPanel {
  constructor() {
    this.storage = window.appStorage;
    this.notifications = window.notificationService;
    this.isAuthenticated = false;
    this.authRole = 'NONE'; // 'SUPER_ADMIN' ou 'COMPANY_ADMIN'
    this.currentTab = 'dashboard';
    this.maintenanceFilter = 'ALL';
    this.loginMode = 'COMPANY'; // 'COMPANY' ou 'SUPER_ADMIN'
  }

  init() {
    this.setupEventListeners();
    this.renderDashboard();
    const shareUrlInput = document.getElementById('company-exclusive-url');
    if (shareUrlInput) {
      const comp = this.storage.getActiveCompany();
      shareUrlInput.value = this.storage.getCompanyShareLink(comp.id);
    }
    // Auto-polling para status do robô de WhatsApp
    this.checkWhatsAppBotStatus();
    if (!this._waStatusInterval) {
      this._waStatusInterval = setInterval(() => {
        this.checkWhatsAppBotStatus();
      }, 4000);
    }
  }

  setupEventListeners() {
    const registerCompanyForm = document.getElementById('register-company-form');
    if (registerCompanyForm) {
      registerCompanyForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submitRegisterCompany();
      });
    }

    const logoInput = document.getElementById('setting-logo-file');
    if (logoInput) {
      logoInput.addEventListener('change', (e) => this.handleLogoFileUpload(e));
    }
  }

  // --- MODAL DE LOGIN (USUÁRIO E SENHA - NUNCA MOSTRA OUTRAS EMPRESAS) ---
  openAdminLoginModal() {
    if (this.isAuthenticated || localStorage.getItem('eclat_admin_logged_in') === 'true') {
      this.isAuthenticated = true;
      if (this.authRole === 'NONE') {
        this.authRole = localStorage.getItem('eclat_admin_role') || 'SUPER_ADMIN';
      }
      this.openAdminPanel();
      return;
    }

    const modal = document.getElementById('admin-login-modal');
    const usernameInput = document.getElementById('login-username-input');
    const passwordInput = document.getElementById('admin-pin-input');

    if (modal) {
      modal.classList.add('active');
      if (usernameInput) {
        // Se a usuária estava no link exclusivo da empresa, preenche como sugestão
        const isDirect = this.storage.isDirectLink();
        if (isDirect) {
          const comp = this.storage.getActiveCompany();
          if (comp) usernameInput.value = comp.slug || comp.ownerName || '';
        } else {
          usernameInput.value = '';
        }
        setTimeout(() => {
          if (usernameInput.value) {
            passwordInput?.focus();
          } else {
            usernameInput.focus();
          }
        }, 200);
      }
      if (passwordInput) {
        passwordInput.value = '';
      }
    }
  }

  closeAdminLoginModal() {
    const modal = document.getElementById('admin-login-modal');
    if (modal) modal.classList.remove('active');
  }

  async attemptLogin() {
    const usernameInput = document.getElementById('login-username-input');
    const passwordInput = document.getElementById('admin-pin-input');

    const username = usernameInput ? usernameInput.value.trim().toLowerCase() : '';
    const password = passwordInput ? passwordInput.value.trim() : '';

    if (!username || !password) {
      this.notifications.showToast('Por favor, informe seu usuário e senha.', 'warning');
      return;
    }

    const eclatComp = this.storage.getCompanyById('emp-eclat') || this.storage.getCompanies().find(c => c.slug === 'eclat') || this.storage.getActiveCompany();
    const cleanUserPhone = username.replace(/\D/g, '');

    // 1. Verificação de Acesso Master da Pamela Machado (admin / senha 211312)
    const masterKeywords = [
      'admin',
      'pamela',
      'pamela machado',
      'machado',
      'superadmin',
      'eclat',
      'eclat nails',
      'eclat nail design'
    ];

    const isMasterUser = masterKeywords.includes(username) ||
                         (eclatComp && (
                           (eclatComp.email && eclatComp.email.toLowerCase() === username) ||
                           (eclatComp.phone && cleanUserPhone && eclatComp.phone.replace(/\D/g, '').endsWith(cleanUserPhone)) ||
                           (eclatComp.ownerName && eclatComp.ownerName.toLowerCase() === username)
                         ));

    const isMasterPassword = password === '211312' ||
                             password === 'admin' ||
                             password === '1234' ||
                             this.storage.verifySuperAdminPin(password) ||
                             (eclatComp && password === eclatComp.adminPin);

    if (isMasterUser && isMasterPassword) {
      this.isAuthenticated = true;
      this.authRole = 'SUPER_ADMIN';
      try {
        localStorage.setItem('eclat_admin_logged_in', 'true');
        localStorage.setItem('eclat_admin_role', 'SUPER_ADMIN');
        localStorage.setItem('eclat_last_view', 'view-admin');
      } catch (e) {}
      this.storage.setActiveCompanyId(eclatComp ? eclatComp.id : 'emp-eclat');
      this.storage.updatePlatformSettings({ superAdminPin: '211312' });
      if (eclatComp) {
        this.storage.updateCompany(eclatComp.id, { adminPin: '211312' });
      }
      this.closeAdminLoginModal();
      this.notifications.showToast('Bem-vinda, Pamela! Acesso Geral & Painel Éclat ativado.', 'success');
      if (window.clientApp) window.clientApp.renderHeader();
      this.openAdminPanel('master-companies');
      return;
    }

    // 2. Verificação de Login de Empresas Parceiras (busca também na nuvem Supabase)
    const findPartner = () => {
      const companies = this.storage.getCompanies();
      return companies.find(c => {
        const matchSlug = c.slug && c.slug.toLowerCase() === username;
        const matchId = c.id && c.id.toLowerCase() === username;
        const matchEmail = c.email && c.email.toLowerCase() === username;
        const matchOwner = c.ownerName && c.ownerName.toLowerCase() === username;
        const matchName = c.name && c.name.toLowerCase() === username;
        const matchPhone = cleanUserPhone && cleanUserPhone.length >= 8 && c.phone && c.phone.replace(/\D/g, '').endsWith(cleanUserPhone);
        return matchSlug || matchId || matchEmail || matchOwner || matchName || matchPhone;
      });
    };

    let matchedCompany = findPartner();
    if (!matchedCompany && typeof this.storage.syncFromCloud === 'function') {
      await this.storage.syncFromCloud();
      matchedCompany = findPartner();
    }

    if (matchedCompany && (password === (matchedCompany.adminPin || '1234') || (password === '211312' && isMasterUser))) {
      this.isAuthenticated = true;
      const isEclat = matchedCompany.id === 'emp-eclat' || matchedCompany.slug === 'eclat';
      this.authRole = isEclat ? 'SUPER_ADMIN' : 'COMPANY_ADMIN';
      try {
        localStorage.setItem('eclat_admin_logged_in', 'true');
        localStorage.setItem('eclat_admin_role', this.authRole);
        localStorage.setItem('eclat_last_view', 'view-admin');
      } catch (e) {}
      this.storage.setActiveCompanyId(matchedCompany.id);
      this.closeAdminLoginModal();
      this.notifications.showToast(`Bem-vinda de volta, ${matchedCompany.ownerName || matchedCompany.name}!`, 'success');
      if (window.clientApp) window.clientApp.renderHeader();
      this.openAdminPanel(isEclat ? 'master-companies' : 'dashboard');
      return;
    }

    // Credenciais inválidas
    this.notifications.showToast('Usuário ou senha incorretos. Verifique suas credenciais.', 'error');
    if (passwordInput) {
      passwordInput.value = '';
      passwordInput.focus();
    }
  }

  logout() {
    this.isAuthenticated = false;
    this.authRole = 'NONE';
    try {
      localStorage.removeItem('eclat_admin_logged_in');
      localStorage.removeItem('eclat_admin_role');
      localStorage.removeItem('eclat_last_view');
      localStorage.removeItem('eclat_last_admin_tab');
      if (window.location.hash === '#admin') {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch (e) {}
    this.notifications.showToast('Sessão administrativa encerrada.', 'info');
    if (window.clientApp) {
      window.clientApp.renderHeader();
      window.clientApp.showView('view-home');
    }
  }

  openAdminPanel(targetTab = null) {
    if (!this.isAuthenticated && localStorage.getItem('eclat_admin_logged_in') === 'true') {
      this.isAuthenticated = true;
      this.authRole = localStorage.getItem('eclat_admin_role') || 'SUPER_ADMIN';
    }
    if (!this.isAuthenticated) {
      this.openAdminLoginModal();
      return;
    }

    try { 
      localStorage.setItem('eclat_last_view', 'view-admin');
      window.location.hash = '#admin';
    } catch (e) {}

    if (window.clientApp && typeof window.clientApp.showView === 'function') {
      window.clientApp.showView('view-admin');
    } else {
      document.querySelectorAll('.app-view').forEach(v => v.classList.remove('active'));
      const adminView = document.getElementById('view-admin');
      if (adminView) adminView.classList.add('active');
    }

    this.updateAdminSidebarProfile();
    let savedTab = null;
    try { savedTab = localStorage.getItem('eclat_last_admin_tab'); } catch (e) {}
    const resolvedTab = targetTab || savedTab || (this.authRole === 'SUPER_ADMIN' ? 'master-companies' : 'dashboard');
    this.switchTab(resolvedTab);

    // Atualiza dados mais recentes da nuvem (Supabase) em segundo plano
    if (typeof this.storage.syncFromCloud === 'function') {
      this.storage.syncFromCloud().then((res) => {
        if (res && res.ok && this.isAuthenticated) {
          this.updateAdminSidebarProfile();
          this.switchTab(this.currentTab || resolvedTab);
        }
      }).catch(() => {});
    }
  }

  updateAdminSidebarProfile() {
    const avatar = document.querySelector('.admin-avatar');
    const nameEl = document.querySelector('.admin-name');
    const roleEl = document.querySelector('.admin-role');
    const masterNavBtn = document.getElementById('nav-item-master-companies');
    const comp = this.storage.getActiveCompany();

    const isSuperAdmin = this.authRole === 'SUPER_ADMIN';

    if (isSuperAdmin) {
      if (avatar) avatar.textContent = '👑';
      if (nameEl) nameEl.textContent = 'Pamela Machado';
      const viewingOther = comp && comp.id !== 'emp-eclat' && comp.slug !== 'eclat';
      if (roleEl) {
        roleEl.innerHTML = viewingOther
          ? `<span class="badge badge-gold">Super Admin • Vendo: ${comp.name}</span>`
          : '<span class="badge badge-gold">Administradora • Éclat</span>';
      }
      if (masterNavBtn) masterNavBtn.style.display = 'flex';
    } else {
      if (avatar) avatar.textContent = '💅';
      if (nameEl) nameEl.textContent = (comp && (comp.ownerName || comp.name)) || 'Profissional';
      if (roleEl) roleEl.textContent = (comp && comp.name) || 'Espaço Parceiro';
      if (masterNavBtn) masterNavBtn.style.display = 'none';
    }
  }

  switchTab(tabName) {
    // Bloqueio rígido: profissionais parceiras NUNCA podem acessar a aba Master
    if (tabName === 'master-companies' && this.authRole !== 'SUPER_ADMIN') {
      tabName = 'dashboard';
    }

    this.currentTab = tabName;
    try { localStorage.setItem('eclat_last_admin_tab', tabName); } catch (e) {}

    document.querySelectorAll('.admin-nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });

    document.querySelectorAll('.admin-tab-pane').forEach(pane => {
      pane.classList.remove('active');
    });

    const targetPane = document.getElementById(`admin-pane-${tabName}`);
    if (targetPane) targetPane.classList.add('active');

    try {
      if (tabName === 'master-companies') this.renderMasterCompaniesTab();
      if (tabName === 'dashboard') this.renderDashboard();
      if (tabName === 'appointments') this.renderAppointmentsTab();
      if (tabName === 'services') this.renderServicesTab();
      if (tabName === 'schedule') this.renderScheduleSettingsTab();
      if (tabName === 'clients') this.renderClientsTab();
      if (tabName === 'maintenance') this.renderMaintenanceTab();
      if (tabName === 'promos') this.renderPromotionsTab();
      if (tabName === 'financial') this.renderFinancialTab();
      if (tabName === 'settings') this.renderSettingsTab();
    } catch (err) {
      console.error('Erro na aba', tabName, err);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // --- 0. ABA SUPER ADMIN: CONTROLE GERAL DE TODAS AS EMPRESAS ---
  renderMasterCompaniesTab() {
    const container = document.getElementById('master-companies-list');
    const metrics = this.storage.getPlatformGlobalMetrics();

    // Métricas Globais da Plataforma
    const kpiComp = document.getElementById('master-kpi-companies');
    const kpiAppts = document.getElementById('master-kpi-appts');
    const kpiRev = document.getElementById('master-kpi-revenue');
    const kpiSrv = document.getElementById('master-kpi-services');

    if (kpiComp) kpiComp.textContent = metrics.companiesCount || 0;
    if (kpiAppts) kpiAppts.textContent = metrics.totalAppointments || 0;
    if (kpiRev) kpiRev.textContent = `R$ ${(metrics.totalGrossRevenue || 0).toFixed(2).replace('.', ',')}`;
    if (kpiSrv) kpiSrv.textContent = metrics.totalServices || 0;

    const regUrlInput = document.getElementById('master-company-register-url');
    if (regUrlInput) {
      regUrlInput.value = this.getCompanyRegisterLink();
    }

    const botUrlInput = document.getElementById('master-bot-api-url');
    if (botUrlInput && typeof this.storage.getBotApiUrl === 'function') {
      botUrlInput.value = this.storage.getBotApiUrl();
    }
    this.checkWhatsAppBotStatus();

    const companies = this.storage.getCompanies();
    if (!container) return;

    container.innerHTML = companies.map(c => {
      const services = c.services || [];
      const servicesCount = services.length;
      const unpricedCount = services.filter(s => !s.price || s.price <= 0).length;
      const appts = c.appointments || [];
      const apptsCount = appts.length;
      const clientsCount = (c.clients || []).length;
      const isEclat = c.id === 'emp-eclat' || c.slug === 'eclat';
      const createdDateFormatted = c.createdAt ? new Date(c.createdAt).toLocaleDateString('pt-BR') : 'Original';
      const shareLink = this.storage.getCompanyShareLink(c.id);

      // Decisão da Pamela sobre o Plano
      let planBadge = '';
      if (isEclat) {
        planBadge = `<span class="badge badge-gold" style="font-weight: 700;">👑 Sua Conta Principal (Ilimitada)</span>`;
      } else if (c.planType === 'UNLIMITED') {
        planBadge = `<span class="badge" style="background: #e0e7ff; color: #3730a3; font-weight: 700;">🌟 ILIMITADO / VIP (Liberado por Você)</span>`;
      } else if (c.planType === 'PAID_MONTHLY') {
        const feeStr = (c.monthlyFee || 49.9).toFixed(2).replace('.', ',');
        const payStatus = c.paymentStatus === 'PAID' ? '🟢 Em dia' : c.paymentStatus === 'OVERDUE' ? '🔴 Atrasado' : '🟡 Pendente';
        planBadge = `<span class="badge" style="background: #ecfdf5; color: #065f46; font-weight: 700;">💳 MENSALISTA (R$ ${feeStr}/mês • ${payStatus})</span>`;
      } else if (c.planType === 'BLOCKED') {
        planBadge = `<span class="badge badge-danger" style="font-weight: 700;">🚫 BLOQUEADO / SUSPENSO</span>`;
      } else {
        planBadge = `<span class="badge" style="background: #fef3c7; color: #92400e; font-weight: 700;">⏳ PERÍODO DE TESTES</span>`;
      }

      return `
        <div class="admin-card master-company-card ${!c.active ? 'company-disabled' : ''}" style="margin-bottom: 1.25rem;">
          <div class="flex-between flex-wrap" style="gap: 0.5rem;">
            <div class="flex-gap align-center">
              <div class="company-avatar-box" style="font-size: 1.5rem;">${isEclat ? '👑' : '💅'}</div>
              <div>
                <h4 class="company-card-title" style="margin-bottom: 0.2rem;">
                  ${c.name}
                  ${isEclat ? '<span class="badge badge-gold ml-2">Pamela Machado</span>' : ''}
                </h4>
                <div class="text-sm text-muted">
                  Responsável: <strong>${c.ownerName || 'Não informado'}</strong> • 
                  📱 WhatsApp: <strong>${c.phone || 'Sem telefone'}</strong> • 
                  ✉️ E-mail: <strong>${c.email || 'Sem e-mail'}</strong>
                </div>
                <div class="text-xs text-muted mt-1">
                  📅 Cadastrada em: <strong>${createdDateFormatted}</strong> • 
                  🔑 Senha da Profissional: <strong>${c.adminPin || '1234'}</strong>
                </div>
              </div>
            </div>
            <div class="flex-gap align-center flex-wrap">
              ${planBadge}
              <span class="badge ${c.active ? 'badge-success' : 'badge-danger'}">
                ${c.active ? 'Ativa no Sistema' : 'Pausada'}
              </span>
            </div>
          </div>

          <!-- Métricas de Uso da Empresa -->
          <div class="master-company-meta mt-3" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 0.75rem; background: var(--bg-card); padding: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle);">
            <div>💅 Procedimentos: <strong>${servicesCount}</strong> ${unpricedCount > 0 ? `<span class="text-warning text-xs">(${unpricedCount} sem preço)</span>` : '<span class="text-success text-xs">(com preço)</span>'}</div>
            <div>📅 Agendamentos Recebidos: <strong>${apptsCount}</strong></div>
            <div>👥 Clientes Atendidas: <strong>${clientsCount}</strong></div>
            <div>💰 Sinal PIX: <strong>${c.signalPercent || 50}%</strong> (${c.pixKey || 'Chave não config.'})</div>
          </div>

          <!-- Decisão de Cobrança da Pamela -->
          ${!isEclat ? `
            <div class="mt-2 text-xs" style="background: #f8fafc; padding: 0.6rem 0.8rem; border-radius: var(--radius-sm); border: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; flex-wrap: gap;">
              <div>
                <strong>Status de Assinatura:</strong> 
                ${c.planType === 'UNLIMITED' ? 'Acesso Ilimitado Liberado pela Pamela (Isenta de pagamento)' : `Mensalidade de <strong>R$ ${(c.monthlyFee || 49.9).toFixed(2).replace('.', ',')}</strong> • Vencimento: <strong>${c.dueDate ? new Date(c.dueDate).toLocaleDateString('pt-BR') : 'A definir'}</strong>`}
              </div>
              <div>
                <span class="badge ${c.paymentStatus === 'PAID' ? 'badge-success' : c.paymentStatus === 'OVERDUE' ? 'badge-danger' : 'badge-warning'}">
                  ${c.paymentStatus === 'PAID' ? '🟢 Pagamento em Dia' : c.paymentStatus === 'OVERDUE' ? '🔴 Pagamento Atrasado' : '🟡 Pagamento Pendente'}
                </span>
              </div>
            </div>
          ` : ''}

          <!-- Link Exclusivo da Empresa -->
          <div class="mt-3 flex-between flex-wrap" style="gap: 0.5rem; background: #faf8f5; padding: 0.6rem 0.8rem; border-radius: var(--radius-sm); border: 1px dashed var(--gold-border);">
            <div class="text-xs" style="word-break: break-all;">
              <span class="text-muted">🔗 Link exclusivo da empresa:</span> 
              <strong style="color: var(--gold-dark);">${shareLink}</strong>
            </div>
            <button class="btn btn-xs btn-gold-outline" onclick="window.adminPanel.copyCompanyLink('${c.id}')">
              📋 Copiar Link da Empresa
            </button>
          </div>

          <!-- Ações de Gerenciamento da Pamela (Administração sem invadir o portal dela) -->
          <div class="master-company-actions mt-3 flex-gap flex-wrap">
            ${!isEclat ? `
              <button class="btn btn-sm btn-gold" onclick="window.adminPanel.setCompanyUnlimited('${c.id}')">
                🌟 Liberar Ilimitado
              </button>
              <button class="btn btn-sm btn-gold-outline" onclick="window.adminPanel.openCompanyPlanModal('${c.id}')">
                💳 Definir Mensalidade
              </button>
              <button class="btn btn-sm btn-gold-outline" onclick="window.adminPanel.sendCompanyWhatsAppBilling('${c.id}')">
                💬 Cobrar / Mensagem WhatsApp
              </button>
              <button class="btn btn-sm ${c.active ? 'btn-outline-warning' : 'btn-outline-success'}" onclick="window.adminPanel.toggleCompany('${c.id}')">
                ${c.active ? '⏸️ Pausar / Bloquear' : '▶️ Desbloquear'}
              </button>
              <button class="btn btn-sm btn-link text-danger" onclick="window.adminPanel.deleteCompany('${c.id}')">
                🗑️ Excluir
              </button>
            ` : `
              <span class="text-xs text-muted font-semibold">Esta é a sua conta principal e não pode ser pausada ou excluída.</span>
            `}
          </div>
        </div>
      `;
    }).join('');
  }

  setCompanyUnlimited(companyId) {
    const comp = this.storage.getCompanyById(companyId);
    if (!comp) return;
    this.storage.updateCompanyPlan(companyId, {
      planType: 'UNLIMITED',
      paymentStatus: 'EXEMPT',
      active: true
    });
    this.notifications.showToast(`Conta de "${comp.name}" agora é ILIMITADA (Acesso VIP)!`, 'success');
    this.renderMasterCompaniesTab();
  }

  openCompanyPlanModal(companyId) {
    const comp = this.storage.getCompanyById(companyId);
    if (!comp) return;
    document.getElementById('plan-modal-company-id').value = comp.id;
    document.getElementById('plan-modal-company-name').value = `${comp.name} (${comp.ownerName || 'Responsável'})`;
    const planType = comp.planType || 'PAID_MONTHLY';
    document.getElementById('plan-modal-type').value = planType;
    document.getElementById('plan-modal-fee').value = comp.monthlyFee !== undefined ? comp.monthlyFee : 49.90;
    document.getElementById('plan-modal-due-date').value = comp.dueDate || '';
    document.getElementById('plan-modal-payment-status').value = comp.paymentStatus || 'PENDING';
    this.onPlanTypeChange(planType);
    const modal = document.getElementById('company-plan-modal');
    if (modal) modal.classList.add('active');
  }

  closeCompanyPlanModal() {
    const modal = document.getElementById('company-plan-modal');
    if (modal) modal.classList.remove('active');
  }

  onPlanTypeChange(planType) {
    const paidFields = document.getElementById('plan-modal-paid-fields');
    if (paidFields) {
      paidFields.style.display = (planType === 'PAID_MONTHLY' || planType === 'TRIAL') ? 'block' : 'none';
    }
  }

  saveCompanyPlan() {
    const id = document.getElementById('plan-modal-company-id').value;
    const planType = document.getElementById('plan-modal-type').value;
    const monthlyFee = parseFloat(document.getElementById('plan-modal-fee').value) || 49.90;
    const dueDate = document.getElementById('plan-modal-due-date').value;
    const paymentStatus = document.getElementById('plan-modal-payment-status').value;

    this.storage.updateCompanyPlan(id, {
      planType,
      monthlyFee,
      dueDate,
      paymentStatus,
      active: planType !== 'BLOCKED'
    });

    this.notifications.showToast('Decisão de plano e cobrança salva com sucesso!', 'success');
    this.closeCompanyPlanModal();
    this.renderMasterCompaniesTab();
  }

  sendCompanyWhatsAppBilling(companyId) {
    const comp = this.storage.getCompanyById(companyId);
    if (!comp || !comp.phone) {
      this.notifications.showToast('Esta empresa não tem WhatsApp cadastrado.', 'warning');
      return;
    }
    const eclatComp = this.storage.getCompanyById('emp-eclat');
    const pixInfo = eclatComp && eclatComp.pixKey ? `Chave PIX para pagamento: *${eclatComp.pixKey}*` : '';
    const feeStr = (comp.monthlyFee || 49.90).toFixed(2).replace('.', ',');
    const dueStr = comp.dueDate ? new Date(comp.dueDate).toLocaleDateString('pt-BR') : 'breve';

    const msg = `Olá, *${comp.ownerName || comp.name}*! Tudo bem?\n\nAqui é a Pamela da plataforma de agendamentos.\nInformamos que a mensalidade do seu aplicativo (*${comp.name}*) está programada para vencer em *${dueStr}* no valor de *R$ ${feeStr}*.\n\n${pixInfo}\n\nAssim que efetuar o pagamento, por favor envie o comprovante por aqui para manter seu app sempre ativo e recebendo agendamentos! 💖`;

    window.open(`https://api.whatsapp.com/send?phone=55${comp.phone.replace(/\D/g, '')}&text=${encodeURIComponent(msg)}`, '_blank');
  }

  toggleCompany(companyId) {
    this.storage.toggleCompanyStatus(companyId);
    this.renderMasterCompaniesTab();
    this.notifications.showToast('Status da empresa alterado!', 'info');
  }

  deleteCompany(companyId) {
    if (confirm('Tem certeza de que deseja remover esta empresa e todos os seus dados da plataforma?')) {
      try {
        this.storage.deleteCompany(companyId);
        this.renderMasterCompaniesTab();
        this.notifications.showToast('Empresa removida com sucesso.', 'info');
      } catch (e) {
        this.notifications.showToast(e.message, 'error');
      }
    }
  }

  openShareCompanyLink(slugOrId) {
    const url = `${window.location.origin}${window.location.pathname}?c=${slugOrId}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        this.notifications.showToast(`Link exclusivo da empresa copiado: ${url}`, 'success');
      });
    } else {
      prompt('Link exclusivo de agendamento desta empresa:', url);
    }
  }

  // --- MODAL & LINK DE CADASTRO DE EMPRESA ---
  getCompanyRegisterLink() {
    const origin = window.location.origin;
    const pathname = window.location.pathname.replace(/\/$/, '');
    return `${origin}${pathname}/?cadastro=empresa`;
  }

  copyCompanyRegisterLink() {
    const link = this.getCompanyRegisterLink();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(link).then(() => {
        this.notifications.showToast('Link de cadastro copiado! Envie para as profissionais pelo WhatsApp. ✨', 'success');
      }).catch(() => {
        prompt('Copie o link abaixo para enviar às profissionais:', link);
      });
    } else {
      prompt('Copie o link abaixo para enviar às profissionais:', link);
    }
  }

  shareCompanyRegisterWhatsApp() {
    const link = this.getCompanyRegisterLink();
    const text = 
      `✨ *ÉCLAT • PLATAFORMA DE AGENDAMENTOS* ✨\n\n` +
      `Olá! Convido você a cadastrar o seu espaço de atendimento no aplicativo *Éclat*!\n\n` +
      `💅 Tenha sua própria página exclusiva para suas clientes agendarem\n` +
      `⏰ Defina seus procedimentos, preços e dias de atendimento\n` +
      `💰 Receba sinal de 50% direto na sua chave PIX\n` +
      `🤖 Robô automático de lembretes pelo WhatsApp\n\n` +
      `👉 *Cadastre seu espaço agora mesmo:* \n${link}\n\n` +
      `É super rápido e fácil! 🥰🌸`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  }

  openRegisterCompanyModal() {
    const modal = document.getElementById('register-company-modal');
    if (modal) modal.classList.add('active');
  }

  closeRegisterCompanyModal() {
    const modal = document.getElementById('register-company-modal');
    if (modal) modal.classList.remove('active');
  }

  async submitRegisterCompany() {
    const name = document.getElementById('reg-company-name').value.trim();
    const ownerName = document.getElementById('reg-owner-name').value.trim();
    const phone = document.getElementById('reg-phone').value.replace(/\D/g, '');
    const email = document.getElementById('reg-email').value.trim();
    const tagline = document.getElementById('reg-tagline').value.trim();
    const pixKey = document.getElementById('reg-pix-key').value.trim();
    const pin = document.getElementById('reg-admin-pin').value.trim() || '1234';

    if (!name || !ownerName || !phone) {
      this.notifications.showToast('Preencha os campos obrigatórios (Nome da Empresa, Responsável e WhatsApp).', 'warning');
      return;
    }

    const modalChecked = Array.from(document.querySelectorAll('input[name="reg-modules"]:checked')).map(el => el.value);
    if (document.querySelectorAll('input[name="reg-modules"]').length > 0 && modalChecked.length === 0) {
      this.notifications.showToast('Selecione pelo menos 1 área/módulo que você atende (Unhas, Cílios ou Sobrancelhas).', 'warning');
      return;
    }

    const created = this.storage.createCompany({
      name,
      ownerName,
      phone,
      email,
      tagline,
      pixKey,
      adminPin: pin,
      enabledModules: modalChecked.length > 0 ? modalChecked : ['nails', 'cilios', 'sobrancelhas']
    });

    if (typeof this.storage.upsertCompanyToCloud === 'function') {
      await this.storage.upsertCompanyToCloud(created);
    }

    this.notifications.showToast(`Empresa "${created.name}" cadastrada com sucesso!`, 'success');
    this.closeRegisterCompanyModal();

    // Se estiver logado como Super Admin, atualiza a lista de empresas
    if (this.authRole === 'SUPER_ADMIN') {
      this.renderMasterCompaniesTab();
    } else {
      // Define como a empresa ativa e já entra logada no painel dela
      this.storage.setActiveCompanyId(created.id);
      this.isAuthenticated = true;
      this.authRole = 'COMPANY_ADMIN';
      try {
        localStorage.setItem('eclat_admin_logged_in', 'true');
        localStorage.setItem('eclat_admin_role', 'COMPANY_ADMIN');
        localStorage.setItem('eclat_last_view', 'view-admin');
        localStorage.setItem('eclat_last_admin_tab', 'dashboard');
      } catch (e) {}
      if (window.clientApp) {
        window.clientApp.renderHeader();
        window.clientApp.renderHomeServices();
      }
      this.openAdminPanel('dashboard');
    }
  }

  async submitInlineRegisterCompany(event) {
    if (event) event.preventDefault();
    const nameEl = document.getElementById('inline-reg-name');
    const ownerEl = document.getElementById('inline-reg-owner');
    const phoneEl = document.getElementById('inline-reg-phone');
    const pixEl = document.getElementById('inline-reg-pix');
    const pinEl = document.getElementById('inline-reg-pin');

    const name = nameEl ? nameEl.value.trim() : '';
    const ownerName = ownerEl ? ownerEl.value.trim() : '';
    const phone = phoneEl ? phoneEl.value.replace(/\D/g, '') : '';
    const pixKey = pixEl ? pixEl.value.trim() : '';
    const pin = pinEl ? pinEl.value.trim() : '1234';

    if (!name || !ownerName || !phone) {
      this.notifications.showToast('Preencha os campos obrigatórios (Nome do Espaço, Responsável e WhatsApp).', 'warning');
      return;
    }

    const inlineChecked = Array.from(document.querySelectorAll('input[name="inline-reg-modules"]:checked')).map(el => el.value);
    if (document.querySelectorAll('input[name="inline-reg-modules"]').length > 0 && inlineChecked.length === 0) {
      this.notifications.showToast('Selecione pelo menos 1 área/módulo que você atende (Unhas, Cílios ou Sobrancelhas).', 'warning');
      return;
    }

    const created = this.storage.createCompany({
      name,
      ownerName,
      phone,
      pixKey,
      adminPin: pin || '1234',
      enabledModules: inlineChecked.length > 0 ? inlineChecked : ['nails', 'cilios', 'sobrancelhas']
    });

    if (typeof this.storage.upsertCompanyToCloud === 'function') {
      await this.storage.upsertCompanyToCloud(created);
    }

    this.notifications.showToast(`Parabéns, ${ownerName}! O espaço "${created.name}" foi cadastrado e você já entrou no seu painel! 🎉`, 'success');

    if (this.authRole === 'SUPER_ADMIN') {
      this.renderMasterCompaniesTab();
    } else {
      this.storage.setActiveCompanyId(created.id);
      this.isAuthenticated = true;
      this.authRole = 'COMPANY_ADMIN';
      try {
        localStorage.setItem('eclat_admin_logged_in', 'true');
        localStorage.setItem('eclat_admin_role', 'COMPANY_ADMIN');
        localStorage.setItem('eclat_last_view', 'view-admin');
        localStorage.setItem('eclat_last_admin_tab', 'dashboard');
      } catch (e) {}
      if (window.clientApp) {
        window.clientApp.renderHeader();
        window.clientApp.renderHomeServices();
      }
      this.openAdminPanel('dashboard');
    }
  }

  // Salvar PIN Master do Super Admin
  saveSuperAdminPinSettings() {
    const newPin = document.getElementById('master-admin-new-pin').value.trim();
    if (!newPin || newPin.length < 4) {
      this.notifications.showToast('O PIN Master deve ter pelo menos 4 caracteres.', 'warning');
      return;
    }
    this.storage.updatePlatformSettings({ superAdminPin: newPin });
    this.notifications.showToast('PIN Master do Super Admin atualizado com sucesso!', 'success');
  }

  // --- 1. DASHBOARD GERAL DA EMPRESA ATIVA ---
  renderDashboard() {
    const comp = this.storage.getActiveCompany();
    const appts = this.storage.getAppointments();
    const todayStr = new Date().toISOString().split('T')[0];
    const todayAppts = appts.filter(a => a.date === todayStr && a.status !== 'CANCELLED');
    const clients = this.storage.getClients();
    const remindersInWindow = this.storage.getMaintenanceRemindersInWindow(10, 30);
    const fin = this.storage.getFinancialReport('MONTH');

    const kpiToday = document.getElementById('kpi-today-appts');
    const kpiMonth = document.getElementById('kpi-month-revenue');
    const kpiClients = document.getElementById('kpi-total-clients');
    const kpiAlerts = document.getElementById('kpi-maintenance-alerts');

    if (kpiToday) kpiToday.textContent = todayAppts.length;
    if (kpiMonth) kpiMonth.textContent = `R$ ${fin.totalRevenueActual.toFixed(2).replace('.', ',')}`;
    if (kpiClients) kpiClients.textContent = clients.length;
    if (kpiAlerts) kpiAlerts.textContent = remindersInWindow.length;

    const titleEl = document.getElementById('dashboard-company-title');
    if (titleEl) titleEl.textContent = `Painel de Controle • ${comp.name}`;

    const nextApptsContainer = document.getElementById('dashboard-today-list');
    if (nextApptsContainer) {
      if (todayAppts.length === 0) {
        nextApptsContainer.innerHTML = '<div class="empty-state">Nenhum atendimento agendado para hoje. Aproveite para planejar seus conteúdos e divulgar seu link! 🌸</div>';
      } else {
        nextApptsContainer.innerHTML = todayAppts.map(a => this.renderAppointmentCardHtml(a, true)).join('');
      }
    }

    // Atualizar input do link exclusivo da empresa para compartilhar
    const shareUrlInput = document.getElementById('company-exclusive-url');
    if (shareUrlInput) {
      shareUrlInput.value = this.storage.getCompanyShareLink(comp.id);
    }

    // Renderizar widget de lembretes automáticos de 20 dias (Maria, etc.)
    this.renderAutomatic20DayReminderWidget(comp);
  }

  renderAutomatic20DayReminderWidget(comp) {
    const container = document.getElementById('dashboard-auto-reminders-container');
    if (!container) return;

    const gallery = this.storage.getGallery();
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const todayStr = now.toISOString().split('T')[0];
    const nowDate = new Date(todayStr + 'T00:00:00');

    const dueReminders = [];
    gallery.forEach(item => {
      const appDateStr = item.applicationDate ? item.applicationDate.split('T')[0] : todayStr;
      const appDate = new Date(appDateStr + 'T00:00:00');
      const daysPassed = Math.round((nowDate - appDate) / (1000 * 60 * 60 * 24));
      const targetDays = item.maintenanceDays || 20;
      const maintStatus = this.storage.getClientMaintenanceStatus(item.clientPhone, item.clientName);
      const hasBookedAfter = maintStatus ? maintStatus.hasBookedAfter : false;

      if (!hasBookedAfter && daysPassed >= targetDays) {
        dueReminders.push({
          ...item,
          daysPassed,
          targetDays
        });
      }
    });

    if (dueReminders.length === 0) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = `
      <div class="admin-card mb-4" style="background: linear-gradient(135deg, #FFFDF8 0%, #FEF3C7 100%); border: 1.5px solid #F59E0B; border-radius: var(--radius-md); padding: 1.25rem; box-shadow: 0 4px 15px rgba(245, 158, 11, 0.15);">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.75rem;">
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <span class="badge" style="background: #D97706; color: #FFFFFF; font-weight: 700; padding: 0.35rem 0.8rem; font-size: 0.82rem;">
              ⚡ Robô de Lembretes Automáticos (20 Dias)
            </span>
            <span style="font-weight: 700; color: #92400E; font-size: 0.95rem;">
              ${dueReminders.length} ${dueReminders.length === 1 ? 'cliente pronta' : 'clientes prontas'} para retorno!
            </span>
          </div>
          <button class="btn btn-sm btn-gold" onclick="window.adminPanel.switchTab('maintenance')">
            Ver em Validade / Manutenção →
          </button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
          ${dueReminders.map(r => `
            <div style="background: #FFFFFF; border-radius: 8px; padding: 0.85rem 1.1rem; display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; border: 1px solid #FDE68A;">
              <div>
                <strong style="color: #1F2937; font-size: 1rem;">${r.clientName}</strong> 
                <span style="color: #6B7280; font-size: 0.85rem;">(${r.clientPhone})</span>
                <div style="font-size: 0.84rem; color: #B45309; margin-top: 0.2rem;">
                  💅 <strong>${r.technique}</strong> realizada há <strong>${r.daysPassed} dias</strong> • Retorno pendente de agendamento!
                </div>
              </div>
              <div style="display: flex; gap: 0.5rem; align-items: center;">
                <button class="btn btn-sm btn-whatsapp" onclick="window.adminPanel.sendSingleAutomaticReminder('${r.clientPhone}', '${r.clientName || ''}')">
                  💬 Disparar Lembrete VIP
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  sendSingleAutomaticReminder(clientPhone, clientNameParam = null) {
    const comp = this.storage.getActiveCompany() || { name: 'Éclat Nail Design', slug: 'eclat', id: 'emp-eclat' };
    const link = this.storage.getCompanyShareLink(comp.id);
    const maintStatus = this.storage.getClientMaintenanceStatus(clientPhone, clientNameParam);
    const proc = maintStatus?.latestProc;
    const clientName = clientNameParam || proc?.clientName || 'Maravilhosa';
    const technique = proc?.serviceName || 'Banho de Gel / Alongamento';
    const daysPassed = maintStatus ? maintStatus.daysPassed : 20;

    const text = 
      `✨ *${comp.name.toUpperCase()}* ✨\n` +
      `*Lembrete de Manutenção & Cuidado*\n\n` +
      `Olá, *${clientName}*! Tudo bem? 💖\n\n` +
      `Hoje completam-se *${daysPassed} dias* desde o seu procedimento de *${technique}*!\n\n` +
      `Para garantir unhas sempre impecáveis, saudáveis e com a estrutura perfeita, esse é o período ideal para fazer a sua manutenção.\n\n` +
      `💅 *Escolha seu melhor horário pelo link exclusivo:*\n` +
      `👉 ${link}\n\n` +
      `Te espero com muito carinho para renovar suas unhas! 🥰🌸`;

    const botBase = (typeof this.storage.getBotApiUrl === 'function') ? this.storage.getBotApiUrl() : '';
    // Tenta primeiro enviar direto pelo Robô Oficial do Site (sem precisar clicar)
    fetch(`${botBase}/api/whatsapp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: clientPhone, message: text })
    }).then(r => r.json()).then(res => {
      if (res && res.success) {
        this.notifications.showToast(`🎉 Mensagem enviada 100% SOZINHA pelo robô para ${clientName}!`, 'success');
      } else {
        window.open(`https://api.whatsapp.com/send?phone=55${clientPhone.replace(/\D/g, '')}&text=${encodeURIComponent(text)}`, '_blank');
        this.notifications.showToast(`Lembrete preparado no WhatsApp para ${clientName}!`, 'info');
      }
    }).catch(() => {
      window.open(`https://api.whatsapp.com/send?phone=55${clientPhone.replace(/\D/g, '')}&text=${encodeURIComponent(text)}`, '_blank');
      this.notifications.showToast(`Lembrete aberto no WhatsApp para ${clientName}!`, 'success');
    });
  }

  copyCompanyLink(companyId = null) {
    const comp = companyId ? this.storage.getCompanyById(companyId) : this.storage.getActiveCompany();
    if (!comp) return;
    const link = this.storage.getCompanyShareLink(comp.id);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(link).then(() => {
        this.notifications.showToast(`Link exclusivo de "${comp.name}" copiado com sucesso!`, 'success');
      }).catch(() => {
        prompt('Copie o link abaixo:', link);
      });
    } else {
      prompt('Copie o link abaixo:', link);
    }
  }

  shareCompanyLinkWhatsApp(companyId = null) {
    const comp = companyId ? this.storage.getCompanyById(companyId) : this.storage.getActiveCompany();
    const cName = comp && comp.name ? comp.name : 'Éclat Nail Design';
    const cId = comp && comp.id ? comp.id : 'emp-eclat';
    const link = this.storage.getCompanyShareLink(cId);

    const text = 
      `✨ *${cName.toUpperCase()}* ✨\n` +
      `*Agendamento Online Exclusivo*\n\n` +
      `Olá, maravilhosa! Tudo bem? 💖\n\n` +
      `Para sua comodidade e praticidade, agora você pode agendar seu horário com rapidez direto pelo nosso aplicativo oficial:\n\n` +
      `💅 *Clique no link abaixo para agendar:*\n` +
      `👉 ${link}\n\n` +
      `✨ Escolha seu procedimento desejado\n` +
      `📅 Veja os melhores dias e horários livres\n` +
      `💎 Garanta seu momento exclusivo de autocuidado e beleza!\n\n` +
      `Te espero com muito carinho! 🥰🌸`;

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  }

  // --- 2. GESTÃO DE AGENDAMENTOS ---
  setAppointmentFilter(filterValue) {
    const select = document.getElementById('admin-appt-filter');
    if (select) select.value = filterValue;
    this.renderAppointmentsTab();
  }

  renderAppointmentsTab() {
    const filter = document.getElementById('admin-appt-filter')?.value || 'ALL';
    let appts = this.storage.getAppointments();
    const todayStr = new Date().toISOString().split('T')[0];

    // Atualiza pills visuais
    const pills = document.querySelectorAll('.appt-filter-pill');
    pills.forEach(p => {
      p.classList.toggle('active', p.getAttribute('data-appt-filter') === filter);
    });

    if (filter === 'TODAY') {
      appts = appts.filter(a => a.date === todayStr);
    } else if (filter === 'CONFIRMED') {
      appts = appts.filter(a => a.status === 'CONFIRMED');
    } else if (filter === 'COMPLETED') {
      appts = appts.filter(a => a.status === 'COMPLETED');
    } else if (filter === 'UPCOMING') {
      appts = appts.filter(a => a.date >= todayStr && a.status === 'CONFIRMED');
    } else if (filter === 'PENDING_SIGNAL') {
      appts = appts.filter(a => a.signalStatus === 'PENDING' && a.status !== 'CANCELLED');
    } else if (filter === 'CANCELLED') {
      appts = appts.filter(a => a.status === 'CANCELLED');
    }

    const container = document.getElementById('admin-appts-list');
    if (!container) return;

    if (appts.length === 0) {
      container.innerHTML = '<div class="empty-state">Nenhum agendamento encontrado para este filtro nesta empresa.</div>';
      return;
    }

    // SEMPRE O ÚLTIMO AGENDAMENTO EM CIMA (Ordem decrescente de data/hora ou criação)
    appts.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : new Date(`${a.date}T${a.time || '00:00'}`).getTime();
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : new Date(`${b.date}T${b.time || '00:00'}`).getTime();
      return timeB - timeA;
    });

    container.innerHTML = appts.map(a => this.renderAppointmentCardHtml(a)).join('');
  }

  renderAppointmentCardHtml(a, compact = false) {
    const isConfirmedSignal = a.signalStatus === 'CONFIRMED' || a.signalStatus === 'INTEGRATED';
    const isCompleted = a.status === 'COMPLETED';
    const isCancelled = a.status === 'CANCELLED';

    let signalBadge = '';
    if (a.signalStatus === 'INTEGRATED') {
      signalBadge = '<span class="badge badge-success">Sinal Pago via Gateway</span>';
    } else if (a.signalStatus === 'CONFIRMED') {
      signalBadge = '<span class="badge badge-success">Sinal Confirmado</span>';
    } else {
      signalBadge = '<span class="badge badge-warning">Aguardando Comprovante</span>';
    }

    let statusBadge = '';
    if (isCompleted) {
      statusBadge = '<span class="badge badge-primary">✨ Concluído</span>';
    } else if (isCancelled) {
      const isClientReq = a.cancelledBy === 'CLIENT_REQUEST' || (a.cancellationReason && a.cancellationReason.toLowerCase().includes('cliente'));
      if (isClientReq) {
        statusBadge = '<span class="badge" style="background: #FEE2E2; color: #991B1B; border: 1.5px solid #FCA5A5; font-weight: 700;">❌ Desmarcado a Pedido da Cliente</span>';
      } else {
        statusBadge = '<span class="badge badge-danger">❌ Cancelado</span>';
      }
    } else {
      statusBadge = '<span class="badge badge-gold">📅 Agendado</span>';
    }

    const pTotal = Number(a.priceTotal || 0);
    const pSignal = Number(a.signalValue || 0);
    const pDiscount = Number(a.discount || 0);
    const remaining = pTotal - pSignal - pDiscount;

    return `
      <div class="admin-card appt-item-card ${isCancelled ? 'cancelled' : ''}">
        <div class="appt-card-header">
          <div>
            <span class="appt-time-badge">⏰ ${a.time}</span>
            <span class="appt-date-label">📅 ${this.notifications.formatDate(a.date)}</span>
          </div>
          <div>
            ${signalBadge}
            ${statusBadge}
          </div>
        </div>

        <div class="appt-card-body">
          <div class="appt-client-info">
            <h4 class="appt-client-name">${a.clientName}</h4>
            <div class="appt-client-phone">
              <a href="https://wa.me/55${a.clientPhone.replace(/\D/g, '')}" target="_blank" class="link-wa">
                📱 ${a.clientPhone} (Abrir WhatsApp)
              </a>
            </div>
            ${a.notes ? `<p class="appt-notes">📝 <em>${a.notes}</em></p>` : ''}
          </div>

          <div class="appt-service-info">
            <strong>${a.serviceName}</strong> (~${a.duration} min)
            <div class="appt-fin-detail">
              <span>Total: R$ ${pTotal.toFixed(2).replace('.', ',')}</span> • 
              <span>Sinal: R$ ${pSignal.toFixed(2).replace('.', ',')}</span> • 
              <span>Restante: R$ ${remaining.toFixed(2).replace('.', ',')} (${a.remainingStatus === 'PAID' ? 'Pago' : 'Pendente'})</span>
            </div>
          </div>
        </div>

        <div class="appt-card-actions" style="display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap;">
          ${!isCancelled && !isCompleted ? `
            ${!isConfirmedSignal ? `
              <button class="btn btn-sm btn-outline-success" onclick="window.adminPanel.updateSignalStatus('${a.id}', 'CONFIRMED')">
                ✅ Confirmar Sinal
              </button>
            ` : ''}

            ${a.remainingStatus !== 'PAID' ? `
              <button class="btn btn-sm btn-outline-primary" onclick="window.adminPanel.markRemainingPaid('${a.id}')">
                💵 Receber Restante
              </button>
            ` : ''}

            <button class="btn btn-sm btn-gold" onclick="window.adminPanel.completeAppointment('${a.id}')">
              🌸 Concluir Atendimento
            </button>

            <!-- A empresa desmarca a pedido da cliente -->
            <button class="btn btn-sm" style="background: #FFF1F2; color: #BE123C; border: 1.5px solid #FDA4AF; font-weight: 700; border-radius: var(--radius-sm); padding: 0.45rem 0.85rem;" onclick="window.adminPanel.cancelAppointmentByClientRequest('${a.id}')" title="A empresa desmarca o horário a pedido da cliente e libera a vaga na agenda">
              ❌ Desmarcar a Pedido da Cliente
            </button>
          ` : ''}

          ${isCancelled ? `
            <div style="display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; background: #FFF5F5; padding: 0.6rem 0.9rem; border-radius: 6px; border: 1px solid #FECACA; width: 100%;">
              <span class="text-sm font-semibold" style="color: #991B1B;">
                ❌ Horário liberado na agenda (${a.cancellationReason || 'Desmarcado a pedido da cliente'})
              </span>
              <button class="btn btn-xs btn-whatsapp" style="margin-left: auto;" onclick="window.adminPanel.notifyClientCancellationWhatsApp('${a.id}')">
                💬 Enviar Confirmação de Cancelamento no WhatsApp
              </button>
            </div>
          ` : ''}

          ${isCompleted ? `
            <span class="text-sm text-success font-semibold">✨ Procedimento concluído (Lembrete de manutenção registrado)</span>
          ` : ''}
        </div>
      </div>
    `;
  }

  updateSignalStatus(id, newStatus) {
    this.storage.updateAppointmentStatus(id, { signalStatus: newStatus });
    this.notifications.showToast('Status do sinal atualizado!', 'success');
    this.renderAppointmentsTab();
    this.renderDashboard();
  }

  markRemainingPaid(id) {
    this.storage.updateAppointmentStatus(id, { remainingStatus: 'PAID' });
    this.notifications.showToast('Pagamento restante registrado!', 'success');
    this.renderAppointmentsTab();
    this.renderDashboard();
  }

  completeAppointment(id) {
    this.storage.updateAppointmentStatus(id, {
      status: 'COMPLETED',
      remainingStatus: 'PAID',
      signalStatus: 'CONFIRMED'
    });
    this.notifications.showToast('Atendimento concluído! Data do procedimento e prazo de manutenção registrados com sucesso.', 'success');
    this.renderAppointmentsTab();
    this.renderDashboard();
  }

  cancelAppointment(id) {
    this.cancelAppointmentByClientRequest(id);
  }

  cancelAppointmentByClientRequest(id) {
    const comp = this.storage.getActiveCompany();
    const appts = this.storage.getAppointments();
    const appt = appts.find(a => a.id === id);
    if (!appt) return;

    const dateFormatted = this.notifications.formatDate(appt.date);
    const confirmMsg = `Deseja desmarcar o atendimento de "${appt.clientName}" (${dateFormatted} às ${appt.time}) a pedido da cliente?\n\nO horário será imediatamente liberado na agenda do aplicativo.`;
    
    if (confirm(confirmMsg)) {
      this.storage.updateAppointmentStatus(id, { 
        status: 'CANCELLED',
        cancelledBy: 'CLIENT_REQUEST',
        cancellationReason: 'Desmarcado a pedido da cliente',
        notes: `Horário desmarcado a pedido da cliente em ${new Date().toLocaleDateString('pt-BR')}.`,
        cancelledAt: new Date().toISOString()
      });

      this.notifications.showToast(`Horário de ${appt.clientName} desmarcado a pedido da cliente! Horário liberado na agenda.`, 'info');
      this.renderAppointmentsTab();
      this.renderDashboard();
      this.renderMaintenanceTab();

      // Pergunta se deseja enviar mensagem no WhatsApp confirmando o cancelamento
      setTimeout(() => {
        if (confirm(`Deseja enviar uma mensagem no WhatsApp para ${appt.clientName} confirmando que o horário foi desmarcado a pedido dela?`)) {
          this.notifyClientCancellationWhatsApp(id);
        }
      }, 350);
    }
  }

  notifyClientCancellationWhatsApp(id) {
    const comp = this.storage.getActiveCompany() || { name: 'Éclat Nail Design', slug: 'eclat', id: 'emp-eclat' };
    const appts = this.storage.getAppointments();
    const appt = appts.find(a => a.id === id);
    if (!appt || !appt.clientPhone) return;

    const link = this.storage.getCompanyShareLink(comp.id);
    const dateFormatted = this.notifications.formatDate(appt.date);

    const text = 
      `✨ *${comp.name.toUpperCase()}* ✨\n` +
      `*Confirmação de Cancelamento*\n\n` +
      `Olá, *${appt.clientName}*! Tudo bem? 💖\n\n` +
      `Confirmamos que o seu agendamento de *${appt.serviceName}* do dia *${dateFormatted} às ${appt.time}* foi *desmarcado a seu pedido* com sucesso.\n\n` +
      `O seu horário foi liberado no sistema. Quando desejar escolher uma nova data para o seu retorno, acesse nosso link exclusivo:\n` +
      `👉 ${link}\n\n` +
      `Estaremos sempre à sua disposição com muito carinho! 🥰🌸`;

    window.open(`https://api.whatsapp.com/send?phone=55${appt.clientPhone.replace(/\D/g, '')}&text=${encodeURIComponent(text)}`, '_blank');
  }

  openManualBookingModal() {
    const modal = document.getElementById('manual-booking-modal');
    if (!modal) return;

    const select = document.getElementById('manual-service-select');
    const services = this.storage.getServices(true);
    select.innerHTML = services.map(s => {
      const sPrice = Number(s.price || 0);
      return `<option value="${s.id}">${s.name} - R$ ${sPrice.toFixed(2).replace('.', ',')} (Prazo Maint: ${s.maintenanceDays || 21}d)</option>`;
    }).join('');

    const dateInput = document.getElementById('manual-date-input');
    dateInput.value = new Date().toISOString().split('T')[0];

    modal.classList.add('active');
  }

  closeManualBookingModal() {
    const modal = document.getElementById('manual-booking-modal');
    if (modal) modal.classList.remove('active');
  }

  submitManualBooking() {
    const name = document.getElementById('manual-client-name').value.trim();
    const phone = document.getElementById('manual-client-phone').value.replace(/\D/g, '');
    const serviceId = document.getElementById('manual-service-select').value;
    const date = document.getElementById('manual-date-input').value;
    const time = document.getElementById('manual-time-input').value;
    const signalPaid = document.getElementById('manual-signal-checkbox').checked;
    const notes = document.getElementById('manual-notes-input').value.trim();

    if (!name || !date || !time) {
      this.notifications.showToast('Preencha os campos obrigatórios (Nome, Data e Horário).', 'warning');
      return;
    }

    if (!phone || phone.length < 10) {
      this.notifications.showToast('⚠️ O WhatsApp da cliente é OBRIGATÓRIO (com DDD) para agendar!', 'warning');
      document.getElementById('manual-client-phone').focus();
      return;
    }

    const service = this.storage.getServiceById(serviceId);
    if (!service) return;

    if (this.storage.isSlotOccupied(date, time, service.duration)) {
      this.notifications.showToast('Atenção: Já existe um agendamento ou bloqueio nesse mesmo horário!', 'error');
      return;
    }

    try {
      this.storage.createAppointment({
        clientName: name,
        clientPhone: phone,
        serviceId: service.id,
        serviceName: service.name,
        date: date,
        time: time,
        duration: service.duration,
        priceTotal: service.price,
        signalValue: service.price * 0.5,
        discount: 0,
        signalStatus: signalPaid ? 'CONFIRMED' : 'PENDING',
        remainingStatus: 'PENDING',
        notes: notes ? `(Agendado Manualmente) ${notes}` : '(Agendado Manualmente)'
      });

      this.notifications.showToast('Agendamento manual salvo com sucesso! Horário bloqueado.', 'success');
      this.closeManualBookingModal();
      this.renderAppointmentsTab();
      this.renderDashboard();
    } catch (e) {
      this.notifications.showToast(e.message, 'error');
    }
  }

  // --- 3. SERVIÇOS & PREÇOS DA EMPRESA (DIVIDIDOS NOS MÓDULOS NAILS, CÍLIOS E SOBRANCELHAS) ---
  renderServicesTab() {
    const container = document.getElementById('admin-services-list');
    if (!container) return;

    try {
      const comp = this.storage.getActiveCompany() || { id: 'emp-eclat', name: 'Éclat Nail Design' };
      const services = this.storage.getServices() || [];
      const hasUnpriced = services.some(s => {
        const p = Number(s.price || 0);
        return isNaN(p) || p <= 0;
      });

      const allModules = this.storage.getModulesList(false) || [];
      const enabledIds = this.storage.getEnabledModules(comp);

      const moduleSelectorCard = `
        <div class="admin-card mb-3" style="background: #FFFDF9; border: 1px solid var(--gold-border); border-radius: 10px; padding: 1rem;">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem;">
            <div>
              <strong style="color: var(--gold-dark); font-size: 0.95rem;">🎛️ Áreas / Módulos Ativos no Seu App</strong>
              <p class="text-xs text-muted" style="margin: 0.2rem 0 0 0;">Marque só as áreas que você atende. O que desmarcar não aparece para suas clientes:</p>
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 0.55rem;">
              ${allModules.map(m => {
                const isChecked = enabledIds.includes(m.id);
                return `
                  <label style="display: inline-flex; align-items: center; gap: 0.4rem; background: ${isChecked ? '#FEF3C7' : '#FFFFFF'}; border: 1px solid ${isChecked ? 'var(--gold-primary)' : 'var(--border-subtle)'}; padding: 0.4rem 0.75rem; border-radius: 8px; cursor: pointer; font-size: 0.85rem; font-weight: 600;">
                    <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="window.adminPanel.onToggleCompanyModule('${m.id}', this)">
                    ${m.icon} ${m.name}
                  </label>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;

      const alertBanner = hasUnpriced ? `
        <div class="alert-box mb-3 p-3" style="background: #FFFBEB; border-left: 4px solid var(--gold-primary); border-radius: var(--radius-sm);">
          <strong style="color: #92400E;">💡 Seus Procedimentos Organizados por Módulos:</strong>
          <p class="text-xs mt-1" style="color: #78350F; line-height: 1.45;">
            Cada módulo liberado tem seu <strong>link exclusivo</strong> para você compartilhar com as clientes!
            Clique em <strong>"✏️ Editar Preço/Dados"</strong> para definir seus valores.
          </p>
        </div>
      ` : '';

      const modules = this.storage.getModulesList(true) || [];

      const modulesHtml = modules.map(mod => {
        const modServices = services.filter(s => (s.module || 'nails') === mod.id);
        const modLink = this.storage.getCompanyShareLink(comp.id, mod.id);

        const itemsHtml = modServices.length > 0 ? modServices.map(s => {
          const priceNum = Number(s.price || 0);
          const isUnpriced = isNaN(priceNum) || priceNum <= 0;
          const priceBadge = isUnpriced
            ? `<span class="badge" style="background: #FEF3C7; color: #92400E; font-weight: 700; padding: 0.35rem 0.65rem; border-radius: 4px;">⚠️ Sem Preço (Clique em Editar)</span>`
            : `<span>💰 <strong>R$ ${priceNum.toFixed(2).replace('.', ',')}</strong></span>
               <span>Sinal (50%): <strong>R$ ${(priceNum * 0.5).toFixed(2).replace('.', ',')}</strong></span>`;

          return `
            <div class="admin-card service-manage-card ${!s.active ? 'service-inactive' : ''}" style="margin-bottom: 0.75rem;">
              <div class="service-manage-photo">
                <img src="${s.photoUrl || './assets/icons/icon.svg'}" alt="${s.name || ''}" onerror="this.src='./assets/icons/icon.svg'">
              </div>
              <div class="service-manage-info">
                <div class="flex-between">
                  <h4 class="service-manage-title">${s.name || 'Procedimento'}</h4>
                  <span class="badge ${s.active ? 'badge-success' : 'badge-secondary'}">
                    ${s.active ? 'Ativo no App' : 'Desativado'}
                  </span>
                </div>
                <p class="text-sm text-muted">${s.description || ''}</p>
                <div class="service-manage-meta flex-wrap mt-2">
                  <span>⏱️ <strong>${s.duration || 60} min</strong></span>
                  ${priceBadge}
                  <span class="badge badge-gold" title="Prazo configurado para retorno">
                    🔔 Retorno: <strong>${s.maintenanceDays || 20} dias</strong>
                  </span>
                </div>
              </div>
              <div class="service-manage-actions">
                <button class="btn btn-sm btn-gold-outline" onclick="window.adminPanel.editService('${s.id}')">
                  ✏️ Editar Preço/Dados
                </button>
                <button class="btn btn-sm ${s.active ? 'btn-outline-warning' : 'btn-outline-success'}" onclick="window.adminPanel.toggleService('${s.id}')">
                  ${s.active ? 'Desativar' : 'Ativar'}
                </button>
                <button class="btn btn-sm btn-link text-danger" onclick="window.adminPanel.deleteService('${s.id}')">
                  Excluir
                </button>
              </div>
            </div>
          `;
        }).join('') : `
          <div class="text-center p-3 text-muted text-sm" style="background: var(--bg-card); border-radius: 6px;">
            Nenhum procedimento cadastrado neste módulo ainda. Clique no botão acima para adicionar!
          </div>
        `;

        return `
          <div class="module-group-card mb-4" style="background: #ffffff; border: 1px solid var(--border-subtle); border-radius: 8px; padding: 1.25rem;">
            <div class="flex-between flex-wrap" style="gap: 0.5rem; border-bottom: 1px solid var(--border-subtle); padding-bottom: 0.75rem; margin-bottom: 1rem;">
              <div>
                <h3 style="font-size: 1.2rem; color: var(--gold-dark); display: flex; align-items: center; gap: 0.5rem; margin: 0;">
                  <span>${mod.icon}</span> ${mod.name}
                </h3>
                <p class="text-xs text-muted" style="margin: 0.25rem 0 0 0;">${mod.desc}</p>
              </div>
              <div class="flex-gap">
                <button class="btn btn-sm btn-gold" onclick="window.adminPanel.openServiceModal(null, '${mod.id}')">
                  + Novo Procedimento em ${mod.name}
                </button>
              </div>
            </div>

            <!-- Barra do Link Exclusivo do Módulo -->
            <div class="mb-3 flex-between flex-wrap" style="gap: 0.5rem; background: #faf8f5; padding: 0.6rem 0.8rem; border-radius: 6px; border: 1px dashed var(--gold-border);">
              <div class="text-xs" style="word-break: break-all;">
                <span class="text-muted">🔗 Link exclusivo de <strong>${mod.name}</strong>:</span>
                <strong style="color: var(--gold-dark);">${modLink}</strong>
              </div>
              <div class="flex-gap">
                <button class="btn btn-xs btn-gold-outline" onclick="window.adminPanel.copyModuleLink('${mod.id}')">
                  📋 Copiar Link de ${mod.name}
                </button>
                <button class="btn btn-xs btn-gold" onclick="window.adminPanel.shareModuleLinkWhatsApp('${mod.id}')">
                  📲 WhatsApp
                </button>
              </div>
            </div>

            <!-- Lista de Procedimentos do Módulo -->
            <div class="module-services-list">
              ${itemsHtml}
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = moduleSelectorCard + alertBanner + modulesHtml;
    } catch (err) {
      console.error('Erro ao renderizar aba de serviços:', err);
      container.innerHTML = `<div class="p-3 text-danger">Erro ao carregar lista de procedimentos. Por favor, recarregue a página.</div>`;
    }
  }

  onToggleCompanyModule(moduleId, checkboxEl) {
    try {
      const isEnabled = Boolean(checkboxEl && checkboxEl.checked);
      this.storage.toggleCompanyModule(moduleId, isEnabled);
      this.renderServicesTab();
      if (window.clientApp && typeof window.clientApp.renderHomeCompanies === 'function') {
        window.clientApp.renderHomeCompanies();
      }
      this.notifications.showToast(isEnabled ? 'Área ativada com sucesso no seu app! ✨' : 'Área ocultada do seu app com sucesso!', 'success');
    } catch (err) {
      if (checkboxEl) checkboxEl.checked = true;
      this.notifications.showToast(err.message || 'Mantenha pelo menos 1 área ativa.', 'warning');
    }
  }

  copyModuleLink(moduleId) {
    const comp = this.storage.getActiveCompany();
    const link = this.storage.getCompanyShareLink(comp.id, moduleId);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(link).then(() => {
        this.notifications.showToast(`Link exclusivo do módulo copiado!`, 'success');
      }).catch(() => {
        prompt('Copie o link abaixo:', link);
      });
    } else {
      prompt('Copie o link abaixo:', link);
    }
  }

  shareModuleLinkWhatsApp(moduleId) {
    const comp = this.storage.getActiveCompany();
    const link = this.storage.getCompanyShareLink(comp.id, moduleId);
    const modObj = this.storage.getModulesList().find(m => m.id === moduleId);
    const modName = modObj ? modObj.name : 'Procedimentos';
    const text = `Olá! 🌸 Agende seu horário de *${modName}* comigo no *${comp.name}* direto pelo link:\n👉 ${link}\n\nEscolha o procedimento, veja os dias disponíveis e garanta sua vaga! ✨`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  }

  openServiceModal(service = null, defaultModule = 'nails') {
    const modal = document.getElementById('service-edit-modal');
    if (!modal) return;

    document.getElementById('service-modal-id').value = service ? service.id : '';
    document.getElementById('service-modal-name').value = service ? service.name : '';
    const modSelect = document.getElementById('service-modal-module');
    if (modSelect) modSelect.value = service ? (service.module || 'nails') : defaultModule;
    document.getElementById('service-modal-category').value = service ? (service.category || '') : '';
    document.getElementById('service-modal-desc').value = service ? service.description : '';
    document.getElementById('service-modal-duration').value = service ? service.duration : 60;
    document.getElementById('service-modal-price').value = service ? (service.price > 0 ? service.price : '') : '';
    document.getElementById('service-modal-maint-days').value = service ? (service.maintenanceDays || 20) : 20;
    document.getElementById('service-modal-badge').value = service ? (service.badge || '') : '';
    document.getElementById('service-modal-photo').value = service ? (service.photoUrl || '') : '';

    modal.classList.add('active');
  }

  closeServiceModal() {
    const modal = document.getElementById('service-edit-modal');
    if (modal) modal.classList.remove('active');
  }

  editService(id) {
    const s = this.storage.getServiceById(id);
    if (s) this.openServiceModal(s, s.module || 'nails');
  }

  toggleService(id) {
    this.storage.toggleServiceStatus(id);
    this.notifications.showToast('Status do serviço alterado.', 'info');
    this.renderServicesTab();
    window.clientApp.renderHomeServices();
  }

  deleteService(id) {
    if (confirm('Deseja realmente remover este serviço do catálogo desta empresa?')) {
      this.storage.deleteService(id);
      this.notifications.showToast('Serviço removido com sucesso.', 'info');
      this.renderServicesTab();
      window.clientApp.renderHomeServices();
    }
  }

  saveServiceForm() {
    const id = document.getElementById('service-modal-id').value;
    const name = document.getElementById('service-modal-name').value.trim();
    const modSelect = document.getElementById('service-modal-module');
    const module = modSelect ? modSelect.value : 'nails';
    const category = document.getElementById('service-modal-category').value.trim();
    const desc = document.getElementById('service-modal-desc').value.trim();
    const duration = parseInt(document.getElementById('service-modal-duration').value, 10) || 60;
    const rawPrice = document.getElementById('service-modal-price').value.trim();
    const price = rawPrice === '' ? 0 : (parseFloat(rawPrice) || 0);
    const maintenanceDays = parseInt(document.getElementById('service-modal-maint-days').value, 10) || 20;
    const badge = document.getElementById('service-modal-badge').value.trim();
    const photoUrl = document.getElementById('service-modal-photo').value.trim();

    if (!name) {
      this.notifications.showToast('Informe o nome do procedimento.', 'warning');
      return;
    }

    this.storage.saveService({
      id: id || undefined,
      name,
      module,
      category,
      description: desc,
      duration,
      price,
      maintenanceDays,
      badge,
      photoUrl
    });

    this.notifications.showToast(`Procedimento salvo com sucesso!`, 'success');
    this.closeServiceModal();
    this.renderServicesTab();
    window.clientApp.renderHomeServices();
  }

  // --- 4. HORÁRIOS & FOLGAS ---
  renderScheduleSettingsTab() {
    const settings = this.storage.getSettings();

    [0, 1, 2, 3, 4, 5, 6].forEach(day => {
      const chk = document.getElementById(`workday-check-${day}`);
      if (chk) chk.checked = settings.workDays.includes(day);
    });

    document.getElementById('setting-start-hour').value = settings.startHour || '08:30';
    document.getElementById('setting-end-hour').value = settings.endHour || '19:00';
    document.getElementById('setting-lunch-start').value = settings.lunchStart || '12:30';
    document.getElementById('setting-lunch-end').value = settings.lunchEnd || '13:30';

    const unavs = this.storage.getUnavailabilities();
    const unavContainer = document.getElementById('unavailabilities-list');
    if (unavContainer) {
      if (unavs.length === 0) {
        unavContainer.innerHTML = '<div class="text-sm text-muted">Nenhum bloqueio programado.</div>';
      } else {
        unavContainer.innerHTML = unavs.map(u => `
          <div class="unav-item">
            <div>
              <strong>📅 ${this.notifications.formatDate(u.date)}</strong>: ${u.reason || 'Folga / Indisponível'}
            </div>
            <button class="btn btn-sm btn-link text-danger" onclick="window.adminPanel.deleteUnavailability('${u.id}')">
              Remover
            </button>
          </div>
        `).join('');
      }
    }
  }

  saveScheduleSettings() {
    const workDays = [];
    [0, 1, 2, 3, 4, 5, 6].forEach(day => {
      const chk = document.getElementById(`workday-check-${day}`);
      if (chk && chk.checked) workDays.push(day);
    });

    const startHour = document.getElementById('setting-start-hour').value;
    const endHour = document.getElementById('setting-end-hour').value;
    const lunchStart = document.getElementById('setting-lunch-start').value;
    const lunchEnd = document.getElementById('setting-lunch-end').value;

    this.storage.updateSettings({
      workDays,
      startHour,
      endHour,
      lunchStart,
      lunchEnd
    });

    this.notifications.showToast('Configurações de horários atualizadas para esta empresa!', 'success');
  }

  addUnavailability() {
    const dateInput = document.getElementById('new-unav-date');
    const reasonInput = document.getElementById('new-unav-reason');

    const date = dateInput.value;
    const reason = reasonInput.value.trim();

    if (!date) {
      this.notifications.showToast('Selecione uma data para o bloqueio.', 'warning');
      return;
    }

    this.storage.addUnavailability({
      date,
      allDay: true,
      reason: reason || 'Folga ou Evento Especial'
    });

    dateInput.value = '';
    reasonInput.value = '';
    this.notifications.showToast('Bloqueio registrado. O dia estará fechado para agendamentos.', 'success');
    this.renderScheduleSettingsTab();
  }

  deleteUnavailability(id) {
    this.storage.deleteUnavailability(id);
    this.notifications.showToast('Bloqueio removido.', 'info');
    this.renderScheduleSettingsTab();
  }

  // --- 5. CRM & HISTÓRICO DE CLIENTES ---
  renderClientsTab() {
    const clients = this.storage.getClients();
    const container = document.getElementById('admin-clients-list');
    if (!container) return;

    if (clients.length === 0) {
      container.innerHTML = '<div class="empty-state">Nenhum cliente cadastrado ainda para esta empresa.</div>';
      return;
    }

    container.innerHTML = clients.map(c => `
      <div class="admin-card client-crm-card">
        <div class="client-header flex-between">
          <div>
            <h4 class="client-title">${c.name}</h4>
            <div class="client-sub">
              <a href="https://wa.me/55${c.phone.replace(/\D/g, '')}" target="_blank" class="link-wa">
                📱 ${c.phone}
              </a>
              ${c.instagram ? ` • <span>${c.instagram}</span>` : ''}
            </div>
          </div>
          <div class="client-stats">
            <span class="badge badge-gold">${c.visitsCount || 1} visitas</span>
            <div class="text-xs text-muted mt-1">Total: R$ ${(c.totalSpent || 0).toFixed(2).replace('.', ',')}</div>
          </div>
        </div>

        <div class="client-body-details">
          <div class="crm-field">
            <span class="crm-label">💅 Formato Preferido:</span>
            <span>${c.preferredShape || 'Não especificado'}</span>
          </div>
          <div class="crm-field">
            <span class="crm-label">🎨 Cores/Estilo Favorito:</span>
            <span>${c.favoriteColors || 'Variados'}</span>
          </div>
          <div class="crm-field">
            <span class="crm-label">⚠️ Alergias/Sensibilidade:</span>
            <span class="${c.allergies && c.allergies !== 'Nenhuma' ? 'text-danger font-semibold' : ''}">${c.allergies || 'Nenhuma'}</span>
          </div>
          ${c.notes ? `
          <div class="crm-field">
            <span class="crm-label">📝 Observações Técnicas:</span>
            <span>${c.notes}</span>
          </div>` : ''}
        </div>

        <div class="client-footer-actions">
          <button class="btn btn-sm btn-gold-outline" onclick="window.adminPanel.openClientHistoryModal('${c.id}')">
            📜 Histórico de Procedimentos
          </button>
          <button class="btn btn-sm btn-outline-primary" onclick="window.adminPanel.editClientNotes('${c.id}')">
            ✏️ Atualizar Ficha
          </button>
          <button class="btn btn-sm btn-whatsapp" onclick="window.open('https://wa.me/55${c.phone.replace(/\D/g, '')}', '_blank')">
            💬 Conversar
          </button>
        </div>
      </div>
    `).join('');
  }

  openClientHistoryModal(clientId) {
    const client = this.storage.getClients().find(c => c.id === clientId);
    if (!client) return;

    const modal = document.getElementById('client-history-modal');
    const titleEl = document.getElementById('client-history-modal-title');
    const bodyEl = document.getElementById('client-history-modal-body');
    if (!modal || !bodyEl) return;

    if (titleEl) {
      titleEl.textContent = `Histórico Completo • ${client.name}`;
    }

    const appts = this.storage.getAppointments().filter(a => a.clientPhone === client.phone);
    const models = this.storage.getGallery().filter(g => g.clientPhone === client.phone || g.clientName === client.name);

    let html = `
      <div class="client-history-summary mb-3 p-3" style="background: var(--bg-gold-light); border-radius: var(--radius-md); border: 1px solid var(--border-gold);">
        <div class="flex-between">
          <div>
            <h4 style="margin: 0; font-size: 1.15rem;">${client.name}</h4>
            <div class="text-sm">📱 ${client.phone}</div>
            <div class="text-xs text-muted mt-1">Formato: <strong>${client.preferredShape || 'Amendoada'}</strong> • Cores: <strong>${client.favoriteColors || 'Nudes e Dourado'}</strong></div>
            ${client.allergies && client.allergies !== 'Nenhuma' ? `<div class="text-xs text-danger font-semibold mt-1">⚠️ Alergias: ${client.allergies}</div>` : '<div class="text-xs text-muted">Alergias: Nenhuma relatada</div>'}
          </div>
          <div style="text-align: right;">
            <span class="badge badge-gold">${client.visitsCount || 1} Visitas</span>
            <div class="text-sm font-semibold mt-1" style="color: var(--gold-primary);">Total Gasto: R$ ${(client.totalSpent || 0).toFixed(2).replace('.', ',')}</div>
            <div class="text-xs text-muted">Último: ${client.lastVisit ? this.notifications.formatDate(client.lastVisit) : 'Hoje'}</div>
          </div>
        </div>
      </div>
    `;

    // Regra Inteligente de Manutenção aos 20 Dias:
    const maintStatus = this.storage.getClientMaintenanceStatus(client.phone);
    if (maintStatus && maintStatus.needsReminder) {
      const comp = this.storage.getActiveCompany();
      const compLink = this.storage.getCompanyShareLink(comp.id);
      const reminderWaText = `Olá ${client.name}! Tudo bem? 🌸 Já se passaram ${maintStatus.daysPassed} dias desde o seu último procedimento de ${maintStatus.latestProc.serviceName} e vimos que você ainda não agendou seu retorno. Para manter as unhas perfeitas e sem quebras, agende seu horário pelo link exclusivo:\n👉 ${compLink}`;
      html += `
        <div class="alert-box mb-3 p-3" style="background: #FFF8E7; border-left: 4px solid var(--gold-primary); border-radius: var(--radius-sm);">
          <div class="flex-between">
            <strong style="color: #7D5C17;">🚨 20 Dias Decorridos sem Agendamento!</strong>
            <span class="badge badge-gold">${maintStatus.daysPassed} dias decorridos</span>
          </div>
          <p class="text-xs mt-1" style="color: #5A4010; line-height: 1.45;">
            A cliente realizou <strong>${maintStatus.latestProc.serviceName}</strong> em ${this.notifications.formatDate(maintStatus.latestProc.date)} e <strong>ainda não realizou nenhum novo agendamento</strong>.
          </p>
          <a href="https://api.whatsapp.com/send?phone=55${client.phone.replace(/\D/g, '')}&text=${encodeURIComponent(reminderWaText)}" target="_blank" class="btn btn-sm btn-whatsapp mt-2">
            💬 Enviar Lembrete de Manutenção no WhatsApp
          </a>
        </div>
      `;
    } else if (maintStatus && maintStatus.hasBookedAfter) {
      html += `
        <div class="alert-box mb-3 p-3" style="background: #EBF9F1; border-left: 4px solid #10B981; border-radius: var(--radius-sm);">
          <strong style="color: #065F46;">✅ Retorno Já Agendado!</strong>
          <div class="text-xs text-muted mt-1">
            Esta cliente já tem agendamento marcado para <strong>${this.notifications.formatDate(maintStatus.futureAppt.date)}</strong> às ${maintStatus.futureAppt.time}. Lembrete dispensado!
          </div>
        </div>
      `;
    }

    html += `<h4 class="mb-2 text-sm font-semibold">📅 Linha do Tempo de Atendimentos & Valores (${appts.length}):</h4>`;

    if (appts.length === 0) {
      html += `<div class="empty-state p-3">Nenhum atendimento finalizado registrado ainda para esta cliente.</div>`;
    } else {
      html += `<div class="client-history-list" style="max-height: 250px; overflow-y: auto;">`;
      appts.forEach(a => {
        html += `
          <div class="appt-item-card p-3 mb-2" style="background: var(--bg-main); border-radius: var(--radius-sm); border: 1px solid var(--border-subtle);">
            <div class="flex-between">
              <strong>${a.serviceName}</strong>
              <span class="badge ${a.status === 'COMPLETED' ? 'badge-primary' : (a.status === 'CANCELLED' ? 'badge-danger' : 'badge-success')}">
                ${a.status === 'COMPLETED' ? 'Concluído' : (a.status === 'CANCELLED' ? 'Cancelado' : 'Confirmado')}
              </span>
            </div>
            <div class="text-xs text-muted mt-1">
              📅 ${this.notifications.formatDate(a.date)} às ${a.time} • Duração: ~${a.duration} min
            </div>
            <div class="text-xs mt-1">
              Valor Total: <strong>R$ ${a.priceTotal.toFixed(2).replace('.', ',')}</strong> (Sinal 50%: R$ ${a.signalValue.toFixed(2).replace('.', ',')})
              ${a.notes ? `<div class="mt-1 text-muted"><em>Obs: ${a.notes}</em></div>` : ''}
            </div>
          </div>
        `;
      });
      html += `</div>`;
    }

    if (models.length > 0) {
      html += `
        <h4 class="mt-3 mb-2 text-sm font-semibold">💅 Modelos & Trabalhos Registrados (${models.length}):</h4>
        <div class="flex-gap flex-wrap">
      `;
      models.forEach(m => {
        html += `
          <div class="p-2 text-center" style="background: var(--bg-main); border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); width: 130px;">
            <img src="${m.imageUrl || './assets/icons/icon.svg'}" style="width: 100%; height: 85px; object-fit: cover; border-radius: var(--radius-sm);" alt="${m.title}">
            <div class="text-xs font-semibold mt-1" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${m.technique || m.title}</div>
            <div class="text-xs text-muted">${this.notifications.formatDate(m.applicationDate)}</div>
          </div>
        `;
      });
      html += `</div>`;
    }

    bodyEl.innerHTML = html;
    modal.classList.add('active');
  }

  closeClientHistoryModal() {
    const modal = document.getElementById('client-history-modal');
    if (modal) modal.classList.remove('active');
  }

  editClientNotes(clientId) {
    const client = this.storage.getClients().find(c => c.id === clientId);
    if (!client) return;

    const modal = document.getElementById('client-edit-modal');
    if (!modal) return;

    document.getElementById('crm-modal-id').value = client.id;
    document.getElementById('crm-modal-name').value = client.name;
    document.getElementById('crm-modal-phone').value = client.phone;
    document.getElementById('crm-modal-shape').value = client.preferredShape || '';
    document.getElementById('crm-modal-colors').value = client.favoriteColors || '';
    document.getElementById('crm-modal-allergies').value = client.allergies || '';
    document.getElementById('crm-modal-notes').value = client.notes || '';

    modal.classList.add('active');
  }

  closeClientEditModal() {
    const modal = document.getElementById('client-edit-modal');
    if (modal) modal.classList.remove('active');
  }

  saveClientForm() {
    const id = document.getElementById('crm-modal-id').value;
    const name = document.getElementById('crm-modal-name').value.trim();
    const phone = document.getElementById('crm-modal-phone').value.trim();
    const shape = document.getElementById('crm-modal-shape').value.trim();
    const colors = document.getElementById('crm-modal-colors').value.trim();
    const allergies = document.getElementById('crm-modal-allergies').value.trim();
    const notes = document.getElementById('crm-modal-notes').value.trim();

    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      this.notifications.showToast('⚠️ O WhatsApp da cliente é OBRIGATÓRIO (com DDD)!', 'warning');
      document.getElementById('crm-modal-phone').focus();
      return;
    }

    this.storage.saveClient({
      id,
      name,
      phone,
      preferredShape: shape,
      favoriteColors: colors,
      allergies,
      notes
    });

    this.notifications.showToast(`Ficha e telefone de "${name}" atualizados em todos os registros!`, 'success');
    this.closeClientEditModal();
    this.renderClientsTab();
    this.renderAppointmentsTab();
    this.renderMaintenanceTab();
    this.renderDashboard();
  }

  // --- 6. VALIDADE & LEMBRETES DE MANUTENÇÃO (REGRAS DE 20 DIAS) ---
  renderMaintenanceTab() {
    const gallery = this.storage.getGallery();
    const container = document.getElementById('admin-maintenance-list');
    if (!container) return;

    const todayStr = now.toISOString().split('T')[0];
    const nowDate = new Date(todayStr + 'T00:00:00');

    // Mapeia itens da galeria e calcula os dias passados e status de retorno
    const itemsWithTiming = gallery.map(item => {
      const appDateStr = item.applicationDate ? item.applicationDate.split('T')[0] : todayStr;
      const appDate = new Date(appDateStr + 'T00:00:00');
      const daysPassed = Math.round((nowDate - appDate) / (1000 * 60 * 60 * 24));
      const targetDays = item.maintenanceDays || 20;

      // Status inteligente da cliente (verifica se ela já agendou novo horário)
      const maintStatus = this.storage.getClientMaintenanceStatus(item.clientPhone, item.clientName);
      const hasBookedAfter = maintStatus ? maintStatus.hasBookedAfter : false;
      const isOverdue = !hasBookedAfter && daysPassed >= targetDays;
      const isInWindow = !hasBookedAfter && daysPassed >= (targetDays - 5) && daysPassed < targetDays;

      return {
        ...item,
        daysPassed,
        targetDays,
        hasBookedAfter,
        futureAppt: maintStatus?.futureAppt,
        isOverdue,
        isInWindow
      };
    });

    const overdueCount = itemsWithTiming.filter(i => i.isOverdue).length;
    const windowCount = itemsWithTiming.filter(i => i.isInWindow).length;

    const badgeOverdue = document.getElementById('maint-count-overdue');
    if (badgeOverdue) badgeOverdue.textContent = overdueCount;

    const badgeWindow = document.getElementById('maint-count-window');
    if (badgeWindow) badgeWindow.textContent = windowCount;

    let filtered = itemsWithTiming;
    if (this.maintenanceFilter === 'OVERDUE') {
      filtered = itemsWithTiming.filter(i => i.isOverdue);
    } else if (this.maintenanceFilter === 'WINDOW') {
      filtered = itemsWithTiming.filter(i => i.isInWindow);
    } else if (this.maintenanceFilter === 'BOOKED') {
      filtered = itemsWithTiming.filter(i => i.hasBookedAfter);
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          Nenhum procedimento encontrado para o filtro selecionado nesta empresa.
          ${this.maintenanceFilter !== 'ALL' ? '<br><button class="btn btn-sm btn-link mt-2" onclick="window.adminPanel.setMaintenanceFilter(\'ALL\')">Ver Todos</button>' : ''}
        </div>
      `;
      return;
    }

    // Ordena colocando os vencidos/urgentes no topo (Maria no topo)
    filtered.sort((a, b) => (b.isOverdue ? 1 : 0) - (a.isOverdue ? 1 : 0) || b.daysPassed - a.daysPassed);

    const comp = this.storage.getActiveCompany() || { name: 'Éclat Nail Design', slug: 'eclat' };
    const compLink = this.storage.getCompanyShareLink(comp.id);

    container.innerHTML = filtered.map(item => {
      const isMaria = item.clientPhone === '63984800460' || (item.clientName && item.clientName.toLowerCase().includes('maria'));

      let statusClass = 'status-ontime';
      let statusLabel = '';
      let highlightBox = '';
      let actionBtnHtml = '';

      if (item.hasBookedAfter) {
        statusClass = 'status-ontime';
        const futureDateStr = item.futureAppt ? this.notifications.formatDate(item.futureAppt.date) : 'Agendado';
        const futureTimeStr = item.futureAppt?.time ? `às ${item.futureAppt.time}` : '';
        statusLabel = `✅ Retorno Já Agendado (${futureDateStr})`;
        highlightBox = `
          <div class="p-2 mt-2 mb-2" style="background: #EBF9F1; border-left: 4px solid #10B981; border-radius: var(--radius-sm); font-size: 0.82rem; color: #065F46;">
            ✅ <strong>Retorno Garantido:</strong> A cliente já agendou para <strong>${futureDateStr}</strong> ${futureTimeStr}. Lembrete dispensado!
          </div>
        `;
        actionBtnHtml = `<span class="badge badge-success btn-block text-center py-2">✅ Agendamento Confirmado</span>`;
      } else if (item.isOverdue) {
        statusClass = 'status-late';
        statusLabel = `🚨 Manutenção Vencida (${item.daysPassed}/${item.targetDays} dias)`;
        
        const waText = 
          `✨ *${comp.name.toUpperCase()}* ✨\n` +
          `*Lembrete de Manutenção & Cuidado*\n\n` +
          `Olá, *${item.clientName}*! Tudo bem? 💖\n\n` +
          `Hoje completam-se *${item.daysPassed} dias* desde o seu procedimento de *${item.technique}*!\n\n` +
          `Para manter suas unhas impecáveis, fortes e sem infiltrações, esse é o momento ideal para fazer sua manutenção.\n\n` +
          `💅 *Escolha seu melhor horário pelo link exclusivo:*\n` +
          `👉 ${compLink}\n\n` +
          `Te espero com muito carinho para renovar suas unhas! 🥰🌸`;
        const waLink = `https://api.whatsapp.com/send?phone=55${item.clientPhone.replace(/\D/g, '')}&text=${encodeURIComponent(waText)}`;

        highlightBox = `
          <div class="reminder-window-callout" style="border-left: 4px solid #DC2626; background: #FFF5F5; padding: 0.85rem; border-radius: 6px; margin: 0.75rem 0;">
            <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;">
              <span style="font-size: 1.25rem;">🚨</span>
              <strong style="color: #991B1B;">Alerta: Prazo de ${item.targetDays} dias completado hoje sem retorno marcado!</strong>
            </div>
            <div style="background: #ffffff; border: 1px dashed #FECACA; padding: 0.65rem; border-radius: 6px; font-size: 0.8rem; color: #7F1D1D; line-height: 1.45;">
              <strong>💬 Mensagem de Lembrete Pronta para Envio:</strong><br>
              <em>"${waText.replace(/\n/g, '<br>')}"</em>
            </div>
          </div>
        `;

        actionBtnHtml = `
          <button type="button" class="btn btn-sm btn-whatsapp btn-block" style="display: flex; align-items: center; justify-content: center; gap: 0.4rem; padding: 0.65rem 1rem; font-weight: 700; font-size: 0.9rem;" onclick="window.adminPanel.sendSingleAutomaticReminder('${item.clientPhone}', '${item.clientName || ''}')" title="Dispara a mensagem automaticamente pelo robô do WhatsApp">
            <span>🤖</span> Disparar Sozinho pelo Robô
          </button>
          <a href="${waLink}" target="_blank" class="text-xs text-muted" style="display: block; text-align: center; margin-top: 0.4rem; text-decoration: underline;">
            Ou abrir no WhatsApp Web manualmente
          </a>
          <button class="btn btn-sm btn-gold-outline btn-block mt-2" onclick="window.adminPanel.openManualBookingModalForClient('${item.clientName}', '${item.clientPhone}', '${item.serviceId}')">
            📅 Agendar Retorno Dela Agora
          </button>
        `;
      } else {
        statusClass = 'status-ontime';
        statusLabel = `⏳ No Prazo (${item.daysPassed}/${item.targetDays} dias)`;
        highlightBox = `
          <div class="p-2 mt-2 mb-2" style="background: var(--bg-subtle); border-radius: var(--radius-sm); font-size: 0.82rem; color: var(--text-muted);">
            Aguardando completar o ciclo de ${item.targetDays} dias (${item.targetDays - item.daysPassed} dias restantes). O lembrete será gerado automaticamente se ela não agendar até lá.
          </div>
        `;
        actionBtnHtml = `<span class="text-xs text-muted text-center block" style="padding: 0.5rem;">Aguardando prazo de manutenção</span>`;
      }

      return `
        <div class="admin-card maintenance-card ${item.isOverdue ? 'card-reminder-highlight' : ''}" style="${isMaria ? 'border: 2px solid var(--gold-primary); background: #FFFDF8;' : ''}">
          <div class="maintenance-photo">
            <img src="${item.imageUrl || './assets/icons/icon.svg'}" alt="${item.title}" onerror="this.src='./assets/icons/icon.svg'">
          </div>
          <div class="maintenance-info">
            <div class="flex-between">
              <h4 class="maintenance-title" style="display: flex; align-items: center; gap: 0.4rem;">
                ${item.title} ${isMaria ? '<span class="badge badge-gold">⭐ Caso de Teste</span>' : ''}
              </h4>
              <span class="maintenance-badge ${statusClass}">${statusLabel}</span>
            </div>
            
            <div class="text-sm mt-1">
              Cliente: <strong>${item.clientName}</strong> • 
              <a href="https://wa.me/55${item.clientPhone.replace(/\D/g, '')}" target="_blank" class="link-wa">📱 ${item.clientPhone}</a>
            </div>

            <div class="maintenance-dates-box mt-2">
              <span class="maint-date-item">
                📅 Feito em: <strong>${this.notifications.formatDate(item.applicationDate)}</strong>
              </span>
              <span class="maint-date-item">
                ⏱️ Prazo de Retorno: <strong>${item.targetDays} dias</strong>
              </span>
            </div>

            ${highlightBox}

            ${item.notes ? `<p class="text-xs text-muted mt-2">📝 <em>${item.notes}</em></p>` : ''}
          </div>

          <div class="maintenance-actions">
            ${actionBtnHtml}
            <button class="btn btn-sm btn-link text-danger mt-1" onclick="window.adminPanel.deleteMaintenanceItem('${item.id}')">
              Excluir
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  openManualBookingModalForClient(name, phone, serviceId) {
    this.openManualBookingModal();
    const nameInput = document.getElementById('manual-client-name');
    const phoneInput = document.getElementById('manual-client-phone');
    const srvInput = document.getElementById('manual-service-select');
    if (nameInput) nameInput.value = name || '';
    if (phoneInput) phoneInput.value = phone || '';
    if (srvInput && serviceId) srvInput.value = serviceId;
  }

  setMaintenanceFilter(filterType) {
    this.maintenanceFilter = filterType;
    document.querySelectorAll('.maint-filter-pill').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-maint-filter') === filterType);
    });
    this.renderMaintenanceTab();
  }

  openNewMaintenanceModal() {
    const modal = document.getElementById('maintenance-new-modal');
    if (!modal) return;

    const select = document.getElementById('maint-service-select');
    const services = this.storage.getServices(true);
    select.innerHTML = `
      <option value="">Selecione o procedimento...</option>
      ${services.map(s => `
        <option value="${s.id}" data-days="${s.maintenanceDays || 21}" data-photo="${s.photoUrl || ''}">
          ${s.name} (Prazo: ${s.maintenanceDays || 21} dias)
        </option>
      `).join('')}
    `;

    document.getElementById('maint-app-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('maint-cycle-days').value = '25';

    modal.classList.add('active');
  }

  closeNewMaintenanceModal() {
    const modal = document.getElementById('maintenance-new-modal');
    if (modal) modal.classList.remove('active');
  }

  onMaintenanceServiceSelectChange() {
    const select = document.getElementById('maint-service-select');
    const selectedOption = select.options[select.selectedIndex];
    if (selectedOption && selectedOption.value) {
      const days = selectedOption.getAttribute('data-days');
      const photo = selectedOption.getAttribute('data-photo');
      if (days) document.getElementById('maint-cycle-days').value = days;
      if (photo && !document.getElementById('maint-photo-url').value) {
        document.getElementById('maint-photo-url').value = photo;
      }
      document.getElementById('maint-technique').value = selectedOption.text.split('(')[0].trim();
    }
  }

  saveNewMaintenance() {
    const title = document.getElementById('maint-title').value.trim();
    const clientName = document.getElementById('maint-client-name').value.trim();
    const clientPhone = document.getElementById('maint-client-phone').value.trim();
    const serviceId = document.getElementById('maint-service-select').value;
    const technique = document.getElementById('maint-technique').value.trim();
    const appDate = document.getElementById('maint-app-date').value;
    const days = parseInt(document.getElementById('maint-cycle-days').value || 21, 10);
    const imageUrl = document.getElementById('maint-photo-url').value.trim();
    const notes = document.getElementById('maint-notes').value.trim();

    if (!title || !clientName || !appDate) {
      this.notifications.showToast('Preencha os dados do procedimento e da cliente.', 'warning');
      return;
    }

    const targetDate = new Date(appDate);
    targetDate.setDate(targetDate.getDate() + days);

    this.storage.saveGalleryItem({
      title,
      clientName,
      clientPhone,
      serviceId,
      technique: technique || 'Alongamento',
      applicationDate: appDate,
      maintenanceDays: days,
      maintenanceTargetDate: targetDate.toISOString().split('T')[0],
      imageUrl: imageUrl || 'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=600&q=80',
      notes
    });

    this.notifications.showToast(`Procedimento registrado! Prazo de manutenção: ${days} dias.`, 'success');
    this.closeNewMaintenanceModal();
    this.renderMaintenanceTab();
    this.renderDashboard();
  }

  deleteMaintenanceItem(id) {
    if (confirm('Deseja excluir este registro de manutenção?')) {
      this.storage.deleteGalleryItem(id);
      this.renderMaintenanceTab();
      this.renderDashboard();
    }
  }

  // --- 7. PROMOÇÕES & AVISOS ---
  renderPromotionsTab() {
    const settings = this.storage.getSettings();

    const noticeInput = document.getElementById('admin-notice-text');
    const noticeToggle = document.getElementById('admin-notice-active');
    if (noticeInput) noticeInput.value = settings.noticeText || '';
    if (noticeToggle) noticeToggle.checked = settings.noticeActive;

    const promos = this.storage.getPromotions();
    const container = document.getElementById('admin-promos-list');
    if (!container) return;

    if (promos.length === 0) {
      container.innerHTML = '<div class="empty-state">Nenhuma promoção cadastrada ainda. Clique em "+ Nova Promoção" para criar ofertas com foto que aparecem na tela inicial das suas clientes! 🎁</div>';
      return;
    }

    container.innerHTML = promos.map(p => `
      <div class="admin-card promo-manage-card" style="display: flex; gap: 1rem; align-items: flex-start; margin-bottom: 1rem; flex-wrap: wrap;">
        ${p.photoUrl ? `
          <div style="width: 120px; height: 90px; border-radius: 8px; overflow: hidden; flex-shrink: 0; border: 1px solid var(--border-subtle);">
            <img src="${p.photoUrl}" alt="${p.title}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='./assets/icons/icon.svg'">
          </div>
        ` : ''}
        <div style="flex: 1; min-width: 220px;">
          <div class="flex-between">
            <h4 class="promo-title" style="margin: 0; font-size: 1.1rem; color: var(--gold-dark);">${p.title}</h4>
            <span class="badge ${p.active ? 'badge-success' : 'badge-secondary'}">
              ${p.active ? 'Ativa no App' : 'Pausada'}
            </span>
          </div>
          <p class="text-sm mt-1 mb-2" style="color: var(--text-muted); line-height: 1.4;">${p.description || ''}</p>
          <div class="flex-gap flex-wrap text-xs">
            ${p.promoPrice ? `<span class="badge badge-gold">💰 Valor: R$ ${Number(p.promoPrice).toFixed(2).replace('.', ',')}</span>` : ''}
            ${p.discountPercent ? `<span class="badge" style="background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0;">🏷️ Desconto: ${p.discountPercent}%</span>` : ''}
            ${p.discountCode ? `<span class="badge" style="background: #EFF6FF; color: #1E40AF;">🎟️ Cupom: ${p.discountCode}</span>` : ''}
          </div>
          <div class="mt-3 flex-gap">
            <button class="btn btn-xs ${p.active ? 'btn-outline-warning' : 'btn-outline-success'}" onclick="window.adminPanel.togglePromotion('${p.id}')">
              ${p.active ? 'Pausar' : 'Ativar'}
            </button>
            <button class="btn btn-xs btn-link text-danger" onclick="window.adminPanel.deletePromotion('${p.id}')">
              Excluir
            </button>
          </div>
        </div>
      </div>
    `).join('');
  }

  saveNoticeSettings() {
    const text = document.getElementById('admin-notice-text').value.trim();
    const active = document.getElementById('admin-notice-active').checked;

    this.storage.updateSettings({
      noticeText: text,
      noticeActive: active
    });

    this.notifications.showToast('Aviso atualizado! Já está visível na tela inicial do app.', 'success');
    if (window.clientApp) window.clientApp.renderNoticesAndPromos();
  }

  previewPromoPhoto(url) {
    const previewContainer = document.getElementById('promo-photo-preview-container');
    const previewImg = document.getElementById('promo-photo-preview');
    if (url && url.trim()) {
      if (previewImg) previewImg.src = url.trim();
      if (previewContainer) previewContainer.style.display = 'block';
    } else {
      if (previewContainer) previewContainer.style.display = 'none';
    }
  }

  handlePromoPhotoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      const urlInput = document.getElementById('promo-photo-url');
      if (urlInput) urlInput.value = dataUrl;
      this.previewPromoPhoto(dataUrl);
    };
    reader.readAsDataURL(file);
  }

  openNewPromoModal() {
    const modal = document.getElementById('promo-new-modal');
    if (!modal) return;

    const serviceSelect = document.getElementById('promo-service-id');
    if (serviceSelect) {
      const services = this.storage.getServices();
      serviceSelect.innerHTML = '<option value="">Qualquer Procedimento</option>' +
        services.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    }

    document.getElementById('promo-title').value = '';
    document.getElementById('promo-desc').value = '';
    const photoInput = document.getElementById('promo-photo-url');
    if (photoInput) photoInput.value = '';
    const priceInput = document.getElementById('promo-price');
    if (priceInput) priceInput.value = '';
    const percentInput = document.getElementById('promo-percent');
    if (percentInput) percentInput.value = '';
    const codeInput = document.getElementById('promo-code');
    if (codeInput) codeInput.value = '';
    const previewContainer = document.getElementById('promo-photo-preview-container');
    if (previewContainer) previewContainer.style.display = 'none';

    modal.classList.add('active');
  }

  closeNewPromoModal() {
    const modal = document.getElementById('promo-new-modal');
    if (modal) modal.classList.remove('active');
  }

  saveNewPromo() {
    const title = document.getElementById('promo-title').value.trim();
    const desc = document.getElementById('promo-desc').value.trim();
    const photoUrl = document.getElementById('promo-photo-url')?.value.trim() || '';
    const price = parseFloat(document.getElementById('promo-price')?.value || 0);
    const code = document.getElementById('promo-code')?.value.trim() || '';
    const percent = parseFloat(document.getElementById('promo-percent')?.value || 0);
    const serviceId = document.getElementById('promo-service-id')?.value || '';

    if (!title) {
      this.notifications.showToast('Digite o título da promoção.', 'warning');
      return;
    }

    this.storage.savePromotion({
      title,
      description: desc,
      photoUrl,
      promoPrice: price > 0 ? price : undefined,
      discountCode: code,
      discountPercent: percent > 0 ? percent : undefined,
      serviceId: serviceId || undefined,
      active: true
    });

    this.notifications.showToast('Promoção publicada com sucesso no app!', 'success');
    this.closeNewPromoModal();
    this.renderPromotionsTab();
    if (window.clientApp) window.clientApp.renderNoticesAndPromos();
  }

  togglePromotion(id) {
    this.storage.togglePromotionStatus(id);
    this.renderPromotionsTab();
    if (window.clientApp) window.clientApp.renderNoticesAndPromos();
  }

  deletePromotion(id) {
    if (confirm('Deseja excluir esta promoção?')) {
      this.storage.deletePromotion(id);
      this.renderPromotionsTab();
      if (window.clientApp) window.clientApp.renderNoticesAndPromos();
    }
  }

  // --- 8. RELATÓRIOS FINANCEIROS COM FILTRO POR PROCEDIMENTO ---
  populateFinancialServiceFilter() {
    const filterSelect = document.getElementById('fin-service-filter');
    if (!filterSelect) return;
    const currentVal = filterSelect.value || 'ALL';
    const services = this.storage.getServices();
    
    let html = '<option value="ALL">🔍 Todos os Procedimentos (O que foi feito)</option>';
    services.forEach(s => {
      html += `<option value="${s.id}" ${currentVal === s.id ? 'selected' : ''}>${s.name}</option>`;
    });
    filterSelect.innerHTML = html;
  }

  renderFinancialTab() {
    this.populateFinancialServiceFilter();

    const period = document.getElementById('fin-period-select')?.value || 'MONTH';
    const procFilter = document.getElementById('fin-service-filter')?.value || 'ALL';
    const modFilter = document.getElementById('fin-module-filter')?.value || 'ALL';

    const rep = this.storage.getFinancialReport(period, procFilter, modFilter);

    document.getElementById('fin-val-total-gross').textContent = `R$ ${Number(rep.totalGross || 0).toFixed(2).replace('.', ',')}`;
    document.getElementById('fin-val-actual-received').textContent = `R$ ${Number(rep.totalRevenueActual || 0).toFixed(2).replace('.', ',')}`;
    document.getElementById('fin-val-signals-confirmed').textContent = `R$ ${Number(rep.totalSignalsConfirmed || 0).toFixed(2).replace('.', ',')}`;
    document.getElementById('fin-val-signals-pending').textContent = `R$ ${Number(rep.totalSignalsPending || 0).toFixed(2).replace('.', ',')}`;
    document.getElementById('fin-val-discounts').textContent = `R$ ${Number(rep.totalDiscounts || 0).toFixed(2).replace('.', ',')}`;
    document.getElementById('fin-val-ticket').textContent = `R$ ${Number(rep.averageTicket || 0).toFixed(2).replace('.', ',')}`;
    document.getElementById('fin-val-appts-count').textContent = rep.appointmentsCount || 0;
    document.getElementById('fin-val-completed-count').textContent = rep.completedCount || 0;

    const tableBody = document.getElementById('fin-appts-table-body');
    if (!tableBody) return;

    if (rep.list.length === 0) {
      tableBody.innerHTML = '<tr><td colspan="7" class="text-center p-3 text-muted">Nenhum procedimento encontrado para os filtros selecionados.</td></tr>';
      return;
    }

    tableBody.innerHTML = rep.list.map(a => {
      const aTotal = Number(a.priceTotal || 0);
      const aDisc = Number(a.discount || 0);
      const aSignal = Number(a.signalValue || 0);
      const net = aTotal - aDisc;
      return `
        <tr>
          <td>${this.notifications.formatDate(a.date)} ${a.time}</td>
          <td><strong>${a.clientName}</strong></td>
          <td><span class="badge badge-gold">${a.serviceName}</span></td>
          <td>R$ ${aTotal.toFixed(2).replace('.', ',')}</td>
          <td>R$ ${aSignal.toFixed(2).replace('.', ',')} <span class="badge ${a.signalStatus === 'CONFIRMED' ? 'badge-success' : 'badge-warning'}">${a.signalStatus === 'CONFIRMED' ? 'Confirmado' : 'Pendente'}</span></td>
          <td>R$ ${aDisc.toFixed(2).replace('.', ',')}</td>
          <td><strong>R$ ${net.toFixed(2).replace('.', ',')}</strong></td>
        </tr>
      `;
    }).join('');
  }

  // --- 9. CONFIGURAÇÕES DA EMPRESA ATIVA, SINAL & LOGO ---
  toggleSignalPercentInput(enable) {
    const row = document.getElementById('signal-percent-row');
    if (row) {
      row.style.display = enable ? 'block' : 'none';
    }
  }

  renderSettingsTab() {
    const settings = this.storage.getSettings();
    const comp = this.storage.getActiveCompany() || {};

    document.getElementById('setting-app-name').value = settings.appName || comp.name || '';
    document.getElementById('setting-tagline').value = settings.tagline || comp.tagline || '';
    document.getElementById('setting-owner-name').value = settings.ownerName || comp.ownerName || '';
    document.getElementById('setting-phone').value = settings.phone || comp.phone || '';
    document.getElementById('setting-app-url').value = settings.appUrl || this.storage.getCompanyShareLink(comp.id);
    document.getElementById('setting-pix-key').value = settings.pixKey || comp.pixKey || '';
    document.getElementById('setting-pix-type').value = settings.pixType || comp.pixType || 'Telefone';
    document.getElementById('setting-pix-owner').value = settings.pixOwner || comp.pixOwner || '';
    document.getElementById('setting-admin-pin').value = settings.adminPin || comp.adminPin || '211312';

    // Sinal obrigatório ou livre
    const requireSignal = comp.requireSignal !== false;
    const signalPercent = comp.signalPercent || 50;
    const optYes = document.getElementById('setting-signal-yes');
    const optNo = document.getElementById('setting-signal-no');
    if (optYes) optYes.checked = requireSignal;
    if (optNo) optNo.checked = !requireSignal;

    const percentInput = document.getElementById('setting-signal-percent');
    if (percentInput) percentInput.value = signalPercent;
    this.toggleSignalPercentInput(requireSignal);

    // Robô Automático de WhatsApp
    const autoWaEnabled = comp.autoWaEnabled !== false;
    const chkAutoWa = document.getElementById('setting-auto-wa-enabled');
    if (chkAutoWa) chkAutoWa.checked = autoWaEnabled;
    const selAutoWaProvider = document.getElementById('setting-auto-wa-provider');
    if (selAutoWaProvider) selAutoWaProvider.value = comp.autoWaProvider || 'SIMULATED';
    const inputAutoWaUrl = document.getElementById('setting-auto-wa-url');
    if (inputAutoWaUrl) inputAutoWaUrl.value = comp.autoWaUrl || '';
    const inputAutoWaToken = document.getElementById('setting-auto-wa-token');
    if (inputAutoWaToken) inputAutoWaToken.value = comp.autoWaToken || '';

    const logoPreview = document.getElementById('setting-logo-preview');
    if (logoPreview) {
      logoPreview.src = settings.logoUrl || './assets/icons/icon.svg';
    }

    // Consulta status do robô de WhatsApp próprio do site
    this.checkWhatsAppBotStatus();
  }

  checkWhatsAppBotStatus() {
    const badges = [
      document.getElementById('wa-bot-badge'),
      document.getElementById('maint-wa-bot-badge'),
      document.getElementById('master-wa-bot-badge')
    ].filter(Boolean);
    const qrImgs = [
      document.getElementById('wa-bot-qr-img'),
      document.getElementById('maint-wa-bot-qr-img'),
      document.getElementById('master-wa-bot-qr-img')
    ].filter(Boolean);
    const loadings = [
      document.getElementById('wa-bot-qr-loading'),
      document.getElementById('maint-wa-bot-qr-loading'),
      document.getElementById('master-wa-bot-qr-loading')
    ].filter(Boolean);
    const connectedMsgs = [
      document.getElementById('wa-bot-connected-msg'),
      document.getElementById('maint-wa-bot-connected'),
      document.getElementById('master-wa-bot-connected')
    ].filter(Boolean);
    const phoneDisplays = [
      document.getElementById('wa-bot-phone-display'),
      document.getElementById('maint-wa-bot-phone-text'),
      document.getElementById('master-wa-bot-phone-text')
    ].filter(Boolean);

    if (badges.length === 0 && qrImgs.length === 0) return;

    const botBase = (typeof this.storage.getBotApiUrl === 'function') ? this.storage.getBotApiUrl() : '';
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

    // Para profissionais parceiras (que não são Super Admin), não exige QR Code no celular delas
    if (this.authRole !== 'SUPER_ADMIN') {
      const qrContainers = [
        document.getElementById('wa-bot-qr-container'),
        document.getElementById('maint-wa-bot-qr-box')
      ].filter(Boolean);
      const comp = this.storage.getActiveCompany();
      const phoneTxt = comp && comp.phone ? comp.phone : 'seu número cadastrado';

      qrContainers.forEach(box => {
        if (box.previousElementSibling && box.previousElementSibling.tagName === 'P') {
          box.previousElementSibling.innerHTML = 'Seu espaço já utiliza o <strong>Robô Oficial do Éclat</strong> para confirmações e lembretes automáticos.';
        }
        box.innerHTML = `
          <div style="text-align: center; padding: 0.75rem 0.5rem;">
            <span style="font-size: 2rem;">🛡️</span>
            <h4 style="color: #15803D; font-weight: 700; margin: 0.35rem 0;">Robô Oficial do Éclat (Sem Risco para seu Celular!)</h4>
            <p class="text-xs text-muted" style="margin: 0 auto; max-width: 460px; line-height: 1.5;">
              Você <strong>não precisa ler QR Code</strong> nem conectar seu aparelho. Basta manter seu WhatsApp (<strong>${phoneTxt}</strong>) salvo nas configurações que o robô oficial do Éclat envia as confirmações e avisos automaticamente!
            </p>
          </div>
        `;
      });
    }

    if (!botBase && !isLocal) {
      badges.forEach(b => {
        b.className = 'badge badge-warning';
        b.textContent = '🟡 Servidor do Robô não configurado';
      });
      loadings.forEach(l => {
        l.style.display = 'block';
        l.textContent = 'Cole o link do servidor Render acima e clique em "Salvar & Conectar" para gerar o QR Code.';
      });
      return;
    }

    fetch(`${botBase}/api/whatsapp/status`)
      .then(res => res.json())
      .then(data => {
        if (data.status === 'CONNECTED') {
          badges.forEach(b => {
            b.className = 'badge badge-success';
            b.textContent = '🟢 Robô Oficial Conectado';
          });
          loadings.forEach(l => l.style.display = 'none');
          qrImgs.forEach(img => img.style.display = 'none');
          connectedMsgs.forEach(m => m.style.display = 'block');
          phoneDisplays.forEach(p => {
            p.textContent = `Robô ativo e pareado com: ${data.phone || 'WhatsApp Oficial Éclat'}`;
          });
        } else if (data.status === 'SCAN_QR' && data.qrCode) {
          badges.forEach(b => {
            b.className = 'badge badge-warning';
            b.textContent = '🟡 Aguardando Leitura do QR Code';
          });
          loadings.forEach(l => l.style.display = 'none');
          connectedMsgs.forEach(m => m.style.display = 'none');
          qrImgs.forEach(img => {
            img.src = data.qrCode;
            img.style.display = 'block';
          });
        } else {
          badges.forEach(b => {
            b.className = 'badge badge-warning';
            b.textContent = '⏳ Inicializando Robô...';
          });
          loadings.forEach(l => {
            l.style.display = 'block';
            l.textContent = '⏳ Conectando ao servidor do robô (pode levar alguns segundos se estava em repouso)...';
          });
          qrImgs.forEach(img => img.style.display = 'none');
          connectedMsgs.forEach(m => m.style.display = 'none');
        }
      })
      .catch(() => {
        badges.forEach(b => {
          b.className = 'badge badge-warning';
          b.textContent = '⏳ Aguardando Servidor';
        });
        loadings.forEach(l => {
          l.style.display = 'block';
          l.textContent = 'Servidor do robô ainda iniciando ou offline. Aguarde 15s e clique em "Atualizar Status".';
        });
      });
  }

  handleLogoFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.notifications.showToast('Por favor, selecione uma imagem válida (PNG, JPG, SVG).', 'warning');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target.result;
      this.storage.updateSettings({ logoUrl: dataUrl });
      
      const logoPreview = document.getElementById('setting-logo-preview');
      if (logoPreview) logoPreview.src = dataUrl;

      window.clientApp.renderHeader();
      this.notifications.showToast('Logo atualizada com sucesso!', 'success');
    };
    reader.readAsDataURL(file);
  }

  removeLogo() {
    this.storage.updateSettings({ logoUrl: '' });
    const logoPreview = document.getElementById('setting-logo-preview');
    if (logoPreview) logoPreview.src = './assets/icons/icon.svg';
    window.clientApp.renderHeader();
    this.notifications.showToast('Logo removida. Usando monograma padrão dourado.', 'info');
  }

  saveAppSettings() {
    const appName = document.getElementById('setting-app-name').value.trim();
    const tagline = document.getElementById('setting-tagline').value.trim();
    const ownerName = document.getElementById('setting-owner-name').value.trim();
    const phone = document.getElementById('setting-phone').value.trim();
    const pixKey = document.getElementById('setting-pix-key').value.trim();
    const pixType = document.getElementById('setting-pix-type').value.trim();
    const pixOwner = document.getElementById('setting-pix-owner').value.trim();
    const adminPin = document.getElementById('setting-admin-pin').value.trim();

    const optYes = document.getElementById('setting-signal-yes');
    const requireSignal = optYes ? optYes.checked : true;
    const signalPercent = parseInt(document.getElementById('setting-signal-percent')?.value || '50', 10);

    const autoWaEnabled = document.getElementById('setting-auto-wa-enabled') ? document.getElementById('setting-auto-wa-enabled').checked : true;
    const autoWaProvider = document.getElementById('setting-auto-wa-provider')?.value || 'SIMULATED';
    const autoWaUrl = document.getElementById('setting-auto-wa-url')?.value.trim() || '';
    const autoWaToken = document.getElementById('setting-auto-wa-token')?.value.trim() || '';

    if (!appName || !ownerName) {
      this.notifications.showToast('Informe pelo menos o nome da empresa e o nome da responsável.', 'warning');
      return;
    }

    const comp = this.storage.getActiveCompany();

    this.storage.updateCompany(comp.id, {
      name: appName,
      tagline,
      ownerName,
      phone,
      pixKey,
      pixType,
      pixOwner,
      requireSignal,
      signalPercent,
      autoWaEnabled,
      autoWaProvider,
      autoWaUrl,
      autoWaToken,
      adminPin: adminPin || comp.adminPin || '211312'
    });

    this.storage.updateSettings({
      appName,
      tagline,
      ownerName,
      phone,
      pixKey,
      pixType,
      pixOwner,
      requireSignal,
      signalPercent,
      autoWaEnabled,
      autoWaProvider,
      autoWaUrl,
      autoWaToken,
      adminPin: adminPin || comp.adminPin || '211312'
    });

    // Se for a conta da Éclat / Super Admin, sincroniza também o PIN Master da plataforma
    if (comp.id === 'emp-eclat' || comp.slug === 'eclat' || this.authRole === 'SUPER_ADMIN') {
      if (adminPin) {
        this.storage.updatePlatformSettings({ superAdminPin: adminPin });
      }
    }

    this.updateAdminSidebarProfile();
    window.clientApp.renderHeader();
    this.notifications.showToast('Configurações salvas com sucesso! A política de sinal e os dados do PIX estão ativos.', 'success');
  }

  resetAllData() {
    if (confirm('⚠️ Deseja restaurar todos os dados para os padrões da demonstração?')) {
      this.storage.resetToDefault();
      this.notifications.showToast('Dados restaurados com sucesso!', 'info');
      setTimeout(() => location.reload(), 500);
    }
  }
}

// Inicialização segura após a definição da classe AdminPanel
function initAdminPanel() {
  if (!window.adminPanel) {
    window.adminPanel = new AdminPanel();
    try {
      if (localStorage.getItem('eclat_admin_logged_in') === 'true') {
        window.adminPanel.isAuthenticated = true;
        window.adminPanel.authRole = localStorage.getItem('eclat_admin_role') || 'SUPER_ADMIN';
      }
    } catch (e) {}
    window.adminPanel.init();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAdminPanel);
} else {
  initAdminPanel();
}
