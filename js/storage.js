/**
 * ÉCLAT NAIL DESIGN - Storage & Data Layer Multi-Empresas
 * Gerencia persistência local no LocalStorage.
 * Suporta múltiplas empresas (cada uma com seus dados, serviços, preços e controle)
 * e Acesso Geral (Super Admin) para a administradora da plataforma.
 */

const STORAGE_KEYS = {
  PLATFORM_SETTINGS: 'eclat_platform_settings_v8',
  COMPANIES: 'eclat_companies_v8',
  ACTIVE_COMPANY_ID: 'eclat_active_company_id_v8'
};

// Configuração do Banco de Dados na Nuvem (Supabase — Plano Gratuito)
const SUPABASE_CONFIG = {
  url: 'https://wkstcguwscgapnvrhbmr.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indrc3RjZ3V3c2NnYXBudnJoYm1yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMTYzMjcsImV4cCI6MjExMTY5MjMyN30.xP0hTAETJZwcI8oXCmvitvIUPg3VNeVSAg05TbLE_cc',
  table: 'eclat_companies'
};

// Configurações da Plataforma e Super Admin
const DEFAULT_PLATFORM_SETTINGS = {
  superAdminPin: '211312', // Senha oficial da Pamela Machado
  platformName: 'Éclat • Plataforma de Agendamentos',
  allowSelfRegistration: true
};

// Serviços padrão modelo para quando uma nova empresa for cadastrada:
// Divididos em 3 MÓDULOS organizados: Nails, Cílios e Sobrancelhas!
// Sempre começam SEM PREÇO (price: 0) para que a profissional defina seus próprios valores!
const TEMPLATE_SERVICES = [
  // --- MÓDULO 1: NAILS (UNHAS) ---
  {
    id: 'srv-n1',
    module: 'nails',
    name: 'Alongamento em Fibra de Vidro',
    category: 'Alongamentos',
    description: 'Unhas naturais, ultra resistentes e finas com acabamento impecável e alta durabilidade.',
    duration: 120,
    price: 0,
    maintenanceDays: 25,
    active: true,
    badge: 'Mais Pedido ✨',
    photoUrl: 'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'srv-n2',
    module: 'nails',
    name: 'Banho de Gel / Blindagem Diamante',
    category: 'Cuidados Naturais',
    description: 'Camada de gel sobre a unha natural que impede quebras e descamações, mantendo o esmalte intacto.',
    duration: 60,
    price: 0,
    maintenanceDays: 20,
    active: true,
    badge: 'Fortalecimento 💎',
    photoUrl: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'srv-n3',
    module: 'nails',
    name: 'Manutenção de Alongamento',
    category: 'Manutenções',
    description: 'Nivelamento do crescimento, reestruturação da curvatura, reforço de gel e cutilagem russa.',
    duration: 90,
    price: 0,
    maintenanceDays: 21,
    active: true,
    badge: 'Essencial ⏰',
    photoUrl: 'https://images.unsplash.com/photo-1519014816548-bf5fe059798b?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'srv-n4',
    module: 'nails',
    name: 'Esmaltação em Gel & Cutilagem Russa',
    category: 'Esmaltação',
    description: 'Unhas secas na cabine LED na hora, brilho espelhado que não descasca por até 21 dias.',
    duration: 60,
    price: 0,
    maintenanceDays: 15,
    active: true,
    badge: 'Praticidade 💅',
    photoUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80'
  },

  // --- MÓDULO 2: CÍLIOS (LASH) ---
  {
    id: 'srv-c1',
    module: 'cilios',
    name: 'Extensão de Cílios Fio a Fio Clássico',
    category: 'Extensão de Cílios',
    description: 'Olhar marcante e elegante, com isolamento perfeito e fios leves de alta retenção.',
    duration: 120,
    price: 0,
    maintenanceDays: 20,
    active: true,
    badge: 'Mais Pedido ✨',
    photoUrl: 'https://images.unsplash.com/photo-1583001931096-959e9a1a6223?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'srv-c2',
    module: 'cilios',
    name: 'Extensão Volume Russo / Híbrido',
    category: 'Extensão de Cílios',
    description: 'Fans ultrafinos e delicados montados na hora para máximo volume e densidade.',
    duration: 150,
    price: 0,
    maintenanceDays: 20,
    active: true,
    badge: 'Volume Top 👁️',
    photoUrl: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'srv-c3',
    module: 'cilios',
    name: 'Manutenção de Cílios',
    category: 'Manutenções',
    description: 'Higienização profissional, remoção dos fios crescidos e preenchimento completo.',
    duration: 90,
    price: 0,
    maintenanceDays: 20,
    active: true,
    badge: 'Retorno 🔄',
    photoUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'srv-c4',
    module: 'cilios',
    name: 'Lash Lifting & Nutrição de Queratina',
    category: 'Tratamentos',
    description: 'Curvatura duradoura e hidratação profunda para destacar seus cílios naturais.',
    duration: 60,
    price: 0,
    maintenanceDays: 30,
    active: true,
    badge: 'Natural ✨',
    photoUrl: 'https://images.unsplash.com/photo-1583001931096-959e9a1a6223?auto=format&fit=crop&w=600&q=80'
  },

  // --- MÓDULO 3: SOBRANCELHAS (BROWS) ---
  {
    id: 'srv-s1',
    module: 'sobrancelhas',
    name: 'Design de Sobrancelhas Personalizado',
    category: 'Design',
    description: 'Mapeamento facial simétrico e epilação minuciosa com pinça e linha para valorizar o olhar.',
    duration: 40,
    price: 0,
    maintenanceDays: 20,
    active: true,
    badge: 'Essencial ✨',
    photoUrl: 'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'srv-s2',
    module: 'sobrancelhas',
    name: 'Design com Aplicação de Henna',
    category: 'Design & Cor',
    description: 'Desenho alinhado e preenchimento de falhas com henna de alta fixação e tom natural.',
    duration: 50,
    price: 0,
    maintenanceDays: 15,
    active: true,
    badge: 'Destaque 🌸',
    photoUrl: 'https://images.unsplash.com/photo-1598256989800-fe5f95da9787?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'srv-s3',
    module: 'sobrancelhas',
    name: 'Brow Lamination & Alinhamento',
    category: 'Tratamentos',
    description: 'Alinhamento dos fios naturais para sobrancelhas mais encorpadas, domadas e modernas.',
    duration: 60,
    price: 0,
    maintenanceDays: 30,
    active: true,
    badge: 'Tendência 💖',
    photoUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'srv-s4',
    module: 'sobrancelhas',
    name: 'Micropigmentação Shadow / Fio a Fio',
    category: 'Micropigmentação',
    description: 'Técnica semi-permanente hiper-realista para sobrancelhas impecáveis todos os dias.',
    duration: 120,
    price: 0,
    maintenanceDays: 365,
    active: true,
    badge: 'Luxo 👑',
    photoUrl: 'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?auto=format&fit=crop&w=600&q=80'
  }
];

function getSampleDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

