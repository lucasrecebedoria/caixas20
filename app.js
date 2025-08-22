import { initializeApp } from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js';
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, updatePassword, setPersistence, browserLocalPersistence, signOut } from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js';
import { getFirestore, doc, setDoc, getDoc, collection, addDoc, serverTimestamp, onSnapshot, updateDoc, query, where, getDocs } from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js';
import { getStorage, ref, uploadString } from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-storage.js';

dayjs.locale('pt-br');

// --- Firebase config (provided) ---
const firebaseConfig = {
  apiKey: "AIzaSyAxQliXm59BRg9zsVpK5qthB0nowqU0GEg",
  authDomain: "lancamentomanual-6cac4.firebaseapp.com",
  projectId: "lancamentomanual-6cac4",
  storageBucket: "lancamentomanual-6cac4.firebasestorage.app",
  messagingSenderId: "710102934933",
  appId: "1:710102934933:web:a5dc954d01d40518a5c29c",
  measurementId: "G-MLLXPXR7EC"
};

// --- Admin list by matrícula ---
const ADMINS = new Set(['4144','70029','6266']);

// --- App init ---
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
await setPersistence(auth, browserLocalPersistence);

// UI elements
const authView = document.getElementById('authView');
const caixaView = document.getElementById('caixaView');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const changePasswordBtn = document.getElementById('changePasswordBtn');
const logoutBtn = document.getElementById('logoutBtn');
const userBadge = document.getElementById('userBadge');
const abrirCaixaBtn = document.getElementById('abrirCaixaBtn');
const fecharCaixaBtn = document.getElementById('fecharCaixaBtn');
const statusCaixa = document.getElementById('statusCaixa');
const sangriaForm = document.getElementById('sangriaForm');
const solicitarSangriaBtn = document.getElementById('solicitarSangriaBtn');
const pendSangrias = document.getElementById('pendSangrias');
const lancamentoForm = document.getElementById('lancamentoForm');
const salvarLancamentoBtn = document.getElementById('salvarLancamentoBtn');
const relatorioResumo = document.getElementById('relatorioResumo');
const relatorioTable = document.getElementById('relatorioTable').querySelector('tbody');
const matRecebedorInput = document.getElementById('matRecebedor');
const qtdBordos = document.getElementById('qtdBordos');
const valorCalculado = document.getElementById('valorCalculado');
const dataCaixa = document.getElementById('dataCaixa');
const prefixo = document.getElementById('prefixo');
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const navAbertura = document.getElementById('nav-abertura');

// defaults
dataCaixa.valueAsDate = new Date();
qtdBordos.addEventListener('input', () => {
  const v = Number(qtdBordos.value || 0);
  valorCalculado.value = (v * 5).toFixed(2);
});

// Tabs auth
document.querySelectorAll('.auth .tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.auth .tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const name = tab.dataset.tab;
    document.querySelectorAll('.auth .tab-content').forEach(c => c.classList.remove('active'));
    document.getElementById('tab-' + name).classList.add('active');
  });
});

// Sidebar
sidebarToggle.addEventListener('click', () => sidebar.classList.toggle('open'));
navAbertura.addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({top:0, behavior:'smooth'}); });

function matriculaEmail(m) { return `${m}@movebuss.local`; }

function setBadge(userData){
  const isAdmin = ADMINS.has(userData.matricula);
  userBadge.classList.remove('hidden');
  userBadge.classList.toggle('gold', isAdmin);
  userBadge.textContent = `${userData.nome} — ${userData.matricula}${isAdmin ? ' (Admin)' : ''}`;
  changePasswordBtn.classList.remove('hidden');
  logoutBtn.classList.remove('hidden');
}

function clearBadge(){
  userBadge.classList.add('hidden');
  changePasswordBtn.classList.add('hidden');
  logoutBtn.classList.add('hidden');
}

// Auth state
let currentUser = null;
let caixaAbertoId = null;
let caixaWatcherUnsub = null;
let entriesWatcherUnsub = null;
let sangriasWatcherUnsub = null;

