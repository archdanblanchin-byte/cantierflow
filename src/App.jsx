import { useEffect } from 'react'
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import TabLayout, { TAB_PATHS } from './components/TabLayout';
import AnimatedRoutes from './components/AnimatedRoutes';
import BottomNav from './components/BottomNav';
import Splash from './components/Splash';
import CreateReport from './pages/CreateReport';
import ReportDetail from './pages/ReportDetail';
import CantiereForm from './pages/CantiereForm';
import CantiereDetail from './pages/CantiereDetail';
import ArchivioCantieri from './pages/ArchivioCantieri';
import ArchivioCantiereDetail from './pages/ArchivioCantiereDetail';
import Placeholder from './pages/Placeholder';
import FotoPage from './pages/Foto';
import EditReport from './pages/EditReport';
import DashboardTrasferte from './pages/DashboardTrasferte';
import CalendarioPermessi from './pages/CalendarioPermessi';
import UtentiPermessi from './pages/UtentiPermessi';
import OreLavoratori from './pages/OreLavoratori';
import Account from './pages/Account';
import Cronoprogramma from './pages/Cronoprogramma';
import Programma from './pages/Programma';
import Programmazione from './pages/Programmazione';
import Impostazioni from './pages/Impostazioni';
import UsoFurgoni from './pages/UsoFurgoni';
import Corsi from './pages/Corsi';
import Note from './pages/Note';
import Task from './pages/Task';
import StoricoTimbrature from './pages/StoricoTimbrature';
import TutteTimbrature from './pages/TutteTimbrature';
import WorkflowApp from './pages/WorkflowApp';
import Documenti from './pages/Documenti';
import ImportaFotoDrive from './pages/ImportaFotoDrive';
import Inventario from './pages/Inventario';
import Campioni from './pages/Campioni';
import Sopraluogo from './pages/Sopraluogo';
import Strumenti from './pages/Strumenti';
import Misurazioni from './pages/Misurazioni';
import MisurazioniWorkspace from './pages/MisurazioniWorkspace';
import Compila from './pages/Compila';
import Statistiche from './pages/Statistiche';
import RisposteTeam from './pages/RisposteTeam';
import RispostaPersona from './pages/RispostaPersona';
import CestinoRapportini from './pages/CestinoRapportini';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const location = useLocation();
  const p = location.pathname;
  // BottomNav nascosta durante la compilazione del rapportino (wizard a tutto schermo)
  // per non coprire i bottoni Avanti/Indietro della barra di navigazione del wizard.
  const isWizardRoute = p.startsWith("/nuovo") || p.startsWith("/modifica-report");
  const showBottomNav = !isWizardRoute && !p.startsWith("/embed") && !p.startsWith("/strumenti/misurazioni/");

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <>
    <AnimatedRoutes>
      <Route path="/" element={<TabLayout />} />
      <Route path="/trasferte" element={<DashboardTrasferte />} />

      {/* Rapportini */}
      <Route path="/rapportini" element={<TabLayout />} />
      <Route path="/nuovo" element={<CreateReport />} />
      <Route path="/report/:id" element={<ReportDetail />} />
      <Route path="/modifica-report/:id" element={<EditReport />} />
      <Route path="/cestino-rapportini" element={<CestinoRapportini />} />

      {/* Cantieri */}
      <Route path="/cantieri" element={<TabLayout />} />
      <Route path="/cantieri/nuovo" element={<CantiereForm />} />
      <Route path="/cantieri/:id" element={<CantiereDetail />} />
      <Route path="/cantieri/:id/modifica" element={<CantiereForm />} />

      {/* Archivio cantieri chiusi (sola lettura) */}
      <Route path="/archivio-cantieri" element={<ArchivioCantieri />} />
      <Route path="/archivio-cantieri/:id" element={<ArchivioCantiereDetail />} />

      {/* Placeholder sezioni */}
      <Route path="/foto" element={<FotoPage />} />
      <Route path="/anagrafe" element={<TabLayout />} />
      <Route path="/programma" element={<Programma />} />
      <Route path="/programmazione" element={<Programmazione />} />
      <Route path="/cronoprogramma" element={<Cronoprogramma />} />
      <Route path="/embed/cronoprogramma" element={<Cronoprogramma />} />
      <Route path="/furgoni" element={<Placeholder title="Furgoni" />} />
      <Route path="/documenti" element={<Documenti />} />
      <Route path="/inventario" element={<Inventario />} />
      <Route path="/campioni" element={<Campioni />} />
      <Route path="/sopralluogo" element={<Sopraluogo />} />
      <Route path="/strumenti" element={<Strumenti />} />
      <Route path="/strumenti/misurazioni" element={<Misurazioni />} />
      <Route path="/strumenti/misurazioni/:id" element={<MisurazioniWorkspace />} />
      <Route path="/idropulitrice" element={<Placeholder title="Idropulitrice" />} />
      <Route path="/ristorante" element={<Placeholder title="Ristorante" />} />
      <Route path="/permessi" element={<UtentiPermessi initialTab="matrice" />} />
      <Route path="/permessi-ferie" element={<CalendarioPermessi />} />
      <Route path="/impostazioni" element={<Impostazioni />} />
      <Route path="/uso-furgoni" element={<UsoFurgoni />} />
      <Route path="/utenti" element={<UtentiPermessi />} />
      <Route path="/ore-lavoratori" element={<OreLavoratori />} />
      <Route path="/timbratura" element={<TabLayout />} />
      <Route path="/storico-timbrature" element={<StoricoTimbrature />} />
      <Route path="/tutte-timbrature" element={<TutteTimbrature />} />
      <Route path="/account" element={<Account />} />
      <Route path="/corsi" element={<Corsi />} />
      <Route path="/note" element={<Note />} />
      <Route path="/task" element={<Task />} />
      <Route path="/workflow" element={<WorkflowApp />} />
      <Route path="/importa-foto" element={<ImportaFotoDrive />} />

      {/* Check-in settimanale */}
      <Route path="/checkin" element={<Compila />} />
      <Route path="/statistiche" element={<Statistiche />} />
      <Route path="/risposte-team" element={<RisposteTeam />} />
      <Route path="/risposte-team/:userId" element={<RispostaPersona />} />

      <Route path="*" element={<PageNotFound />} />
    </AnimatedRoutes>
    {showBottomNav && <BottomNav />}
    </>
  );
};

function App() {
  // Sincronizza il dark mode di sistema con la classe `dark` sull'<html>
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = (e) => {
      document.documentElement.classList.toggle('dark', e.matches);
    };
    apply(mq);
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AuthenticatedApp />
        </Router>
        <Splash />
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App