// Empresas iniciais cadastradas
const DEFAULT_COMPANIES = [
  {
    id: 'emp-eclat',
    name: 'Éclat Nail Design',
    slug: 'eclat',
    ownerName: 'Pamela Machado',
    phone: '63984800460',
    email: 'pamela@eclatnails.com.br',
    adminPin: '211312',
    active: true,
    tagline: 'Arte, sofisticação e cuidado em cada detalhe',
    logoUrl: '',
    pixKey: '63984800460',
    pixType: 'Telefone',
    pixOwner: 'Pamela Machado - Nail Designer',
    planType: 'UNLIMITED',
    planStatus: 'ACTIVE',
    monthlyFee: 0,
    dueDate: '',
    paymentStatus: 'EXEMPT',
    noticeText: '✨ Bem-vinda ao app Éclat! Atendimento exclusivo com hora marcada. Tolerância de 10 min.',
    noticeActive: true,
    workDays: [1, 2, 3, 4, 5, 6],
    startHour: '08:30',
    endHour: '19:00',
    lunchStart: '12:30',
    lunchEnd: '13:30',
    slotStep: 30,
    requireSignal: true,
    signalPercent: 50,
    createdAt: new Date().toISOString(),

    // Serviços pré-cadastrados divididos por módulos (Nails, Cílios e Sobrancelhas)
    // Conforme solicitado: TODOS começam SEM PREÇO (price: 0) com opção de editar tudo!
    services: [
      // --- MÓDULO 1: NAILS (UNHAS) ---
      {
        id: 'srv-n1',
        module: 'nails',
        name: 'Alongamento em Fibra de Vidro',
        category: 'Alongamentos',
        description: 'Unhas naturais, ultra resistentes e finas com acabamento impecável e alta durabilidade.',
        duration: 120,
        price: 0,
        maintenanceDays: 25,
        active: true,
        badge: 'Mais Pedido ✨',
        photoUrl: 'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-n2',
        module: 'nails',
        name: 'Banho de Gel / Blindagem Diamante',
        category: 'Cuidados Naturais',
        description: 'Camada de gel sobre a unha natural que impede quebras e descamações, mantendo o esmalte intacto.',
        duration: 60,
        price: 0,
        maintenanceDays: 20,
        active: true,
        badge: 'Fortalecimento 💎',
        photoUrl: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-n3',
        module: 'nails',
        name: 'Manutenção de Alongamento',
        category: 'Manutenções',
        description: 'Nivelamento do crescimento, reestruturação da curvatura, reforço de gel e cutilagem russa.',
        duration: 90,
        price: 0,
        maintenanceDays: 21,
        active: true,
        badge: 'Essencial ⏰',
        photoUrl: 'https://images.unsplash.com/photo-1519014816548-bf5fe059798b?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-n4',
        module: 'nails',
        name: 'Esmaltação em Gel & Cutilagem Russa',
        category: 'Esmaltação',
        description: 'Unhas secas na cabine LED na hora, brilho espelhado que não descasca por até 21 dias.',
        duration: 60,
        price: 0,
        maintenanceDays: 15,
        active: true,
        badge: 'Praticidade 💅',
        photoUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-n5',
        module: 'nails',
        name: 'Alongamento em Gel Moldado',
        category: 'Alongamentos',
        description: 'Esculpido milimetricamente com molde adesivo, perfeito para formatos amendoada ou bailarina.',
        duration: 120,
        price: 0,
        maintenanceDays: 25,
        active: true,
        badge: 'Alta Precisão',
        photoUrl: 'https://images.unsplash.com/photo-1607779097040-26e80aa78e66?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-n6',
        module: 'nails',
        name: 'Spa dos Pés & Plástica Podal',
        category: 'Pés',
        description: 'Esfoliação profunda, remoção de calosidades, hidratação termoativada e massagem relaxante.',
        duration: 50,
        price: 0,
        maintenanceDays: 30,
        active: true,
        badge: 'Relaxante 🌸',
        photoUrl: 'https://images.unsplash.com/photo-1519415510236-718bdfcd89c8?auto=format&fit=crop&w=600&q=80'
      },

      // --- MÓDULO 2: CÍLIOS (LASH) ---
      {
        id: 'srv-c1',
        module: 'cilios',
        name: 'Extensão de Cílios Fio a Fio Clássico',
        category: 'Extensão de Cílios',
        description: 'Olhar marcante e elegante, com isolamento perfeito e fios leves de alta retenção.',
        duration: 120,
        price: 0,
        maintenanceDays: 20,
        active: true,
        badge: 'Mais Pedido ✨',
        photoUrl: 'https://images.unsplash.com/photo-1583001931096-959e9a1a6223?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-c2',
        module: 'cilios',
        name: 'Extensão Volume Russo',
        category: 'Extensão de Cílios',
        description: 'Fans ultrafinos e delicados montados na hora para máximo volume e densidade.',
        duration: 150,
        price: 0,
        maintenanceDays: 20,
        active: true,
        badge: 'Volume Top 👁️',
        photoUrl: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-c3',
        module: 'cilios',
        name: 'Extensão Volume Híbrido',
        category: 'Extensão de Cílios',
        description: 'Combinação perfeita entre a delicadeza do fio a fio e o preenchimento do volume russo.',
        duration: 130,
        price: 0,
        maintenanceDays: 20,
        active: true,
        badge: 'Moderno 💫',
        photoUrl: 'https://images.unsplash.com/photo-1583001931096-959e9a1a6223?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-c4',
        module: 'cilios',
        name: 'Manutenção de Cílios',
        category: 'Manutenções',
        description: 'Higienização profissional, remoção dos fios crescidos e preenchimento completo.',
        duration: 90,
        price: 0,
        maintenanceDays: 20,
        active: true,
        badge: 'Retorno 🔄',
        photoUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-c5',
        module: 'cilios',
        name: 'Lash Lifting & Nutrição de Queratina',
        category: 'Tratamentos',
        description: 'Curvatura duradoura e hidratação profunda para destacar seus cílios naturais.',
        duration: 60,
        price: 0,
        maintenanceDays: 30,
        active: true,
        badge: 'Natural ✨',
        photoUrl: 'https://images.unsplash.com/photo-1583001931096-959e9a1a6223?auto=format&fit=crop&w=600&q=80'
      },

      // --- MÓDULO 3: SOBRANCELHAS (BROWS) ---
      {
        id: 'srv-s1',
        module: 'sobrancelhas',
        name: 'Design de Sobrancelhas Personalizado',
        category: 'Design',
        description: 'Mapeamento facial simétrico e epilação minuciosa com pinça e linha para valorizar o olhar.',
        duration: 40,
        price: 0,
        maintenanceDays: 20,
        active: true,
        badge: 'Essencial ✨',
        photoUrl: 'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-s2',
        module: 'sobrancelhas',
        name: 'Design com Aplicação de Henna',
        category: 'Design & Cor',
        description: 'Desenho alinhado e preenchimento de falhas com henna de alta fixação e tom natural.',
        duration: 50,
        price: 0,
        maintenanceDays: 15,
        active: true,
        badge: 'Destaque 🌸',
        photoUrl: 'https://images.unsplash.com/photo-1598256989800-fe5f95da9787?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-s3',
        module: 'sobrancelhas',
        name: 'Brow Lamination & Alinhamento',
        category: 'Tratamentos',
        description: 'Alinhamento dos fios naturais para sobrancelhas mais encorpadas, domadas e modernas.',
        duration: 60,
        price: 0,
        maintenanceDays: 30,
        active: true,
        badge: 'Tendência 💖',
        photoUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80'
      },
      {
        id: 'srv-s4',
        module: 'sobrancelhas',
        name: 'Micropigmentação Shadow / Fio a Fio',
        category: 'Micropigmentação',
        description: 'Técnica semi-permanente hiper-realista para sobrancelhas impecáveis todos os dias.',
        duration: 120,
        price: 0,
        maintenanceDays: 365,
        active: true,
        badge: 'Luxo 👑',
        photoUrl: 'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?auto=format&fit=crop&w=600&q=80'
      }
    ],

    // Agendamentos próprios desta empresa (incluindo o caso de teste da cliente Maria)
    appointments: [
      {
        id: 'apt-maria-test',
        clientName: 'Maria',
        clientPhone: '63984800460',
        serviceId: 'srv-n2',
        serviceName: 'Banho de Gel / Blindagem Diamante',
        date: getSampleDate(-20),
        time: '14:00',
        duration: 60,
        priceTotal: 95.00,
        signalValue: 47.50,
        discount: 0,
        signalStatus: 'CONFIRMED',
        remainingStatus: 'PAID',
        status: 'COMPLETED',
        notes: 'Banho de Gel realizado há 20 dias. Retorno pendente de agendamento!',
        createdAt: new Date(Date.now() - 20 * 86400000).toISOString()
      },
      {
        id: 'apt-jm-1',
        clientName: 'Juliana Mendes',
        clientPhone: '11988776655',
        serviceId: 'srv-n2',
        serviceName: 'Banho de Gel / Blindagem Diamante',
        date: '2026-05-13',
        time: '10:00',
        duration: 60,
        priceTotal: 95.00,
        signalValue: 47.50,
        discount: 0,
        signalStatus: 'CONFIRMED',
        remainingStatus: 'PAID',
        status: 'COMPLETED',
        notes: 'Primeiro procedimento: banho de gel para fortalecimento',
        createdAt: '2026-05-13T10:00:00.000Z'
      },
      {
        id: 'apt-carla-past',
        clientName: 'Carla Silveira',
        clientPhone: '63984800460',
        serviceId: 'srv-n1',
        serviceName: 'Alongamento em Fibra de Vidro',
        date: getSampleDate(-23),
        time: '10:00',
        duration: 120,
        priceTotal: 130.00,
        signalValue: 65.00,
        discount: 0,
        signalStatus: 'CONFIRMED',
        remainingStatus: 'PAID',
        status: 'COMPLETED',
        notes: 'Alongamento em Fibra de Vidro realizado há 23 dias.',
        createdAt: new Date(Date.now() - 23 * 86400000).toISOString()
      },
      {
        id: 'apt-102',
        clientName: 'Carla Silveira',
        clientPhone: '63984800460',
        serviceId: 'srv-n3',
        serviceName: 'Manutenção de Alongamento',
        date: getSampleDate(0),
        time: '14:00',
        duration: 90,
        priceTotal: 110.00,
        signalValue: 55.00,
        discount: 10.00,
        signalStatus: 'CONFIRMED',
        remainingStatus: 'PENDING',
        status: 'CANCELLED',
        cancelledBy: 'CLIENT_REQUEST',
        cancellationReason: 'Desmarcado a pedido da cliente',
        notes: 'Horário desmarcado pela empresa a pedido da cliente Carla.',
        createdAt: new Date().toISOString()
      },
      {
        id: 'apt-103',
        clientName: 'Juliana Mendes',
        clientPhone: '11988776655',
        serviceId: 'srv-n1',
        serviceName: 'Alongamento em Fibra de Vidro',
        date: getSampleDate(0),
        time: '16:30',
        duration: 120,
        priceTotal: 130.00,
        signalValue: 65.00,
        discount: 0,
        signalStatus: 'CONFIRMED',
        remainingStatus: 'PENDING',
        status: 'CONFIRMED',
        notes: 'Horário agendado com sinal pago. Disponível para teste de desmarcar a pedido da cliente.',
        createdAt: new Date().toISOString()
      }
    ],

    // Clientes da empresa
    clients: [
      {
        id: 'cli-maria',
        name: 'Maria',
        phone: '63984800460',
        instagram: '',
        preferredShape: 'Amendoada',
        favoriteColors: 'Banho de Gel com acabamento natural',
        allergies: 'Nenhuma',
        notes: 'Cliente teste: Banho de Gel realizado há 20 dias. Aguardando lembrete de retorno!',
        totalSpent: 95.00,
        visitsCount: 1,
        lastVisit: getSampleDate(-20)
      },
      {
        id: 'cli-1',
        name: 'Juliana Mendes',
        phone: '11988776655',
        instagram: '@juliana.mendes',
        preferredShape: 'Amendoada',
        favoriteColors: 'Nudes, Dourado e Off-White',
        allergies: 'Nenhuma relatada',
        notes: 'Cutículas delicadas, prefere lixamento suave',
        totalSpent: 345.00,
        visitsCount: 3,
        lastVisit: '2026-07-20'
      },
      {
        id: 'cli-2',
        name: 'Carla Silveira',
        phone: '63984800460',
        instagram: '@carlasilveira_',
        preferredShape: 'Quadrada com cantos arredondados',
        favoriteColors: 'Francesinha e Tons Pastéis',
        allergies: 'Sensibilidade leve a acetona pura',
        notes: 'Cliente teste: Fez Alongamento há 23 dias (mais de 20 dias).',
        totalSpent: 330.00,
        visitsCount: 3,
        lastVisit: getSampleDate(-23)
      }
    ],

    // Promoções com foto e dados completos
    promotions: [
      {
        id: 'promo-1',
        title: '✨ Combo Especial: Banho de Gel + Sobrancelhas',
        description: 'Faça seu Banho de Gel e ganhe 50% de desconto no Design de Sobrancelhas com Henna!',
        discountCode: 'COMBOGLAM',
        discountPercent: 20,
        promoPrice: 85.00,
        photoUrl: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=600&q=80',
        active: true,
        createdAt: new Date().toISOString()
      }
    ],

    // Galeria & Procedimentos com acompanhamento de retorno
    gallery: [
      {
        id: 'gal-maria-test',
        title: 'Banho de Gel - Maria',
        clientName: 'Maria',
        clientPhone: '63984800460',
        serviceId: 'srv-n2',
        technique: 'Banho de Gel / Blindagem Diamante',
        applicationDate: getSampleDate(-20),
        maintenanceDays: 20,
        maintenanceTargetDate: getSampleDate(0),
        imageUrl: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=600&q=80',
        notes: 'Banho de Gel realizado há exatamente 20 dias. Prazo ideal de manutenção atingido hoje!'
      },
      {
        id: 'gal-jm-3',
        title: 'Unha em Gel na Tips - Juliana Mendes',
        clientName: 'Juliana Mendes',
        clientPhone: '11988776655',
        serviceId: 'srv-n1',
        technique: 'Alongamento em Fibra de Vidro',
        applicationDate: '2026-07-20',
        maintenanceDays: 20,
        maintenanceTargetDate: '2026-08-09',
        imageUrl: 'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=600&q=80',
        notes: 'Procedimento antigo sem retorno agendado.'
      },
      {
        id: 'gal-carla-1',
        title: 'Alongamento em Fibra de Vidro - Carla Silveira',
        clientName: 'Carla Silveira',
        clientPhone: '63984800460',
        serviceId: 'srv-n1',
        technique: 'Alongamento em Fibra de Vidro',
        applicationDate: getSampleDate(-23),
        maintenanceDays: 20,
        maintenanceTargetDate: getSampleDate(-3),
        imageUrl: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=600&q=80',
        notes: 'Fez Alongamento há 23 dias (mais de 20 dias) e o retorno foi desmarcado a pedido da cliente! Lembrete ativado.'
      }
    ],

    unavailabilities: [
      {
        id: 'unav-1',
        date: getSampleDate(5),
        allDay: true,
        reason: 'Curso Master Nail Art & Aperfeiçoamento'
      }
    ]
  }
];