onAuthStateChanged(auth, async (user) => {
  if (user) {
    // read profile doc
    const profileRef = doc(db, 'users', user.uid);
    const snap = await getDoc(profileRef);
    const data = snap.exists() ? snap.data() : { nome: user.displayName || 'Usuário', matricula: user.email.split('@')[0] };
    currentUser = { uid: user.uid, ...data };
    setBadge(currentUser);
    authView.classList.add('hidden');
    caixaView.classList.remove('hidden');
    matRecebedorInput.value = currentUser.matricula;
    await ensureOpenWatcher();
  } else {
    currentUser = null;
    clearBadge();
    caixaView.classList.add('hidden');
    authView.classList.remove('hidden');
  }
});

// Register
registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const matricula = document.getElementById('regMatricula').value.trim();
  const nome = document.getElementById('regNome').value.trim();
  const senha = document.getElementById('regSenha').value;

  const userCred = await createUserWithEmailAndPassword(auth, matriculaEmail(matricula), senha);
  // store profile
  await setDoc(doc(db, 'users', userCred.user.uid), { matricula, nome, isAdmin: ADMINS.has(matricula) });
  alert('Conta criada com sucesso. Faça login.');
  // switch to login tab
  document.querySelector('.auth .tab[data-tab="login"]').click();
});

// Login
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const matricula = document.getElementById('loginMatricula').value.trim();
  const senha = document.getElementById('loginSenha').value;
  await signInWithEmailAndPassword(auth, matriculaEmail(matricula), senha);
});

// Change password
changePasswordBtn.addEventListener('click', async () => {
  const nova = prompt('Nova senha:');
  if (!nova) return;
  await updatePassword(auth.currentUser, nova);
  alert('Senha atualizada!');
});

// Logout
logoutBtn.addEventListener('click', async () => {
  await signOut(auth);
});

// Caixa open/close
abrirCaixaBtn.addEventListener('click', async () => {
  if (!currentUser) return;
  const sessRef = await addDoc(collection(db, 'users', currentUser.uid, 'caixas'), {
    uid: currentUser.uid,
    matricula: currentUser.matricula,
    nome: currentUser.nome,
    abertoEm: serverTimestamp(),
    fechadoEm: null,
    aberto: true,
  });
  caixaAbertoId = sessRef.id;
  await ensureOpenWatcher();
});

fecharCaixaBtn.addEventListener('click', async () => {
  if (!caixaAbertoId) return;
  // Build and download A4 PDF, then upload to Storage
  await gerarRelatorioA4(true);
  await updateDoc(doc(db,'users',currentUser.uid,'caixas',caixaAbertoId), { fechadoEm: serverTimestamp(), aberto: false });
  caixaAbertoId = null;
  alert('Caixa fechado.');
});

async function ensureOpenWatcher(){
  if (!currentUser) return;
  // watch open caixa for this user
  if (caixaWatcherUnsub) caixaWatcherUnsub();
  const q = query(collection(db, 'users', currentUser.uid, 'caixas'), where('uid', '==', currentUser.uid), where('aberto','==', true));
  const snap = await getDocs(q);
  if (!snap.empty) {
    const doc0 = snap.docs[0];
    caixaAbertoId = doc0.id;
    setOpenUi(true);
    watchEntries();
    watchSangrias();
  } else {
    setOpenUi(false);
  }
}

function setOpenUi(isOpen){
  statusCaixa.textContent = isOpen ? 'Caixa aberto' : 'Caixa fechado';
  statusCaixa.classList.toggle('open', isOpen);
  statusCaixa.classList.toggle('closed', !isOpen);
  fecharCaixaBtn.disabled = !isOpen;
  solicitarSangriaBtn.disabled = !isOpen;
  salvarLancamentoBtn.disabled = !isOpen;
}

function watchEntries(){
  if (entriesWatcherUnsub) entriesWatcherUnsub();
  entriesWatcherUnsub = onSnapshot(collection(db,'users',currentUser.uid,'caixas',caixaAbertoId,'lancamentos'), (qs) => {
    relatorioTable.innerHTML = '';
    let total = 0;
    if (qs.empty){
      document.getElementById('relatorioTable').classList.add('hidden');
      relatorioResumo.textContent = 'Nenhum lançamento.';
      return;
    }
    document.getElementById('relatorioTable').classList.remove('hidden');
    qs.forEach(d => {
      const it = d.data();
      total += Number(it.valor);
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${dayjs(it.ts?.toDate?.() || new Date()).format('DD/MM/YYYY HH:mm')}</td>
        <td>${it.tipoValidador}</td>
        <td>55${it.prefixo}</td>
        <td>${it.qtd}</td>
        <td>R$ ${Number(it.valor).toFixed(2)}</td>
        <td>${it.matMotorista}</td>`;
      relatorioTable.appendChild(tr);
    });
    relatorioResumo.textContent = 'Total abastecimentos: R$ ' + total.toFixed(2);
  });
}

function watchSangrias(){
  if (sangriasWatcherUnsub) sangriasWatcherUnsub();
  sangriasWatcherUnsub = onSnapshot(collection(db,'users',currentUser.uid,'caixas',caixaAbertoId,'sangrias'), (qs) => {
    pendSangrias.innerHTML = '';
    qs.forEach(d => {
      const sg = d.data();
      const el = document.createElement('div');
      el.className = 'card';
      el.style.margin = '8px 0';
      el.innerHTML = `<div><strong>Sangria:</strong> R$ ${Number(sg.valor).toFixed(2)} — ${sg.motivo || ''} — <em>${sg.aprovado ? 'APROVADO' : 'PENDENTE'}</em></div>`;
      if (!sg.aprovado && ADMINS.has(currentUser.matricula)){
        const b = document.createElement('button');
        b.className = 'btn outline'; b.textContent = 'Autorizar sangria';
        b.onclick = async () => {
          await updateDoc(doc(db,'users',currentUser.uid,'caixas',caixaAbertoId,'sangrias', d.id), { aprovado: true, tsAprovado: serverTimestamp(), aprovador: currentUser.matricula });
        };
        el.appendChild(b);
      }
      pendSangrias.appendChild(el);
    });
  });
}

// Solicitar sangria
sangriaForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!caixaAbertoId) return;
  const valor = Number(document.getElementById('sangriaValor').value || 0);
  const motivo = document.getElementById('sangriaMotivo').value || '';
  await addDoc(collection(db,'users',currentUser.uid,'caixas',caixaAbertoId,'sangrias'), {
    valor, motivo, solicitante: currentUser.matricula, aprovado:false, ts: serverTimestamp()
  });
  sangriaForm.reset();
});

// Lançamento
lancamentoForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!caixaAbertoId) return;
  const tipoValidador = document.getElementById('tipoValidador').value;
  const qtd = Number(qtdBordos.value || 0);
  const valor = Number(valorCalculado.value || 0);
  const pref = prefixo.value.padStart(3,'0');
  const matMotorista = document.getElementById('matMotorista').value.trim();
  const matRecebedor = currentUser.matricula;
  const data = document.getElementById('dataCaixa').value;

  const payload = { tipoValidador, qtd, valor, prefixo: pref, matMotorista, matRecebedor, data, ts: serverTimestamp() };
  await addDoc(collection(db,'users',currentUser.uid,'caixas',caixaAbertoId,'lancamentos'), payload);

  // Print receipt
  preencherRecibo({ tipoValidador, qtd, valor, prefixo: pref, matMotorista, matRecebedor });
  window.print();

  lancamentoForm.reset();
  valorCalculado.value = '0.00';
  dataCaixa.valueAsDate = new Date();
});

function preencherRecibo(p){
  const r = document.getElementById('reciboThermal');
  r.classList.remove('hidden');
  r.querySelector('[data-field="tipoValidador"]').textContent = p.tipoValidador;
  r.querySelector('[data-field="qtdBordos"]').textContent = p.qtd;
  r.querySelector('[data-field="valor"]').textContent = Number(p.valor).toFixed(2);
  r.querySelector('[data-field="matMotorista"]').textContent = p.matMotorista;
  r.querySelector('[data-field="matRecebedor"]').textContent = p.matRecebedor;
  r.querySelector('[data-field="prefixo"]').textContent = p.prefixo;
  r.querySelector('[data-field="dataHora"]').textContent = dayjs().format('DD/MM/YYYY HH:mm');
  // hide again after print
  setTimeout(() => r.classList.add('hidden'), 500);
}

// A4 PDF report on close
async function gerarRelatorioA4(downloadOnly){
  // fetch entries & sangrias
  const entriesSnap = await getDocs(collection(db,'users',currentUser.uid,'caixas',caixaAbertoId,'lancamentos'));
  const sangriasSnap = await getDocs(collection(db,'users',currentUser.uid,'caixas',caixaAbertoId,'sangrias'));
  let total = 0;
  const items = [];
  entriesSnap.forEach(d => {
    const it = d.data();
    total += Number(it.valor);
    items.push(it);
  });
  let sangriaTotal = 0;
  sangriasSnap.forEach(d => { const s = d.data(); if (s.aprovado) sangriaTotal += Number(s.valor || 0); });
  const corrigido = total - sangriaTotal;

  // Build PDF using jsPDF
  const { jsPDF } = window.jspdf;
  const docPdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 40;
  let y = margin;

  docPdf.setFont('helvetica','bold');
  docPdf.setFontSize(16);
  docPdf.text('Resumo do Caixa — Move Buss', margin, y); y += 18;
  docPdf.setFont('helvetica','normal');
  docPdf.setFontSize(11);
  docPdf.text(`Responsável: ${currentUser.nome} — Matrícula: ${currentUser.matricula}`, margin, y); y += 14;
  docPdf.text(`Data: ${dayjs().format('DD/MM/YYYY HH:mm')}`, margin, y); y += 20;

  // Table header
  docPdf.setFont('helvetica','bold');
  docPdf.text('Lançamentos detalhados:', margin, y); y += 14;
  docPdf.setFont('helvetica','normal');

  const header = ['Data/Hora','Validador','Prefixo','Bordos','Valor','Motorista'];
  const colX = [margin, margin+120, margin+220, margin+290, margin+350, margin+420];
  docPdf.setFontSize(10);
  docPdf.text(header[0], colX[0], y);
  docPdf.text(header[1], colX[1], y);
  docPdf.text(header[2], colX[2], y);
  docPdf.text(header[3], colX[3], y);
  docPdf.text(header[4], colX[4], y);
  docPdf.text(header[5], colX[5], y);
  y += 8;
  docPdf.line(margin, y, 555, y); y += 10;

  items.sort((a,b)=> (a.ts?.seconds||0)-(b.ts?.seconds||0));
  items.forEach(it => {
    if (y > 760){ docPdf.addPage(); y = margin; }
    const dt = it.ts && it.ts.toDate ? dayjs(it.ts.toDate()).format('DD/MM/YYYY HH:mm') : dayjs().format('DD/MM/YYYY HH:mm');
    docPdf.text(dt, colX[0], y);
    docPdf.text(String(it.tipoValidador||''), colX[1], y);
    docPdf.text('55' + String(it.prefixo||''), colX[2], y);
    docPdf.text(String(it.qtd||0), colX[3], y);
    docPdf.text('R$ ' + Number(it.valor||0).toFixed(2), colX[4], y);
    docPdf.text(String(it.matMotorista||''), colX[5], y);
    y += 14;
  });

  y += 10;
  docPdf.line(margin, y, 555, y); y += 12;
  docPdf.setFont('helvetica','bold');
  docPdf.text(`Total abastecimentos: R$ ${total.toFixed(2)}`, margin, y); y += 14;
  docPdf.text(`Sangrias aprovadas: R$ ${sangriaTotal.toFixed(2)}`, margin, y); y += 14;
  docPdf.text(`Valor corrigido: R$ ${corrigido.toFixed(2)}`, margin, y);

  const fileName = `${currentUser.matricula}_${dayjs().format('YYYY-MM-DD')}.pdf`;
  const dataUrl = docPdf.output('datauristring');

  // Auto download
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();

  // Upload to Firebase Storage
  const reportRef = ref(storage, `reports/${currentUser.uid}/${fileName}`);
  await uploadString(reportRef, dataUrl, 'data_url');
}

// Field constraints
prefixo.addEventListener('input', () => {
  prefixo.value = prefixo.value.replace(/\D/g,'').slice(0,3);
});

// Enable submit only when caixa open
// (handled by setOpenUi)