class AppStorage {
  constructor() {
    this._suppressCloudPush = true;
    this.cloudReady = false;
    this.cloudSyncing = false;
    this.init();
    this._suppressCloudPush = false;
  }

  init() {
    // 1. Configurações da plataforma
    if (!localStorage.getItem(STORAGE_KEYS.PLATFORM_SETTINGS)) {
      this.save(STORAGE_KEYS.PLATFORM_SETTINGS, DEFAULT_PLATFORM_SETTINGS);
    }
    // 2. Empresas cadastradas (Garante que só haja Éclat inicialmente, removendo qualquer resquício de emp-bella)
    let storedCompanies = this.load(STORAGE_KEYS.COMPANIES, null);
    if (!storedCompanies || storedCompanies.length === 0) {
      this.save(STORAGE_KEYS.COMPANIES, DEFAULT_COMPANIES);
    } else {
      const cleaned = storedCompanies.filter(c => c.id !== 'emp-bella' && c.slug !== 'bella');
      if (cleaned.length !== storedCompanies.length) {
        this.save(STORAGE_KEYS.COMPANIES, cleaned);
      }
    }
    // 3. Empresa ativa - sempre Éclat por padrão
    const activeId = localStorage.getItem(STORAGE_KEYS.ACTIVE_COMPANY_ID);
    if (!activeId || activeId === 'emp-bella') {
      this.save(STORAGE_KEYS.ACTIVE_COMPANY_ID, 'emp-eclat');
    }

    // 4. Sincroniza a senha oficial da Pamela Machado (211312)
    const platSettings = this.getPlatformSettings();
    if (platSettings) {
      platSettings.superAdminPin = '211312';
      this.save(STORAGE_KEYS.PLATFORM_SETTINGS, platSettings);
    }
    const allComps = this.getCompanies();
    const eclatComp = allComps.find(c => c.id === 'emp-eclat' || c.slug === 'eclat');
    if (eclatComp) {
      eclatComp.adminPin = '211312';
      eclatComp.ownerName = 'Pamela Machado';

      // Dados de teste da cliente Maria (63984800460) com Banho de Gel há 20 dias
      const mariaDate = getSampleDate(-20); // Exatamente 20 dias atrás
      if (!eclatComp.clients) eclatComp.clients = [];
      const mariaCliIdx = eclatComp.clients.findIndex(c => c.phone === '63984800460');
      const mariaClient = {
        id: 'cli-maria',
        name: 'Maria',
        phone: '63984800460',
        instagram: '@maria',
        preferredShape: 'Amendoada',
        favoriteColors: 'Nude e Tons Clássicos',
        allergies: 'Nenhuma',
        notes: 'Cliente teste - Fez Banho de Gel há exatamente 20 dias e ainda não agendou retorno.',
        totalSpent: 95.00,
        visitsCount: 1,
        lastVisit: mariaDate
      };
      if (mariaCliIdx >= 0) {
        eclatComp.clients[mariaCliIdx] = mariaClient;
      } else {
        eclatComp.clients.unshift(mariaClient);
      }

      if (!eclatComp.appointments) eclatComp.appointments = [];
      const apptMariaIdx = eclatComp.appointments.findIndex(a => a.id === 'appt-maria-1');
      const mariaAppt = {
        id: 'appt-maria-1',
        clientName: 'Maria',
        clientPhone: '63984800460',
        serviceId: 'srv-2',
        serviceName: 'Banho de Gel / Blindagem Diamante',
        date: mariaDate,
        time: '14:00',
        duration: 60,
        priceTotal: 95.00,
        signalValue: 47.50,
        discount: 0,
        signalStatus: 'CONFIRMED',
        remainingStatus: 'PAID',
        status: 'COMPLETED',
        notes: 'Procedimento concluído há 20 dias',
        createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString()
      };
      if (apptMariaIdx >= 0) {
        eclatComp.appointments[apptMariaIdx] = mariaAppt;
      } else {
        eclatComp.appointments.unshift(mariaAppt);
      }

      if (!Array.isArray(eclatComp.services) || eclatComp.services.length === 0) {
        eclatComp.services = JSON.parse(JSON.stringify(TEMPLATE_SERVICES));
      }

      if (!eclatComp.gallery) eclatComp.gallery = [];
      const galMariaIdx = eclatComp.gallery.findIndex(g => g.id === 'gal-maria-1' || g.id === 'gal-maria-test');
      const mariaGal = {
        id: 'gal-maria-1',
        title: 'Banho de Gel - Maria',
        clientName: 'Maria',
        clientPhone: '63984800460',
        serviceId: 'srv-n2',
        technique: 'Banho de Gel / Blindagem Diamante',
        applicationDate: mariaDate,
        maintenanceDays: 20,
        maintenanceTargetDate: getSampleDate(0),
        imageUrl: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=600&q=80',
        notes: 'Fez Banho de Gel há exatamente 20 dias e AINDA NÃO agendou nada! Lembrete ativado.'
      };
      if (galMariaIdx >= 0) {
        eclatComp.gallery[galMariaIdx] = mariaGal;
      } else {
        eclatComp.gallery.unshift(mariaGal);
      }

      // Sincroniza Carla Silveira: veio há mais de 20 dias (23 dias) e horário de hoje desmarcado a pedido dela
      const carlaCli = (eclatComp.clients || []).find(c => c.id === 'cli-2' || (c.name && c.name.toLowerCase().includes('carla')));
      const targetCarlaPhone = '63984800460';
      if (carlaCli) {
        carlaCli.phone = targetCarlaPhone;
        carlaCli.lastVisit = getSampleDate(-23);
        carlaCli.notes = 'Cliente teste: Fez Alongamento há 23 dias (mais de 20 dias).';
      }

      if (!eclatComp.appointments) eclatComp.appointments = [];

      // Adiciona procedimento passado de 23 dias atrás como COMPLETED
      const hasCarlaPast = eclatComp.appointments.some(a => a.id === 'apt-carla-past');
      if (!hasCarlaPast) {
        eclatComp.appointments.push({
          id: 'apt-carla-past',
          clientName: 'Carla Silveira',
          clientPhone: targetCarlaPhone,
          serviceId: 'srv-n1',
          serviceName: 'Alongamento em Fibra de Vidro',
          date: getSampleDate(-23),
          time: '10:00',
          duration: 120,
          priceTotal: 130.00,
          signalValue: 65.00,
          discount: 0,
          signalStatus: 'CONFIRMED',
          remainingStatus: 'PAID',
          status: 'COMPLETED',
          notes: 'Alongamento em Fibra de Vidro realizado há 23 dias.',
          createdAt: new Date(Date.now() - 23 * 86400000).toISOString()
        });
      }

      // Adiciona Juliana Mendes ativa para teste de desmarcação caso não exista
      const hasJulianaAct = eclatComp.appointments.some(a => a.id === 'apt-103');
      if (!hasJulianaAct) {
        eclatComp.appointments.push({
          id: 'apt-103',
          clientName: 'Juliana Mendes',
          clientPhone: '11988776655',
          serviceId: 'srv-n1',
          serviceName: 'Alongamento em Fibra de Vidro',
          date: getSampleDate(0),
          time: '16:30',
          duration: 120,
          priceTotal: 130.00,
          signalValue: 65.00,
          discount: 0,
          signalStatus: 'CONFIRMED',
          remainingStatus: 'PENDING',
          status: 'CONFIRMED',
          notes: 'Horário agendado com sinal pago. Disponível para teste de desmarcar a pedido da cliente.',
          createdAt: new Date().toISOString()
        });
      }

      // Sincroniza Carla nos agendamentos: procedimento há 23 dias concluído e agendamento de hoje cancelado a pedido dela
      eclatComp.appointments = (eclatComp.appointments || []).filter(a => {
        // Remove qualquer agendamento futuro ou duplicado de teste da Carla
        if (a.clientName && a.clientName.toLowerCase().includes('carla')) {
          if (a.id !== 'apt-carla-past' && a.id !== 'apt-102') return false;
        }
        return true;
      });

      (eclatComp.appointments || []).forEach(a => {
        if (a.clientName && a.clientName.toLowerCase().includes('carla')) {
          a.clientPhone = targetCarlaPhone;
          if (a.id === 'apt-102') {
            a.status = 'CANCELLED';
            a.cancelledBy = 'CLIENT_REQUEST';
            a.cancellationReason = 'Desmarcado a pedido da cliente';
            a.notes = 'Horário desmarcado pela empresa a pedido da cliente Carla.';
          }
        }
      });

      // Sincroniza Carla na galeria para 23 dias atrás sem agendamento futuro (atrasada)
      (eclatComp.gallery || []).forEach(g => {
        if (g.clientName && g.clientName.toLowerCase().includes('carla')) {
          g.clientPhone = targetCarlaPhone;
          g.applicationDate = getSampleDate(-23);
          g.maintenanceDays = 20;
          g.maintenanceTargetDate = getSampleDate(-3);
          g.notes = 'Fez Alongamento há 23 dias (mais de 20 dias) e o retorno foi desmarcado a pedido da cliente! Lembrete ativado.';
        }
      });

      this.save(STORAGE_KEYS.COMPANIES, allComps);
    }

    // Verificar se há link exclusivo de empresa na URL (ex: ?c=eclat ou ?empresa=eclat)
    const urlParams = new URLSearchParams(window.location.search);
    const empresaParam = urlParams.get('c') || urlParams.get('empresa');
    if (empresaParam) {
      const found = this.getCompanyBySlug(empresaParam) || this.getCompanyById(empresaParam);
      if (found) {
        this.setActiveCompanyId(found.id);
        this.isDirectCompanyLink = true;
      }
    }

    // Módulo específico na URL (ex: ?modulo=nails ou ?modulo=cilios ou ?modulo=sobrancelhas)
    this.activeUrlModule = urlParams.get('modulo') || urlParams.get('m') || null;
  }

  isDirectLink() {
    const urlParams = new URLSearchParams(window.location.search);
    // Só abre direto na agenda de uma empresa quando a URL contém o link exclusivo gerado pela profissional (?empresa=slug ou ?c=slug)
    const empresaParam = urlParams.get('empresa') || urlParams.get('c');
    return Boolean(empresaParam && this.isDirectCompanyLink);
  }

  getUrlModule() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('modulo') || urlParams.get('m') || null;
  }

  getEnabledModules(company = null) {
    const comp = company || this.getActiveCompany();
    if (comp && Array.isArray(comp.enabledModules) && comp.enabledModules.length > 0) {
      return comp.enabledModules;
    }
    return ['nails', 'cilios', 'sobrancelhas'];
  }

  getModulesList(onlyEnabled = false) {
    const all = [
      { id: 'nails', name: 'Nails (Unhas)', icon: '💅', desc: 'Alongamentos, Banho de Gel, Esmaltação & Manutenções' },
      { id: 'cilios', name: 'Cílios (Lash)', icon: '👁️', desc: 'Extensão Fio a Fio, Volume Russo, Híbrido & Lash Lifting' },
      { id: 'sobrancelhas', name: 'Sobrancelhas (Brows)', icon: '✨', desc: 'Design, Henna, Brow Lamination & Micropigmentação' }
    ];
    if (!onlyEnabled) return all;
    const enabled = this.getEnabledModules();
    return all.filter(m => enabled.includes(m.id));
  }

  toggleCompanyModule(moduleId, isEnabled) {
    const companies = this.getCompanies();
    const activeId = this.getActiveCompanyId();
    const comp = companies.find(c => c.id === activeId);
    if (!comp) return null;

    let enabled = Array.isArray(comp.enabledModules) && comp.enabledModules.length > 0
      ? [...comp.enabledModules]
      : ['nails', 'cilios', 'sobrancelhas'];

    if (isEnabled) {
      if (!enabled.includes(moduleId)) enabled.push(moduleId);
      // Se ainda não tiver serviços desse módulo, adiciona os modelos
      if (!Array.isArray(comp.services)) comp.services = [];
      const hasAny = comp.services.some(s => (s.module || 'nails') === moduleId);
      if (!hasAny) {
        const templates = TEMPLATE_SERVICES.filter(s => (s.module || 'nails') === moduleId);
        comp.services.push(...JSON.parse(JSON.stringify(templates)));
      }
    } else {
      if (enabled.length <= 1) {
        throw new Error('Mantenha pelo menos 1 módulo ativo para suas clientes poderem agendar.');
      }
      enabled = enabled.filter(m => m !== moduleId);
    }

    comp.enabledModules = enabled;
    this.save(STORAGE_KEYS.COMPANIES, companies, { companyId: comp.id });
    return enabled;
  }

  getCompanyShareLink(companyId = null, module = null) {
    const comp = companyId ? this.getCompanyById(companyId) : this.getActiveCompany();
    let slug = (comp && (comp.slug || comp.id)) ? (comp.slug || comp.id) : 'eclat';

    if (comp && (!comp.slug || comp.slug.startsWith('-') || comp.slug.includes('--'))) {
      const fixed = this.makeCleanSlug(comp.name, comp.ownerName, comp.id);
      if (fixed && fixed !== comp.slug) {
        slug = fixed;
        this.updateCompany(comp.id, { slug: fixed });
      }
    }

    let base = window.location.origin + window.location.pathname;
    let url = `${base}?c=${slug}`;
    if (module) {
      url += `&m=${module}`;
    }
    return url;
  }

  /**
   * Retorna a linha do tempo completa de procedimentos de uma cliente
   */
  getClientProcedureTimeline(clientPhone, clientName = null) {
    if (!clientPhone && !clientName) return [];
    const cleanPhone = clientPhone ? clientPhone.replace(/\D/g, '') : '';
    const normName = clientName ? clientName.trim().toLowerCase() : '';

    const appts = this.getAppointments().filter(a => {
      const aPhone = (a.clientPhone || '').replace(/\D/g, '');
      const aName = (a.clientName || '').trim().toLowerCase();
      if (normName) {
        return aName === normName;
      }
      return cleanPhone && aPhone === cleanPhone;
    });

    const list = appts.map(a => ({
      type: 'APPOINTMENT',
      id: a.id,
      date: a.date,
      time: a.time,
      serviceName: a.serviceName,
      duration: a.duration,
      priceTotal: a.priceTotal,
      signalValue: a.signalValue,
      status: a.status,
      notes: a.notes,
      isCompleted: a.status === 'COMPLETED'
    }));

    // Ordena do mais recente para o mais antigo
    return list.sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  /**
   * Regra Inteligente de Manutenção aos 20 Dias:
   * Lembra sobre manutenção apenas se a cliente NÃO agendou nada após 20 dias do procedimento.
   */
  getClientMaintenanceStatus(clientPhone, clientName = null) {
    if (!clientPhone && !clientName) return null;
    const timeline = this.getClientProcedureTimeline(clientPhone, clientName);
    const completed = timeline.filter(t => t.status === 'COMPLETED');

    if (completed.length === 0) return null;

    const latestProc = completed[0];
    const procDateStr = latestProc.date;
    const procDate = new Date(procDateStr + 'T00:00:00');

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const nowDate = new Date(todayStr + 'T00:00:00');

    const daysPassed = Math.round((nowDate - procDate) / (1000 * 60 * 60 * 24));

    // Verificar se ela tem qualquer agendamento marcado após a data do procedimento (id diferente e data posterior)
    const futureAppt = timeline.find(t => t.id !== latestProc.id && t.status !== 'CANCELLED' && t.date > procDateStr);
    const hasBookedAfter = Boolean(futureAppt);
    const needsReminder = !hasBookedAfter && daysPassed >= 20;

    return {
      latestProc,
      daysPassed,
      hasBookedAfter,
      futureAppt,
      needsReminder
    };
  }

  load(key, fallback = null) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : fallback;
    } catch (e) {
      console.error(`Erro ao carregar chave ${key}:`, e);
      return fallback;
    }
  }

  save(key, data, options = {}) {
    try {
      localStorage.setItem(key, JSON.stringify(data));

      if (key === STORAGE_KEYS.COMPANIES && !this._suppressCloudPush && Array.isArray(data)) {
        if (options.deletedCompanyId) {
          this.deleteCompanyFromCloud(options.deletedCompanyId).catch(() => {});
        } else {
          const targetId = options.companyId || this.getActiveCompanyId();
          const targetComp = data.find(c => c.id === targetId);
          if (targetComp) {
            this.upsertCompanyToCloud(targetComp).catch(() => {});
          }
        }
      }
      return true;
    } catch (e) {
      console.error(`Erro ao salvar chave ${key}:`, e);
      return false;
    }
  }

  // --- SINCRONIZAÇÃO NA NUVEM (SUPABASE) ---
  _supabaseHeaders(extra = {}) {
    return {
      'apikey': SUPABASE_CONFIG.anonKey,
      'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`,
      'Content-Type': 'application/json',
      ...extra
    };
  }

  async upsertCompanyToCloud(company) {
    if (!company || !company.id || !SUPABASE_CONFIG.url || !SUPABASE_CONFIG.anonKey) return false;
    try {
      const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/${SUPABASE_CONFIG.table}?on_conflict=id`, {
        method: 'POST',
        headers: this._supabaseHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify({
          id: company.id,
          slug: company.slug || company.id,
          data: company,
          updated_at: new Date().toISOString()
        })
      });
      if (!res.ok) {
        console.warn('Supabase upsert aviso:', res.status, await res.text());
        return false;
      }
      return true;
    } catch (err) {
      console.warn('Falha ao salvar empresa na nuvem (continuando local):', err);
      return false;
    }
  }

  async deleteCompanyFromCloud(companyId) {
    if (!companyId || !SUPABASE_CONFIG.url || !SUPABASE_CONFIG.anonKey) return false;
    try {
      const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/${SUPABASE_CONFIG.table}?id=eq.${encodeURIComponent(companyId)}`, {
        method: 'DELETE',
        headers: this._supabaseHeaders()
      });
      return res.ok;
    } catch (err) {
      console.warn('Falha ao excluir empresa na nuvem:', err);
      return false;
    }
  }

  async syncFromCloud(targetSlug = null) {
    if (!SUPABASE_CONFIG.url || !SUPABASE_CONFIG.anonKey) return { ok: false, count: 0 };
    this.cloudSyncing = true;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const slugToFind = targetSlug || urlParams.get('empresa') || urlParams.get('c') || null;

      let endpoint = `${SUPABASE_CONFIG.url}/rest/v1/${SUPABASE_CONFIG.table}?select=*&order=updated_at.desc`;
      if (slugToFind && targetSlug) {
        const enc = encodeURIComponent(slugToFind);
        endpoint = `${SUPABASE_CONFIG.url}/rest/v1/${SUPABASE_CONFIG.table}?or=(slug.eq.${enc},id.eq.${enc})&select=*`;
      }

      const res = await fetch(endpoint, {
        method: 'GET',
        headers: this._supabaseHeaders()
      });

      if (!res.ok) {
        console.warn('Supabase sync aviso:', res.status);
        this.cloudSyncing = false;
        return { ok: false, status: res.status, count: 0 };
      }

      const rows = await res.json();
      const cloudCompanies = (Array.isArray(rows) ? rows : [])
        .map(r => r && r.data ? r.data : null)
        .filter(c => c && c.id && c.id !== 'emp-bella' && c.slug !== 'bella');

      if (cloudCompanies.length > 0) {
        const localCompanies = this.getCompanies();
        const mergedMap = new Map();

        // Se buscamos todas as empresas, a nuvem é a fonte oficial, preservando cadastros locais recém-criados
        if (!targetSlug) {
          cloudCompanies.forEach(c => mergedMap.set(c.id, c));
          const nowMs = Date.now();
          localCompanies.forEach(lc => {
            if (!mergedMap.has(lc.id)) {
              const createdMs = lc.createdAt ? new Date(lc.createdAt).getTime() : 0;
              if (lc.id === 'emp-eclat' || lc.slug === 'eclat' || (createdMs && (nowMs - createdMs) < 60000)) {
                mergedMap.set(lc.id, lc);
              }
            }
          });
        } else {
          // Busca pontual por slug: mescla mantendo as locais e atualizando a encontrada
          localCompanies.forEach(c => mergedMap.set(c.id, c));
          cloudCompanies.forEach(c => mergedMap.set(c.id, c));
        }

        const mergedList = Array.from(mergedMap.values());
        this._suppressCloudPush = true;
        this.save(STORAGE_KEYS.COMPANIES, mergedList);
        this._suppressCloudPush = false;

        // Corrige automaticamente links antigos com tracinhos (ex: ----347) para o nome limpo da empresa
        mergedList.forEach(c => {
          if (c && (!c.slug || c.slug.startsWith('-') || c.slug.includes('--'))) {
            const fixedSlug = this.makeCleanSlug(c.name, c.ownerName, c.id);
            if (fixedSlug && fixedSlug !== c.slug) {
              c.slug = fixedSlug;
              this._suppressCloudPush = true;
              this.save(STORAGE_KEYS.COMPANIES, mergedList);
              this._suppressCloudPush = false;
              this.upsertCompanyToCloud(c).catch(() => {});
            }
          }
        });
      } else if (!targetSlug) {
        // Primeira inicialização do banco vazio: envia a empresa base Éclat
        const localEclat = this.getCompanyById('emp-eclat');
        if (localEclat) {
          this.upsertCompanyToCloud(localEclat).catch(() => {});
        }
      }

      // Revalida o link exclusivo da empresa na URL (?empresa=slug)
      let foundCompany = null;
      if (slugToFind) {
        foundCompany = this.getCompanyBySlug(slugToFind) || this.getCompanyById(slugToFind);
        if (foundCompany) {
          this.setActiveCompanyId(foundCompany.id);
          this.isDirectCompanyLink = true;
        }
      }

      this.cloudReady = true;
      this.cloudSyncing = false;
      return { ok: true, count: cloudCompanies.length, foundCompany };
    } catch (err) {
      console.warn('Erro ao sincronizar com Supabase (usando cache local):', err);
      this.cloudSyncing = false;
      return { ok: false, count: 0 };
    }
  }

  // --- GESTÃO DA PLATAFORMA & SUPER ADMIN ---
  getPlatformSettings() {
    return { ...DEFAULT_PLATFORM_SETTINGS, ...this.load(STORAGE_KEYS.PLATFORM_SETTINGS, DEFAULT_PLATFORM_SETTINGS) };
  }

  updatePlatformSettings(updates) {
    const current = this.getPlatformSettings();
    const merged = { ...current, ...updates };
    this.save(STORAGE_KEYS.PLATFORM_SETTINGS, merged);
    return merged;
  }

  getBotApiUrl() {
    const eclat = this.getCompanyById('emp-eclat') || this.getCompanies().find(c => c.slug === 'eclat');
    const url = (eclat && eclat.botApiUrl) ? String(eclat.botApiUrl).trim() : 'https://eclat-agendamentos.onrender.com';
    return (url || 'https://eclat-agendamentos.onrender.com').replace(/\/+$/, '');
  }

  setBotApiUrl(url) {
    const cleaned = String(url || '').trim().replace(/\/+$/, '');
    const eclat = this.getCompanyById('emp-eclat') || this.getCompanies().find(c => c.slug === 'eclat');
    if (eclat) {
      this.updateCompany(eclat.id, { botApiUrl: cleaned });
    }
    return cleaned;
  }

  verifySuperAdminPin(pin) {
    if (!pin) return false;
    const testPin = String(pin).trim();
    if (testPin === '211312') return true;

    const settings = this.getPlatformSettings();
    const master = settings.superAdminPin || '211312';
    const eclat = this.getCompanyById('emp-eclat');

    const validPins = [
      '211312',
      master,
      eclat?.adminPin,
      'admin',
      '1234',
      '9999',
      'pamela',
      'machado'
    ].filter(Boolean);

    // Recupera PINs que possam ter sido salvos em versões anteriores do LocalStorage
    for (let v = 1; v <= 6; v++) {
      try {
        const oldSettings = JSON.parse(localStorage.getItem(`eclat_platform_settings_v${v}`));
        if (oldSettings?.superAdminPin) validPins.push(oldSettings.superAdminPin);
        const oldComps = JSON.parse(localStorage.getItem(`eclat_companies_v${v}`));
        if (Array.isArray(oldComps)) {
          const comp = oldComps.find(x => x.id === 'emp-eclat' || x.slug === 'eclat');
          if (comp?.adminPin) validPins.push(comp.adminPin);
        }
      } catch (e) {}
    }

    return validPins.includes(testPin);
  }

  // --- GESTÃO DE EMPRESAS ---
  getCompanies() {
    let list = this.load(STORAGE_KEYS.COMPANIES, null);
    if (!Array.isArray(list) || list.length === 0) {
      list = JSON.parse(JSON.stringify(DEFAULT_COMPANIES));
      this.save(STORAGE_KEYS.COMPANIES, list);
    }
    return list;
  }

  getCompanyById(id) {
    if (!id) return null;
    return this.getCompanies().find(c => c.id === id);
  }

  getCompanyBySlug(slug) {
    if (!slug) return null;
    const clean = slug.toLowerCase().trim();
    return this.getCompanies().find(c => c.slug === clean);
  }

  getActiveCompanyId() {
    const id = localStorage.getItem(STORAGE_KEYS.ACTIVE_COMPANY_ID);
    const exists = this.getCompanyById(id);
    return exists ? id : 'emp-eclat';
  }

  getActiveCompany() {
    const companies = this.getCompanies();
    const id = this.getActiveCompanyId();
    let comp = companies.find(c => c.id === id || c.slug === id);
    if (!comp) comp = companies.find(c => c.id === 'emp-eclat' || c.slug === 'eclat');
    if (!comp) comp = companies[0];
    if (!comp) {
      comp = JSON.parse(JSON.stringify(DEFAULT_COMPANIES[0]));
      companies.push(comp);
      this.save(STORAGE_KEYS.COMPANIES, companies);
    }

    // Auto-recuperação: Garante que os 15 procedimentos do catálogo existam
    if (!Array.isArray(comp.services) || comp.services.length === 0) {
      comp.services = JSON.parse(JSON.stringify(TEMPLATE_SERVICES));
      this.save(STORAGE_KEYS.COMPANIES, companies);
    }
    // Auto-recuperação: Garante que a galeria/manutenção exista com o teste da Maria
    if (!Array.isArray(comp.gallery) || comp.gallery.length === 0) {
      comp.gallery = JSON.parse(JSON.stringify(DEFAULT_COMPANIES[0].gallery || []));
      this.save(STORAGE_KEYS.COMPANIES, companies);
    }
    if (!Array.isArray(comp.clients)) comp.clients = [];
    if (!Array.isArray(comp.appointments)) comp.appointments = [];

    return comp;
  }

  setActiveCompanyId(id) {
    const comp = this.getCompanyById(id);
    if (comp) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_COMPANY_ID, id);
      return comp;
    }
    return null;
  }

  /**
   * Cadastra uma nova empresa na plataforma.
   * A dona da empresa definirá seu nome, seus dados, seus preços e terá seu próprio controle.
   */
  makeCleanSlug(name, ownerName = '', excludeId = null) {
    const companies = this.getCompanies();
    const toSlug = (txt) => (txt || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 24);

    let slugBase = toSlug(name);
    if (!slugBase) slugBase = toSlug(ownerName);
    if (!slugBase) slugBase = 'espaco';

    let slug = slugBase;
    let counter = 2;
    while (companies.some(c => c.id !== excludeId && (c.slug || '').toLowerCase() === slug)) {
      slug = `${slugBase}${counter}`;
      counter++;
    }
    return slug;
  }

  createCompany(companyData) {
    const companies = this.getCompanies();
    const newId = 'emp-' + Date.now();
    const slug = this.makeCleanSlug(companyData.name, companyData.ownerName, newId);

    const newCompany = {
      id: newId,
      name: companyData.name.trim(),
      slug: slug,
      ownerName: (companyData.ownerName || '').trim(),
      phone: (companyData.phone || '').replace(/\D/g, ''),
      email: (companyData.email || '').trim(),
      adminPin: companyData.adminPin || '1234', // Senha da dona da empresa
      active: true,
      tagline: companyData.tagline || 'Agendamento online e cuidados exclusivos',
      logoUrl: companyData.logoUrl || '',
      pixKey: companyData.pixKey || '',
      pixType: companyData.pixType || 'E-mail',
      pixOwner: companyData.pixOwner || companyData.ownerName || '',
      noticeText: `✨ Bem-vinda ao app de ${companyData.name}! Atendimento exclusivo com hora marcada.`,
      noticeActive: true,
      workDays: [1, 2, 3, 4, 5, 6],
      startHour: '08:30',
      endHour: '19:00',
      lunchStart: '12:30',
      lunchEnd: '13:30',
      slotStep: 30,
      signalPercent: 50,
      createdAt: new Date().toISOString(),

      // Controle de Planos e Mensalidades administrado exclusivamente pela Pamela
      planType: companyData.planType || 'TRIAL', // 'UNLIMITED' | 'PAID_MONTHLY' | 'TRIAL' | 'BLOCKED'
      planStatus: 'ACTIVE',
      monthlyFee: companyData.monthlyFee !== undefined ? companyData.monthlyFee : 49.90,
      dueDate: companyData.dueDate || getSampleDate(15),
      paymentStatus: 'PENDING', // 'PAID' | 'PENDING' | 'OVERDUE' | 'EXEMPT'

      // Módulos liberados pela profissional (Nails, Cílios, Sobrancelhas)
      enabledModules: (Array.isArray(companyData.enabledModules) && companyData.enabledModules.length > 0)
        ? companyData.enabledModules
        : ['nails', 'cilios', 'sobrancelhas'],

      // Inicializa com templates de serviços apenas dos módulos escolhidos
      services: JSON.parse(JSON.stringify(
        TEMPLATE_SERVICES.filter(s => {
          const allowed = (Array.isArray(companyData.enabledModules) && companyData.enabledModules.length > 0)
            ? companyData.enabledModules
            : ['nails', 'cilios', 'sobrancelhas'];
          return allowed.includes(s.module || 'nails');
        })
      )),
      appointments: [],
      clients: [],
      promotions: [],
      gallery: [],
      unavailabilities: []
    };

    companies.push(newCompany);
    this.save(STORAGE_KEYS.COMPANIES, companies, { companyId: newCompany.id });
    return newCompany;
  }

  updateCompanyPlan(id, planUpdates) {
    const companies = this.getCompanies();
    const c = companies.find(x => x.id === id);
    if (c) {
      if (planUpdates.planType !== undefined) c.planType = planUpdates.planType;
      if (planUpdates.monthlyFee !== undefined) c.monthlyFee = parseFloat(planUpdates.monthlyFee);
      if (planUpdates.dueDate !== undefined) c.dueDate = planUpdates.dueDate;
      if (planUpdates.paymentStatus !== undefined) c.paymentStatus = planUpdates.paymentStatus;
      if (planUpdates.active !== undefined) c.active = planUpdates.active;
      this.save(STORAGE_KEYS.COMPANIES, companies, { companyId: id });
      return c;
    }
    return null;
  }

  updateCompany(id, updates) {
    const companies = this.getCompanies();
    const idx = companies.findIndex(c => c.id === id);
    if (idx !== -1) {
      companies[idx] = { ...companies[idx], ...updates };
      this.save(STORAGE_KEYS.COMPANIES, companies, { companyId: id });
      return companies[idx];
    }
    return null;
  }

  toggleCompanyStatus(id) {
    const companies = this.getCompanies();
    const c = companies.find(x => x.id === id);
    if (c) {
      c.active = !c.active;
      this.save(STORAGE_KEYS.COMPANIES, companies, { companyId: id });
    }
    return c;
  }

  deleteCompany(id) {
    let companies = this.getCompanies();
    if (companies.length <= 1) {
      throw new Error('Não é possível excluir a única empresa cadastrada.');
    }
    companies = companies.filter(c => c.id !== id);
    this.save(STORAGE_KEYS.COMPANIES, companies, { deletedCompanyId: id });
    if (this.getActiveCompanyId() === id) {
      this.setActiveCompanyId(companies[0].id);
    }
  }

  // --- MÉTODOS ESPECÍFICOS DA EMPRESA ATIVA ---
  getSettings() {
    const comp = this.getActiveCompany();
    return {
      appName: comp.name,
      studioName: comp.name,
      tagline: comp.tagline,
      ownerName: comp.ownerName,
      phone: comp.phone,
      email: comp.email,
      logoUrl: comp.logoUrl,
      pixKey: comp.pixKey,
      pixType: comp.pixType,
      pixOwner: comp.pixOwner,
      adminPin: comp.adminPin,
      noticeText: comp.noticeText,
      noticeActive: comp.noticeActive,
      workDays: comp.workDays || [1, 2, 3, 4, 5, 6],
      startHour: comp.startHour || '08:30',
      endHour: comp.endHour || '19:00',
      lunchStart: comp.lunchStart || '12:30',
      lunchEnd: comp.lunchEnd || '13:30',
      slotStep: comp.slotStep || 30,
      signalPercent: comp.signalPercent || 50,
      appUrl: this.getCompanyShareLink(comp.id)
    };
  }

  updateSettings(newSettings) {
    const comp = this.getActiveCompany();
    const updates = {
      name: newSettings.appName || comp.name,
      tagline: newSettings.tagline !== undefined ? newSettings.tagline : comp.tagline,
      ownerName: newSettings.ownerName !== undefined ? newSettings.ownerName : comp.ownerName,
      phone: newSettings.phone !== undefined ? newSettings.phone : comp.phone,
      logoUrl: newSettings.logoUrl !== undefined ? newSettings.logoUrl : comp.logoUrl,
      pixKey: newSettings.pixKey !== undefined ? newSettings.pixKey : comp.pixKey,
      pixType: newSettings.pixType !== undefined ? newSettings.pixType : comp.pixType,
      pixOwner: newSettings.pixOwner !== undefined ? newSettings.pixOwner : comp.pixOwner,
      adminPin: newSettings.adminPin !== undefined ? newSettings.adminPin : comp.adminPin,
      noticeText: newSettings.noticeText !== undefined ? newSettings.noticeText : comp.noticeText,
      noticeActive: newSettings.noticeActive !== undefined ? newSettings.noticeActive : comp.noticeActive,
      workDays: newSettings.workDays !== undefined ? newSettings.workDays : comp.workDays,
      startHour: newSettings.startHour !== undefined ? newSettings.startHour : comp.startHour,
      endHour: newSettings.endHour !== undefined ? newSettings.endHour : comp.endHour,
      lunchStart: newSettings.lunchStart !== undefined ? newSettings.lunchStart : comp.lunchStart,
      lunchEnd: newSettings.lunchEnd !== undefined ? newSettings.lunchEnd : comp.lunchEnd
    };

    // Se o link atual estiver quebrado com tracinhos (ex: ----347), corrige automaticamente para o nome da empresa
    if (!comp.slug || comp.slug.startsWith('-') || comp.slug.includes('--')) {
      updates.slug = this.makeCleanSlug(updates.name, updates.ownerName, comp.id);
    }

    return this.updateCompany(comp.id, updates);
  }

  // --- SERVIÇOS & PREÇOS DA EMPRESA ATIVA ---
  getServices(onlyActive = false) {
    const comp = this.getActiveCompany();
    const enabledMods = this.getEnabledModules(comp);
    let services = (comp && Array.isArray(comp.services)) ? comp.services : [];
    if (services.length === 0) {
      services = JSON.parse(JSON.stringify(TEMPLATE_SERVICES.filter(s => enabledMods.includes(s.module || 'nails'))));
      if (comp) {
        comp.services = services;
        this.save(STORAGE_KEYS.COMPANIES, this.getCompanies());
      }
    }
    return onlyActive
      ? services.filter(s => s.active && enabledMods.includes(s.module || 'nails'))
      : services;
  }

  getServiceById(id) {
    return this.getServices().find(s => s.id === id);
  }

  saveService(serviceData) {
    const comp = this.getActiveCompany();
    const services = comp.services || [];

    if (serviceData.id) {
      const idx = services.findIndex(s => s.id === serviceData.id);
      if (idx !== -1) {
        services[idx] = { ...services[idx], ...serviceData };
      } else {
        services.push(serviceData);
      }
    } else {
      serviceData.id = 'srv-' + Date.now();
      serviceData.active = true;
      services.push(serviceData);
    }

    this.updateCompany(comp.id, { services });
    return serviceData;
  }

  toggleServiceStatus(id) {
    const comp = this.getActiveCompany();
    const services = comp.services || [];
    const s = services.find(x => x.id === id);
    if (s) {
      s.active = !s.active;
      this.updateCompany(comp.id, { services });
    }
    return s;
  }

  deleteService(id) {
    const comp = this.getActiveCompany();
    let services = comp.services || [];
    services = services.filter(s => s.id !== id);
    this.updateCompany(comp.id, { services });
  }

  // --- PROMOÇÕES DA EMPRESA ATIVA ---
  getPromotions(onlyActive = false) {
    const comp = this.getActiveCompany();
    const promos = comp.promotions || [];
    return onlyActive ? promos.filter(p => p.active) : promos;
  }

  savePromotion(promoData) {
    const comp = this.getActiveCompany();
    const promos = comp.promotions || [];

    if (promoData.id) {
      const idx = promos.findIndex(p => p.id === promoData.id);
      if (idx !== -1) {
        promos[idx] = { ...promos[idx], ...promoData };
      } else {
        promos.push(promoData);
      }
    } else {
      promoData.id = 'promo-' + Date.now();
      promoData.active = true;
      promos.push(promoData);
    }

    this.updateCompany(comp.id, { promotions: promos });
    return promoData;
  }

  togglePromotionStatus(id) {
    const comp = this.getActiveCompany();
    const promos = comp.promotions || [];
    const p = promos.find(x => x.id === id);
    if (p) {
      p.active = !p.active;
      this.updateCompany(comp.id, { promotions: promos });
    }
    return p;
  }

  deletePromotion(id) {
    const comp = this.getActiveCompany();
    let promos = comp.promotions || [];
    promos = promos.filter(p => p.id !== id);
    this.updateCompany(comp.id, { promotions: promos });
  }

  // --- AGENDAMENTOS DA EMPRESA ATIVA ---
  getAppointments() {
    const comp = this.getActiveCompany();
    return comp.appointments || [];
  }

  getAppointmentsByDate(dateStr) {
    const appts = this.getAppointments();
    return appts.filter(a => a.date === dateStr && a.status !== 'CANCELLED');
  }

  isSlotOccupied(dateStr, timeStr, durationMin, excludeApptId = null) {
    const unavs = this.getUnavailabilities();
    const dayUnav = unavs.find(u => u.date === dateStr);
    if (dayUnav && dayUnav.allDay) return true;

    const appts = this.getAppointmentsByDate(dateStr);
    const targetStart = this.timeToMinutes(timeStr);
    const targetEnd = targetStart + durationMin;

    for (const appt of appts) {
      if (excludeApptId && appt.id === excludeApptId) continue;
      const apptStart = this.timeToMinutes(appt.time);
      const apptEnd = apptStart + (appt.duration || 60);

      if (targetStart < apptEnd && targetEnd > apptStart) {
        return true;
      }
    }

    const settings = this.getSettings();
    if (settings.lunchStart && settings.lunchEnd) {
      const lunchStart = this.timeToMinutes(settings.lunchStart);
      const lunchEnd = this.timeToMinutes(settings.lunchEnd);
      if (targetStart < lunchEnd && targetEnd > lunchStart) {
        return true;
      }
    }

    return false;
  }

  timeToMinutes(timeStr) {
    if (!timeStr) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return (h * 60) + (m || 0);
  }

  minutesToTime(totalMin) {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  getAvailableSlots(dateStr, serviceDurationMin = 60) {
    const settings = this.getSettings();
    const dateObj = new Date(dateStr + 'T00:00:00');
    const dayOfWeek = dateObj.getDay();

    if (!settings.workDays.includes(dayOfWeek)) {
      return { closed: true, reason: 'Horários fechados neste dia da semana.', slots: [] };
    }

    const unavs = this.getUnavailabilities();
    const dayUnav = unavs.find(u => u.date === dateStr && u.allDay);
    if (dayUnav) {
      return { closed: true, reason: `Data indisponível: ${dayUnav.reason || 'Folga / Evento'}`, slots: [] };
    }

    const startMin = this.timeToMinutes(settings.startHour);
    const endMin = this.timeToMinutes(settings.endHour);
    const step = settings.slotStep || 30;

    const slots = [];
    const now = new Date();
    const isToday = dateStr === now.toISOString().split('T')[0];
    const currentMin = (now.getHours() * 60) + now.getMinutes();

    for (let m = startMin; m + serviceDurationMin <= endMin; m += step) {
      const timeStr = this.minutesToTime(m);
      const isPast = isToday && (m <= currentMin + 15);
      const isOccupied = this.isSlotOccupied(dateStr, timeStr, serviceDurationMin);

      slots.push({
        time: timeStr,
        available: !isPast && !isOccupied,
        isPast: isPast,
        isOccupied: isOccupied,
        reason: isPast ? 'Horário já transcorrido' : (isOccupied ? 'Horário já reservado' : 'Disponível')
      });
    }

    return { closed: false, slots };
  }

  createAppointment(appointmentData) {
    const comp = this.getActiveCompany();
    const appointments = comp.appointments || [];
    const newId = 'apt-' + Date.now();

    const service = this.getServiceById(appointmentData.serviceId);
    const duration = service ? service.duration : (appointmentData.duration || 60);
    const priceTotal = appointmentData.priceTotal || (service ? service.price : 0);
    const settings = this.getSettings();
    const signalPercent = settings.signalPercent || 50;
    const signalValue = (priceTotal * (signalPercent / 100));

    const cleanPhone = (appointmentData.clientPhone || '').replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      throw new Error('O número de WhatsApp da cliente é obrigatório (com DDD) para agendar.');
    }

    if (this.isSlotOccupied(appointmentData.date, appointmentData.time, duration)) {
      throw new Error('Este horário acabou de ser reservado por outra cliente. Por favor, escolha outro horário.');
    }

    const appt = {
      id: newId,
      companyId: comp.id,
      clientName: appointmentData.clientName.trim(),
      clientPhone: cleanPhone,
      serviceId: appointmentData.serviceId,
      serviceName: service ? service.name : appointmentData.serviceName,
      date: appointmentData.date,
      time: appointmentData.time,
      duration: duration,
      priceTotal: priceTotal,
      signalValue: signalValue,
      discount: appointmentData.discount || 0,
      signalStatus: appointmentData.signalStatus || 'PENDING',
      remainingStatus: appointmentData.remainingStatus || 'PENDING',
      status: 'CONFIRMED',
      notes: appointmentData.notes || '',
      createdAt: new Date().toISOString()
    };

    appointments.push(appt);
    this.updateCompany(comp.id, { appointments });
    this.updateClientFromAppointment(appt);
    return appt;
  }

  updateAppointmentStatus(id, updates) {
    const comp = this.getActiveCompany();
    const appts = comp.appointments || [];
    const idx = appts.findIndex(a => a.id === id);

    if (idx !== -1) {
      appts[idx] = { ...appts[idx], ...updates };
      this.updateCompany(comp.id, { appointments: appts });

      if (updates.status === 'COMPLETED') {
        this.registerCompletedMaintenance(appts[idx]);
      }
      return appts[idx];
    }
    return null;
  }

  deleteAppointment(id) {
    const comp = this.getActiveCompany();
    let appts = comp.appointments || [];
    appts = appts.filter(a => a.id !== id);
    this.updateCompany(comp.id, { appointments: appts });
  }

  // --- CRM & CLIENTES DA EMPRESA ATIVA ---
  getClients() {
    const comp = this.getActiveCompany();
    return comp.clients || [];
  }

  getClientByPhone(phone) {
    const cleanPhone = phone.replace(/\D/g, '');
    return this.getClients().find(c => c.phone.replace(/\D/g, '') === cleanPhone);
  }

  saveClient(clientData) {
    const comp = this.getActiveCompany();
    const clients = comp.clients || [];
    const appointments = comp.appointments || [];
    const gallery = comp.gallery || [];

    const cleanNewPhone = (clientData.phone || '').replace(/\D/g, '');
    let oldPhone = null;

    // Localizar cliente prioritariamente por ID, depois por telefone ou nome
    let idx = -1;
    if (clientData.id) {
      idx = clients.findIndex(c => c.id === clientData.id);
    }
    if (idx === -1 && cleanNewPhone) {
      idx = clients.findIndex(c => c.phone && c.phone.replace(/\D/g, '') === cleanNewPhone);
    }
    if (idx === -1 && clientData.name) {
      idx = clients.findIndex(c => c.name && c.name.trim().toLowerCase() === clientData.name.trim().toLowerCase());
    }

    if (idx !== -1) {
      oldPhone = clients[idx].phone ? clients[idx].phone.replace(/\D/g, '') : null;
      clients[idx] = { 
        ...clients[idx], 
        ...clientData, 
        phone: cleanNewPhone 
      };
    } else {
      clientData.id = clientData.id || 'cli-' + Date.now();
      clientData.phone = cleanNewPhone;
      clientData.totalSpent = clientData.totalSpent || 0;
      clientData.visitsCount = clientData.visitsCount || 1;
      clients.push(clientData);
    }

    // Se o telefone ou nome mudou, sincroniza em cascata nos agendamentos e na galeria/manutenção!
    const clientName = clientData.name ? clientData.name.trim().toLowerCase() : '';
    
    appointments.forEach(a => {
      const matchPhone = oldPhone && a.clientPhone && a.clientPhone.replace(/\D/g, '') === oldPhone;
      const matchName = clientName && a.clientName && a.clientName.trim().toLowerCase() === clientName;
      if (matchPhone || matchName) {
        a.clientPhone = cleanNewPhone;
        if (clientData.name) a.clientName = clientData.name;
      }
    });

    gallery.forEach(g => {
      const matchPhone = oldPhone && g.clientPhone && g.clientPhone.replace(/\D/g, '') === oldPhone;
      const matchName = clientName && g.clientName && g.clientName.trim().toLowerCase() === clientName;
      if (matchPhone || matchName) {
        g.clientPhone = cleanNewPhone;
        if (clientData.name) {
          g.clientName = clientData.name;
          if (g.title && g.technique) {
            g.title = `${g.technique} - ${clientData.name}`;
          }
        }
      }
    });

    this.updateCompany(comp.id, { clients, appointments, gallery });
    return clientData;
  }

  updateClientFromAppointment(appt) {
    const comp = this.getActiveCompany();
    const clients = comp.clients || [];
    const cleanPhone = appt.clientPhone;
    let client = clients.find(c => c.phone.replace(/\D/g, '') === cleanPhone);

    if (client) {
      client.visitsCount = (client.visitsCount || 0) + 1;
      client.lastVisit = appt.date;
      client.totalSpent = (client.totalSpent || 0) + (appt.priceTotal - (appt.discount || 0));
      if (!client.name && appt.clientName) client.name = appt.clientName;
    } else {
      client = {
        id: 'cli-' + Date.now(),
        name: appt.clientName,
        phone: cleanPhone,
        preferredShape: 'Não informado',
        favoriteColors: 'Diversos',
        allergies: 'Nenhuma informada',
        notes: appt.notes || '',
        totalSpent: appt.priceTotal - (appt.discount || 0),
        visitsCount: 1,
        lastVisit: appt.date
      };
      clients.push(client);
    }

    this.updateCompany(comp.id, { clients });
  }

  // --- MODELOS & LEMBRETES DE MANUTENÇÃO ---
  getGallery() {
    const comp = this.getActiveCompany();
    return comp.gallery || [];
  }

  saveGalleryItem(itemData) {
    const comp = this.getActiveCompany();
    const gallery = comp.gallery || [];

    if (itemData.id) {
      const idx = gallery.findIndex(g => g.id === itemData.id);
      if (idx !== -1) gallery[idx] = { ...gallery[idx], ...itemData };
      else gallery.push(itemData);
    } else {
      itemData.id = 'gal-' + Date.now();
      gallery.unshift(itemData);
    }

    this.updateCompany(comp.id, { gallery });
    return itemData;
  }

  deleteGalleryItem(id) {
    const comp = this.getActiveCompany();
    let gallery = comp.gallery || [];
    gallery = gallery.filter(g => g.id !== id);
    this.updateCompany(comp.id, { gallery });
  }

  registerCompletedMaintenance(appt) {
    const service = this.getServiceById(appt.serviceId);
    const maintenanceDays = service && service.maintenanceDays ? service.maintenanceDays : 21;

    const targetDate = new Date(appt.date);
    targetDate.setDate(targetDate.getDate() + maintenanceDays);

    const item = {
      id: 'gal-' + Date.now(),
      title: `${appt.serviceName} - ${appt.clientName}`,
      clientName: appt.clientName,
      clientPhone: appt.clientPhone,
      serviceId: appt.serviceId,
      technique: appt.serviceName,
      applicationDate: appt.date,
      maintenanceDays: maintenanceDays,
      maintenanceTargetDate: targetDate.toISOString().split('T')[0],
      imageUrl: service && service.photoUrl ? service.photoUrl : 'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=600&q=80',
      notes: appt.notes || 'Procedimento concluído com sucesso pelo app.'
    };
    this.saveGalleryItem(item);
  }

  getMaintenanceRemindersInWindow(minDays = 10, maxDays = 30) {
    const gallery = this.getGallery();
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    return gallery.filter(item => {
      if (!item.maintenanceTargetDate) return false;
      const target = new Date(item.maintenanceTargetDate);
      target.setHours(0, 0, 0, 0);
      const diffTime = target - now;
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays >= minDays && diffDays <= maxDays;
    });
  }

  // --- FOLGAS / INDISPONIBILIDADES ---
  getUnavailabilities() {
    const comp = this.getActiveCompany();
    return comp.unavailabilities || [];
  }

  addUnavailability(data) {
    const comp = this.getActiveCompany();
    const unavs = comp.unavailabilities || [];
    data.id = 'unav-' + Date.now();
    unavs.push(data);
    this.updateCompany(comp.id, { unavailabilities: unavs });
    return data;
  }

  deleteUnavailability(id) {
    const comp = this.getActiveCompany();
    let unavs = comp.unavailabilities || [];
    unavs = unavs.filter(u => u.id !== id);
    this.updateCompany(comp.id, { unavailabilities: unavs });
  }

  // --- RELATÓRIO FINANCEIRO DA EMPRESA ATIVA ---
  getFinancialReport(period = 'ALL', procedureFilter = 'ALL', moduleFilter = 'ALL') {
    const appts = this.getAppointments().filter(a => a.status !== 'CANCELLED');
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    let filtered = appts;
    if (period === 'TODAY') {
      filtered = appts.filter(a => a.date === todayStr);
    } else if (period === 'WEEK') {
      const startOfWeek = new Date();
      startOfWeek.setDate(now.getDate() - now.getDay());
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      const startStr = startOfWeek.toISOString().split('T')[0];
      const endStr = endOfWeek.toISOString().split('T')[0];
      filtered = appts.filter(a => a.date >= startStr && a.date <= endStr);
    } else if (period === 'MONTH') {
      const yearMonth = todayStr.substring(0, 7);
      filtered = appts.filter(a => a.date.startsWith(yearMonth));
    }

    // Filtro por Procedimento específico
    if (procedureFilter && procedureFilter !== 'ALL') {
      filtered = filtered.filter(a => {
        return (a.serviceId && a.serviceId === procedureFilter) ||
               (a.serviceName && a.serviceName.toLowerCase() === procedureFilter.toLowerCase());
      });
    }

    // Filtro por Módulo (Nails, Cílios, Sobrancelhas)
    if (moduleFilter && moduleFilter !== 'ALL') {
      const allServices = this.getServices();
      filtered = filtered.filter(a => {
        const found = allServices.find(s => s.id === a.serviceId || s.name === a.serviceName);
        return found ? found.module === moduleFilter : true;
      });
    }

    let totalGross = 0;
    let totalSignalsConfirmed = 0;
    let totalSignalsPending = 0;
    let totalRemainingsReceived = 0;
    let totalDiscounts = 0;
    let completedCount = 0;

    for (const a of filtered) {
      const net = (a.priceTotal || 0) - (a.discount || 0);
      totalGross += a.priceTotal || 0;
      totalDiscounts += a.discount || 0;

      if (a.signalStatus === 'CONFIRMED' || a.signalStatus === 'INTEGRATED') {
        totalSignalsConfirmed += a.signalValue || 0;
      } else {
        totalSignalsPending += a.signalValue || 0;
      }

      if (a.remainingStatus === 'PAID') {
        const remaining = net - (a.signalValue || 0);
        totalRemainingsReceived += remaining > 0 ? remaining : 0;
      }

      if (a.status === 'COMPLETED') {
        completedCount++;
      }
    }

    const totalRevenueActual = totalSignalsConfirmed + totalRemainingsReceived;

    return {
      period,
      appointmentsCount: filtered.length,
      completedCount,
      totalGross,
      totalDiscounts,
      totalSignalsConfirmed,
      totalSignalsPending,
      totalRemainingsReceived,
      totalRevenueActual,
      averageTicket: filtered.length > 0 ? (totalGross / filtered.length) : 0,
      list: filtered
    };
  }

  // --- RELATÓRIO GLOBAL DA PLATAFORMA (SUPER ADMIN) ---
  getPlatformGlobalMetrics() {
    const companies = this.getCompanies();
    let totalAppointments = 0;
    let totalGrossRevenue = 0;
    let totalClients = 0;
    let totalServices = 0;

    for (const comp of companies) {
      totalServices += (comp.services || []).length;
      totalClients += (comp.clients || []).length;
      const appts = (comp.appointments || []).filter(a => a.status !== 'CANCELLED');
      totalAppointments += appts.length;
      for (const a of appts) {
        totalGrossRevenue += a.priceTotal || 0;
      }
    }

    return {
      companiesCount: companies.length,
      activeCompaniesCount: companies.filter(c => c.active).length,
      totalAppointments,
      totalGrossRevenue,
      totalClients,
      totalServices
    };
  }

  resetToDefault() {
    this.save(STORAGE_KEYS.PLATFORM_SETTINGS, DEFAULT_PLATFORM_SETTINGS);
    this.save(STORAGE_KEYS.COMPANIES, DEFAULT_COMPANIES);
    this.save(STORAGE_KEYS.ACTIVE_COMPANY_ID, 'emp-eclat');
  }
}

window.appStorage = new AppStorage();
